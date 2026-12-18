import path from 'node:path';
import mongoose from 'mongoose';
import Community from '../models/Community.js';
import CommunityInvitation from '../models/CommunityInvitation.js';
import CommunityJoinRequest from '../models/CommunityJoinRequest.js';
import CommunityMember from '../models/CommunityMember.js';
import CommunityMessage from '../models/CommunityMessage.js';
import Profile from '../models/Profile.js';
import User from '../models/User.js';
import { processImage, absoluteUploadPath, removeUpload } from '../services/imageService.js';
import { createNotification } from '../services/notificationService.js';
import {
  compactCommunityStreak,
  ensureCommunityStreak,
  evaluateCommunityDay,
  getCommunityStreakCompacts,
  getCommunityStreakSummary,
  recordCommunityStreakActivity,
  updateCommunityStreakSettings,
} from '../services/communityStreakService.js';
import {
  buildInvitationContext,
  communityDetail,
  communitySummary,
  emitMembershipUpdate,
  invitationPayload,
  joinRequestPayload,
  loadCommunity,
  loadMembership,
  memberPayload,
  messagePayload,
  notifyCommunityStaff,
  permissionsFor,
  requireManager,
  requireMembership,
  requireOwner,
  requireStaff,
  syncMemberCount,
  unreadForCommunity,
  uniqueCommunitySlug,
} from '../services/communityService.js';
import { emitToCommunity, emitToUser } from '../sockets/emitter.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import {
  COMMUNITY_CATEGORIES,
  COMMUNITY_CATEGORY_VALUES,
  COMMUNITY_ROLES,
  COMMUNITY_STREAK_ACTIVITY_TYPES,
  COMMUNITY_STREAK_MILESTONES,
  COMMUNITY_STREAK_THRESHOLD_TYPES,
  COMMUNITY_VISIBILITIES,
} from '../utils/constants.js';
import {
  normalizeCommunityRole,
  validateCommunityAppreciationNote,
  validateCommunityInput,
  validateCommunityMessage,
  validateCommunityStreakSettings,
  validateInvitationMessage,
  validateJoinMessage,
  validateMuteHours,
} from '../validators/communityValidators.js';

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PAGE_SIZE = 12;

function pagination(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(query.limit) || PAGE_SIZE));
  return { page, limit, skip: (page - 1) * limit };
}

async function activateMembership(community, userId, { invitedBy = null } = {}) {
  const existing = await CommunityMember.findOne({ community: community._id, user: userId });
  if (existing?.status === 'banned') {
    throw new AppError('You are not able to join this community.', 403, 'COMMUNITY_BANNED');
  }
  const now = new Date();
  const membership =
    existing ||
    (await CommunityMember.create({
      community: community._id,
      user: userId,
      role: 'member',
      status: 'active',
      joinedAt: now,
      invitedBy,
      lastReadAt: now,
    }));
  if (existing) {
    existing.status = 'active';
    existing.role = existing.role === 'owner' ? 'owner' : existing.role || 'member';
    existing.joinedAt = now;
    existing.lastReadAt = now;
    existing.invitedBy = invitedBy || existing.invitedBy;
    existing.mutedUntil = null;
    await existing.save();
  }
  const memberCount = await syncMemberCount(community._id);
  community.memberCount = memberCount;
  await Community.updateOne({ _id: community._id }, { $set: { lastActivityAt: now } });
  emitMembershipUpdate(userId, community._id, { action: 'joined' });
  return membership;
}

function memberSort(a, b) {
  const weight = { owner: 0, admin: 1, moderator: 2, member: 3 };
  const roleDifference = (weight[a.role] ?? 9) - (weight[b.role] ?? 9);
  if (roleDifference) return roleDifference;
  const aName = String(a.user?.profile?.firstName || '');
  const bName = String(b.user?.profile?.firstName || '');
  return aName.localeCompare(bName);
}

async function populateMessage(message) {
  return message.populate({
    path: 'sender',
    select: 'profile',
    populate: { path: 'profile', select: 'firstName lastName photos' },
  });
}

async function refreshCommunityActivity(communityId) {
  const [latest, visibleCount] = await Promise.all([
    CommunityMessage.findOne({ community: communityId, hidden: false }).sort({ createdAt: -1 }),
    CommunityMessage.countDocuments({ community: communityId, hidden: false }),
  ]);
  const update = {
    messageCount: visibleCount,
    lastActivityAt: latest?.createdAt || new Date(),
    lastMessage: latest
      ? {
          text: latest.type === 'image' ? latest.text || 'Photo' : latest.text.slice(0, 180),
          sender: latest.sender,
          type: latest.type,
          at: latest.createdAt,
        }
      : null,
  };
  await Community.updateOne({ _id: communityId }, { $set: update });
  return update;
}

export const getCommunityMeta = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    data: {
      categories: COMMUNITY_CATEGORIES,
      roles: COMMUNITY_ROLES,
      visibilities: COMMUNITY_VISIBILITIES,
      streakActivityTypes: COMMUNITY_STREAK_ACTIVITY_TYPES,
      streakThresholdTypes: COMMUNITY_STREAK_THRESHOLD_TYPES,
      streakMilestones: COMMUNITY_STREAK_MILESTONES,
    },
  });
});

