const prisma = require('../config/database');

function score(days, threshold, volume, confidence) {
  const inactivity = Math.min(1, days / Math.max(threshold, 1));
  const historical = Math.min(1, Math.log10(Number(volume) + 1) / 4);
  const n = Math.round(100 * (0.55 * inactivity + 0.25 * historical + 0.2 * confidence));
  return {
    score: n,
    category: n >= 85 ? 'Critical' : n >= 65 ? 'High' : n >= 35 ? 'Medium' : 'Low',
  };
}

exports.recalculate = async (projectId) => {
  const [settings, endpoints, params] = await Promise.all([
    prisma.projectSettings.findUnique({ where: { projectId } }),
    prisma.endpoint.findMany({ where: { projectId }, include: { stats: true } }),
    prisma.parameter.findMany({
      where: { endpoint: { projectId } },
      include: { endpoint: true, stats: true },
    }),
  ]);

  if (!settings) {
    return;
  }

  const now = Date.now();

  for (const e of endpoints) {
    const last = e.lastSeenAt;
    const inactive = last
      ? Math.floor((now - last.getTime()) / 86400000)
      : Math.floor((now - e.firstSeenAt.getTime()) / 86400000);
    const historyDays = (now - e.firstSeenAt.getTime()) / 86400000;

    let status = 'active';
    if (historyDays < settings.minimumMonitoringDays) {
      status = 'insufficient_data';
    } else if (inactive >= settings.zombieInactivityDays) {
      status = 'potential_zombie';
    }

    await prisma.endpoint.update({
      where: { id: e.id },
      data: { status },
    });

    if (status === 'potential_zombie') {
      const risk = score(inactive, settings.zombieInactivityDays, e.totalRequests, 0.9);
      await prisma.detectionResult.create({
        data: {
          projectId,
          endpointId: e.id,
          kind: 'zombie',
          status,
          riskScore: risk.score,
          confidence: 0.9,
          evidence: {
            inactiveDays: inactive,
            thresholdDays: settings.zombieInactivityDays,
            historicalRequests: Number(e.totalRequests),
            riskCategory: risk.category,
          },
          recommendation:
            'Review clients, scheduled jobs, and external integrations before considering route removal.',
        },
      });
    }
  }

  for (const p of params) {
    const inactive = p.lastObservedAt
      ? Math.floor((now - p.lastObservedAt.getTime()) / 86400000)
      : 0;
    const history = (now - p.firstObservedAt.getTime()) / 86400000;
    const status =
      history < settings.minimumMonitoringDays
        ? 'insufficient_data'
        : inactive >= settings.ghostInactivityDays
          ? 'potential_ghost'
          : 'active';

    if (status === 'potential_ghost') {
      const risk = score(inactive, settings.ghostInactivityDays, p.totalObservations, 0.8);
      await prisma.detectionResult.create({
        data: {
          projectId,
          endpointId: p.endpointId,
          parameterId: p.id,
          kind: 'ghost',
          status,
          riskScore: risk.score,
          confidence: 0.8,
          evidence: {
            inactiveDays: inactive,
            thresholdDays: settings.ghostInactivityDays,
            observations: Number(p.totalObservations),
            location: p.location,
            riskCategory: risk.category,
          },
          recommendation:
            'Review server-side usage and all clients before considering this parameter obsolete.',
        },
      });
    }
  }
};
