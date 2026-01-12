const express = require('express');
const crypto = require('crypto');
const router = express.Router();

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SERVER_SECRET = process.env.SERVER_SECRET || 'dev_server_secret';

const STUDENT_KEY = process.env.STUDENT_KEY || 'Estudiante2025';
const TEACHER_KEY = process.env.TEACHER_KEY || 'CEULCEMATH2025';
const ADMIN_KEY   = process.env.ADMIN_KEY   || 'ADMIN123';

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
function unb64url(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  return Buffer.from(str, 'base64').toString();
}
function b64urlJson(obj) { return b64url(JSON.stringify(obj)); }

function sign(payload) {
  const b = b64urlJson(payload);
  const h = crypto.createHmac('sha256', SERVER_SECRET);
  h.update(b);
  return `${b}.${h.digest('hex')}`;
}
function verify(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [b, sig] = token.split('.');
  const h = crypto.createHmac('sha256', SERVER_SECRET);
  h.update(b);
  if (h.digest('hex') !== sig) return null;
  let p; try { p = JSON.parse(unb64url(b)); } catch { return null; }
  if (p && p.exp && Date.now() > p.exp) return null;
  return p;
}

router.post('/login', (req, res) => {
  const { username, key } = req.body || {};
  const uname = String(username || '').trim();
  const k = String(key || '');
  if (!uname || !k) return res.status(400).json({ error: 'username y key requeridos' });

  let role = null;
  if (k === STUDENT_KEY) role = 'student';
  else if (k === TEACHER_KEY) role = 'teacher';
  else if (k === ADMIN_KEY) role = 'admin';
  if (!role) return res.status(401).json({ error: 'clave incorrecta' });

  const payload = { sub: uname, role, exp: Date.now() + TOKEN_TTL_MS };
  const token = sign(payload);
  res.json({ token, user: { username: uname, role } });
});

function requireAuth(req, res, next) {
  const hdr = req.headers.authorization || '';
  const m = hdr.match(/^Bearer (.+)$/);
  if (!m) return res.status(401).json({ error: 'missing bearer token' });
  const p = verify(m[1]);
  if (!p) return res.status(401).json({ error: 'invalid or expired token' });
  req.user = { username: p.sub, role: p.role };
  next();
}

module.exports = { router, requireAuth };
