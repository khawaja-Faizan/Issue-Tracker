export function handleError(err, _req, res, _next) {
  const status =
    err.type === 'entity.parse.failed'
      ? 400
      : err.type === 'entity.too.large'
        ? 413
        : err.name === 'ValidationError'
          ? 400
          : err.status || 500;
  // Driver and parser errors can contain credentials or request bodies: never log them.
  if (status >= 500)
    console.error(JSON.stringify({ event: 'request_failed', status }));
  const message =
    status === 400 && err.type === 'entity.parse.failed'
      ? 'Invalid JSON body'
      : status === 413
        ? 'Request body too large'
        : status >= 500
          ? 'Unexpected server error'
          : err.name === 'ValidationError'
            ? 'Invalid input'
            : err.message;
  res.status(status).json({ error: message });
}
