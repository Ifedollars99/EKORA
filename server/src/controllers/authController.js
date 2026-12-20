import config from '../config/env.js';
import EmailVerification from '../models/EmailVerification.js';
import Profile from '../models/Profile.js';
import User from '../models/User.js';
import { refreshMembership } from '../services/membershipService.js';
import { sendOtpEmail, emailStatus } from '../services/emailService.js';
import { createNotification } from '../services/notificationService.js';
import { processImage, removeUploads } from '../services/imageService.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { calculateProfileCompletion } from '../utils/profileCompletion.js';
import { assertEmail } from '../utils/email.js';
import { generateOtp, hashOtp, safeCompare, signAccessToken, signRegistrationToken } from '../utils/tokens.js';
import { serializeSelf } from '../utils/serializers.js';
import { calculateAge, parsePreferences, parseProfileFields } from '../validators/profileValidators.js';
import { getUploadedFiles } from '../middleware/upload.js';

const ALLOWED_PURPOSES = ['register', 'login'];

function assertPurpose(purpose) {
  if (!ALLOWED_PURPOSES.includes(purpose)) {
    throw new AppError('Choose a valid verification purpose.', 422, 'INVALID_PURPOSE');
  }
}

async function assertAccountUsable(user) {
  if (!user) return;
  if (user.status === 'banned') {
    throw new AppError('This account is banned. Contact support if you believe this is a mistake.', 403, 'ACCOUNT_BANNED');
  }
  if (user.status === 'suspended') {
    throw new AppError(user.statusReason || 'This account is temporarily suspended.', 403, 'ACCOUNT_SUSPENDED');
  }
  if (user.status === 'deleted') {
    throw new AppError('This account has been deleted.', 404, 'ACCOUNT_NOT_FOUND');
  }
}

