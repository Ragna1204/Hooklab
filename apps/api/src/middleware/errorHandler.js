export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error)
    return
  }

  const statusCode =
    Number.isInteger(error.statusCode) && error.statusCode >= 400
      ? error.statusCode
      : error.type === 'entity.too.large'
        ? 413
        : error.type === 'entity.parse.failed'
          ? 400
          : 500
  const code =
    error.code ||
    (error.type === 'entity.too.large'
      ? 'BODY_TOO_LARGE'
      : error.type === 'entity.parse.failed'
        ? 'INVALID_JSON'
        : statusCode === 500
          ? 'INTERNAL_ERROR'
          : 'REQUEST_ERROR')
  const message =
    statusCode === 500
      ? 'Internal server error'
      : error.type === 'entity.too.large'
        ? 'Request body is too large'
        : error.type === 'entity.parse.failed'
          ? 'Request body must contain valid JSON'
          : error.message

  if (statusCode === 500) {
    console.error('Unhandled API error:', error)
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(error.details ? { details: error.details } : {}),
    },
  })
}
