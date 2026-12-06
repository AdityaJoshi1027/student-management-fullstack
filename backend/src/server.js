/**
 * Entry point.
 *
 * Verifies the database before binding the port, so a bad `.env` or a stopped
 * MySQL fails loudly at startup instead of on the first request.
 */

const app = require('./app');
const env = require('./config/env');
const { checkConnection, closePool } = require('./config/db');

async function start() {
  try {
    await checkConnection();
    console.log(`[api] Database "${env.db.database}" is reachable.`);
  } catch (error) {
    console.error('[api] Could not reach the database.');
    console.error(`      ${error.message}`);
    console.error('      Check .env, confirm MySQL is running, and run schema.sql.');
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    console.log(`[api] Listening on http://localhost:${env.port}`);
    console.log(`[api] Allowed origins: ${env.corsOrigins.join(', ')}`);
  });

  // A port clash is the most common startup mistake, so say so plainly instead
  // of letting Node print an unhandled 'error' stack trace.
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`[api] Port ${env.port} is already in use.`);
      console.error('      Stop the other process, or set a different PORT in .env.');
    } else {
      console.error('[api] Server error:', error.message);
    }
    process.exit(1);
  });

  /** Close the server and pool cleanly on Ctrl+C / a hosting platform signal. */
  async function shutdown(signal) {
    console.log(`\n[api] ${signal} received, shutting down.`);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
    // Do not hang forever if a connection refuses to drain.
    setTimeout(() => process.exit(1), 5000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