export const listCommunities = asyncHandler(async (req, res) => {
  const scope = ['discover', 'mine', 'all'].includes(req.query.scope) ? req.query.scope : 'discover';
  const { page, limit, skip } = pagination(req.query);
  const query = { status: 'active' };

  let memberDocs = [];
  if (scope === 'mine') {
    memberDocs = await CommunityMember.find({ user: req.user._id, status: 'active' })
      .select('community role joinedAt lastReadAt mutedUntil')
      .lean();
    const ids = memberDocs.map((item) => item.community);
    if (!ids.length) {
      return res.json({
        success: true,
        data: { communities: [], meta: { total: 0, page, pages: 0, scope } },
      });
    }
    query._id = { $in: ids };
  }

  if (req.query.category && COMMUNITY_CATEGORY_VALUES.includes(req.query.category)) {
    query.category = req.query.category;
  }
  if (['public', 'private'].includes(req.query.visibility)) {
    query.visibility = req.query.visibility;
  }
  const search = String(req.query.q || '').trim().slice(0, 80);
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ name: regex }, { description: regex }, { tags: regex }, { city: regex }, { state: regex }];
  }

  const sort =
    req.query.sort === 'members'
      ? { featured: -1, memberCount: -1, lastActivityAt: -1 }
      : req.query.sort === 'newest'
        ? { featured: -1, createdAt: -1 }
        : req.query.sort === 'name'
          ? { name: 1 }
          : { featured: -1, lastActivityAt: -1 };

  const [total, communities] = await Promise.all([
    Community.countDocuments(query),
    Community.find(query).sort(sort).skip(skip).limit(limit),
  ]);

  const ids = communities.map((community) => community._id);
  const membershipMap = new Map(memberDocs.map((item) => [String(item.community), item]));
  if (scope !== 'mine' && ids.length) {
    const memberships = await CommunityMember.find({ community: { $in: ids }, user: req.user._id }).lean();
    memberships.forEach((item) => membershipMap.set(String(item.community), item));
  }

  const [pendingRequests, invitations] = ids.length
    ? await Promise.all([
        CommunityJoinRequest.find({
          community: { $in: ids },
          user: req.user._id,
          status: 'pending',
        }).lean(),
        CommunityInvitation.find({
          community: { $in: ids },
          invitee: req.user._id,
          status: 'pending',
          expiresAt: { $gt: new Date() },
        }).lean(),
      ])
    : [[], []];

  const requestMap = new Map(pendingRequests.map((item) => [String(item.community), item]));
  const invitationMap = new Map(invitations.map((item) => [String(item.community), item]));
  const streakMap = await getCommunityStreakCompacts(ids);

  const serialized = await Promise.all(
    communities.map(async (community) => {
      const membership = membershipMap.get(String(community._id)) || null;
      const unreadCount =
        membership?.status === 'active'
          ? await unreadForCommunity(community._id, req.user._id, membership)
          : 0;
      return communitySummary(community, {
        membership,
        pendingRequest: requestMap.get(String(community._id)) || null,
        invitation: invitationMap.get(String(community._id)) || null,
        unreadCount,
        streak:
          membership?.status === 'active'
            ? streakMap.get(String(community._id)) || null
            : null,
      });
    })
  );

  res.json({
    success: true,
    data: {
      communities: serialized,
      meta: { total, page, pages: Math.ceil(total / limit), scope },
    },
  });
});

export const getUnreadSummary = asyncHandler(async (req, res) => {
  const memberships = await CommunityMember.find({ user: req.user._id, status: 'active' }).lean();
  let unread = 0;
  if (memberships.length) {
    const counts = await Promise.all(
      memberships.map((membership) => unreadForCommunity(membership.community, req.user._id, membership))
    );
    unread = counts.reduce((total, count) => total + count, 0);
  }
  const [invitations, pendingRequests] = await Promise.all([
    CommunityInvitation.countDocuments({
      invitee: req.user._id,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    }),
    CommunityJoinRequest.countDocuments({
      community: { $in: memberships.map((membership) => membership.community) },
      status: 'pending',
    }),
  ]);
  res.json({
    success: true,
    data: { unread, invitations, pendingRequests, joined: memberships.length },
  });
});

export const getMyInvitations = asyncHandler(async (req, res) => {
  await CommunityInvitation.updateMany(
    { invitee: req.user._id, status: 'pending', expiresAt: { $lte: new Date() } },
    { $set: { status: 'expired' } }
  );
  const invitations = await CommunityInvitation.find({
    invitee: req.user._id,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .populate({ path: 'community', select: 'name slug category visibility avatar cover memberCount description' })
    .populate({
      path: 'inviter',
      select: 'profile',
      populate: { path: 'profile', select: 'firstName photos' },
    });
  res.json({
    success: true,
    data: { invitations: invitations.map(invitationPayload) },
  });
});

export const createCommunity = asyncHandler(async (req, res) => {
  const payload = validateCommunityInput(req.body);
  const slug = await uniqueCommunitySlug(payload.name);
  const community = await Community.create({
    ...payload,
    slug,
    createdBy: req.user._id,
    memberCount: 1,
    lastActivityAt: new Date(),
  });
  let membership;
  try {
    membership = await CommunityMember.create({
      community: community._id,
      user: req.user._id,
      role: 'owner',
      status: 'active',
      joinedAt: new Date(),
      lastReadAt: new Date(),
    });
  } catch (error) {
    await Community.deleteOne({ _id: community._id });
    throw error;
  }
  community.memberCount = 1;
  const streak = await ensureCommunityStreak(community._id).catch(() => null);
  res.status(201).json({
    success: true,
    data: {
      community: communityDetail(community, {
        membership,
        streak: streak ? compactCommunityStreak(streak) : null,
      }),
    },
    message: 'Community created.',
  });
});

export const getCommunity = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await loadMembership(community._id, req.user._id);
  const [pendingRequest, invitation, unreadCount, streak] = await Promise.all([
    CommunityJoinRequest.findOne({ community: community._id, user: req.user._id, status: 'pending' }),
    CommunityInvitation.findOne({
      community: community._id,
      invitee: req.user._id,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    }),
    membership?.status === 'active'
      ? unreadForCommunity(community._id, req.user._id, membership)
      : Promise.resolve(0),
    membership?.status === 'active'
      ? getCommunityStreakSummary(community, req.user._id)
      : Promise.resolve(null),
  ]);
  res.json({
    success: true,
    data: {
      community: {
        ...communityDetail(community, {
          membership,
          pendingRequest,
          invitation,
          unreadCount,
          streak,
        }),
        isBanned: membership?.status === 'banned',
      },
    },
  });
});

