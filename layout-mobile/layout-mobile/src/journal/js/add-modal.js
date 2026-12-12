/* @frag src/journal/js/add-modal.js — add trade/album modal: dropdown, images, calendar, forms, save. Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: mOpen mClose ddClose ddOpen imgs addImgs rmImg cal tradeForm albumForm saveTrade saveAlbum segSet pick */
  function mOpen(title, icon, inner, label) {
    opener = document.activeElement;
    dlg.innerHTML = `<div class="jm-h"><div class="jm-t">${ic(icon)}<span>${title}</span></div><button class="jm-x" type="button" data-x aria-label="Close">${ic('x')}</button></div><div class="jm-b">${inner}</div><div class="jm-f"><button class="jm-bt" type="button" data-x>Cancel</button><button class="jm-bt pri" type="button" data-s>${label}</button></div>`;
    mr.classList.add('open'); body.classList.add('jmodal'); lock(true);
    dlg.focus({ preventScroll: true });
  }
  function mClose() {
    if (!mr.classList.contains('open')) return;
    ddClose();
    if (f && f.imgs && !f.ok) f.imgs.forEach(x => { if (x.src && !(f.orig && f.orig.has(x.src))) URL.revokeObjectURL(x.src); });
    f = null; mr.classList.remove('open'); body.classList.remove('jmodal'); lock(false);
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }
  const segSet = (t, off) => {
    const g = t.parentNode, bs = [...g.querySelectorAll('button')];
    bs.forEach(b => b.setAttribute('aria-pressed', !off && b === t)); g.classList.toggle('none', !!off);
    if (!off) g.style.setProperty('--i', bs.indexOf(t));
  };
  const pick = (t, attr) => t.parentNode.querySelectorAll('.jm-c').forEach(b => b.setAttribute('aria-pressed', b === t));

  const TF = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D', 'W'];
  let dd = null;
  function ddClose() {
    if (!dd) return;
    dd.remove(); dd = null;
    dlg.querySelectorAll('.jm-tfb[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  }
  // timeframe dropdown: a small popover anchored to the button, flips above when the footer is in the way
  function ddOpen(btn, i) {
    ddClose();
    dd = document.createElement('div'); dd.className = 'jm-dd'; dd.dataset.i = i; dd.setAttribute('role', 'listbox');
    dd.innerHTML = TF.map(v => `<button type="button" class="jm-dp" role="option" data-tv="${v}" aria-selected="${v === f.imgs[i].tf}">${v}</button>`).join('');
    dlg.appendChild(dd); btn.setAttribute('aria-expanded', 'true');
    const r = btn.getBoundingClientRect(), d = dlg.getBoundingClientRect(), w = dd.offsetWidth, h = dd.offsetHeight;
    const left = Math.min(Math.max(r.left - d.left - dlg.clientLeft, 12), d.width - w - 12);
    const room = d.bottom - 90 - r.bottom;
    dd.style.left = left + 'px';
    dd.style.top = (room >= h + 6 ? r.bottom - d.top - dlg.clientTop + 6 : r.top - d.top - dlg.clientTop - h - 6) + 'px';
  }
  function imgs() {
    q('#jm-ig').innerHTML = f.imgs.map((x, i) => `<div class="jm-it"><div class="jm-ti">${x.src ? `<img src="${x.src}" alt="">` : x.svg}<button class="jm-rm" type="button" data-rm="${i}" aria-label="Remove image ${i + 1}">${ic('x')}</button></div><button class="jm-in jm-tfb" type="button" data-tf="${i}" aria-haspopup="listbox" aria-expanded="false" aria-label="Timeframe of image ${i + 1}"><span>${x.tf}</span>${ic('chevron-down')}</button></div>`).join('')
      + (f.imgs.length < 3 ? `<div class="jm-it"><label class="jm-ti jm-add"><input class="jm-fi" id="jm-f" type="file" accept="image/*" multiple>${ic('image-plus')}<span>Add image</span></label></div>` : '');
    q('#jm-ic').textContent = f.imgs.length + '/3';
  }
  function addImgs(files) {
    [...files].filter(x => /^image\//.test(x.type)).slice(0, 3 - f.imgs.length)
      .forEach(x => f.imgs.push({ src: URL.createObjectURL(x), tf: f.imgs.length ? f.imgs[f.imgs.length - 1].tf : 'M5' }));
    imgs();
  }
  function rmImg(i) { ddClose(); const x = f.imgs[i]; if (x.src && !f.orig.has(x.src)) URL.revokeObjectURL(x.src); f.imgs.splice(i, 1); imgs(); }
  function cal() {
    const c = q('#jm-cal'), n = new Date(), mv = f.v === 'm';
    let h = `<div class="jm-ch"><button type="button" data-n="-1" aria-label="${mv ? 'Previous year' : 'Previous month'}">${ic('chevron-left')}</button><button class="jm-ct" type="button" data-n="v" aria-label="Pick month and year">${mv ? f.vy : MONF[f.vm] + ' ' + f.vy}</button><button type="button" data-n="1" aria-label="${mv ? 'Next year' : 'Next month'}">${ic('chevron-right')}</button></div>`;
    h += '<div class="jm-gd">';
    if (mv) {
      h += `<div class="jm-mg">${MON.map((m, i) => `<button type="button" data-m="${i}"${f.vy === f.y && i === f.m ? ' class="on"' : ''}>${m}</button>`).join('')}</div>`;
    } else {
      const lead = new Date(f.vy, f.vm, 1).getDay(), last = new Date(f.vy, f.vm + 1, 0).getDate();
      h += '<div class="jm-wd">' + [...'SMTWTFS'].map(x => `<span>${x}</span>`).join('') + '</div><div class="jm-dg">' + '<span></span>'.repeat(lead);
      for (let d = 1; d <= last; d++) {
        const on = f.vy === f.y && f.vm === f.m && d === f.d, td = f.vy === n.getFullYear() && f.vm === n.getMonth() && d === n.getDate();
        h += `<button type="button" data-d="${d}" class="${on ? 'on ' : ''}${td ? 'td' : ''}">${d}</button>`;
      }
      h += '</div>';
    }
    c.innerHTML = h + '</div>';
  }
  function tradeForm(ei) {
    const n = new Date(), ed = ei !== undefined, t = ed ? T[ei] : null, m = t && t[4];
    f = { kind: 'trade', edit: ed ? ei : null, al: ed ? t[0] : tab === 'album' ? op : 0, sy: ed ? t[2] : 'NQ', res: m ? m.res : 'profit', dir: m && m.dir || 'long', ses: m && m.ses || null, imgs: [], orig: new Set(), y: n.getFullYear(), m: n.getMonth(), d: n.getDate(), h: n.getHours(), mi: n.getMinutes(), v: 'd' };
    if (ed) {
      const when = m && m.ts ? new Date(m.ts) : null, lb = /^(\d+) (\w{3})/.exec(t[3]), mo = lb ? MON.indexOf(lb[2]) : -1;
      if (when) { f.y = when.getFullYear(); f.m = when.getMonth(); f.d = when.getDate(); f.h = when.getHours(); f.mi = when.getMinutes(); }
      else if (mo >= 0) { f.m = mo; f.d = +lb[1]; }               // demo trades only carry a label like "12 Nov"
      f.imgs = (m ? (m.imgs || []) : shots(t, ei)).map(x => ({ ...x }));
      f.imgs.forEach(x => { if (x.src) f.orig.add(x.src); });
    }
    f.vy = f.y; f.vm = f.m;
    const dl = window.Dreams ? Dreams.list() : [], eh = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    f.dr = ed && m && m.dream && dl.some(x => x.id === m.dream) ? m.dream : null;   // goal this profit is allocated to
    const rl = window.Playbook ? Playbook.reasons() : [];                            // models + logic the trade can be tagged with
    f.rs = new Set(ed && m && m.reasons ? m.reasons.filter(id => rl.some(x => x.id === id)) : []);
    const wcol = (id, len, cur, lb) => `<div class="jm-wc" id="${id}" tabindex="0" role="listbox" aria-label="${lb}">${Array.from({ length: len }, (_, i) => `<button class="jm-wi${i === cur ? ' on' : ''}" type="button" tabindex="-1" data-wi="${i}">${p2(i)}</button>`).join('')}</div>`;
    const segH = (id, aria, attr, cur, opts) => `<div class="jm-seg${cur ? '' : ' none'}" id="${id}" data-v="${cur || ''}" style="--n:${opts.length};--i:${Math.max(0, opts.findIndex(o => o[0] === cur))}" role="group" aria-label="${aria}"><span class="jm-th"></span>${opts.map(([k, l, i]) => `<button type="button" data-${attr}="${k}" aria-pressed="${k === cur}">${i ? ic(i) : ''}${l}</button>`).join('')}</div>`;
    const chip = (a, v, on, inner) => `<button class="jm-c" type="button" data-${a}="${v}" aria-pressed="${on}">${inner}</button>`;
    mOpen(ed ? 'Edit trade' : 'New trade', ed ? 'pencil' : 'image-plus', `
<div><div class="jm-l">Images<span id="jm-ic">0/3</span></div><div class="jm-ig" id="jm-ig"></div></div>
<div><div class="jm-l">Album</div><div class="jm-cs">${A.map((a, i) => chip('al', i, i === f.al, ic(a[1]) + a[0])).join('')}</div></div>
<div><div class="jm-l">Symbol</div><div class="jm-cs">${K.map(k => chip('sy', k, k === f.sy, sym(k) + k)).join('')}</div></div>
<div><div class="jm-l">Direction</div>${segH('jm-sd', 'Direction', 'dr', f.dir, [['long', 'Long', 'trending-up'], ['short', 'Short', 'trending-down']])}</div>
<div><div class="jm-l">Session</div>${segH('jm-ss', 'Session', 'ss', f.ses, [['asia', 'Asia'], ['london', 'London'], ['ny', 'New York']])}</div>
<div class="jm-3">
  <div><label class="jm-l" for="jm-rr">RR</label><div class="jm-in"><span class="jm-pf">1:</span><input id="jm-rr" inputmode="decimal" autocomplete="off" placeholder="2"></div></div>
  <div><label class="jm-l" for="jm-en">Entry</label><div class="jm-in"><input id="jm-en" inputmode="decimal" autocomplete="off" placeholder="0.00"></div></div>
  <div><label class="jm-l" for="jm-ex">Exit</label><div class="jm-in"><input id="jm-ex" inputmode="decimal" autocomplete="off" placeholder="0.00"></div></div>
</div>
<div><div class="jm-l">Result</div>${segH('jm-rs', 'Result', 'r', f.res, [['profit', 'Profit'], ['loss', 'Loss'], ['be', 'Breakeven']])}</div>
<div><label class="jm-l" for="jm-pl">P&amp;L</label><div class="jm-in"><span class="jm-pf" id="jm-pc">${Money.sym(A[f.al][3])}</span><input id="jm-pl" inputmode="decimal" autocomplete="off" placeholder="0"></div></div>
${dl.length ? `<div id="jm-alw"${f.res === 'profit' ? '' : ' hidden'}><div class="jm-l">Allocate to</div><div class="jm-cs">${chip('gl', '', !f.dr, 'None')}${dl.map(x => chip('gl', x.id, x.id === f.dr, ic('sparkles') + eh(x.name))).join('')}</div></div>` : ''}
${rl.length ? `<div><div class="jm-l">Model &amp; logic</div><div class="jm-cs">${rl.map(x => chip('rs', x.id, f.rs.has(x.id), ic(x.type === 'model' ? 'layers' : 'checks') + '<span class="jm-t">' + eh(x.name) + '</span>')).join('')}</div></div>` : ''}
<div><label class="jm-l" for="jm-why">Reason</label><div class="jm-in ta"><textarea id="jm-why" maxlength="500" placeholder="Why did you take this trade?"></textarea></div></div>
<div>
  <div class="jm-2">
    <div><div class="jm-l">Date</div><button class="jm-in" id="jm-dt" type="button" aria-expanded="false">${ic('calendar')}<span id="jm-dv">${f.d} ${MON[f.m]} ${f.y}</span></button></div>
    <div><div class="jm-l">Time</div><button class="jm-in" id="jm-tb" type="button" aria-expanded="false">${ic('clock')}<span id="jm-tv">${p2(f.h)}:${p2(f.mi)}</span></button></div>
  </div>
  <div class="jm-col" id="jm-cc"><div class="jm-cw"><div class="jm-cal" id="jm-cal"></div></div></div>
  <div class="jm-col" id="jm-tc"><div class="jm-cw"><div class="jm-tp"><div class="jm-ws"><span class="jm-hl"></span>${wcol('jm-wh', 24, f.h, 'Hour')}<span class="jm-cn">:</span>${wcol('jm-wm', 60, f.mi, 'Minute')}</div></div></div></div>
</div>`, ed ? 'Save' : 'Add trade');
    if (m) { const v = x => x == null ? '' : String(x); q('#jm-rr').value = v(m.rr); q('#jm-en').value = v(m.en); q('#jm-ex').value = v(m.ex); q('#jm-why').value = m.why || ''; if (m.pnl != null) q('#jm-pl').value = String(Math.abs(m.pnl)); }
    imgs(); q('#jm-wh').scrollTop = f.h * 36; q('#jm-wm').scrollTop = f.mi * 36;
  }
  function albumForm(ei) {
    const ed = ei !== undefined;
    f = { kind: 'album', ic: ed ? A[ei][1] : 'folder', cu: ed ? (A[ei][3] || 'usd') : 'usd', edit: ed ? ei : null };
    const cur = Money.list.map(k => `<button type="button" data-cu="${k}" aria-pressed="${k === f.cu}">${Money.label(k)}</button>`).join('');
    mOpen(ed ? 'Edit album' : 'New album', ed ? 'pencil' : 'folder-plus', `
<div><label class="jm-l" for="jm-an">Name</label><div class="jm-in"><input id="jm-an" maxlength="20" autocomplete="off" placeholder="Album ${A.length + 1}"${ed ? ` value="${A[ei][0]}"` : ''}></div></div>
<div><div class="jm-l">Icon</div><div class="jm-cs">${['folder', 'coin', 'wallet', 'flask'].map(n => `<button class="jm-c i1" type="button" data-ic="${n}" aria-pressed="${n === f.ic}" aria-label="${n}">${ic(n)}</button>`).join('')}</div></div>
<div><div class="jm-l">Currency</div><div class="jm-seg" id="jm-cu" data-v="${f.cu}" style="--n:3;--i:${Money.list.indexOf(f.cu)}" role="group" aria-label="Currency"><span class="jm-th"></span>${cur}</div></div>
<div><label class="jm-l" for="jm-bal">Starting balance</label><div class="jm-in"><span class="jm-pf" id="jm-bc">${Money.sym(f.cu)}</span><input id="jm-bal" inputmode="decimal" autocomplete="off" placeholder="0"${ed && A[ei][4] ? ` value="${A[ei][4]}"` : ''}></div></div>`, ed ? 'Save' : 'Add album');
  }
  function saveTrade() {
    const num = s => { const v = parseFloat(q(s).value.replace(',', '.')); return Number.isFinite(v) ? v : null; };
    const pv = num('#jm-pl'), pnl = f.res === 'be' ? 0 : pv == null ? null : (f.res === 'loss' ? -1 : 1) * Math.abs(pv);   // typed without a sign: the Result decides + or −
    const tm = p2(f.h) + ':' + p2(f.mi), h = f.h, mi = f.mi;
    const label = f.d + ' ' + MON[f.m] + (f.y !== new Date().getFullYear() ? ' ' + f.y : '') + ' · ' + tm;
    const entry = [f.al, Math.max(1, f.imgs.length), f.sy, label, { imgs: f.imgs.map(x => x.src ? { src: x.src, tf: x.tf } : { svg: x.svg, tf: x.tf }), rr: num('#jm-rr'), pnl: pnl, dream: f.res === 'profit' ? (f.dr || null) : null, en: num('#jm-en'), ex: num('#jm-ex'), res: f.res, dir: f.dir, ses: f.ses, why: q('#jm-why').value.trim(), reasons: [...f.rs], hadReasons: f.edit !== null && !!T[f.edit][4] && !!(T[f.edit][4].hadReasons || (T[f.edit][4].reasons || []).length), ts: new Date(f.y, f.m, f.d, +h, +mi).getTime() }];
    const ed = f.edit !== null;
    if (ed && T[f.edit][4]) entry[4].id = T[f.edit][4].id;   // keep the row id: the store updates the row instead of inserting a new one
    if (ed) { f.orig.forEach(u => { if (!f.imgs.some(x => x.src === u)) URL.revokeObjectURL(u); }); T[f.edit] = entry; }   // stays in place
    else T.unshift(entry);
    f.ok = true; const al = A[f.al][0]; mClose(); if (ed) exit(); draw(); toast(ed ? 'Trade updated' : 'Trade added to ' + al);
  }
  function saveAlbum() {
    // quotes and angle brackets are stripped because album names go into innerHTML
    const ed = f.edit !== null, name = (q('#jm-an').value.trim().replace(/[<>&"']/g, '') || (ed ? A[f.edit][0] : 'Album ' + (A.length + 1))).slice(0, 20);
    const bv = parseFloat(q('#jm-bal').value.replace(',', '.')), bal = Number.isFinite(bv) ? bv : 0;
    if (ed) A[f.edit] = [name, f.ic, A[f.edit][2], f.cu, bal]; else A.push([name, f.ic, undefined, f.cu, bal]);
    f.ok = true; mClose(); if (ed) exit(); draw(); toast(ed ? 'Album updated' : 'Album added');
  }
  dlg.addEventListener('click', e => {
    if (dd && !e.target.closest('.jm-dd,.jm-tfb')) ddClose();
    const t = e.target.closest('button'); if (!t || !f) return;
    const d = t.dataset;
    const go = fn => { const w = t.classList.contains('pr') ? hold() : 0; w ? setTimeout(fn, w) : fn(); };
    if ('x' in d) return go(mClose);
    if ('s' in d) return go(() => { if (f) f.kind === 'album' ? saveAlbum() : saveTrade(); });
    if ('al' in d) { f.al = +d.al; pick(t); q('#jm-pc').textContent = Money.sym(A[f.al][3]); }
    else if ('sy' in d) { f.sy = d.sy; pick(t); }
    else if ('ic' in d) { f.ic = d.ic; pick(t); }
    else if ('cu' in d) { f.cu = d.cu; q('#jm-cu').dataset.v = d.cu; segSet(t); q('#jm-bc').textContent = Money.sym(d.cu); }
    else if ('rm' in d) rmImg(+d.rm);
    else if ('tf' in d) { if (dd && dd.dataset.i === d.tf) ddClose(); else ddOpen(t, +d.tf); }
    else if ('tv' in d) { f.imgs[+dd.dataset.i].tf = d.tv; ddClose(); imgs(); }
    else if ('r' in d) { f.res = d.r; q('#jm-rs').dataset.v = d.r; segSet(t); const w = q('#jm-alw'); if (w) w.hidden = f.res !== 'profit'; }
    else if ('gl' in d) { f.dr = d.gl || null; pick(t); }
    else if ('rs' in d) { f.rs.has(d.rs) ? f.rs.delete(d.rs) : f.rs.add(d.rs); t.setAttribute('aria-pressed', f.rs.has(d.rs)); }   // several allowed, tap again to remove
    else if ('dr' in d) { f.dir = d.dr; q('#jm-sd').dataset.v = d.dr; segSet(t); }
    else if ('ss' in d) { f.ses = f.ses === d.ss ? null : d.ss; q('#jm-ss').dataset.v = f.ses || ''; segSet(t, !f.ses); }   // tap again to clear
    else if (t.id === 'jm-dt' || t.id === 'jm-tb') {
      const isD = t.id === 'jm-dt', c = q(isD ? '#jm-cc' : '#jm-tc'), o = q(isD ? '#jm-tc' : '#jm-cc'), open = !c.classList.contains('open');
      o.classList.remove('open'); q(isD ? '#jm-tb' : '#jm-dt').setAttribute('aria-expanded', false);
      c.classList.toggle('open', open); t.setAttribute('aria-expanded', open);
      if (open) { if (isD) { f.v = 'd'; f.vy = f.y; f.vm = f.m; cal(); } follow(); }
    }
    else if ('wi' in d) t.parentNode.scrollTo({ top: +d.wi * 36, behavior: 'smooth' });
    else if ('n' in d) {
      if (d.n === 'v') f.v = f.v === 'd' ? 'm' : 'd';
      else if (f.v === 'm') f.vy += +d.n;
      else { const x = new Date(f.vy, f.vm + +d.n, 1); f.vy = x.getFullYear(); f.vm = x.getMonth(); }
      cal();
    }
    else if ('m' in d) { f.vm = +d.m; f.v = 'd'; cal(); }
    else if ('d' in d) {
      f.y = f.vy; f.m = f.vm; f.d = +d.d;
      q('#jm-dv').textContent = f.d + ' ' + MON[f.m] + ' ' + f.y;
      q('#jm-cc').classList.remove('open'); q('#jm-dt').setAttribute('aria-expanded', false);
    }
  });
