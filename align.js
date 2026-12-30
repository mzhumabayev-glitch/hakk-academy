// Сөз деңгейінде салыстыру: түпнұсқа аят мәтіні мен шәкірттің оқығаны (транскрипция).
// Браузерде де, Node-та да жұмыс істейді.
(function (root) {
  // Харакат, тәжуид белгілері, татвиль, Құранның кіші белгілері
  const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08D3-\u08FF]/g;

  function normalize(w) {
    return w
      .replace(MARKS, '')
      .replace(/[ٱأإآٲٳ]/g, 'ا')
      .replace(/[ىیۦ]/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ک/g, 'ك')
      .replace(/[^\u0621-\u064A]/g, '');
  }

  // Ұзын дауысты әріптер мен хамзасыз «қаңқа»: Усмани және қарапайым жазу айырмасын жұмсартады
  function skeleton(n) { return n.replace(/[اويء]/g, ''); }

  function lev(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j), cur = new Array(n + 1);
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      for (let j = 1; j <= n; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      [prev, cur] = [cur, prev];
    }
    return prev[n];
  }

  function similarity(a, b) {
    if (a === b) return 1;
    if (!a || !b) return 0;
    const sa = skeleton(a), sb = skeleton(b);
    // Усмани мен қарапайым жазудың айырмасы тек ұзын дауысты әріптерде: қаңқасы бірдей болса, дұрыс
    if (sa === sb && Math.abs(a.length - b.length) <= 2) return 0.95;
    const r1 = 1 - lev(a, b) / Math.max(a.length, b.length);
    const r2 = sa && sb ? 1 - lev(sa, sb) / Math.max(sa.length, sb.length) : 0;
    return Math.max(r1, r2 * 0.9);
  }

  function tokens(text) {
    const t = text.split(/\s+/).map(w => ({ raw: w, norm: normalize(w) })).filter(t => t.norm);
    // Қарапайым жазуда бөлек жазылатын «يا أيها», «ها أنتم» Усмани мәтінде бір сөз
    for (let k = t.length - 2; k >= 0; k--)
      if ((t[k].norm === 'يا' || t[k].norm === 'ها') && t[k + 1].norm[0] === 'ا')
        t.splice(k, 2, { raw: t[k].raw + ' ' + t[k + 1].raw, norm: t[k].norm.slice(0, -1) + t[k + 1].norm });
    return t;
  }

  // Needleman–Wunsch: ауыстыру құны = 1 - ұқсастық, қалып кету/артық = 1
  function align(refText, hypText, okAt = 0.85, doubtAt = 0.6) {
    const R = tokens(refText), H = tokens(hypText);
    const m = R.length, n = H.length, GAP = 1;
    const D = Array.from({ length: m + 1 }, () => new Float64Array(n + 1));
    const S = Array.from({ length: m + 1 }, () => new Float64Array(n + 1));
    for (let i = 1; i <= m; i++) D[i][0] = i * GAP;
    for (let j = 1; j <= n; j++) D[0][j] = j * GAP;
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++) {
        const s = similarity(R[i - 1].norm, H[j - 1].norm);
        S[i][j] = s;
        D[i][j] = Math.min(D[i - 1][j - 1] + (1 - s), D[i - 1][j] + GAP, D[i][j - 1] + GAP);
      }
    const out = [];
    let i = m, j = n;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && Math.abs(D[i][j] - (D[i - 1][j - 1] + 1 - S[i][j])) < 1e-9) {
        const s = S[i][j];
        out.push({ type: s >= okAt ? 'ok' : s >= doubtAt ? 'doubt' : 'wrong', ref: R[i - 1].raw, hyp: H[j - 1].raw, score: +s.toFixed(2) });
        i--; j--;
      } else if (i > 0 && Math.abs(D[i][j] - (D[i - 1][j] + GAP)) < 1e-9) {
        out.push({ type: 'missing', ref: R[i - 1].raw }); i--;
      } else {
        out.push({ type: 'extra', hyp: H[j - 1].raw }); j--;
      }
    }
    out.reverse();
    const c = { ok: 0, doubt: 0, wrong: 0, missing: 0, extra: 0 };
    out.forEach(o => c[o.type]++);
    // «Күмәнді» сөз жарты ұпай: модель қателескен болуы да, шәкірт қателескен болуы да мүмкін
    const accuracy = m ? Math.round(((c.ok + 0.5 * c.doubt) / (m + c.extra)) * 100) : 0;
    return { items: out, counts: c, total: m, accuracy };
  }

  const api = { normalize, similarity, align, tokens };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QAlign = api;
})(typeof self !== 'undefined' ? self : this);
