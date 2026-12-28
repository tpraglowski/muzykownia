(function () {
  'use strict';
  const { INSTRUMENTS, TUNINGS, CHORDS, chordMidis, LESSONS, SONGS, songSteps, position, findSong, ownSongs, setOwn } = window.Data;
  const L = window.Listener, S = window.Sound;
  const $ = (q, el = document) => el.querySelector(q);
  const main = $('#main'), micBtn = $('#mic');

  /* ---------- zapis ---------- */
  const KEY = 'muzykownia';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* pusty zapis */ }
  const state = Object.assign({ inst: 'gitara', names: 'pl', sens: 6, mic: '', a4: 440, stars: {}, songs: [], owner: '', account: false, tuner: 'gitara', tuning: {} }, saved);
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* tryb prywatny */ } };
  const save = () => { store(); A.saved(); };
  const A = window.Account;
  setOwn(state.songs);
  const songsChanged = () => { setOwn(state.songs); save(); };

  /* ---------- nazwy ---------- */
  const NAMES = {
    pl: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'B', 'H'],
    en: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
    sol: ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'si']
  };
  const name = m => NAMES[state.names][((m % 12) + 12) % 12];
  const chordName = c => (state.names !== 'en' && c[0] === 'B' ? 'H' + c.slice(1) : c);
  const FINGERS = ['', 'kciuk', 'wskazujący', 'środkowy', 'serdeczny', 'mały'];

  /* ---------- ikony (jednokolorowe) ---------- */
  const icon = (d, fill) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'}>${d}</svg>`;
  const I = {
    mic: icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>'),
    play: icon('<path d="M7 4.500v15l12-7.500z"/>', true),
    stop: icon('<rect x="6" y="6" width="12" height="12" rx="1.500"/>', true),
    skip: icon('<path d="M5 5l8 7-8 7M18 5v14"/>'),
    back: icon('<path d="M15 5l-7 7 7 7"/>'),
    check: icon('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
    user: icon('<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6"/>'),
    plus: icon('<path d="M12 5v14M5 12h14"/>'),
    google: icon('<path d="M12 10.500v3.400h5c-.5 2.300-2.400 3.700-5 3.700a5.600 5.600 0 1 1 3.700-9.800l2.500-2.500A9.200 9.200 0 1 0 12 21.200c5.300 0 8.900-3.700 8.900-9 0-.6-.1-1.200-.2-1.700z"/>', true),
    star: icon('<path d="M12 2.800l2.900 5.900 6.500.900-4.700 4.600 1.100 6.500L12 17.600l-5.800 3.100 1.100-6.500L2.600 9.600l6.500-.900z"/>', true)
  };
  const stars = k => `<span class="stars" role="img" aria-label="${k} z 3 gwiazdek">${[1, 2, 3].map(i => `<i class="${i <= k ? 'on' : ''}">${I.star}</i>`).join('')}</span>`;

  /* ---------- górne zakładki ---------- */
  const lines = (n, w) => Array.from({ length: n }, (_, i) => `<path d="M0 ${3 + i * 18 / (n - 1)}H60" stroke-width="${w(i)}"/>`).join('');
  const MOTIF = {
    gitara: lines(6, i => 0.7 + i * 0.35),
    ukulele: lines(4, () => 1.6),
    pianino: '<path d="M1 1h58v22H1zM15.500 1v22M30 1v22M44.500 1v22" stroke-width="1.500"/><path d="M11 1h9v13h-9zM25.500 1h9v13h-9zM40 1h9v13h-9z" fill="currentColor" stroke="none"/>',
    stroik: '<path d="M4 22a26 24 0 0 1 52 0M30 22L42 5M30 1v3M8 10l2.500 1.500M52 10l-2.500 1.500" stroke-width="1.700"/>'
  };
  function drawTabs(active) {
    const items = [...Object.entries(INSTRUMENTS).map(([id, x]) => [id, x.name]), ['stroik', 'Stroik']];
    $('#tabs').innerHTML = items.map(([id, label]) =>
      `<a href="#/${id}" class="tab t-${id}" ${id === active ? 'aria-current="page"' : ''}><svg viewBox="0 0 60 24" aria-hidden="true" fill="none" stroke="currentColor">${MOTIF[id]}</svg>${label}</a>`).join('');
  }

  /* ---------- mikrofon ---------- */
  let micError = '';
  async function startMic() {
    micError = '';
    try { await L.start(); } catch (e) { micError = e.message; }
    drawMic();
  }
  function drawMic() {
    micBtn.classList.toggle('on', L.on);
    micBtn.setAttribute('aria-pressed', L.on);
    micBtn.innerHTML = L.on
      ? `${I.mic}<span>Słucham <span class="who">${view.listenTo}</span></span><b class="meter"><i></i></b>`
      : `${I.mic}<span><span class="verb">Włącz </span>mikrofon</span>`;
    document.querySelectorAll('.mic-ask').forEach(el => {
      el.hidden = L.on && !L.silent;
      if (L.on) { el.innerHTML = '<p>Mikrofon jest włączony, ale nic z niego nie słychać. Sprawdź, czy nie jest wyciszony, albo wybierz inny w Ustawieniach na dole strony.</p>'; return; }
      el.innerHTML = `<p>${micError || el.dataset.text}</p><button type="button" class="btn" data-act="mic">${I.mic}${micError ? 'Spróbuj ponownie' : 'Włącz mikrofon'}</button>`;
    });
  }
  const micAsk = text => `<div class="mic-ask" data-text="${text}"></div>`;
  // Po wcześniejszej zgodzie włączamy mikrofon od razu, gdy ktoś zaczyna ćwiczyć.
  async function autoMic() {
    if (L.on || !navigator.permissions) return;
    try {
      const p = await navigator.permissions.query({ name: 'microphone' });
      if (p.state === 'granted' && navigator.userActivation && navigator.userActivation.hasBeenActive) startMic();
    } catch (e) { /* przeglądarka nie zna tego pytania */ }
  }
  async function drawDevices() {
    try {
      const list = await L.devices(), sel = $('#set-mic');
      sel.replaceChildren(new Option('Domyślny', ''), ...list.filter(d => d.deviceId !== 'default').map((d, i) => new Option(d.label || `Mikrofon ${i + 1}`, d.deviceId)));
      sel.value = state.mic;
      if (sel.selectedIndex < 0) sel.value = '';
    } catch (e) { /* lista niedostępna */ }
  }
  let lock = null;
  // Ekran nie gaśnie, gdy strona słucha.
  async function keepAwake() {
    try {
      if (L.on && !lock && navigator.wakeLock) {
        const w = await navigator.wakeLock.request('screen');
        if (!L.on) { w.release(); return; }
        lock = w;
        w.addEventListener('release', () => { if (lock === w) lock = null; });
      } else if (!L.on && lock) { lock.release(); lock = null; }
    } catch (e) { /* telefon oszczędza baterię */ }
  }
  L.onchange = () => { drawMic(); keepAwake(); if (L.on) drawDevices(); };
  // Na telefonie wyjście ze strony wyłącza mikrofon, a powrót włącza go znowu.
  let resume = false;
  document.addEventListener('visibilitychange', () => {
    if (!matchMedia('(pointer: coarse)').matches) return;
    if (document.hidden) { resume = L.on; L.stop(); } else if (resume) { resume = false; startMic(); }
  });
  micBtn.addEventListener('click', () => (L.on ? L.stop() : startMic()));

  /* ---------- rysunki instrumentów ---------- */
  const phone = matchMedia('(max-width: 600px)');
  phone.addEventListener('change', () => { if (view.redraw) view.redraw(); });
  // dots: [{ s, f, t, cls }], mute: [struny]
  function fretboard(inst, { dots = [], mute = [], frets = 5, W = phone.matches ? Math.max(500, 96 + frets * 78) : 900 }) {
    const st = INSTRUMENTS[inst].strings, n = st.length;
    const x0 = 96, gap = (n === 4 ? 46 : 38) + (phone.matches && W <= 760 ? 8 : 0), top = 26, fw = (W - x0 - 14) / frets, H = top * 2 + gap * (n - 1) + 26;
    const y = s => top + (n - 1 - s) * gap, x = f => (f === 0 ? x0 - 26 : x0 + (f - 0.5) * fw);
    const bottom = top + gap * (n - 1);
    let o = `<rect class="wood" x="${x0}" y="${top - 16}" width="${W - x0 - 14}" height="${bottom - top + 32}" rx="4"/>`;
    for (const f of [3, 5, 7, 9, 12]) if (f <= frets) o += `<circle class="inlay" cx="${x(f)}" cy="${(top + bottom) / 2}" r="7"/>`;
    for (let f = 0; f <= frets; f++) {
      o += `<path class="${f ? 'fret' : 'nut'}" d="M${x0 + f * fw} ${top - 16}V${bottom + 16}"/>`;
      if (f) o += `<text class="fnum" x="${x(f)}" y="${H - 4}">${f}</text>`;
    }
    st.forEach((m, s) => {
      const w = inst === 'gitara' ? 1.4 + (5 - s) * 0.7 : 2.6;
      o += `<path class="string" data-s="${s}" d="M${x0 - 50} ${y(s)}H${W - 14}" stroke-width="${w}"/><text class="sname" x="16" y="${y(s) + 6}">${name(m)}</text>`;
      if (mute.includes(s)) o += `<path class="mute" d="M${x0 - 34} ${y(s) - 8}l16 16m0 -16l-16 16"/>`;
      for (let f = 0; f <= frets; f++)
        o += `<rect class="hit" data-m="${m + f}" data-s="${s}" x="${f ? x0 + (f - 1) * fw : x0 - 50}" y="${y(s) - gap / 2}" width="${f ? fw : 50}" height="${gap}"/>`;
    });
    for (const d of dots) if (d.f <= frets) o += `<g class="dot"><circle cx="${x(d.f)}" cy="${y(d.s)}" r="16" ${d.c ? `style="fill:${d.c}"` : ''}/><text x="${x(d.f)}" y="${y(d.s) + 6}">${d.t || ''}</text></g>`;
    return `<div class="scroll"><svg class="board" ${frets > 7 ? `style="min-width:${frets * 62}px"` : ''} viewBox="0 0 ${W} ${H}" role="img" aria-label="Gryf ${INSTRUMENTS[inst].of}">${o}</svg></div>`;
  }
  // on: [{ m, t, cls }]
  function keyboard({ on = [], from = 60, to = 83 }) {
    const black = m => [1, 3, 6, 8, 10].includes(m % 12);
    let wx = 0, w = '', b = '';
    const find = m => on.find(k => k.m === m);
    const label = (m, cx, cy, k) => (k ? `<g class="dot"><circle cx="${cx}" cy="${cy}" r="16" ${k.c ? `style="fill:${k.c}"` : ''}/><text x="${cx}" y="${cy + 6}">${k.t || ''}</text></g>` : '');
    for (let m = from; m <= to; m++) {
      const k = find(m);
      if (black(m)) {
        b += `<rect class="key black hit-key" data-m="${m}" x="${wx - 15}" y="0" width="30" height="124" rx="4"/>${label(m, wx, 98, k)}`;
      } else {
        w += `<rect class="key white hit-key" data-m="${m}" x="${wx + 1}" y="0" width="50" height="200" rx="5"/>${m % 12 === 0 || k ? `<text class="kname" x="${wx + 26}" y="192">${name(m)}</text>` : ''}${label(m, wx + 26, 152, k)}`;
        wx += 52;
      }
    }
    return `<div class="scroll"><svg class="keys" style="min-width:${wx / 52 * 37}px" viewBox="0 0 ${wx} 202" role="img" aria-label="Klawiatura pianina">${w}${b}</svg></div>`;
  }
  const keyRange = midis => {
    const lo = Math.floor(Math.min(...midis) / 12) * 12;
    // Na telefonie tylko potrzebne klawisze, żeby były duże i mieściły się na ekranie.
    if (phone.matches) return { from: lo, to: Math.max(lo + 12, ...midis.map(m => ([1, 3, 6, 8, 10].includes(m % 12) ? m + 1 : m))) };
    return { from: lo, to: Math.max(lo + 23, Math.floor(Math.max(...midis) / 12) * 12 + 11) };
  };
  function chordDots(inst, c) {
    const x = CHORDS[inst][c];
    if (x.keys) return x.keys.map((m, i) => ({ m, t: x.keys.length === 4 ? [1, 2, 3, 5][i] : [1, 3, 5][i] }));
    return [...x.frets].flatMap((f, s) => (f === 'x' ? [] : [{ s, f: +f, t: +x.fingers[s] || '' }]));
  }
  const chordMute = (inst, c) => [...(CHORDS[inst][c].frets || '')].flatMap((f, s) => (f === 'x' ? [s] : []));
  const drawChord = (inst, c) => (inst === 'pianino'
    ? keyboard({ on: chordDots(inst, c), ...(phone.matches ? keyRange(chordMidis(inst, c)) : { from: 60, to: 83 }) })
    : fretboard(inst, { dots: chordDots(inst, c), mute: chordMute(inst, c), frets: 4, W: 500 }));

  // Kliknięcie gryfu albo klawisza gra dźwięk (i liczy się w ćwiczeniu).
  // Palcem dopiero po puszczeniu, żeby przewijanie nie grało dźwięków.
  const press = e => {
    const h = e.target.closest('[data-m]');
    if (h && view.press) view.press(+h.dataset.m, h.dataset.s == null ? null : +h.dataset.s);
  };
  let touch = false;
  main.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; if (!touch) press(e); });
  main.addEventListener('click', e => { if (touch) press(e); });

  /* ---------- "słyszę cię": kółko reagujące na każdy dźwięk ---------- */
  const ear = () => '<div class="ear" id="ear" aria-hidden="true"><i class="lvl"></i><b></b><small></small></div>';
  let earMidi = null, earCount = 0, earHold = 0;
  function earSet(cls, text, label, ms) {
    const e = $('#ear');
    if (!e) return;
    e.className = `ear ${cls}`;
    if (text != null) $('b', e).textContent = text;
    $('small', e).textContent = label;
    earHold = performance.now() + ms;
  }
  function ripple(el, cls = '') {
    if (!el) return;
    const w = document.createElement('i');
    w.className = `wave ${cls}`;
    w.addEventListener('animationend', () => w.remove());
    el.append(w);
    setTimeout(() => w.remove(), 900);
  }
  function flash(cls) {
    const st = $('.stage');
    if (!st) return;
    st.classList.remove('f-good', 'f-bad');
    void st.offsetWidth;
    st.classList.add(cls);
  }
  const hear = text => { ripple($('#ear')); earSet('on', text, 'słyszę', 700); };
  const good = text => { ripple($('#ear'), 'good'); earSet('good', text, 'dobrze', 800); flash('f-good'); };
  const bad = text => { earSet('bad', text, 'nie ten', 900); flash('f-bad'); };
  function earFrame(f) {
    const e = $('#ear');
    if (f.onset) { ripple(micBtn); if (e) ripple(e); }
    if (!e) return;
    const v = f.muted ? 0 : Math.max(0, Math.min(1, (20 * Math.log10(f.level + 1e-7) + 66) / 50));
    $('.lvl', e).style.transform = `scale(${1 + v * 0.55})`;
    if (f.muted) { if (f.now > earHold) earSet('', '', 'gra strona', 0); return; }
    if (f.onset && f.now > earHold - 500) earSet('on', view.noName ? '' : null, 'słyszę', 600);
    if (f.pitch && !view.noName) {
      const m = Math.round(f.pitch.midi);
      earCount = m === earMidi ? earCount + 1 : 1;
      earMidi = m;
      if (earCount >= 2 && (f.now > earHold || e.classList.contains('on'))) earSet('on', name(m), 'słyszę', 500);
    }
    if (f.now > earHold) earSet('', '', 'czekam', 0);
  }

  // Ocenia klatki z mikrofonu: { ok } | { wrong: midi } | { chord: wynik } | null
  function makeJudge(inst) {
    const piano = inst === 'pianino';
    let onset = 0, used = 0, onsetAt = 0, judged = 0, same = 0, wrong = 0, wrongM = null, strong = 0, recent = [], prev = null, votes = [], tried = null, seen = [], seenAt = 0, before = [], doneAt = 0;
    const names = Object.keys(CHORDS[inst]), voicings = names.map(c => chordMidis(inst, c));
    const reset = () => { same = wrong = strong = 0; votes = []; tried = null; };
    return {
      reset,
      done(v) { recent = [v, ...recent].slice(0, 3); used = judged = onset; before = seen; doneAt = seenAt; reset(); },
      feed(f, s) {
        if (f.muted) { reset(); return null; }
        if (f.onset) { onset++; onsetAt = f.now; before = f.now - seenAt < 400 ? seen : []; reset(); }
        if (f.peaks) { seen = f.peaks; seenAt = f.now; }
        if (s !== prev) { prev = s; reset(); }
        if (!s) return null;
        const fresh = onset !== used;
        if (s.c) {
          // Inny akord niż poprzedni nie wymaga skoku głośności: szybka zmiana go nie daje.
          if (!(fresh || s.c !== recent[0])) return null;
          if (f.peaks && f.now - onsetAt >= 150) {
            const midis = chordMidis(inst, s.c), at = o => S.checkChord(f.peaks, midis.map(m => m + o), voicings.map(v => v.map(m => m + o)));
            let r = at(0);
            // Na pianinie ten sam akord oktawę niżej lub wyżej też jest dobry.
            if (!r.ok && piano) r = [-12, 12].map(at).find(x => x.ok) || r;
            votes = [r.ok, ...votes].slice(0, 4);
            if (!tried || r.fit > tried.fit) tried = r;
            // Dwa z czterech ostatnich pomiarów wystarczą: na żywo pojedynczy bywa zaszumiony.
            if (votes.filter(Boolean).length >= 2) return { ok: true };
          }
          if (fresh && tried && f.now - onsetAt > 900 && judged !== onset) { judged = onset; return { chord: tried, heard: names[tried.better] }; }
          return null;
        }
        // Szybkie szarpnięcie przy głośnych strunach może nie dać skoku głośności: wystarczy, że przybył nowy dźwięk.
        if (f.peaks && (fresh ? f.now - onsetAt > 120 : !recent.includes(s.n) && f.now - doneAt > 120)) {
          strong = S.noteStrength(S.risen(before, f.peaks), s.n) > 0 ? strong + 1 : 0;
          // Druga metoda: inne struny jeszcze brzmią i zagłuszają pomiar wysokości.
          if (strong >= 2) return { ok: true };
        }
        if (!f.pitch) return null;
        const m = Math.round(f.pitch.midi);
        if (Math.abs(f.pitch.midi - s.n) < 0.5) {
          wrong = 0;
          return (fresh || !recent.includes(s.n)) && ++same >= 3 ? { ok: true } : null;
        }
        same = 0;
        if (!fresh || judged === onset || strong) return null;
        wrong = m === wrongM ? wrong + 1 : 1;
        wrongM = m;
        if (wrong < 9) return null;
        judged = onset;
        return { wrong: m };
      }
    };
  }
  function wrongText(m, want) {
    if ((m - want) % 12 === 0) return `${name(m)}, ale ${m < want ? 'za nisko' : 'za wysoko'}. Zagraj w miejscu z rysunku`;
    return `Słyszę ${name(m)}. Potrzebny dźwięk jest ${m < want ? 'wyżej' : 'niżej'}`;
  }

  // Wspólne części ćwiczeń
  const exHead = (inst, title, back) => `<div class="top ex"><a class="round" href="#/${inst}/${back}" aria-label="Wróć">${I.back}</a><h1>${title}</h1><span id="count" class="muted"></span></div>`;
  function noteHow(inst, s) {
    if (inst === 'pianino') return s.f ? `Palec ${s.f} (${FINGERS[s.f]})` : 'Naciśnij podświetlony klawisz';
    const p = position(inst, s.n, s.s);
    return `Struna ${name(INSTRUMENTS[inst].strings[p.s])}${inst === 'gitara' && p.s === 0 ? ' (najgrubsza)' : inst === 'gitara' && p.s === 5 ? ' (najcieńsza)' : ''}, ${p.f ? `${p.f}. próg` : 'bez dociskania'}`;
  }
  function noteBoard(inst, s, steps, c) {
    const only = steps.filter(x => x.n != null);
    if (inst === 'pianino') return keyboard({ on: [{ m: s.n, t: s.f || name(s.n), c }], ...keyRange(steps.flatMap(x => (x.c ? chordMidis(inst, x.c) : [x.n]))) });
    return fretboard(inst, { dots: [{ ...position(inst, s.n, s.s), t: name(s.n), c }], frets: Math.max(5, ...only.map(x => position(inst, x.n, x.s).f)) });
  }
  function centerBoard() {
    const dot = $('#board .dot'), sc = $('#board .scroll');
    if (dot && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = dot.getBoundingClientRect().left - $('svg', sc).getBoundingClientRect().left - sc.clientWidth / 2;
  }
  function finishCard(inst, o) {
    const q = o.mistakes / o.total, got = q <= 0.08 ? 3 : q <= 0.3 ? 2 : 1, k = `${inst}/${o.key}`;
    state.stars[k] = Math.max(state.stars[k] || 0, got);
    save();
    $('.stage').className = 'stage';
    $('.stage').innerHTML = `<div class="done">${stars(got)}<h2>${got === 3 ? 'Pięknie zagrane' : got === 2 ? 'Dobra robota' : 'Udało się dojść do końca'}</h2>
      <p>${o.mistakes ? `Pomyłki i pominięcia: ${o.mistakes}.` : 'Ani jednej pomyłki.'}</p>
      <div class="tools"><button type="button" class="btn ${o.next ? 'ghost' : ''}" data-act="restart">Jeszcze raz</button>
      ${o.next ? `<a class="btn" href="#/${inst}/${o.next}">${o.nextLabel}</a>` : `<a class="btn ghost" href="#/${inst}/${o.back}">Wróć do listy</a>`}</div></div>`;
    $('#count').textContent = '';
    if (got === 3) for (let j = 0; j < 3; j++) setTimeout(() => ripple($('.done .stars'), 'good big'), j * 220);
  }

  /* ---------- widoki ---------- */
  let view = { listenTo: '' };
  const SECTIONS = [['lekcje', 'Lekcje'], ['akordy', 'Akordy'], ['piosenki', 'Piosenki'], ['swobodnie', 'Gram swobodnie']];
  const starsOf = (inst, id) => state.stars[`${inst}/${id}`] || 0;

  const stagesOf = s => [
    { key: `${s.id}-rytm`, path: `rytm/${s.id}`, title: 'Rytm', text: 'Słuchasz fragmentu i powtarzasz go. Uczysz się, jak długo trzymać każdą nutę.' },
    { key: s.id, path: `cwicz/${s.id}`, title: 'Melodia', text: 'Grasz dźwięk po dźwięku. Strona pokazuje, gdzie nacisnąć, i czeka, aż trafisz.' },
    { key: `${s.id}-nuty`, path: `nuty/${s.id}`, title: 'Lecące nuty', text: 'Kolorowe nuty lecą po pięciolinii do linii. Każdy dźwięk ma swój kolor.' }
  ];

  function head(inst, sec) {
    return `<div class="top"><h1>${INSTRUMENTS[inst].name}</h1><nav class="sub" aria-label="Działy">${SECTIONS.map(([id, t]) =>
      `<a href="#/${inst}/${id}" ${id === sec ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav></div>`;
  }

  const PAGES = {
    lekcje(inst) {
      const list = LESSONS[inst], next = list.find(l => !starsOf(inst, l.id)) || list[0];
      main.innerHTML = `${head(inst, 'lekcje')}
        ${micAsk(`Strona słucha ${INSTRUMENTS[inst].of} przez mikrofon i sprawdza każdy dźwięk. Przeglądarka zapyta cię o zgodę.`)}
        <ol class="list">${list.map((l, i) => `<li class="${l === next ? 'next' : ''}"><a href="#/${inst}/cwicz/${l.id}">
          <b class="num">${i + 1}</b><span><strong>${l.title}</strong><small>${l.text}</small></span>
          ${l === next ? '<em class="btn">Zacznij</em>' : stars(starsOf(inst, l.id))}</a></li>`).join('')}</ol>`;
    },
    akordy(inst) {
      main.innerHTML = `${head(inst, 'akordy')}
        <p class="lead">${inst === 'pianino' ? 'Liczby to palce prawej ręki: 1 to kciuk, 5 to mały palec.' : 'Liczby to palce lewej ręki: 1 to wskazujący, 4 to mały. Krzyżyk oznacza strunę, której nie grasz.'}</p>
        <div class="chords">${Object.keys(CHORDS[inst]).map(c => `<article><header><h2>${chordName(c)}</h2>
          <button type="button" class="round" data-act="hear" data-c="${c}" aria-label="Posłuchaj akordu ${chordName(c)}">${I.play}</button>
          <a class="btn small" href="#/${inst}/cwicz/akord-${c}">Ćwicz</a></header>${drawChord(inst, c)}</article>`).join('')}</div>`;
      view.act = { hear: b => L.play(inst, chordMidis(inst, b.dataset.c), 1.8, inst === 'pianino' ? 0 : 0.03) };
      view.press = m => L.play(inst, [m]);
    },
    piosenki(inst) {
      const lv = ['', 'Łatwa', 'Średnia', 'Trudna'];
      const row = (s, info) => `<li><a href="#/${inst}/piosenka/${s.id}"><span><strong>${s.title}</strong><small>${info}</small></span>${stars(stagesOf(s).filter(x => starsOf(inst, x.key)).length)}</a></li>`;
      main.innerHTML = `${head(inst, 'piosenki')}
        <p class="lead">Każda piosenka ma trzy etapy: rytm, melodię i nuty lecące po pięciolinii. Za każdy etap dostajesz gwiazdkę.</p>
        <h2 class="sec">Moje piosenki</h2>
        <ol class="list">${ownSongs(inst).map(s => row(s, `${s.notes.length} dźwięków`)).join('')}
          <li><a class="add" href="#/${inst}/edytor">${I.plus}<span><strong>Dodaj piosenkę</strong><small>${inst === 'pianino' ? 'Klikaj klawisze i ułóż melodię.' : 'Klikaj w gryf albo wklej tabulaturę.'}</small></span></a></li></ol>
        <h2 class="sec">Gotowe piosenki</h2>
        <ol class="list">${SONGS.filter(s => !s.inst || s.inst === inst).map(s => row(s, `${lv[s.level]}, ${s.notes.length} dźwięków${s.about ? `, ${s.about}` : ''}`)).join('')}</ol>`;
    },
    piosenka(inst, id) {
      const s = findSong(id, inst);
      if (!s) { location.hash = `#/${inst}/piosenki`; return; }
      const list = stagesOf(s), next = list.find(x => !starsOf(inst, x.key)) || list[0];
      main.innerHTML = `${exHead(inst, s.title, 'piosenki')}
        <ol class="list">${list.map((x, i) => `<li class="${x === next ? 'next' : ''}"><a href="#/${inst}/${x.path}"><b class="num">${i + 1}</b>
          <span><strong>${x.title}</strong><small>${x.text}</small></span>${x === next ? '<em class="btn">Zacznij</em>' : stars(starsOf(inst, x.key))}</a></li>`).join('')}</ol>
        ${s.own ? `<p class="after"><a class="btn ghost" href="#/${inst}/edytor/${s.id}">Edytuj piosenkę</a></p>` : ''}`;
    },
    swobodnie(inst) {
      main.innerHTML = `${head(inst, 'swobodnie')}
        ${micAsk('Włącz mikrofon i graj, co chcesz. Strona pokaże, jaki to dźwięk albo akord.')}
        <section class="stage free"><div class="bigline"><output class="big" id="fnote">–</output><div><p id="fchord" class="say">Zagraj coś</p><p id="fcents" class="muted"></p></div>${ear()}</div>
        <div id="fboard"></div><p class="hist" id="fhist" aria-label="Ostatnio zagrane"></p></section>`;
      let cur = null, cand = null, count = 0, hist = [], chordAt = 0;
      const show = m => {
        const spots = [];
        if (inst === 'pianino') { $('#fboard').innerHTML = keyboard({ on: m == null ? [] : [{ m, t: name(m) }], from: 48, to: 83 }); return; }
        if (m != null) INSTRUMENTS[inst].strings.forEach((o, s) => { const f = m - o; if (f >= 0 && f <= 7) spots.push({ s, f, t: name(m) }); });
        $('#fboard').innerHTML = fretboard(inst, { dots: spots, frets: 7 });
      };
      const note = m => {
        cur = m;
        $('#fnote').textContent = name(m);
        show(m);
        hist = [...hist, name(m)].slice(-16);
        $('#fhist').innerHTML = hist.map(h => `<span>${h}</span>`).join('');
      };
      show(null);
      view.redraw = () => show(cur);
      view.press = m => { L.play(inst, [m]); note(m); $('#fchord').textContent = 'Pojedynczy dźwięk'; $('#fcents').textContent = ''; };
      view.frame = f => {
        if (f.muted) return;
        if (f.peaks) {
          let best = null;
          const all = Object.keys(CHORDS[inst]).map(c => chordMidis(inst, c));
          for (const c in CHORDS[inst]) {
            const r = S.checkChord(f.peaks, chordMidis(inst, c), all);
            if (r.ok && (!best || r.fit > best.fit)) best = { c, fit: r.fit };
          }
          if (best) { $('#fchord').textContent = `Akord ${chordName(best.c)}`; $('#fcents').textContent = ''; chordAt = f.now; $('#fnote').textContent = chordName(best.c); cur = null; }
        }
        if (!f.pitch || f.now - chordAt < 700) return;
        const m = Math.round(f.pitch.midi);
        count = m === cand ? count + 1 : 1;
        cand = m;
        if (count < 4) return;
        if (m !== cur || f.onset) { note(m); $('#fchord').textContent = 'Pojedynczy dźwięk'; }
        const c = Math.round((f.pitch.midi - m) * 100);
        $('#fcents').textContent = Math.abs(c) <= 8 ? 'Stroi idealnie' : c < 0 ? `Za nisko o ${-c} centów` : `Za wysoko o ${c} centów`;
      };
      autoMic();
    }
  };

  /* ---------- ćwiczenie ---------- */
  function findExercise(inst, id) {
    const list = LESSONS[inst], i = list.findIndex(l => l.id === id);
    if (i >= 0) return { ...list[i], back: 'lekcje', next: list[i + 1] && `cwicz/${list[i + 1].id}`, nextLabel: list[i + 1] && `Dalej: ${list[i + 1].title}` };
    const s = findSong(id, inst);
    if (s) return { id, title: s.title, bpm: s.bpm, song: true, steps: songSteps(s, inst), text: '', back: `piosenka/${id}`, next: `nuty/${id}`, nextLabel: 'Dalej: lecące nuty' };
    const c = id.replace('akord-', '');
    if (id.startsWith('akord-') && Object.hasOwn(CHORDS[inst], c)) return { id, title: `Akord ${chordName(c)}`, text: 'Zagraj ten akord cztery razy, za każdym razem czysto.', steps: Array(4).fill({ c }), back: 'akordy' };
    return null;
  }

  function practice(inst, id) {
    const ex = findExercise(inst, id);
    if (!ex) { location.hash = `#/${inst}`; return; }
    const steps = ex.steps, piano = inst === 'pianino';
    const all = piano ? steps.flatMap(s => (s.c ? chordMidis(inst, s.c) : [s.n])) : [];
    let range = piano ? keyRange(all) : null;
    const judge = makeJudge(inst);
    let i = 0, mistakes = 0, missedAt = -1, demo = 0, done = false;

    main.innerHTML = `${exHead(inst, ex.title, ex.back)}
      ${ex.text ? `<p class="lead">${ex.text}</p>` : ''}
      ${micAsk('Włącz mikrofon, żeby strona słyszała, co grasz. Bez niego możesz klikać dźwięki na rysunku.')}
      <section class="stage"><div class="strip" id="strip"><div>${steps.map((s, k) =>
        `<span class="tok" data-k="${k}" style="--d:${s.d || 1}"><b>${s.c ? chordName(s.c) : name(s.n)}</b>${s.w ? `<small>${s.w}</small>` : ''}</span>`).join('')}</div></div>
        <div class="bigline"><output class="big" id="target"></output><div><p id="how" class="say"></p><p id="heard" class="heard" aria-live="polite"></p></div>${ear()}</div>
        <div id="board"></div>
        <div class="tools"><button type="button" class="btn ghost" data-act="one">${I.play}Posłuchaj</button>
        <button type="button" class="btn ghost" data-act="demo" id="demo"></button>
        <button type="button" class="btn ghost" data-act="skip">${I.skip}Pomiń</button></div></section>`;

    const say = (t, cls = '') => { const h = $('#heard'); if (!h) return; if (h.textContent !== t) h.textContent = t; h.className = 'heard ' + cls; };
    const demoBtn = () => { $('#demo').innerHTML = demo ? `${I.stop}Zatrzymaj` : `${I.play}Zagraj całość`; };

    function draw(k = i) {
      const s = steps[k];
      $('#count').textContent = `${Math.min(k + 1, steps.length)} z ${steps.length}`;
      $('#target').textContent = s.c ? chordName(s.c) : name(s.n);
      let how;
      if (s.c) {
        how = piano ? `Naraz: ${chordMidis(inst, s.c).map(name).join(', ')}` : 'Ułóż palce jak na rysunku i uderz struny';
        $('#board').innerHTML = piano ? keyboard({ on: chordDots(inst, s.c), ...range }) : fretboard(inst, { dots: chordDots(inst, s.c), mute: chordMute(inst, s.c) });
      } else {
        how = noteHow(inst, s);
        $('#board').innerHTML = noteBoard(inst, s, steps);
      }
      view.noName = !!s.c;
      $('#how').textContent = how;
      const strip = $('#strip');
      strip.querySelectorAll('.tok').forEach((t, j) => { t.classList.toggle('now', j === k); t.classList.toggle('past', j < k); });
      const t = strip.querySelector('.now');
      strip.scrollTo({ left: t.offsetLeft - strip.clientWidth / 2 + t.offsetWidth / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      centerBoard();
    }
    function miss() { if (missedAt !== i) { mistakes++; missedAt = i; } }
    function accept(skipped) {
      const s = steps[i];
      if (!skipped) good(s.c ? chordName(s.c) : name(s.n));
      if (!skipped) say(s.c ? `Dobrze, ${chordName(s.c)}!` : `Dobrze, ${name(s.n)}!`, 'good');
      judge.done(s.c || s.n);
      if (++i >= steps.length) finish(); else { draw(); const t = $(`.tok[data-k="${i - 1}"]`); if (t && !skipped) t.classList.add('pop'); }
    }
    function finish() {
      done = true;
      finishCard(inst, { key: ex.id, mistakes, total: steps.length, next: ex.next, nextLabel: ex.nextLabel, back: ex.back });
    }
    const sound = (s, dur) => (s.c ? L.play(inst, chordMidis(inst, s.c), dur, piano ? 0 : 0.03) : L.play(inst, [s.n], dur));
    function stopDemo() { if (!demo) return; clearTimeout(demo); demo = 0; L.silence(); if (!done && $('#demo')) { demoBtn(); draw(); } }
    function runDemo() {
      let k = 0;
      const tick = () => {
        if (k >= steps.length) { stopDemo(); return; }
        const sec = (steps[k].d || (steps[k].c ? 2 : 1)) * 60 / (ex.bpm || 90);
        draw(k);
        sound(steps[k], Math.min(1.9, sec * 1.15));
        k++;
        demo = setTimeout(tick, sec * 1000);
      };
      say('');
      tick();
      demoBtn();
    }

    demoBtn();
    draw();
    say(L.on ? 'Słucham. Graj, gdy chcesz' : '');
    view.redraw = () => { if (done) return; if (piano) range = keyRange(all); draw(); };
    view.leave = () => { clearTimeout(demo); if (demo) L.silence(); };
    view.act = {
      one: () => { stopDemo(); sound(steps[i], 1.6); },
      demo: () => (demo ? stopDemo() : runDemo()),
      skip: () => { stopDemo(); miss(); say('Pominięte'); accept(true); },
      restart: () => route()
    };
    view.press = m => {
      if (done) return;
      stopDemo();
      L.play(inst, [m]);
      const s = steps[i];
      if (s.c) return;
      if (m === s.n) accept(); else { miss(); bad(name(m)); say(`To jest ${name(m)}`, 'bad'); }
    };
    view.frame = f => {
      if (done || demo) { judge.reset(); return; }
      const s = steps[i], r = judge.feed(f, s);
      if (!r) return;
      if (r.ok) { accept(); return; }
      miss();
      if (r.wrong != null) { bad(name(r.wrong)); say(wrongText(r.wrong, s.n), 'bad'); return; }
      bad('');
      if (r.chord.ok) { bad(''); say('Prawie. Uderz jeszcze raz, trochę mocniej', 'bad'); return; }
      if (r.heard) { bad(chordName(r.heard)); say(`Brzmi bardziej jak ${chordName(r.heard)}. Sprawdź palce`, 'bad'); return; }
      if (r.chord.foreign >= 0.6 || !r.chord.missing.length) { say('Słychać obcy dźwięk. Sprawdź, czy palce są na właściwych miejscach', 'bad'); return; }
      const played = chordDots(inst, s.c);
      say(`Nie słychać: ${r.chord.missing.map(k => (piano ? name(played[k].m) : `struna ${name(INSTRUMENTS[inst].strings[played[k].s])}`)).join(', ') || 'całego akordu'}`, 'bad');
    };
    autoMic();
  }

  /* ---------- stroik ---------- */
  function tuner() {
    const inst = state.tuner, list = TUNINGS[inst];
    const tuning = list.find(t => t.id === state.tuning[inst]) || list[0];
    let lock = null, last = null, okSince = 0, buf = [], seen = 0;
    const tuned = new Set();
    main.innerHTML = `<div class="top"><h1>Stroik</h1><nav class="sub" aria-label="Co stroisz">${Object.keys(TUNINGS).map(k =>
      `<button type="button" data-act="inst" data-i="${k}" ${k === inst ? 'aria-current="true"' : ''}>${INSTRUMENTS[k].name}</button>`).join('')}</nav></div>
      ${micAsk(`Włącz mikrofon i szarpnij jedną strunę. Stroik sam rozpozna, którą.`)}
      <section class="stage tuner" id="tuner">
        <div class="bigline"><output class="big" id="tnote">–</output><div><p class="say" id="tsay">Szarpnij strunę</p><p class="muted" id="tinfo"></p></div></div>
        <svg class="scale" viewBox="0 0 800 130" aria-hidden="true"><rect class="zone" x="365" y="8" width="70" height="74" rx="8"/>
          ${Array.from({ length: 21 }, (_, k) => `<path d="M${50 + k * 35} ${k % 5 ? 34 : 18}V72" class="${k % 5 ? '' : 'major'}"/>`).join('')}
          <text x="4" y="112" style="text-anchor:start">za nisko</text><text x="400" y="112">w punkt</text><text x="796" y="112" style="text-anchor:end">za wysoko</text>
          <g id="needle" class="idle"><path d="M0 4V84"/><circle cy="45" r="13"/></g></svg>
        <div class="pegs">${tuning.strings.map((m, k) => `<button type="button" data-act="lock" data-k="${k}"><b>${name(m)}</b><small>${S.midiToFreq(m, state.a4).toFixed(1)} Hz</small><i>${I.check}</i></button>`).join('')}</div>
        <div class="tools"><button type="button" class="btn ghost" data-act="auto" id="auto"></button>
        <label class="pick">Strój <select id="tuning">${list.map(t => `<option value="${t.id}" ${t === tuning ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label></div>
        <p class="muted">Kliknij strunę, żeby usłyszeć wzór i stroić tylko ją. Struny są ułożone od tej najbliżej brody.</p>
      </section>`;
    const needle = c => $('#needle').setAttribute('transform', `translate(${400 + Math.max(-50, Math.min(50, c)) * 7} 0)`);
    const mark = k => {
      document.querySelectorAll('.pegs button').forEach((b, j) => {
        b.classList.toggle('now', j === k);
        b.classList.toggle('tuned', tuned.has(j));
        b.setAttribute('aria-pressed', lock === j);
      });
      $('#auto').textContent = lock == null ? 'Sam rozpoznaję strunę' : 'Wróć do rozpoznawania strun';
      $('#auto').disabled = lock == null;
    };
    needle(0);
    mark(null);
    $('#tuning').addEventListener('change', e => { state.tuning[inst] = e.target.value; save(); route(); });
    view.act = {
      inst: b => { state.tuner = b.dataset.i; save(); route(); },
      auto: () => { lock = null; buf = []; mark(last); },
      lock: b => {
        lock = +b.dataset.k;
        last = lock; buf = []; okSince = 0;
        L.play(inst, [tuning.strings[lock]], 1.6);
        $('#tnote').textContent = name(tuning.strings[lock]);
        $('#tsay').textContent = 'Posłuchaj wzoru, potem szarpnij strunę';
        $('#tinfo').textContent = '';
        $('#tuner').dataset.s = '';
        mark(lock);
      }
    };
    view.frame = f => {
      if (f.muted) return;
      if (f.onset) buf = [];
      if (!f.pitch) { if (f.now - seen > 1500) $('#needle').classList.add('idle'); okSince = 0; return; }
      buf = [...buf, f.pitch.midi].slice(-7);
      if (buf.length < 4) return;
      seen = f.now;
      const m = [...buf].sort((a, b) => a - b)[buf.length >> 1];
      let k = lock;
      if (k == null) k = tuning.strings.reduce((b, s, j) => (Math.abs(s - m) < Math.abs(tuning.strings[b] - m) ? j : b), 0);
      if (k !== last) { last = k; okSince = 0; }
      const cents = (m - tuning.strings[k]) * 100, a = Math.abs(cents);
      const ok = a <= 5;
      if (ok) { okSince = okSince || f.now; if (f.now - okSince > 500) tuned.add(k); } else { okSince = 0; if (a > 12) tuned.delete(k); }
      $('#needle').classList.remove('idle');
      needle(cents);
      $('#tnote').textContent = name(tuning.strings[k]);
      $('#tuner').dataset.s = ok ? 'ok' : 'off';
      $('#tsay').textContent = ok ? 'Nastrojona' : cents < 0
        ? (a > 300 ? 'Dużo za nisko. Sprawdź, czy to ta struna' : 'Za nisko, naciągnij strunę')
        : (a > 200 ? 'Dużo za wysoko. Nie naciągaj dalej, struna może pęknąć' : 'Za wysoko, poluzuj strunę');
      $('#tinfo').textContent = `${S.midiToFreq(m, state.a4).toFixed(1)} Hz, ${cents > 0 ? '+' : ''}${Math.round(cents)} centów`;
      mark(k);
      if (tuned.size === tuning.strings.length && ok) $('#tsay').textContent = 'Wszystkie struny nastrojone';
    };
    autoMic();
  }

  function freeBoard(inst, note) {
    if (inst === 'pianino') return keyboard({ on: note ? [{ m: note[0], t: name(note[0]) }] : [], from: 48, to: 83 });
    return fretboard(inst, { dots: note ? [{ ...position(inst, note[0], note[2]), t: name(note[0]) }] : [], frets: 12 });
  }

  /* ---------- konto ---------- */
  function drawUser(active) {
    const u = $('#user');
    u.innerHTML = `${I.user}<span>${A.user ? 'Konto' : 'Zaloguj się'}</span>`;
    u.setAttribute('aria-label', A.user ? 'Konto' : 'Zaloguj się');
    u.classList.toggle('on', !!A.user);
    if (active) u.setAttribute('aria-current', 'page'); else if (active === false) u.removeAttribute('aria-current');
  }
  let accountError = '', busy = false;
  function konto() {
    const u = A.user, songs = state.songs.filter(s => !s.del).length, got = Object.values(state.stars).reduce((a, b) => a + b, 0);
    main.innerHTML = `<div class="top"><h1>Konto</h1></div><section class="stage account">${u ? `
      <h2 id="who"></h2>
      <p>${A.status === 'error' ? 'Nie udało się połączyć z kontem. Postęp jest zapisany na tym urządzeniu i wyśle się później.' : A.status === 'ok' ? `Zapisane na koncie: gwiazdki ${got}, własne piosenki ${songs}.` : 'Wczytuję postęp z konta…'}</p>
      <div class="tools"><button type="button" class="btn" data-act="out" ${busy ? 'disabled' : ''}>Wyloguj się</button><button type="button" class="btn ghost danger" data-act="erase">Usuń moje dane z konta</button></div>
      <p class="muted">Po wylogowaniu gwiazdki i piosenki znikną z tego urządzenia, ale zostaną na koncie.</p>` : `
      <h2>Zapisz swój postęp</h2>
      <p>Po zalogowaniu gwiazdki i własne piosenki zapisują się na koncie. Zobaczysz je na telefonie i na komputerze. Bez konta strona działa tak samo, tylko postęp zostaje na tym urządzeniu.</p>
      <div class="tools"><button type="button" class="btn google" data-act="google" ${A.ready && !busy ? '' : 'disabled'}>${I.google}Zaloguj się przez Google</button></div>`}
      <p class="heard bad" role="alert">${accountError || (A.configured ? '' : 'Logowanie nie jest jeszcze ustawione na tej stronie.')}</p></section>`;
    if (u) $('#who').textContent = u.displayName ? `Cześć, ${u.displayName}` : 'Jesteś na koncie';
    const run = async fn => {
      accountError = ''; busy = true; konto();
      try { await fn(); } catch (e) { accountError = e.message; }
      busy = false;
      if (location.hash === '#/konto') konto();
    };
    view.act = {
      google: () => run(A.signIn),
      out: () => run(A.signOut),
      erase: b => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Na pewno usunąć wszystko?'; return; } run(A.erase); }
    };
    if (A.configured && !A.ready) A.load().catch(() => { accountError = 'Nie udało się połączyć. Sprawdź internet i otwórz tę stronę ponownie.'; if (location.hash === '#/konto') konto(); });
  }
  A.io = {
    get: () => ({ stars: state.stars, songs: state.songs, owner: state.owner }),
    set: (d, owner) => { state.stars = d.stars; state.songs = d.songs; state.owner = owner; state.account = true; setOwn(state.songs); store(); },
    clear: () => { state.stars = {}; state.songs = []; state.owner = ''; state.account = false; setOwn([]); store(); }
  };
  let listSig = '';
  A.onchange = () => {
    drawUser();
    const h = location.hash.split('/');
    if (h[1] === 'konto') { konto(); return; }
    // Listy odświeżamy po wczytaniu konta, ale nigdy w trakcie ćwiczenia.
    const sig = JSON.stringify([state.stars, state.songs]);
    if (sig !== listSig && (!h[2] || ['lekcje', 'piosenki'].includes(h[2])) && h[1] !== 'stroik') route();
    listSig = sig;
  };

  /* ---------- nawigacja ---------- */
  function route() {
    if (view.leave) view.leave();
    const [a, b, c] = location.hash.replace(/^#\/?/, '').split('/');
    view = { listenTo: '' };
    drawUser(a === 'konto');
    if (a === 'konto') {
      drawTabs('');
      document.title = 'Konto – Muzykownia';
      view.listenTo = INSTRUMENTS[state.inst].of;
      konto();
    } else if (a === 'stroik') {
      document.body.dataset.inst = 'stroik';
      drawTabs('stroik');
      view.listenTo = INSTRUMENTS[state.tuner].of;
      L.range = state.tuner === 'gitara' ? { min: 60, max: 500 } : { min: 120, max: 650 };
      tuner();
      document.title = 'Stroik – Muzykownia';
    } else {
      const inst = Object.hasOwn(INSTRUMENTS, a) ? a : state.inst;
      if (state.inst !== inst) { state.inst = inst; save(); }
      if (Object.hasOwn(TUNINGS, inst)) state.tuner = inst;
      document.body.dataset.inst = inst;
      drawTabs(inst);
      view.listenTo = INSTRUMENTS[inst].of;
      L.range = S.RANGES[inst];
      const ui = { songsChanged, freeBoard, main, I, state, save, name, phone, ear, micAsk, hear, good, bad, route, wrongText, judge: makeJudge, how: noteHow, board: noteBoard, center: centerBoard, head: (t, back) => exHead(inst, t, back), finish: o => finishCard(inst, o) };
      const stage = { rytm: 'rhythm', nuty: 'staff' }[b];
      if (stage && findSong(c, inst)) { Object.assign(view, window.SongStages[stage](inst, c, ui)); autoMic(); }
      else if (b === 'edytor') Object.assign(view, window.MySongs.editor(inst, c, ui));
      else if (b === 'cwicz') practice(inst, c || ''); else (Object.hasOwn(PAGES, b) ? PAGES[b] : PAGES.lekcje)(inst, c);
      document.title = `${INSTRUMENTS[inst].name} – Muzykownia`;
    }
    drawMic();
  }
  main.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'mic') startMic(); else if (view.act) view.act[b.dataset.act](b);
  });
  L.onframe = f => {
    const m = $('.meter i', micBtn);
    if (m) m.style.transform = `scaleX(${f.muted ? 0 : Math.max(0, Math.min(1, (20 * Math.log10(f.level + 1e-7) + 72) / 60))})`;
    earFrame(f);
    if (view.frame) view.frame(f);
  };
  addEventListener('hashchange', () => { route(); scrollTo(0, 0); });

  /* ---------- ustawienia ---------- */
  const applySet = () => { L.threshold = 0.0008 * Math.pow(0.62, state.sens - 6); L.a4 = state.a4; L.device = state.mic; };
  $('#set-names').value = state.names;
  $('#set-sens').value = state.sens;
  $('#set-a4').value = state.a4;
  $('#set-names').addEventListener('change', e => { state.names = e.target.value; save(); route(); });
  $('#set-sens').addEventListener('input', e => { state.sens = +e.target.value; save(); applySet(); });
  $('#set-mic').addEventListener('change', async e => {
    state.mic = e.target.value; save(); applySet();
    if (L.on) { L.stop(); await startMic(); }
  });
  $('#set-a4').addEventListener('change', e => {
    state.a4 = Math.min(450, Math.max(430, Math.round(+e.target.value) || 440));
    e.target.value = state.a4;
    save(); applySet(); route();
  });
  applySet();
  route();
  if (state.account && A.configured) A.load().catch(() => {});

  /* ---------- instalacja na telefonie ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  const inst = $('#install'), installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (ios && !installed) { inst.hidden = false; inst.textContent = 'Żeby mieć ikonę jak w aplikacji, dotknij Udostępnij, a potem „Do ekranu początkowego”.'; }
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    inst.hidden = false;
    inst.innerHTML = '<button type="button" class="btn">Dodaj do ekranu głównego</button>';
    $('button', inst).onclick = async () => { e.prompt(); await e.userChoice; inst.hidden = true; };
  });
})();
