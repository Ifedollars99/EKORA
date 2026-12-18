import Community from '../models/Community.js';
import CommunityInvitation from '../models/CommunityInvitation.js';
import CommunityJoinRequest from '../models/CommunityJoinRequest.js';
import CommunityMember from '../models/CommunityMember.js';
import CommunityMessage from '../models/CommunityMessage.js';
import Profile from '../models/Profile.js';
import User from '../models/User.js';
import { emitToCommunity, emitToUser } from '../sockets/emitter.js';
import { isUserOnline } from '../sockets/presence.js';
import { AppError } from '../utils/AppError.js';
import { tierFor } from '../utils/serializers.js';

const STAFF_ROLES = new Set(['owner', 'admin', 'moderator']);
const MANAGER_ROLES = new Set(['owner', 'admin']);

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60)
    .replace(/^-|-$/g, '');
}

export async function uniqueCommunitySlug(name) {
  const base = slugify(name) || 'community';
  let candidate = base;
  let suffix = 1;
  // Slugs are for friendly URLs and stable references; a short numeric suffix
  // keeps duplicate community names usable without exposing internal ids.
  while (await Community.exists({ slug: candidate })) {
    suffix += 1;
    candidate = `${base.slice(0, 70)}-${suffix}`;
  }
  return candidate;
}

export async function loadCommunity(communityId) {
  const community = await Community.findOne({ _id: communityId, status: 'active' });
  if (!community) throw new AppError('Community not found.', 404, 'COMMUNITY_NOT_FOUND');
  return community;
}

export async function loadMembership(communityId, userId) {
  return CommunityMember.findOne({ community: communityId, user: userId });
}

export async function requireMembership(communityId, userId) {
  const membership = await loadMembership(communityId, userId);
  if (!membership || membership.status !== 'active') {
    throw new AppError('Join this community to access its private space.', 403, 'COMMUNITY_MEMBERS_ONLY');
  }
  return membership;
}

export async function requireStaff(communityId, userId) {
  const membership = await requireMembership(communityId, userId);
  if (!STAFF_ROLES.has(membership.role)) {
    throw new AppError('Only community staff can do that.', 403, 'COMMUNITY_STAFF_ONLY');
  }
  return membership;
}

export async function requireManager(communityId, userId) {
  const membership = await requireMembership(communityId, userId);
  if (!MANAGER_ROLES.has(membership.role)) {
    throw new AppError('Only community administrators can do that.', 403, 'COMMUNITY_MANAGER_ONLY');
  }
  return membership;
}

export async function requireOwner(communityId, userId) {
  const membership = await requireMembership(communityId, userId);
  if (membership.role !== 'owner') {
    throw new AppError('Only the community owner can do that.', 403, 'COMMUNITY_OWNER_ONLY');
  }
  return membership;
}

export async function syncMemberCount(communityId) {
  const memberCount = await CommunityMember.countDocuments({ community: communityId, status: 'active' });
  await Community.updateOne({ _id: communityId }, { $set: { memberCount } });
  return memberCount;
}

export function permissionsFor(membership, community) {
  const role = membership?.status === 'active' ? membership.role : null;
  const isStaff = Boolean(role && STAFF_ROLES.has(role));
  const isManager = Boolean(role && MANAGER_ROLES.has(role));
  const isMuted = Boolean(membership?.mutedUntil && membership.mutedUntil > new Date());
  return {
    isMember: Boolean(role),
    role,
    isStaff,
    isManager,
    isOwner: role === 'owner',
    canManageSettings: isManager,
    canManageMembers: isManager,
    canModerateContent: isStaff,
    canApproveRequests: isStaff,
    canInvite: isStaff || Boolean(membership && community.settings?.allowMemberInvites),
    canChat: Boolean(role && community.settings?.chatEnabled !== false && !isMuted),
    isMuted,
  };
}

