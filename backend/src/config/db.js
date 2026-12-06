/**
 * MySQL connection pool.
 *
 * A pool is used instead of a single connection because Express can handle
 * several requests at once; one shared connection would make them queue behind
 * each other. `mysql2/promise` gives us async/await instead of callbacks.
 *
 * The pool is created lazily by `getPool()` so importing this module (for
 * example in unit tests) does not open a socket.
 */

const mysql = require('mysql2/promise');
const env = require('./env');

let pool = null;

/** Create (or return) the process-wide pool. */
function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      // Return DATE/DATETIME columns as strings. The app never does date maths,
      // and strings serialise predictably to JSON.
      dateStrings: true,
      // MySQL 8 defaults new users to caching_sha2_password, which needs the
      // server's RSA public key on a non-TLS connection. Without this flag the
      // first connection after a server restart fails with "needs the server's
      // RSA public key". Allowing retrieval is acceptable for a localhost demo;
      // over TLS (the deployed case) the key exchange is already encrypted.
      allowPublicKeyRetrieval: true,
      // Managed MySQL providers require TLS. `rejectUnauthorized: true` means the
      // certificate is actually verified rather than merely encrypted — do not
      // relax this, or TLS stops protecting against a man-in-the-middle.
      ...(env.db.ssl ? { ssl: { rejectUnauthorized: true } } : {}),
    });
  }
  return pool;
}

/** Run a query and return just the rows. */
async function query(sql, params = []) {
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

/**
 * Verify the database is reachable and the expected table exists.
 * Called at startup so a misconfigured `.env` is obvious immediately.
 */
async function checkConnection() {
  const rows = await query('SELECT 1 AS ok');
  if (rows[0]?.ok !== 1) {
    throw new Error('Database health check returned an unexpected result.');
  }
  await query('SELECT 1 FROM students LIMIT 1');
}

/** Close the pool. Used by tests and on shutdown. */
async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { getPool, query, checkConnection, closePool };
