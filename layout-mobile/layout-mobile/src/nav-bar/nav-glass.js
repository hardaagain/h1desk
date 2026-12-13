/* src/nav-bar/nav-glass.js — WebGL glass engine: #nav, #settings, the 3 hold-a-card action bars (.nb.jact/.pjact/.dract) and the 3 action toasts (#j-ts #pb-ts #dr-ts): bar, per-tile domes, indicator pill, drag lens. Defines: (none, self-mounting) */
/* Ported from "Dreams dengan lensa kaca" (resep_kaca_glassmorphism.md). Numbers = the recipe (bevel = full half-height, n 1/1.35, tint .88/.04/.18, rim 6q, shadow .4).
   Rim profile adapted from TheTechBot/liquid-glass-lab.
   MIT License. Copyright (c) 2026 TheTechBot.
   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
   How it works: the page is DOM, so the shader cannot sample it. CSS (.ng-frost) blurs what is behind the bar; the shader draws everything on top with alpha (shadow, dark tint, glow rim, pill, lens). Geometry comes from the DOM
   (rects of each surface, .nb-ind, .nb-tile), so NavBar, IndFx, Press and Toast keep working unchanged. The loop runs only while something moves. Without WebGL nothing here runs and nav-bar.css stays in charge. */
(function () {
  const host = document.querySelector('.nav-host'), navW = document.getElementById('nav'), setW = document.getElementById('settings');
  const nb = navW && navW.querySelector('.nb'), sb = setW && setW.querySelector('.nb');
  if (!host || !nb || !sb) return;
  const root = document.documentElement, $ = s => host.querySelector(s), tilesOf = el => [...el.querySelectorAll('.nb-tile')];
  // surfaces: bars first (f=-.8, arc), then toasts (f=1, capsule). pill = indicator element (nav, settings only).
  const bars = [{ el: nb, wrap: navW, pill: nb.querySelector('.nb-ind') }, { el: sb, wrap: setW, pill: sb.querySelector('.nb-ind') },
    ...['.nb.jact', '.nb.pjact', '.nb.dract'].map($).filter(Boolean).map(el => ({ el }))];
  const toasts = ['j-ts', 'pb-ts', 'dr-ts'].map(id => document.getElementById(id)).filter(Boolean).map(el => ({ el, toast: true }));
  const S = [...bars, ...toasts], NS = S.length, NB = bars.length;
  const tl = []; S.forEach(s => { s.lo = tl.length; if (!s.toast) tl.push(...tilesOf(s.el)); s.hi = tl.length; });
  const TT = Math.max(1, tl.length), pN = bars[0].pill, pS = bars[1].pill;
  const PAD_TOP = 220, VEIL = .28, VEIL_T = .5, cs = getComputedStyle;

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define NS ${NS}
#define NB ${NB}
#define TT ${TT}
uniform vec2 res;uniform float q,gr,poS;uniform vec4 pn,ps,sb[NS],sp[NS],tl[TT];
float sd(vec2 p,vec4 b,float f){float h=min(b.z,b.w),r;bool cr=f<0.0||f>.95;r=cr?h*abs(f):min(h*f*1.15,h);vec2 d=abs(p-b.xy)-b.zw+r,m=max(d,0.0);float l=cr?length(m):sqrt(sqrt(dot(m*m,m*m)));return l+min(max(d.x,d.y),0.0)-r;}
float cov(float d){return clamp(.5-d,0.0,1.0);}
vec3 dome(vec2 p,vec4 b,float f,float w){
 float d=sd(p,b,f),e=clamp(1.0+d/w,0.0,1.0);
 vec2 g=normalize(vec2(sd(p+vec2(1,0),b,f)-d,sd(p+vec2(0,1),b,f)-d)+1e-5);
 return vec3(g*e,sqrt(max(1.0-e*e,0.0)));
}
// premultiplied RGBA. Recipe tint mix(c*.88,.04,.18): the CSS frost layer does the *.88, here a dark veil (alpha v) + rim glow
vec4 glass(vec2 p,vec4 b,float f,float v){
 float h=min(min(b.z,b.w),93.0*q),d=sd(p,b,f);
 float rr=f<0.0?f:min(1.0,max(f,.25));
 vec2 g=normalize(vec2(sd(p+vec2(1,0),b,rr)-sd(p-vec2(1,0),b,rr),sd(p+vec2(0,1),b,rr)-sd(p-vec2(0,1),b,rr))+1e-5);
 float ed=clamp(1.0+d/h,0.0,1.0);
 vec3 n=vec3(g*ed,sqrt(max(1.0-ed*ed,0.0)));
 float rim=1.0-smoothstep(0.0,6.0*q,-d);
 float lite=rim*(.12+.14*abs(n.y))+pow(1.0-n.z,3.0)*.06;
 return vec4(vec3(.026*v+lite),v);
}
vec4 bar(vec2 p,vec4 b,float f,float v){
 vec4 c=vec4(0.,0.,0.,.4*(1.0-smoothstep(-20.0*q,50.0*q,sd(p-vec2(0,14.0*q),b,f))));
 float a=cov(sd(p,b,f));
 return a>0.0?mix(c,glass(p,b,f,v),a):c;
}
vec4 full(vec2 p,vec4 b,float f,float v,vec4 pill,float po,int lo,int hi,float g){
 vec4 c=bar(p,b,f,v);
 for(int i=0;i<TT;i++){
  if(i<lo||i>=hi)continue;
  vec4 t=tl[i];float d=sd(p,t,-.734),a=cov(d);
  if(a>0.0){vec3 n=dome(p,t,-.734,min(t.z,t.w));c.rgb+=a*(.012+.04*(1.0-smoothstep(0.0,3.0*q,-d))+pow(1.0-n.z,4.0)*.14);}
 }
 if(po>0.0||g>.01){
  vec4 pg=glass(p,pill,-.734,v);pg.rgb+=.13;
  c=mix(c,pg,cov(sd(p,pill,-.734))*(1.0-g)*po);
 }
 if(g>.01){
  vec4 L=pill+vec4(0,0,42,50)*q*g;float ld=sd(p,L,-.734);
  c.a+=(1.0-c.a)*.3*g*(1.0-smoothstep(0.0,40.0*q,ld))*step(0.0,ld);
  float a=cov(ld);
  if(a>0.0){
   vec3 n=dome(p,L,-.734,62.0*q),r=refract(vec3(0,0,-1),n,1.0/1.35);
   vec2 off=r.xy/max(-r.z,.2)*85.0*q;
   vec4 s1=bar(p+off*.95,b,f,v),s2=bar(p+off,b,f,v),s3=bar(p+off*1.05,b,f,v);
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
 vec4 acc=vec4(0.);
 for(int i=0;i<NS;i++){
  vec4 b=sb[i],m=sp[i];
  float f=i<NB?-.8:1.0;
  if(m.x<=.003||sd(p,b,f)>70.0*q)continue;
  vec4 pill=i==0?pn:ps;float po=i==0?1.0:(i==1?poS:0.0);
  vec4 c=full(p,b,f,m.y,pill,po,int(m.z),int(m.w),i==0?gr:0.0)*m.x;
  acc+=c*(1.0-acc.a);
 }
 acc.a=max(acc.a,max(acc.r,max(acc.g,acc.b)));
 gl_FragColor=acc;
}`;

  const c = document.createElement('canvas'); c.id = 'ng-gl'; c.setAttribute('aria-hidden', 'true');
  const fr = S.map(s => { const e = document.createElement('i'); e.className = 'ng-frost' + (s.toast ? ' t' : ''); e.setAttribute('aria-hidden', 'true'); return e; });
  let gl, U = {}, dpr = 1, q = 1, raf = 0, last = 0, g = 0, idle = 0, sig = '', live = false;
  const SB = new Float32Array(NS * 4), SP = new Float32Array(NS * 4), TL = new Float32Array(TT * 4);

  function setup() {
    gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl || gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) < 64) return false;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return false;
    const P = gl.createProgram(); gl.attachShader(P, vs); gl.attachShader(P, fs); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false;
    gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ['res', 'q', 'gr', 'poS', 'pn', 'ps', 'sb', 'sp', 'tl'].forEach(n => U[n] = gl.getUniformLocation(P, n));
    return true;
  }

  // canvas = a full-width strip at the bottom of the screen (bars, action bars and toasts all live there). Runs on resize only.
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const h = host.getBoundingClientRect(), W = innerWidth, H = Math.min(innerHeight, PAD_TOP), T = innerHeight - H;
    c.style.left = -h.left + 'px'; c.style.top = T - h.top + 'px'; c.style.width = W + 'px'; c.style.height = H + 'px';
    c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
    q = nb.offsetHeight * dpr / 186;                                     // recipe unit: the bar is 186 units tall
    gl.viewport(0, 0, c.width, c.height); gl.uniform2f(U.res, c.width, c.height); gl.uniform1f(U.q, q);
    sig = '';
  }

  const vis = s => { const E = cs(s.el), A = s.wrap && cs(s.wrap); return E.visibility === 'hidden' || (A && A.visibility === 'hidden') ? 0 : (+E.opacity) * (A ? +A.opacity : 1) };
  function draw(dt) {
    // reads first, writes after
    const o = c.getBoundingClientRect(), h = host.getBoundingClientRect();
    const R = S.map(s => s.el.getBoundingClientRect()), V = S.map(vis), poS = +cs(sInd()).opacity, target = nb.classList.contains('dragging') ? 1 : 0;
    const bx = r => [(r.left - o.left + r.width / 2) * dpr, (r.top - o.top + r.height / 2) * dpr, r.width / 2 * dpr, r.height / 2 * dpr];
    g += (target - g) * Math.min(1, dt * 14); if (Math.abs(target - g) < .01) g = target;
    const bxs = [...R, pN.getBoundingClientRect(), pS.getBoundingClientRect(), ...tl.map(t => t.getBoundingClientRect())].map(bx);
    const s = bxs.flat().concat(V, poS, g).map(v => Math.round(v * 20)).join();
    const moved = s !== sig; sig = s;
    if (moved) {
      R.forEach((_, i) => { SB.set(bxs[i], i * 4); SP.set([V[i], S[i].toast ? VEIL_T : VEIL, S[i].lo, S[i].hi], i * 4) });
      gl.uniform4fv(U.sb, SB); gl.uniform4fv(U.sp, SP);
      gl.uniform4f(U.pn, ...bxs[NS]); gl.uniform4f(U.ps, ...bxs[NS + 1]);
      bxs.slice(NS + 2).forEach((b, i) => TL.set(b, i * 4)); gl.uniform4fv(U.tl, TL);
      gl.uniform1f(U.gr, g); gl.uniform1f(U.poS, poS);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      R.forEach((r, i) => { const f = fr[i].style; f.left = r.left - h.left + 'px'; f.top = r.top - h.top + 'px'; f.width = r.width + 'px'; f.height = r.height + 'px'; f.borderRadius = r.height / 2 * (S[i].toast ? 1 : .8) + 'px'; f.opacity = V[i]; f.display = V[i] > .01 ? 'block' : 'none' });
    }
    return moved || g !== target;
  }
  const sInd = () => pS;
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
  ['pointerdown', 'pointerup', 'pointercancel', 'click', 'keydown'].forEach(ev => host.addEventListener(ev, kick, true));
  ['transitionrun', 'transitionend'].forEach(ev => document.addEventListener(ev, e => { if (e.target.closest && e.target.closest('.nav-host,.jt,.pb-ts')) kick() }, true));
  const mo = new MutationObserver(kick), opt = { attributes: true, subtree: true, attributeFilter: ['style', 'class', 'aria-current'] };
  S.forEach(s => mo.observe(s.el, opt)); mo.observe(setW, { attributes: true, attributeFilter: ['class'] }); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const re = () => { if (live) { layout(); kick() } };
  new ResizeObserver(re).observe(navW); new ResizeObserver(re).observe(setW); addEventListener('resize', re); addEventListener('orientationchange', re);
  on();
})();