export function communitySummary(community, options = {}) {
  const { membership = null, pendingRequest = null, invitation = null } = options;
  const document = community?.toObject ? community.toObject() : community;
  if (!document) return null;
  const permissions = permissionsFor(membership, document);
  return {
    id: String(document._id),
    name: document.name,
    slug: document.slug,
    description: document.description,
    category: document.category,
    visibility: document.visibility,
    avatar: document.avatar || null,
    cover: document.cover || null,
    tags: document.tags || [],
    rules: document.rules || '',
    state: document.state || '',
    city: document.city || '',
    memberCount: document.memberCount || 0,
    messageCount: document.messageCount || 0,
    giftCount: document.giftCount || 0,
    giftCoins: document.giftCoins || 0,
    settings: {
      allowMemberInvites: document.settings?.allowMemberInvites !== false,
      chatEnabled: document.settings?.chatEnabled !== false,
    },
    featured: Boolean(document.featured),
    createdAt: document.createdAt,
    lastActivityAt: document.lastActivityAt,
    lastMessage: document.lastMessage?.at
      ? {
          text: document.lastMessage.text || '',
          type: document.lastMessage.type,
          senderId: document.lastMessage.sender ? String(document.lastMessage.sender) : null,
          at: document.lastMessage.at,
        }
      : null,
    streak: options.streak || null,
    isMember: permissions.isMember,
    role: permissions.role,
    permissions,
    hasPendingRequest: pendingRequest?.status === 'pending',
    pendingRequestStatus: pendingRequest?.status || null,
    invitation: invitation?.status === 'pending' ? invitationPayload(invitation) : null,
    unreadCount: options.unreadCount || 0,
    joinedAt: membership?.joinedAt || null,
    lastReadAt: membership?.lastReadAt || null,
    mutedUntil: membership?.mutedUntil || null,
  };
}

export function communityDetail(community, options = {}) {
  const summary = communitySummary(community, options);
  return {
    ...summary,
    settings: {
      allowMemberInvites: community.settings?.allowMemberInvites !== false,
      chatEnabled: community.settings?.chatEnabled !== false,
    },
    createdBy: community.createdBy ? String(community.createdBy) : null,
  };
}

export function invitationPayload(invitation) {
  const document = invitation?.toObject ? invitation.toObject() : invitation;
  if (!document) return null;
  const community = document.community;
  const inviter = document.inviter;
  return {
    id: String(document._id),
    status: document.status,
    message: document.message || '',
    createdAt: document.createdAt,
    expiresAt: document.expiresAt,
    community: community?._id
      ? {
          id: String(community._id),
          name: community.name,
          slug: community.slug,
          category: community.category,
          visibility: community.visibility,
          avatar: community.avatar || null,
          cover: community.cover || null,
          memberCount: community.memberCount || 0,
          description: community.description || '',
        }
      : String(community),
    inviter: inviter?._id
      ? {
          id: String(inviter._id),
          firstName: inviter.profile?.firstName || inviter.firstName || 'EKORA member',
          photo: inviter.profile?.photos?.find((photo) => photo.isPrimary)?.url ||
            inviter.profile?.photos?.[0]?.url ||
            null,
        }
      : null,
  };
}

export function joinRequestPayload(request) {
  const document = request?.toObject ? request.toObject() : request;
  if (!document) return null;
  const user = document.user;
  const profile = user?.profile;
  const photo = profile?.photos?.find((item) => item.isPrimary)?.url || profile?.photos?.[0]?.url || null;
  return {
    id: String(document._id),
    status: document.status,
    message: document.message || '',
    createdAt: document.createdAt,
    reviewedAt: document.reviewedAt,
    user: user?._id
      ? {
          id: String(user._id),
          firstName: profile?.firstName || 'EKORA member',
          lastInitial: profile?.lastName ? profile.lastName.charAt(0).toUpperCase() : '',
          photo,
          city: profile?.city || '',
          state: profile?.state || '',
          age: profile?.age || null,
          verification: profile?.verification?.status || 'unverified',
        }
      : null,
  };
}

