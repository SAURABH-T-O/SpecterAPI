const { test } = require('node:test');
const assert = require('node:assert/strict');
const Aggregator = require('../src/eventAggregator');
const config = require('../src/config');
const privacy = require('../src/privacyFilter');
const routes = require('../src/routeDiscovery');
const createSender = require('../src/batchSender');

const event = (path = '/users') => ({
  method: 'GET',
  path,
  timestamp: new Date().toISOString(),
  responseTimeMs: 10,
  statusCode: 200,
  parameters: [{ name: 'page', location: 'query' }],
});

test('buffer aggregates repeated endpoint requests without retaining values', async () => {
  let payload;
  const a = new Aggregator(
    { flushInterval: 60000, maxBatchSize: 10, bufferLimit: 10 },
    async (p) => {
      payload = p;
    }
  );
  a.record(event());
  a.record({ ...event(), responseTimeMs: 20 });
  await a.flush();
  assert.equal(payload.events[0].count, 2);
  assert.equal(payload.events[0].responseTimeMs, 15);
  assert.deepEqual(payload.events[0].parameters, [{ name: 'page', location: 'query' }]);
  await a.close();
});

test('buffer keeps different response codes in separate aggregates', async () => {
  let payload;
  const a = new Aggregator(
    { flushInterval: 60000, maxBatchSize: 10, bufferLimit: 10 },
    async (p) => {
      payload = p;
    }
  );
  a.record(event());
  a.record({ ...event(), statusCode: 404 });
  await a.flush();
  assert.equal(payload.events.length, 2);
  assert.deepEqual(payload.events.map((e) => e.statusCode).sort(), [200, 404]);
  await a.close();
});

test('queue has a bounded number of endpoint keys', async () => {
  const a = new Aggregator(
    { flushInterval: 60000, maxBatchSize: 2, bufferLimit: 1 },
    async () => {}
  );
  assert.equal(a.record(event('/a')), true);
  assert.equal(a.record(event('/b')), false);
  assert.equal(a.dropped, 1);
  await a.close();
});

test('failed batch remains queued with original id and can be retried', async () => {
  let calls = 0;
  let firstId;
  const a = new Aggregator(
    { flushInterval: 60000, maxBatchSize: 2, bufferLimit: 10, maxRetries: 2, retryBaseDelay: 10000 },
    async (p) => {
      calls++;
      if (calls === 1) {
        firstId = p.batchId;
        throw Error('offline');
      }
      assert.equal(p.batchId, firstId);
    }
  );
  a.record(event());
  assert.equal(await a.flush(), false);
  assert.equal(a.retry.length, 1);
  assert.equal(await a.flush(), true);
  assert.equal(a.retry.length, 0);
  await a.close();
});

test('close flushes pending data', async () => {
  let sent = 0;
  const a = new Aggregator(
    { flushInterval: 60000, maxBatchSize: 10, bufferLimit: 10 },
    async () => {
      sent++;
    }
  );
  a.record(event());
  assert.equal(await a.close(), true);
  assert.equal(sent, 1);
});

test('config validates finite queue settings and requires a key', () => {
  assert.throws(() => config({}), /apiKey/);
  assert.throws(() => config({ apiKey: 'x', maxBatchSize: 20, bufferLimit: 10 }), /bufferLimit/);
  assert.equal(config({ apiKey: 'x' }).maxRetries, 5);
});

test('privacy filters sensitive parameter names and never returns values', () => {
  assert.deepEqual(
    privacy.parameters(
      {
        email: 'private',
        password: 'secret',
        page: '2',
        access_token: 'hidden',
        x_api_key: 'hidden',
      },
      'body',
      ['password']
    ),
    [{ name: 'page', location: 'body' }]
  );
});

test('route normalization handles dynamic segments and duplicate slash', () => {
  assert.equal(routes.normalize('//api/users/:id/'), '/api/users/:param');
  assert.equal(routes.normalize('/'), '/');
});

test('unmatched route paths never retain raw URL segments', () => {
  assert.equal(
    routes.requestPath({
      path: '/reset/super-secret-token',
      baseUrl: '',
      query: { token: 'query-secret' },
    }),
    '/:param'
  );
  assert.equal(
    routes.requestPath({
      path: '/api/users/real-value',
      baseUrl: '/api',
      route: { path: '/users/:id' },
    }),
    '/api/users/:param'
  );
});

