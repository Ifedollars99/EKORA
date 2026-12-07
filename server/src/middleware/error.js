import mongoose from 'mongoose';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

export function notFound(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(error, _req, res, _next) {
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Something went wrong on our side. Please try again.';
  let code = error.code || 'SERVER_ERROR';
  let details = error.details;

  if (error instanceof multer.MulterError) {
    statusCode = 422;
    code = 'UPLOAD_ERROR';
    message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'That file is larger than the allowed upload size. Please choose a smaller file.'
        : error.code === 'LIMIT_FILE_COUNT'
          ? 'You can upload up to 6 files at once.'
          : 'We could not process that upload.';
  }

  if (error.name === 'ValidationError' && error instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    details = Object.fromEntries(
      Object.entries(error.errors).map(([field, issue]) => [field, issue.message])
    );
    message = 'Please check the highlighted fields and try again.';
  }

  if (error.code === 11000) {
    statusCode = 409;
    if (error.keyPattern?.phone) {
      code = 'PHONE_EXISTS';
      message = 'An account with this phone number already exists. Please sign in.';
    } else if (error.keyPattern?.pairKey) {
      code = 'MATCH_EXISTS';
      message = 'You already have a match with this person.';
    } else {
      code = 'DUPLICATE';
      message = 'That action has already been completed.';
    }
  }

  if (error.name === 'CastError') {
    statusCode = 404;
    code = 'NOT_FOUND';
    message = 'The requested item could not be found.';
  }

  if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'The request could not be read. Please refresh and try again.';
  }

  const payload = {
    success: false,
    message: statusCode >= 500 ? 'Something went wrong on our side. Please try again.' : message,
    code,
  };
  if (details) payload.details = details;

  if (statusCode >= 500) {
    console.error('[error]', error);
  } else if (process.env.NODE_ENV !== 'production' && error.name === 'CastError') {
    console.warn('[error] CastError:', error.message, 'at path', error.path, 'value', error.value);
  }

  res.status(statusCode).json(payload);
}
