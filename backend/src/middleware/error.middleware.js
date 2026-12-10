/**
 * Centralized error-handling middleware for Express.
 */
export const errorHandler = (err, req, res, next) => {
  if (err.statusCode) {
    const response = {
      success: false,
      message: err.message,
    };

    if (err.errors) {
      response.errors = err.errors;
    }

    return res.status(err.statusCode).json(response);
  }

  console.error('[Error]', err);
  return res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
};
