/* src/nav-bar/nav-glass.js — WebGL glass engine: #nav, #settings, the 3 hold-a-card action bars (.nb.jact/.pjact/.dract) and the 3 action toasts (#j-ts #pb-ts #dr-ts): bar, per-tile domes, indicator pill, drag lens. Defines: (none, self-mounting) */
/* Ported from "Dreams dengan lensa kaca" (resep_kaca_glassmorphism.md). Numbers = the recipe (bevel = full half-height, n 1/1.35, tint .88/.04/.18, rim 6q, shadow .4).
   Rim profile adapted from TheTechBot/liquid-glass-lab.
   MIT License. Copyright (c) 2026 TheTechBot.
   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
   How it works: the page is DOM, so the shader cannot sample it. CSS (.ng-frost) blurs what is behind the bar; the shader draws everything on top with alpha (shadow, dark tint, glow rim, pill, lens). Geometry comes from the DOM
   (rects of each surface, .nb-ind, .nb-tile), so NavBar, IndFx, Press and Toast keep working unchanged. One draw per visible surface (scissored to its box), the loop runs only while something moves. Without WebGL nothing here runs and nav-bar.css stays in charge. When glass-real.js is active (html.gr-on) this file waits for its 'glass-fallback' event. */
(function () {
  if (/[?&](ng|glass)=0\b/.test(location.search)) return;           // ?ng=0 = no overlay glass, ?glass=0 = no glass at all (tests with fixed waits use it)
  const host = document.querySelector('.nav-host'), navW = document.getElementById('nav'), setW = document.getElementById('settings');
  const nb = navW && navW.querySelector('.nb'), sb = setW && setW.querySelector('.nb');
  if (!host || !nb || !sb) return;
  const root = document.documentElement, $ = s => host.querySelector(s), MT = 5;   // MT = most tiles on one surface (action bars)
  // surfaces: bars (f=-.8, arc; first two have a pill), then toasts (f=1, capsule)
  const bars = [{ el: nb, wraps: [navW], pill: nb.querySelector('.nb-ind') }, { el: sb, wraps: [setW], pill: sb.querySelector('.nb-ind') },
    ...(window.TabGlass ? TabGlass.surfaces() : []),                     // floating glass tab bars (tab-glass.js): {el, wraps, pill}
    ...['.nb.jact', '.nb.pjact', '.nb.dract'].map($).filter(Boolean).map(el => ({ el }))];
  const toasts = ['j-ts', 'pb-ts', 'dr-ts'].map(id => document.getElementById(id)).filter(Boolean).map(el => ({ el, toast: true }));
  const S = [...bars, ...toasts], NS = S.length;
  S.forEach(s => s.tiles = s.toast ? [] : [...s.el.querySelectorAll('.nb-tile')].slice(0, MT));
  const VEIL = .28, VEIL_T = .5, cs = getComputedStyle;

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define MT ${MT}
uniform vec2 res;uniform float q,f,v,vis,po,g,nt,lem,ton;uniform vec4 b,pill,tq,tl[MT];
float sd(vec2 p,vec4 b,float f){float h=min(b.z,b.w),r;bool cr=f<0.0||f>.95;r=cr?h*abs(f):min(h*f*1.15,h);vec2 d=abs(p-b.xy)-b.zw+r,m=max(d,0.0);float l=cr?length(m):sqrt(sqrt(dot(m*m,m*m)));return l+min(max(d.x,d.y),0.0)-r;}
float cov(float d){return clamp(.5-d,0.0,1.0);}
vec3 dome(vec2 p,vec4 b,float f,float w){
 float d=sd(p,b,f),e=clamp(1.0+d/w,0.0,1.0);
 vec2 g=normalize(vec2(sd(p+vec2(1,0),b,f)-d,sd(p+vec2(0,1),b,f)-d)+1e-5);
 return vec3(g*e,sqrt(max(1.0-e*e,0.0)));
}
// premultiplied RGBA. Recipe tint mix(c*.88,.04,.18): the CSS frost layer does the *.88, here a dark veil (alpha v) + rim glow
float smin3(float a,float b,float k){float h=max(k-abs(a-b),0.0)/k;return min(a,b)-h*h*h*k/6.0;}
float sdS(vec2 p){float d=sd(p,b,f);return ton>.5?smin3(d,sd(p,tq,1.0),max(lem,.001)):d;}   // bar (+ liquid toast joined by a smooth-min neck, nav surface only)
vec4 glassG(vec2 p,float d,vec2 g,float h,float v){
 float ed=clamp(1.0+d/h,0.0,1.0);
 vec3 n=vec3(g*ed,sqrt(max(1.0-ed*ed,0.0)));
 float rim=1.0-smoothstep(0.0,6.0*q,-d);
 float lite=rim*(.12+.14*abs(n.y))+pow(1.0-n.z,3.0)*.06;
 return vec4(vec3(.026*v+lite),v);
}
vec4 glass(vec2 p,vec4 b,float f,float v){
 float h=min(min(b.z,b.w),93.0*q),d=sd(p,b,f),rr=f<0.0?f:min(1.0,max(f,.25));
 vec2 g=normalize(vec2(sd(p+vec2(1,0),b,rr)-sd(p-vec2(1,0),b,rr),sd(p+vec2(0,1),b,rr)-sd(p-vec2(0,1),b,rr))+1e-5);
 return glassG(p,d,g,h,v);
}
vec4 bar(vec2 p){
 vec4 c=vec4(0.,0.,0.,.4*(1.0-smoothstep(-20.0*q,50.0*q,sdS(p-vec2(0,14.0*q)))));
 float d=sdS(p),a=cov(d);
 if(a<=0.0)return c;
 if(ton>.5){                              // merged shape: the normal comes from the merged distance field
  vec2 g=normalize(vec2(sdS(p+vec2(1,0))-sdS(p-vec2(1,0)),sdS(p+vec2(0,1))-sdS(p-vec2(0,1)))+1e-5);
  float aB=sd(p,b,f),aT=sd(p,tq,1.0),wB=clamp(.5+.5*(aT-aB)/max(lem,.001),0.0,1.0);
  float h=mix(min(tq.z,tq.w),min(min(b.z,b.w),93.0*q),wB);
  return mix(c,glassG(p,d,g,max(h,1.0),v),a);
 }
 return mix(c,glass(p,b,f,v),a);
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
 vec4 c=bar(p);
 for(int i=0;i<MT;i++){
  if(float(i)>=nt)break;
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
   vec4 s1=bar(p+off*.95),s2=bar(p+off),s3=bar(p+off*1.05);
   vec4 l=vec4(s1.r,s2.g,s3.b,max(s2.a*.6,.22));
   float rim=1.0-smoothstep(0.0,4.0*q,-ld);
   l.rgb+=.04+rim*(.25+.35*abs(n.y))+pow(1.0-n.z,3.0)*.18;
   c=mix(c,l,a*g);
  }
 }
 c*=vis;
 c.a=max(c.a,max(c.r,max(c.g,c.b)));
 gl_FragColor=c;
}`;

  const c = document.createElement('canvas'); c.id = 'ng-gl'; c.setAttribute('aria-hidden', 'true');
  const fr = S.map(s => { const e = document.createElement('i'); e.className = 'ng-frost' + (s.toast ? ' t' : ''); e.setAttribute('aria-hidden', 'true'); return e; });
  const ft = Object.assign(document.createElement('i'), { className: 'ng-frost t' }); ft.setAttribute('aria-hidden', 'true');   // frost behind the liquid toast body
  let gl, U = {}, dpr = 1, q = 1, raf = 0, last = 0, idle = 0, sig = '', live = false;
  const gs = [];                                                       // drag-lens amount per surface
  const TL = new Float32Array(MT * 4);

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
    ['res', 'q', 'f', 'v', 'vis', 'po', 'g', 'nt', 'b', 'pill', 'tl', 'tq', 'lem', 'ton'].forEach(n => U[n] = gl.getUniformLocation(P, n));
    gl.clearColor(0, 0, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   // surfaces stack as premultiplied "over"
    return true;
  }

  // canvas = a full-width strip at the bottom of the screen (bars, action bars and toasts all live there). Runs on resize only.
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const h = host.getBoundingClientRect(), W = innerWidth, H = innerHeight, T = 0;
    c.style.left = -h.left + 'px'; c.style.top = T - h.top + 'px'; c.style.width = W + 'px'; c.style.height = H + 'px';
    c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
    q = nb.offsetHeight * dpr / 186;                                     // recipe unit: the bar is 186 units tall
    gl.viewport(0, 0, c.width, c.height); gl.uniform2f(U.res, c.width, c.height); gl.uniform1f(U.q, q);
    sig = '';
  }

  const vis = s => { let v = 1; for (const e of [s.el, ...(s.wraps || [])]) { const k = cs(e); if (k.visibility === 'hidden') return 0; v *= +k.opacity } return v };
  function draw(dt) {
    // reads first, writes after
    const o = c.getBoundingClientRect(), h = host.getBoundingClientRect();
    const R = S.map(s => s.el.getBoundingClientRect()), V = S.map(vis), PO = S.map(s => s.pill ? +cs(s.pill).opacity : 0), target = S.map(s => s.el.classList.contains('dragging') ? 1 : 0);
    const bx = r => [(r.left - o.left + r.width / 2) * dpr, (r.top - o.top + r.height / 2) * dpr, r.width / 2 * dpr, r.height / 2 * dpr];
    let lens = false; S.forEach((_, i) => { gs[i] = gs[i] || 0; gs[i] += (target[i] - gs[i]) * Math.min(1, dt * 14); if (Math.abs(target[i] - gs[i]) < .01) gs[i] = target[i]; if (gs[i] !== target[i]) lens = true });
    const B = R.map(bx), PL = S.map(s => s.pill ? bx(s.pill.getBoundingClientRect()) : [0, 0, 0, 0]), T = S.map((s, i) => V[i] > .003 ? s.tiles.map(t => bx(t.getBoundingClientRect())) : []);
    const Q = window.ToastLiquid, ton = Q && Q.on && Q.hx > .5 ? 1 : 0, TQ = ton ? bx({ left: Q.x - Q.hx, top: Q.y - Q.hy, width: Q.hx * 2, height: Q.hy * 2 }) : [0, 0, 0, 0], lem = ton ? Q.lem * dpr : 0;   // liquid toast (toast.js)
    const sg = [B, PL, T, V, PO, [...gs], TQ, ton, lem].flat(3).map(v => Math.round(v * 20)).join();
    const moved = sg !== sig; sig = sg;
    if (!moved) return lens;
    gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    S.forEach((s, i) => {
      if (V[i] <= .003) return;
      const b = B[i], m = 70 * q, lq = i === 0 && ton, bb = lq ? [Math.min(b[0] - b[2], TQ[0] - TQ[2]), Math.max(b[0] + b[2], TQ[0] + TQ[2]), Math.min(b[1] - b[3], TQ[1] - TQ[3]), Math.max(b[1] + b[3], TQ[1] + TQ[3])] : [b[0] - b[2], b[0] + b[2], b[1] - b[3], b[1] + b[3]];   // nav box, grown to hold the toast and the neck
      const x0 = Math.max(0, Math.floor(bb[0] - m)), x1 = Math.min(c.width, Math.ceil(bb[1] + m)), y0 = Math.max(0, Math.floor(bb[2] - m)), y1 = Math.min(c.height, Math.ceil(bb[3] + m));
      if (x1 <= x0 || y1 <= y0) return;
      gl.scissor(x0, c.height - y1, x1 - x0, y1 - y0);                    // only this surface's box (+ shadow reach) is shaded
      TL.fill(0); T[i].forEach((t, j) => TL.set(t, j * 4));
      gl.uniform4f(U.b, ...b); gl.uniform1f(U.f, s.toast ? 1 : -.8); gl.uniform1f(U.v, s.toast ? VEIL_T : VEIL); gl.uniform1f(U.vis, V[i]);
      gl.uniform4f(U.pill, ...PL[i]); gl.uniform1f(U.po, PO[i]); gl.uniform1f(U.g, gs[i]);
      gl.uniform1f(U.nt, T[i].length); gl.uniform4fv(U.tl, TL);
      gl.uniform4f(U.tq, ...TQ); gl.uniform1f(U.lem, lem); gl.uniform1f(U.ton, i === 0 ? ton : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    R.forEach((r, i) => { const f = fr[i].style; f.left = r.left - h.left + 'px'; f.top = r.top - h.top + 'px'; f.width = r.width + 'px'; f.height = r.height + 'px'; f.borderRadius = r.height / 2 * (S[i].toast ? 1 : .8) + 'px'; f.opacity = V[i]; f.display = V[i] > .01 ? 'block' : 'none' });
    { const f = ft.style; f.display = ton ? 'block' : 'none'; if (ton) { f.left = Q.x - Q.hx - h.left + 'px'; f.top = Q.y - Q.hy - h.top + 'px'; f.width = Q.hx * 2 + 'px'; f.height = Q.hy * 2 + 'px'; f.borderRadius = Q.hy + 'px'; f.opacity = 1 } }
    return true;
  }
  function frame(t) {
    const dt = Math.max(0, Math.min((t - last) / 1000, .032)); last = t; raf = 0;
    idle = draw(dt) ? 0 : idle + 1;
    if (idle < 8) raf = requestAnimationFrame(frame);                    // keep going a few frames after the last change (transitions start late)
  }
  const kick = () => { if (!live) return; idle = 0; if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } };

  const on = () => { live = true; root.classList.add('ng-on'); layout(); kick() };
  const off = () => { live = false; cancelAnimationFrame(raf); raf = 0; root.classList.remove('ng-on'); fr.forEach(f => f.style.display = 'none') };

  function start() {
  if (!setup()) return;
  host.prepend(...fr, ft, c);
  const Lq = window.ToastLiquid = window.ToastLiquid || { kicks: [] }; Lq.kicks.push(kick);
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); off() });
  c.addEventListener('webglcontextrestored', () => { U = {}; if (setup()) on() });
  ['pointerdown', 'pointerup', 'pointercancel', 'click', 'keydown'].forEach(ev => host.addEventListener(ev, kick, true));
  ['transitionrun', 'transitionend'].forEach(ev => document.addEventListener(ev, e => { if (e.target.closest && e.target.closest('.nav-host,.tab-host,.jt,.pb-ts')) kick() }, true));
  const mo = new MutationObserver(kick), opt = { attributes: true, subtree: true, attributeFilter: ['style', 'class', 'aria-current'] };
  S.forEach(s => { mo.observe(s.el, opt); (s.wraps || []).forEach(w => mo.observe(w, { attributes: true, attributeFilter: ['class', 'style'] })) }); mo.observe(setW, { attributes: true, attributeFilter: ['class'] }); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const re = () => { if (live) { layout(); kick() } };
  new ResizeObserver(re).observe(navW); new ResizeObserver(re).observe(setW); addEventListener('resize', re); addEventListener('orientationchange', re);
  on();
  }
  if (root.classList.contains('gr-on')) addEventListener('glass-fallback', start, { once: true });   // real glass (glass-real.js) owns the nav; if it gives up, start here
  else start();
})();
