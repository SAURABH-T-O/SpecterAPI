const express = require('express');
const specter = require('specterapi');

function createSample({
  apiKey,
  endpoint = process.env.SPECTER_API_URL || 'http://localhost:4000',
  flushInterval = 30000,
} = {}) {
  if (!apiKey) {
    throw new Error('Pass a project key with { apiKey }');
  }

  const app = express();
  app.use(express.json());

  const monitor = specter({
    apiKey,
    endpoint,
    flushInterval,
    maxBatchSize: 20,
    bufferLimit: 100,
    onError: (error) => console.error('SpecterAPI delivery error:', error.message),
  });
  app.use(monitor);

  app.get('/users', (req, res) =>
    res.json({ users: [{ id: 1, name: 'Sample User' }] })
  );

  app.get('/products/:id', (req, res) =>
    req.params.id === 'missing'
      ? res.status(404).json({ error: 'Product not found' })
      : res.json({ id: req.params.id, name: 'Sample Product' })
  );

  app.post('/orders', (req, res) =>
    res.status(201).json({ id: 'order-sample', accepted: true })
  );

  app.get('/fail', (req, res, next) =>
    next(new Error('Intentional E2E sample failure'))
  );

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));

  app.use((err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }
    res.status(500).json({ error: 'Sample server error' });
  });

  return { app, monitor };
}

if (require.main === module) {
  const { app, monitor } = createSample({ apiKey: process.env.SPECTER_API_KEY });
  const server = app.listen(Number(process.env.SAMPLE_PORT) || 5050, () =>
    console.log(`Sample API listening on http://localhost:${server.address().port}`)
  );

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, async () => {
      await monitor.close();
      server.close();
    });
  }
}

module.exports = { createSample };
