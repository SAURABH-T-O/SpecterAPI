const sensitiveName = (name) =>
  /(password|passwd|pwd|token|secret|authorization|cookie|apikey|privatekey|ssn|socialsecurity|creditcard|cardnumber|cvv|cvc|pin|email|phone|address|dateofbirth)/.test(
    name.toLowerCase().replace(/[^a-z0-9]/g, '')
  );

const safeName = (name, excluded) =>
  typeof name === 'string' &&
  name.length <= 160 &&
  !sensitiveName(name) &&
  !excluded.some((x) => x.toLowerCase() === name.toLowerCase());

exports.parameters = (source, location, excluded = []) => {
  if (!source || typeof source !== 'object') {
    return [];
  }
  return Object.keys(source)
    .filter((k) => safeName(k, excluded))
    .slice(0, 100)
    .map((name) => ({ name, location }));
};

exports.headerNames = (headers, excluded = []) =>
  Object.keys(headers || {}).filter((name) => safeName(name, excluded));