export const updateCommunity = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireManager(community._id, req.user._id);
  const payload = validateCommunityInput(req.body, { partial: true });
  const { settings, ...fields } = payload;
  Object.assign(community, fields);
  if (settings) {
    community.settings = { ...community.settings.toObject?.(), ...settings };
  }
  await community.save();
  res.json({
    success: true,
    data: { community: communityDetail(community, { membership }) },
    message: 'Community updated.',
  });
});

export const uploadCommunityAvatar = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireManager(community._id, req.user._id);
  if (!req.file) throw new AppError('Choose an image to upload.', 422, 'IMAGE_REQUIRED');
  const image = await processImage(req.file.buffer, {
    folder: 'communities',
    maxWidth: 600,
    maxHeight: 600,
    minWidth: 120,
    minHeight: 120,
    fit: 'cover',
  });
  const previous = community.avatar;
  community.avatar = image;
  await community.save();
  if (previous?.url) await removeUpload(previous.url);
  res.json({
    success: true,
    data: { community: communityDetail(community, { membership }) },
    message: 'Community photo updated.',
  });
});

export const uploadCommunityCover = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireManager(community._id, req.user._id);
  if (!req.file) throw new AppError('Choose an image to upload.', 422, 'IMAGE_REQUIRED');
  const image = await processImage(req.file.buffer, {
    folder: 'communities',
    maxWidth: 1600,
    maxHeight: 900,
    minWidth: 300,
    minHeight: 160,
    fit: 'cover',
  });
  const previous = community.cover;
  community.cover = image;
  await community.save();
  if (previous?.url) await removeUpload(previous.url);
  res.json({
    success: true,
    data: { community: communityDetail(community, { membership }) },
    message: 'Community cover updated.',
  });
});

export const joinCommunity = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await loadMembership(community._id, req.user._id);
  if (membership?.status === 'active') {
    return res.json({
      success: true,
      data: { status: 'joined', community: communityDetail(community, { membership }) },
      message: 'You are already a member.',
    });
  }
  if (membership?.status === 'banned') {
    throw new AppError('You are not able to join this community.', 403, 'COMMUNITY_BANNED');
  }

  const invitation = await CommunityInvitation.findOne({
    community: community._id,
    invitee: req.user._id,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  });
  if (invitation || community.visibility === 'public') {
    const joined = await activateMembership(community, req.user._id, {
      invitedBy: invitation?.inviter || null,
    });
    if (invitation) {
      invitation.status = 'accepted';
      invitation.respondedAt = new Date();
      await invitation.save();
    }
    return res.status(201).json({
      success: true,
      data: { status: 'joined', community: communityDetail(community, { membership: joined }) },
      message: 'Welcome to the community.',
    });
  }

  const message = validateJoinMessage(req.body?.message);
  let request = await CommunityJoinRequest.findOne({
    community: community._id,
    user: req.user._id,
    status: 'pending',
  });
  if (request) {
    request.message = message;
    request.createdAt = new Date();
    await request.save();
  } else {
    request = await CommunityJoinRequest.create({
      community: community._id,
      user: req.user._id,
      message,
    });
  }

  const profile = await Profile.findOne({ user: req.user._id }).select('firstName lastName');
  await notifyCommunityStaff(community._id, {
    actor: req.user._id,
    title: 'New community join request',
    body: `${profile?.firstName || 'A member'} asked to join ${community.name}.`,
    link: `/communities/${community._id}/manage?tab=requests`,
  });

  res.status(201).json({
    success: true,
    data: {
      status: 'requested',
      request: joinRequestPayload(
        await request.populate({
          path: 'user',
          select: 'profile',
          populate: { path: 'profile', select: 'firstName lastName photos city state verification' },
        })
      ),
      community: communityDetail(community, { membership, pendingRequest: request }),
    },
    message: 'Your request was sent to the community team.',
  });
});

export const leaveCommunity = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  if (membership.role === 'owner') {
    throw new AppError(
      'Transfer ownership to another member before leaving this community.',
      422,
      'OWNER_MUST_TRANSFER'
    );
  }
  await CommunityMember.deleteOne({ _id: membership._id });
  await syncMemberCount(community._id);
  emitMembershipUpdate(req.user._id, community._id, { action: 'left' });
  res.json({ success: true, message: 'You left the community.' });
});

export const getMembers = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  await requireMembership(community._id, req.user._id);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));
  const search = String(req.query.q || '').trim().toLowerCase().slice(0, 60);
  const role = ['owner', 'admin', 'moderator', 'member'].includes(req.query.role) ? req.query.role : '';

  const members = await CommunityMember.find({ community: community._id, status: 'active' })
    .populate({
      path: 'user',
      select: 'profile lastActiveAt membership',
      populate: { path: 'profile', select: 'firstName lastName photos city state occupation verification visibility' },
    })
    .lean();

  const filtered = members
    .filter((member) => (role ? member.role === role : true))
    .filter((member) => {
      if (!search) return true;
      return [member.user?.profile?.firstName, member.user?.profile?.lastName, member.user?.profile?.city]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(search);
    })
    .sort(memberSort);

  const total = filtered.length;
  const sliced = filtered.slice((page - 1) * limit, page * limit);
  res.json({
    success: true,
    data: {
      members: sliced.map((member) =>
        memberPayload(member, { viewerId: req.user._id, community })
      ),
      meta: { total, page, pages: Math.ceil(total / limit) },
    },
  });
});

