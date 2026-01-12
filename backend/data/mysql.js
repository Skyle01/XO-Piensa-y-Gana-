const mysql = require('mysql2/promise');
const config = require('../config');

const pool = mysql.createPool({
  host: config.db.mysql.host,
  port: config.db.mysql.port,
  user: config.db.mysql.user,
  password: config.db.mysql.password,
  database: config.db.mysql.database,
  connectionLimit: config.db.mysql.connLimit,
  charset: 'utf8mb4',
  timezone: 'Z',
  supportBigNumbers: true,
  multipleStatements: false,
});

// admite arrays posicionales y objetos con :named / $named
function normalizeParams(sql, params) {
  if (Array.isArray(params)) return { sql, args: params || [] };
  if (params && typeof params === 'object') {
    const names = [];
    const newSql = sql.replace(/([:$])([a-zA-Z_]\w*)/g, (_, __, name) => {
      names.push(name);
      return '?';
    });
    const args = names.map(n => params[n]);
    return { sql: newSql, args };
  }
  return { sql, args: [] };
}

async function all(sql, params = []) {
  const { sql: s, args } = normalizeParams(sql, params);
  const [rows] = await pool.execute(s, args);
  return rows;
}
async function get(sql, params = []) {
  const rows = await all(sql, params);
  return rows[0] ?? null;
}
async function run(sql, params = []) {
  const { sql: s, args } = normalizeParams(sql, params);
  const [res] = await pool.execute(s, args);
  return { lastID: res.insertId ?? 0, changes: res.affectedRows ?? 0 };
}

module.exports = { pool, all, get, run };
