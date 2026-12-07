import mongoose from 'mongoose';
import Block from '../models/Block.js';
import Community from '../models/Community.js';
import CommunityMember from '../models/CommunityMember.js';
import Match from '../models/Match.js';
import Story from '../models/Story.js';
import StoryReaction, { STORY_REACTIONS } from '../models/StoryReaction.js';
import StoryReply from '../models/StoryReply.js';
import StoryView from '../models/StoryView.js';
import User from '../models/User.js';
import { removeUpload } from '../services/imageService.js';
import { createNotification } from '../services/notificationService.js';
import {
  buildStoryTray,
  canViewStory,
  createStoryMedia,
  emitNewStory,
  findViewableStory,
  getViewerContext,
  loadOwnerCommunities,
  MAX_ACTIVE_STORIES,
  parseOverlaysInput,
  prepareAudience,
  removeStoryMedia,
  serializeStory,
  STORY_TTL_MS,
  storyActorPayload,
  storyMediaPath,
  validateCaption,
} from '../services/storyService.js';
import { emitToUser } from '../sockets/emitter.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

const ownerPopulate = {
  path: 'owner',
  select: 'profile',
  populate: { path: 'profile', select: 'firstName lastName photos dob city state' },
};

const replyAuthorPopulate = {
  path: 'author',
  select: 'profile',
  populate: { path: 'profile', select: 'firstName lastName photos dob city state' },
};

const viewerPopulate = {
  path: 'viewer',
  select: 'profile',
  populate: { path: 'profile', select: 'firstName lastName photos dob city state' },
};

function personCard(user) {
  return storyActorPayload(user);
}

async function actorCard(userId) {
  const user = await User.findById(userId).select('profile').populate({
    path: 'profile',
    select: 'firstName lastName photos dob city state',
  });
  return user ? personCard(user) : null;
}

function replyPayload(reply) {
  return {
    id: String(reply._id),
    text: reply.text,
    createdAt: reply.createdAt,
    readAt: reply.readAt,
    author: reply.author?.profile ? personCard(reply.author) : null,
  };
}

export const getStoryTray = asyncHandler(async (req, res) => {
  const data = await buildStoryTray(req.user._id);
  res.json({ success: true, data });
});

export const getAudienceOptions = asyncHandler(async (req, res) => {
  const context = await getViewerContext(req.user._id);
  const memberships = await CommunityMember.find({ user: req.user._id, status: 'active' })
    .select('community role')
    .populate({ path: 'community', select: 'name avatar memberCount status' })
    .lean();
  const activeMemberships = memberships.filter(
    (membership) => membership.community && membership.community.status === 'active'
  );
  const communityIds = activeMemberships.map((membership) => membership.community._id);
  const communityNameById = new Map(
    activeMemberships.map((membership) => [String(membership.community._id), membership.community.name])
  );

  const [matches, communityMembers] = await Promise.all([
    Match.find({ users: req.user._id, status: 'active' })
      .populate({
        path: 'users',
        select: 'profile status onboardingComplete role',
        populate: { path: 'profile', select: 'firstName lastName photos dob city state' },
      })
      .lean(),
    communityIds.length
      ? CommunityMember.find({
          community: { $in: communityIds },
          status: 'active',
          user: { $ne: req.user._id },
        })
          .select('user community')
          .populate({
            path: 'user',
            select: 'profile status onboardingComplete role',
            populate: { path: 'profile', select: 'firstName lastName photos dob city state' },
          })
          .limit(300)
          .lean()
      : Promise.resolve([]),
  ]);

  const people = new Map();
  const addPerson = (user, { isMatch = false, communityId = null } = {}) => {
    if (!user || user.status !== 'active' || !user.onboardingComplete || user.role === 'admin') return;
    const userId = String(user._id);
    if (userId === String(req.user._id) || context.blockedIds.has(userId)) return;
    if (!people.has(userId)) {
      people.set(userId, {
        ...personCard(user),
        isMatch: false,
        communities: [],
      });
    }
    const person = people.get(userId);
    if (isMatch) person.isMatch = true;
    if (communityId) {
      const communityKey = String(communityId);
      if (!person.communities.some((community) => community.id === communityKey)) {
        person.communities.push({
          id: communityKey,
          name: communityNameById.get(communityKey) || 'Community',
        });
      }
    }
  };

  matches.forEach((match) => {
    match.users
      .filter((user) => String(user._id) !== String(req.user._id))
      .forEach((user) => addPerson(user, { isMatch: true }));
  });
  communityMembers.forEach((membership) => addPerson(membership.user, { communityId: membership.community }));

  const sortedPeople = [...people.values()].sort((first, second) => {
    if (first.isMatch !== second.isMatch) return first.isMatch ? -1 : 1;
    return first.firstName.localeCompare(second.firstName);
  });

  res.json({
    success: true,
    data: {
      matchesCount: sortedPeople.filter((person) => person.isMatch).length,
      people: sortedPeople,
      communities: activeMemberships.map((membership) => ({
        id: String(membership.community._id),
        name: membership.community.name,
        avatar: membership.community.avatar?.url || null,
        memberCount: membership.community.memberCount || 0,
        role: membership.role,
      })),
    },
  });
});