export const requestOtp = asyncHandler(async (req, res) => {
  const purpose = req.body.purpose || 'register';
  assertPurpose(purpose);
  const email = assertEmail(req.body.email);

  const existingUser = await User.findOne({ email });
  if (purpose === 'register' && existingUser) {
    throw new AppError(
      'An EKORA account already exists with this email. Sign in to continue.',
      409,
      'ACCOUNT_EXISTS'
    );
  }
  if (purpose === 'login' && !existingUser) {
    throw new AppError(
      'No EKORA account was found for this email. Create your profile to join.',
      404,
      'ACCOUNT_NOT_FOUND'
    );
  }
  await assertAccountUsable(existingUser);

  const status = emailStatus();
  if (!status.configured) {
    throw new AppError(
      'Email verification is temporarily unavailable because email delivery has not been configured.',
      503,
      'EMAIL_NOT_CONFIGURED'
    );
  }

  const now = new Date();
  const existingOtp = await EmailVerification.findOne({ email, purpose });
  if (existingOtp?.lastSentAt) {
    const elapsed = (now - new Date(existingOtp.lastSentAt)) / 1000;
    if (elapsed < config.otpResendSeconds) {
      const retryAfter = Math.ceil(config.otpResendSeconds - elapsed);
      throw new AppError(
        `Please wait ${retryAfter} seconds before requesting another code.`,
        429,
        'OTP_COOLDOWN',
        { retryAfter }
      );
    }
  }

  const windowActive =
    existingOtp?.windowStartedAt && now - new Date(existingOtp.windowStartedAt) < 60 * 60 * 1000;
  if (windowActive && existingOtp.sendCount >= config.otpMaxPerHour) {
    throw new AppError(
      'You have requested too many codes for this email. Please try again in an hour.',
      429,
      'OTP_LIMIT_REACHED'
    );
  }

  const code = generateOtp();
  const expiresAt = new Date(now.getTime() + config.otpExpiryMinutes * 60 * 1000);

  // Delivery happens before the code is persisted, so a mail server outage can
  // never look like a successful verification request.
  const delivery = await sendOtpEmail({ email, code, purpose });

  await EmailVerification.findOneAndUpdate(
    { email, purpose },
    {
      $set: {
        codeHash: hashOtp(code),
        attempts: 0,
        expiresAt,
        lastSentAt: now,
        consumedAt: null,
        lastIp: req.ip,
        sendCount: windowActive ? existingOtp.sendCount + 1 : 1,
        windowStartedAt: windowActive ? existingOtp.windowStartedAt : now,
      },
    },
    { upsert: true, setDefaultsOnInsert: true }
  );

  const devOtp = config.mockOtpEnabled ? code : undefined;
  const onScreenCode = Boolean(devOtp);

  res.status(200).json({
    success: true,
    message: onScreenCode ? 'Your verification code is ready.' : `A 5-digit code has been sent to ${email}.`,
    data: {
      email,
      purpose,
      expiresIn: config.otpExpiryMinutes * 60,
      resendAfter: config.otpResendSeconds,
      provider: delivery.provider,
      ...(devOtp ? { devOtp, developmentMode: true } : {}),
    },
  });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const purpose = req.body.purpose || 'register';
  assertPurpose(purpose);
  const email = assertEmail(req.body.email);
  const code = String(req.body.code || '').trim();

  if (!/^\d{5}$/.test(code)) {
    throw new AppError('Enter the 5-digit verification code.', 422, 'INVALID_OTP_FORMAT');
  }

  const otp = await EmailVerification.findOne({ email, purpose }).select('+codeHash');
  if (!otp || otp.consumedAt) {
    throw new AppError('Request a new verification code to continue.', 401, 'OTP_NOT_FOUND');
  }
  if (new Date(otp.expiresAt) < new Date()) {
    throw new AppError('That code has expired. Request a new one.', 410, 'OTP_EXPIRED');
  }
  if (otp.attempts >= config.otpMaxAttempts) {
    throw new AppError('This code has been locked after too many attempts. Request a new one.', 429, 'OTP_LOCKED');
  }

  const submittedHash = hashOtp(code);
  if (!safeCompare(submittedHash, otp.codeHash)) {
    otp.attempts += 1;
    await otp.save();
    const attemptsRemaining = Math.max(0, config.otpMaxAttempts - otp.attempts);
    throw new AppError(
      attemptsRemaining
        ? `That code is incorrect. ${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining.`
        : 'That code is incorrect and has now been locked. Request a new code.',
      401,
      'OTP_INVALID',
      { attemptsRemaining }
    );
  }

  otp.consumedAt = new Date();
  await otp.save();

  const user = await User.findOne({ email });
  await assertAccountUsable(user);

  if (purpose === 'register') {
    if (user) {
      throw new AppError('An account already exists for this email. Please sign in.', 409, 'ACCOUNT_EXISTS');
    }
    return res.status(200).json({
      success: true,
      message: 'Email verified. Now let’s build your profile.',
      data: {
        email,
        verified: true,
        next: 'onboarding',
        registrationToken: signRegistrationToken(email),
      },
    });
  }

  if (!user) {
    throw new AppError('No account was found for this email.', 404, 'ACCOUNT_NOT_FOUND');
  }

  const profile = user.profile ? await Profile.findById(user.profile) : null;
  if (profile?.dob && calculateAge(profile.dob) < 18) {
    throw new AppError('You must be at least 18 years old to use EKORA.', 403, 'UNDERAGE', {
      dob: 'EKORA is strictly for adults aged 18 and above.',
    });
  }

  if (!user.onboardingComplete) {
    return res.status(200).json({
      success: true,
      message: 'Email verified. Complete your profile to continue.',
      data: {
        email,
        verified: true,
        next: 'onboarding',
        registrationToken: signRegistrationToken(email),
      },
    });
  }

  await refreshMembership(user);
  user.lastLoginAt = new Date();
  user.lastActiveAt = new Date();
  await user.save();

  const accessToken = signAccessToken(user);

  res.status(200).json({
    success: true,
    message: `Welcome back${profile?.firstName ? `, ${profile.firstName}` : ''}.`,
    data: {
      accessToken,
      user: serializeSelf(user, profile),
      next: 'app',
    },
  });
});