export const updateMember = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const actorMembership = await requireMembership(community._id, req.user._id);
  const target = await CommunityMember.findOne({
    community: community._id,
    user: req.params.userId,
  });
  if (!target || target.status !== 'active') {
    throw new AppError('Community member not found.', 404, 'MEMBER_NOT_FOUND');
  }
  if (target.role === 'owner') {
    throw new AppError('The owner’s role cannot be changed here.', 422, 'OWNER_PROTECTED');
  }
  if (String(target.user) === String(req.user._id)) {
    throw new AppError('You cannot change your own role or mute status.', 422, 'SELF_MANAGEMENT');
  }

  const wantsRole = Object.prototype.hasOwnProperty.call(req.body || {}, 'role');
  const wantsMute = Object.prototype.hasOwnProperty.call(req.body || {}, 'mutedHours');
  if (!wantsRole && !wantsMute) {
    throw new AppError('Nothing was provided to update.', 422, 'VALIDATION_ERROR');
  }

  if (wantsRole) {
    if (!['owner', 'admin'].includes(actorMembership.role)) {
      throw new AppError('Only community administrators can change roles.', 403, 'COMMUNITY_MANAGER_ONLY');
    }
    if (target.role === 'admin' && actorMembership.role !== 'owner') {
      throw new AppError('Only the owner can change an administrator.', 403, 'COMMUNITY_OWNER_ONLY');
    }
    const role = normalizeCommunityRole(req.body.role);
    if (role === 'admin' && actorMembership.role !== 'owner') {
      throw new AppError('Only the owner can appoint administrators.', 403, 'COMMUNITY_OWNER_ONLY');
    }
    target.role = role;
  }

  if (wantsMute) {
    if (!['owner', 'admin', 'moderator'].includes(actorMembership.role)) {
      throw new AppError('Only community staff can mute members.', 403, 'COMMUNITY_STAFF_ONLY');
    }
    if (target.role === 'admin' && actorMembership.role !== 'owner') {
      throw new AppError('Only the owner can mute an administrator.', 403, 'COMMUNITY_OWNER_ONLY');
    }
    if (target.role === 'moderator' && actorMembership.role === 'moderator') {
      throw new AppError('Moderators cannot mute each other.', 403, 'FORBIDDEN');
    }
    const hours = validateMuteHours(req.body.mutedHours);
    target.mutedUntil = hours > 0 ? new Date(Date.now() + hours * 60 * 60 * 1000) : null;
    target.mutedBy = hours > 0 ? req.user._id : null;
  }

  await target.save();
  emitMembershipUpdate(target.user, community._id, {
    action: 'updated',
    role: target.role,
    mutedUntil: target.mutedUntil,
  });
  const title = wantsMute && !wantsRole ? 'Community mute updated' : 'Your community role changed';
  await createNotification({
    recipient: target.user,
    actor: req.user._id,
    type: 'community',
    title,
    body:
      wantsRole
        ? `Your role in ${community.name} is now ${target.role}.`
        : target.mutedUntil
          ? `You have been muted in ${community.name} until ${target.mutedUntil.toLocaleString()}.`
          : `You can chat in ${community.name} again.`,
    link: `/communities/${community._id}`,
  });

  const populated = await CommunityMember.findById(target._id)
    .populate({
      path: 'user',
      select: 'profile lastActiveAt membership',
      populate: { path: 'profile', select: 'firstName lastName photos city state occupation verification visibility' },
    })
    .lean();
  res.json({
    success: true,
    data: { member: memberPayload(populated, { viewerId: req.user._id, community }) },
    message: 'Member updated.',
  });
});

export const removeMember = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const actorMembership = await requireManager(community._id, req.user._id);
  const target = await CommunityMember.findOne({
    community: community._id,
    user: req.params.userId,
  });
  if (!target || target.status !== 'active') {
    throw new AppError('Community member not found.', 404, 'MEMBER_NOT_FOUND');
  }
  if (target.role === 'owner') {
    throw new AppError('The community owner cannot be removed.', 422, 'OWNER_PROTECTED');
  }
  if (String(target.user) === String(req.user._id)) {
    throw new AppError('Use “Leave community” to leave this space.', 422, 'SELF_MANAGEMENT');
  }
  if (target.role === 'admin' && actorMembership.role !== 'owner') {
    throw new AppError('Only the owner can remove an administrator.', 403, 'COMMUNITY_OWNER_ONLY');
  }

  const ban = ['true', '1'].includes(String(req.query.ban || req.body?.ban));
  if (ban) {
    target.status = 'banned';
    target.mutedUntil = null;
    await target.save();
  } else {
    await CommunityMember.deleteOne({ _id: target._id });
  }
  await syncMemberCount(community._id);
  emitToUser(target.user, 'community:membership', {
    communityId: String(community._id),
    action: ban ? 'banned' : 'removed',
  });
  emitToCommunity(community._id, 'community:membership:updated', {
    communityId: String(community._id),
    userId: String(target.user),
    action: ban ? 'banned' : 'removed',
  });
  await createNotification({
    recipient: target.user,
    actor: req.user._id,
    type: 'community',
    title: ban ? `Removed from ${community.name}` : `Removed from ${community.name}`,
    body: ban
      ? 'You can no longer access this community or its conversations.'
      : 'You are no longer a member of this community.',
    link: '/communities',
  });
  res.json({ success: true, message: ban ? 'Member banned.' : 'Member removed.' });
});

