import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';

/**
 * Validates and sanitises request input with Zod.
 * Parsed output replaces req.body / req.query so controllers only ever
 * receive type-safe, coerced values (e.g. "2" -> 2, ISO string -> Date).
 */
export const validate = (schemas) => (req, _res, next) => {
  try {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.query) req.validatedQuery = schemas.query.parse(req.query);
    if (schemas.params) req.params = schemas.params.parse(req.params);
    next();
  } catch (err) {
    if (err instanceof ZodError) {
      const details = err.errors.map((e) => ({
        field: e.path.join('.') || '(root)',
        message: e.message,
      }));
      return next(new ApiError(422, 'Validation failed', details));
    }
    return next(err);
  }
};
