/* @frag src/journal/js/port.js — public API: Journal.trades/albums/exit (pages), hydrate/snapshot/onChange (Supabase store). pnl = R x 100 shortcut. Ends with first draw(). Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: ymd real */
  // port to Overview + Analytics. shortcut: journal stores no money, so pnl = R x 100 ($ per R). Upgrade when a P&L field exists.
  const ymd = ts => { const d = new Date(ts), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const real = () => T.filter(t => t[4] && t[4].ts && t[4].res).map(t => ({ a: t[0], sym: t[2], dir: t[4].dir || 'long', ts: t[4].ts, d: ymd(t[4].ts), rr: t[4].res === 'profit' ? (t[4].rr || 1) : t[4].res === 'loss' ? -1 : 0 }));
  window.Journal = {
    exit,
    symIcon: k => S[k] ? sym(k) : '<span class="sy" style="background:#3a3a3a">' + String(k).replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() + '</span>',
    albums: () => A.map((x, id) => ({ id, name: x[0], icon: x[1] })),
    trades: (id = null) => real().filter(x => id === null || x.a === id).sort((x, y) => x.ts - y.ts).map(x => ({ sym: x.sym, dir: x.dir, d: x.d, rr: x.rr, pnl: Math.round(x.rr * 100) }))
  };

  // data port for src/data/store.js. Plain rows, no DOM. hydrate() replaces everything, snapshot() = what the database should hold.
  const subsJ = new Set(), drawJ = draw;
  draw = function (a) { drawJ(a); subsJ.forEach(f => f()); };      // every redraw = possible change; the store diffs and writes only real changes
  const labelOf = ts => { const d = new Date(ts); return d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '') + ' · ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const num = v => v == null ? null : +v;
  Object.assign(window.Journal, {
    onChange: fn => { subsJ.add(fn); return () => subsJ.delete(fn); },
    hydrate({ albums, trades }) {
      exit(); A.length = 0; T.length = 0;
      albums.forEach(a => A.push([a.name, a.icon, a.id]));
      const ix = new Map(albums.map((a, i) => [a.id, i]));
      trades.forEach(t => { if (!ix.has(t.album_id)) return; const imgs = t.imgs || [];
        T.push([ix.get(t.album_id), Math.max(1, imgs.length), t.sym, labelOf(t.ts), { id: t.id, imgs, rr: num(t.rr), en: num(t.entry_price), ex: num(t.exit_price), res: t.result, dir: t.dir, ses: t.session, why: t.why || '', ts: new Date(t.ts).getTime() }]); });
      draw();
    },
    snapshot() {
      const albums = A.map((a, i) => ({ id: a[2] || (a[2] = uid()), name: a[0], icon: a[1], pos: i }));
      const trades = T.filter(t => t[4] && t[4].ts && A[t[0]]).map(t => { const m = t[4];
        return { id: m.id || (m.id = uid()), album_id: A[t[0]][2], sym: t[2], dir: m.dir || 'long', result: m.res || null, ts: new Date(m.ts).toISOString(), rr: m.rr, entry_price: m.en, exit_price: m.ex, session: m.ses || null, why: m.why || '',
          imgs: (m.imgs || []).filter(x => x.src).map(x => ({ src: x.src, tf: x.tf })) }; });
      return { albums, trades };
    }
  });

  draw();
