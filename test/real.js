// Akordy "jak na żywo": rozstrojone i nierówne struny, stuknięcie, szum, cicha struna.
require('../js/sound.js'); require('../js/data.js');
const S = globalThis.Sound, D = globalThis.Data, sr = 48000, N = 16384;
module.exports = function (inst, per, seed0 = 11) {
  let seed = seed0;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), r = (a, b) => a + (b - a) * rnd();
  const out = [];
  for (const name of Object.keys(D.CHORDS[inst])) for (let v = 0; v < per; v++) {
    const midis = D.chordMidis(inst, name), glob = r(-0.35, 0.35), t0 = r(0.25, 0.7); // koniec okna: tyle sekund po uderzeniu
    const b = new Float32Array(N), weak = rnd() < 0.3 ? Math.floor(r(0, midis.length)) : -1, down = rnd() < 0.7;
    midis.forEach((m, i) => {
      const f = S.midiToFreq(m + glob + r(-0.18, 0.18)), start = (down ? i : midis.length - 1 - i) * r(0.005, 0.035);
      const g = r(0.4, 1) * (i === weak ? 0.25 : 1), pluck = r(0.12, 0.35), k = r(2, 5);
      for (let h = 1; h <= 9; h++) {
        const a = g * Math.abs(Math.sin(h * Math.PI * pluck)) / h * r(0.4, 1.3), w = 2 * Math.PI * f * h * Math.sqrt(1 + 0.00006 * h * h), p = r(0, 6.28);
        for (let n = 0; n < N; n++) { const t = t0 - (N - n) / sr - start; if (t > 0) b[n] += a * Math.sin(w * t + p) * Math.exp(-t * k * (1 + 0.35 * h)); }
      }
    });
    // stuknięcie w pudło i szum pokoju
    const box = r(150, 420), thump = r(0, 0.5); let lp = 0; const noise = r(0.002, 0.03);
    for (let n = 0; n < N; n++) { const t = t0 - (N - n) / sr; if (t > 0) b[n] += thump * Math.sin(2 * Math.PI * box * t) * Math.exp(-t * 25); lp = lp * 0.95 + (rnd() - 0.5) * noise * 4; b[n] += lp + (rnd() - 0.5) * noise; }
    out.push({ name, peaks: S.findPeaks(S.spectrum(b), sr) });
  }
  return out;
};
if (require.main === module) {
  const inst = process.argv[2] || 'ukulele', all = module.exports(inst, 25), names = Object.keys(D.CHORDS[inst]), V = names.map(n => D.chordMidis(inst, n));
  const run = P => {
    let ok = 0, fa = 0; const conf = {}, why = {};
    for (const x of all) names.forEach((n, i) => {
      const c = S.checkChord(x.peaks, V[i], V, P);
      if (n === x.name) { ok += c.ok; if (!c.ok) { const w = c.better >= 0 ? n + '<' + names[c.better] : c.missing.length ? 'braki' : 'obce'; why[w] = (why[w] || 0) + 1; } }
      else if (c.ok) { fa++; const k = x.name + '→' + n; conf[k] = (conf[k] || 0) + 1; }
    });
    return { ok, fa, conf, why };
  };
  const show = (t, r) => console.log(inst, t, `złapane ${(100 * r.ok / all.length).toFixed(0)}%, pomylone ${r.fa}/${all.length * (names.length - 1)}`);
  const base = run(S.PARAMS);
  show('teraz', base); console.log(JSON.stringify(base.why), JSON.stringify(base.conf));
  if (process.argv[3]) for (const [k, vs] of Object.entries({ tol: [0.28, 0.45], min: [0.02, 0.06], soft: [0.1, 0.25], pow: [0.5, 1], lack: [0.5, 1.2], foreign: [0.5, 0.7] })) for (const v of vs) show(`${k}=${v}`, run({ ...S.PARAMS, [k]: v }));
}
