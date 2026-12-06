/**
 * Health controller.
 *
 * The database is checked on every call rather than cached, because the whole
 * point of a health endpoint is to answer "is it working *now*". A failure is
 * reported as 503 with a generic message — no driver text, no credentials.
 */

const { count } = require('../models/studentModel');
const env = require('../config/env');

async function health(req, res) {
  try {
    const students = await count();
    res.status(200).json({
      success: true,
      status: 'ok',
      database: 'connected',
      // Lets a client discover that writes are disabled before it offers a form
      // that would fail. The frontend reads this on load.
      readOnly: env.readOnly,
      students,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      success: false,
      status: 'degraded',
      database: 'unreachable',
      message: 'The API is running but cannot reach the database.',
    });
  }
}

module.exports = { health };
