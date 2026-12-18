/* mobile/glass/morph.js — Morph(svg, icons, M): one SVG whose icon morphs into another. icons = array of icons, each an array of "strands" (path strings on any grid, up to 6). Every strand is sampled into M points once (getPointAtLength), then blended point by point; a strand that exists in only one of two icons just fades. morph.set(pos): pos = fractional icon index (0 .. n-1), 1.5 = halfway between icon 1 and 2 (eased, clamped at the ends). Strokes use currentColor from the svg. */
window.Morph = (svg, icons, M = 28) => {
  const NS = 'http://www.w3.org/2000/svg', n = Math.max(...icons.map(i => i.length)), probe = svg.appendChild(document.createElementNS(NS, 'path'));
  const pts = icons.map(strands => Array.from({ length: n }, (_, k) => {
    if (!strands[k]) return null; probe.setAttribute('d', strands[k]); const L = probe.getTotalLength();
    return Array.from({ length: M }, (_, j) => { const p = probe.getPointAtLength(L * j / (M - 1)); return [p.x, p.y]; });
  }));
  probe.remove();
  // line up each strand with its partner (start point and direction) so the blend does not twist; done once per neighbouring pair
  const closed = p => Math.hypot(p[0][0] - p[M - 1][0], p[0][1] - p[M - 1][1]) < .05;
  const align = (P, Q) => {
    const cyc = closed(P) && closed(Q); let best = Infinity, out = Q;
    for (const rev of [0, 1]) for (let s = 0; s < (cyc ? M : 1); s++) {
      const R = P.map((_, j) => Q[rev ? ((M - 1 - j + s) % M + M) % M : (j + s) % M]), c = P.reduce((a, p, j) => a + (p[0] - R[j][0]) ** 2 + (p[1] - R[j][1]) ** 2, 0);
      if (c < best) { best = c; out = R; }
    }
    return out;
  };
  const pair = pts.slice(0, -1).map((A, a) => A.map((P, k) => { const Q = pts[a + 1][k]; return P && Q ? [P, align(P, Q)] : [P || Q, Q || P]; }));
  const paths = Array.from({ length: n }, () => svg.appendChild(document.createElementNS(NS, 'path')));
  return {
    set(pos) {
      const a = Math.max(0, Math.min(icons.length - 2, Math.floor(pos))), b = a + 1, u = Math.max(0, Math.min(1, pos - a)), t = u * u * (3 - 2 * u);
      paths.forEach((el, k) => {
        const A = pts[a][k], B = pts[b][k], alpha = (A ? 1 - t : 0) + (B ? t : 0);
        if (!alpha) return el.style.strokeOpacity = 0;
        const [P, Q] = pair[a][k];
        el.setAttribute('d', 'M' + P.map((p, j) => (p[0] + (Q[j][0] - p[0]) * t).toFixed(2) + ' ' + (p[1] + (Q[j][1] - p[1]) * t).toFixed(2)).join('L'));
        el.style.strokeOpacity = alpha;
      });
    }
  };
};
