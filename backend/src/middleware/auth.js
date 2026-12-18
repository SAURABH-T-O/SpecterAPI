const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/database');
const { fail } = require('../utils/response');

exports.requireAuth = async (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) {
      return fail(res, 401, 'UNAUTHORIZED', 'Authentication required');
    }

    const claims = jwt.verify(token, env.JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { id: claims.sub },
      select: { id: true, email: true },
    });
    if (!user) {
      return fail(res, 401, 'UNAUTHORIZED', 'Invalid session');
    }

    req.user = user;
    next();
  } catch (e) {
    return fail(res, 401, 'UNAUTHORIZED', 'Invalid or expired token');
  }
};

exports.requireProject = async (req, res, next) => {
  const project = await prisma.project.findFirst({
    where: { id: req.params.projectId, ownerId: req.user.id },
  });
  if (!project) {
    return fail(res, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  req.project = project;
  next();
};

exports.requireApiKey = async (req, res, next) => {
  try {
    const key =
      (req.headers.authorization || '').replace(/^Bearer\s+/i, '') ||
      req.headers['x-specter-api-key'];
    if (!key || !key.startsWith('sp_live_')) {
      return fail(res, 401, 'INVALID_API_KEY', 'A valid SpecterAPI key is required');
    }

    const apiKey = await prisma.apiKey.findUnique({
      where: { keyHash: require('../utils/keys').hashKey(key) },
      include: {
        project: {
          include: { settings: true },
        },
      },
    });
    if (!apiKey || apiKey.revokedAt || !apiKey.project.settings?.monitoringEnabled) {
      return fail(
        res,
        401,
        'INVALID_API_KEY',
        'API key is invalid, revoked, or monitoring is disabled'
      );
    }

    req.apiKey = apiKey;
    req.project = apiKey.project;
    prisma.apiKey
      .update({
        where: { id: apiKey.id },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => {});

    next();
  } catch (e) {
    next(e);
  }
};
