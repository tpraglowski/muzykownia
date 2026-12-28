// Tworzy js/firebase-config.js z sekretu FIREBASE_CONFIG (JSON). Używane przy publikowaniu.
const cfg = JSON.parse(process.env.FIREBASE_CONFIG || 'null');
if (!cfg || !cfg.apiKey || !cfg.projectId || !cfg.authDomain) { console.error('Brak albo zły sekret FIREBASE_CONFIG'); process.exit(1); }
require('fs').writeFileSync(process.argv[2], `window.FIREBASE_CONFIG = ${JSON.stringify(cfg)};\n`);
