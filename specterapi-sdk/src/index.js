const normalize = require('./config');
const middleware = require('./middleware');

module.exports = (options) => middleware(normalize(options));
module.exports.discover = require('./routeDiscovery').discover;
module.exports.normalizePath = require('./routeDiscovery').normalize;
