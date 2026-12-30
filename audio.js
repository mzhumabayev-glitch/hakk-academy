// Дыбысты өңдеу (браузерде де, Node-та да): 16 кГц моно Float32Array қабылдайды.
(function (root) {
  const SR = 16000, WIN = 320; // 20 мс терезе
  function frames(x) {
    const r = [];
    for (let i = 0; i < x.length; i += WIN) { let s = 0; const e = Math.min(i + WIN, x.length); for (let j = i; j < e; j++) s += x[j] * x[j]; r.push(Math.sqrt(s / (e - i))); }
    return r;
  }
  function threshold(r) { const s = [...r].sort((a, b) => a - b); return Math.max(0.01, (s[Math.floor(s.length * 0.1)] || 0) * 3); }
  // Басы мен соңындағы тыныштықты кесу, дауыс деңгейін теңестіру
  function trimNormalize(x) {
    const r = frames(x), thr = threshold(r);
    const st = r.findIndex(v => v > thr); if (st < 0) return null;
    const en = r.length - 1 - [...r].reverse().findIndex(v => v > thr);
    const y = x.slice(Math.max(0, (st - 15) * WIN), Math.min(x.length, (en + 15) * WIN));
    let peak = 0; for (const v of y) peak = Math.max(peak, Math.abs(v));
    if (peak > 0 && peak < 0.5) { const g = 0.9 / peak; for (let i = 0; i < y.length; i++) y[i] *= g; }
    return y;
  }
  // Ұзын жазбаны үзілістер бойынша ≤ maxSec бөліктерге бөлу (Whisper 30 секундтан ұзынды нашар таниды)
  function splitOnPauses(x, maxSec = 24) {
    if (x.length <= maxSec * SR) return [x];
    const r = frames(x), thr = threshold(r), maxF = Math.floor(maxSec * SR / WIN), minF = Math.floor(4 * SR / WIN);
    const out = []; let start = 0;
    while (r.length - start > maxF) {
      // [start+4с, start+maxSec] аралығындағы ең ұзақ тыныштықтың ортасынан кесеміз
      let best = -1, bestLen = 0, run = 0;
      for (let i = start + minF; i < start + maxF; i++) {
        if (r[i] < thr * 1.5) { run++; if (run > bestLen) { bestLen = run; best = i - Math.floor(run / 2); } } else run = 0;
      }
      if (best < 0) { let m = Infinity; for (let i = start + minF; i < start + maxF; i++) if (r[i] < m) { m = r[i]; best = i; } }
      out.push(x.slice(start * WIN, best * WIN)); start = best;
    }
    out.push(x.slice(start * WIN));
    return out.filter(s => s.length > SR * 0.3);
  }
  const api = { trimNormalize, splitOnPauses, SR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QAudio = api;
})(typeof self !== 'undefined' ? self : this);
