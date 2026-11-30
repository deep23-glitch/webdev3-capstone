/**
 * Wraps async route handlers so rejected promises reach the error middleware.
 * Without this, an async throw would hang the request instead of returning 500.
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
