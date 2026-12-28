// Mikrofon i głośnik: jeden AudioContext na całą stronę.
(function () {
  'use strict';
  const S = window.Sound, N = 16384;
  let ctx, stream, source, filters, analyser, gate, startedAt = 0, heardAt = 0, timer = 0, wanted = false, muteUntil = 0;
  let lastSpec = 0;
  const buf = new Float32Array(N), onsets = S.onsetDetector(), cache = new Map(), playing = new Set();

  const L = {
    on: false, range: S.RANGES.gitara, threshold: 0.0008, device: '', a4: 440,
    onframe: () => {}, onchange: () => {}, silent: false,
    devices: async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId)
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
      const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      if (L.device) audio.deviceId = { ideal: L.device };
      st = await navigator.mediaDevices.getUserMedia({ audio });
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
    // Odcinamy buczenie i dudnienie poniżej najniższego dźwięku instrumentu.
    filters = [0, 1].map(() => { const h = ctx.createBiquadFilter(); h.type = 'highpass'; return h; });
    source.connect(filters[0]).connect(filters[1]).connect(analyser);
    gate = S.noiseGate();
    startedAt = heardAt = performance.now();
    L.silent = false;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    stream.getAudioTracks()[0].addEventListener('ended', L.stop);
    onsets.reset();
    L.on = true;
    L.onchange();
    // Zegar zamiast klatek obrazu: słuchanie nie zwalnia, gdy rysowanie zwalnia.
    timer = setInterval(frame, 33);
  };

  L.stop = function () {
    wanted = false;
    if (!L.on) return;
    L.on = false;
    clearInterval(timer);
    source.disconnect();
    stream.getTracks().forEach(t => t.stop());
    L.onchange();
  };

  function frame() {
    const now = performance.now();
    analyser.getFloatTimeDomainData(buf);
    const muted = performance.now() < muteUntil;
    if (muted) onsets.reset();
    for (const h of filters) if (h.frequency.value !== L.range.min * 0.8) h.frequency.value = L.range.min * 0.8;
    const raw = S.rms(buf, N - 1024);
    // Przez pierwsze chwile bufor jest pusty, więc nie mierzymy jeszcze szumu.
    const thr = now - startedAt < 400 ? L.threshold : gate(raw, L.threshold);
    const { level, onset } = onsets(buf, now, thr);
    // Zupełna cisza: wyciszony albo niewłaściwy mikrofon.
    if (raw > 0.00003) heardAt = now;
    const silent = now - heardAt > 3000;
    if (silent !== L.silent) { L.silent = silent; L.onchange(); }
    const f = { now, level, muted, onset: onset && !muted, pitch: null, peaks: null };
    if (muted) { L.onframe(f); return; }
    if (level > thr * 0.6) {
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
