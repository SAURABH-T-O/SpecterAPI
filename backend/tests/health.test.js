const request = require('supertest');
const app = require('../src/app');

test('health endpoint returns healthy status', async () => {
  const res = await request(app).get('/health');
  expect(res.status).toBe(200);
  expect(res.body.data.status).toBe('ok');
});

test('private routes reject missing auth', async () => {
  const res = await request(app).get('/api/projects');
  expect(res.status).toBe(401);
});

test('validation errors do not echo submitted passwords', async () => {
  const marker = 'validation-secret-marker';
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email: 'invalid-email', password: marker });
  expect(res.status).toBe(400);
  expect(JSON.stringify(res.body)).not.toContain(marker);
  expect(res.body.error.details.every((issue) => !Object.hasOwn(issue, 'input'))).toBe(true);
});

test('expired JWTs are rejected on protected routes', async () => {
  const jwt = require('jsonwebtoken');
  const env = require('../src/config/env');
  const token = jwt.sign({ sub: '00000000-0000-4000-8000-000000000001' }, env.JWT_SECRET, {
    expiresIn: -1,
  });
  const res = await request(app)
    .get('/api/projects')
    .set('Authorization', `Bearer ${token}`);
  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('UNAUTHORIZED');
});

test('authentication rate limit rejects excess attempts', async () => {
  let last;
  for (let i = 0; i < 31; i++) {
    last = await request(app)
      .post('/api/auth/login')
      .send({ email: 'bad', password: 'invalid' });
  }
  expect(last.status).toBe(429);
});

test('monitoring ingestion has an independent request limit', async () => {
  let last;
  for (let i = 0; i < 121; i++) {
    last = await request(app).post('/api/monitoring/events').send({});
  }
  expect(last.status).toBe(429);
});
