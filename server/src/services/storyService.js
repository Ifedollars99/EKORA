import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import Block from '../models/Block.js';
import Community from '../models/Community.js';
import CommunityMember from '../models/CommunityMember.js';
import Match from '../models/Match.js';
import Story from '../models/Story.js';
import StoryReaction from '../models/StoryReaction.js';
import StoryReply from '../models/StoryReply.js';
import StoryView from '../models/StoryView.js';
import User from '../models/User.js';
import config from '../config/env.js';
import { absoluteUploadPath, processImage, removeUpload } from './imageService.js';
import { emitToUser } from '../sockets/emitter.js';
import { AppError } from '../utils/AppError.js';
import { randomFileName } from '../utils/tokens.js';

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
export const MAX_VIDEO_DURATION_MS = 30 * 1000;
export const MAX_ACTIVE_STORIES = 30;

const STORY_FOLDER = 'private/stories';
const VIDEO_TYPES = new Map([
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov'],
  ['video/x-m4v', 'mp4'],
]);

const ownerPopulate = {
  path: 'owner',
  select: 'profile status onboardingComplete',
  populate: { path: 'profile', select: 'firstName lastName photos dob city state' },
};

const actorPopulate = {
  path: 'author',
  select: 'profile',
  populate: { path: 'profile', select: 'firstName lastName photos dob city state' },
};

function toObjectId(value, label) {
  const id = String(value || '');
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(`Choose a valid ${label}.`, 422, 'VALIDATION_ERROR');
  }
  return new mongoose.Types.ObjectId(id);
}

function uniqueIds(values, label) {
  if (!Array.isArray(values)) return [];
  const unique = [...new Set(values.map((value) => String(value || '')).filter(Boolean))];
  return unique.map((value) => toObjectId(value, label));
}

export function parseJsonObject(value, label) {
  if (value === undefined || value === null || value === '') return {};
  if (typeof value === 'object' && !Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(String(value));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
    return parsed;
  } catch {
    throw new AppError(`${label} could not be read. Please try again.`, 422, 'VALIDATION_ERROR');
  }
}

export function parseAudienceInput(value) {
  const raw = parseJsonObject(value, 'Audience');
  const matches = ['true', '1', true].includes(raw.matches);
  const communities = uniqueIds(raw.communities || raw.communityIds || [], 'community');
  const users = uniqueIds(raw.users || raw.userIds || raw.viewers || [], 'person');
  if (!matches && !communities.length && !users.length) {
    throw new AppError(
      'Choose at least one person, match or community. Stories are never shared with everyone by default.',
      422,
      'AUDIENCE_REQUIRED'
    );
  }
  return { matches, communities, users };
}

function clampNumber(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function parseOverlaysInput(value) {
  if (value === undefined || value === null || value === '') return [];
  let list;
  if (Array.isArray(value)) {
    list = value;
  } else {
    try {
      list = JSON.parse(String(value));
    } catch {
      throw new AppError('Your overlays could not be read. Please try again.', 422, 'INVALID_OVERLAYS');
    }
  }
  if (!Array.isArray(list)) {
    throw new AppError('Your overlays could not be read. Please try again.', 422, 'INVALID_OVERLAYS');
  }
  if (list.length > 8) {
    throw new AppError('Add up to 8 text or emoji overlays.', 422, 'TOO_MANY_OVERLAYS');
  }
  return list.map((overlay) => {
    const text = String(overlay?.text ?? '').replace(/\u0000/g, '').trim().slice(0, 120);
    if (!text) throw new AppError('Overlay text cannot be empty.', 422, 'INVALID_OVERLAY');
    const type = overlay?.type === 'emoji' ? 'emoji' : 'text';
    const color = /^#[0-9a-f]{3,8}$/i.test(String(overlay?.color || '')) ? String(overlay.color) : '#FFFFFF';
    return {
      type,
      text,
      x: clampNumber(overlay?.x, 50, 0, 100),
      y: clampNumber(overlay?.y, 50, 0, 100),
      size: clampNumber(overlay?.size, type === 'emoji' ? 42 : 28, 14, 64),
      color,
      rotation: clampNumber(overlay?.rotation, 0, -30, 30),
    };
  });
}

export function validateCaption(value) {
  const caption = String(value ?? '').replace(/\u0000/g, '').trim();
  if (caption.length > 300) {
    throw new AppError('Keep your caption under 300 characters.', 422, 'CAPTION_TOO_LONG');
  }
  return caption;
}

function approvedPhoto(profile) {
  const photos = Array.isArray(profile?.photos) ? profile.photos : [];
  const approved = photos.filter((photo) => !photo.status || photo.status === 'approved');
  return approved.find((photo) => photo.isPrimary)?.url || approved[0]?.url || null;
}

function ageFromDob(dob) {
  if (!dob) return null;
  const date = new Date(dob);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const month = now.getUTCMonth() - date.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < date.getUTCDate())) age -= 1;
  return age;
}

