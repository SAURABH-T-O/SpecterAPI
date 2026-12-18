const prisma = require('../config/database');

async function cleanup(now = new Date()) {
  const projects = await prisma.project.findMany({
    select: {
      id: true,
      settings: { select: { retentionDays: true } },
    },
  });

  let requestStats = 0;
  let parameterStats = 0;
  let batches = 0;

  for (const p of projects) {
    const days = p.settings?.retentionDays || 365;
    const cutoff = new Date(now.getTime() - days * 86400000);
    const [r, s, b] = await prisma.$transaction([
      prisma.requestStat.deleteMany({
        where: {
          endpoint: { projectId: p.id },
          bucket: { lt: cutoff },
        },
      }),
      prisma.parameterStat.deleteMany({
        where: {
          parameter: { endpoint: { projectId: p.id } },
          bucket: { lt: cutoff },
        },
      }),
      prisma.ingestedBatch.deleteMany({
        where: {
          projectId: p.id,
          receivedAt: { lt: cutoff },
        },
      }),
    ]);

    requestStats += r.count;
    parameterStats += s.count;
    batches += b.count;
  }

  return {
    requestStats,
    parameterStats,
    batches,
    projects: projects.length,
  };
}

module.exports = { cleanup };
