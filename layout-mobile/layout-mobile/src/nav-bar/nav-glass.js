/* src/nav-bar/nav-glass.js — WebGL glass for #nav + #settings: bar, per-tile domes, indicator pill, drag lens. Defines: (none, self-mounting) */
/* Ported from "Dreams dengan lensa kaca" (resep_kaca_glassmorphism.md). Numbers = the recipe (bevel = full half-height, n 1/1.35, tint .88/.04/.18, rim 6q, shadow .4).
   Rim profile adapted from TheTechBot/liquid-glass-lab.
   MIT License. Copyright (c) 2026 TheTechBot.
   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
   How it works: the page is DOM, so the shader cannot sample it. CSS (.ng-frost) blurs what is behind the bar; the shader draws everything on top with alpha (shadow, dark tint, glow rim, pill, lens). Geometry comes from the DOM
   (rects of .nb, .nb-ind, .nb-tile), so NavBar, IndFx, Press and Toast keep working unchanged. The loop runs only while something moves. Without WebGL nothing here runs and nav-bar.css stays in charge. */
(function () {
  const host = document.querySelector('.nav-host'), navW = document.getElementById('nav'), setW = document.getElementById('settings');
  const nb = navW && navW.querySelector('.nb'), sb = setW && setW.querySelector('.nb');
  if (!host || !nb || !sb) return;
  const nInd = nb.querySelector('.nb-ind'), sInd = sb.querySelector('.nb-ind');
  const tl = [...nb.querySelectorAll('.nb-tile'), ...sb.querySelectorAll('.nb-tile')], NN = nb.querySelectorAll('.nb-tile').length, NT = tl.length;
  const root = document.documentElement, PAD = 28;

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define NT ${NT}
#define NN ${NN}
uniform vec2 res;uniform float q,gr,vN,vS,poS;uniform vec4 nav,set,pn,ps,tl[NT];
float sd(vec2 p,vec4 b,float f){float h=min(b.z,b.w),r;bool cr=f<0.0||f>.95;r=cr?h*abs(f):min(h*f*1.15,h);vec2 d=abs(p-b.xy)-b.zw+r,m=max(d,0.0);float l=cr?length(m):sqrt(sqrt(dot(m*m,m*m)));return l+min(max(d.x,d.y),0.0)-r;}
float cov(float d){return clamp(.5-d,0.0,1.0);}
vec3 dome(vec2 p,vec4 b,float f,float w){
 float d=sd(p,b,f),e=clamp(1.0+d/w,0.0,1.0);
 vec2 g=normalize(vec2(sd(p+vec2(1,0),b,f)-d,sd(p+vec2(0,1),b,f)-d)+1e-5);
 return vec3(g*e,sqrt(max(1.0-e*e,0.0)));
}
// premultiplied RGBA. Tint = recipe mix(c*.88,.04,.18): the CSS frost layer already does *.88 brightness, so here: 28% black-ish veil + rim glow
vec4 glass(vec2 p,vec4 b,float f){
 float h=min(min(b.z,b.w),93.0*q),d=sd(p,b,f);
 float rr=f<0.0?f:min(1.0,max(f,.25));
 vec2 g=normalize(vec2(sd(p+vec2(1,0),b,rr)-sd(p-vec2(1,0),b,rr),sd(p+vec2(0,1),b,rr)-sd(p-vec2(0,1),b,rr))+1e-5);
 float ed=clamp(1.0+d/h,0.0,1.0);
 vec3 n=vec3(g*ed,sqrt(max(1.0-ed*ed,0.0)));
 float rim=1.0-smoothstep(0.0,6.0*q,-d);
 float lite=rim*(.12+.14*abs(n.y))+pow(1.0-n.z,3.0)*.06;
 return vec4(vec3(.0072+lite),.28);
}
vec4 bar(vec2 p,vec4 b){
 vec4 c=vec4(0.,0.,0.,.4*(1.0-smoothstep(-20.0*q,50.0*q,sd(p-vec2(0,14.0*q),b,-.8))));
 float a=cov(sd(p,b,-.8));
 return a>0.0?mix(c,glass(p,b,-.8),a):c;
}
vec4 full(vec2 p,vec4 b,vec4 pill,float po,int lo,int hi,float g){
 vec4 c=bar(p,b);
 if(c.a<=0.0&&g<.01)return c;
 for(int i=0;i<NT;i++){
  if(i<lo||i>=hi)continue;
  vec4 t=tl[i];float d=sd(p,t,-.734),a=cov(d);
  if(a>0.0){vec3 n=dome(p,t,-.734,min(t.z,t.w));c.rgb+=a*(.012+.04*(1.0-smoothstep(0.0,3.0*q,-d))+pow(1.0-n.z,4.0)*.14);}
 }
 vec4 pg=glass(p,pill,-.734);pg.rgb+=.13;
 c=mix(c,pg,cov(sd(p,pill,-.734))*(1.0-g)*po);
 if(g>.01){
  vec4 L=pill+vec4(0,0,42,50)*q*g;float ld=sd(p,L,-.734);
  c.a+=(1.0-c.a)*.3*g*(1.0-smoothstep(0.0,40.0*q,ld))*step(0.0,ld);
  float a=cov(ld);
  if(a>0.0){
   vec3 n=dome(p,L,-.734,62.0*q),r=refract(vec3(0,0,-1),n,1.0/1.35);
   vec2 off=r.xy/max(-r.z,.2)*85.0*q;
   vec4 s1=bar(p+off*.95,b),s2=bar(p+off,b),s3=bar(p+off*1.05,b);
   vec4 l=vec4(s1.r,s2.g,s3.b,max(s2.a*.6,.22));
   float rim=1.0-smoothstep(0.0,4.0*q,-ld);
   l.rgb+=.04+rim*(.25+.35*abs(n.y))+pow(1.0-n.z,3.0)*.18;
   c=mix(c,l,a*g);
  }
 }
 return c;
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
 vec4 a=full(p,nav,pn,1.0,0,NN,gr)*vN,b=full(p,set,ps,poS,NN,NT,0.0)*vS;
 vec4 c=a+b*(1.0-a.a);
 c.a=max(c.a,max(c.r,max(c.g,c.b)));
 gl_FragColor=c;
}`;

  const c = document.createElement('canvas'); c.id = 'ng-gl'; c.setAttribute('aria-hidden', 'true');
  const fr = [0, 1].map(() => { const e = document.createElement('i'); e.className = 'ng-frost'; e.setAttribute('aria-hidden', 'true'); return e; });
  let gl, U = {}, dpr = 1, q = 1, raf = 0, last = 0, g = 0, idle = 0, sig = '', live = false;
  const TL = new Float32Array(NT * 4), cs = getComputedStyle;

  function setup() {
    gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) return false;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return false;
    const P = gl.createProgram(); gl.attachShader(P, vs); gl.attachShader(P, fs); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false;
    gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ['res', 'q', 'gr', 'vN', 'vS', 'poS', 'nav', 'set', 'pn', 'ps', 'tl'].forEach(n => U[n] = gl.getUniformLocation(P, n));
    return true;
  }

  // canvas = both bars + PAD (room for the shadow). Runs on resize only.
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const a = navW.getBoundingClientRect(), b = setW.getBoundingClientRect(), h = host.getBoundingClientRect();
    const L = Math.min(a.left, b.left) - PAD, R = Math.max(a.right, b.right) + PAD, T = Math.min(a.top, b.top) - PAD, B = Math.max(a.bottom, b.bottom) + PAD;
    c.style.left = L - h.left + 'px'; c.style.top = T - h.top + 'px'; c.style.width = R - L + 'px'; c.style.height = B - T + 'px';
    c.width = Math.max(1, Math.round((R - L) * dpr)); c.height = Math.max(1, Math.round((B - T) * dpr));
    q = nb.offsetHeight * dpr / 186;                                     // recipe unit: the bar is 186 units tall
    const r = nb.offsetHeight / 2 * .8 + 'px';
    fr.forEach(f => f.style.borderRadius = r);
    gl.viewport(0, 0, c.width, c.height);
    gl.uniform2f(U.res, c.width, c.height); gl.uniform1f(U.q, q);
    sig = '';
  }

  const vis = (w, b) => { const A = cs(w), B = cs(b); return A.visibility === 'hidden' || B.visibility === 'hidden' ? 0 : (+A.opacity) * (+B.opacity) };
  function draw(dt) {
    // reads first, writes after
    const o = c.getBoundingClientRect(), h = host.getBoundingClientRect();
    const rN = nb.getBoundingClientRect(), rS = sb.getBoundingClientRect(), pN = nInd.getBoundingClientRect(), pS = sInd.getBoundingClientRect();
    const vN = vis(navW, nb), vS = vis(setW, sb), poS = +cs(sInd).opacity, target = nb.classList.contains('dragging') ? 1 : 0;
    const bx = r => [(r.left - o.left + r.width / 2) * dpr, (r.top - o.top + r.height / 2) * dpr, r.width / 2 * dpr, r.height / 2 * dpr];
    g += (target - g) * Math.min(1, dt * 14); if (Math.abs(target - g) < .01) g = target;
    const bxs = [rN, rS, pN, pS, ...tl.map(t => t.getBoundingClientRect())].map(bx);
    const s = bxs.flat().concat(vN, vS, poS, g).map(v => Math.round(v * 20)).join();
    const moved = s !== sig; sig = s;
    if (moved) {
      gl.uniform4f(U.nav, ...bxs[0]); gl.uniform4f(U.set, ...bxs[1]); gl.uniform4f(U.pn, ...bxs[2]); gl.uniform4f(U.ps, ...bxs[3]);
      bxs.slice(4).forEach((b, i) => TL.set(b, i * 4)); gl.uniform4fv(U.tl, TL);
      gl.uniform1f(U.gr, g); gl.uniform1f(U.vN, vN); gl.uniform1f(U.vS, vS); gl.uniform1f(U.poS, poS);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [[rN, vN], [rS, vS]].forEach(([r, v], i) => { const f = fr[i].style; f.left = r.left - h.left + 'px'; f.top = r.top - h.top + 'px'; f.width = r.width + 'px'; f.height = r.height + 'px'; f.opacity = v; f.display = v > .01 ? 'block' : 'none' });
    }
    return moved || g !== target;
  }
  function frame(t) {
    const dt = Math.max(0, Math.min((t - last) / 1000, .032)); last = t; raf = 0;
    idle = draw(dt) ? 0 : idle + 1;
    if (idle < 8) raf = requestAnimationFrame(frame);                    // keep going a few frames after the last change (transitions start late)
  }
  const kick = () => { if (!live) return; idle = 0; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } };

  const on = () => { live = true; root.classList.add('ng-on'); layout(); kick() };
  const off = () => { live = false; cancelAnimationFrame(raf); raf = 0; root.classList.remove('ng-on'); fr.forEach(f => f.style.display = 'none') };

  if (!setup()) return;
  host.prepend(...fr, c);
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); off() });
  c.addEventListener('webglcontextrestored', () => { U = {}; if (setup()) on() });
  ['pointerdown', 'pointerup', 'pointercancel', 'click', 'keydown', 'transitionrun', 'transitionend'].forEach(ev => host.addEventListener(ev, kick, true));
  const mo = new MutationObserver(kick), opt = { attributes: true, subtree: true, attributeFilter: ['style', 'class', 'aria-current'] };
  mo.observe(nb, opt); mo.observe(sb, opt); mo.observe(setW, { attributes: true, attributeFilter: ['class'] }); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const re = () => { if (live) { layout(); kick() } };
  new ResizeObserver(re).observe(navW); new ResizeObserver(re).observe(setW); addEventListener('resize', re); addEventListener('orientationchange', re);
  on();
})();
