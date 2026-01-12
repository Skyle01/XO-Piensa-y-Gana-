
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
require('dotenv').config();

function toInt(name, def) {
  const v = process.env[name];
  if (v === undefined || v === '') return def;
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? def : n;
}
function req(name, def) {
  const v = process.env[name];
  if (v === undefined || v === '') {
    if (def !== undefined) return def;
    throw new Error(`Falta variable de entorno: ${name}`);
  }
  return v;
}

const config = {
  env: process.env.NODE_ENV || 'development',
  port: toInt('PORT', 3000),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  jwt: {
    secret: process.env.JWT_SECRET || 'dev_jwt_secret_cambialo',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  upload: {
    maxImgBytes: toInt('MAX_IMG_BYTES', 1 * 1024 * 1024), 
  },
  db: {
    engine: (process.env.DB_ENGINE || 'mysql').toLowerCase(),
    sqlitePath: process.env.SQLITE_PATH || './data/app.sqlite',
    mysql: {
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: toInt('MYSQL_PORT', 3306),
      user: process.env.MYSQL_USER || 'xo_user',
      password: req('MYSQL_PASSWORD', 'Contrasena'),
      database: process.env.MYSQL_DATABASE || 'xo_db',
      connLimit: toInt('MYSQL_CONN_LIMIT', 10),
    },
  },
};

module.exports = config;
