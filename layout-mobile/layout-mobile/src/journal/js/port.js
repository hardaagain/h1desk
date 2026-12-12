/* @frag src/journal/js/port.js — public API: Journal.trades/albums/exit (pages), hydrate/snapshot/onChange (Supabase store). pnl = R x 100 shortcut. Ends with first draw(). Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: ymd real */
  // port to Overview + Analytics. pnl = the amount typed in the trade form (album currency); only trades saved before that field existed fall back to R x 100.
  const ymd = ts => { const d = new Date(ts), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const real = () => T.filter(t => t[4] && t[4].ts && t[4].res).map(t => { const rr = t[4].res === 'profit' ? (t[4].rr || 1) : t[4].res === 'loss' ? -1 : 0, al = A[t[0]] || [];
    return { a: t[0], sym: t[2], dir: t[4].dir || 'long', ts: t[4].ts, d: ymd(t[4].ts), rr, cur: al[3] || 'usd', pnl: t[4].pnl != null ? t[4].pnl : rr * 100, why: t[4].why || '', dream: t[4].dream || null, res: t[4].res, reasons: t[4].reasons || [] };   // trades saved before the P&L field existed keep the old R x 100 estimate
  });
  window.Journal = {
    exit,
    symIcon: k => S[k] ? sym(k) : '<span class="sy" style="background:#3a3a3a">' + String(k).replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() + '</span>',
    albums: () => A.map((x, id) => ({ id, name: x[0], icon: x[1], cur: x[3] || 'usd', bal: x[4] || 0 })),
    trades: (id = null) => real().filter(x => id === null || x.a === id).sort((x, y) => x.ts - y.ts).map(x => ({ sym: x.sym, dir: x.dir, d: x.d, rr: x.rr, pnl: x.pnl, cur: x.cur, why: x.why, dream: x.dream, res: x.res, reasons: x.reasons }))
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
      albums.forEach(a => A.push([a.name, a.icon, a.id, a.currency || 'usd', num(a.start_balance) || 0]));
      const ix = new Map(albums.map((a, i) => [a.id, i]));
      trades.forEach(t => { if (!ix.has(t.album_id)) return; const imgs = t.imgs || [];
        T.push([ix.get(t.album_id), Math.max(1, imgs.length), t.sym, labelOf(t.ts), { id: t.id, imgs, rr: num(t.rr), pnl: num(t.pnl), en: num(t.entry_price), ex: num(t.exit_price), res: t.result, dir: t.dir, ses: t.session, why: t.why || '', dream: t.dream_id || null, reasons: t.reason_ids || [], hadReasons: (t.reason_ids || []).length > 0, ts: new Date(t.ts).getTime() }]); });
      draw();
    },
    snapshot() {
      const albums = A.map((a, i) => ({ id: a[2] || (a[2] = uid()), name: a[0], icon: a[1], pos: i, currency: a[3] || 'usd', start_balance: a[4] || 0 }));
      const trades = T.filter(t => t[4] && t[4].ts && A[t[0]]).map(t => { const m = t[4];
        return { id: m.id || (m.id = uid()), album_id: A[t[0]][2], sym: t[2], dir: m.dir || 'long', result: m.res || null, ts: new Date(m.ts).toISOString(), rr: m.rr, pnl: m.pnl == null ? null : m.pnl, dream_id: m.dream && window.Dreams && Dreams.has(m.dream) ? m.dream : null, entry_price: m.en, exit_price: m.ex, session: m.ses || null, why: m.why || '',
          ...(m.reasons && m.reasons.length || m.hadReasons ? { reason_ids: m.reasons || [] } : {}),   // only sent when used, so trades still sync before the SQL migration is run
          imgs: (m.imgs || []).filter(x => x.src).map(x => ({ src: x.src, tf: x.tf })) }; });
      return { albums, trades };
    }
  });

  draw();