export function storyActorPayload(user) {
  const profile = user?.profile || {};
  return {
    id: String(user?._id || user?.id || ''),
    firstName: profile.firstName || 'EKORA member',
    lastInitial: profile.lastName ? String(profile.lastName).charAt(0).toUpperCase() : '',
    photo: approvedPhoto(profile),
    age: profile.age ?? ageFromDob(profile.dob),
    city: profile.city || '',
    state: profile.state || '',
  };
}

export function serializeStory(story, { owner = null, isOwner = false, myReaction = null, viewed = false } = {}) {
  const ownerUser = owner || (story.owner?.profile ? story.owner : null);
  const overlays = (story.overlays || []).map((overlay) => ({
    type: overlay.type,
    text: overlay.text,
    x: overlay.x,
    y: overlay.y,
    size: overlay.size,
    color: overlay.color,
    rotation: overlay.rotation || 0,
  }));
  return {
    id: String(story._id),
    owner: ownerUser ? storyActorPayload(ownerUser) : null,
    media: {
      type: story.media?.type || 'image',
      width: story.media?.width || null,
      height: story.media?.height || null,
      durationMs: story.media?.durationMs || null,
      aspectRatio:
        story.media?.width && story.media?.height
          ? Number((story.media.width / story.media.height).toFixed(4))
          : null,
    },
    mediaUrl: `/api/stories/${String(story._id)}/media`,
    caption: story.caption || '',
    overlays,
    createdAt: story.createdAt,
    expiresAt: story.expiresAt,
    isOwner,
    viewed: Boolean(viewed),
    myReaction: myReaction || null,
    ...(isOwner
      ? {
          viewCount: story.viewCount || 0,
          reactionCount: story.reactionCount || 0,
          replyCount: story.replyCount || 0,
          audience: {
            matches: Boolean(story.audience?.matches),
            communities: (story.audience?.communities || []).map(String),
            users: (story.audience?.users || []).map(String),
          },
        }
      : {}),
  };
}

export async function getViewerContext(viewerId) {
  const [matches, memberships, blocks] = await Promise.all([
    Match.find({ users: viewerId, status: 'active' }).select('users').lean(),
    CommunityMember.find({ user: viewerId, status: 'active' }).select('community').lean(),
    Block.find({
      $or: [{ blocker: viewerId }, { blocked: viewerId }],
    })
      .select('blocker blocked')
      .lean(),
  ]);
  const matchPartnerIds = new Set(
    matches.flatMap((match) => match.users).map(String).filter((id) => id !== String(viewerId))
  );
  const communityIds = new Set(memberships.map((membership) => String(membership.community)));
  const blockedIds = new Set(
    blocks.map((block) => (String(block.blocker) === String(viewerId) ? block.blocked : block.blocker)).map(String)
  );
  return { matchPartnerIds, communityIds, blockedIds, ownerCommunityMap: new Map() };
}

export async function loadOwnerCommunities(context, ownerIds = []) {
  const ids = [...new Set(ownerIds.map(String).filter((id) => mongoose.isValidObjectId(id)))];
  if (!ids.length) return context;
  const memberships = await CommunityMember.find({
    user: { $in: ids },
    status: 'active',
  })
    .select('user community')
    .lean();
  const map = new Map(ids.map((id) => [id, new Set()]));
  memberships.forEach((membership) => {
    const userId = String(membership.user);
    if (!map.has(userId)) map.set(userId, new Set());
    map.get(userId).add(String(membership.community));
  });
  context.ownerCommunityMap = map;
  return context;
}

function sharesCommunity(context, ownerId) {
  const ownerCommunities = context.ownerCommunityMap.get(String(ownerId));
  if (!ownerCommunities) return false;
  for (const communityId of ownerCommunities) {
    if (context.communityIds.has(communityId)) return true;
  }
  return false;
}

