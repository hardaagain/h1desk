/* src/glass/glass-real.js — REAL glass: .panel is drawn into a WebGL texture (HTML-in-Canvas, Chrome 157+) and the shader refracts it under the nav, action bars and toasts. Defines: window.GlassReal */
/* Same shader math as "Dreams dengan lensa kaca" (resep_kaca_glassmorphism.md): refract 1/1.35, 13-tap blur, tint .88/.04/.18, rim 6q, domes, pill, drag lens.
   Rim profile adapted from TheTechBot/liquid-glass-lab. MIT License. Copyright (c) 2026 TheTechBot.
   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
   How it works: <canvas content="drawable"> holds .panel (drawable). Each `paint` event copies the panel into a texture (texElementSubImage2D); updateElementGeometry keeps taps and scroll on the real DOM.
   The shader draws bezel + panel, then the glass surfaces on top, sampling that texture for refraction. Nav, action bars and toasts stay normal DOM above the canvas (icons, text, hit areas); only their glass is drawn here.
   Modals, sheet and the page-transition ghost are appended to <body>, so they stay normal DOM above the canvas and are not refracted (yet).
   Idle = nothing runs. Active = one paint per frame until 8 quiet frames (scroll, transitions, WAAPI animations, mutations).
   Without HTML-in-Canvas (Firefox, Safari, Chrome < 157) or on any failure this file undoes itself and nav-glass.js (overlay glass) takes over via the 'glass-fallback' event. Opt out: ?gl=0 (or ?glass=0 = all glass). Frame HUD: ?glhud. */
