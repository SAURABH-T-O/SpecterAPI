const assert = require('node:assert/strict');
const { createSample } = require('./server');

const api = (process.env.SPECTER_API_URL || 'http://localhost:4000').replace(/\/$/, '');

async function call(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(api + path, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${method} ${path} returned ${res.status}: ${JSON.stringify(data)}`);
  }
  return data.data;
}

async function waitFor(check, description, timeout = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await check()) {
      return;
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${description}`);
}

async function main() {
  const health = await fetch(api + '/health');
  assert.equal(health.status, 200, 'SpecterAPI backend must be running');

  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const email = `e2e-${suffix}@example.test`;
  const password = 'Specter-E2E-Password-2026!';

  const registered = await call('/api/auth/register', {
    method: 'POST',
    body: { email, password },
  });
  const token = registered.token;

  const created = await call('/api/projects', {
    method: 'POST',
    token,
    body: {
      name: `Monitoring E2E ${suffix}`,
      description: 'Temporary real SDK integration check',
      framework: 'express',
      environment: 'development',
    },
  });
  const projectId = created.project.id;
  const key = created.apiKey;

  const { app, monitor } = createSample({
    apiKey: key,
    endpoint: api,
    flushInterval: 60000,
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const checks = [
      ['/users', 200],
      ['/products/42', 200],
      ['/products/missing', 404],
      ['/orders', 201, 'POST', { sku: 'sample-sku', quantity: 1 }],
      ['/fail', 500],
    ];

    for (const [path, status, method, body] of checks) {
      const response = await fetch(base + path, {
        method: method || 'GET',
        ...(body
          ? {
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(body),
            }
          : {}),
      });
      assert.equal(response.status, status, `${method || 'GET'} ${path}`);
      await response.arrayBuffer();
    }

    await monitor.flush();

    const auth = { token };
    let endpoints;
    await waitFor(async () => {
      const result = await call(`/api/projects/${projectId}/endpoints?limit=100`, auth);
      endpoints = result.items;
      return (
        endpoints.some((e) => e.path === '/products/:param') &&
        endpoints.some((e) => e.path === '/orders')
      );
    }, 'discovered route registry');

    const traffic = await call(`/api/projects/${projectId}/analytics/traffic`, auth);
    assert.equal(traffic.summary.requests, 5, 'five real HTTP responses should be recorded');
    assert.equal(traffic.summary.statusCodes.find((x) => x.statusCode === 200)?.count, 2);
    assert.equal(traffic.summary.statusCodes.find((x) => x.statusCode === 201)?.count, 1);
    assert.equal(traffic.summary.statusCodes.find((x) => x.statusCode === 404)?.count, 1);
    assert.equal(traffic.summary.statusCodes.find((x) => x.statusCode === 500)?.count, 1);

    const products = endpoints.find(
      (e) => e.method === 'GET' && e.path === '/products/:param'
    );
    const detail = await call(
      `/api/projects/${projectId}/analytics/endpoints/${products.id}`,
      auth
    );
    assert.equal(detail.totalRequests, 2);
    assert.equal(detail.statusCodes.find((x) => x.statusCode === 200)?.count, 1);
    assert.equal(detail.statusCodes.find((x) => x.statusCode === 404)?.count, 1);
    assert.equal(typeof detail.averageResponseMs, 'number');
    assert.ok(detail.averageResponseMs >= 0);

    console.log(
      JSON.stringify(
        {
          result: 'PASS',
          projectId,
          observedRequests: traffic.summary.requests,
          statusCodes: traffic.summary.statusCodes,
          discoveredEndpoints: endpoints.map((e) => `${e.method} ${e.path}`),
          productAverageResponseMs: detail.averageResponseMs,
          testEmail: process.env.SPECTER_E2E_KEEP_DATA === '1' ? email : undefined,
        },
        null,
        2
      )
    );
  } finally {
    await monitor.close();
    await new Promise((resolve) => server.close(resolve));
    if (process.env.SPECTER_E2E_KEEP_DATA !== '1') {
      await prismaCleanup(projectId, token);
    }
  }
}

async function prismaCleanup(projectId, token) {
  try {
    await call(`/api/projects/${projectId}`, { method: 'DELETE', token });
  } catch (e) {
    console.error('Cleanup note: temporary project may need removal in your workspace:', e.message);
  }
}

main().catch((error) => {
  console.error('E2E FAILED:', error.stack || error);
  process.exitCode = 1;
});
