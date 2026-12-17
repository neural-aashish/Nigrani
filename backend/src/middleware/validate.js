import { AppError } from '../utils/apiResponse.js';

export function validate(schema, source = 'body') {
  return function validationMiddleware(req, _res, next) {
    const target = req[source];
    const parsed = schema.safeParse(target);

    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      return next(
        new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', {
          fieldErrors: flattened.fieldErrors,
          formErrors: flattened.formErrors,
        })
      );
    }

    req.validated = {
      ...(req.validated || {}),
      [source]: parsed.data,
    };

    if (source === 'body') {
      req.body = parsed.data;
    }

    return next();
  };
}
