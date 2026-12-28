// Treść: instrumenty, stroje, akordy, lekcje i melodie.
(function (root) {
  'use strict';

  const INSTRUMENTS = {
    gitara: { name: 'Gitara', of: 'gitary', strings: [40, 45, 50, 55, 59, 64], shift: -12 },
    ukulele: { name: 'Ukulele', of: 'ukulele', strings: [67, 60, 64, 69], shift: 0 },
    pianino: { name: 'Pianino', of: 'pianina', strings: null, shift: 0 }
  };

  const TUNINGS = {
    gitara: [
      { id: 'std', name: 'Standardowy', strings: [40, 45, 50, 55, 59, 64] },
      { id: 'dropd', name: 'Drop D', strings: [38, 45, 50, 55, 59, 64] },
      { id: 'half', name: 'Pół tonu niżej', strings: [39, 44, 49, 54, 58, 63] }
    ],
    ukulele: [
      { id: 'std', name: 'Standardowy (wysokie G)', strings: [67, 60, 64, 69] },
      { id: 'lowg', name: 'Niskie G', strings: [55, 60, 64, 69] },
      { id: 'bar', name: 'Barytonowe', strings: [50, 55, 59, 64] }
    ]
  };

  // progi od najgrubszej struny (x = nie grać) i palce lewej ręki
  const fr = (frets, fingers) => ({ frets, fingers });
  const CHORDS = {
    gitara: {
      Em: fr('022000', '023000'), Am: fr('x02210', 'x02310'), E: fr('022100', '023100'),
      A: fr('x02220', 'x01230'), D: fr('xx0232', 'xx0132'), Dm: fr('xx0231', 'xx0231'),
      C: fr('x32010', 'x32010'), G: fr('320003', '210003'), F: fr('xx3211', 'xx3211'),
      E7: fr('020100', '020100'), A7: fr('x02020', 'x02030'), D7: fr('xx0212', 'xx0213'),
      G7: fr('320001', '320001'), C7: fr('x32310', 'x32410'), B7: fr('x21202', 'x21304')
    },
    ukulele: {
      C: fr('0003', '0003'), Am: fr('2000', '2000'), F: fr('2010', '2010'),
      G: fr('0232', '0132'), G7: fr('0212', '0213'), A: fr('2100', '2100'),
      A7: fr('0100', '0100'), Dm: fr('2210', '2310'), Em: fr('0432', '0321'),
      D: fr('2220', '1230'), D7: fr('2223', '1112'), C7: fr('0001', '0001'), E7: fr('1202', '1203')
    },
    pianino: {
      C: { keys: [60, 64, 67] }, F: { keys: [65, 69, 72] }, G: { keys: [67, 71, 74] },
      Am: { keys: [69, 72, 76] }, Dm: { keys: [62, 65, 69] }, Em: { keys: [64, 67, 71] },
      D: { keys: [62, 66, 69] }, E: { keys: [64, 68, 71] }, A: { keys: [69, 73, 76] },
      G7: { keys: [67, 71, 74, 77] }, C7: { keys: [60, 64, 67, 70] }
    }
  };
  function chordMidis(inst, name) {
    const c = CHORDS[inst][name];
    if (c.keys) return c.keys;
    return [...c.frets].flatMap((f, i) => (f === 'x' ? [] : [INSTRUMENTS[inst].strings[i] + +f]));
  }

  // n(60, 62) → kroki z dźwiękami; ns(2, …) → to samo na wskazanej strunie
  const n = (...m) => m.map(x => ({ n: x }));
  const ns = (s, ...m) => m.map(x => ({ n: x, s }));
  const c = (...names) => names.map(x => ({ c: x }));

  const LESSONS = {
    gitara: [
      { id: 'g1', title: 'Puste struny', text: 'Szarpnij po kolei każdą strunę, od najgrubszej do najcieńszej. Lewa ręka na razie odpoczywa.', steps: [...n(40, 45, 50, 55, 59, 64), ...n(64, 59, 55, 50, 45, 40)] },
      { id: 'g2', title: 'Najcieńsza struna: trzy dźwięki', text: 'Dociskaj strunę tuż przy metalowym progu, nie na nim. Wtedy dźwięk nie brzęczy.', steps: n(64, 65, 67, 65, 64, 64, 67, 67, 65, 64) },
      { id: 'g3', title: 'Druga struna', text: 'Trzy dźwięki na drugiej strunie. Pierwszy próg to palec 1, trzeci próg to palec 3.', steps: n(59, 60, 62, 60, 59, 62, 60, 62, 59, 60) },
      { id: 'g4', title: 'Trzecia struna', text: 'Tu wystarczą dwa dźwięki: pusta struna i drugi próg.', steps: n(55, 57, 55, 57, 57, 55, 59, 57, 55) },
      { id: 'g5', title: 'Trzy struny razem', text: 'Łączysz wszystko, co już znasz. Nie spiesz się, strona poczeka.', steps: n(55, 57, 59, 60, 62, 64, 65, 67, 65, 64, 62, 60, 59, 57, 55) },
      { id: 'g6', title: 'Czwarta i piąta struna', text: 'Grubsze struny trzeba docisnąć trochę mocniej.', steps: n(50, 52, 53, 52, 50, 45, 47, 48, 47, 45, 48, 50, 52, 53) },
      { id: 'g7', title: 'Gama C-dur', text: 'Osiem dźwięków w górę i osiem w dół. To z nich zbudowane są melodie w zakładce Piosenki.', steps: n(48, 50, 52, 53, 55, 57, 59, 60, 60, 59, 57, 55, 53, 52, 50, 48) },
      { id: 'g8', title: 'Pierwsze akordy', text: 'Uderz wszystkie struny naraz, bez tych oznaczonych krzyżykiem. Daj akordowi wybrzmieć.', steps: c('Em', 'Em', 'Am', 'Am', 'Em', 'Am', 'Em', 'Am') },
      { id: 'g9', title: 'Akordy C, G i D', text: 'Najpierw ułóż palce, potem uderz. Szybkość przyjdzie sama.', steps: c('C', 'C', 'G', 'G', 'D', 'D', 'C', 'G', 'D', 'G') },
      { id: 'g10', title: 'Cztery akordy, setki piosenek', text: 'G, Em, C i D w kółko. Na tej kolejności opiera się mnóstwo znanych utworów.', steps: c('G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D', 'G') },
      { id: 'g11', title: 'Mały akord F', text: 'Palec 1 dociska naraz dwie najcieńsze struny. Na początku nie wychodzi nikomu, ćwicz po trochu.', steps: c('F', 'F', 'C', 'F', 'Am', 'F', 'C', 'G', 'C') }
    ],
    ukulele: [
      { id: 'u1', title: 'Puste struny', text: 'Szarpnij po kolei cztery struny. Struna G, ta najbliżej twojej brody, brzmi wyżej niż następna i tak ma być.', steps: [...ns(0, 67), ...ns(1, 60), ...ns(2, 64), ...ns(3, 69), ...ns(3, 69), ...ns(2, 64), ...ns(1, 60), ...ns(0, 67)] },
      { id: 'u2', title: 'Struna C', text: 'Dociskaj strunę tuż przy metalowym progu, nie na nim. Drugi próg to palec 2.', steps: n(60, 62, 60, 62, 62, 60, 62, 60) },
      { id: 'u3', title: 'Struna E', text: 'Trzy dźwięki: pusta struna, pierwszy próg i trzeci próg.', steps: n(64, 65, 67, 65, 64, 67, 65, 64) },
      { id: 'u4', title: 'Struna A', text: 'Ostatnie trzy dźwięki potrzebne do całej gamy.', steps: n(69, 71, 72, 71, 69, 72, 71, 69) },
      { id: 'u5', title: 'Gama C-dur', text: 'Osiem dźwięków w górę i osiem w dół. Z nich zbudowane są prawie wszystkie melodie w zakładce Piosenki.', steps: n(60, 62, 64, 65, 67, 69, 71, 72, 72, 71, 69, 67, 65, 64, 62, 60) },
      { id: 'u6', title: 'Akordy C i Am', text: 'Każdy z nich to tylko jeden palec. Przejedź kciukiem przez wszystkie cztery struny.', steps: c('C', 'C', 'Am', 'Am', 'C', 'Am', 'C', 'Am') },
      { id: 'u7', title: 'Akord F', text: 'Zmieniając Am na F, zostaw palec 2 na miejscu i dołóż palec 1.', steps: c('F', 'F', 'Am', 'F', 'Am', 'F', 'C', 'F', 'C') },
      { id: 'u8', title: 'Akord G', text: 'Trzy palce układają się w mały trójkąt.', steps: c('G', 'G', 'C', 'G', 'C', 'G', 'C') },
      { id: 'u9', title: 'Cztery akordy, setki piosenek', text: 'C, G, Am i F w kółko. Na tej kolejności opiera się mnóstwo znanych utworów.', steps: c('C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C') }
    ],
    pianino: [
      { id: 'p1', title: 'Znajdź C, D i E', text: 'C leży zaraz na lewo od pary czarnych klawiszy. Graj kciukiem, palcem wskazującym i środkowym prawej ręki.', steps: n(60, 62, 64, 62, 60, 64, 62, 60) },
      { id: 'p2', title: 'Pięć palców', text: 'Każdy palec ma swój klawisz, od kciuka na C do małego na G. Ręka się nie przesuwa.', steps: n(60, 62, 64, 65, 67, 65, 64, 62, 60) },
      { id: 'p3', title: 'Skoki', text: 'Ta sama pozycja ręki, ale teraz omijasz klawisze.', steps: n(60, 64, 62, 65, 64, 67, 60, 67, 65, 62, 60) },
      { id: 'p4', title: 'Gama C-dur', text: 'Po dźwięku E przełóż kciuk pod palcami na F. W drodze w dół środkowy palec przechodzi nad kciukiem.', steps: [1, 2, 3, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 3, 2, 1].map((f, i) => ({ n: [60, 62, 64, 65, 67, 69, 71, 72, 72, 71, 69, 67, 65, 64, 62, 60][i], f })) },
      { id: 'p5', title: 'Lewa ręka', text: 'Teraz lewa ręka, o oktawę niżej: mały palec na C, kciuk na G.', steps: [5, 4, 3, 2, 1, 2, 3, 4, 5].map((f, i) => ({ n: [48, 50, 52, 53, 55, 53, 52, 50, 48][i], f })) },
      { id: 'p6', title: 'Czarne klawisze', text: 'Czarny klawisz podwyższa dźwięk o pół tonu. Znak # czytamy „krzyżyk”.', steps: n(60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72) },
      { id: 'p7', title: 'Pierwszy akord', text: 'Trzy klawisze naraz: kciuk, środkowy i mały palec. Naciśnij je w tej samej chwili.', steps: c('C', 'C', 'F', 'F', 'C', 'F', 'C') },
      { id: 'p8', title: 'Akordy C, F i G', text: 'Kształt ręki jest zawsze ten sam, tylko się przesuwa.', steps: c('C', 'F', 'G', 'C', 'G', 'F', 'C') },
      { id: 'p9', title: 'Cztery akordy, setki piosenek', text: 'C, G, Am i F w kółko. Na tej kolejności opiera się mnóstwo znanych utworów.', steps: c('C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C') }
    ]
  };

  // Melodie: "dźwięk[:długość]" i osobno sylaby. Wszystkie w domenie publicznej.
  const P = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function parse(src) {
    return src.split('|').flatMap((bar, b) => bar.split(/\s+/).filter(Boolean).map(t => {
      const [, l, acc, o, d] = t.match(/^([A-G])(b|#)?(\d)(?::([\d.]+))?$/);
      return { n: 12 * (+o + 1) + P[l] + (acc === 'b' ? -1 : acc === '#' ? 1 : 0), d: +(d || 1), b };
    }));
  }
  const song = (id, title, level, bpm, src, words, shift) => {
    const w = words ? words.split(/[\s|]+/) : [];
    return { id, title, level, bpm, words: w.length, shift: shift || {}, notes: parse(src).map((x, i) => ({ ...x, w: w[i] || '' })) };
  };
  const JB = 'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | ';
  const TW = 'G4 G4 F4 F4 E4 E4 D4:2 | ', TW1 = 'C4 C4 G4 G4 A4 A4 G4:2 | F4 F4 E4 E4 D4 D4 C4:2 | ';
  const ODE = 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | ';
  // Własna kompozycja napisana dla Muzykowni: e-moll, 6/8, palcami po pojedynczych strunach.
  const e = x => x.trim().split('|').map(b => { const t = b.trim().split(' '); return t.map((q, i) => (q.includes(':') || (i === 3 && t.length === 5) ? q : `${q}:.5`)).join(' '); }).join(' | ');
  const BALLAD = e(`E3 B4 G4 F#5 E5 | C4 G4 C5 E5 D5 | G3 D4 B4 D5 B4 | D4 A4 D5 A4:1.5
    | A3 A4 C5 E5 C5 | E3 G4 B4 G5 E5 | B3 A4 B4 F#5 B4 | E3 B4 G4 E5:1.5
    | C4 E4 G4 C5 D5 | D4 A4 D5 F#5 E5 | G3 B4 D5 G5 F#5 | E3 G4 B4 E5:1.5
    | A3 E4 A4 C5 B4 | C4 G4 C5 E5 D5 | B3 F#4 A4 B4:1.5
    | E3 B4 G4 F#5 E5 | A3 C5 E5 D5 C5 | B3 A4 F#4 B4:1.5 | E3 G4 B4 E5:3`);
  const SONGS = [
    song('mary', 'Mary miała owieczkę', 1, 110, 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4'),
    song('kotek', 'Wlazł kotek na płotek', 1, 84, 'G4 E4:.5 E4:.5 F4 D4:.5 D4:.5 C4:.5 E4:.5 G4 | G4 E4:.5 E4:.5 F4 D4:.5 D4:.5 C4:.5 E4:.5 C4',
      'Wlazł ko- tek na pło- tek i mru- ga, pięk- na to pio- sen- ka, nie- dłu- ga.'),
    song('oda', 'Oda do radości', 1, 112, ODE + 'E4:1.5 D4:.5 D4:2 | ' + ODE + 'D4:1.5 C4:.5 C4:2'),
    song('gwiazdka', 'Twinkle, Twinkle, Little Star', 1, 104, TW1 + TW + TW + TW1),
    song('janie', 'Panie Janie', 2, 108, 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | C4 G3 C4:2 | C4 G3 C4:2',
      'Pa- nie Ja- nie, Pa- nie Ja- nie, ra- no wstań, ra- no wstań, wszyst- kie dzwo- ny bi- ją, wszyst- kie dzwo- ny bi- ją, bim, bam, bom, bim, bam, bom.', { ukulele: 5 }),
    song('jingle', 'Jingle Bells', 2, 140, JB + 'E4 D4 D4 E4 | D4:2 G4:2 | ' + JB + 'G4 G4 F4 D4 | C4:4',
      'Jin- gle bells, jin- gle bells, jin- gle all the way, oh, what fun it is to ride in a one- horse o- pen sleigh, hey! Jin- gle bells, jin- gle bells, jin- gle all the way, oh, what fun it is to ride in a one- horse o- pen sleigh!'),
    song('urodziny', 'Happy Birthday', 2, 100, 'C4:.75 C4:.25 D4 C4 F4 E4:2 | C4:.75 C4:.25 D4 C4 G4 F4:2 | C4:.75 C4:.25 C5 A4 F4 E4 D4 | Bb4:.75 Bb4:.25 A4 F4 G4 F4:2'),
    song('cicha', 'Cicha noc', 3, 96, 'G4:1.5 A4:.5 G4 E4:3 | G4:1.5 A4:.5 G4 E4:3 | D5:2 D5 B4:3 | C5:2 C5 G4:3 | A4:2 A4 C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 E4:3 | A4:2 A4 C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 E4:3 | D5:2 D5 F5:1.5 D5:.5 B4 | C5:3 E5:3 | C5 G4 E4 G4:1.5 F4:.5 D4 | C4:3'),
    { ...song('ballada', 'Zimowy wieczór (ballada)', 2, 76, BALLAD), inst: 'gitara', about: 'grana palcami' }
  ];
  function songSteps(s, inst) {
    if (s.own) return s.notes;
    const t = INSTRUMENTS[inst].shift + (s.shift[inst] || 0);
    return s.notes.map(x => ({ n: x.n + t, d: x.d, w: x.w }));
  }

  // Własna piosenka z zapisu { id, inst, title, bpm, notes: [[dźwięk, długość, struna], …] }
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  function ownSong(r) {
    let t = 0;
    const notes = r.notes.map(([n, d, s]) => { const x = { n, d, w: '', b: Math.floor(t / 4 + 1e-6) }; if (s != null) x.s = s; t += d; return x; });
    return { id: r.id, inst: r.inst, title: esc(r.title), bpm: r.bpm, own: true, words: 0, notes };
  }
  let own = [];
  const setOwn = list => { own = list.filter(r => !r.del).map(ownSong); };
  const findSong = (id, inst) => SONGS.find(s => s.id === id && (!s.inst || s.inst === inst)) || own.find(s => s.id === id && s.inst === inst);
  const ownSongs = inst => own.filter(s => s.inst === inst);

  // Czyta tabulaturę tekstową (najcieńsza struna na górze) → { notes: [[dźwięk, długość, struna]] } albo { error }
  const DUR = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
  // Gitarową tabulaturę na ukulele przenosi w całości (bez zmiany albo o oktawę), a dźwięki spoza skali o kolejną oktawę.
  function toUkulele(notes, strings) {
    const lo = Math.min(...strings), hi = Math.max(...strings) + 12;
    const out = k => notes.filter(([n]) => n + k < lo || n + k > hi).length;
    const k = out(12) <= out(0) ? 12 : 0;
    return notes.map(([n, d]) => { let m = n + k; while (m < lo) m += 12; while (m > hi) m -= 12; return [m, d, null]; });
  }
  function parseTab(text, strings) {
    // Struny H/B i D są tylko na gitarze.
    if (strings.length === 4 && /^\s*[BHD]\s*[|:]/mi.test(text)) {
      const r = parseTab(text, INSTRUMENTS.gitara.strings);
      return r.error ? r : { ...r, notes: toUkulele(r.notes, strings), converted: true };
    }
    const N = strings.length, groups = [];
    let run = [];
    const flush = () => { if (run.length) groups.push(run); run = []; };
    for (const raw of String(text).replace(/\r/g, '').replace(/[–—−]/g, '-').split('\n')) {
      let l = raw.replace(/^\s*[A-Ha-h][#b♯♭]?\s*(?=[|:\-\d])/, '').trim().replace(/^[|:]+/, '');
      const cut = l.lastIndexOf('|');
      if (cut >= 0 && !l.slice(cut).includes('-')) l = l.slice(0, cut + 1);
      if ((l.match(/-/g) || []).length >= 3 && /^[\d\-|hpbrstvxHPBRSTVX/\\~^().*<>=:\s]+$/.test(l)) run.push(l); else flush();
    }
    flush();
    if (!groups.length) return { error: 'Nie widzę tu tabulatury. Potrzebne są linijki z kreskami i cyframi' };
    if (groups.some(g => g.length % N)) return { error: `Każdy fragment musi mieć ${N === 4 ? '4 linijki' : `${N} linijek`}, po jednej na strunę` };
    const ev = new Map(), bars = [];
    let base = 0, lowered = 0;
    for (const g of groups) for (let q = 0; q < g.length; q += N) {
      // Podciągnięcie (b, r) to ta sama nuta, a nie nowa.
      const rows = g.slice(q, q + N).map(r => r.replace(/[br]\d+/g, x => '-'.repeat(x.length)));
      // Gryf na stronie kończy się na 12. progu, więc wyższy fragment w całości schodzi o oktawę.
      const high = rows.some(r => (r.match(/\d+/g) || []).some(x => +x > 12 && +x <= 24)), low = Math.min(...strings);
      if (high) lowered++;
      const width = Math.max(...rows.map(r => r.length)), shift = [];
      let from = 0;
      for (let c = 0, n = 0; c <= width; c++) {
        shift[c] = c - n;
        const line = c < width && rows.every(r => r[c] === '|');
        if ((line || c === width) && c - n > from) { bars.push({ from: base + from, w: c - n - from }); from = c - n; }
        if (line) n++;
      }
      rows.forEach((r, i) => {
        for (const m of r.matchAll(/\d+/g)) {
          const parts = +m[0] > 24 ? [...m[0]] : [m[0]];
          parts.forEach((p, j) => {
            const at = base + shift[m.index + j], s = N - 1 - i, n = strings[s] + +p, was = ev.get(at);
            if (!was || n > (was.top || was.n)) ev.set(at, high && n - 12 >= low ? { n: n - 12, s: null, top: n } : { n, s });
          });
        }
      });
      base += shift[width];
    }
    const list = [...ev.entries()].sort((a, b) => a[0] - b[0]);
    if (!list.length) return { error: 'W tej tabulaturze nie ma żadnych cyfr' };
    // Najczęstszy odstęp uznajemy za ósemkę.
    const common = v => { const c = {}; v.forEach(g => { c[g] = (c[g] || 0) + 1; }); return Object.entries(c).sort((x, y) => y[1] - x[1] || x[0] - y[0])[0] || [1, 0]; };
    const diffs = v => v.slice(1).map((x, i) => x - v[i]);
    let pos = list.map(x => x[0]);
    const unit = +common(diffs(pos))[0];
    pos = pos.map(x => x / unit * 0.5);
    // Takty bywają zapisane raz gęściej, raz rzadziej, a trwają tyle samo. Gdy to widać, liczymy długości w taktach.
    bars.forEach(b => { b.at = list.map(x => x[0]).filter(x => x >= b.from && x < b.from + b.w); });
    const sizes = bars.filter(b => b.at.length > 2).map(b => Math.round((b.w - 1) / +common(diffs(b.at))[0]));
    const [size, votes] = common(sizes);
    if (sizes.length >= 4 && +size >= 2 && +size <= 16 && votes >= sizes.length * 0.4) {
      pos = [];
      // Bardzo szeroki takt to zwykle kilka taktów zapisanych razem.
      const usual = bars.map(b => b.w).sort((x, y) => x - y)[bars.length >> 1];
      let start = 0;
      bars.forEach(b => {
        const span = Math.max(1, Math.round(b.w / usual));
        b.at.forEach(x => pos.push((start + Math.max(0, x - b.from - 1) / Math.max(1, b.w - 1) * span) * size / 2));
        start += span;
      });
    }
    const gaps = diffs(pos);
    const near = v => DUR.reduce((b, d) => (Math.abs(Math.log(d / v)) < Math.abs(Math.log(b / v)) ? d : b));
    return { notes: list.map(([, e], i) => [e.n, i < gaps.length ? near(gaps[i]) : 1, e.s]), lowered };
  }

  // Krótkie fragmenty do ćwiczenia rytmu: [od, do). Każdy układ długości tylko raz.
  function phrases(s) {
    const out = [];
    let from = 0;
    s.notes.forEach((x, i) => {
      const last = i === s.notes.length - 1;
      if ((last || s.notes[i + 1].b !== x.b) && (last || i + 1 - from >= 5)) { out.push([from, i + 1]); from = i + 1; }
    });
    if (out.length > 1 && out[out.length - 1][1] - out[out.length - 1][0] < 4) { const l = out.pop(); out[out.length - 1][1] = l[1]; }
    const seen = new Set();
    return out.filter(([a, b]) => { const k = s.notes.slice(a, b).map(x => x.d).join(); return !seen.has(k) && seen.add(k); });
  }

  // Gdzie zagrać dźwięk: { s: struna, f: próg }. Na ukulele melodii nie gramy na strunie G.
  function position(inst, midi, s) {
    const st = INSTRUMENTS[inst].strings;
    if (s != null) return { s, f: midi - st[s] };
    let best = null;
    st.forEach((o, i) => {
      if (inst === 'ukulele' && i === 0) return;
      const f = midi - o;
      if (f >= 0 && f <= 12 && (!best || f < best.f)) best = { s: i, f };
    });
    return best;
  }

  root.Data = { INSTRUMENTS, TUNINGS, CHORDS, chordMidis, LESSONS, SONGS, songSteps, phrases, parseTab, ownSong, setOwn, findSong, ownSongs, position };
})(typeof window !== 'undefined' ? window : globalThis);