export const transferOwnership = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const ownerMembership = await requireOwner(community._id, req.user._id);
  const target = await CommunityMember.findOne({
    community: community._id,
    user: req.body?.userId,
    status: 'active',
  });
  if (!target) throw new AppError('Choose an active community member.', 404, 'MEMBER_NOT_FOUND');
  if (String(target.user) === String(req.user._id)) {
    throw new AppError('Choose another member to take ownership.', 422, 'SELF_MANAGEMENT');
  }
  target.role = 'owner';
  ownerMembership.role = 'admin';
  await Promise.all([target.save(), ownerMembership.save()]);
  emitMembershipUpdate(target.user, community._id, { action: 'updated', role: 'owner' });
  emitMembershipUpdate(req.user._id, community._id, { action: 'updated', role: 'admin' });
  await createNotification({
    recipient: target.user,
    actor: req.user._id,
    type: 'community',
    title: `You now own ${community.name}`,
    body: 'Ownership was transferred to you. You can manage the community from the manage page.',
    link: `/communities/${community._id}/manage`,
  });
  res.json({ success: true, message: 'Community ownership transferred.' });
});

export const getJoinRequests = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  await requireStaff(community._id, req.user._id);
  const status = ['pending', 'approved', 'rejected', 'cancelled'].includes(req.query.status)
    ? req.query.status
    : 'pending';
  const requests = await CommunityJoinRequest.find({ community: community._id, status })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate({
      path: 'user',
      select: 'profile',
      populate: { path: 'profile', select: 'firstName lastName photos city state verification' },
    });
  res.json({
    success: true,
    data: { requests: requests.map(joinRequestPayload) },
  });
});

export const decideJoinRequest = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const staffMembership = await requireStaff(community._id, req.user._id);
  const request = await CommunityJoinRequest.findOne({
    _id: req.params.requestId,
    community: community._id,
  }).populate({
    path: 'user',
    select: 'profile',
    populate: { path: 'profile', select: 'firstName lastName photos city state verification' },
  });
  if (!request) throw new AppError('Join request not found.', 404, 'REQUEST_NOT_FOUND');
  if (request.status !== 'pending') {
    throw new AppError('This request has already been reviewed.', 409, 'REQUEST_REVIEWED');
  }
  const action = String(req.body?.action || '').trim();
  if (!['approve', 'reject'].includes(action)) {
    throw new AppError('Choose approve or reject.', 422, 'VALIDATION_ERROR');
  }

  if (action === 'approve') {
    const existing = await CommunityMember.findOne({
      community: community._id,
      user: request.user._id,
    });
    if (existing?.status === 'banned') {
      throw new AppError('This member is banned from the community.', 422, 'COMMUNITY_BANNED');
    }
    await activateMembership(community, request.user._id);
    request.status = 'approved';
  } else {
    request.status = 'rejected';
  }
  request.reviewedBy = req.user._id;
  request.reviewedAt = new Date();
  await request.save();

  await createNotification({
    recipient: request.user._id,
    actor: req.user._id,
    type: 'community',
    title: action === 'approve' ? `Welcome to ${community.name}` : `Request to ${community.name} declined`,
    body:
      action === 'approve'
        ? 'Your membership was approved. The private community chat is now available to you.'
        : 'Your request was reviewed and was not approved at this time.',
    link: action === 'approve' ? `/communities/${community._id}` : '/communities',
  });

  res.json({
    success: true,
    data: { request: joinRequestPayload(request) },
    message: action === 'approve' ? 'Member approved.' : 'Request declined.',
    meta: { reviewerRole: staffMembership.role },
  });
});

export const inviteCandidates = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const permissions = permissionsFor(membership, community);
  if (!permissions.canInvite) {
    throw new AppError('Invitations are managed by community staff.', 403, 'COMMUNITY_INVITE_FORBIDDEN');
  }
  const search = String(req.query.q || '').trim().slice(0, 60);
  if (search.length < 2) {
    return res.json({ success: true, data: { candidates: [] } });
  }
  const regex = new RegExp(escapeRegex(search), 'i');
  const [profiles, members] = await Promise.all([
    Profile.find({ $or: [{ firstName: regex }, { lastName: regex }] })
      .select('user firstName lastName city state photos verification')
      .limit(30),
    CommunityMember.find({ community: community._id }).select('user').lean(),
  ]);
  const excluded = new Set(members.map((member) => String(member.user)));
  const candidates = profiles
    .filter((profile) => !excluded.has(String(profile.user)) && String(profile.user) !== String(req.user._id))
    .slice(0, 10)
    .map((profile) => ({
      userId: String(profile.user),
      firstName: profile.firstName,
      lastInitial: profile.lastName ? profile.lastName.charAt(0).toUpperCase() : '',
      photo: profile.photos?.find((photo) => photo.isPrimary)?.url || profile.photos?.[0]?.url || null,
      city: profile.city,
      state: profile.state,
      age: profile.age,
      verification: profile.verification?.status || 'unverified',
    }));
  res.json({ success: true, data: { candidates } });
});

export const inviteMember = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const permissions = permissionsFor(membership, community);
  if (!permissions.canInvite) {
    throw new AppError('Invitations are managed by community staff.', 403, 'COMMUNITY_INVITE_FORBIDDEN');
  }
  const inviteeId = String(req.body?.userId || '');
  if (!mongoose.isValidObjectId(inviteeId)) {
    throw new AppError('Choose a member to invite.', 422, 'VALIDATION_ERROR');
  }
  if (inviteeId === String(req.user._id)) {
    throw new AppError('You are already in this community.', 422, 'SELF_INVITE');
  }
  const invitee = await User.findOne({
    _id: inviteeId,
    status: 'active',
    onboardingComplete: true,
    role: { $ne: 'admin' },
  }).select('_id');
  if (!invitee) throw new AppError('That member could not be invited.', 404, 'MEMBER_NOT_FOUND');
  const existingMember = await CommunityMember.findOne({ community: community._id, user: invitee._id });
  if (existingMember?.status === 'active') {
    throw new AppError('That member is already in this community.', 409, 'ALREADY_MEMBER');
  }
  if (existingMember?.status === 'banned') {
    throw new AppError('That member cannot be invited to this community.', 422, 'COMMUNITY_BANNED');
  }
  const existingInvite = await CommunityInvitation.findOne({
    community: community._id,
    invitee: invitee._id,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  });
  if (existingInvite) {
    throw new AppError('That member already has a pending invitation.', 409, 'INVITATION_EXISTS');
  }
  const message = validateInvitationMessage(req.body?.message);
  const invitation = await CommunityInvitation.create({
    community: community._id,
    inviter: req.user._id,
    invitee: invitee._id,
    message,
  });
  await createNotification({
    recipient: invitee._id,
    actor: req.user._id,
    type: 'community',
    title: `Invitation to ${community.name}`,
    body: message || 'You have been invited to join a private EKORA community.',
    link: '/communities?tab=invitations',
  });
  emitToUser(invitee._id, 'community:invitation', { invitationId: String(invitation._id) });
  const populated = await buildInvitationContext(invitation);
  res.status(201).json({
    success: true,
    data: { invitation: invitationPayload(populated) },
    message: 'Invitation sent.',
  });
});

