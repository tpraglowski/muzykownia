// node test/sound.test.js [numer części]; bez numeru wszystkie części równolegle
const part = process.argv[2];
if (!part) {
  const { spawn } = require('child_process');
  let code = 0;
  for (const p of ['1', '2', '3gitara', '3ukulele', '3pianino', '4', '5', '6', '8', '7gitara', '7ukulele', '7pianino'])
    spawn(process.execPath, [__filename, p], { stdio: 'inherit', timeout: 60000 }).on('exit', c => { if (c !== 0) process.exitCode = code = 1; });
  return;
}
require('../js/sound.js'); require('../js/data.js');
const S = globalThis.Sound, D = globalThis.Data, sr = 48000, N = 16384;
let fails = 0, seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const check = (ok, msg) => { if (!ok) { fails++; console.log('BŁĄD', msg); } };
// notes: [midi, start s, głośność]
function mix(inst, notes, { noise = 0.002, thin = false, detune = 0 } = {}) {
  const out = new Float32Array(sr * 1.1);
  for (const [m, t, g] of notes) {
    const tone = S.renderTone(inst, S.midiToFreq(m + (rnd() - 0.5) * 2 * detune), sr, 1.1 - t), o = Math.floor(t * sr);
    for (let i = 0; i < tone.length && i + o < out.length; i++) out[i + o] += g * tone[i];
  }
  if (thin) for (let k = 0; k < 2; k++) { // mikrofon laptopa: filtr górnoprzepustowy ok. 200 Hz
    const a = 1 / (1 + 2 * Math.PI * 200 / sr); let px = 0, py = 0;
    for (let i = 0; i < out.length; i++) { const x = out[i]; py = a * (py + x - px); px = x; out[i] = py; }
  }
  for (let i = 0; i < out.length; i++) out[i] += (rnd() - 0.5) * 2 * noise;
  return out;
}
const at = (b, t) => b.subarray(Math.floor(t * sr) - N, Math.floor(t * sr));

// pojedyncze dźwięki, także na słabym mikrofonie i w ciszy
if (part.startsWith('1')) {
let worst = 0;
for (const [inst, lo, hi] of [['gitara', 38, 76], ['ukulele', 50, 81], ['pianino', 48, 84]])
  for (const thin of [false, true]) for (let m = lo; m <= hi; m++) {
    const r = S.detectPitch(at(mix(inst, [[m, 0, 0.3]], { thin }), 0.6), sr, S.RANGES[inst]);
    const c = r ? (S.freqToMidi(r.freq) - m) * 100 : NaN;
    if (Math.abs(c) < 50) worst = Math.max(worst, Math.abs(c));
    check(Math.abs(c) < (inst === 'pianino' ? 12 : 6), `${inst} midi ${m} thin=${thin}: ${c.toFixed(1)} centów`);
  }
console.log('największy błąd wysokości (centy):', worst.toFixed(2));
for (let m = 48; m <= 77; m++) { // ciche pianino w szumie
  const r = S.detectPitch(at(mix('pianino', [[m, 0, 0.004]], { noise: 0.001 }), 0.5), sr, S.RANGES.pianino);
  check(r && Math.abs(S.freqToMidi(r.freq) - m) < 0.3, `ciche pianino ${m}: ${r && S.freqToMidi(r.freq).toFixed(2)}`);
}
check(!S.detectPitch(at(mix('gitara', [], { noise: 0.1 }), 1), sr, S.RANGES.gitara), 'szum uznany za dźwięk');
}

// 2. nazwy akordów zgadzają się z palcowaniem
if (part.startsWith('2')) {
const R = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
for (const inst in D.CHORDS) for (const name in D.CHORDS[inst]) {
  const want = [0, name.includes('m') ? 3 : 4, 7, ...(name.includes('7') ? [10] : [])].map(x => (x + R[name[0]]) % 12).sort().join();
  const pcs = [...new Set(D.chordMidis(inst, name).map(m => m % 12))].sort().join();
  // w akordach septymowych kwintę wolno pominąć (gitarowe C7)
  const no5 = want.split(',').filter(x => +x !== (R[name[0]] + 7) % 12).join();
  check(pcs === want || (name.includes('7') && pcs === no5), `${inst} ${name}: ${pcs} zamiast ${want}`);
}
}