export function canViewStory(story, viewerId, context) {
  if (!story || !viewerId) return false;
  if (new Date(story.expiresAt) <= new Date()) return false;
  const ownerId = String(story.owner?._id || story.owner);
  if (ownerId === String(viewerId)) return true;
  if (context.blockedIds.has(ownerId)) return false;

  const audience = story.audience || {};
  if (audience.matches && context.matchPartnerIds.has(ownerId)) return true;

  const ownerCommunities = context.ownerCommunityMap.get(ownerId) || new Set();
  const selectedCommunities = (audience.communities || []).map(String);
  if (
    selectedCommunities.some(
      (communityId) => context.communityIds.has(communityId) && ownerCommunities.has(communityId)
    )
  ) {
    return true;
  }

  const selectedUsers = (audience.users || []).map(String);
  if (
    selectedUsers.includes(String(viewerId)) &&
    (context.matchPartnerIds.has(ownerId) || sharesCommunity(context, ownerId))
  ) {
    return true;
  }

  return false;
}

export async function prepareAudience(viewerId, rawAudience) {
  const audience = parseAudienceInput(rawAudience);
  if (audience.users.some((id) => String(id) === String(viewerId))) {
    throw new AppError('You do not need to add yourself to the audience.', 422, 'SELF_AUDIENCE');
  }

  const [memberships, matchDocs] = await Promise.all([
    CommunityMember.find({ user: viewerId, status: 'active' }).select('community').lean(),
    Match.find({ users: viewerId, status: 'active' }).select('users').lean(),
  ]);
  const myCommunityIds = new Set(memberships.map((membership) => String(membership.community)));
  const matchPartnerIds = new Set(
    matchDocs.flatMap((match) => match.users).map(String).filter((id) => id !== String(viewerId))
  );

  if (audience.communities.some((id) => !myCommunityIds.has(String(id)))) {
    throw new AppError('You can only share a story to communities you belong to.', 403, 'COMMUNITY_NOT_JOINED');
  }

  if (audience.communities.length) {
    const activeCommunities = await Community.countDocuments({
      _id: { $in: audience.communities },
      status: 'active',
    });
    if (activeCommunities !== audience.communities.length) {
      throw new AppError('One of those communities is no longer available.', 404, 'COMMUNITY_NOT_FOUND');
    }
  }

  if (audience.users.length) {
    const [users, blocks] = await Promise.all([
      User.find({
        _id: { $in: audience.users },
        status: 'active',
        onboardingComplete: true,
        role: { $ne: 'admin' },
      })
        .select('_id')
        .lean(),
      Block.find({
        $or: [
          { blocker: viewerId, blocked: { $in: audience.users } },
          { blocked: viewerId, blocker: { $in: audience.users } },
        ],
      })
        .select('_id')
        .lean(),
    ]);
    if (users.length !== audience.users.length || blocks.length) {
      throw new AppError('One of those people is no longer available.', 404, 'VIEWER_NOT_FOUND');
    }

    const specificIds = audience.users.map(String);
    const directMatches = new Set([...matchPartnerIds].filter((id) => specificIds.includes(id)));
    let sharedCommunityIds = new Set();
    if (myCommunityIds.size) {
      const sharedMembers = await CommunityMember.find({
        community: { $in: [...myCommunityIds] },
        user: { $in: audience.users },
        status: 'active',
      })
        .select('user')
        .lean();
      sharedCommunityIds = new Set(sharedMembers.map((member) => String(member.user)));
    }
    const connected = specificIds.every((id) => directMatches.has(id) || sharedCommunityIds.has(id));
    if (!connected) {
      throw new AppError(
        'Choose people you are matched with or share a community with.',
        422,
        'AUDIENCE_NOT_CONNECTED'
      );
    }
  }

  let hasCommunityRecipient = false;
  if (audience.communities.length) {
    const count = await CommunityMember.countDocuments({
      community: { $in: audience.communities },
      status: 'active',
      user: { $ne: viewerId },
    });
    hasCommunityRecipient = count > 0;
  }
  const hasMatchRecipient = audience.matches && matchPartnerIds.size > 0;
  if (!hasMatchRecipient && !hasCommunityRecipient && !audience.users.length) {
    throw new AppError(
      'That audience does not include anyone yet. Add a person, community or match before posting.',
      422,
      'AUDIENCE_EMPTY'
    );
  }

  return { audience, matchPartnerIds, myCommunityIds };
}

function hasVideoSignature(buffer, mimeType) {
  if (!buffer || buffer.length < 12) return false;
  if (mimeType === 'video/webm') {
    return buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
  }
  return buffer.toString('ascii', 4, 8) === 'ftyp';
}

