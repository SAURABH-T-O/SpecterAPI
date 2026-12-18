const crypto = require('node:crypto');
const env = require('../config/env');

exports.createKey = () => {
  const secret = 'sp_live_' + crypto.randomBytes(32).toString('base64url');
  return {
    secret,
    prefix: secret.slice(0, 15),
    hash: crypto.createHmac('sha256', env.API_KEY_PEPPER).update(secret).digest('hex'),
  };
};

exports.hashKey = (value) =>
  crypto.createHmac('sha256', env.API_KEY_PEPPER).update(value).digest('hex');