// 3. dobry akord zaliczony, każdy inny odrzucony
if (part.startsWith('3')) {
let good = 0, goodN = 0, bad = 0, badN = 0;
for (const inst of [part.slice(1)]) {
  const names = Object.keys(D.CHORDS[inst]);
  for (const played of names) for (const thin of [false, true]) for (let k = 0; k < 3; k++) {
    const b = mix(inst, D.chordMidis(inst, played).map((m, i) => [m, i * 0.012, 0.1 + 0.12 * rnd()]), { thin, detune: 0.1 });
    const pk = S.findPeaks(S.spectrum(at(b, 0.6)), sr);
    for (const asked of names) {
      const r = S.checkChord(pk, D.chordMidis(inst, asked), names.map(n => D.chordMidis(inst, n)));
      if (asked === played) { goodN++; if (r.ok) good++; else console.log('  niezaliczony', inst, played, 'thin', thin, r); }
      else { badN++; if (r.ok) { bad++; console.log('  pomylony', inst, 'grane', played, 'pytane', asked, 'thin', thin, r.foreign.toFixed(2)); } }
    }
  }
  for (const asked of names) { const m = D.chordMidis(inst, asked); for (const one of m) // jedna struna to nie akord
    check(!S.checkChord(S.findPeaks(S.spectrum(at(mix(inst, [[one, 0, .3]]), .6)), sr), m, names.map(n => D.chordMidis(inst, n))).ok, `${inst} ${asked}: zaliczona jedna struna ${one}`); }
}
console.log(`akordy: dobre ${good}/${goodN}, fałszywe ${bad}/${badN}`);
check(good / goodN > 0.97, 'za mało zaliczonych'); check(bad / badN < 0.01, 'za dużo pomyłek');
}

// 4. nowy dźwięk, gdy poprzednia struna jeszcze brzmi
if (part.startsWith('4')) {
for (const [inst, notes] of [['ukulele', [60, 64, 69, 67, 60]], ['gitara', [48, 50, 52, 55, 59, 60]], ['pianino', [60, 64, 67, 65]]])
  for (let i = 1; i < notes.length; i++) {
    const pk = S.findPeaks(S.spectrum(at(mix(inst, [[notes[i - 1], 0, .25], [notes[i], .6, .25]]), 1)), sr);
    check(S.noteStrength(pk, notes[i]) > 0, `${inst}: ${notes[i]} po ${notes[i - 1]} niesłyszany`);
  }
for (const [p, a] of [[52, 64], [40, 59], [40, 64], [45, 64], [57, 55]])
  check(!S.noteStrength(S.findPeaks(S.spectrum(at(mix('gitara', [[p, 0, .3]]), .6)), sr), a), `gitara: ${p} uznane za ${a}`);
}

// 8. granie palcami: struny brzmią razem
if (part.startsWith('8')) {
  const st = D.songSteps(D.findSong('ballada', 'gitara'), 'gitara'), all = [...new Set(st.map(s => s.n))], gap = 0.4, tones = {};
  all.forEach(m => { tones[m] = S.renderTone('gitara', S.midiToFreq(m), sr, 2); });
  let ok = 0, fa = 0, fn = 0;
  st.forEach((s, i) => {
    const b = new Float32Array(Math.floor(sr * 3)), T = 2.4;
    for (let j = Math.max(0, i - 5); j <= i; j++) {
      const str = D.position('gitara', st[j].n).s, from = Math.floor((T - (i - j) * gap) * sr), g = 0.12 + 0.1 * rnd();
      let end = Infinity; // ta sama struna szarpnięta później ucisza poprzedni dźwięk
      for (let q = j + 1; q <= i; q++) if (D.position('gitara', st[q].n).s === str) { end = (q - j) * gap * sr; break; }
      const t = tones[st[j].n];
      for (let n = 0; n < t.length && from + n < b.length; n++) b[from + n] += g * t[n] * (n < end ? 1 : Math.exp((end - n) / (0.012 * sr)));
    }
    for (let n = 0; n < b.length; n++) b[n] += (rnd() - 0.5) * 0.002;
    const pk = t => S.findPeaks(S.spectrum(at(b, t)), sr), d = S.risen(pk(T - 0.03), pk(T + 0.25));
    for (const m of all) { const y = S.noteStrength(d, m) > 0; if (m === s.n) { ok += y; if (!y) console.log('  zgubione', i, m); } else { fn++; if (y) { fa++; } } }
  });
  console.log(`palcami: złapane ${ok}/${st.length}, pomylone ${fa}/${fn}`);
  check(ok / st.length > 0.93 && fa / fn < 0.02, 'granie palcami');
}

