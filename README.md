# Muzykownia

Strona do nauki gry na gitarze, ukulele i pianinie. Słucha przez mikrofon i sprawdza, czy grasz dobrze. Ma też stroik do gitary i ukulele.

https://tpraglowski.github.io/muzykownia/

- `js/sound.js` – rozpoznawanie dźwięków i akordów, synteza przykładów
- `js/listener.js` – mikrofon i głośnik
- `js/data.js` – lekcje, akordy, piosenki, stroje
- `js/song.js` – etapy piosenek: rytm i lecące nuty
- `js/mysongs.js` – własne piosenki i tabulatury
- `js/account.js` – logowanie Google i zapis na koncie (Firebase `e8-mole-app`, pole `muzykownia` w `users/{uid}`)
- `js/app.js` – widoki
- `node test/sound.test.js` – testy

Dźwięk jest analizowany tylko w przeglądarce, nic nie jest nagrywane ani wysyłane.

Publikuje GitHub Actions po każdym pushu na `main`. Konfiguracja Firebase jest w sekrecie `FIREBASE_CONFIG` (JSON) i trafia do `js/firebase-config.js`, którego nie ma w repo. Reguły bazy są w repo e8-mole.
