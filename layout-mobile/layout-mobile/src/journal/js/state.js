/* @frag src/journal/js/state.js — icons IC, album/trade data (A, T), view state, helpers. Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: IC RC ic pg A S K T FD BAR tab */
/* journal.js (Journal page, beta version) */
  const IC = {"candle": "<path d=\"M9 5v4\"/><rect width=\"4\" height=\"6\" x=\"7\" y=\"9\" rx=\"1\"/><path d=\"M9 15v2\"/><path d=\"M17 3v2\"/><rect width=\"4\" height=\"8\" x=\"15\" y=\"5\" rx=\"1\"/><path d=\"M17 13v3\"/><path d=\"M3 3v16a2 2 0 0 0 2 2h16\"/>", "folder": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>", "folder-plus": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/><path d=\"M12 10v6\"/><path d=\"M9 13h6\"/>", "folder-open": "<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\"/>", "image-plus": "<path d=\"M16 5h6\"/><path d=\"M19 2v6\"/><path d=\"M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5\"/><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/>", "image-off": "<line x1=\"2\" x2=\"22\" y1=\"2\" y2=\"22\"/><path d=\"M10.41 10.41a2 2 0 1 1-2.83-2.83\"/><line x1=\"13.5\" x2=\"6\" y1=\"13.5\" y2=\"21\"/><line x1=\"18\" x2=\"21\" y1=\"12\" y2=\"15\"/><path d=\"M3.59 3.59A1.99 1.99 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.55 0 1.052-.22 1.41-.59\"/><path d=\"M21 15V5a2 2 0 0 0-2-2H9\"/>", "x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>", "layers": "<path d=\"m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z\"/><path d=\"m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65\"/><path d=\"m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65\"/>", "coin": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8\"/><path d=\"M12 18V6\"/>", "wallet": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>", "flask": "<path d=\"M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2\"/><path d=\"M8.5 2h7\"/><path d=\"M7 16h10\"/>", "pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>", "circle-check": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m9 12 2 2 4-4\"/>", "checks": "<path d=\"M18 6 7 17l-5-5\"/><path d=\"m22 10-7.5 7.5L13 16\"/>", "trash": "<path d=\"M3 6h18\"/><path d=\"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6\"/><path d=\"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2\"/>", "sparkles": "<path d=\"M9.94 14.34 9 17l-.94-2.66a2 2 0 0 0-1.4-1.4L4 12l2.66-.94a2 2 0 0 0 1.4-1.4L9 7l.94 2.66a2 2 0 0 0 1.4 1.4L14 12l-2.66.94a2 2 0 0 0-1.4 1.4z\"/><path d=\"M19 3v4\"/><path d=\"M21 5h-4\"/><path d=\"M19 17v4\"/><path d=\"M21 19h-4\"/>"};
  Object.assign(IC, {
    "chevron-left": "<path d=\"m15 18-6-6 6-6\"/>", "chevron-right": "<path d=\"m9 18 6-6-6-6\"/>",
    "calendar": "<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/>",
    "clock": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/>",
    "chevron-down": "<path d=\"m6 9 6 6 6-6\"/>",
    "trending-up": "<path d=\"M16 7h6v6\"/><path d=\"m22 7-8.5 8.5-5-5L2 17\"/>",
    "trending-down": "<path d=\"M16 17h6v-6\"/><path d=\"m22 17-8.5-8.5-5 5L2 7\"/>"
  });
  const RC = { profit: '#5fd38d', loss: '#e24b4a', be: 'rgb(198 201 206/.7)' };
  const ic = n => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>';
  const pg = document.getElementById('pg-journal'), body = document.body, panel = document.querySelector('.panel');
  const $ = id => document.getElementById('j-' + id);

  const A = [['Cent', 'coin', undefined, 'cent', 10000], ['Real', 'wallet', undefined, 'usd', 10000], ['Demo', 'flask', undefined, 'usd', 10000]];   // [name, icon, id, currency, starting balance]
  const S = {
    NQ: { t: '100', c: '#0f95bf', f: 1 }, ES: { t: '500', c: '#c41730', f: 1 }, YM: { t: '30', c: '#14a0d7', f: 1 },
    GC: { c: '#d79a00' }, SI: { c: '#C6C9CE' }
  };
  const K = Object.keys(S);
  const T = [[0, 3, 'NQ', '12 Nov'], [0, 1, 'GC', '10 Nov'], [1, 2, 'ES', '9 Nov'], [0, 2, 'NQ', '7 Nov'],
    [2, 1, 'SI', '5 Nov'], [0, 3, 'YM', '3 Nov'], [1, 1, 'GC', '1 Nov'], [2, 2, 'NQ', '29 Oct']];
  const FD = 'M1,10 Q1,2 9,2 H38 Q43,2 46,6 L50,11 Q52,13 56,13 H111 Q119,13 119,21 V80 Q119,88 111,88 H9 Q1,88 1,80 Z';
  const BAR = '<path d="M42,23H58Q61,23 62,26L66,40Q67,43 64,43H36Q33,43 34,40L38,26Q39,23 42,23Z" fill="#F2F3F5"/><path d="M38,38L58,28L62,38Z" fill="COL"/>';

  let tab = 'trade', op = null, busy = false, held = null, tm = null, sx = 0, sy = 0, ht = 0,
    tt = null, dt = null, pt = null, hinted = false, sm = false, sset = new Set();