// 5. treść: wszystko da się zagrać, sylaby pasują do nut
if (part.startsWith('5')) {
for (const inst in D.INSTRUMENTS) {
  const all = [...D.LESSONS[inst], ...D.SONGS.filter(s => !s.inst || s.inst === inst).map(s => ({ id: s.id, steps: D.songSteps(s, inst) }))];
  for (const l of all) for (const st of l.steps) {
    if (st.c) { check(D.CHORDS[inst][st.c], `${l.id}: brak ${st.c}`); continue; }
    const f = S.midiToFreq(st.n); check(f > S.RANGES[inst].min && f < S.RANGES[inst].max, `${l.id}: ${st.n} poza zakresem`);
    if (inst === 'pianino') check(st.n >= 48 && st.n <= 84, `${l.id}: klawisz ${st.n}`);
    else { const p = D.position(inst, st.n, st.s); check(p && p.f >= 0 && p.f <= 8, `${inst} ${l.id}: ${st.n} pozycja ${JSON.stringify(p)}`); }
  }
}
for (const s of D.SONGS) {
  const ph = D.phrases(s), beat = 60 / 90;
  check(ph.length && ph.every(([a, b]) => b - a >= 4), `${s.id}: fragmenty ${JSON.stringify(ph)}`);
  for (const [a, b] of ph) {
    const d = s.notes.slice(a, b).map(x => x.d), t = [0];
    d.forEach(x => t.push(t[t.length - 1] + x * beat));
    const play = (k, j) => t.slice(0, d.length).map(x => x * k + (rnd() - 0.5) * 2 * j);
    for (const k of [0.8, 1, 1.4]) check(S.rateRhythm(play(k, 0.03), d, beat).ok, `${s.id}: dobry rytm odrzucony, tempo ${k}`);
    const flat = d.map((_, i) => i * beat);
    if (new Set(d.slice(0, -1)).size > 1) check(!S.rateRhythm(flat, d, beat).ok, `${s.id}: równe nuty zaliczone zamiast ${d}`);
    check(!S.rateRhythm(play(1, 0).slice(0, -1), d, beat).ok, `${s.id}: zaliczone bez ostatniej nuty`);
  }
}
for (const s of D.SONGS) { const w = s.words; check(!w || w === s.notes.length, `${s.id}: ${w} sylab, ${s.notes.length} nut`); }
}

if (part.startsWith('5')) {
  // tabulatura: własny przykład, nie prawdziwy utwór
  const g = D.INSTRUMENTS.gitara.strings, tab = 'Zwrotka:\ne|-----0---|---3-----| x2\nB|---1---1-|---------|\nG|-0-------|-2-------|\nD|---------|---------|\nA|---------|-------10|\nE|---------|---------|\n\ne|---------|\nB|---------|\nG|---------|\nD|---------|\nA|---------|\nE|-3-----0-|';
  const r = D.parseTab(tab, g);
  check(JSON.stringify(r.notes) === JSON.stringify([[55, .5, 3], [60, .5, 4], [64, .5, 5], [60, .75, 4], [57, .5, 3], [67, 1, 5], [55, .75, 1], [43, 1.5, 0], [40, 1, 0]]), 'tabulatura: ' + JSON.stringify(r));
  // ten sam takt zapisany gęsto i rzadko, słowa między liniami, wysokie progi do pominięcia
  const sys = (hi, w) => ['e', 'B', 'G', 'D', 'A', 'E'].map((n, i) => `${n}|${i === 0 ? hi : '-'.repeat(w)}|${i === 0 ? hi : '-'.repeat(w)}|`).join('\n');
  const mix = D.parseTab(`[Zwrotka]\n${sys('-0--1--3--1--0--1--', 19)}\n   la la la\n \n${sys('-0---1---3---1---0---1---', 25)}\n\n${sys('-15b17-14--', 11)}`, g);
  check(mix.notes.slice(0, 24).every(x => x[1] === 0.5) && mix.lowered === 1 && mix.notes.slice(24).map(x => x[0]).join() === '67,66,67,66', 'długa tabulatura: ' + JSON.stringify(mix));
  const solo = D.parseTab(sys('-15-24-12-3-', 12), g);
  check(!solo.error && solo.notes.slice(0, 4).map(x => x[0]).join() === '67,76,64,55' && solo.notes.every(x => D.position('gitara', x[0], x[2]).f <= 12), 'same wysokie progi: ' + JSON.stringify(solo));
  check(!D.parseTab(sys('-15-24-12-3-', 12), D.INSTRUMENTS.ukulele.strings).error, 'wysokie progi na ukulele');
  const us = D.INSTRUMENTS.ukulele.strings, uk = D.parseTab(tab, us);
  check(uk.converted && uk.notes.length === r.notes.length && uk.notes.every((x, i) => (x[0] - r.notes[i][0]) % 12 === 0 && x[1] === r.notes[i][1] && x[0] >= Math.min(...us) && x[0] <= Math.max(...us) + 12), 'gitara na ukulele: ' + JSON.stringify(uk));
  check(!D.parseTab('A|--0--3--|\nE|---------|\nC|---------|\nG|---------|', us).converted, 'tabulatura na ukulele uznana za gitarową');
  const bal = D.findSong('ballada', 'gitara'); let sum = 0;
  bal.notes.forEach(x => { sum += x.d; });
  check(sum === 19 * 3 + 1.5 && !D.findSong('ballada', 'ukulele'), 'ballada: długość ' + sum);
  check(D.parseTab('ala ma kota', g).error && D.parseTab('e|--0--|\nB|--0--|', g).error && D.parseTab('', g).error, 'zła tabulatura przyjęta');
  const own = D.ownSong({ id: 'x', inst: 'gitara', title: '<img src=x onerror=1>', bpm: 90, notes: r.notes });
  check(!own.title.includes('<') && D.songSteps(own, 'gitara')[0].s === 3 && D.phrases(own).length > 0, 'własna piosenka');
}

