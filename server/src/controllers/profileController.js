import config from '../config/env.js';
import Block from '../models/Block.js';
import Like from '../models/Like.js';
import Profile from '../models/Profile.js';
import User from '../models/User.js';
import { calculateCompatibility } from '../services/compatibilityService.js';
import { processImage, removeUpload, removeUploads } from '../services/imageService.js';
import { consumeBoost } from '../services/membershipService.js';
import { createNotification } from '../services/notificationService.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { recomputeCompletion } from '../utils/profileCompletion.js';
import { serializePublicProfile, serializeSelf } from '../utils/serializers.js';
import { parsePreferences, parseProfileFields } from '../validators/profileValidators.js';
import { getUploadedFiles } from '../middleware/upload.js';

async function requireMyProfile(user) {
  if (!user.profile) {
    throw new AppError('Complete your profile to continue.', 403, 'PROFILE_REQUIRED');
  }
  const profile = await Profile.findById(user.profile);
  if (!profile) throw new AppError('Profile not found.', 404, 'PROFILE_NOT_FOUND');
  return profile;
}

export const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await requireMyProfile(req.user);
  res.json({ success: true, data: { profile: serializePublicProfile(profile, req.user, { owner: true, viewerId: req.user._id }) } });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const profile = await requireMyProfile(req.user);
  const updates = parseProfileFields(req.body, { partial: true });

  for (const [key, value] of Object.entries(updates)) {
    if (key === 'visibility') {
      profile.visibility = { ...profile.visibility.toObject?.() ?? profile.visibility, ...value };
    } else if (key === 'lifestyle') {
      profile.lifestyle = { ...(profile.lifestyle?.toObject?.() ?? profile.lifestyle), ...value };
    } else {
      profile[key] = value;
    }
  }

  const preferenceKeys = [
    'ageMin',
    'ageMax',
    'preferredAgeMin',
    'preferredAgeMax',
    'preferredGender',
    'genderPreference',
    'preferredStates',
    'preferredCities',
    'preferredReligions',
    'preferredEducation',
    'preferredIntentions',
  ];
  const hasPreferenceUpdate = preferenceKeys.some((key) => req.body[key] !== undefined);
  if (hasPreferenceUpdate) {
    const prefsUpdates = parsePreferences(req.body, { partial: true });
    const merged = {
      ...profile.preferences.toObject(),
      ...prefsUpdates,
    };
    if (merged.ageMin === undefined) merged.ageMin = 24;
    if (merged.ageMax === undefined) merged.ageMax = 40;
    if (merged.ageMin > merged.ageMax) {
      throw new AppError('Preferred age range is invalid.', 422, 'VALIDATION_ERROR', {
        preferredAgeMax: 'Maximum age must be at least the minimum age.',
      });
    }
    profile.preferences = merged;
  }

  recomputeCompletion(profile);
  await profile.save();

  res.json({
    success: true,
    message: 'Your profile has been updated.',
    data: {
      profile: serializePublicProfile(profile, req.user, { owner: true, viewerId: req.user._id }),
      user: serializeSelf(req.user, profile),
    },
  });
});

export const updateMyPreferences = asyncHandler(async (req, res) => {
  const profile = await requireMyProfile(req.user);
  const updates = parsePreferences(req.body, { partial: true });
  const merged = { ...profile.preferences.toObject(), ...updates };
  if (merged.ageMin === undefined) merged.ageMin = 24;
  if (merged.ageMax === undefined) merged.ageMax = 40;
  if (merged.ageMin > merged.ageMax) {
    throw new AppError('Preferred age range is invalid.', 422, 'VALIDATION_ERROR', {
      preferredAgeMax: 'Maximum age must be at least the minimum age.',
    });
  }
  profile.preferences = merged;
  await profile.save();
  res.json({
    success: true,
    message: 'Match preferences updated.',
    data: { profile: serializePublicProfile(profile, req.user, { owner: true, viewerId: req.user._id }) },
  });
});

export const uploadPhotos = asyncHandler(async (req, res) => {
  const profile = await requireMyProfile(req.user);
  const files = getUploadedFiles(req);
  if (!files.length) throw new AppError('Choose at least one photo to upload.', 422, 'NO_PHOTOS');
  if (profile.photos.length + files.length > 6) {
    throw new AppError(
      `You can keep up to 6 photos. You currently have ${profile.photos.length}.`,
      422,
      'PHOTO_LIMIT'
    );
  }

  const processed = [];
  try {
    for (const file of files) {
      const image = await processImage(file.buffer, {
        folder: 'photos',
        maxWidth: 1400,
        maxHeight: 1800,
        minWidth: 300,
        minHeight: 300,
      });
      processed.push(image);
    }
  } catch (error) {
    await removeUploads(processed.map((image) => image.url));
    throw error;
  }

  const status = config.autoApproveUploads ? 'approved' : 'pending';
  const startIndex = profile.photos.length;
  processed.forEach((image, index) => {
    profile.photos.push({
      ...image,
      status,
      isPrimary: startIndex === 0 && index === 0,
      uploadedAt: new Date(),
    });
  });

  const makePrimary = req.body.makePrimary === 'true' || req.body.makePrimary === true;
  if (makePrimary) {
    profile.photos.forEach((photo, index) => {
      photo.isPrimary = index === profile.photos.length - processed.length;
    });
  }

  recomputeCompletion(profile);
  await profile.save();

  res.status(201).json({
    success: true,
    message:
      status === 'approved' ? 'Your photos have been added.' : 'Your photos are being reviewed before they go live.',
    data: {
      photos: serializePublicProfile(profile, req.user, { owner: true, viewerId: req.user._id }).photos,
    },
  });
});