(function () {
  const root = document.documentElement, panel = document.querySelector('.panel'), host = document.querySelector('.nav-host');
  const navW = document.getElementById('nav'), setW = document.getElementById('settings');
  const nb = navW && navW.querySelector('.nb'), sb = setW && setW.querySelector('.nb');
  if (!panel || !host || !nb || !sb || /[?&](gl|glass)=0\b/.test(location.search)) return;
  const P = HTMLCanvasElement.prototype;
  if (!('content' in P && 'requestPaint' in P && 'updateElementGeometry' in P) || !window.WebGL2RenderingContext || !('texElementSubImage2D' in WebGL2RenderingContext.prototype)) return;

  const $ = s => host.querySelector(s), MT = 5, DPR_MAX = 2, STRIP = 230, TOP = 130, cs = getComputedStyle;
  const bars = [{ el: nb, wraps: [navW], pill: nb.querySelector('.nb-ind') }, { el: sb, wraps: [setW], pill: sb.querySelector('.nb-ind') },
    ...(window.TabGlass ? TabGlass.surfaces() : []),                     // floating glass tab bars (tab-glass.js): {el, wraps, pill}
    ...['.nb.jact', '.nb.pjact', '.nb.dract'].map($).filter(Boolean).map(el => ({ el }))];
  const toasts = ['j-ts', 'pb-ts', 'dr-ts'].map(id => document.getElementById(id)).filter(Boolean).map(el => ({ el, toast: true }));
  const S = [...bars, ...toasts], NS = S.length, NB = bars.length;
  S.forEach((s, i) => { s.tiles = s.toast ? [] : [...s.el.querySelectorAll('.nb-tile')].slice(0, MT); s.i = i });
  const tiles = S.flatMap(s => s.tiles.map(el => ({ el, s }))), TT = Math.max(1, tiles.length);
  const VEIL = .18, VEIL_T = .32;                                     // recipe mix(c*.88,.04,.18); toasts a bit darker for text

  const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const FS = `#version 300 es
precision highp float;
#define NS ${NS}
#define NB ${NB}
#define TT ${TT}
uniform sampler2D pg;uniform vec2 res;uniform vec4 pr,sb[NS],sp[NS],pb[NS],pf[NS],tl[TT],tp[TT];uniform vec3 bz;uniform vec4 tq;uniform float q,sy,sy2,lem,ton,ns,nt,tv[TT];     // ns / nt: how many surfaces / tiles are packed at the front of the arrays (only the visible ones are uploaded)
out vec4 o;
vec3 bg(vec2 p){vec2 u=(p-pr.xy)/pr.zw;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return bz;vec4 s=texture(pg,u);return mix(bz,s.rgb,s.a);}
float sd(vec2 p,vec4 b,float f){float h=min(b.z,b.w),r;bool cr=f<0.0||f>.95;r=cr?h*abs(f):min(h*f*1.15,h);vec2 d=abs(p-b.xy)-b.zw+r,m=max(d,0.0);float l=cr?length(m):sqrt(sqrt(dot(m*m,m*m)));return l+min(max(d.x,d.y),0.0)-r;}
float cov(float d){return clamp(.5-d,0.0,1.0);}
vec3 blur(vec2 p,float r){
 vec3 c=bg(p);
 for(int i=0;i<6;i++){float a=float(i)*2.39996,d=sqrt((float(i)+.5)/6.0)*r;vec2 o=vec2(cos(a),sin(a))*d;c+=bg(p+o)+bg(p+vec2(-o.x,o.y));}
 return c/13.0;
}
float smin3(float a,float b,float k){float h=max(k-abs(a-b),0.0)/k;return min(a,b)-h*h*h*k/6.0;}
float sdM(vec2 p){return smin3(sd(p,sb[0],-.8),sd(p,tq,1.0),max(lem,.001));}   // nav bar + liquid toast, joined by a smooth-min neck
vec3 glassG(vec2 p,float d,vec2 g,float h,float v){
 float px=q*2.95,t=clamp(-d/(.65*h),0.0,1.0),m=(1.0-t)*(1.0-t);
 float ed=clamp(1.0+d/h,0.0,1.0);
 vec3 n=vec3(g*ed,sqrt(max(1.0-ed*ed,0.0))),rf=refract(vec3(0,0,-1),n,1.0/1.35);
 vec2 offL=rf.xy/max(-rf.z,.2)*h*.4,offO=-g*m*90.0*px*1.02;
 offO*=min(1.0,1.7*h/max(length(offO),.001));
 vec3 c=blur(p+mix(offO,offL,.8),2.5*px);
 c*=1.0-.6*smoothstep(.3,.85,dot(c,vec3(.299,.587,.114)));   // NOT in the recipe: bright pages (white chart cards) would wash out the icons, so darken only where it is bright
 c=mix(c*(.88-(v-.18)*.6),vec3(.04),v);
 float rim=1.0-smoothstep(0.0,6.0*q,-d);
 return c+rim*(.12+.14*abs(n.y))+pow(1.0-n.z,3.0)*.06;
}
vec3 glass(vec2 p,vec4 b,float f,float v){
 float h=min(min(b.z,b.w),93.0*q),d=sd(p,b,f),rr=f<0.0?f:min(1.0,max(f,.25));
 vec2 g=normalize(vec2(sd(p+vec2(1,0),b,rr)-sd(p-vec2(1,0),b,rr),sd(p+vec2(0,1),b,rr)-sd(p-vec2(0,1),b,rr))+1e-5);
 return glassG(p,d,g,h,v);
}
vec3 dome(vec2 p,vec4 b,float f,float w){
 float d=sd(p,b,f),e=clamp(1.0+d/w,0.0,1.0);
 vec2 g=normalize(vec2(sd(p+vec2(1,0),b,f)-d,sd(p+vec2(0,1),b,f)-d)+1e-5);
 return vec3(g*e,sqrt(max(1.0-e*e,0.0)));
}
vec2 bend(vec3 n,float w){
 vec3 a=refract(vec3(0,0,-1),n,1.0/1.1),back=n-a*2.0*dot(n,a),o=refract(a,-normalize(back),1.1);
 return (back.xy-n.xy+o.xy*((back.z+1.2)/max(-o.z,.2)))*w;
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
 vec3 c=bg(p);
 if(p.y>sy||p.y<sy2){                       // bottom strip (nav, action bars, toasts) + top strip (tab bars)
  float sh=0.0;
  for(int i=0;i<NS;i++){
   if(float(i)>=ns)break;
   float vs=sp[i].x;vec4 b=sb[i];vec2 dd=abs(p-b.xy)-b.zw;bool lq=sp[i].w>.5&&ton>.5;
   if(vs<.003||(!lq&&max(dd.x,dd.y)>90.0*q))continue;
   sh=max(sh,vs*(1.0-smoothstep(-20.0*q,50.0*q,lq?sdM(p-vec2(0,14.0*q)):sd(p-vec2(0,14.0*q),b,sp[i].z>.5?1.0:-.8))));
  }
  c*=1.0-.4*sh;
  for(int i=0;i<NS;i++){
   if(float(i)>=ns)break;
   float vs=sp[i].x;vec4 b=sb[i];vec2 dd=abs(p-b.xy)-b.zw;
   if(vs<.003)continue;
   if(sp[i].w>.5&&ton>.5){                       // liquid toast out: ONE merged shape (bar + neck + toast); the normal comes from the merged distance field
    float d=sdM(p);
    if(d<1.0){
     vec2 g=normalize(vec2(sdM(p+vec2(1,0))-sdM(p-vec2(1,0)),sdM(p+vec2(0,1))-sdM(p-vec2(0,1)))+1e-5);
     float aB=sd(p,b,-.8),aT=sd(p,tq,1.0),wB=clamp(.5+.5*(aT-aB)/max(lem,.001),0.0,1.0);
     float h=mix(min(tq.z,tq.w),min(min(b.z,b.w),93.0*q),wB);
     c=mix(c,glassG(p,d,g,max(h,1.0),sp[i].y),cov(d)*vs);
    }
    continue;
   }
   if(max(dd.x,dd.y)>2.0)continue;
   float f=sp[i].z>.5?1.0:-.8,a=cov(sd(p,b,f));
   if(a>0.0)c=mix(c,glass(p,b,f,sp[i].y),a*vs);
  }
  for(int j=0;j<TT;j++){
   if(float(j)>=nt)break;
   vec4 t=tl[j];vec2 dd=abs(p-t.xy)-t.zw;
   if(tv[j]<.003||max(dd.x,dd.y)>2.0)continue;
   float d=sd(p,t,-.734),a=cov(d);
   if(a>0.0){float w=min(t.z,t.w);vec3 n=dome(p,t,-.734,w);
    c=mix(c,glass(p+bend(n,w),tp[j],-.8,.18)+pow(1.0-n.z,4.0)*.14+.012+.04*(1.0-smoothstep(0.0,3.0*q,-d)),a*tv[j]);}
  }
  for(int i=0;i<NS;i++){                    // indicator pill + drag lens of every bar that has an indicator (nav, settings, tab bars, + buttons)
   if(float(i)>=ns)break;
   float vs=sp[i].x,po=pf[i].x,g=pf[i].y;vec4 b=sb[i],pill=pb[i];
   if(vs<.003||sp[i].z>.5||(po<.003&&g<.01))continue;
   c=mix(c,glass(p,pill,-.734,.18)+vec3(.13),cov(sd(p,pill,-.734))*(1.0-g)*po*vs);
   if(g>.01){
    vec4 L=pill+vec4(0,0,42,50)*q*g;float ld=sd(p,L,-.734);
    c*=1.0-.3*g*(1.0-smoothstep(0.0,40.0*q,ld))*step(0.0,ld);
    if(cov(ld)>0.0){
     vec3 n=dome(p,L,-.734,62.0*q),a=refract(vec3(0,0,-1),n,1.0/1.35);
     vec2 off=a.xy/max(-a.z,.2)*85.0*q,x1=p+off*.95,x2=p+off,x3=p+off*1.05;
     vec3 k1=bg(x1),k2=bg(x2),k3=bg(x3);
     k1=mix(k1,glass(x1,b,-.8,.18),cov(sd(x1,b,-.8)));k2=mix(k2,glass(x2,b,-.8,.18),cov(sd(x2,b,-.8)));k3=mix(k3,glass(x3,b,-.8,.18),cov(sd(x3,b,-.8)));
     vec3 l=vec3(k1.r,k2.g,k3.b);
     float rim=1.0-smoothstep(0.0,4.0*q,-ld);
     l+=.04+rim*(.25+.35*abs(n.y))+pow(1.0-n.z,3.0)*.18;
     c=mix(c,l,cov(ld)*g);
    }
   }
  }
 }
 o=vec4(c,1);
}`;

  const c = document.createElement('canvas'); c.id = 'gr'; c.setAttribute('content', 'drawable'); c.setAttribute('aria-hidden', 'false');
  const gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : (console.warn('glass-real shader:', gl.getShaderInfoLog(o)), null) };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['pg', 'res', 'pr', 'pb', 'pf', 'sb', 'sp', 'tl', 'tp', 'tv', 'bz', 'q', 'sy', 'sy2', 'tq', 'lem', 'ton', 'ns', 'nt'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(n => gl.texParameteri(gl.TEXTURE_2D, n, gl.CLAMP_TO_EDGE));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(U.pg, 0);

  let dpr = 1, q = 1, tw = 0, th = 0, px0 = 0, py0 = 0, raf = 0, idle = 0, last = 0, sig = '', fails = 0, ready = false, live = true;
  const gs = new Float32Array(NS), PB = new Float32Array(NS * 4), PF = new Float32Array(NS * 4), SB = new Float32Array(NS * 4), SP = new Float32Array(NS * 4), TL = new Float32Array(TT * 4), TP = new Float32Array(TT * 4), TV = new Float32Array(TT);
  const t0 = performance.now(), hud = /[?&]glhud\b/.test(location.search) ? Object.assign(document.createElement('div'), { id: 'gr-hud' }) : null;
  let nP = 0, msP = 0;
  hud && setInterval(() => { hud.textContent = 'glass-real\n' + nP + ' paints/s' + (nP ? '\n' + (msP / nP).toFixed(1) + ' ms js/paint' : '\nidle') + '\ndpr ' + dpr; nP = msP = 0 }, 1000);   // timer, so it reads 0 when nothing is repainting

  const pos = () => { const k = cs(panel); px0 = parseFloat(k.left) || 0; py0 = parseFloat(k.top) || 0 };   // where the panel is laid out inside the canvas (offsetLeft is 0 for canvas children)
  function layout() {                                                  // on resize only
    dpr = Math.min(devicePixelRatio || 1, DPR_MAX);
    c.width = Math.max(1, Math.round(c.clientWidth * dpr)); c.height = Math.max(1, Math.round(c.clientHeight * dpr));
    pos();
    q = nb.offsetHeight * dpr / 186;                                   // recipe unit: the bar is 186 units tall
    const bz = (cs(document.body).backgroundColor.match(/[\d.]+/g) || [8, 9, 11]).map(v => v / 255);
    gl.viewport(0, 0, c.width, c.height);
    gl.uniform2f(U.res, c.width, c.height); gl.uniform1f(U.q, q); gl.uniform3f(U.bz, bz[0], bz[1], bz[2]);
    gl.uniform1f(U.sy, Math.max(0, c.height - STRIP * dpr)); gl.uniform1f(U.sy2, TOP * dpr); gl.uniform4f(U.pr, px0 * dpr, py0 * dpr, panel.offsetWidth * dpr, panel.offsetHeight * dpr);
    sig = ''; tw = th = 0;
  }
  const vis = s => { let v = 1; for (const e of [s.el, ...(s.wraps || [])]) { const k = cs(e); if (k.visibility === 'hidden') return 0; v *= +k.opacity } return v };
  const bx = (r, o) => [(r.left - o.left + r.width / 2) * dpr, (r.top - o.top + r.height / 2) * dpr, r.width / 2 * dpr, r.height / 2 * dpr];

  function draw(dt) {                                                  // reads first, writes after. true = something changed
    const o = c.getBoundingClientRect();
    const V = S.map(vis), B = S.map(s => bx(s.el.getBoundingClientRect(), o)), PL = S.map(s => s.pill ? bx(s.pill.getBoundingClientRect(), o) : [0, 0, 0, 0]), PO = S.map(s => s.pill ? +cs(s.pill).opacity : 0);
    const TB = tiles.map(t => V[t.s.i] > .003 ? bx(t.el.getBoundingClientRect(), o) : [0, 0, 0, 0]), target = S.map(s => s.el.classList.contains('dragging') ? 1 : 0);
    let lens = false; S.forEach((_, i) => { gs[i] += (target[i] - gs[i]) * Math.min(1, dt * 14); if (Math.abs(target[i] - gs[i]) < .01) gs[i] = target[i]; if (gs[i] !== target[i]) lens = true });
    const Q = window.ToastLiquid, ton = Q && Q.on && Q.hx > .5 ? 1 : 0, TQ = ton ? bx({ left: Q.x - Q.hx, top: Q.y - Q.hy, width: Q.hx * 2, height: Q.hy * 2 }, o) : [0, 0, 0, 0], lem = ton ? Q.lem * dpr : 0;   // liquid toast (toast.js)
    const key = [B, PL, TB, V, PO, [...gs], TQ, ton, lem].flat(2).map(v => Math.round(v * 20)).join(), moved = key !== sig; sig = key;
    const vi = S.map((_, i) => i).filter(i => V[i] > .003), vk = S.map(() => -1); vi.forEach((i, k) => vk[i] = k);   // pack only the visible surfaces/tiles: the shader loops ns / nt times, not NS / TT
    vi.forEach((i, k) => { SB.set(B[i], k * 4); SP.set([V[i], S[i].toast ? VEIL_T : VEIL, S[i].toast ? 1 : 0, i === 0 ? 1 : 0], k * 4); PB.set(PL[i], k * 4); PF.set([PO[i], gs[i], 0, 0], k * 4) });
    let nt = 0; tiles.forEach((t, j) => { if (vk[t.s.i] < 0) return; TL.set(TB[j], nt * 4); TP.set(B[t.s.i], nt * 4); TV[nt] = V[t.s.i]; nt++ });
    gl.uniform1f(U.ns, vi.length); gl.uniform1f(U.nt, nt);
    gl.uniform4fv(U.sb, SB); gl.uniform4fv(U.sp, SP); gl.uniform4fv(U.tl, TL); gl.uniform4fv(U.tp, TP); gl.uniform1fv(U.tv, TV);
    gl.uniform4fv(U.pb, PB); gl.uniform4fv(U.pf, PF); gl.uniform4f(U.tq, ...TQ); gl.uniform1f(U.lem, lem); gl.uniform1f(U.ton, ton);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return moved || lens;
  }

  function undo() {                                                    // any failure: give the panel back to <body>, let nav-glass.js take over
    live = false; cancelAnimationFrame(raf); c.onpaint = null;
    document.body.prepend(panel); panel.removeAttribute('drawable'); c.remove(); hud && hud.remove();
    const Lu = window.ToastLiquid; Lu && (Lu.kicks = Lu.kicks.filter(f => f !== kick));
    root.classList.remove('gr-on', 'ng-on'); window.GlassReal = null; dispatchEvent(new Event('glass-fallback'));
  }
  const spin = () => document.getAnimations().some(a => a.playState === 'running' && a.effect && (a.effect.getComputedTiming().iterations !== Infinity || panel.contains(a.effect.target)));   // endless ones count only inside the panel (skeleton shimmer): they are part of the texture

  c.onpaint = () => {
    if (!live || document.hidden) return;
    const t = performance.now();
    try {
      const w = Math.ceil(panel.offsetWidth * dpr), h = Math.ceil(panel.offsetHeight * dpr);
      if (!w || !h) return;
      if (tw && c.width !== Math.round(c.clientWidth * dpr)) layout();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      if (tw !== w || th !== h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); tw = w; th = h }
      gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, panel, { width: w, height: h });
      c.updateElementGeometry(panel, { canvasTransform: new DOMMatrix().translate(px0, py0) });
      const changed = draw(Math.max(0, Math.min((t - last) / 1000, .032))); last = t;
      idle = changed ? 0 : idle + 1; ready = true; fails = 0;
    } catch (e) {
      if (++fails > 30 || (!ready && t - t0 > 3000)) { console.warn('glass-real off:', e); undo(); return }
    }
    if (hud) { nP++; msP += performance.now() - t }
    if (idle < 8 || spin()) sched();
  };
  // raf is cleared BEFORE requestPaint: if no paint event comes back (hidden tab, skipped frame) the next kick() can still restart the loop
  const sched = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; c.requestPaint() }) };
  const kick = () => { if (live) { idle = 0; sched() } };

  document.body.prepend(c); panel.setAttribute('drawable', ''); c.append(panel);
  root.classList.add('gr-on', 'ng-on'); hud && document.body.append(hud);
  layout();
  panel.addEventListener('scroll', kick, { capture: true, passive: true });
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'input', 'focusin', 'focusout', 'keydown'].forEach(ev => document.addEventListener(ev, kick, { capture: true, passive: true }));
  ['transitionrun', 'transitionend', 'animationstart', 'animationend'].forEach(ev => document.addEventListener(ev, kick, true));
  const mo = new MutationObserver(kick), opt = { attributes: true, subtree: true, attributeFilter: ['style', 'class', 'hidden', 'aria-current'] };
  mo.observe(panel, { attributes: true, subtree: true, childList: true, characterData: true }); S.forEach(s => { mo.observe(s.el, opt); (s.wraps || []).forEach(w => mo.observe(w, { attributes: true, attributeFilter: ['class', 'style'] })) }); mo.observe(setW, { attributes: true, attributeFilter: ['class'] }); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new ResizeObserver(() => { if (live) { layout(); kick() } }).observe(c);
  document.addEventListener('visibilitychange', kick); document.fonts && document.fonts.ready.then(kick);
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); undo() });
  const Lq = window.ToastLiquid = window.ToastLiquid || { kicks: [] }; Lq.kicks.push(kick);
  window.GlassReal = { canvas: c, kick, undo };
  c.requestPaint();
})();
