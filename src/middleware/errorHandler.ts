import { ErrorRequestHandler, RequestHandler } from 'express';
import { DatabaseError, ForeignKeyConstraintError, UniqueConstraintError } from 'sequelize';
import { HttpError } from '../utils/httpError';
import { env } from '../config/env';

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }

  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON body' });
    return;
  }

  if (err instanceof UniqueConstraintError) {
    res.status(409).json({ error: 'Record already exists', details: err.fields });
    return;
  }
  if (err instanceof ForeignKeyConstraintError) {
    res.status(400).json({ error: 'Referenced record does not exist' });
    return;
  }
  // invalid uuid that slipped past validation
  if (err instanceof DatabaseError && (err.parent as { code?: string })?.code === '22P02') {
    res.status(400).json({ error: 'Invalid identifier' });
    return;
  }

  console.error(err);
  res.status(500).json({
    error: 'Internal server error',
    ...(env.NODE_ENV !== 'production' && { message: err?.message }),
  });
};