// 6. każde uderzenie wykryte raz, także powtórzone na brzmiącej strunie
if (part.startsWith('6')) {
  let miss = 0, extra = 0, all = 0;
  const songs = { gitara: [[40], [40], [52], [52], [64], [64], [48, 52, 55, 60, 64], [48, 52, 55, 60, 64]], ukulele: [[60], [60], [69], [67, 60, 64, 72], [67, 60, 64, 72]], pianino: [[48], [48], [60], [60], [72], [60, 64, 67], [60, 64, 67]] };
  for (const inst in songs) for (const gap of [0.4, 0.7, 1.1]) for (const damp of [false, true]) {
    const seq = songs[inst], out = new Float32Array(Math.ceil(sr * (seq.length * gap + 1.2)));
    seq.forEach((ms, k) => ms.forEach((m, j) => {
      const t = S.renderTone(inst, S.midiToFreq(m), sr, 2), o = Math.floor(sr * (0.5 + k * gap + j * 0.012));
      const g = (0.2 + 0.08 * rnd()) / Math.sqrt(ms.length), end = damp ? gap * sr : t.length;
      for (let i = 0; i < t.length && o + i < out.length; i++) out[o + i] += g * t[i] * (i < end ? 1 : Math.exp((end - i) / (0.015 * sr)));
    }));
    for (let i = 0; i < out.length; i++) out[i] += (rnd() - 0.5) * 0.004;
    const step = S.onsetDetector(), hits = [];
    for (let i = N; i < out.length; i += Math.floor(sr / 30)) if (step(out.subarray(i - N, i), i / sr * 1000, 0.006).onset) hits.push(i / sr);
    seq.forEach((_, k) => { all++; const t = 0.5 + k * gap, h = hits.filter(x => x > t && x < t + gap); if (!h.length) { miss++; console.log('  przegapione', inst, 'nr', k, gap, damp); } extra += Math.max(0, h.length - 1); });
  }
  console.log(`uderzenia: ${all}, przegapione ${miss}, podwójne ${extra}`);
  check(miss <= all * 0.03 && extra <= all * 0.03, 'słabe wykrywanie uderzeń');
}

// 7. akordy jak na żywo: rozstrojone, nierówne, ze stuknięciem i szumem
if (part.startsWith('7')) {
  const inst = part.slice(1), all = require('./real.js')(inst, 20, 77), names = Object.keys(D.CHORDS[inst]), V = names.map(n => D.chordMidis(inst, n));
  let ok = 0, fa = 0;
  for (const x of all) names.forEach((n, i) => { if (S.checkChord(x.peaks, V[i], V).ok) { if (n === x.name) ok++; else fa++; } });
  console.log(`${inst} na żywo: złapane ${(100 * ok / all.length).toFixed(0)}%, pomylone ${(100 * fa / all.length / (names.length - 1)).toFixed(2)}%`);
  check(ok / all.length > 0.88 && fa / all.length / (names.length - 1) < 0.01, 'akordy na żywo');
}

console.log(`część ${part}:`, fails ? `${fails} błędów` : 'wszystko OK'); process.exit(fails ? 1 : 0);
