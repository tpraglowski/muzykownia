// Mikrofon i głośnik: jeden AudioContext na całą stronę.
(function () {
  'use strict';
  const S = window.Sound, N = 16384;
  let ctx, stream, source, analyser, raf = 0, wanted = false, muteUntil = 0;
  let lastPitch = 0, lastSpec = 0;
  const buf = new Float32Array(N), onsets = S.onsetDetector(), cache = new Map(), playing = new Set();

  const L = {
    on: false, range: S.RANGES.gitara, threshold: 0.006, a4: 440,
    onframe: () => {}, onchange: () => {}
  };

  function audio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }

  L.start = async function () {
    if (L.on || wanted) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
      throw new Error('Ta przeglądarka nie daje stronie dostępu do mikrofonu. Otwórz stronę w Chrome, Edge, Firefoksie albo Safari.');
    wanted = true;
    audio();
    let st;
    try {
      // Filtry do rozmów psują dźwięk instrumentu, więc je wyłączamy.
      st = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
    } catch (e) {
      const msg = {
        NotAllowedError: 'Mikrofon jest zablokowany. Kliknij ikonę obok adresu strony, zezwól na mikrofon i spróbuj ponownie.',
        NotFoundError: 'Nie znaleziono mikrofonu. Podłącz go i spróbuj ponownie.',
        NotReadableError: 'Mikrofon jest zajęty przez inny program. Zamknij go i spróbuj ponownie.'
      }[e.name] || 'Nie udało się włączyć mikrofonu. Spróbuj ponownie.';
      throw new Error(msg);
    } finally {
      const cancelled = !wanted;
      wanted = false;
      if (cancelled && st) { st.getTracks().forEach(t => t.stop()); st = null; }
    }
    if (!st) return;
    stream = st;
    source = ctx.createMediaStreamSource(stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = N;
    source.connect(analyser);
    stream.getAudioTracks()[0].addEventListener('ended', L.stop);
    onsets.reset();
    L.on = true;
    L.onchange();
    raf = requestAnimationFrame(frame);
  };

  L.stop = function () {
    wanted = false;
    if (!L.on) return;
    L.on = false;
    cancelAnimationFrame(raf);
    source.disconnect();
    stream.getTracks().forEach(t => t.stop());
    L.onchange();
  };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - lastPitch < 30) return;
    lastPitch = now;
    analyser.getFloatTimeDomainData(buf);
    const muted = performance.now() < muteUntil;
    if (muted) onsets.reset();
    const { level, onset } = onsets(buf, now, L.threshold);
    const f = { now, level, muted, onset: onset && !muted, pitch: null, peaks: null };
    if (muted) { L.onframe(f); return; }
    if (level > L.threshold * 0.6) {
      const p = S.detectPitch(buf, ctx.sampleRate, L.range);
      if (p) f.pitch = { freq: p.freq, midi: S.freqToMidi(p.freq, L.a4) };
      if (now - lastSpec > 90) {
        lastSpec = now;
        f.peaks = S.findPeaks(S.spectrum(buf), ctx.sampleRate, L.a4);
      }
    }
    L.onframe(f);
  }

  // Zagraj dźwięki przez głośnik. Na ten czas przestajemy słuchać.
  L.play = function (inst, midis, dur = 1.4, strum = 0) {
    const a = audio();
    midis.forEach((m, i) => {
      const key = `${inst}|${m}|${L.a4}`;
      if (!cache.has(key)) {
        const data = S.renderTone(inst, S.midiToFreq(m, L.a4), a.sampleRate, 2);
        const b = a.createBuffer(1, data.length, a.sampleRate);
        b.getChannelData(0).set(data);
        cache.set(key, b);
      }
      const src = a.createBufferSource(), g = a.createGain();
      const t = a.currentTime + 0.02 + i * strum, v = 0.5 / Math.sqrt(midis.length);
      src.buffer = cache.get(key);
      g.gain.setValueAtTime(v, t);
      g.gain.setValueAtTime(v, t + dur * 0.85);
      g.gain.linearRampToValueAtTime(0, t + dur);
      src.connect(g).connect(a.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
      playing.add(src);
      src.onended = () => playing.delete(src);
    });
    muteUntil = performance.now() + (dur + midis.length * strum) * 1000 + 350;
  };
  L.silence = function () {
    playing.forEach(s => { try { s.stop(); } catch (e) { /* już ucichł */ } });
    playing.clear();
    muteUntil = Math.min(muteUntil, performance.now() + 350);
  };

  window.Listener = L;
})();
