import { ApiError } from '../utils/ApiError.js';

export function validate(schemas = {}) {
  return (req, _res, next) => {
    const fieldErrors = {};

    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;
      const result = schema.safeParse(req[target]);
      if (!result.success) {
        for (const issue of result.error.issues) {
          const key = issue.path.length > 0 ? issue.path.join('.') : target;
          fieldErrors[key] = issue.message;
        }
      } else {
        req[target] = result.data;
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return next(
        ApiError.badRequest(
          'Request validation failed. Check the highlighted fields.',
          'VALIDATION_ERROR',
          fieldErrors
        )
      );
    }

    return next();
  };
}

export default validate;