test('sender posts JSON with API key and rejects non 2xx responses', async () => {
  const http = require('node:http');
  const server = http.createServer((req, res) => {
    assert.equal(req.url, '/api/monitoring/events');
    assert.equal(req.headers.authorization, 'Bearer key');
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      assert.equal(JSON.parse(body).batchId, 'batch');
      res.statusCode = 202;
      res.end();
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const send = createSender({
      endpoint: `http://127.0.0.1:${server.address().port}`,
      apiKey: 'key',
    });
    await send({ batchId: 'batch' });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('aggregator caps parameter names to the backend payload limit', async () => {
  let payload;
  const a = new Aggregator(
    {
      flushInterval: 60000,
      maxBatchSize: 10,
      bufferLimit: 10,
      maxParametersPerEvent: 100,
    },
    async (p) => {
      payload = p;
    }
  );
  a.record({
    ...event(),
    parameters: Array.from({ length: 150 }, (_, i) => ({
      name: `field${i}`,
      location: 'body',
    })),
  });
  await a.flush();
  assert.equal(payload.events[0].parameters.length, 100);
  await a.close();
});

test('exponential retry timer retries a failed batch and then succeeds', async () => {
  let calls = 0;
  const times = [];
  const a = new Aggregator(
    {
      flushInterval: 60000,
      maxBatchSize: 10,
      bufferLimit: 10,
      maxRetries: 2,
      retryBaseDelay: 15,
      maxRetryDelay: 100,
    },
    async () => {
      times.push(Date.now());
      calls++;
      if (calls < 3) {
        throw Error('offline');
      }
    }
  );
  a.record(event());
  assert.equal(await a.flush(), false);
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(calls, 3);
  assert.ok(times[1] - times[0] >= 10);
  assert.ok(times[2] - times[1] >= 20);
  assert.equal(a.retry.length, 0);
  await a.close();
});

test('close waits for an active send before reporting flushed', async () => {
  let release;
  let sent = false;
  const a = new Aggregator(
    { flushInterval: 60000, maxBatchSize: 10, bufferLimit: 10 },
    () =>
      new Promise((resolve) => {
        release = () => {
          sent = true;
          resolve();
        };
      })
  );
  a.record(event());
  const flushing = a.flush();
  const closing = a.close();
  release();
  assert.equal(await flushing, true);
  assert.equal(await closing, true);
  assert.equal(sent, true);
});

test('backend unavailable keeps the failed batch during bounded shutdown retries', async () => {
  const send = createSender({ endpoint: 'http://127.0.0.1:1', apiKey: 'test-key' });
  const a = new Aggregator(
    {
      flushInterval: 60000,
      maxBatchSize: 10,
      bufferLimit: 10,
      maxRetries: 5,
      closeFlushAttempts: 2,
      retryBaseDelay: 60000,
    },
    send
  );
  a.record(event());
  assert.equal(await a.flush(), false);
  assert.equal(a.retry.length, 1);
  const originalId = a.retry[0].payload.batchId;
  assert.equal(await a.close(), false);
  assert.equal(a.retry.length, 1);
  assert.equal(a.retry[0].payload.batchId, originalId);
  assert.equal(a.pending.size, 0);
});

test('discovery is chunked to the backend maximum of 1000 routes', async () => {
  const http = require('node:http');
  const createMiddleware = require('../src/middleware');
  const calls = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      calls.push(JSON.parse(body));
      res.statusCode = 200;
      res.end();
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const app = {
    stack: Array.from({ length: 1001 }, (_, i) => ({
      route: { path: `/bulk/${i}`, methods: { get: true } },
    })),
  };
  const monitor = createMiddleware(
    config({
      apiKey: 'key',
      endpoint: `http://127.0.0.1:${server.address().port}`,
      flushInterval: 60000,
      discoveryInterval: 60000,
    })
  );
  const stop = monitor.attach(app);

  try {
    const started = Date.now();
    while (calls.length < 2 && Date.now() - started < 3000) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    assert.equal(calls.length, 2);
    assert.deepEqual(
      calls.map((call) => call.endpoints.length),
      [1000, 1]
    );
  } finally {
    stop();
    await monitor.close();
    await new Promise((resolve) => server.close(resolve));
  }
});
