const { fail } = require('../utils/response');

exports.notFound = (req, res) => fail(res, 404, 'NOT_FOUND', 'Route not found');

exports.error = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  if (err.name === 'ZodError') {
    return fail(res, 400, 'VALIDATION_ERROR', 'Request validation failed', err.issues);
  }
  if (err.code === 'P2002') {
    return fail(res, 409, 'CONFLICT', 'A record with these values already exists');
  }
  if (err.code === 'P2025') {
    return fail(res, 404, 'NOT_FOUND', 'Record not found');
  }

  console.error(
    JSON.stringify({
      level: 'error',
      message: err.message,
      method: req.method,
      path: req.path,
    })
  );
  return fail(res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred');
};
