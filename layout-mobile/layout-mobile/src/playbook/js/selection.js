/* @frag src/playbook/js/selection.js — hold-a-card select mode + action bar, PlaybookPage.exit: sel setMode enter dStop exit. Shares the closure of the playbook IIFE (built by build.py, not loadable alone). defines: sel setMode enter dStop exit */
  function sel() { ct.querySelectorAll('.pb-it').forEach(x => x.classList.toggle('sl', sset.has(x.dataset.id))); J('cn').textContent = sset.size; }
  function setMode(m) {
    if (m) $('ts').classList.remove('on');
    pg.classList.toggle('hold', m === 'hold'); pg.classList.toggle('sel', m === 'sel');
    body.classList.toggle('pjact', m !== ''); body.classList.toggle('pjhold', m === 'hold'); body.classList.toggle('pjsel', m === 'sel');
  }
  function enter(it) { held = it.dataset.id; it.classList.add('held'); setMode('hold'); ht = Date.now(); buzz(12); }
  function dStop(show) {
    if (!dt) return;
    clearTimeout(dt); dt = 0; J('dl').classList.remove('go');
    if (show) { const p = J('pop'); p.classList.add('on'); clearTimeout(pt); pt = setTimeout(() => p.classList.remove('on'), 1300); }
  }
  function exit() {
    dStop(false); J('pop').classList.remove('on');
    held = null; sm = false; sset.clear(); setMode('');
    ct.querySelectorAll('.held,.sl').forEach(x => x.classList.remove('held', 'sl'));
  }
  window.PlaybookPage = { exit };
