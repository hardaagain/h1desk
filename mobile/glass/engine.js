/* mobile/glass/engine.js — Glass engine: one fixed <canvas id="gl"> behind the DOM, one active screen at a time. Glass.use(screen) switches; Glass.wake() asks for a frame (it only paints while something changes). A screen = { panes:[{x,y,w,h,r,t,o,g}], lenses:[{x,y,w,h,r,l,t,a}], goo:null|{a,b,k}, tick(dt, now) -> true while animating }. Pane: x,y = centre, w,h = half size, r radius, t tint (palette grey added to black), o outer glow, g rim glow. Lens: l = lift 0..1, t tint, a alpha. goo: pane index a is merged with pane index b (neck thickness k). Also sets --s, --ox, --oy on <html>: the .stage (1449 x 2576 design px) scales with them. Opt-out: ?glass=off. */
Object.assign(Glass, (() => {
  const W = 1449, H = 2576, MP = 6, ML = 3;
  let gl, cv, U, screen, raf = 0, last = 0, q = 1, ox = 0, oy = 0;
  const f = (n, a) => { while (a.length < n * 4) a.push(0); return a; };

  function init() {
    cv = document.getElementById('gl');
    gl = !/[?&]glass=off/.test(location.search) && cv.getContext('webgl', { antialias: false });
    if (!gl) return (document.documentElement.dataset.glass = 'off', false);
    const pr = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, Glass.FS]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
      gl.attachShader(pr, o);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const k of ['res', 'off', 'q', 'NP', 'NL', 'GI', 'GJ', 'K', 'PB[0]', 'PP[0]', 'LB[0]', 'LP[0]', 'GB']) U[k] = gl.getUniformLocation(pr, k);
    cv.addEventListener('webglcontextlost', e => e.preventDefault());
    cv.addEventListener('webglcontextrestored', () => { init(); fit(); });
    return true;
  }
  function fit() {                                   // design box centred in the window, scaled to fit
    const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, s = Math.min(w / W, h / H);
    ox = (w - W * s) / 2; oy = (h - H * s) / 2; q = s * dpr;
    const r = document.documentElement.style; r.setProperty('--s', s); r.setProperty('--ox', ox + 'px'); r.setProperty('--oy', oy + 'px');
    if (!gl) return;
    cv.width = w * dpr; cv.height = h * dpr; gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(U.res, cv.width, cv.height); gl.uniform2f(U.off, ox * dpr, oy * dpr); gl.uniform1f(U.q, q);
    wake();
  }
  function draw() {
    const P = screen.panes, L = screen.lenses, g = screen.goo, pb = [], pp = [], lb = [], lp = [];
    for (const p of P) { pb.push(p.x, p.y, p.w, p.h); pp.push(p.r, p.t || 0, p.g || 0, p.o || 0); }
    for (const l of L) { lb.push(l.x, l.y, l.w, l.h); lp.push(l.r, l.l || 0, l.t || 0, l.a === undefined ? 1 : l.a); }
    gl.uniform4fv(U['PB[0]'], f(MP, pb)); gl.uniform4fv(U['PP[0]'], f(MP, pp));
    gl.uniform4fv(U['LB[0]'], f(ML, lb)); gl.uniform4fv(U['LP[0]'], f(ML, lp));
    gl.uniform1f(U.NP, P.length); gl.uniform1f(U.NL, L.length);
    const j = g && P[g.b];
    gl.uniform1f(U.GI, g ? g.a : -1); gl.uniform1f(U.GJ, g ? g.b : -1); gl.uniform1f(U.K, g ? g.k : 0);
    gl.uniform4f(U.GB, j ? j.x : 0, j ? j.y : 0, j ? j.w : 0, j ? j.h : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const d = document.documentElement.dataset; if (d.glass === 'pending') requestAnimationFrame(() => { delete d.glass; });   // first glass frame is out: drop the flat skeleton
  }
  function frame(now) {
    raf = 0; const dt = Math.min((now - last) / 1000 || .016, .032); last = now;
    const busy = screen.tick(dt, now);
    if (gl) draw();
    if (busy) wake();
  }
  function wake() { if (!raf && screen) raf = requestAnimationFrame(frame); }
  function use(s) { screen = s; wake(); }
  return { init, fit, use, wake, on: () => !!gl };
})());
