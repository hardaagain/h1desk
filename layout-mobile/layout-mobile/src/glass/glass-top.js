/* src/glass/glass-top.js — WebGL glass edge (rim + bevel light, recipe numbers) on top of the Settings sheet and the add/edit modals. Defines: (none, self-mounting) */
/* Why a canvas ABOVE the dialogs: the backdrops blur everything under them (CSS, on purpose), so glass drawn under a dialog would be blurred away. This canvas only adds light on the dialog's own edge
   (premultiplied, alpha = light), never a tint, so text underneath is untouched. Works with or without real-glass mode (glass-real.js). Opt out: ?gt=0 (or ?glass=0 = all glass).
   Rim profile adapted from TheTechBot/liquid-glass-lab. MIT License. Copyright (c) 2026 TheTechBot.
   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE. */
(function () {
  if (/[?&](gt|glass)=0\b/.test(location.search)) return;
  const root = document.documentElement, nb = document.querySelector('#nav .nb'), cs = getComputedStyle, SEL = '.sheet,.jm,.pm';
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 res;uniform vec4 b;uniform float f,q,vis;
float sd(vec2 p,vec4 b,float f){float h=min(b.z,b.w),r;bool cr=f<0.0||f>.95;r=cr?h*abs(f):min(h*f*1.15,h);vec2 d=abs(p-b.xy)-b.zw+r,m=max(d,0.0);float l=cr?length(m):sqrt(sqrt(dot(m*m,m*m)));return l+min(max(d.x,d.y),0.0)-r;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);float d=sd(p,b,f),a=clamp(.5-d,0.0,1.0);
 if(a<=0.0){gl_FragColor=vec4(0.0);return;}
 float h=min(min(b.z,b.w),93.0*q),rr=f<0.0?f:min(1.0,max(f,.25));
 vec2 g=normalize(vec2(sd(p+vec2(1,0),b,rr)-sd(p-vec2(1,0),b,rr),sd(p+vec2(0,1),b,rr)-sd(p-vec2(0,1),b,rr))+1e-5);
 float ed=clamp(1.0+d/h,0.0,1.0);vec3 n=vec3(g*ed,sqrt(max(1.0-ed*ed,0.0)));
 float rim=1.0-smoothstep(0.0,6.0*q,-d),l=(rim*(.12+.14*abs(n.y))+pow(1.0-n.z,3.0)*.06)*a*vis;
 gl_FragColor=vec4(vec3(l),l);
}`;
  const c = document.createElement('canvas'); c.id = 'gt'; c.setAttribute('aria-hidden', 'true');
  const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) return;
  const P = gl.createProgram(); gl.attachShader(P, vs); gl.attachShader(P, fs); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return;
  gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['res', 'b', 'f', 'q', 'vis'].forEach(n => U[n] = gl.getUniformLocation(P, n));
  gl.clearColor(0, 0, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST);

  let dpr = 1, q = 1, raf = 0, idle = 0, sig = '', drawn = false;
  const spin = () => document.getAnimations().some(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity);
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = Math.max(1, Math.round(c.clientWidth * dpr)); c.height = Math.max(1, Math.round(c.clientHeight * dpr));
    q = (nb ? nb.offsetHeight : 57) * dpr / 186;                       // same unit as the nav glass, so the bevel matches
    gl.viewport(0, 0, c.width, c.height); gl.uniform2f(U.res, c.width, c.height); gl.uniform1f(U.q, q); sig = '';
  }
  function draw() {                                                    // reads first, writes after. true = changed
    const R = [];
    document.querySelectorAll(SEL).forEach(e => {
      const k = cs(e), v = k.visibility === 'hidden' ? 0 : +k.opacity; if (v <= .003) return;
      const r = e.getBoundingClientRect(), sheet = e.classList.contains('sheet'), h = r.height + (sheet ? 200 : 0);   // sheet: bottom corners stay off screen
      R.push({ v, x: (r.left + r.width / 2) * dpr, y: (r.top + h / 2) * dpr, hx: r.width / 2 * dpr, hy: h / 2 * dpr, rad: (parseFloat(k.borderTopLeftRadius) || 24) * dpr });
    });
    const s = R.map(r => [r.v, r.x, r.y, r.hx, r.hy].map(n => Math.round(n * 20)).join()).join('|'); if (s === sig) return false; sig = s;
    if (!R.length && !drawn) return true;
    gl.scissor(0, 0, c.width, c.height); gl.clear(gl.COLOR_BUFFER_BIT); drawn = R.length > 0;
    R.forEach(r => {
      const m = 4, x0 = Math.max(0, Math.floor(r.x - r.hx - m)), x1 = Math.min(c.width, Math.ceil(r.x + r.hx + m)), y0 = Math.max(0, Math.floor(r.y - r.hy - m)), y1 = Math.min(c.height, Math.ceil(r.y + r.hy + m));
      if (x1 <= x0 || y1 <= y0) return;
      gl.scissor(x0, c.height - y1, x1 - x0, y1 - y0);
      gl.uniform4f(U.b, r.x, r.y, r.hx, r.hy); gl.uniform1f(U.f, -r.rad / Math.min(r.hx, r.hy)); gl.uniform1f(U.vis, r.v); gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    return true;
  }
  const frame = () => { raf = 0; idle = draw() ? 0 : idle + 1; if (idle < 8 || spin()) raf = requestAnimationFrame(frame) };
  const kick = () => { idle = 0; if (!raf) raf = requestAnimationFrame(frame) };

  document.body.append(c); root.classList.add('gt-on'); layout();
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click'].forEach(ev => document.addEventListener(ev, kick, { capture: true, passive: true }));
  ['transitionrun', 'transitionend'].forEach(ev => document.addEventListener(ev, kick, true));
  new MutationObserver(kick).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  new ResizeObserver(() => { layout(); kick() }).observe(c); addEventListener('orientationchange', () => { layout(); kick() });
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.remove('gt-on'); c.remove() });
  kick();
})();
