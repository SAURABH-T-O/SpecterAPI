const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');
const { hashKey } = require('../src/utils/keys');
const { cleanup } = require('../src/services/retention');

describe('PostgreSQL platform integration', () => {
  let token;
  let project;
  let key;
  let email;
  let otherToken;
  let otherEmail;

  beforeAll(async () => {
    await prisma.$connect();
    email = `phase1-${Date.now()}@example.test`;
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ email, password: 'Strong-Test-Password-42' });
    if (reg.status !== 201) {
      throw new Error(`registration failed (${reg.status}): ${JSON.stringify(reg.body)}`);
    }
    token = reg.body.data.token;

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'Strong-Test-Password-42' });
    if (login.status !== 200) {
      throw new Error(`login failed (${login.status}): ${JSON.stringify(login.body)}`);
    }

    const created = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Integration API', environment: 'development' });
    if (created.status !== 201) {
      throw new Error(`project creation failed (${created.status}): ${JSON.stringify(created.body)}`);
    }
    project = created.body.data.project;
    key = created.body.data.apiKey;

    otherEmail = `phase1-owner-${Date.now()}@example.test`;
    const other = await request(app)
      .post('/api/auth/register')
      .send({ email: otherEmail, password: 'Strong-Test-Password-42' });
    if (other.status !== 201) {
      throw new Error(`secondary registration failed (${other.status}): ${JSON.stringify(other.body)}`);
    }
    otherToken = other.body.data.token;
  });

  afterAll(async () => {
    if (project) {
      await prisma.project.deleteMany({ where: { id: project.id } });
    }
    if (email) {
      await prisma.user.deleteMany({ where: { email } });
    }
    if (otherEmail) {
      await prisma.user.deleteMany({ where: { email: otherEmail } });
    }
    await prisma.$disconnect();
  });

  test('project key is stored only as hash and ownership is enforced', async () => {
    const row = await prisma.apiKey.findFirst({ where: { projectId: project.id } });
    expect(row.keyHash).toBe(hashKey(key));
    expect(row.keyHash).not.toBe(key);

    const denied = await request(app)
      .get(`/api/projects/${project.id}`)
      .set('Authorization', 'Bearer invalid');
    expect(denied.status).toBe(401);
  });

  test('discovery, ingestion, duplicate idempotency, and analytics use persisted records', async () => {
    const auth = { Authorization: `Bearer ${key}` };
    const batch = 'a82e4aa6-5277-4651-a721-491486c67c73';

    const discovered = await request(app)
      .post('/api/monitoring/endpoints/discovery')
      .set(auth)
      .send({
        batchId: 'b82e4aa6-5277-4651-a721-491486c67c73',
        endpoints: [{ method: 'GET', path: '/integration/users/:param' }],
      });
    if (discovered.status !== 200) {
      throw new Error(`discovery failed (${discovered.status}): ${JSON.stringify(discovered.body)}`);
    }

    const payload = {
      batchId: batch,
      events: [
        {
          method: 'GET',
          path: '/integration/users/:param',
          count: 2,
          timestamp: new Date().toISOString(),
          responseTimeMs: 25,
          statusCode: 500,
          parameters: [{ name: 'page', location: 'query' }],
        },
      ],
    };

    expect(
      (await request(app).post('/api/monitoring/events').set(auth).send(payload)).body.data
        .duplicate
    ).toBe(false);
    expect(
      (await request(app).post('/api/monitoring/events').set(auth).send(payload)).body.data
        .duplicate
    ).toBe(true);

    const id = project.id;
    const jwtAuth = { Authorization: `Bearer ${token}` };

    const overview = await request(app)
      .get(`/api/projects/${id}/analytics/overview`)
      .set(jwtAuth);
    if (overview.status !== 200) {
      throw new Error(`overview failed (${overview.status}): ${JSON.stringify(overview.body)}`);
    }
    expect(overview.body.data.totalRequests).toBe(2);

    const trends = await request(app)
      .get(`/api/projects/${id}/analytics/traffic`)
      .set(jwtAuth);
    expect(trends.body.data.summary.errorRate).toBe(1);

    const list = await request(app).get(`/api/projects/${id}/endpoints`).set(jwtAuth);
    expect(list.body.data.total).toBe(1);

    const endpoint = list.body.data.items[0];
    const detail = await request(app)
      .get(`/api/projects/${id}/analytics/endpoints/${endpoint.id}`)
      .set(jwtAuth);
    if (detail.status !== 200) {
      throw new Error(`endpoint detail failed (${detail.status}): ${JSON.stringify(detail.body)}`);
    }
    expect(detail.body.data.totalRequests).toBe(2);

    const codes = await request(app)
      .get(`/api/projects/${id}/analytics/status-codes`)
      .set(jwtAuth);
    expect(codes.body.data.statusCodes).toContainEqual({ statusCode: 500, count: 2 });
  });

  test('hourly traffic is rejected while persisted data is daily', async () => {
    const response = await request(app)
      .get(`/api/projects/${project.id}/analytics/traffic?granularity=hour`)
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('UNSUPPORTED_GRANULARITY');
  });

  test('concurrent duplicates are acknowledged idempotently', async () => {
    const auth = { Authorization: `Bearer ${key}` };
    const payload = {
      batchId: 'd82e4aa6-5277-4651-a721-491486c67c73',
      events: Array.from({ length: 40 }, (_, i) => ({
        method: 'GET',
        path: `/concurrent/${i}`,
        count: 1,
        timestamp: new Date().toISOString(),
        responseTimeMs: 5,
        statusCode: 200,
        parameters: [],
      })),
    };
    const [a, b] = await Promise.all([
      request(app).post('/api/monitoring/events').set(auth).send(payload),
      request(app).post('/api/monitoring/events').set(auth).send(payload),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect([a.body.data.duplicate, b.body.data.duplicate].sort()).toEqual([false, true]);
  });

  test('concurrent batches preserve endpoint totals and status-code counts', async () => {
    const auth = { Authorization: `Bearer ${key}` };
    const timestamp = new Date().toISOString();
    const batches = Array.from({ length: 40 }, (_, i) =>
      request(app)
        .post('/api/monitoring/events')
        .set(auth)
        .send({
          batchId: require('node:crypto').randomUUID(),
          events: [
            {
              method: 'GET',
              path: '/concurrent/status-codes',
              count: 1,
              timestamp,
              responseTimeMs: i,
              statusCode: i % 2 ? 500 : 200,
              parameters: [],
            },
          ],
        })
    );
    const responses = await Promise.all(batches);
    expect(responses.every((response) => response.status === 200)).toBe(true);

    const list = await request(app)
      .get(`/api/projects/${project.id}/endpoints`)
      .set('Authorization', `Bearer ${token}`);
    const endpoint = list.body.data.items.find(
      (row) => row.path === '/concurrent/status-codes'
    );
    const detail = await request(app)
      .get(`/api/projects/${project.id}/analytics/endpoints/${endpoint.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(endpoint.totalRequests).toBe(40);
    expect(detail.body.data.statusCodes).toContainEqual({ statusCode: 200, count: 20 });
    expect(detail.body.data.statusCodes).toContainEqual({ statusCode: 500, count: 20 });
  });

  test('discovery and ingestion can create the same endpoint concurrently', async () => {
    const apiAuth = { Authorization: `Bearer ${key}` };
    const route = { method: 'POST', path: '/concurrent/discovery-race' };
    const [discovery, ingestion] = await Promise.all([
      request(app)
        .post('/api/monitoring/endpoints/discovery')
        .set(apiAuth)
        .send({ endpoints: [route] }),
      request(app)
        .post('/api/monitoring/events')
        .set(apiAuth)
        .send({
          batchId: require('node:crypto').randomUUID(),
          events: [
            {
              ...route,
              count: 1,
              timestamp: new Date().toISOString(),
              responseTimeMs: 7,
              statusCode: 201,
              parameters: [],
            },
          ],
        }),
    ]);
    expect(discovery.status).toBe(200);
    expect(ingestion.status).toBe(200);

    const rows = await prisma.endpoint.findMany({
      where: { projectId: project.id, method: route.method, path: route.path },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].totalRequests).toBe(1n);
  });

  test('BigInt endpoint fields serialize from every endpoint response', async () => {
    const auth = { Authorization: `Bearer ${token}` };
    const list = await request(app)
      .get(`/api/projects/${project.id}/analytics/endpoints?limit=10`)
      .set(auth);
    expect(list.status).toBe(200);
    expect(typeof list.body.data.items[0].totalRequests).toBe('number');

    const detail = await request(app)
      .get(`/api/projects/${project.id}/endpoints/${list.body.data.items[0].id}`)
      .set(auth);
    expect(detail.status).toBe(200);
    expect(typeof detail.body.data.endpoint.totalRequests).toBe('number');
  });

  test('revoked project API keys stop authenticating ingestion', async () => {
    const auth = { Authorization: `Bearer ${token}` };
    const created = await request(app)
      .post(`/api/projects/${project.id}/keys`)
      .set(auth)
      .send({ name: 'revoke-check' });
    expect(created.status).toBe(201);

    const keyList = await request(app).get(`/api/projects/${project.id}/keys`).set(auth);
    const keyMeta = keyList.body.data.keys.find((row) => row.name === 'revoke-check');
    const revoked = await request(app)
      .delete(`/api/projects/${project.id}/keys/${keyMeta.id}`)
      .set(auth);
    expect(revoked.status).toBe(200);

    const ingest = await request(app)
      .post('/api/monitoring/events')
      .set('Authorization', `Bearer ${created.body.data.apiKey}`)
      .send({ batchId: 'f82e4aa6-5277-4651-a721-491486c67c73', events: [] });
    expect(ingest.status).toBe(401);
  });

  test('status-code breakdown follows the requested analytics range', async () => {
    const auth = { Authorization: `Bearer ${key}` };
    const oldTime = new Date(Date.now() - 60 * 86400000);
    const payload = {
      batchId: '182e4aa6-5277-4651-a721-491486c67c73',
      events: [
        {
          method: 'GET',
          path: '/integration/old',
          count: 1,
          timestamp: oldTime.toISOString(),
          responseTimeMs: 5,
          statusCode: 418,
          parameters: [{ name: 'oldFlag', location: 'query' }],
        },
      ],
    };
    const ingested = await request(app).post('/api/monitoring/events').set(auth).send(payload);
    expect(ingested.status).toBe(200);

    const defaultRange = await request(app)
      .get(`/api/projects/${project.id}/analytics/status-codes`)
      .set('Authorization', `Bearer ${token}`);
    expect(defaultRange.body.data.statusCodes.some((code) => code.statusCode === 418)).toBe(false);

    const bucketStart = new Date(oldTime);
    bucketStart.setUTCHours(0, 0, 0, 0);
    const from = bucketStart.toISOString();
    const to = new Date(bucketStart.getTime() + 86400000 - 1).toISOString();

    const historical = await request(app)
      .get(
        `/api/projects/${project.id}/analytics/status-codes?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      )
      .set('Authorization', `Bearer ${token}`);
    expect(historical.body.data.statusCodes).toContainEqual({ statusCode: 418, count: 1 });
  });

  test('every project-specific route family enforces project ownership', async () => {
    const root = `/api/projects/${project.id}`;
    const requests = [
      ['get', root],
      ['put', root],
      ['delete', root],
      ['get', `${root}/keys`],
      ['post', `${root}/keys`],
      ['delete', `${root}/keys/not-owned`],
      ['post', `${root}/keys/not-owned/regenerate`],
      ['get', `${root}/endpoints`],
      ['get', `${root}/endpoints/not-owned`],
      ['get', `${root}/endpoints/not-owned/history`],
      ['get', `${root}/analytics/overview`],
      ['get', `${root}/analytics/traffic`],
      ['get', `${root}/analytics/endpoints`],
      ['get', `${root}/analytics/endpoints/not-owned`],
      ['get', `${root}/analytics/status-codes`],
      ['get', `${root}/detections`],
      ['get', `${root}/detections/zombies`],
      ['get', `${root}/detections/ghosts`],
      ['get', `${root}/settings`],
      ['put', `${root}/settings`],
    ];

    for (const [method, path] of requests) {
      const result = await request(app)
        [method](path)
        .set('Authorization', `Bearer ${otherToken}`)
        .send(method === 'post' || method === 'put' ? {} : undefined);
      expect(result.status).toBe(404);
    }

    const secondUsersProjects = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(secondUsersProjects.body.data.projects).toEqual([]);
  });

  test('retention cleanup removes expired PostgreSQL aggregates and parameter stats', async () => {
    await prisma.projectSettings.update({
      where: { projectId: project.id },
      data: { retentionDays: 30 },
    });

    const cutoff = new Date(Date.now() - 30 * 86400000);
    const beforeRequestStats = await prisma.requestStat.count({
      where: { endpoint: { projectId: project.id }, bucket: { lt: cutoff } },
    });
    const beforeParameterStats = await prisma.parameterStat.count({
      where: { parameter: { endpoint: { projectId: project.id } }, bucket: { lt: cutoff } },
    });
    expect(beforeRequestStats).toBeGreaterThan(0);
    expect(beforeParameterStats).toBeGreaterThan(0);

    const result = await cleanup();
    expect(result.requestStats).toBe(beforeRequestStats);
    expect(result.parameterStats).toBe(beforeParameterStats);

    expect(
      await prisma.requestStat.count({
        where: { endpoint: { projectId: project.id }, bucket: { lt: cutoff } },
      })
    ).toBe(0);
    expect(
      await prisma.parameterStat.count({
        where: { parameter: { endpoint: { projectId: project.id } }, bucket: { lt: cutoff } },
      })
    ).toBe(0);
  });
});