export const registerProfile = asyncHandler(async (req, res) => {
  const email = assertEmail(req.registration.email);
  const files = getUploadedFiles(req);

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError('An account already exists for this email. Please sign in.', 409, 'ACCOUNT_EXISTS');
  }
  if (!files.length) {
    throw new AppError('Add a profile photograph to finish creating your account.', 422, 'PHOTO_REQUIRED', {
      photos: 'At least one profile photograph is required.',
    });
  }
  if (files.length > 6) {
    throw new AppError('You can upload up to 6 photos.', 422, 'TOO_MANY_PHOTOS');
  }

  const profileFields = parseProfileFields(req.body, { partial: false });
  const preferences = parsePreferences(req.body, { partial: false });
  if (preferences.ageMin === undefined) preferences.ageMin = 24;
  if (preferences.ageMax === undefined) preferences.ageMax = 40;

  const processed = [];
  try {
    for (const [index, file] of files.entries()) {
      const image = await processImage(file.buffer, {
        folder: 'photos',
        maxWidth: 1400,
        maxHeight: 1800,
        minWidth: 300,
        minHeight: 300,
      });
      processed.push({ image, index });
    }
  } catch (error) {
    await removeUploads(processed.map(({ image }) => image.url));
    throw error;
  }

  const photoDocs = processed.map(({ image, index }) => ({
    ...image,
    status: config.autoApproveUploads ? 'approved' : 'pending',
    isPrimary: index === 0,
  }));

  let user;
  try {
    user = await User.create({
      email,
      emailVerifiedAt: new Date(),
      onboardingComplete: false,
      lastLoginAt: new Date(),
      lastActiveAt: new Date(),
      membership: {
        plan: 'free',
        boostsRemaining: 0,
        lastBoostAt: new Date(),
      },
    });

    const profile = await Profile.create({
      ...profileFields,
      user: user._id,
      preferences,
      photos: photoDocs,
      lastActiveAt: new Date(),
      completion: calculateProfileCompletion({
        ...profileFields,
        interests: profileFields.interests,
        preferences,
        photos: photoDocs,
      }),
    });

    user.profile = profile._id;
    user.onboardingComplete = true;
    await user.save();

    await createNotification({
      recipient: user._id,
      type: 'system',
      title: 'Welcome to EKORA',
      body: 'Your profile is live. Discover intentional connections selected around your preferences.',
      link: '/discover',
    });

    const accessToken = signAccessToken(user);
    return res.status(201).json({
      success: true,
      message: 'Your EKORA profile is ready. Welcome to something real.',
      data: {
        accessToken,
        user: serializeSelf(user, profile),
        next: 'app',
      },
    });
  } catch (error) {
    await removeUploads(processed.map(({ image }) => image.url));
    if (user) {
      await Profile.deleteMany({ user: user._id }).catch(() => {});
      await User.deleteOne({ _id: user._id }).catch(() => {});
    }
    throw error;
  }
});

export const getMe = asyncHandler(async (req, res) => {
  await refreshMembership(req.user);
  const profile = req.user.profile ? await Profile.findById(req.user.profile) : null;
  res.json({
    success: true,
    data: {
      user: serializeSelf(req.user, profile),
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  res.json({ success: true, message: 'You have signed out.' });
});

export const logoutAllDevices = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.json({ success: true, message: 'All devices have been signed out.' });
});

export const authConfig = asyncHandler(async (_req, res) => {
  const status = emailStatus();
  res.json({
    success: true,
    data: {
      emailMode: status.mode,
      provider: status.provider,
      emailConfigured: status.configured,
      devOtpEnabled: config.mockOtpEnabled,
      paymentsEnabled: false,
      ...(config.mockOtpEnabled
        ? {
            demoEmail: config.demoEmail,
            adminEmail: config.adminEmails[0],
            message: 'Verification codes are shown on screen. No email is sent right now.',
          }
        : {}),
    },
  });
});