export const createStory = asyncHandler(async (req, res) => {
  const caption = validateCaption(req.body?.caption);
  const overlays = parseOverlaysInput(req.body?.overlays);
  const { audience } = await prepareAudience(req.user._id, req.body?.audience);

  const activeCount = await Story.countDocuments({
    owner: req.user._id,
    expiresAt: { $gt: new Date() },
  });
  if (activeCount >= MAX_ACTIVE_STORIES) {
    throw new AppError(
      `You can keep up to ${MAX_ACTIVE_STORIES} active stories at a time. Delete one before adding another.`,
      422,
      'TOO_MANY_STORIES'
    );
  }

  let media;
  try {
    ({ media } = await createStoryMedia(req.file, req.body?.durationMs));
    const story = await Story.create({
      owner: req.user._id,
      media,
      caption,
      overlays,
      audience,
      expiresAt: new Date(Date.now() + STORY_TTL_MS),
    });
    const populated = await Story.findById(story._id).populate(ownerPopulate);
    const payload = serializeStory(populated, {
      owner: populated.owner,
      isOwner: true,
      viewed: true,
    });
    emitNewStory(populated, audience, req.user._id).catch((error) =>
      console.error('[stories] could not emit new story:', error.message)
    );
    emitToUser(req.user._id, 'story:new', payload);
    res.status(201).json({
      success: true,
      data: { story: payload },
      message: 'Your story is live for the next 24 hours.',
    });
  } catch (error) {
    if (media?.filename) {
      await removeUpload(`/uploads/private/stories/${media.filename}`).catch(() => {});
    }
    throw error;
  }
});

export const getStory = asyncHandler(async (req, res) => {
  const story = await findViewableStory(req.params.storyId, req.user._id);
  const isOwner = String(story.owner?._id || story.owner) === String(req.user._id);
  const [view, reaction] = await Promise.all([
    isOwner
      ? Promise.resolve(null)
      : StoryView.findOne({ story: story._id, viewer: req.user._id }).select('_id').lean(),
    StoryReaction.findOne({ story: story._id, user: req.user._id }).select('emoji').lean(),
  ]);
  res.json({
    success: true,
    data: {
      story: serializeStory(story, {
        owner: story.owner,
        isOwner,
        viewed: Boolean(view),
        myReaction: reaction?.emoji || null,
      }),
    },
  });
});

export const viewStory = asyncHandler(async (req, res) => {
  const story = await findViewableStory(req.params.storyId, req.user._id);
  const ownerId = String(story.owner?._id || story.owner);
  if (ownerId === String(req.user._id)) {
    return res.json({ success: true, data: { viewed: false } });
  }

  const result = await StoryView.updateOne(
    { story: story._id, viewer: req.user._id },
    { $setOnInsert: { viewedAt: new Date() } },
    { upsert: true }
  );
  if (result.upsertedCount) {
    const updated = await Story.findOneAndUpdate(
      { _id: story._id, expiresAt: { $gt: new Date() } },
      { $inc: { viewCount: 1 } },
      { new: true }
    ).select('viewCount');
    const viewer = await actorCard(req.user._id);
    emitToUser(ownerId, 'story:view', {
      storyId: String(story._id),
      viewer,
      viewCount: updated?.viewCount || 0,
    });
  }
  res.json({ success: true, data: { viewed: true } });
});

