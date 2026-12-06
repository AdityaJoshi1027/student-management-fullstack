/**
 * Environment configuration.
 *
 * Every value the app needs from outside is read here, once, and validated at
 * startup. If something required is missing the process exits immediately with
 * a readable message instead of failing later on the first request.
 *
 * Nothing in this file is a secret: the real values live in `.env`, which is
 * git-ignored. `.env.example` documents the shape.
 */

const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

/** Read an environment variable, falling back to a default for local dev. */
function read(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') {
    if (fallback !== undefined) return fallback;
    throw new Error(
      `Missing required environment variable ${name}. ` +
        'Copy .env.example to .env and fill it in.'
    );
  }
  return value;
}

/** Parse a port number, rejecting values MySQL/Node cannot bind. */
function readPort(name, fallback) {
  const raw = read(name, String(fallback));
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be a whole number between 1 and 65535 (got "${raw}").`);
  }
  return port;
}

/**
 * CORS is limited to a comma-separated allowlist rather than `*`. A student
 * demo only ever needs the local Vite dev server and preview server.
 */
function readOrigins() {
  return read('CORS_ORIGIN', 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Whether to connect to MySQL over TLS.
 *
 * Managed MySQL providers (TiDB Cloud, PlanetScale, Aiven, Railway's public
 * endpoint) require TLS and will refuse a plain connection. A local MySQL on
 * `localhost` usually has no certificate, so TLS defaults to off.
 */
function readBoolean(name, fallback) {
  const raw = read(name, fallback ? 'true' : 'false').toLowerCase();
  if (['true', '1', 'yes'].includes(raw)) return true;
  if (['false', '0', 'no'].includes(raw)) return false;
  throw new Error(`${name} must be true or false (got "${raw}").`);
}

const env = {
  nodeEnv: read('NODE_ENV', 'development'),
  port: readPort('PORT', 3000),

  /**
   * Block POST/PUT/PATCH/DELETE entirely.
   *
   * Off by default so local development keeps full CRUD. The deployed demo sets
   * `READ_ONLY=true` so visitors can browse but cannot modify the sample data.
   */
  readOnly: readBoolean('READ_ONLY', false),

  db: {
    host: read('DB_HOST', 'localhost'),
    port: readPort('DB_PORT', 3306),
    user: read('DB_USER'),
    password: read('DB_PASSWORD'),
    database: read('DB_NAME'),
    ssl: readBoolean('DB_SSL', false),
  },

  corsOrigins: readOrigins(),
};

module.exports = env;
