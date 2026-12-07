/* @frag src/analytics/js/tabs.js — tabs mark/go + public API: AnalyticsPage.enter, Analytics.setSource. Shares the closure of the analytics IIFE (built by build.py, not loadable alone). defines: mark go */
  function mark() {
    sg.style.setProperty('--i', T.indexOf(tab));
    pg.querySelectorAll('.an-tbn').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
  }
  // same as the playbook: direction follows tab order, a new tap restarts the transition (never locks input)
  function go(t) {
    if (t === tab) return;
    const d = T.indexOf(t) > T.indexOf(tab) ? 'r' : 'l';
    tab = t; mark(); clearTimeout(tm);
    ct.className = 'an-ct out-' + d;
    tm = setTimeout(() => { render(); ct.className = 'an-ct in-' + d; tm = setTimeout(() => { ct.className = 'an-ct'; }, 460); }, 160);
  }
  pg.addEventListener('click', e => {
    const t = e.target.closest('.an-tbn'); if (t) return go(t.dataset.t);
    const c = e.target.closest('.an-ch');
    if (c) { const v = c.dataset.a; return choose(v === '' ? null : albums.find(x => String(x.id) === v).id); }
    const b = e.target.closest('.an-nv'); if (b && !b.disabled) slideCal(+b.dataset.d);
  });
  pg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=tab]')) { e.preventDefault(); e.target.click(); } });
  load(); buildAl(); mark(); render();
  window.AnalyticsPage = { enter() { clearTimeout(tm); ct.className = 'an-ct'; load(); buildAl(); render(); } };
  window.Analytics = { setSource(src) { SRC = src; AnalyticsPage.enter(); } };