export const reactToStory = asyncHandler(async (req, res) => {
  const emoji = String(req.body?.emoji || '').trim();
  if (!STORY_REACTIONS.includes(emoji)) {
    throw new AppError('Choose a valid reaction.', 422, 'INVALID_REACTION');
  }
  const story = await findViewableStory(req.params.storyId, req.user._id);
  const ownerId = String(story.owner?._id || story.owner);
  if (ownerId === String(req.user._id)) {
    throw new AppError('You cannot react to your own story.', 422, 'SELF_REACTION');
  }

  const existing = await StoryReaction.findOne({ story: story._id, user: req.user._id });
  let reaction = emoji;
  let removed = false;
  if (existing?.emoji === emoji) {
    await existing.deleteOne();
    reaction = null;
    removed = true;
  } else if (existing) {
    existing.emoji = emoji;
    await existing.save();
  } else {
    await StoryReaction.create({ story: story._id, user: req.user._id, emoji });
  }

  const reactionCount = await StoryReaction.countDocuments({ story: story._id });
  await Story.updateOne({ _id: story._id }, { $set: { reactionCount } });

  if (!removed) {
    const actor = await actorCard(req.user._id);
    const name = actor?.firstName || 'Someone';
    emitToUser(ownerId, 'story:reaction', {
      storyId: String(story._id),
      emoji,
      reactionCount,
      actor,
    });
    await createNotification({
      recipient: ownerId,
      actor: req.user._id,
      type: 'story',
      title: 'New story reaction',
      body: `${name} reacted ${emoji} to your story.`,
      link: `/stories?story=${String(story._id)}`,
    });
  }

  res.json({
    success: true,
    data: { reaction, removed },
    message: removed ? 'Reaction removed.' : 'Reaction sent.',
  });
});

export const replyToStory = asyncHandler(async (req, res) => {
  const text = String(req.body?.text ?? '')
    .replace(/\u0000/g, '')
    .trim();
  if (!text) throw new AppError('Write a reply first.', 422, 'REPLY_REQUIRED');
  if (text.length > 500) throw new AppError('Keep replies under 500 characters.', 422, 'REPLY_TOO_LONG');

  const story = await findViewableStory(req.params.storyId, req.user._id);
  const ownerId = String(story.owner?._id || story.owner);
  if (ownerId === String(req.user._id)) {
    throw new AppError('You cannot reply to your own story.', 422, 'SELF_REPLY');
  }

  const reply = await StoryReply.create({
    story: story._id,
    owner: ownerId,
    author: req.user._id,
    text,
  });
  const replyCount = await StoryReply.countDocuments({ story: story._id });
  await Story.updateOne({ _id: story._id }, { $set: { replyCount } });

  const actor = await actorCard(req.user._id);
  emitToUser(ownerId, 'story:reply', {
    storyId: String(story._id),
    reply: {
      id: String(reply._id),
      text: reply.text,
      createdAt: reply.createdAt,
      readAt: null,
      author: actor,
    },
  });
  await createNotification({
    recipient: ownerId,
    actor: req.user._id,
    type: 'story',
    title: 'New private story reply',
    body: `${actor?.firstName || 'Someone'}: ${text.slice(0, 140)}`,
    link: `/stories?story=${String(story._id)}`,
  });

  res.status(201).json({
    success: true,
    data: { reply: { id: String(reply._id), text: reply.text, createdAt: reply.createdAt } },
    message: 'Reply sent privately.',
  });
});

