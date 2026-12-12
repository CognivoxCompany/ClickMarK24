import multer from 'multer';
import mongoose from 'mongoose';
import { ApiError } from '../lib/errors.js';
import { env } from '../config/env.js';

export const notFoundHandler = (req, res) => {
  res.status(404).json({ error: { message: `No route for ${req.method} ${req.path}` } });
};

// One place that turns every thrown error into { error: { message, details? } }.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, _next) => {
  let status = 500;
  let message = 'Something went wrong';
  let details;

  if (err instanceof ApiError) {
    ({ status, message, details } = err);
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message;
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = 'Invalid input';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err?.code === 11000) {
    status = 409;
    message = 'Already exists';
    details = err.keyValue;
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  }

  if (status >= 500 && !env.isTest) console.error(err);
  const body = { error: { message } };
  if (details) body.error.details = details;
  if (status >= 500 && !env.isProd && err?.message) body.error.debug = err.message;
  res.status(status).json(body);
};
