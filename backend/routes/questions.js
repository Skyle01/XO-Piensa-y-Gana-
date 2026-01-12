'use strict';
const express = require('express');
const multer = require('multer');
const config = require('../config');
const { requireAuth } = require('./auth');

const router = express.Router();

console.log('[ROUTER:questions] cargado desde', __filename);

// Multer en memoria, 1MB por configuración estable
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: config.upload?.maxImgBytes ?? 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file) return cb(null, true);
    if (file.mimetype && file.mimetype.startsWith('image/')) return cb(null, true);
    cb(new Error('Solo se permiten imagenes (image/*)'));
  },
});

// Acepta campo oficial y alias (compatibilidad)
const uploadFields = upload.fields([
  { name: 'img_file', maxCount: 1 },
  { name: 'image',    maxCount: 1 },
  { name: 'img',      maxCount: 1 },
  { name: 'file',     maxCount: 1 },
  { name: 'picture',  maxCount: 1 },
  { name: 'photo',    maxCount: 1 },
  { name: 'imagen',   maxCount: 1 },
]);

// Helpers
function normalizeCategory(s) {
  return (s || 'general')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim();
}
function truthy(v) {
  if (!v) return 0;
  const s = String(v).toLowerCase();
  return (s === '1' || s === 'true' || s === 'on' || s === 'yes') ? 1 : 0;
}
function present(row) {
  const img = row.img_blob && row.img_blob.length ? `/api/questions/${row.id}/image` : null;
  return {
    id: row.id,
    category: row.category,
    text: row.text,
    qtype: row.qtype,
    answer: row.answer || '',
    opt_a: row.opt_a || '',
    opt_b: row.opt_b || '',
    opt_c: row.opt_c || '',
    opt_d: row.opt_d || '',
    correct: row.correct || '',
    opts_in_image: !!row.opts_in_image,
    created_by: row.created_by,
    owner_role: row.owner_role,
    status: row.status,
    img,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
function pickImageFromReq(req) {
  if (req.files?.img_file?.[0]) return req.files.img_file[0];
  const keys = ['image','img','file','picture','photo','imagen'];
  for (const k of keys) if (req.files?.[k]?.[0]) return req.files[k][0];
  if (Array.isArray(req.files)) {
    const f = req.files.find(x => x && x.mimetype && x.mimetype.startsWith('image/'));
    if (f) return f;
  }
  return null;
}
function validateAndBuild(body, file, _isUpdate, _current, user) {
  const errors = [];

  const category = (body.category || '').trim();
  const text = (body.text || '').trim();
  const qtype = (body.qtype || '').trim();
  let answer   = (body.answer || '').trim();
  const opt_a  = (body.opt_a  || '').trim();
  const opt_b  = (body.opt_b  || '').trim();
  const opt_c  = (body.opt_c  || '').trim();
  const opt_d  = (body.opt_d  || '').trim();
  const correct = (body.correct || '').trim();
  const opts_in_image = truthy(body.opts_in_image);

  if (!category) errors.push('categoria requerida');
  if (!text) errors.push('texto requerido');
  if (!['single','multiple'].includes(qtype)) errors.push('qtype invalido');

  if (qtype === 'multiple') {
    if (!opts_in_image) {
      if (!opt_a || !opt_b) errors.push('opciones A y B requeridas');
    }
    if (!['a','b','c','d'].includes(correct)) errors.push('correct invalido');
    if (opts_in_image) answer = '';
  }

  let img_blob = null;
  let img_mime = null;
  if (file && file.buffer && file.size > 0) {
    img_blob = file.buffer;
    img_mime = file.mimetype || 'application/octet-stream';
  }

  let status = 'submitted';
  if (user && (user.role === 'teacher' || user.role === 'admin')) status = 'approved';
  if (typeof body.status === 'string') {
    const s = body.status.trim();
    if (['submitted','approved','rejected'].includes(s)) {
      if (['approved','rejected'].includes(s)) {
        if (user && (user.role === 'teacher' || user.role === 'admin')) status = s;
      } else {
        status = s;
      }
    }
  }

  return {
    errors,
    record: {
      category,
      category_norm: normalizeCategory(category),
      text,
      qtype,
      answer,
      opt_a: qtype === 'multiple' && !opts_in_image ? opt_a : null,
      opt_b: qtype === 'multiple' && !opts_in_image ? opt_b : null,
      opt_c: qtype === 'multiple' && !opts_in_image ? opt_c : null,
      opt_d: qtype === 'multiple' && !opts_in_image ? opt_d : null,
      correct: qtype === 'multiple' ? correct : null,
      img_blob,
      img_mime,
      opts_in_image: opts_in_image ? 1 : 0,
      status,
    }
  };
}

// Inyectar DB por request (get/all/run)
router.use((req, _res, next) => {
  const base = req.app?.locals?.db;
  if (!base || typeof base.get !== 'function' || typeof base.all !== 'function' || typeof base.run !== 'function') {
    return next(new Error('DB no inicializada en app.locals'));
  }
  req.db = { get: base.get, all: base.all, run: base.run };
  next();
});

// =================== Endpoints ===================

// CATEGORÍAS: por defecto SOLO de aprobadas (evita “categorías fantasma”)
router.get('/categories', async (req, res) => {
  try {
    const scopeAll = (() => {
      const s = String(req.query.status || '').toLowerCase();
      if (s === 'all') return true;
      const all = String(req.query.all || '').toLowerCase();
      return (all === '1' || all === 'true');
    })();

    const rows = await req.db.all(`
      SELECT DISTINCT category, category_norm
      FROM questions
      ${scopeAll ? '' : `WHERE status='approved'`}
      ORDER BY category ASC
    `);

    const seen = new Map();
    rows.forEach(r => { if (!seen.has(r.category_norm)) seen.set(r.category_norm, r.category); });
    res.json(Array.from(seen.values()));
  } catch (e) {
    console.error('GET /categories error:', e);
    res.status(500).json({ error: e.message || 'internal error' });
  }
});

// RANDOM (juego): sólo aprobadas
router.get('/random', async (req, res) => {
  try {
    const cat = (req.query.category || '').trim();
    let row;
    if (cat) {
      row = await req.db.get(`
        SELECT * FROM questions
        WHERE category_norm = ? AND status='approved'
        ORDER BY RAND() LIMIT 1
      `, [normalizeCategory(cat)]);
    } else {
      row = await req.db.get(`
        SELECT * FROM questions
        WHERE status='approved'
        ORDER BY RAND() LIMIT 1
      `);
    }
    if (!row) return res.status(404).json({ error: 'No hay preguntas disponibles' });
    res.json(present(row));
  } catch (e) {
    console.error('GET /random error:', e);
    res.status(500).json({ error: e.message || 'internal error' });
  }
});

// LISTAR (panel): student ve solo suyas; teacher/admin todo
router.get('/', requireAuth, async (req, res) => {
  try {
    const { role, username } = req.user;
    const rows = (role === 'student')
      ? await req.db.all(`SELECT * FROM questions WHERE created_by=? ORDER BY id DESC`, [username])
      : await req.db.all(`SELECT * FROM questions ORDER BY id DESC`);
    res.json(rows.map(present));
  } catch (e) {
    console.error('GET / error:', e);
    res.status(500).json({ error: e.message || 'internal error' });
  }
});

// CREAR
router.post('/', requireAuth, uploadFields, async (req, res) => {
  try {
    const file = pickImageFromReq(req);
    const { errors, record } = validateAndBuild(req.body || {}, file, false, null, req.user);
    if (errors.length) return res.status(400).json({ error: errors.join(', ') });

    const params = { ...record, created_by: req.user.username, owner_role: req.user.role };
    const sql = `
      INSERT INTO questions (
        category, category_norm, text, qtype, answer,
        opt_a, opt_b, opt_c, opt_d, correct,
        img_blob, img_mime, opts_in_image,
        created_by, owner_role, status, created_at, updated_at
      ) VALUES (
        :category, :category_norm, :text, :qtype, :answer,
        :opt_a, :opt_b, :opt_c, :opt_d, :correct,
        :img_blob, :img_mime, :opts_in_image,
        :created_by, :owner_role, :status, NOW(), NOW()
      )`;
    const r = await req.db.run(sql, params);
    const row = await req.db.get(`SELECT * FROM questions WHERE id=?`, [r.lastID]);
    res.status(201).json(present(row));
  } catch (e) {
    console.error('POST / error:', e);
    if (e && e.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Imagen excede el límite' });
    res.status(500).json({ error: e.message || 'internal error' });
  }
});

// EDITAR
router.put('/:id', requireAuth, uploadFields, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'id invalido' });

    const current = await req.db.get(`SELECT * FROM questions WHERE id=?`, [id]);
    if (!current) return res.status(404).json({ error: 'not found' });

    if (req.user.role === 'student' && current.created_by !== req.user.username) {
      return res.status(403).json({ error: 'forbidden' });
    }

    const file = pickImageFromReq(req);
    const wantsClear = truthy(req.body.remove_image) || truthy(req.body.img_clear);
    const { errors, record } = validateAndBuild(req.body || {}, file, true, current, req.user);
    if (errors.length) return res.status(400).json({ error: errors.join(', ') });

    const fields = [
      'category=:category, category_norm=:category_norm, text=:text, qtype=:qtype, answer=:answer',
      'opt_a=:opt_a, opt_b=:opt_b, opt_c=:opt_c, opt_d=:opt_d, correct=:correct',
      'opts_in_image=:opts_in_image',
      'status=:status'
    ];
    const params = { ...record, id };

    if (wantsClear) {
      fields.push('img_blob=NULL, img_mime=NULL');
    } else if (record.img_blob) {
      fields.push('img_blob=:img_blob, img_mime=:img_mime');
    }

    const sql = `UPDATE questions SET ${fields.join(', ')}, updated_at=NOW() WHERE id=:id`;
    await req.db.run(sql, params);

    const row = await req.db.get(`SELECT * FROM questions WHERE id=?`, [id]);
    res.json(present(row));
  } catch (e) {
    console.error('PUT /:id error:', e);
    if (e && e.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Imagen excede el límite' });
    res.status(500).json({ error: e.message || 'internal error' });
  }
});
// CAMBIAR ESTADO (solo teacher/admin)  
router.put('/:id/status', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'id invalido' });

    if (!(req.user.role === 'teacher' || req.user.role === 'admin')) {
      return res.status(403).json({ error: 'forbidden' });
    }

    const s = String(req.body.status || '').trim();
    if (!['approved','rejected','submitted'].includes(s)) {
      return res.status(400).json({ error: 'estado invalido' });
    }

    await req.db.run(`UPDATE questions SET status=?, updated_at=NOW() WHERE id=?`, [s, id]);
    const row = await req.db.get(`SELECT * FROM questions WHERE id=?`, [id]);
    res.json(present(row));
  } catch (e) {
    console.error('PUT /:id/status error:', e);
    res.status(500).json({ error: e.message || 'internal error' });
  }
});

// IMAGEN
router.get('/:id/image', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'id invalido' });
    const row = await req.db.get(`SELECT img_blob, img_mime FROM questions WHERE id=?`, [id]);
    if (!row || !row.img_blob) return res.status(404).json({ error: 'No image' });
    res.setHeader('Content-Type', row.img_mime || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(row.img_blob);
  } catch (e) {
    console.error('GET /:id/image error:', e);
    res.status(500).json({ error: e.message || 'internal error' });
  }
});

// ELIMINAR
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'id invalido' });

    const row = await req.db.get(`SELECT id, created_by FROM questions WHERE id=?`, [id]);
    if (!row) return res.status(404).json({ error: 'not found' });

    if (req.user.role === 'student' && row.created_by !== req.user.username) {
      return res.status(403).json({ error: 'forbidden' });
    }

    await req.db.run(`DELETE FROM questions WHERE id=?`, [id]);
    res.json({ ok: true, deleted: true, id });
  } catch (e) {
    console.error('DELETE /:id error:', e);
    res.status(500).json({ error: e.message || 'internal error' });
  }
});

module.exports = router;