export function memberPayload(member, { viewerId = null, community = null } = {}) {
  const document = member?.toObject ? member.toObject() : member;
  const user = document?.user;
  const profile = user?.profile;
  const photo = profile?.photos?.find((item) => item.isPrimary)?.url || profile?.photos?.[0]?.url || null;
  const online = profile?.visibility?.showOnlineStatus === false ? false : isUserOnline(user?._id || document?.user);
  return {
    id: String(document._id),
    userId: String(user?._id || document?.user),
    firstName: profile?.firstName || 'EKORA member',
    lastInitial: profile?.lastName ? profile.lastName.charAt(0).toUpperCase() : '',
    fullName:
      viewerId && String(viewerId) === String(user?._id || document?.user)
        ? [profile?.firstName, profile?.lastName].filter(Boolean).join(' ')
        : undefined,
    photo,
    city: profile?.city || '',
    state: profile?.state || '',
    age: profile?.age || null,
    occupation: profile?.occupation || '',
    verification: profile?.verification?.status || 'unverified',
    membershipTier: tierFor(user),
    isOnline: online,
    role: document.role,
    joinedAt: document.joinedAt,
    mutedUntil: document.mutedUntil || null,
    isMuted: Boolean(document.mutedUntil && document.mutedUntil > new Date()),
    isStaff: STAFF_ROLES.has(document.role),
    isSelf: viewerId ? String(viewerId) === String(user?._id || document?.user) : false,
    communityId: community ? String(community._id) : String(document.community),
  };
}

export function messagePayload(message, communityId) {
  const document = message?.toObject ? message.toObject() : message;
  if (!document) return null;
  const sender = document.sender;
  const profile = sender?.profile;
  const baseId = String(document._id);
  return {
    id: baseId,
    communityId: String(communityId || document.community),
    sender: sender?._id ? String(sender._id) : String(sender),
    senderName: profile?.firstName || sender?.firstName || 'EKORA member',
    senderPhoto: profile?.photos?.find((item) => item.isPrimary)?.url || profile?.photos?.[0]?.url || null,
    type: document.type,
    text: document.hidden ? '' : document.text || '',
    image:
      document.image && !document.hidden
        ? {
            url: `/api/communities/${String(communityId || document.community)}/messages/${baseId}/image`,
            width: document.image.width,
            height: document.image.height,
          }
        : null,
    hidden: Boolean(document.hidden),
    hiddenAt: document.hiddenAt || null,
    createdAt: document.createdAt,
  };
}

export async function unreadForCommunity(communityId, userId, membership) {
  if (!membership || membership.status !== 'active') return 0;
  return CommunityMessage.countDocuments({
    community: communityId,
    hidden: false,
    sender: { $ne: userId },
    createdAt: { $gt: membership.lastReadAt || membership.joinedAt },
  });
}

export async function buildInvitationContext(invitation) {
  return CommunityInvitation.findById(invitation._id)
    .populate({
      path: 'community',
      select: 'name slug category visibility avatar cover memberCount description',
    })
    .populate({
      path: 'inviter',
      select: 'profile',
      populate: { path: 'profile', select: 'firstName photos' },
    });
}

export async function notifyCommunityStaff(communityId, { actor, type = 'community', title, body, link }) {
  const staff = await CommunityMember.find({
    community: communityId,
    status: 'active',
    role: { $in: ['owner', 'admin', 'moderator'] },
  })
    .select('user')
    .lean();
  const recipients = staff.map((item) => String(item.user)).filter((id) => id !== String(actor));
  const { createNotification } = await import('./notificationService.js');
  await Promise.all(
    recipients.map((recipient) =>
      createNotification({ recipient, actor, type, title, body, link }).catch(() => null)
    )
  );
}

export async function emitMembershipUpdate(userId, communityId, payload = {}) {
  emitToUser(userId, 'community:membership', { communityId: String(communityId), ...payload });
  emitToCommunity(communityId, 'community:membership:updated', {
    communityId: String(communityId),
    userId: String(userId),
    ...payload,
  });
}

export async function ensureProfilesLoadedForUsers(users = []) {
  const missing = users.filter((user) => !user?.profile);
  if (!missing.length) return;
  const profiles = await Profile.find({ user: { $in: missing.map((user) => user._id) } });
  const map = new Map(profiles.map((profile) => [String(profile.user), profile]));
  users.forEach((user) => {
    if (!user.profile && map.has(String(user._id))) user.profile = map.get(String(user._id));
  });
}

export { STAFF_ROLES, MANAGER_ROLES };
