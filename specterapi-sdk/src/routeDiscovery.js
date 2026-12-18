function normalize(path) {
  return String(path || '/')
    .replace(/\/+/g, '/')
    .replace(/\/:[^/]+/g, '/:param')
    .replace(/\/$/, '') || '/';
}

function discover(app) {
  const found = new Map();
  const seen = new Set();

  function visit(router, prefix = '') {
    if (!router || seen.has(router) || !Array.isArray(router.stack)) {
      return;
    }
    seen.add(router);

    for (const layer of router.stack) {
      if (layer.route) {
        const routePath = Array.isArray(layer.route.path)
          ? layer.route.path
          : [layer.route.path];
        for (const p of routePath) {
          for (const method of Object.keys(layer.route.methods || {})) {
            if (layer.route.methods[method]) {
              const endpoint = {
                method: method.toUpperCase(),
                path: normalize(prefix + '/' + p),
              };
              found.set(endpoint.method + ' ' + endpoint.path, endpoint);
            }
          }
        }
      } else if ((layer.name === 'router' || layer.handle?.stack) && layer.handle) {
        const mount =
          layer.regexp?.source?.match(/\^\\\/(.*?)\\\//)?.[1]?.replace(/\\\//g, '/') || '';
        visit(layer.handle, prefix + (mount ? '/' + mount : ''));
      }
    }
  }

  visit(app?._router || app?.router || app);
  return [...found.values()];
}

function requestPath(req) {
  const declared = req?.route?.path;
  return normalize((req?.baseUrl || '') + (declared || '/:unmatched'));
}

module.exports = { discover, normalize, requestPath };
