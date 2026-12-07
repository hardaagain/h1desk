/* @frag src/journal/js/feedback.js — toast, pop, buzz. Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: toast pop buzz */
  function toast(m) { const e = $('ts'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 1600); }
  function pop() { const e = $('pop'); e.classList.add('on'); clearTimeout(pt); pt = setTimeout(() => e.classList.remove('on'), 1300); }
  function buzz(n) { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} }
