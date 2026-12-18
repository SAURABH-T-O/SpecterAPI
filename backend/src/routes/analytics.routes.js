const express = require('express');
const prisma = require('../config/database');
const { requireAuth, requireProject } = require('../middleware/auth');
const { ok, fail } = require('../utils/response');
const analytics = require('../services/analytics');

const router = express.Router();
const wrap = (f) => (q, s, n) => Promise.resolve(f(q, s)).catch(n);

router.use(requireAuth);

router.get(
  '/overview',
  wrap(async (q, s) => ok(s, await analytics.projectOverview(q.user.id, q.query)))
);

router.get(
  '/projects/:projectId/analytics/traffic',
  requireProject,
  wrap(async (q, s) => {
    if (q.query.granularity === 'hour') {
      return fail(
        s,
        400,
        'UNSUPPORTED_GRANULARITY',
        'Hourly traffic is unavailable; request daily aggregates'
      );
    }
    ok(s, await analytics.traffic(q.project.id, q.query));
  })
);

router.get(
  '/projects/:projectId/analytics/endpoints',
  requireProject,
  wrap(async (q, s) => {
    const page = Math.max(1, Number(q.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(q.query.limit) || 25));
    const where = {
      projectId: q.project.id,
      ...(q.query.method ? { method: String(q.query.method).toUpperCase() } : {}),
      ...(q.query.status ? { status: String(q.query.status) } : {}),
    };
    const sortField = ['path', 'method', 'totalRequests', 'lastSeenAt', 'avgResponseMs'].includes(
      q.query.sort
    )
      ? q.query.sort
      : 'lastSeenAt';
    const [items, total] = await Promise.all([
      prisma.endpoint.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: {
          [sortField]: q.query.direction === 'asc' ? 'asc' : 'desc',
        },
      }),
      prisma.endpoint.count({ where }),
    ]);

    ok(s, { items, total, page, limit });
  })
);

router.get(
  '/projects/:projectId/analytics/endpoints/:endpointId',
  requireProject,
  wrap(async (q, s) => {
    const data = await analytics.endpointAnalytics(
      q.project.id,
      q.params.endpointId,
      q.query
    );
    data ? ok(s, data) : fail(s, 404, 'ENDPOINT_NOT_FOUND', 'Endpoint not found');
  })
);

router.get(
  '/projects/:projectId/analytics/status-codes',
  requireProject,
  wrap(async (q, s) => {
    const { from, to } = analytics.range(q.query);
    const stats = await prisma.requestStat.findMany({
      where: {
        endpoint: { projectId: q.project.id },
        bucket: { gte: from, lte: to },
      },
      select: { statusCodes: true },
    });

    const codes = {};
    for (const row of stats) {
      for (const [code, n] of Object.entries(row.statusCodes || {})) {
        codes[code] = (codes[code] || 0) + n;
      }
    }

    ok(s, {
      statusCodes: Object.entries(codes).map(([statusCode, count]) => ({
        statusCode: Number(statusCode),
        count,
      })),
    });
  })
);

module.exports = router;