export async function createStoryMedia(file, durationMs) {
  if (!file) throw new AppError('Choose a photo or short video for your story.', 422, 'STORY_MEDIA_REQUIRED');
  const mimeType = String(file.mimetype || '').split(';')[0].trim().toLowerCase();
  if (mimeType.startsWith('image/')) {
    const image = await processImage(file.buffer, {
      folder: STORY_FOLDER,
      maxWidth: 1600,
      maxHeight: 2400,
      minWidth: 200,
      minHeight: 200,
      fit: 'inside',
    });
    return {
      media: {
        type: 'image',
        filename: image.filename,
        mimeType: 'image/webp',
        width: image.width,
        height: image.height,
        durationMs: null,
        size: file.size,
      },
    };
  }

  const extension = VIDEO_TYPES.get(mimeType);
  if (!extension) {
    throw new AppError('Upload a JPG, PNG, WebP, MP4 or WebM story.', 422, 'INVALID_STORY_MEDIA');
  }
  if (file.size > MAX_VIDEO_BYTES) {
    throw new AppError('Videos must be smaller than 30MB.', 422, 'VIDEO_TOO_LARGE');
  }
  if (!hasVideoSignature(file.buffer, mimeType)) {
    throw new AppError('That video file could not be read.', 422, 'INVALID_VIDEO');
  }
  const parsedDuration = Number(durationMs);
  if (Number.isFinite(parsedDuration) && parsedDuration > MAX_VIDEO_DURATION_MS) {
    throw new AppError('Keep story videos to 30 seconds or less.', 422, 'VIDEO_TOO_LONG');
  }

  const filename = randomFileName(extension);
  const folder = path.join(config.uploadDir, STORY_FOLDER);
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, filename), file.buffer);
  return {
    media: {
      type: 'video',
      filename,
      mimeType,
      width: null,
      height: null,
      durationMs: Number.isFinite(parsedDuration) && parsedDuration > 0 ? Math.round(parsedDuration) : null,
      size: file.size,
    },
  };
}

export async function removeStoryMedia(story) {
  if (!story?.media?.filename) return;
  await removeUpload(`/uploads/${STORY_FOLDER}/${story.media.filename}`);
}

export async function cleanupExpiredStories() {
  const expired = await Story.find({ expiresAt: { $lte: new Date() } })
    .select('_id media')
    .lean();
  if (!expired.length) return 0;
  await Promise.all(expired.map((story) => removeStoryMedia(story)));
  const ids = expired.map((story) => story._id);
  await Promise.all([
    Story.deleteMany({ _id: { $in: ids } }),
    StoryView.deleteMany({ story: { $in: ids } }),
    StoryReaction.deleteMany({ story: { $in: ids } }),
    StoryReply.deleteMany({ story: { $in: ids } }),
  ]);
  return expired.length;
}

export function startStoryCleanup() {
  const run = () => {
    cleanupExpiredStories()
      .then((count) => {
        if (count > 0) console.log(`[stories] removed ${count} expired stor${count === 1 ? 'y' : 'ies'}.`);
      })
      .catch((error) => console.error('[stories] expiry cleanup failed:', error.message));
  };
  run();
  const timer = setInterval(run, 10 * 60 * 1000);
  timer.unref?.();
  return timer;
}

