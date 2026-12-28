// Analiza dźwięku (wysokość, widmo, akordy) i synteza przykładów.
// Same czyste funkcje, bez przeglądarki: testuje je test/sound.test.js.
(function (root) {
  'use strict';
  const midiToFreq = (m, a4 = 440) => a4 * Math.pow(2, (m - 69) / 12);
  const freqToMidi = (f, a4 = 440) => 69 + 12 * Math.log2(f / a4);

  // Zakres częstotliwości, w którym szukamy dźwięku danego instrumentu.
  const RANGES = {
    gitara: { min: 68, max: 720 },
    ukulele: { min: 130, max: 1050 },
    pianino: { min: 100, max: 1150 }
  };

  function rms(buf, from = 0, to = buf.length) {
    let s = 0;
    for (let i = from; i < to; i++) s += buf[i] * buf[i];
    return Math.sqrt(s / (to - from));
  }

  // Wykrywa nowe uderzenie struny lub klawisza: skok głośności albo jasności
  // (atak ma dużo wysokich tonów, więc widać go też na jeszcze brzmiącej strunie).
  function onsetDetector(R = 1.3, B = 1.6) {
    let hist = [], last = -1e9;
    const step = (buf, now, threshold) => {
      const from = buf.length - 1024;
      const level = rms(buf, from);
      let d = 0;
      for (let i = from; i < buf.length; i++) { const x = buf[i] - 2 * buf[i - 1] + buf[i - 2]; d += x * x; }
      const bright = Math.sqrt(d / 1024);
      const onset = hist.length > 0 && level > threshold && now - last > 140 &&
        (level > R * Math.min(...hist.map(h => h[0])) ||
         (level > 1.08 * hist[hist.length - 1][0] && bright > B * Math.min(...hist.map(h => h[1]))));
      if (onset) { last = now; hist = []; }
      // Narastający atak nie może być punktem odniesienia dla następnego uderzenia.
      if (now - last > 90) hist.push([level, bright]);
      if (hist.length > 5) hist.shift();
      return { level, onset };
    };
    step.reset = () => { hist = []; };
    return step;
  }

  // Próg ciszy dopasowany do mikrofonu: kilka razy powyżej szumu tła.
  function noiseGate() {
    let floor = 0;
    return (level, min) => {
      floor = !floor ? Math.min(level, 0.002) : level < floor ? floor * 0.7 + level * 0.3 : Math.min(level, floor * 1.008);
      return Math.max(min, floor * 2.5);
    };
  }

  // YIN: zwraca { freq, clarity } albo null. Analizuje końcówkę bufora.
  function detectPitch(raw, sr, range) {
    // Średnia krocząca tłumi szum, a nie zmienia wysokości dźwięku.
    const K = Math.max(1, Math.round(sr / 6000));
    const buf = new Float32Array(Math.min(raw.length - K, 2 * 2048 + 64)), off = raw.length - buf.length;
    let acc = 0;
    for (let i = off - K; i < off; i++) acc += raw[i];
    for (let i = 0; i < buf.length; i++) { acc += raw[off + i] - raw[off + i - K]; buf[i] = acc / K; }
    const W = Math.min(2048, buf.length >> 1);
    const maxTau = Math.min(W, Math.ceil(sr / range.min) + 2);
    const minTau = Math.max(2, Math.floor(sr / range.max) - 1);
    const start = buf.length - W - maxTau;
    const d = new Float32Array(maxTau + 1);
    let sum = 0;
    d[0] = 1;
    for (let tau = 1; tau <= maxTau; tau++) {
      let s = 0;
      for (let i = start; i < start + W; i++) {
        const x = buf[i] - buf[i + tau];
        s += x * x;
      }
      sum += s;
      d[tau] = sum ? (s * tau) / sum : 1;
    }
    let best = -1;
    for (let tau = minTau; tau < maxTau; tau++) {
      if (d[tau] < 0.15) {
        while (tau + 1 < maxTau && d[tau + 1] < d[tau]) tau++;
        best = tau;
        break;
      }
    }
    if (best < 0) {
      // Dźwięk w szumie: bierzemy pierwszy dołek prawie tak głęboki jak najgłębszy.
      let low = 1;
      for (let tau = minTau; tau < maxTau; tau++) if (d[tau] < low) low = d[tau];
      if (low > 0.4) return null;
      for (let tau = minTau; tau < maxTau; tau++) {
        if (d[tau] <= low * 1.4 + 0.06) {
          while (tau + 1 < maxTau && d[tau + 1] < d[tau]) tau++;
          best = tau;
          break;
        }
      }
    }
    if (best < 1) return null;
    const a = d[best - 1], b = d[best], c = d[best + 1];
    const den = a - 2 * b + c;
    const freq = sr / (best + (den ? (a - c) / (2 * den) : 0));
    if (freq < range.min || freq > range.max) return null;
    return { freq, clarity: 1 - b };
  }

  // Porównuje odstępy między uderzeniami z długościami nut. Tempo może być trochę inne.
  function rateRhythm(times, durs, beat) {
    const marks = durs.map((_, i) => (i < times.length ? 'ok' : 'none'));
    const n = Math.min(times.length, durs.length) - 1;
    if (n < 1) return { ok: false, marks };
    let want = 0;
    for (let i = 0; i < n; i++) want += durs[i];
    const b = Math.min(1.7, Math.max(0.6, (times[n] - times[0]) / want / beat)) * beat;
    for (let i = 0; i < n; i++) {
      const e = times[i + 1] - times[i] - durs[i] * b, tol = Math.max(0.11, b * (durs[i] < 1 ? 0.24 : 0.34));
      if (Math.abs(e) > tol) marks[i] = e < 0 ? 'short' : 'long';
    }
    return { ok: marks.every(m => m === 'ok'), marks };
  }

  function spectrum(buf) {
    const n = buf.length;
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = buf[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1, ang = (-2 * Math.PI) / len;
      for (let k = 0; k < half; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
        for (let i = k; i < n; i += len) {
          const j = i + half;
          const xr = re[j] * wr - im[j] * wi, xi = re[j] * wi + im[j] * wr;
          re[j] = re[i] - xr; im[j] = im[i] - xi;
          re[i] += xr; im[i] += xi;
        }
      }
    }
    const mag = new Float32Array(n >> 1);
    for (let i = 0; i < mag.length; i++) mag[i] = Math.hypot(re[i], im[i]) * 4 / n;
    return mag;
  }

  // Lista wyraźnych szczytów widma: [{ midi, mag }].
  function findPeaks(mag, sr, a4 = 440) {
    const bin = sr / (mag.length * 2);
    const lo = Math.max(2, Math.floor(72 / bin)), hi = Math.min(mag.length - 2, Math.ceil(1500 / bin));
    let max = 0, mean = 0;
    for (let i = lo; i <= hi; i++) { if (mag[i] > max) max = mag[i]; mean += mag[i]; }
    mean /= hi - lo + 1;
    const floor = Math.max(max * 0.02, mean * 1.2);
    const out = [];
    for (let i = lo; i <= hi; i++) {
      if (mag[i] < floor || mag[i] < mag[i - 1] || mag[i] <= mag[i + 1]) continue;
      const den = mag[i - 1] - 2 * mag[i] + mag[i + 1];
      const f = (i + (den ? (mag[i - 1] - mag[i + 1]) / (2 * den) : 0)) * bin;
      out.push({ midi: freqToMidi(f, a4), mag: mag[i] });
    }
    return out;
  }

  function peakNear(peaks, midi, tol = 0.5) {
    let m = 0;
    for (const p of peaks) if (Math.abs(p.midi - midi) <= tol && p.mag > m) m = p.mag;
    return m;
  }

  const HARM = [1, 2, 3, 4, 5, 6, 7, 8].map(h => 12 * Math.log2(h));

  // O ile cały instrument jest przestrojony względem wzorca (w półtonach, -0.5..0.5).
  function tuningOffset(peaks) {
    let x = 0, y = 0;
    for (const p of peaks) {
      if (p.midi > 88) continue;
      const a = 2 * Math.PI * p.midi;
      x += p.mag * Math.cos(a); y += p.mag * Math.sin(a);
    }
    return Math.atan2(y, x) / (2 * Math.PI);
  }

  // Jak dobrze zestaw dźwięków tłumaczy to, co słychać.
  // missing: indeksy brakujących dźwięków, foreign: udział obcych, fit: ogólne dopasowanie.
  function fitChord(peaks, midis, off, P = PARAMS) {
    const max = peaks.reduce((m, p) => Math.max(m, p.mag), 0);
    if (!max) return { missing: midis.map((_, i) => i), foreign: 1, fit: -1, whole: false };
    const missing = [], pcs = new Set();
    let lack = 0;
    midis.forEach((m, i) => {
      let p = peakNear(peaks, m + off, P.tol);
      // Małe mikrofony prawie nie słyszą basu: wystarczy druga harmoniczna.
      if (m < 48) p = Math.max(p, peakNear(peaks, m + 12 + off, P.tol));
      if (p >= max * P.min) pcs.add(m % 12); else missing.push(i);
      lack += Math.max(0, 1 - p / (max * P.soft));
    });
    let bad = 0, all = 0;
    for (const p of peaks) {
      if (p.mag < max * 0.05) continue;
      const w = Math.pow(p.mag, P.pow);
      all += w;
      if (!midis.some(m => HARM.some(h => Math.abs(p.midi - off - m - h) <= P.tol))) bad += w;
    }
    const foreign = all ? bad / all : 1;
    return { missing, foreign, fit: 1 - foreign - P.lack * lack / midis.length, whole: pcs.size === new Set(midis.map(m => m % 12)).size && missing.length <= midis.length * 0.25 };
  }
  const PARAMS = { tol: 0.36, min: 0.04, soft: 0.25, pow: 1, lack: 1, foreign: 0.6 };

  // Czy zabrzmiał ten akord? Porównujemy go z innymi akordami instrumentu (others),
  // bo szum, stuknięcie i lekko rozstrojone struny są na żywo zawsze.
  function checkChord(peaks, midis, others = [], P = PARAMS) {
    // Poniżej najniższego dźwięku instrumentu są tylko stuknięcia i dudnienie.
    const low = Math.min(...midis, ...others.flat()) - 1.5;
    peaks = peaks.filter(p => p.midi > low);
    const off = tuningOffset(peaks), r = fitChord(peaks, midis, off, P), key = midis.join();
    const good = r.whole && r.foreign < P.foreign;
    let best = r.fit, better = -1;
    others.forEach((o, i) => {
      if (o.join() === key) return;
      const f = fitChord(peaks, o, off, P);
      // Gdy szukany akord nie brzmi, podpowiadamy tylko taki, który naprawdę słychać.
      if (f.fit > best && (good || (f.whole && f.foreign < P.foreign))) { best = f.fit; better = i; }
    });
    const ok = good && better < 0;
    return { ok, missing: r.missing, foreign: r.foreign, fit: r.fit, better };
  }

  // Siła konkretnego dźwięku, gdy inne struny jeszcze brzmią (0 = nie słychać).
  function noteStrength(peaks, midi) {
    const m = peakNear(peaks, midi);
    if (!m) return 0;
    for (const p of peaks) {
      if (p.midi > midi - 6 || p.mag < m * 0.12) continue;
      // To tylko alikwot niższego dźwięku.
      if ([2, 3, 4].some(h => Math.abs(p.midi + 12 * Math.log2(h) - midi) < 0.5)) return 0;
    }
    const max = peaks.reduce((x, p) => Math.max(x, p.mag), 0);
    return m >= max * 0.45 ? m : 0;
  }

  // Tylko to, co przybyło od ostatniego uderzenia: starsze struny mogą dalej brzmieć.
  function risen(before, after) {
    if (!before.length) return after;
    return after.map(p => ({ midi: p.midi, mag: p.mag - peakNear(before, p.midi, 0.4) })).filter(p => p.mag > 0);
  }

  // Przykładowy dźwięk instrumentu jako próbki.
  function renderTone(inst, freq, sr, dur) {
    const n = Math.floor(sr * dur), out = new Float32Array(n);
    const piano = inst === 'pianino';
    const base = piano ? 1.1 : inst === 'ukulele' ? 2.6 : 1.3;
    for (let h = 1; h <= 12; h++) {
      const f = freq * h * (piano ? Math.sqrt(1 + 0.0004 * h * h) : 1);
      if (f > sr * 0.45) break;
      const amp = piano ? Math.pow(0.55, h - 1) : Math.abs(Math.sin(h * Math.PI * 0.19)) / h;
      const k = base * (1 + 0.45 * (h - 1)) * Math.pow(freq / 220, 0.4);
      const step = (2 * Math.PI * f) / sr, decay = Math.exp(-k / sr);
      let e = amp;
      for (let i = 0; i < n; i++) { out[i] += e * Math.sin(step * i); e *= decay; }
    }
    let max = 0;
    for (const x of out) max = Math.max(max, Math.abs(x));
    const att = sr * 0.004, rel = sr * 0.05;
    for (let i = 0; i < n; i++) out[i] *= (0.8 / max) * Math.min(1, i / att, (n - i) / rel);
    return out;
  }

  root.Sound = { midiToFreq, freqToMidi, RANGES, rms, onsetDetector, noiseGate, detectPitch, rateRhythm, spectrum, findPeaks, checkChord, PARAMS, noteStrength, risen, renderTone };
})(typeof window !== 'undefined' ? window : globalThis);
