const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function extractToken(req) {
  const headerToken = req.get('X-Admin-Token');
  if (headerToken) return headerToken;

  const auth = req.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : '';
}

function writeProtection(config) {
  return (req, res, next) => {
    if (!WRITE_METHODS.has(req.method)) {
      return next();
    }

    if (!config.REQUIRE_ADMIN_TOKEN) {
      return next();
    }

    if (!config.ADMIN_TOKEN) {
      return res.status(503).json({
        error: 'Write protection is enabled but ADMIN_TOKEN is not configured',
      });
    }

    const token = extractToken(req);
    if (token !== config.ADMIN_TOKEN) {
      return res.status(401).json({ error: 'Invalid or missing admin token' });
    }

    return next();
  };
}

module.exports = writeProtection;