export async function buildStoryTray(viewerId) {
  const now = new Date();
  const context = await getViewerContext(viewerId);
  const candidateQuery = {
    expiresAt: { $gt: now },
    owner: { $ne: viewerId, $nin: [...context.blockedIds] },
    $or: [],
  };
  if (context.matchPartnerIds.size) {
    candidateQuery.$or.push({
      'audience.matches': true,
      owner: { $in: [...context.matchPartnerIds] },
    });
  }
  if (context.communityIds.size) {
    candidateQuery.$or.push({ 'audience.communities': { $in: [...context.communityIds] } });
  }
  candidateQuery.$or.push({ 'audience.users': viewerId });

  const candidates = await Story.find(candidateQuery)
    .sort({ createdAt: 1 })
    .populate(ownerPopulate);
  await loadOwnerCommunities(
    context,
    candidates.map((story) => String(story.owner?._id || story.owner))
  );
  const visible = candidates.filter((story) => canViewStory(story, viewerId, context));
  const storyIds = visible.map((story) => story._id);

  const [views, reactions, mine] = await Promise.all([
    storyIds.length
      ? StoryView.find({ story: { $in: storyIds }, viewer: viewerId }).select('story').lean()
      : Promise.resolve([]),
    storyIds.length
      ? StoryReaction.find({ story: { $in: storyIds }, user: viewerId }).select('story emoji').lean()
      : Promise.resolve([]),
    Story.find({ owner: viewerId, expiresAt: { $gt: now } })
      .sort({ createdAt: 1 })
      .populate(ownerPopulate),
  ]);

  const viewedIds = new Set(views.map((view) => String(view.story)));
  const reactionMap = new Map(reactions.map((reaction) => [String(reaction.story), reaction.emoji]));
  const groupMap = new Map();

  visible.forEach((story) => {
    const ownerId = String(story.owner?._id || story.owner);
    if (!groupMap.has(ownerId)) {
      groupMap.set(ownerId, {
        owner: storyActorPayload(story.owner),
        stories: [],
        latestAt: story.createdAt,
        hasUnseen: false,
      });
    }
    const group = groupMap.get(ownerId);
    const viewed = viewedIds.has(String(story._id));
    group.stories.push(
      serializeStory(story, {
        owner: story.owner,
        isOwner: false,
        viewed,
        myReaction: reactionMap.get(String(story._id)) || null,
      })
    );
    group.latestAt = story.createdAt;
    if (!viewed) group.hasUnseen = true;
  });

  const groups = [...groupMap.values()].sort(
    (first, second) => new Date(second.latestAt) - new Date(first.latestAt)
  );
  const ownStories = mine.map((story) =>
    serializeStory(story, { owner: story.owner, isOwner: true, viewed: true })
  );

  return {
    mine: ownStories.length
      ? {
          owner: storyActorPayload(mine[0].owner),
          stories: ownStories,
          latestAt: ownStories[ownStories.length - 1].createdAt,
          hasUnseen: false,
        }
      : null,
    groups,
    meta: {
      totalGroups: groups.length,
      unseenGroups: groups.filter((group) => group.hasUnseen).length,
      activeStories: ownStories.length,
      expiresAfterHours: 24,
    },
  };
}

export async function findViewableStory(storyId, viewerId) {
  if (!mongoose.isValidObjectId(storyId)) {
    throw new AppError('Story not found.', 404, 'STORY_NOT_FOUND');
  }
  const story = await Story.findOne({ _id: storyId, expiresAt: { $gt: new Date() } }).populate(ownerPopulate);
  if (!story) throw new AppError('This story has expired or is no longer available.', 404, 'STORY_NOT_FOUND');
  const ownerId = String(story.owner?._id || story.owner);
  const context = await getViewerContext(viewerId);
  await loadOwnerCommunities(context, [ownerId]);
  if (!canViewStory(story, viewerId, context)) {
    throw new AppError('This story is private or no longer available.', 404, 'STORY_NOT_FOUND');
  }
  return story;
}

export async function emitNewStory(story, audience, ownerId) {
  const owner = await User.findById(ownerId).select('profile').populate({
    path: 'profile',
    select: 'firstName lastName photos dob city state',
  });
  if (!owner) return;
  const recipientIds = new Set();
  if (audience.matches) {
    const matches = await Match.find({ users: ownerId, status: 'active' }).select('users').lean();
    matches.flatMap((match) => match.users).forEach((id) => recipientIds.add(String(id)));
  }
  audience.users.forEach((id) => recipientIds.add(String(id)));
  if (audience.communities.length) {
    const members = await CommunityMember.find({
      community: { $in: audience.communities },
      status: 'active',
    })
      .select('user')
      .lean();
    members.forEach((member) => recipientIds.add(String(member.user)));
  }
  recipientIds.delete(String(ownerId));
  if (recipientIds.size) {
    const blocks = await Block.find({
      $or: [{ blocker: ownerId }, { blocked: ownerId }],
    })
      .select('blocker blocked')
      .lean();
    blocks.forEach((block) => {
      recipientIds.delete(String(block.blocker));
      recipientIds.delete(String(block.blocked));
    });
  }
  if (!recipientIds.size) return;
  const payload = serializeStory(story, { owner, isOwner: false, viewed: false });
  recipientIds.forEach((recipientId) => emitToUser(recipientId, 'story:new', payload));
}

export function storyMediaPath(story) {
  return absoluteUploadPath(`/uploads/${STORY_FOLDER}/${story.media.filename}`);
}
