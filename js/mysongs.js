// Edytor własnych piosenek: klikanie w gryf lub klawisze i wklejanie tabulatury.
(function () {
  'use strict';
  const { INSTRUMENTS, parseTab, ownSong } = window.Data, L = window.Listener;
  const $ = (q, el = document) => el.querySelector(q);
  const LENS = [[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, '1'], [1.5, '1½'], [2, '2'], [3, '3'], [4, '4']];

  function editor(inst, id, ui) {
    const old = ui.state.songs.find(x => x.id === id && !x.del && x.inst === inst);
    if (id && !old) { location.hash = `#/${inst}/piosenki`; return {}; }
    let notes = old ? old.notes.map(x => [...x]) : [], sel = notes.length - 1, len = 1, timer = 0, dirty = false;
    const strings = INSTRUMENTS[inst].strings;

    ui.main.innerHTML = `${ui.head(old ? 'Edytuj piosenkę' : 'Nowa piosenka', old ? `piosenka/${id}` : 'piosenki')}
      <section class="stage edit">
        <div class="fields"><label>Tytuł <input id="title" type="text" maxlength="60" autocomplete="off" placeholder="Moja piosenka"></label>
        <label>Tempo (uderzenia na minutę) <input id="bpm" type="number" min="40" max="200" step="1"></label></div>
        ${strings ? `<details id="tabbox"><summary>Wklej tabulaturę</summary>
          <p>Wklej linijki z cyframi i kreskami (${strings.length === 4 ? '4 na ukulele albo 6 na gitarę, strona sama je przerobi' : '6 na fragment'}), najcieńsza struna na górze. Możesz wkleić cały tekst, razem ze słowami i nagłówkami. Strona odczyta progi, a długość nut zgadnie z odstępów. Jeśli kilka strun brzmi naraz, zostanie najwyższy dźwięk.</p>
          <textarea id="tab" rows="7" spellcheck="false" wrap="off" aria-label="Tabulatura" placeholder="e|-----0---|\nB|---1---1-|"></textarea>
          <button type="button" class="btn ghost" data-act="tab">Wczytaj tabulaturę</button></details>` : ''}
        <h2>Nuty</h2>
        <p class="muted" id="hint"></p>
        <div class="strip ed" id="strip"><div></div></div>
        <div class="seg lenseg" role="group" aria-label="Długość nuty">${LENS.map(([d, t]) => `<button type="button" data-act="len" data-d="${d}">${t}</button>`).join('')}</div>
        <div id="board"></div>
        <p class="heard" id="heard" role="status"></p>
        <div class="tools"><button type="button" class="btn" data-act="save">Zapisz piosenkę</button>
        <button type="button" class="btn ghost" data-act="play" id="play"></button>
        <button type="button" class="btn ghost" data-act="del">Usuń nutę</button>
        ${old ? '<button type="button" class="btn ghost danger" data-act="remove" id="remove">Usuń piosenkę</button>' : ''}</div>
      </section>`;
    $('#title').value = old ? old.title : '';
    $('#bpm').value = old ? old.bpm : 90;

    const say = (t, c = '') => { $('#heard').textContent = t; $('#heard').className = 'heard ' + c; };
    function draw(scroll = true) {
      const box = $('#strip > div'), sc = $('#board .scroll'), left = sc ? sc.scrollLeft : 0;
      box.innerHTML = notes.map(([m, d], k) => `<button type="button" class="tok ${k === sel ? 'now' : ''}" data-act="pick" data-k="${k}" style="--d:${d}"><b>${ui.name(m)}</b><small>${LENS.find(x => x[0] === d)[1]}</small></button>`).join('');
      $('#hint').textContent = notes.length ? `${notes.length} dźwięków. Kliknij nutę, żeby zmienić jej długość albo ją usunąć.` : `Klikaj w ${strings ? 'gryf' : 'klawisze'}, żeby dodawać kolejne nuty.`;
      document.querySelectorAll('.lenseg button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.d === len));
      $('#board').innerHTML = ui.freeBoard(inst, notes[sel]);
      if ($('#board .scroll')) $('#board .scroll').scrollLeft = left;
      $('#play').innerHTML = timer ? `${ui.I.stop}Zatrzymaj` : `${ui.I.play}Posłuchaj`;
      const t = $('.tok.now', box);
      if (t && scroll) $('#strip').scrollLeft = t.offsetLeft - $('#strip').clientWidth / 2;
    }
    function stop() { clearTimeout(timer); timer = 0; L.silence(); }
    function play() {
      if (timer) { stop(); draw(); return; }
      let k = 0;
      const beat = 60 / bpm();
      const tick = () => {
        if (k >= notes.length) { timer = 0; draw(); return; }
        sel = k;
        const [m, d] = notes[k++];
        L.play(inst, [m], Math.min(1.9, d * beat * 1.1));
        timer = setTimeout(tick, d * beat * 1000);
        draw();
      };
      if (notes.length) tick();
    }
    const bpm = () => Math.min(200, Math.max(40, Math.round(+$('#bpm').value) || 90));
    draw();

    return {
      press: (m, s) => {
        if (timer) stop();
        if (notes.length >= 800) { say('Piosenka może mieć najwyżej 800 dźwięków', 'bad'); return; }
        notes.splice(sel + 1, 0, [m, len, s == null ? null : s]);
        sel++; dirty = true;
        L.play(inst, [m]);
        say('');
        draw();
      },
      act: {
        pick: b => { if (timer) stop(); sel = +b.dataset.k; len = notes[sel][1]; L.play(inst, [notes[sel][0]]); draw(false); },
        len: b => { len = +b.dataset.d; if (notes[sel]) { notes[sel][1] = len; dirty = true; } draw(false); },
        del: () => { if (timer) stop(); if (!notes.length) return; notes.splice(sel, 1); sel = Math.max(0, sel - 1); if (!notes.length) sel = -1; dirty = true; draw(); },
        play,
        tab: () => {
          const r = parseTab($('#tab').value, strings);
          if (r.error) { say(r.error, 'bad'); return; }
          if (notes.length + r.notes.length > 800) { say('Piosenka może mieć najwyżej 800 dźwięków. Wklej krótszy fragment', 'bad'); return; }
          stop();
          notes = notes.concat(r.notes); sel = notes.length - 1; dirty = true;
          $('#tab').value = '';
          $('#tabbox').open = false;
          say(`Wczytano ${r.notes.length} dźwięków. ${r.converted ? 'To tabulatura na gitarę, więc strona przerobiła ją na ukulele. ' : ''}${r.skipped ? `Pominięte fragmenty z progami powyżej 12: ${r.skipped}. ` : ''}Posłuchaj i popraw długości nut`, 'good');
          draw();
        },
        save: () => {
          stop();
          if (notes.length < 4) { say('Dodaj co najmniej 4 dźwięki', 'bad'); return; }
          const title = $('#title').value.trim();
          if (!title) { say('Wpisz tytuł piosenki', 'bad'); $('#title').focus(); return; }
          const rec = { id: old ? old.id : 'm' + Date.now().toString(36), inst, title, bpm: bpm(), notes, t: Date.now() };
          ui.state.songs = [...ui.state.songs.filter(x => x.id !== rec.id), rec];
          ui.songsChanged();
          dirty = false;
          location.hash = `#/${inst}/piosenka/${rec.id}`;
        },
        remove: b => {
          if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Na pewno usunąć?'; return; }
          ui.state.songs = [...ui.state.songs.filter(x => x.id !== old.id), { id: old.id, inst, del: true, t: Date.now() }];
          ui.songsChanged();
          dirty = false;
          location.hash = `#/${inst}/piosenki`;
        }
      },
      redraw: () => draw(),
      leave: () => {
        stop();
        // Niezapisane zmiany nie przepadają po przypadkowym kliknięciu.
        if (dirty && notes.length >= 4 && confirm('Zapisać zmiany w piosence?')) {
          const el = $('#title'), rec = { id: old ? old.id : 'm' + Date.now().toString(36), inst, title: (el && el.value.trim()) || 'Moja piosenka', bpm: el ? bpm() : 90, notes, t: Date.now() };
          ui.state.songs = [...ui.state.songs.filter(x => x.id !== rec.id), rec];
          ui.songsChanged();
        }
      }
    };
  }
  window.MySongs = { editor, ownSong };
})();
