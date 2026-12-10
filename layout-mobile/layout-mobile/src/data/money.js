/* src/data/money.js — one place for money: currencies (usd, cent = US cent account "USC", idr), formatting, and USD-equivalent for the "All" views.
   RATE is how much 1 unit is worth in USD. idr is a fixed approximation, edit it here. */
(function () {
  const C = {
    usd: { p: '$', d: 2, label: 'USD', rate: 1 },
    cent: { p: '\u00a2', d: 2, label: 'Cent', rate: .01 },
    idr: { p: 'Rp\u00a0', d: 0, label: 'IDR', rate: 1 / 16000 }
  };
  const c = k => C[k] || C.usd;
  const num = (n, k) => Math.abs(n).toLocaleString(k === 'idr' ? 'id-ID' : 'en-US', { maximumFractionDigits: c(k).d });
  window.Money = {
    list: ['usd', 'cent', 'idr'],
    label: k => c(k).label,
    sym: k => c(k).p,
    toUsd: (n, k) => n * c(k).rate,
    fromUsd: (n, k) => n / c(k).rate,
    // fmt(n, cur, signed): "$1,250", "+$40.5", "\u2212Rp 150.000"
    fmt(n, k, signed) { const r = Math.round(n * 100) / 100; return (r < 0 ? '\u2212' : signed ? '+' : '') + c(k).p + num(r, k); },
    // compact for tight spots (calendar cells): +350, \u22121.2k, +3.4M
    compact(n, k) {
      const a = Math.abs(n), s = n < 0 ? '\u2212' : '+';
      if (a >= 1e9) return s + (a / 1e9).toFixed(1) + 'B';
      if (a >= 1e6) return s + (a / 1e6).toFixed(1) + 'M';
      if (a >= 1e3) return s + (a / 1e3).toFixed(1) + 'k';
      return s + (Math.round(a * 100) / 100);
    }
  };
})();
