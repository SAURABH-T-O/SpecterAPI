const defaults = {
  endpoint: 'https://api.specterapi.com',
  flushInterval: 30000,
  maxBatchSize: 100,
  bufferLimit: 5000,
  maxParametersPerEvent: 100,
  maxRetries: 5,
  maxRetryBatches: 20,
  retryBaseDelay: 500,
  maxRetryDelay: 30000,
  closeFlushAttempts: 3,
  excludedRoutes: [],
  excludedParameterNames: [],
  excludedHeaders: ['authorization', 'cookie', 'set-cookie'],
  enabled: true,
};

module.exports = (options) => {
  const config = { ...defaults, ...options };

  if (!config.apiKey) {
    throw new Error('SpecterAPI requires an apiKey');
  }
  if (!Number.isInteger(config.maxBatchSize) || config.maxBatchSize < 1 || config.maxBatchSize > 1000) {
    throw new TypeError('maxBatchSize must be an integer from 1 to 1000');
  }
  if (!Number.isInteger(config.bufferLimit) || config.bufferLimit < config.maxBatchSize) {
    throw new TypeError('bufferLimit must be at least maxBatchSize');
  }
  if (
    !Number.isInteger(config.maxParametersPerEvent) ||
    config.maxParametersPerEvent < 0 ||
    config.maxParametersPerEvent > 100
  ) {
    throw new TypeError('maxParametersPerEvent must be an integer from 0 to 100');
  }
  if (!Number.isInteger(config.flushInterval) || config.flushInterval < 100) {
    throw new TypeError('flushInterval must be at least 100ms');
  }

  config.endpoint = config.endpoint.replace(/\/$/, '');
  return config;
};
