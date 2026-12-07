/* @frag src/analytics/js/album-picker.js — album chips picker (loops both ways): centerOn wrap choose buildAl markAl. Shares the closure of the analytics IIFE (built by build.py, not loadable alone). defines: centerOn wrap choose buildAl markAl settle */
  function centerOn(i, smooth, k) {   // k = a given copy; without it the copy closest to the centre, so it takes the shortest way
    const cs = chips(), n = cs.length / cp, mid = sc.scrollLeft + sc.clientWidth / 2; let c = null, bd = 1e9;
    for (let j = 0; j < cp; j++) {
      const x = cs[j * n + i], d = k === undefined ? Math.abs(x.offsetLeft + x.offsetWidth / 2 - mid) : j === k ? 0 : 1;
      if (d < bd) { bd = d; c = x; }
    }
    sc.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - sc.clientWidth / 2, behavior: smooth && !Spr.calm.matches ? 'smooth' : 'auto' });
  }
  function wrap() {   // centre drifted into another copy: shift by whole sets, nothing changes on screen
    if (cp < 2) return;
    const cs = chips(), n = cs.length / cp, ws = cs[n].offsetLeft - cs[0].offsetLeft;
    const k = Math.floor((sc.scrollLeft + sc.clientWidth / 2 - (cs[mc * n].offsetLeft - G / 2)) / ws);
    if (k) sc.scrollLeft -= k * ws;
  }
  function choose(n) {
    if (n === sel) return;
    sel = n; load(); markAl(); clearTimeout(tm);
    ct.className = 'an-ct in-r'; render(); tm = setTimeout(() => { ct.className = 'an-ct'; }, 460);
  }
  const settle = () => { if (!sc) return; wrap(); choose(near === 0 ? null : albums[near - 1].id); };   // wrap first, so the centring in choose() aims at the final copy
  function buildAl() {
    const items = [{ id: null, name: 'All', icon: 'grid' }].concat(albums), n = items.length;
    mc = n < 2 ? 0 : Math.min(8, Math.max(1, Math.ceil(2.5 * (al.clientWidth || 340) / (n * 68))));   // enough copies that a fling never reaches an end
    cp = n < 2 ? 1 : 2 * mc + 1;                                                                       // only "All": nothing to loop
    const chip = (x, k) => `<button class="an-ch" type="button" data-a="${x.id ?? ''}" aria-pressed="${x.id === sel}"${k === mc ? '' : ' aria-hidden="true" tabindex="-1"'}>${ic(IC[x.icon] ? x.icon : 'folder')}${esc(x.name)}</button>`;
    let h = ''; for (let k = 0; k < cp; k++) h += items.map(x => chip(x, k)).join('');
    al.innerHTML = `<span class="an-win"></span><div class="an-sc${n < 2 ? ' one' : ''}">${h}</div>`;
    win = al.firstChild; sc = al.lastChild;
    sc.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); clearTimeout(st); st = setTimeout(settle, 140); }, { passive: true });
    chips().forEach(b => Press(b, { scale: .94 }));
    ro2 && ro2.disconnect(); ro2 = new ResizeObserver(() => { centerOn(idxSel(), false, mc); paint(); }); ro2.observe(sc);
    centerOn(idxSel(), false, mc); paint();
  }
  function markAl() { chips().forEach(b => b.setAttribute('aria-pressed', b.dataset.a === (sel === null ? '' : String(sel)))); centerOn(idxSel(), true); }
