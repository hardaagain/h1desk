/* @frag src/journal/js/selection.js — hold-a-card select mode + action bar: setMode enter enterSel dStop exit. Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: setMode enter enterSel dStop exit */
  function setMode(m) {
    if (m) $('ts').classList.remove('on');
    pg.classList.toggle('hold', m === 'hold'); pg.classList.toggle('sel', m === 'sel');
    body.classList.toggle('jact', m !== ''); body.classList.toggle('jhold', m === 'hold'); body.classList.toggle('jsel', m === 'sel');
  }
  function enter(it) { held = +it.dataset.i; it.classList.add('held'); setMode('hold'); ht = Date.now(); buzz(12); }
  function enterSel() {
    sm = true; sset = new Set([held]); held = null;
    pg.querySelectorAll('.item.held,.al.held').forEach(x => x.classList.remove('held'));
    setMode('sel'); mark(); toast('Tap a card to select');
  }
  function dStop(show) { if (!dt) return; clearTimeout(dt); dt = null; $('dl').classList.remove('go'); if (show) pop(); }
  function exit() {
    dStop(false); $('pop').classList.remove('on');
    held = null; sm = false; sset.clear(); setMode('');
    pg.querySelectorAll('.item.held,.item.sl,.al.held,.al.sl').forEach(x => x.classList.remove('held', 'sl'));
  }