export const getSentInvitations = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const query = { community: community._id, status: 'pending', expiresAt: { $gt: new Date() } };
  if (!permissionsFor(membership, community).isStaff) {
    query.inviter = req.user._id;
  }
  const invitations = await CommunityInvitation.find(query)
    .sort({ createdAt: -1 })
    .populate({
      path: 'invitee',
      select: 'profile',
      populate: { path: 'profile', select: 'firstName lastName photos city state verification' },
    })
    .populate('inviter', 'profile');
  res.json({
    success: true,
    data: {
      invitations: invitations.map((invitation) => {
        const base = invitationPayload(invitation);
        const invitee = invitation.invitee;
        const profile = invitee?.profile;
        return {
          ...base,
          invitee: {
            userId: String(invitee?._id || ''),
            firstName: profile?.firstName || 'EKORA member',
            lastInitial: profile?.lastName ? profile.lastName.charAt(0).toUpperCase() : '',
            photo: profile?.photos?.find((item) => item.isPrimary)?.url || profile?.photos?.[0]?.url || null,
            city: profile?.city || '',
            state: profile?.state || '',
          },
        };
      }),
    },
  });
});

export const respondInvitation = asyncHandler(async (req, res) => {
  const invitation = await CommunityInvitation.findOne({
    _id: req.params.invitationId,
    invitee: req.user._id,
    status: 'pending',
  });
  if (!invitation) throw new AppError('Invitation not found.', 404, 'INVITATION_NOT_FOUND');
  if (invitation.expiresAt && invitation.expiresAt <= new Date()) {
    invitation.status = 'expired';
    await invitation.save();
    throw new AppError('This invitation has expired.', 410, 'INVITATION_EXPIRED');
  }
  const action = String(req.body?.action || '').trim();
  if (!['accept', 'decline'].includes(action)) {
    throw new AppError('Choose accept or decline.', 422, 'VALIDATION_ERROR');
  }
  const community = await loadCommunity(invitation.community);
  if (action === 'decline') {
    invitation.status = 'declined';
    invitation.respondedAt = new Date();
    await invitation.save();
    if (invitation.inviter && String(invitation.inviter) !== String(req.user._id)) {
      await createNotification({
        recipient: invitation.inviter,
        actor: req.user._id,
        type: 'community',
        title: `Invitation declined`,
        body: `Your invitation to ${community.name} was declined.`,
        link: `/communities/${community._id}`,
      });
    }
    return res.json({
      success: true,
      data: { status: 'declined' },
      message: 'Invitation declined.',
    });
  }

  const joined = await activateMembership(community, req.user._id, { invitedBy: invitation.inviter });
  invitation.status = 'accepted';
  invitation.respondedAt = new Date();
  await invitation.save();
  await CommunityJoinRequest.updateMany(
    { community: community._id, user: req.user._id, status: 'pending' },
    { $set: { status: 'cancelled', reviewedAt: new Date() } }
  );
  if (invitation.inviter && String(invitation.inviter) !== String(req.user._id)) {
    await createNotification({
      recipient: invitation.inviter,
      actor: req.user._id,
      type: 'community',
      title: `Invitation accepted`,
      body: `A new member joined ${community.name}.`,
      link: `/communities/${community._id}`,
    });
  }
  res.json({
    success: true,
    data: {
      status: 'accepted',
      community: communityDetail(community, { membership: joined }),
    },
    message: 'Invitation accepted.',
  });
});

export const revokeInvitation = asyncHandler(async (req, res) => {
  const invitation = await CommunityInvitation.findById(req.params.invitationId);
  if (!invitation) throw new AppError('Invitation not found.', 404, 'INVITATION_NOT_FOUND');
  const community = await loadCommunity(invitation.community);
  const membership = await requireMembership(community._id, req.user._id);
  const permissions = permissionsFor(membership, community);
  if (!permissions.isStaff && String(invitation.inviter) !== String(req.user._id)) {
    throw new AppError('You cannot revoke this invitation.', 403, 'FORBIDDEN');
  }
  if (invitation.status !== 'pending') {
    throw new AppError('This invitation is no longer pending.', 409, 'INVITATION_REVIEWED');
  }
  invitation.status = 'revoked';
  invitation.respondedAt = new Date();
  await invitation.save();
  emitToUser(invitation.invitee, 'community:invitation', {
    invitationId: String(invitation._id),
    status: 'revoked',
  });
  res.json({ success: true, message: 'Invitation revoked.' });
});