export const deletePhoto = asyncHandler(async (req, res) => {
  const profile = await requireMyProfile(req.user);
  const photo = profile.photos.id(req.params.photoId);
  if (!photo) throw new AppError('Photo not found.', 404, 'PHOTO_NOT_FOUND');
  if (profile.photos.length <= 1) {
    throw new AppError('Keep at least one profile photo so people can see who you are.', 422, 'LAST_PHOTO');
  }

  const wasPrimary = photo.isPrimary;
  const url = photo.url;
  photo.deleteOne();
  if (wasPrimary && profile.photos.length) {
    profile.photos[0].isPrimary = true;
  }
  recomputeCompletion(profile);
  await profile.save();
  await removeUpload(url);

  res.json({
    success: true,
    message: 'Photo removed.',
    data: { photos: serializePublicProfile(profile, req.user, { owner: true, viewerId: req.user._id }).photos },
  });
});

export const setPrimaryPhoto = asyncHandler(async (req, res) => {
  const profile = await requireMyProfile(req.user);
  const photo = profile.photos.id(req.params.photoId);
  if (!photo) throw new AppError('Photo not found.', 404, 'PHOTO_NOT_FOUND');
  await Profile.updateOne({ _id: profile._id }, { $set: { 'photos.$[].isPrimary': false } });
  await Profile.updateOne({ _id: profile._id, 'photos._id': photo._id }, { $set: { 'photos.$.isPrimary': true } });
  const fresh = await Profile.findById(profile._id);
  res.json({
    success: true,
    message: 'Primary photo updated.',
    data: { photos: serializePublicProfile(fresh, req.user, { owner: true, viewerId: req.user._id }).photos },
  });
});

export const requestVerification = asyncHandler(async (req, res) => {
  const profile = await requireMyProfile(req.user);
  if (profile.verification.status === 'verified') {
    return res.json({ success: true, message: 'Your profile is already verified.' });
  }
  profile.verification.status = 'pending';
  await profile.save();
  createNotification({
    recipient: req.user._id,
    type: 'verification',
    title: 'Verification request received',
    body: 'Our team will review your profile. You can keep using EKORA while you wait.',
    link: '/profile',
  });
  res.json({
    success: true,
    message: 'Verification requested. Our moderation team will review your profile.',
    data: { verification: profile.verification },
  });
});

export const boostProfile = asyncHandler(async (req, res) => {
  const profile = await requireMyProfile(req.user);
  const updatedUser = await consumeBoost(req.user);
  const boostedUntil = new Date(Date.now() + 30 * 60 * 1000);
  profile.boostedUntil = boostedUntil;
  await profile.save();
  res.json({
    success: true,
    message: 'Your profile is boosted for 30 minutes. You will appear higher in compatible discovery.',
    data: {
      boostedUntil,
      boostsRemaining: updatedUser.membership.boostsRemaining,
    },
  });
});

export const getProfileByUserId = asyncHandler(async (req, res) => {
  const targetUserId = req.params.userId;
  if (String(targetUserId) === String(req.user._id)) {
    const own = await requireMyProfile(req.user);
    return res.json({
      success: true,
      data: { profile: serializePublicProfile(own, req.user, { owner: true, viewerId: req.user._id }) },
    });
  }

  const blocked = await Block.findOne({
    $or: [
      { blocker: req.user._id, blocked: targetUserId },
      { blocker: targetUserId, blocked: req.user._id },
    ],
  });
  if (blocked) throw new AppError('This profile is not available.', 404, 'PROFILE_NOT_FOUND');

  const targetUser = await User.findOne({
    _id: targetUserId,
    status: 'active',
    onboardingComplete: true,
    role: { $ne: 'admin' },
  });
  if (!targetUser) throw new AppError('This profile is not available.', 404, 'PROFILE_NOT_FOUND');

  const profile = await Profile.findOne({ user: targetUser._id });
  if (!profile || profile.moderationStatus === 'hidden') {
    throw new AppError('This profile is not available.', 404, 'PROFILE_NOT_FOUND');
  }

  const viewerProfile = await requireMyProfile(req.user);
  const viewerLike = await Like.findOne({ from: req.user._id, to: targetUser._id });

  Profile.updateOne({ _id: profile._id }, { $inc: { profileViews: 1 } }).catch(() => {});

  const compatibility = calculateCompatibility(req.user, viewerProfile, targetUser, profile);
  res.json({
    success: true,
    data: {
      profile: serializePublicProfile(profile, targetUser, {
        viewerId: req.user._id,
        compatibility,
      }),
      viewerAction: viewerLike ? viewerLike.type : null,
    },
  });
});
