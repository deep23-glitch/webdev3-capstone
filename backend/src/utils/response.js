/**
 * Every endpoint answers with the same envelope so the frontend
 * has exactly one shape to reason about.
 */
export const success = (res, { statusCode = 200, message = 'OK', data = null, meta } = {}) => {
  const body = { success: true, message, data };
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
};

export const created = (res, message, data, meta) =>
  success(res, { statusCode: 201, message, data, meta });
