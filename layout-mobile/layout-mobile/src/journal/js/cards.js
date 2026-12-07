/* @frag src/journal/js/cards.js — trade/album cards and grid render: sym chart shots card mark draw. Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: sym chart shots card mark draw FTF */
  function sym(k) {
    const s = S[k];
    if (s.t) return `<span class="sy" style="background:${s.c}">${s.t}</span>`;
    const b = BAR.replace('COL', s.c);
    return `<span class="sy" style="background:${s.c}"><svg viewBox="8 17 84 56" aria-hidden="true"><g>${b}</g><g transform="translate(-19.5 25)">${b}</g><g transform="translate(19.5 25)">${b}</g></svg></span>`;
  }
  function chart(sd) {
    const r = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
    let o = '';
    for (let i = 0; i < 4; i++) {
      const x = 12 + i * 18, h = 8 + r() * 22, t = 62 - i * 10 - r() * 5;
      o += `<line x1="${x + 5}" x2="${x + 5}" y1="${t - 4 - r() * 6}" y2="${t + h + 4 + r() * 6}" stroke="#2b2b2b" stroke-width=".7"/><rect x="${x}" y="${t}" width="10" height="${h}" fill="#dfe3e6" stroke="#2b2b2b" stroke-width=".7"/>`;
    }
    return `<svg class="ch" viewBox="0 0 80 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${o}</svg>`;
  }
  // images of a trade: real uploads when it has them, otherwise generated charts (demo data)
  const FTF = ['M5', 'M15', 'H1'];
  function shots(t, i) {
    const m = t[4];
    if (m && m.imgs && m.imgs.length) return m.imgs;
    return Array.from({ length: t[1] }, (_, j) => ({ svg: chart(i + 3 + j * 5), tf: FTF[j % 3] }));
  }
  function card(t, i) {
    const n = t[1], k = Math.min(n, 3), m = t[4];
    let L = '';
    for (let j = k - 1; j >= 1; j--) {
      L += `<div class="cd" style="z-index:${3 - j};transform:translateY(${-8 * j}px) scaleX(${1 - .07 * j})"></div>`;
    }
    const s = S[t[2]];
    const cap = (tab === 'trade' ? A[t[0]][0] + ' · ' : '') + t[3];
    L += `<div class="cd fr" style="z-index:3"><div class="im">${(x => x.src ? `<img src="${x.src}" alt="">` : x.svg)(shots(t, i)[0])}<span class="inf">${sym(t[2])}<span>${t[2]}${s.f ? '<span class="f">!</span>' : ''}</span></span></div><div class="cap">${m ? `<i class="rs" style="background:${RC[m.res]}"></i>` : ''}${cap}</div></div>`;
    if (n >= 2) L += `<span class="bd">${ic('layers')}${n}</span>`;
    return `<div class="item" role="button" tabindex="0" aria-label="Preview ${t[2]} trade" data-i="${i}"><div class="st">${L}</div></div>`;
  }
  function mark() {
    pg.querySelectorAll('.item,.al').forEach(it => it.classList.toggle('sl', sset.has(+it.dataset.i)));
    $('cn').textContent = sset.size;
  }
  function draw(anim) {
    const cnt = i => T.filter(t => t[0] === i).length;
    const inAlbum = tab === 'album' && op !== null, folders = tab === 'album' && op === null;
    $('sg').dataset.t = tab;
    pg.querySelectorAll('.tbn').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
    $('ch').innerHTML = inAlbum
      ? `<div class="fc" id="j-fx" role="button" tabindex="0" aria-label="Close album ${A[op][0]}">${ic('folder-open')}<span class="fn">${A[op][0]}</span>${ic('x')}</div>`
      : '';
    const tgk = folders ? 'f' : 't', tgn = $('tg').dataset.k !== tgk;
    $('tg').innerHTML = ic(folders ? 'folder-plus' : 'image-plus'); $('tg').dataset.k = tgk;
    if (anim && tgn) $('tg').firstChild.classList.add('sw');
    $('tg').setAttribute('aria-label', folders ? 'Add album' : 'Add trade');
    let h;
    if (folders) {
      h = `<div class="fg">${A.length ? A.map((a, i) => `<div class="al" role="button" tabindex="0" data-i="${i}" aria-label="Open album ${a[0]}"><svg class="bk" viewBox="0 0 120 90" preserveAspectRatio="none" aria-hidden="true"><path d="${FD}"/></svg><div class="pp"></div><div class="ft">${ic(a[1])}<div class="tx"><div class="nm">${a[0]}</div><div class="mut">${cnt(i)} trade</div></div></div></div>`).join('') : `<div class="em">${ic('folder')}No albums yet</div>`}</div>`;
    } else {
      const list = T.map((t, i) => [t, i]).filter(([t]) => !inAlbum || t[0] === op);
      h = `<div class="gl">${list.length ? list.map(([t, i]) => card(t, i)).join('') : `<div class="em">${ic('image-off')}${inAlbum ? 'This album is empty' : 'No trades yet'}</div>`}</div>`;
      if (list.length && !hinted && !pg.hidden) { hinted = true; setTimeout(() => toast('Hold a card for options'), 500); }
    }
    const c = $('ct'); c.innerHTML = h; c.classList.remove('in', 'in-l', 'in-r', 'out-l', 'out-r');
    if (anim) {
      c.querySelectorAll('.item,.al').forEach((el, i) => el.style.setProperty('--k', Math.min(i, 8)));
      void c.offsetWidth; c.classList.add(anim === 'l' ? 'in-l' : anim === 'r' ? 'in-r' : 'in');
    }
    mark();
  }
