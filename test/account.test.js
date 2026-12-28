// Konto na udawanym Firebase: łączenie zapisów, inna osoba, wylogowanie, usuwanie danych.
const fs = require('fs'), path = require('path'), vm = require('vm');
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('BŁĄD', msg); } };
const db = { 'users/ala': { updatedAt: 5, inne: 'dane E8' } };
let listener, offline = false;
const DEL = Symbol('del');
const mods = {
  app: { initializeApp: () => ({}) },
  auth: { getAuth: () => ({}), useDeviceLanguage() {}, onAuthStateChanged: (_, f) => { listener = f; }, signOut: async () => listener(null) },
  firestore: {
    getFirestore: () => ({}), doc: (_, a, b) => `${a}/${b}`, deleteField: () => DEL,
    updateDoc: async (r, d) => { for (const k in d) if (d[k] === DEL) delete db[r][k]; else db[r][k] = d[k]; },
    runTransaction: async (_, f) => { if (offline) throw new Error('offline'); return f({ get: async r => ({ exists: () => !!db[r], data: () => db[r] }), set: (r, d) => { db[r] = { ...db[r], ...d }; } }); }
  }
};
const src = fs.readFileSync(path.join(__dirname, '../js/account.js'), 'utf8').replace(/import\(`[^`]*`\)/, 'fake(x)');
const window = { FIREBASE_CONFIG: { apiKey: 'x' } };
vm.runInNewContext(src, { window, fake: async x => mods[x], addEventListener() {}, setTimeout: () => 0, clearTimeout() {}, console });
const A = window.Account;
let st = { stars: { 'gitara/g1': 2 }, songs: [{ id: 'm1', t: 1, title: 'stara' }], owner: '' };
A.io = { get: () => st, set: (d, owner) => { st = { ...d, owner }; }, clear: () => { st = { stars: {}, songs: [], owner: '' }; } };
const cloud = u => JSON.parse(db[`users/${u}`].muzykownia.data);
(async () => {
  await A.load();
  db['users/ala'].muzykownia = { v: 1, data: JSON.stringify({ stars: { 'gitara/g1': 1, 'gitara/g2': 3 }, songs: [{ id: 'm1', t: 2, title: 'nowa' }, { id: 'm2', t: 1 }] }) };
  await listener({ uid: 'ala' });
  check(st.stars['gitara/g1'] === 2 && st.stars['gitara/g2'] === 3 && st.owner === 'ala', 'łączenie gwiazdek');
  check(st.songs.length === 2 && st.songs[0].title === 'nowa' && cloud('ala').stars['gitara/g1'] === 2, 'łączenie piosenek');
  check(db['users/ala'].inne === 'dane E8' && db['users/ala'].updatedAt === 5, 'naruszone dane E8 Mole');
  st.songs = [{ id: 'm1', del: true, t: 9 }, st.songs[1]];
  await A.sync();
  check(cloud('ala').songs.find(s => s.id === 'm1').del && st.songs.find(s => s.id === 'm1').del, 'usunięta piosenka wróciła');
  await listener({ uid: 'ola' });
  check(Object.keys(cloud('ola').stars).length === 0 && st.owner === 'ola' && !st.songs.length, 'dane Ali trafiły do Oli');
  offline = true;
  let err = ''; await A.signOut().catch(e => { err = e.message; });
  check(err && st.owner === 'ola' && A.status === 'error', 'wylogowanie bez internetu');
  offline = false;
  await A.signOut();
  check(!st.owner && db['users/ola'].muzykownia, 'wylogowanie');
  await listener({ uid: 'ala' }); await A.erase();
  check(!db['users/ala'].muzykownia && db['users/ala'].inne && !st.owner, 'usuwanie danych');
  console.log(fails ? `konto: ${fails} błędów` : 'konto: wszystko OK');
  process.exit(fails ? 1 : 0);
})();