export const getStoryInsights = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.storyId)) {
    throw new AppError('Story not found.', 404, 'STORY_NOT_FOUND');
  }
  const story = await Story.findOne({
    _id: req.params.storyId,
    owner: req.user._id,
    expiresAt: { $gt: new Date() },
  });
  if (!story) throw new AppError('Story not found or already expired.', 404, 'STORY_NOT_FOUND');

  const [views, replies, reactionRows, communities] = await Promise.all([
    StoryView.find({ story: story._id })
      .sort({ viewedAt: -1 })
      .limit(200)
      .populate(viewerPopulate)
      .lean(),
    StoryReply.find({ story: story._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate(replyAuthorPopulate)
      .lean(),
    StoryReaction.aggregate([
      { $match: { story: story._id } },
      { $group: { _id: '$emoji', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    story.audience?.communities?.length
      ? Community.find({ _id: { $in: story.audience.communities } }).select('name avatar').lean()
      : Promise.resolve([]),
  ]);

  await StoryReply.updateMany(
    { story: story._id, readAt: null },
    { $set: { readAt: new Date() } }
  );

  res.json({
    success: true,
    data: {
      storyId: String(story._id),
      viewCount: story.viewCount || 0,
      reactionCount: story.reactionCount || 0,
      replyCount: story.replyCount || 0,
      viewers: views
        .filter((view) => view.viewer?.profile)
        .map((view) => ({ ...personCard(view.viewer), viewedAt: view.viewedAt })),
      replies: replies
        .filter((reply) => reply.author?.profile)
        .map((reply) => replyPayload(reply)),
      reactions: reactionRows.map((row) => ({ emoji: row._id, count: row.count })),
      audience: {
        matches: Boolean(story.audience?.matches),
        communities: communities.map((community) => ({
          id: String(community._id),
          name: community.name,
          avatar: community.avatar?.url || null,
        })),
        peopleCount: story.audience?.users?.length || 0,
      },
    },
  });
});

export const deleteStory = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.storyId)) {
    throw new AppError('Story not found.', 404, 'STORY_NOT_FOUND');
  }
  const story = await Story.findById(req.params.storyId);
  if (!story) throw new AppError('Story not found.', 404, 'STORY_NOT_FOUND');
  if (String(story.owner) !== String(req.user._id)) {
    throw new AppError('You can only delete your own story.', 403, 'FORBIDDEN');
  }

  await removeStoryMedia(story);
  await Promise.all([
    StoryView.deleteMany({ story: story._id }),
    StoryReaction.deleteMany({ story: story._id }),
    StoryReply.deleteMany({ story: story._id }),
    Story.deleteOne({ _id: story._id }),
  ]);
  emitToUser(req.user._id, 'story:removed', { storyId: String(story._id) });
  res.json({ success: true, message: 'Story deleted.' });
});

export const getStoryMedia = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.storyId)) {
    throw new AppError('Story not found.', 404, 'STORY_NOT_FOUND');
  }
  const story = await Story.findOne({
    _id: req.params.storyId,
    expiresAt: { $gt: new Date() },
  }).select('owner media audience expiresAt');
  if (!story || !story.media?.filename) {
    throw new AppError('This story has expired or is no longer available.', 404, 'STORY_NOT_FOUND');
  }
  const ownerId = String(story.owner);
  const context = await getViewerContext(req.user._id);
  await loadOwnerCommunities(context, [ownerId]);
  if (!canViewStory(story, req.user._id, context)) {
    throw new AppError('This story is private or no longer available.', 404, 'STORY_NOT_FOUND');
  }
  const target = storyMediaPath(story);
  if (!target) throw new AppError('Story media not found.', 404, 'STORY_NOT_FOUND');

  res.setHeader('Cache-Control', 'private, max-age=1800');
  res.setHeader('Content-Type', story.media.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(target, (error) => {
    if (error && !res.headersSent) {
      res.status(404).json({ success: false, message: 'Story media not found.', code: 'STORY_NOT_FOUND' });
    }
  });
});

export const getStoryMeta = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    data: {
      reactions: STORY_REACTIONS,
      maxVideoSeconds: 30,
      expiresAfterHours: 24,
      maxActiveStories: MAX_ACTIVE_STORIES,
    },
  });
});
