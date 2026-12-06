/**
 * Read-only mode.
 *
 * The deployed demo is public and has no authentication, so an open write API
 * would let anyone — or any bot that scans for one — delete every record. Rather
 * than deleting the write routes, this middleware refuses them when
 * `READ_ONLY=true`, so the same codebase serves:
 *
 *   - local development with full CRUD (`READ_ONLY=false`, the default)
 *   - a public demo where writes are visible but disabled (`READ_ONLY=true`)
 *
 * It runs *before* the route handlers, so a blocked write never touches the
 * database. The routes still exist and still answer `OPTIONS` (so CORS preflight
 * succeeds and the browser can read the real error instead of a network failure).
 *
 * Why 403 and not 404: a 404 would suggest the endpoint does not exist, which is
 * misleading when the README documents it. 403 with a clear message says "this is
 * deliberately disabled here", which is the truth.
 */

const READ_ONLY_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * @param {boolean} enabled true to block all write methods
 */
function readOnlyGuard(enabled) {
  return function guard(req, res, next) {
    if (!enabled) return next();

    // CORS preflight must be answered normally, or the browser reports a
    // generic network error instead of the explanation below.
    if (req.method === 'OPTIONS') return next();

    if (!READ_ONLY_METHODS.has(req.method)) return next();

    return res.status(403).json({
      success: false,
      error: {
        code: 'READ_ONLY',
        message:
          'This is a read-only demo. Create, edit and delete are disabled so the ' +
          'sample data cannot be changed by visitors. The full version runs locally.',
      },
    });
  };
}

module.exports = readOnlyGuard;
