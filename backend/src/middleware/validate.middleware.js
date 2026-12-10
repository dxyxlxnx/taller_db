/**
 * Generic Zod validation middleware for Express.
 * Validates req[source] (default: 'body'), replaces it with parsed/transformed data,
 * or returns 400 with field-level errors.
 */
export const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: result.error.flatten().fieldErrors,
      });
    }

    req[source] = result.data;
    return next();
  };
};
