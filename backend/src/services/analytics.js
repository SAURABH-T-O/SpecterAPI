const prisma = require('../config/database');

const DAY = 86400000;

function range(query, now = new Date()) {
  const to = query.to ? new Date(query.to) : now;
  const from = query.from ? new Date(query.from) : new Date(to.getTime() - 30 * DAY);
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) {
    throw Object.assign(new Error('Invalid date range'), {
      status: 400,
      code: 'INVALID_DATE_RANGE',
    });
  }
  return { from, to };
}

function summarize(rows) {
  let requests = 0;
  let weighted = 0;
  const codes = {};

  for (const r of rows) {
    requests += r.requestCount;
    weighted += (r.avgResponseMs || 0) * r.requestCount;
    for (const [code, count] of Object.entries(r.statusCodes || {})) {
      codes[code] = (codes[code] || 0) + count;
    }
  }

  const errors = Object.entries(codes)
    .filter(([code]) => Number(code) >= 500)
    .reduce((a, [, n]) => a + n, 0);

  return {
    requests,
    averageResponseMs: requests ? weighted / requests : null,
    errorCount: errors,
    errorRate: requests ? errors / requests : 0,
    statusCodes: Object.entries(codes)
      .map(([statusCode, count]) => ({
        statusCode: Number(statusCode),
        count,
      }))
      .sort((a, b) => a.statusCode - b.statusCode),
  };
}

async function traffic(projectId, query = {}) {
  const { from, to } = range(query);
  const granularity = query.granularity === 'hour' ? 'hour' : 'day';
  const rows = await prisma.requestStat.findMany({
    where: {
      endpoint: { projectId },
      bucket: { gte: from, lte: to },
    },
    orderBy: { bucket: 'asc' },
    select: {
      bucket: true,
      requestCount: true,
      avgResponseMs: true,
      statusCodes: true,
    },
  });

  const groups = new Map();
  for (const row of rows) {
    const date = new Date(row.bucket);
    if (granularity === 'hour') {
      date.setUTCMinutes(0, 0, 0);
    } else {
      date.setUTCHours(0, 0, 0, 0);
    }

    const key = date.toISOString();
    const prior = groups.get(key) || {
      bucket: date,
      requestCount: 0,
      avgResponseMs: null,
      statusCodes: {},
      weighted: 0,
    };
    prior.requestCount += row.requestCount;
    prior.weighted += (row.avgResponseMs || 0) * row.requestCount;
    for (const [code, count] of Object.entries(row.statusCodes || {})) {
      prior.statusCodes[code] = (prior.statusCodes[code] || 0) + count;
    }
    groups.set(key, prior);
  }

  const series = [...groups.values()].map((r) => ({
    bucket: r.bucket,
    requests: r.requestCount,
    averageResponseMs: r.requestCount ? r.weighted / r.requestCount : null,
    statusCodes: r.statusCodes,
  }));

  return {
    from,
    to,
    granularity,
    summary: summarize(rows),
    series,
  };
}

async function projectOverview(ownerId, query = {}) {
  const projects = await prisma.project.findMany({
    where: { ownerId },
    select: { id: true },
  });
  const ids = projects.map((p) => p.id);

  if (!ids.length) {
    return {
      projectCount: 0,
      totalEndpoints: 0,
      activeEndpoints: 0,
      potentialZombies: 0,
      potentialGhosts: 0,
      totalRequests: 0,
      errorRate: 0,
      lastActivityAt: null,
    };
  }

  const [
    totalEndpoints,
    activeEndpoints,
    potentialZombies,
    potentialGhosts,
    stats,
    last,
  ] = await Promise.all([
    prisma.endpoint.count({ where: { projectId: { in: ids } } }),
    prisma.endpoint.count({ where: { projectId: { in: ids }, status: 'active' } }),
    prisma.detectionResult.count({
      where: { projectId: { in: ids }, kind: 'zombie', status: 'potential_zombie' },
    }),
    prisma.detectionResult.count({
      where: { projectId: { in: ids }, kind: 'ghost', status: 'potential_ghost' },
    }),
    prisma.requestStat.findMany({
      where: {
        endpoint: { projectId: { in: ids } },
        bucket: { gte: range(query).from, lte: range(query).to },
      },
      select: {
        requestCount: true,
        avgResponseMs: true,
        statusCodes: true,
      },
    }),
    prisma.project.findFirst({
      where: { ownerId },
      orderBy: { lastActivityAt: 'desc' },
      select: { lastActivityAt: true },
    }),
  ]);

  const summary = summarize(stats);
  return {
    projectCount: ids.length,
    totalEndpoints,
    activeEndpoints,
    potentialZombies,
    potentialGhosts,
    totalRequests: summary.requests,
    errorRate: summary.errorRate,
    statusCodes: summary.statusCodes,
    lastActivityAt: last?.lastActivityAt || null,
  };
}

async function endpointAnalytics(projectId, endpointId, query = {}) {
  const { from, to } = range(query);
  const endpoint = await prisma.endpoint.findFirst({
    where: { id: endpointId, projectId },
    include: {
      stats: {
        where: { bucket: { gte: from, lte: to } },
        orderBy: { bucket: 'asc' },
      },
      detections: {
        orderBy: { calculatedAt: 'desc' },
        take: 1,
      },
    },
  });

  if (!endpoint) {
    return null;
  }

  const summary = summarize(endpoint.stats);
  return {
    id: endpoint.id,
    method: endpoint.method,
    path: endpoint.path,
    status: endpoint.status,
    totalRequests: summary.requests,
    lastSeenAt: endpoint.lastSeenAt,
    averageResponseMs: summary.averageResponseMs,
    errorRate: summary.errorRate,
    statusCodes: summary.statusCodes,
    traffic: endpoint.stats.map((x) => ({
      bucket: x.bucket,
      requests: x.requestCount,
      averageResponseMs: x.avgResponseMs,
      statusCodes: x.statusCodes,
    })),
    detection: endpoint.detections[0] || null,
    percentiles: {
      median: null,
      p95: null,
      p99: null,
      note: 'Percentiles require raw latency samples or a persisted latency histogram; current daily aggregates cannot provide exact quantiles.',
    },
  };
}

module.exports = {
  range,
  summarize,
  traffic,
  projectOverview,
  endpointAnalytics,
};
