// Konto Google (Firebase). Zapis: users/{uid}, pole "muzykownia". Bez logowania wszystko działa lokalnie.
(function () {
  'use strict';
  const CDN = 'https://www.gstatic.com/firebasejs/13.4.0/';
  const cfg = window.FIREBASE_CONFIG || null;
  let fb = null, loading = null, timer = 0;
  const A = { configured: !!cfg, ready: false, user: null, status: '', onchange: () => {}, io: null };

  function load() {
    if (!cfg) return Promise.reject(new Error('config'));
    if (!loading) {
      loading = Promise.all(['app', 'auth', 'firestore'].map(x => import(`${CDN}firebase-${x}.js`))).then(([app, auth, fs]) => {
        // Osobna nazwa: wylogowanie tutaj nie wylogowuje z innych stron na tym samym adresie.
        const a = app.initializeApp(cfg, 'muzykownia'), inst = auth.getAuth(a);
        auth.useDeviceLanguage(inst);
        fb = { auth, fs, inst, db: fs.getFirestore(a) };
        A.ready = true;
        auth.onAuthStateChanged(inst, async u => {
          A.user = u;
          A.onchange();
          if (u) await sync().catch(() => {});
        });
        A.onchange();
      }).catch(e => { loading = null; throw e; });
    }
    return loading;
  }
  A.load = load;

  // Łączy dwa zapisy: więcej gwiazdek wygrywa, z piosenek nowsza wersja.
  function merge(a, b) {
    const stars = { ...a.stars };
    for (const k in b.stars) stars[k] = Math.max(stars[k] || 0, b.stars[k]);
    const songs = new Map();
    for (const s of [...(a.songs || []), ...(b.songs || [])]) if (!songs.has(s.id) || songs.get(s.id).t < s.t) songs.set(s.id, s);
    return { stars, songs: [...songs.values()].sort((x, y) => (x.id < y.id ? -1 : 1)) };
  }
  A.merge = merge;

  async function sync() {
    const u = A.user;
    if (!fb || !u) return false;
    clearTimeout(timer);
    const { doc, runTransaction } = fb.fs, ref = doc(fb.db, 'users', u.uid);
    try {
      let out;
      await runTransaction(fb.db, async tx => {
        const snap = await tx.get(ref), box = snap.exists() ? snap.data().muzykownia : null;
        const cloud = box ? JSON.parse(box.data) : { stars: {}, songs: [] }, local = A.io.get();
        // Zapis innej osoby na tym urządzeniu nie miesza się z tym kontem.
        out = local.owner && local.owner !== u.uid ? merge(cloud, {}) : merge(cloud, local);
        const data = JSON.stringify(out);
        if (!box || box.data !== data) tx.set(ref, { muzykownia: { v: 1, data, updatedAt: Date.now() } }, { merge: true });
      });
      if (A.user !== u) return false;
      const now = A.io.get();
      A.io.set(now.owner && now.owner !== u.uid ? out : merge(out, now), u.uid);
      A.status = 'ok';
      A.onchange();
      return true;
    } catch (e) {
      A.status = 'error';
      A.onchange();
      return false;
    }
  }
  A.sync = sync;
  A.saved = () => { if (A.user) { clearTimeout(timer); timer = setTimeout(sync, 1500); } };
  addEventListener('online', () => { if (A.user) sync(); });

  const ERR = {
    'auth/popup-closed-by-user': 'Okno logowania zostało zamknięte.',
    'auth/cancelled-popup-request': 'Okno logowania zostało zamknięte.',
    'auth/popup-blocked': 'Przeglądarka zablokowała okno logowania. Zezwól na wyskakujące okna i spróbuj ponownie.',
    'auth/network-request-failed': 'Brak połączenia z internetem.',
    'auth/unauthorized-domain': 'Ten adres strony nie jest dodany w Firebase.',
    'auth/too-many-requests': 'Za dużo prób. Spróbuj za chwilę.'
  };
  A.signIn = async () => {
    if (!fb) await load();
    try {
      await fb.auth.signInWithPopup(fb.inst, new fb.auth.GoogleAuthProvider());
    } catch (e) { throw new Error(ERR[e.code] || 'Nie udało się zalogować. Spróbuj ponownie.'); }
  };
  A.signOut = async () => {
    if (!(await sync())) throw new Error('Brak połączenia. Wyloguj się, gdy wróci internet, żeby nic nie przepadło.');
    clearTimeout(timer);
    await fb.auth.signOut(fb.inst);
    A.io.clear();
  };
  A.erase = async () => {
    const { doc, updateDoc, deleteField } = fb.fs;
    clearTimeout(timer);
    try { await updateDoc(doc(fb.db, 'users', A.user.uid), { muzykownia: deleteField() }); }
    catch (e) { throw new Error('Nie udało się usunąć danych. Sprawdź internet i spróbuj ponownie.'); }
    await fb.auth.signOut(fb.inst);
    A.io.clear();
  };
  window.Account = A;
})();
