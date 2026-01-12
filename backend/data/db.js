const mysql = require('./mysql'); 

function prepare(sql) {
  return {
    get(params) { return mysql.get(sql, params); },
    all(params) { return mysql.all(sql, params); },
    run(params) { return mysql.run(sql, params); },
  };
}
function exec(sql) { return mysql.run(sql); }

const api = {
  get: mysql.get,
  all: mysql.all,
  run: mysql.run,
  pool: mysql.pool,
  prepare,
  exec,
};

api.db = api;
module.exports = api;
module.exports.db = api;
module.exports.default = api;
