import { AppError } from '../utils/AppError.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid request data', details));
    }

    // Store parsed values on req.validated because req.query can be a getter in Express 5
    req.validated = req.validated || {};
    req.validated[source] = result.data;
    return next();
  };
}
