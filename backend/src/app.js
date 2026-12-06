/**
 * Express application.
 *
 * Kept separate from `server.js` so tests can import the app and drive it with
 * supertest without binding a port.
 */

const express = require('express');
const cors = require('cors');

const env = require('./config/env');
const healthRoutes = require('./routes/healthRoutes');
const studentRoutes = require('./routes/studentRoutes');
const notFoundHandler = require('./middleware/notFoundHandler');
const errorHandler = require('./middleware/errorHandler');
const readOnlyGuard = require('./middleware/readOnlyGuard');

const app = express();

// Trust the first proxy hop so `req.ip` is meaningful if this is ever deployed
// behind a reverse proxy. Harmless locally.
app.set('trust proxy', 1);

// Never advertise the framework version.
app.disable('x-powered-by');

/**
 * CORS restricted to an explicit allowlist.
 *
 * Requests with no Origin header (curl, Postman, server-to-server) are allowed:
 * CORS is a browser mechanism, and blocking non-browser clients here would only
 * break the Postman collection without adding any safety.
 *
 * A disallowed origin gets an explicit 403 with a JSON body rather than a
 * silently missing header, so a misconfigured frontend is obvious.
 */
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !env.corsOrigins.includes(origin)) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'ORIGIN_NOT_ALLOWED',
        message: `Origin ${origin} is not allowed. Add it to CORS_ORIGIN in .env.`,
      },
    });
  }
  return next();
});

app.use(
  cors({
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
  })
);

// Cap the body size: a student record is a few hundred bytes, so 10kb is
// generous and stops a large POST from being buffered in memory.
app.use(express.json({ limit: '10kb' }));

// One-line request log. Enough to follow a Postman session, no body logging
// (which would put student emails in the console).
app.use((req, res, next) => {
  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms.toFixed(1)}ms)`);
  });
  next();
});

// A short index so hitting the root in a browser explains what this is.
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    name: 'Student Management API',
    version: '1.0.0',
    readOnly: env.readOnly,
    endpoints: env.readOnly
      ? [
          'GET    /api/health',
          'GET    /api/students',
          'GET    /api/students?search=<term>',
          'GET    /api/students/:id',
          '(writes disabled: this deployment is read-only)',
        ]
      : [
          'GET    /api/health',
          'GET    /api/students',
          'GET    /api/students?search=<term>',
          'GET    /api/students/:id',
          'POST   /api/students',
          'PUT    /api/students/:id',
          'DELETE /api/students/:id',
        ],
    documentation: 'See README.md and docs/API_REFERENCE.md',
  });
});

app.use('/api/health', healthRoutes);

// Placed before the student routes so a blocked write never reaches a controller
// and never touches the database.
app.use('/api/students', readOnlyGuard(env.readOnly), studentRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
