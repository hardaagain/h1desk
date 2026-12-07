/* src/app/pages.js — Pages.show(i): router + page transition (ghost of old page leaves, new page enters; WAAPI transform/opacity) */
/* PAGE TRANSITION (apple-design): both pages move on the same axis, old page leaves toward the side the new one came from (1/3 distance = parallax).
   Critically damped curve, never locks input, interrupt restarts from the LIVE on-screen value. Reduced motion = short cross-fade. transform + opacity only (WAAPI). */
const PG_EASE = 'cubic-bezier(.32,.72,0,1)';
let prevPg = 0, inAs = [];
const livePg = el => { const c = getComputedStyle(el); return { opacity: c.opacity, transform: c.transform }; };
function ghostOf(sec, from, panel) {                       // frozen copy of the outgoing page, laid exactly over it
  const pr = panel.getBoundingClientRect(), r = sec.getBoundingClientRect();
  const g = document.createElement('div'); g.className = 'pg-ghost';
  g.style.cssText = 'left:' + pr.left + 'px;top:' + pr.top + 'px;width:' + pr.width + 'px;height:' + pr.height + 'px;border-radius:' + getComputedStyle(panel).borderRadius;
  const c = sec.cloneNode(true); c.removeAttribute('hidden');
  c.style.cssText = 'position:absolute;margin:0;left:' + (r.left - pr.left) + 'px;top:' + (r.top - pr.top) + 'px;width:' + r.width + 'px;opacity:' + from.opacity + ';transform:' + from.transform;
  g.append(c); document.body.append(g); return [g, c];
}
window.Pages = {
  show(i) {
    Journal.exit();
    window.PlaybookPage && PlaybookPage.exit();
    const panel = document.querySelector('.panel'), secs = [...panel.querySelectorAll(':scope > .pg')];
    const old = secs.find(s => !s.hidden), next = secs.find(s => +s.dataset.page === i);
    const calm = Spr.calm.matches, dir = i > prevPg ? 1 : -1; prevPg = i;
    if (old && old !== next) {
      const from = livePg(old);                            // presentation value (mid-flight if interrupted)
      inAs.forEach(a => a.cancel()); inAs = [];
      const [g, c] = ghostOf(old, from, panel);
      const done = c.animate([{ opacity: from.opacity }, { opacity: 0 }], { duration: calm ? 120 : 150, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' });
      if (!calm) c.animate([{ transform: from.transform }, { transform: 'translateX(' + (-dir * 14) + 'px)' }], { duration: 420, easing: PG_EASE, fill: 'forwards' });
      done.onfinish = () => g.remove();
      setTimeout(() => g.remove(), 700);                   // safety
    }
    secs.forEach(s => { s.hidden = s !== next; });
    panel.scrollTop = 0;
    inAs = calm
      ? [next.animate({ opacity: [0, 1] }, { duration: 200, delay: 50, easing: 'ease-out', fill: 'backwards' })]
      : [next.animate({ transform: ['translateX(' + dir * 40 + 'px)', 'none'] }, { duration: 460, easing: PG_EASE }),
         next.animate({ opacity: [0, 1] }, { duration: 260, delay: 80, easing: 'ease-out', fill: 'backwards' })];
    if (i === 0) OverviewPage.enter();     // replay entrance
    if (i === 3) AnalyticsPage.enter();    // re-pull journal data
  }
};
