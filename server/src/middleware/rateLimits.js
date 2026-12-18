import rateLimit from 'express-rate-limit';

const jsonHandler = (_req, res) => {
  res.status(429).json({
    success: false,
    message: 'Too many requests. Please wait a moment and try again.',
    code: 'RATE_LIMITED',
  });
};

const baseOptions = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: jsonHandler,
};

export const generalLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  limit: 500,
});

export const otpRequestLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 12,
  message: 'Too many verification requests. Please try again later.',
});

export const otpVerifyLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  limit: 30,
});

export const loginLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  limit: 40,
});

export const likeLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 300,
  keyGenerator: (req) => String(req.user?._id || req.ip),
});

export const messageLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 1000,
  limit: 45,
  keyGenerator: (req) => String(req.user?._id || req.ip),
  message: 'You are sending messages very quickly. Please slow down.',
});

export const aiLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => String(req.user?._id || req.ip),
  message: 'Spark needs a tiny breather. Try again in a few seconds.',
});

export const reportLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 15,
  keyGenerator: (req) => String(req.user?._id || req.ip),
});

export const uploadLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 60,
  keyGenerator: (req) => String(req.user?._id || req.ip),
});

export const streakLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 60,
  keyGenerator: (req) => String(req.user?._id || req.ip),
  message: 'You are interacting with streaks very quickly. Please try again later.',
});

export const purchaseLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => String(req.user?._id || req.ip),
  message: 'Too many coin purchase attempts. Please wait a little and try again.',
});

export const giftLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 40,
  keyGenerator: (req) => String(req.user?._id || req.ip),
  message: 'You are sending gifts very quickly. Please slow down and make each one count.',
});