export const getMessages = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const limit = Math.min(60, Math.max(10, Number(req.query.limit) || 35));
  const query = { community: community._id };

  if (req.query.before) {
    if (!mongoose.isValidObjectId(req.query.before)) {
      throw new AppError('Invalid message cursor.', 422, 'INVALID_CURSOR');
    }
    const cursorMessage = await CommunityMessage.findOne({
      _id: req.query.before,
      community: community._id,
    }).select('createdAt');
    if (cursorMessage) query.createdAt = { $lt: cursorMessage.createdAt };
  }

  const messages = await CommunityMessage.find(query).sort({ createdAt: -1 }).limit(limit + 1);
  const hasMore = messages.length > limit;
  const page = messages.slice(0, limit).reverse();
  const populated = await Promise.all(page.map(populateMessage));

  const at = new Date();
  await CommunityMember.updateOne({ _id: membership._id }, { $set: { lastReadAt: at } });

  res.json({
    success: true,
    data: {
      messages: populated.map((message) => messagePayload(message, community._id)),
      meta: {
        hasMore,
        nextCursor: hasMore && page.length ? String(page[0]._id) : null,
        lastReadAt: at,
      },
    },
  });
});

export const markCommunityRead = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const at = new Date();
  await CommunityMember.updateOne({ _id: membership._id }, { $set: { lastReadAt: at } });
  emitToUser(req.user._id, 'community:read', {
    communityId: String(community._id),
    at,
    unread: 0,
  });
  res.json({ success: true, message: 'Community marked as read.', data: { at, unread: 0 } });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  if (community.settings?.chatEnabled === false) {
    throw new AppError('Community chat is currently paused.', 403, 'COMMUNITY_CHAT_DISABLED');
  }
  if (membership.mutedUntil && membership.mutedUntil > new Date()) {
    throw new AppError(
      `You are muted in this community until ${membership.mutedUntil.toLocaleString()}.`,
      403,
      'COMMUNITY_MUTED'
    );
  }
  const text = validateCommunityMessage(req.body?.text);
  const message = await CommunityMessage.create({
    community: community._id,
    sender: req.user._id,
    type: 'text',
    text,
  });
  const populated = await populateMessage(message);
  await Community.updateOne(
    { _id: community._id },
    {
      $set: {
        lastMessage: { text: text.slice(0, 180), sender: req.user._id, type: 'text', at: message.createdAt },
        lastActivityAt: message.createdAt,
      },
      $inc: { messageCount: 1 },
    }
  );
  await CommunityMember.updateOne({ _id: membership._id }, { $set: { lastReadAt: new Date() } });
  await recordCommunityStreakActivity({
    community,
    user: membership.user,
    kind: 'discussion',
    strict: false,
  }).catch((error) => console.error('[community-streaks] activity failed:', error.message));
  const payload = messagePayload(populated, community._id);
  emitToCommunity(community._id, 'community:message:new', payload);
  res.status(201).json({ success: true, data: { message: payload } });
});

export const sendImageMessage = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  if (community.settings?.chatEnabled === false) {
    throw new AppError('Community chat is currently paused.', 403, 'COMMUNITY_CHAT_DISABLED');
  }
  if (membership.mutedUntil && membership.mutedUntil > new Date()) {
    throw new AppError(
      `You are muted in this community until ${membership.mutedUntil.toLocaleString()}.`,
      403,
      'COMMUNITY_MUTED'
    );
  }
  if (!req.file) throw new AppError('Choose an image to send.', 422, 'IMAGE_REQUIRED');
  if (req.file.size > 8 * 1024 * 1024) throw new AppError('Images must be smaller than 8MB.', 422, 'IMAGE_TOO_LARGE');

  const image = await processImage(req.file.buffer, {
    folder: 'private/community-messages',
    maxWidth: 1600,
    maxHeight: 1600,
    minWidth: 80,
    minHeight: 80,
    fit: 'inside',
  });

  let message;
  try {
    const caption = String(req.body?.caption || '').trim().slice(0, 300);
    message = await CommunityMessage.create({
      community: community._id,
      sender: req.user._id,
      type: 'image',
      text: caption,
      image: { filename: image.filename, width: image.width, height: image.height },
    });
  } catch (error) {
    await removeUpload(image.url);
    throw error;
  }

  const populated = await populateMessage(message);
  await Community.updateOne(
    { _id: community._id },
    {
      $set: {
        lastMessage: {
          text: message.text || 'Photo',
          sender: req.user._id,
          type: 'image',
          at: message.createdAt,
        },
        lastActivityAt: message.createdAt,
      },
      $inc: { messageCount: 1 },
    }
  );
  await CommunityMember.updateOne({ _id: membership._id }, { $set: { lastReadAt: new Date() } });
  await recordCommunityStreakActivity({
    community,
    user: membership.user,
    kind: 'photo_challenge',
    strict: false,
  }).catch((error) => console.error('[community-streaks] activity failed:', error.message));
  const payload = messagePayload(populated, community._id);
  emitToCommunity(community._id, 'community:message:new', payload);
  res.status(201).json({ success: true, data: { message: payload } });
});

export const deleteMessage = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const message = await CommunityMessage.findOne({
    _id: req.params.messageId,
    community: community._id,
  });
  if (!message) throw new AppError('Message not found.', 404, 'MESSAGE_NOT_FOUND');
  const isOwn = String(message.sender) === String(req.user._id);
  const isStaff = ['owner', 'admin', 'moderator'].includes(membership.role);
  if (!isOwn && !isStaff) {
    throw new AppError('You cannot remove this message.', 403, 'FORBIDDEN');
  }
  if (message.hidden) {
    return res.json({ success: true, message: 'Message already removed.' });
  }
  message.hidden = true;
  message.hiddenBy = req.user._id;
  message.hiddenAt = new Date();
  if (message.image?.filename) {
    await removeUpload(`/uploads/private/community-messages/${message.image.filename}`);
  }
  message.image = null;
  message.text = '';
  await message.save();
  const activity = await refreshCommunityActivity(community._id);
  emitToCommunity(community._id, 'community:message:removed', {
    communityId: String(community._id),
    messageId: String(message._id),
    hiddenBy: String(req.user._id),
    at: message.hiddenAt,
    lastMessage: activity.lastMessage,
  });
  res.json({ success: true, message: 'Message removed.' });
});

