const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/database');
const cron = require('node-cron');
const { recalculate } = require('./services/detection');
const { cleanup } = require('./services/retention');

let detectionRunning = false;
let cleanupRunning = false;

cron.schedule('17 * * * *', async () => {
  if (detectionRunning) {
    return;
  }
  detectionRunning = true;
  try {
    const projects = await prisma.project.findMany({
      where: { settings: { is: { monitoringEnabled: true } } },
      select: { id: true },
    });
    for (const p of projects) {
      await recalculate(p.id);
    }
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', job: 'detection', message: e.message }));
  } finally {
    detectionRunning = false;
  }
});

cron.schedule('43 3 * * *', async () => {
  if (cleanupRunning) {
    return;
  }
  cleanupRunning = true;
  try {
    const result = await cleanup();
    console.log(JSON.stringify({ level: 'info', job: 'retention', ...result }));
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', job: 'retention', message: e.message }));
  } finally {
    cleanupRunning = false;
  }
});

const server = app.listen(env.PORT, () =>
  console.log(JSON.stringify({ level: 'info', message: 'SpecterAPI API listening', port: env.PORT }))
);

async function stop() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
