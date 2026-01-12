// backend/index.js
require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');

const app = express();

let PORT = process.env.PORT || 3000;
try {
  const cfgModule = require('./config');
  const cfg = cfgModule?.default || cfgModule;
  if (cfg?.port) PORT = cfg.port;
} catch (_) { /* sin config explícita, ok */ }

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

(function initDB() {
  try {
    // Tu wrapper unificado (debería exportar {get, all, run, prepare, exec, ...})
    const db = require('./data/db');
    if (!db || typeof db.get !== 'function') {
      throw new Error('El módulo ./data/db no expone las funciones esperadas');
    }
    app.locals.db = db;
    app.use((req, _res, next) => { req.db = db; next(); });
    const caps = ['get','all','run','prepare','exec'].filter(k => typeof db[k] === 'function');
    console.log(`DB ready -> has ${caps.join('/')}`);
  } catch (e) {
    console.error('❌ No se pudo inicializar DB:', e.message || e);
    // Deja el servidor arriba pero las rutas que usen DB fallarán con 500 controlado
  }
})();

// ---------- Helper para montar routers con default/router ----------
function mountRouter(relPath) {
  const abs = path.resolve(__dirname, relPath);
  let mod;
  try {
    mod = require(abs);
  } catch (e) {
    console.error(`❌ No se pudo cargar ${relPath}:`, e.message);
    return (req, res) => res.status(500).json({ error: `Router no disponible: ${relPath}` });
  }
  const router = mod?.default || mod?.router || mod;
  if (typeof router === 'function' || (router && typeof router.handle === 'function')) {
    console.log(`✅ Router montado: ${relPath}`);
    return router;
  }
  console.error(`❌ ${relPath} cargó, pero no exporta un Router/función válido. Keys:`, Object.keys(mod || {}));
  return (req, res) => res.status(500).json({ error: `Export inválido en ${relPath}` });
}

app.use('/api/auth',      mountRouter('./routes/auth'));
console.log('[ROUTER:questions] cargado desde', path.resolve(__dirname, './routes/questions.js'));
app.use('/api/questions', mountRouter('./routes/questions'));

app.get('/api/health', (_req, res) => res.json({ ok: true, env: process.env.NODE_ENV || 'dev' }));

const FRONT_DIR   = path.resolve(__dirname, '../frontend');
const INDEX_HTML  = path.join(FRONT_DIR, 'index.html');  // juego
const ADMIN_HTML  = path.join(FRONT_DIR, 'admin.html');  // panel

console.log('[FRONT_DIR]', FRONT_DIR);
console.log('[INDEX_HTML exists?]', fs.existsSync(INDEX_HTML));
console.log('[ADMIN_HTML exists?]', fs.existsSync(ADMIN_HTML));

// Rutas “bonitas”
app.get(['/', '/index', '/index/'], (_req, res) => res.sendFile(INDEX_HTML));
app.get(['/admin', '/admin/'],     (_req, res) => res.sendFile(ADMIN_HTML));

app.use(express.static(FRONT_DIR, {
  index: false,
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0
}));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// ---------- Errores ----------
app.use((err, req, res, _next) => {
  console.error('🔥 Error no controlado:', err);
  if (req.path.startsWith('/api')) {
    res.status(500).json({ error: err?.message || 'internal error' });
  } else {
    res.status(500).send('Internal error');
  }
});

// ---------- Arranque ----------
app.listen(PORT, () => {
  console.log(`Servidor listo en http://localhost:${PORT} (${process.env.NODE_ENV || 'dev'})`);
  console.log('→ Juego:   /');
  console.log('→ Panel:   /admin');
  console.log('→ API:     /api');
});