export const getMessageImage = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const message = await CommunityMessage.findOne({
    _id: req.params.messageId,
    community: community._id,
  }).select('image hidden');
  if (!message || !message.image?.filename) {
    throw new AppError('Image not found.', 404, 'IMAGE_NOT_FOUND');
  }
  if (message.hidden && !['owner', 'admin', 'moderator'].includes(membership.role)) {
    throw new AppError('Image not found.', 404, 'IMAGE_NOT_FOUND');
  }
  const target = absoluteUploadPath(`/uploads/private/community-messages/${message.image.filename}`);
  if (!target) throw new AppError('Image not found.', 404, 'IMAGE_NOT_FOUND');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader('Content-Type', 'image/webp');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(path.resolve(target), (error) => {
    if (error && !res.headersSent) {
      res.status(404).json({ success: false, message: 'Image not found.', code: 'IMAGE_NOT_FOUND' });
    }
  });
});

export const getCommunityStats = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const permissions = permissionsFor(membership, community);
  const [members, recentMessages, pendingRequests, pendingInvitations] = await Promise.all([
    CommunityMember.countDocuments({ community: community._id, status: 'active' }),
    CommunityMessage.countDocuments({
      community: community._id,
      hidden: false,
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    }),
    permissions.canApproveRequests
      ? CommunityJoinRequest.countDocuments({ community: community._id, status: 'pending' })
      : Promise.resolve(0),
    permissions.isStaff
      ? CommunityInvitation.countDocuments({
          community: community._id,
          status: 'pending',
          expiresAt: { $gt: new Date() },
        })
      : Promise.resolve(0),
  ]);
  res.json({
    success: true,
    data: {
      members,
      messagesLast7Days: recentMessages,
      pendingRequests,
      pendingInvitations,
    },
  });
});

export const getCommunityStreak = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  await requireMembership(community._id, req.user._id);
  const streak = await getCommunityStreakSummary(community, req.user._id);
  res.json({ success: true, data: { streak } });
});

export const updateCommunityStreak = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  await requireManager(community._id, req.user._id);
  const patch = validateCommunityStreakSettings(req.body);
  await updateCommunityStreakSettings(community, patch);
  const streak = await getCommunityStreakSummary(community, req.user._id);
  res.json({
    success: true,
    data: { streak },
    message: 'Community streak settings saved.',
  });
});

export const checkInCommunityStreak = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const result = await recordCommunityStreakActivity({
    community,
    user: membership.user,
    kind: 'check_in',
  });
  const streak = await getCommunityStreakSummary(community, req.user._id);
  res.json({
    success: true,
    data: {
      streak,
      participation: {
        recorded: result.recorded,
        kindAdded: result.kindAdded,
        completedToday: result.completedToday,
      },
    },
    message: result.recorded
      ? 'You checked in for today.'
      : 'You are already checked in for today.',
  });
});

export const completeCommunityChallenge = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const result = await recordCommunityStreakActivity({
    community,
    user: membership.user,
    kind: 'group_challenge',
  });
  const streak = await getCommunityStreakSummary(community, req.user._id);
  res.json({
    success: true,
    data: {
      streak,
      participation: {
        recorded: result.recorded,
        kindAdded: result.kindAdded,
        completedToday: result.completedToday,
      },
    },
    message: result.recorded
      ? 'Today’s group challenge is marked complete.'
      : 'You already completed today’s group challenge.',
  });
});

export const appreciateCommunityMember = asyncHandler(async (req, res) => {
  const community = await loadCommunity(req.params.communityId);
  const membership = await requireMembership(community._id, req.user._id);
  const recipientId = String(req.body?.userId || '');
  if (!mongoose.isValidObjectId(recipientId)) {
    throw new AppError('Choose a community member to appreciate.', 422, 'VALIDATION_ERROR');
  }
  if (recipientId === String(req.user._id)) {
    throw new AppError('Choose another member to appreciate.', 422, 'SELF_APPRECIATION');
  }
  const recipient = await CommunityMember.findOne({
    community: community._id,
    user: recipientId,
    status: 'active',
  }).populate({ path: 'user', select: 'profile', populate: { path: 'profile', select: 'firstName' } });
  if (!recipient) {
    throw new AppError('Community member not found.', 404, 'MEMBER_NOT_FOUND');
  }
  const note = validateCommunityAppreciationNote(req.body?.note);
  const result = await recordCommunityStreakActivity({
    community,
    user: membership.user,
    kind: 'appreciation',
  });
  if (!result.recorded && !result.kindAdded) {
    throw new AppError(
      'You already sent an appreciation in this community today.',
      409,
      'COMMUNITY_APPRECIATION_USED'
    );
  }
  const senderProfile = await Profile.findOne({ user: req.user._id }).select('firstName');
  const senderName = senderProfile?.firstName || 'A community member';
  const recipientName = recipient.user?.profile?.firstName || 'a community member';
  await createNotification({
    recipient: recipient.user?._id || recipient.user,
    actor: req.user._id,
    type: 'streak',
    title: `${senderName} appreciated you in ${community.name}`,
    body: note || `${senderName} sent you a small thank-you from ${community.name}.`,
    link: `/communities/${community._id}?tab=streak`,
  });
  const streak = await getCommunityStreakSummary(community, req.user._id);
  res.json({
    success: true,
    data: { streak, recipient: { userId: recipientId, firstName: recipientName } },
    message: `Appreciation sent to ${recipientName}.`,
  });
});
