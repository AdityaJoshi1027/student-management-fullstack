/**
 * Central error handler.
 *
 * Every error the client sees is shaped here, which is what guarantees no SQL
 * text, stack trace or database credential can leak through a response.
 *
 * In development the stack is logged to the server console only.
 */

const { AppError } = require('../utils/errors');
const env = require('../config/env');

/** Errors that mean "the client sent something we could not parse". */
function isBodyParseError(err) {
  return err.type === 'entity.parse.failed' || err instanceof SyntaxError;
}

// eslint-disable-next-line no-unused-vars -- Express identifies error middleware by arity (4 args).
function errorHandler(err, req, res, next) {
  // Malformed JSON body -> 400, not 500.
  if (isBodyParseError(err)) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'The request body is not valid JSON.',
      },
    });
  }

  // A body larger than the configured limit.
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' },
    });
  }

  if (err instanceof AppError) {
    const body = {
      success: false,
      error: { code: err.code, message: err.message },
    };
    if (err.details) body.error.details = err.details;
    return res.status(err.status).json(body);
  }

  // Anything unrecognised is a genuine bug. Log it, but tell the client nothing.
  console.error('[api] Unhandled error:', err);
  if (env.nodeEnv !== 'production' && err.stack) {
    console.error(err.stack);
  }

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong on the server. Please try again.',
    },
  });
}

module.exports = errorHandler;
