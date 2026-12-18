const crypto = require('node:crypto');
const routeDiscovery = require('./routeDiscovery');
const privacy = require('./privacyFilter');
const createSender = require('./batchSender');
const Aggregator = require('./eventAggregator');

module.exports = function createMiddleware(config) {
  if (!config.enabled) return (_req, _res, next) => next();

  const send = createSender(config);
  const aggregator = new Aggregator(config, send);
  const discovered = new Set();
  const discoveryPending = new Set();
  let stopDiscovery;

  const publish = async (app) => {
    const routes = routeDiscovery
      .discover(app)
      .filter((route) => !config.excludedRoutes.some((rule) => rule === route.path));
    const fresh = routes.filter((route) => {
      const key = `${route.method} ${route.path}`;
      return !discovered.has(key) && !discoveryPending.has(key);
    });

    for (let offset = 0; offset < fresh.length; offset += 1000) {
      const chunk = fresh.slice(offset, offset + 1000);
      const keys = chunk.map((route) => `${route.method} ${route.path}`);
      keys.forEach((key) => discoveryPending.add(key));
      try {
        await send({ batchId: crypto.randomUUID(), endpoints: chunk }, '/api/monitoring/endpoints/discovery');
        keys.forEach((key) => discovered.add(key));
      } catch (error) {
        config.onError?.(error);
      } finally {
        keys.forEach((key) => discoveryPending.delete(key));
      }
    }
  };

  const middleware = (req, res, next) => {
    if (!stopDiscovery) stopDiscovery = middleware.attach(req.app);
    const start = Date.now();
    let recorded = false;
    const record = () => {
      if (recorded) return;
      recorded = true;
      const path = routeDiscovery.requestPath(req);
      if (config.excludedRoutes.some((rule) => rule === path)) return;
      const parameters = [
        ...privacy.parameters(req.query, 'query', config.excludedParameterNames),
        ...privacy.parameters(req.body, 'body', config.excludedParameterNames),
        ...privacy.parameters(req.params, 'route', config.excludedParameterNames),
        ...privacy.headerNames(req.headers, config.excludedHeaders)
          .filter((name) => config.allowedHeaders?.includes(name.toLowerCase()))
          .map((name) => ({ name, location: 'header' })),
      ].slice(0, config.maxParametersPerEvent ?? 100);

      aggregator.record({
        method: req.method.toUpperCase(),
        path,
        timestamp: new Date().toISOString(),
        responseTimeMs: Date.now() - start,
        statusCode: res.statusCode,
        parameters,
      });
    };
    res.once('finish', record);
    next();
  };

  middleware.attach = (app) => {
    const run = () => publish(app).catch((error) => config.onError?.(error));
    const timer = setInterval(run, config.discoveryInterval || 10000);
    timer.unref?.();
    setImmediate(run);
    return () => clearInterval(timer);
  };
  middleware.flush = () => aggregator.flush();
  middleware.close = async () => {
    stopDiscovery?.();
    return aggregator.close();
  };
  return middleware;
};
