/**
 * 404 for unknown routes.
 *
 * Without this, Express returns its default HTML error page, which looks
 * nothing like the JSON every other endpoint returns.
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `No route matches ${req.method} ${req.originalUrl}.`,
    },
  });
}

module.exports = notFoundHandler;
