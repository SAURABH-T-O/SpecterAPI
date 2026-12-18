const https = require('node:https');
const http = require('node:http');

function post(url, data, key, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const client = target.protocol === 'https:' ? https : http;
    const body = Buffer.from(JSON.stringify(data));

    const req = client.request(
      target,
      {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + key,
          'content-type': 'application/json',
          'content-length': body.length,
        },
        timeout,
      },
      (res) => {
        res.resume();
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve();
        } else {
          reject(new Error(`Monitoring endpoint ${target.pathname} returned ${res.statusCode}`));
        }
      }
    );

    req.on('timeout', () => req.destroy(new Error('Monitoring request timed out')));
    req.on('error', reject);
    req.end(body);
  });
}

module.exports = (config) => async (payload, path = '/api/monitoring/events') =>
  post(config.endpoint + path, payload, config.apiKey);
