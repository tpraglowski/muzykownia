// Etapy piosenki: rytm (powtórz po stronie) i kolorowe nuty lecące po pięciolinii.
(function () {
  'use strict';
  const { findSong, songSteps, phrases, position, INSTRUMENTS } = window.Data;
  const S = window.Sound, L = window.Listener, $ = (q, el = document) => el.querySelector(q);

  /* ---------- nuty ---------- */
  // litera (0 = C) i znak dla każdego z 12 dźwięków
  const SPELL = [[0], [0, '♯'], [1], [2, '♭'], [2], [3], [3, '♯'], [4], [4, '♯'], [5], [6, '♭'], [6]];
  const COLORS = ['#ff6b5e', '#ff9f45', '#f7d038', '#7ac74f', '#2ec4b6', '#7c9bff', '#d08bff'];
  const color = m => COLORS[SPELL[m % 12][0]];
  const LEN = {
    0.25: ['szesnastka', '¼ uderzenia'], 0.5: ['ósemka', '½ uderzenia'], 0.75: ['ósemka z kropką', '¾ uderzenia'],
    1: ['ćwierćnuta', '1 uderzenie'], 1.5: ['ćwierćnuta z kropką', '1½ uderzenia'], 2: ['półnuta', '2 uderzenia'],
    3: ['półnuta z kropką', '3 uderzenia'], 4: ['cała nuta', '4 uderzenia']
  };
  // Nuta o długości d ze środkiem główki w (0, 0); odstęp linii = 20.
  function glyph(d, fill = 'currentColor', down = false) {
    const open = d >= 2, dot = [0.75, 1.5, 3].includes(d), flags = d >= 1 ? 0 : d === 0.25 ? 2 : 1, k = down ? -1 : 1;
    let o = `<ellipse rx="13" ry="9" transform="rotate(-20)" fill="${fill}" stroke="#1b1730" stroke-width="2.500"/>`;
    if (open) o += '<ellipse rx="8" ry="3.600" transform="rotate(-32)" fill="#fffdfa" stroke="#1b1730" stroke-width="1.500"/>';
    if (d < 4) o += `<path d="M${11.5 * k} ${-4 * k}V${-58 * k}" stroke="#1b1730" stroke-width="3" fill="none"/>`;
    for (let i = 0; i < flags; i++) {
      const y = (-58 + i * 15) * k;
      o += `<path d="M${11.5 * k} ${y}c2 ${12 * k} 17 ${14 * k} 13 ${32 * k}" stroke="#1b1730" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
    if (dot) o += '<circle cx="21" cy="-5" r="3.500" fill="#1b1730"/>';
    return o;
  }
  const small = d => `<svg class="glyph" viewBox="-18 -64 48 78" aria-hidden="true">${glyph(d, '#1b1730')}</svg>`;

  /* ---------- etap 1: rytm ---------- */
  function rhythm(inst, id, ui) {
    const song = findSong(id, inst), steps = songSteps(song, inst), parts = phrases(song);
    const beat = 60 / Math.min(100, song.bpm * 0.85);
    let p = 0, phase = 'demo', times = [], timer = 0, mistakes = 0, blockedTo = 0;
    const notes = () => steps.slice(parts[p][0], parts[p][1]);
    const lens = [...new Set(steps.map(s => s.d))].sort((a, b) => a - b);

    ui.main.innerHTML = `${ui.head(`${song.title}: rytm`, `piosenka/${id}`)}
      <p class="lead">Posłuchaj fragmentu i powtórz go. Możesz grać dowolny dźwięk na instrumencie albo stukać w przycisk. Liczy się to, jak długo trwa każda nuta.</p>
      ${ui.micAsk('Włącz mikrofon, żeby grać rytm na instrumencie. Bez niego stukaj w przycisk albo spację.')}
      <section class="stage"><ul class="lens">${lens.map(d => `<li>${small(d)}<span><b>${LEN[d][1]}</b><small>${LEN[d][0]}</small></span></li>`).join('')}</ul>
      <div class="bars" id="bars"></div>
      <div class="bigline rhy"><div><p class="say" id="how"></p><p class="heard" id="heard" aria-live="polite"></p></div>${ui.ear()}</div>
      <button type="button" class="pad" id="pad">Stukaj tutaj</button>
      <div class="tools"><button type="button" class="btn ghost" data-act="again">${ui.I.play}Posłuchaj</button><button type="button" class="btn ghost" data-act="skip">${ui.I.skip}Pomiń</button></div></section>`;

    const say = (t, c = '') => { $('#heard').textContent = t; $('#heard').className = 'heard ' + c; };
    function draw() {
      $('#count').textContent = `${p + 1} z ${parts.length}`;
      $('#bars').innerHTML = notes().map(s => `<div class="bar" style="flex-grow:${s.d}">${small(s.d)}<b>${s.w || LEN[s.d][1].split(' ')[0]}</b><i></i><em></em></div>`).join('');
    }
    const bars = () => [...document.querySelectorAll('.bar')];
    function light(k) {
      bars().forEach((b, j) => {
        b.classList.toggle('past', j < k);
        b.classList.toggle('now', j === k);
        if (j === k) $('i', b).style.animationDuration = `${notes()[k].d * beat}s`;
      });
    }
    function demo() {
      clearTimeout(timer);
      phase = 'demo'; times = [];
      draw();
      $('#how').textContent = 'Posłuchaj';
      let k = 0;
      const list = notes();
      const tick = () => {
        if (k === list.length) { light(-1); wait(); return; }
        light(k);
        L.play(inst, [list[k].n], Math.min(1.9, list[k].d * beat * 0.95));
        timer = setTimeout(tick, list[k++].d * beat * 1000);
      };
      tick();
    }
    function wait() {
      phase = 'wait'; times = [];
      $('#how').textContent = 'Teraz ty. Zacznij, kiedy chcesz';
    }
    function hit(t) {
      if (t < blockedTo || phase === 'demo' || phase === 'next') return;
      if (phase === 'wait') { phase = 'rec'; times = []; draw(); say(''); $('#how').textContent = 'Grasz'; }
      if (times.length && t - times[times.length - 1] < 110) return;
      times.push(t);
      light(times.length - 1);
      clearTimeout(timer);
      const list = notes();
      if (times.length === list.length) { rate(); return; }
      timer = setTimeout(rate, (list[times.length - 1].d * beat * 2.2 + 0.8) * 1000);
    }
    function rate() {
      clearTimeout(timer);
      const list = notes(), r = S.rateRhythm(times.map(t => t / 1000), list.map(s => s.d), beat);
      bars().forEach((b, k) => {
        b.classList.remove('now', 'past');
        const m = r.marks[k];
        b.classList.add(m === 'ok' ? 'ok' : 'bad');
        $('em', b).textContent = { short: 'za krótko', long: 'za długo', none: 'brak' }[m] || '';
      });
      blockedTo = performance.now() + 500;
      if (r.ok) {
        phase = 'next';
        ui.good('');
        $('#how').textContent = 'Świetny rytm';
        say('');
        timer = setTimeout(next, 1300);
        return;
      }
      mistakes++;
      ui.bad('');
      phase = 'wait';
      $('#how').textContent = 'Spróbuj jeszcze raz';
      const missing = r.marks.filter(m => m === 'none').length;
      say(missing ? `Słychać było ${times.length} z ${list.length} dźwięków` : 'Popatrz, które nuty były za krótkie albo za długie', 'bad');
    }
    function next() {
      if (++p < parts.length) { demo(); return; }
      phase = 'next';
      ui.finish({ key: `${id}-rytm`, mistakes, total: parts.length * 2, next: `cwicz/${id}`, nextLabel: 'Dalej: melodia', back: `piosenka/${id}` });
    }
    const pad = $('#pad');
    const tap = () => { ui.hear(''); hit(performance.now()); };
    pad.addEventListener('pointerdown', tap);
    const key = e => {
      if (e.code !== 'Space' || !document.contains(pad) || /SELECT|INPUT|SUMMARY/.test(e.target.tagName)) return;
      e.preventDefault();
      if (!e.repeat) tap();
    };
    const keyup = e => { if (e.code === 'Space' && document.contains(pad) && !/SELECT|INPUT|SUMMARY/.test(e.target.tagName)) e.preventDefault(); };
    addEventListener('keydown', key);
    addEventListener('keyup', keyup);
    draw();
    demo();
    return {
      noName: true,
      frame: f => { if (f.onset) hit(f.now); },
      act: { again: () => { L.silence(); demo(); }, skip: () => { clearTimeout(timer); L.silence(); mistakes += 2; next(); }, restart: ui.route },
      leave: () => { clearTimeout(timer); L.silence(); removeEventListener('keydown', key); removeEventListener('keyup', keyup); }
    };
  }

  /* ---------- etap 3: nuty lecą po pięciolinii ---------- */
  const CLEF = 'M-2 14C-12 14-14 0-3-3C11-6 19 7 13 18C6 31-22 28-22 4C-22-18 12-30 12-56C12-70 3-74-2-62C-9-44 4 8 7 36C9 52-10 54-11 43';
  function staff(inst, id, ui) {
    const song = findSong(id, inst), steps = songSteps(song, inst);
    // Gitarę zapisuje się oktawę wyżej, niż brzmi.
    const written = m => m + (inst === 'gitara' ? 12 : 0);
    const dia = m => { const w = written(m); return 7 * Math.floor(w / 12) + SPELL[w % 12][0]; };
    const at = [];
    steps.reduce((t, s) => { at.push(t); return t + s.d; }, 0);
    const E4 = 7 * 5 + 2, SP = 20, PPB = 112, LINE = 128, BASE = 150;
    // Miejsce na bardzo wysokie nuty nad pięciolinią.
    const UP = Math.max(0, 24 - (BASE - (Math.max(...steps.map(x => dia(x.n))) - E4) * SP / 2));
    const LOW = BASE + Math.max(0, (E4 - Math.min(...steps.map(x => dia(x.n)))) * SP / 2 - 30);
    const MODES = { wait: ['Czeka na mnie', 0.8], slow: ['Wolno', 0.6], full: ['Normalnie', 1] };
    const judge = ui.judge(inst);
    let mode = MODES[ui.state.flow] ? ui.state.flow : 'wait', pos = -3, i = 0, misses = 0, missedAt = -1, auto = false, raf = 0, last = 0, over = false;

    ui.main.innerHTML = `${ui.head(`${song.title}: nuty`, `piosenka/${id}`)}
      ${ui.micAsk('Włącz mikrofon, żeby strona słyszała, co grasz. Bez niego możesz klikać dźwięki na rysunku.')}
      <section class="stage"><div class="flow"><svg id="staff" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Pięciolinia z lecącymi nutami"></svg></div>
      <div class="bigline fly"><output class="big" id="target"></output><div><p class="say" id="how"></p><p class="heard" id="heard" aria-live="polite"></p></div>${ui.ear()}</div>
      <div id="board"></div>
      <div class="tools"><div class="seg" role="group" aria-label="Tempo">${Object.entries(MODES).map(([k, v]) => `<button type="button" data-act="mode" data-m-id="${k}">${v[0]}</button>`).join('')}</div>
      <button type="button" class="btn ghost" data-act="demo" id="demo"></button></div></section>`;

    const say = (t, c = '') => { const h = $('#heard'); if (h && h.textContent !== t) h.textContent = t; if (h) h.className = 'heard ' + c; };
    let W = 900;
    function build() {
      W = ui.phone.matches ? 440 : 900;
      const top = BASE - 4 * SP;
      let o = '';
      for (let k = 0; k < 5; k++) o += `<path class="sline" d="M0 ${BASE - k * SP}H${W * 2}"/>`;
      o += '<g id="notes">';
      steps.forEach((s, k) => {
        const d = dia(s.n), y = BASE - (d - E4) * SP / 2, x = at[k] * PPB, c = color(s.n), sp = SPELL[s.n % 12];
        let led = '';
        for (let q = E4 - 2; q >= d; q -= 2) led += `<path class="sline" d="M-20 ${BASE - (q - E4) * SP / 2}h40"/>`;
        for (let q = E4 + 10; q <= d; q += 2) led += `<path class="sline" d="M-20 ${BASE - (q - E4) * SP / 2}h40"/>`;
        o += `<g class="fn" data-k="${k}" transform="translate(${x} 0)">${led}
          <rect class="tail" x="0" y="${y - 6}" width="${Math.max(8, s.d * PPB - 26)}" height="12" rx="6" fill="${c}"/>
          <g transform="translate(0 ${y})">${sp[1] ? `<text class="acc" x="-27" y="8">${sp[1]}</text>` : ''}<g class="head">${glyph(s.d, c, d > E4 + 4)}</g></g>
          <text class="fl" y="${LOW + 72}">${ui.name(s.n)}</text>${s.w ? `<text class="fw" y="${LOW + 92}">${s.w}</text>` : ''}</g>`;
      });
      o += `</g><rect x="0" y="${-UP}" width="78" height="${LOW + UP + 100}" class="cover"/>`;
      for (let k = 0; k < 5; k++) o += `<path class="sline" d="M0 ${BASE - k * SP}H78"/>`;
      o += `<path class="clef" transform="translate(38 ${BASE - SP}) scale(1.05)" d="${CLEF}"/><path id="gate" class="gate" d="M${LINE} ${top - 40}V${LOW + 48}"/><circle id="ring" class="ring" cx="${LINE}" r="16"/>`;
      const svg = $('#staff');
      svg.setAttribute('viewBox', `0 ${-UP} ${W} ${LOW + UP + 100}`);
      svg.innerHTML = o;
      steps.forEach((_, k) => { if (k < i) el(k).classList.add('hit'); });
      place();
    }
    const el = k => $(`.fn[data-k="${k}"]`);
    const place = () => $('#notes').setAttribute('transform', `translate(${LINE - pos * PPB} 0)`);
    function target() {
      $('#count').textContent = `${Math.min(i + 1, steps.length)} z ${steps.length}`;
      if (i >= steps.length) return;
      const s = steps[i];
      $('#target').textContent = ui.name(s.n);
      $('#target').style.setProperty('--n', color(s.n));
      $('#how').textContent = ui.how(inst, s);
      $('#board').innerHTML = ui.board(inst, s, steps, color(s.n));
      ui.center();
    }
    function controls() {
      document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', !auto && b.dataset.mId === mode));
      $('#demo').innerHTML = auto ? `${ui.I.stop}Zatrzymaj` : `${ui.I.play}Posłuchaj`;
    }
    function hit() {
      const s = steps[i], ring = $('#ring');
      el(i).classList.add('hit');
      ring.setAttribute('cy', BASE - (dia(s.n) - E4) * SP / 2);
      ring.style.stroke = color(s.n);
      ring.classList.remove('go'); void ring.getBoundingClientRect(); ring.classList.add('go');
      if (!auto) { judge.done(s.n); ui.good(ui.name(s.n)); say(`Dobrze, ${ui.name(s.n)}!`, 'good'); }
      i++;
      target();
    }
    const miss = () => { if (missedAt !== i) { missedAt = i; misses++; } };
    function restart(a) {
      auto = a; pos = -3; i = 0; misses = 0; missedAt = -1; over = false;
      L.silence(); judge.reset();
      build(); target(); controls(); say(auto ? 'Posłuchaj całej piosenki' : mode === 'wait' ? 'Zagraj nutę, gdy doleci do linii' : 'Uwaga, zaraz początek');
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.5, (now - last) / 1000 || 0);
      last = now;
      if (over) return;
      const bps = song.bpm / 60 * (auto ? 0.8 : MODES[mode][1]);
      pos += dt * bps;
      if (i < steps.length) {
        if (auto) {
          if (pos >= at[i]) { L.play(inst, [steps[i].n], Math.min(1.9, steps[i].d / bps)); hit(); }
        } else if (mode === 'wait') {
          pos = Math.min(pos, at[i]);
        } else if (pos > at[i] + 0.4 + 0.2 * bps) {
          miss(); el(i).classList.add('miss'); say(`Uciekło ${ui.name(steps[i].n)}`, 'bad'); i++; target();
        }
      } else if (pos > at[steps.length - 1] + 1.5) {
        over = true;
        if (auto) { restart(false); return; }
        cancelAnimationFrame(raf);
        ui.finish({ key: `${id}-nuty`, mistakes: misses, total: steps.length, back: `piosenka/${id}`, next: 'piosenki', nextLabel: 'Wybierz następną piosenkę' });
        return;
      }
      place();
    }
    // Nuta liczy się, gdy jest blisko linii.
    const ready = () => !over && !auto && i < steps.length && at[i] - pos < (mode === 'wait' ? 1 : 0.45);
    restart(false);
    raf = requestAnimationFrame(loop);
    return {
      frame: f => {
        const r = judge.feed(f, ready() ? steps[i] : null);
        if (!r) return;
        if (r.ok) hit(); else if (r.wrong != null) { miss(); ui.bad(ui.name(r.wrong)); say(ui.wrongText(r.wrong, steps[i].n), 'bad'); }
      },
      press: m => {
        L.play(inst, [m]);
        if (!ready()) return;
        if (m === steps[i].n) hit(); else { miss(); ui.bad(ui.name(m)); say(`To jest ${ui.name(m)}`, 'bad'); }
      },
      redraw: () => { if (!$('#staff')) return; build(); target(); },
      act: {
        mode: b => { mode = ui.state.flow = b.dataset.mId; ui.save(); restart(false); },
        demo: () => restart(!auto),
        restart: ui.route
      },
      leave: () => { cancelAnimationFrame(raf); L.silence(); }
    };
  }

  window.SongStages = { rhythm, staff };
})();
