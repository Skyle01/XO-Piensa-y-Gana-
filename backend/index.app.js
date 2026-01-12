'use strict';
const path = require('path');
const express = require('express');
const cors = require('cors');
const config = require('./config');

function buildDb() {
  let mod = null;
  try { mod = require('./data/db'); } catch {}
  if (!mod) { try { mod = require('./data'); } catch {} }
  if (!mod) { try { mod = require('./db/mysql'); } catch {} }

  const base = (mod && (mod.db || mod.default || mod)) || {};
  const get  = typeof base.get  === 'function' ? base.get  : null;
  const all  = typeof base.all  === 'function' ? base.all  : null;
  const run  = typeof base.run  === 'function' ? base.run  : null;
  if (!get || !all || !run) throw new Error('DB inválida: faltan get/all/run');

  const prepare = (sql) => ({
    get: (p) => get(sql, p),
    all: (p) => all(sql, p),
    run: (p) => run(sql, p),
  });

  return { get, all, run, prepare };
}

const db = buildDb();
const app = express();
app.locals.db = db;

app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Log simple por request en dev
if (config.env !== 'production') {
  app.use((req, _res, next) => {
    const ok = !!(req.app?.locals?.db && req.app.locals.db.get && req.app.locals.db.all && req.app.locals.db.run);
    console.log(`[REQ] ${req.method} ${req.originalUrl}  db:${ok ? 'OK' : 'MISSING'}`);
    next();
  });
}

// Rutas
const { router: authRouter } = require('./routes/auth');
const questionsRouter = require('./routes/questions');
const healthRouter = require('./routes/health');

app.use('/api/auth', authRouter);
app.use('/api/questions', questionsRouter);
app.use('/api/health', healthRouter);

// Frontend estático
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
app.use(express.static(FRONTEND_DIR));
app.get('/', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'index.html')));

// Manejo de errores
app.use((err, _req, res, _next) => {
  console.error('🔥 Unhandled error:', err && err.stack ? err.stack : err);
  res.status(500).json({ error: err?.message || 'internal error' });
});

module.exports = app;
