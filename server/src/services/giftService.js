import mongoose from 'mongoose';
import Block from '../models/Block.js';
import Community from '../models/Community.js';
import CommunityMember from '../models/CommunityMember.js';
import Gift from '../models/Gift.js';
import GiftCatalog from '../models/GiftCatalog.js';
import Match from '../models/Match.js';
import User from '../models/User.js';
import { emitToCommunity, emitToUser } from '../sockets/emitter.js';
import { requireMembership } from './communityService.js';
import { createNotification } from './notificationService.js';
import { changeWalletBalance, ensureWallet, serializeWallet } from './walletService.js';
import { AppError } from '../utils/AppError.js';
import { config } from '../config/env.js';

const ADMIN_ROLES = new Set(['owner', 'admin']);
const STAFF_ROLES = new Set(['owner', 'admin', 'moderator']);

function firstPhoto(profile) {
  return profile?.photos?.find((photo) => photo.isPrimary)?.url || profile?.photos?.[0]?.url || null;
}

function personFromUser(user) {
  if (!user) return null;
  const profile = user.profile;
  return {
    id: String(user._id),
    firstName: profile?.firstName || 'EKORA member',
    lastInitial: profile?.lastName ? profile.lastName.charAt(0).toUpperCase() : '',
    photo: firstPhoto(profile),
    city: profile?.city || '',
    state: profile?.state || '',
  };
}

function communityMini(community) {
  if (!community) return null;
  return {
    id: String(community._id),
    name: community.name,
    slug: community.slug,
    avatar: community.avatar || null,
    memberCount: community.memberCount || 0,
    giftCount: community.giftCount || 0,
    giftCoins: community.giftCoins || 0,
  };
}

export function serializeGiftCatalog(item) {
  const document = item?.toObject ? item.toObject() : item;
  return {
    id: String(document._id),
    key: document.key,
    name: document.name,
    description: document.description || '',
    category: document.category,
    priceCoins: document.priceCoins,
    icon: document.icon,
    animation: document.animation || 'none',
    active: document.active !== false,
    sortOrder: document.sortOrder || 0,
  };
}

export function serializeGift(gift) {
  const document = gift?.toObject ? gift.toObject() : gift;
  if (!document) return null;
  return {
    id: String(document._id),
    recipientType: document.recipientType,
    gift: {
      key: document.gift?.key,
      name: document.gift?.name,
      icon: document.gift?.icon,
      category: document.gift?.category,
      animation: document.gift?.animation || 'none',
      priceCoins: document.gift?.priceCoins,
    },
    priceCoins: document.priceCoins,
    message: document.message || '',
    status: document.status,
    createdAt: document.createdAt,
    sentAt: document.sentAt || document.createdAt,
    sender: personFromUser(document.sender),
    recipient: personFromUser(document.recipientUser),
    community: communityMini(document.recipientCommunity),
    matchId: document.match ? String(document.match) : null,
  };
}

const giftPopulate = [
  {
    path: 'sender',
    select: 'profile',
    populate: { path: 'profile', select: 'firstName lastName photos city state' },
  },
  {
    path: 'recipientUser',
    select: 'profile',
    populate: { path: 'profile', select: 'firstName lastName photos city state' },
  },
  { path: 'recipientCommunity', select: 'name slug avatar memberCount giftCount giftCoins' },
];

export async function listGiftCatalog({ includeInactive = false } = {}) {
  const query = includeInactive ? {} : { active: true };
  const items = await GiftCatalog.find(query).sort({ sortOrder: 1, createdAt: 1 });
  return items.map(serializeGiftCatalog);
}

async function loadSender(senderId) {
  const sender = await User.findById(senderId)
    .select('profile status')
    .populate({ path: 'profile', select: 'firstName lastName photos' });
  if (!sender || sender.status !== 'active') {
    throw new AppError('Your account is not available for gifting.', 403, 'ACCOUNT_UNAVAILABLE');
  }
  return sender;
}

async function blockedUserIds(userId) {
  const blocks = await Block.find({ $or: [{ blocker: userId }, { blocked: userId }] })
    .select('blocker blocked')
    .lean();
  return new Set(
    blocks.map((item) => String(String(item.blocker) === String(userId) ? item.blocked : item.blocker))
  );
}

function matchSummaryFor(user, match) {
  const other = (match.users || []).find((item) => String(item?._id || item) !== String(user._id));
  if (!other || !other.profile) return null;
  return {
    recipientType: 'match',
    userId: String(other._id),
    matchId: String(match._id),
    firstName: other.profile.firstName || 'EKORA member',
    lastInitial: other.profile.lastName ? other.profile.lastName.charAt(0).toUpperCase() : '',
    photo: firstPhoto(other.profile),
    city: other.profile.city || '',
    state: other.profile.state || '',
    matchedAt: match.matchedAt,
  };
}

export async function getGiftRecipientOptions(userId, { q = '' } = {}) {
  const search = String(q || '').trim().toLowerCase().slice(0, 60);
  const [blocked, matchDocs, membershipDocs] = await Promise.all([
    blockedUserIds(userId),
    Match.find({ users: userId, status: 'active' })
      .populate({
        path: 'users',
        select: 'profile status onboardingComplete',
        populate: { path: 'profile', select: 'firstName lastName photos city state' },
      })
      .sort({ matchedAt: -1 })
      .limit(60),
    CommunityMember.find({ user: userId, status: 'active' })
      .populate({ path: 'community', select: 'name slug avatar memberCount giftCount giftCoins status' })
      .sort({ joinedAt: -1 }),
  ]);

  const activeCommunities = membershipDocs.filter(
    (item) => item.community && item.community.status === 'active'
  );
  const communityIds = activeCommunities.map((item) => item.community._id);

  const [coMemberDocs, staffDocs] = await Promise.all([
    communityIds.length
      ? CommunityMember.find({
          community: { $in: communityIds },
          user: { $ne: userId },
          status: 'active',
        })
          .populate({
            path: 'user',
            select: 'profile status onboardingComplete',
            populate: { path: 'profile', select: 'firstName lastName photos city state' },
          })
          .populate({ path: 'community', select: 'name slug avatar' })
          .limit(300)
      : Promise.resolve([]),
    communityIds.length
      ? CommunityMember.find({
          community: { $in: communityIds },
          user: { $ne: userId },
          status: 'active',
          role: { $in: ['owner', 'admin'] },
        })
          .populate({
            path: 'user',
            select: 'profile status onboardingComplete',
            populate: { path: 'profile', select: 'firstName lastName photos city state' },
          })
          .populate({ path: 'community', select: 'name slug avatar memberCount' })
          .limit(120)
      : Promise.resolve([]),
  ]);

  const matches = matchDocs
    .map((match) => matchSummaryFor({ _id: userId }, match))
    .filter((item) => item && !blocked.has(item.userId));
  const matchUserIds = new Set(matches.map((item) => item.userId));

  const friendMap = new Map();
  for (const membership of coMemberDocs) {
    const user = membership.user;
    if (!user || blocked.has(String(user._id))) continue;
    if (user.status !== 'active' || user.onboardingComplete === false || !user.profile) continue;
    const id = String(user._id);
    if (matchUserIds.has(id)) continue;
    const existing = friendMap.get(id) || {
      recipientType: 'friend',
      userId: id,
      firstName: user.profile.firstName || 'EKORA member',
      lastInitial: user.profile.lastName ? user.profile.lastName.charAt(0).toUpperCase() : '',
      photo: firstPhoto(user.profile),
      city: user.profile.city || '',
      state: user.profile.state || '',
      sharedCommunities: [],
    };
    if (membership.community && !existing.sharedCommunities.some((item) => item.id === String(membership.community._id))) {
      existing.sharedCommunities.push({
        id: String(membership.community._id),
        name: membership.community.name,
      });
    }
    friendMap.set(id, existing);
  }

  const communities = activeCommunities.map((membership) => ({
    recipientType: 'community',
    communityId: String(membership.community._id),
    ...communityMini(membership.community),
    role: membership.role,
  }));

  const communityAdminMap = new Map();
  for (const membership of staffDocs) {
    const user = membership.user;
    if (!user || blocked.has(String(user._id))) continue;
    if (user.status !== 'active' || !user.profile) continue;
    const key = `${String(membership.community?._id)}:${String(user._id)}`;
    communityAdminMap.set(key, {
      recipientType: 'community_admin',
      userId: String(user._id),
      communityId: membership.community ? String(membership.community._id) : null,
      firstName: user.profile.firstName || 'EKORA member',
      lastInitial: user.profile.lastName ? user.profile.lastName.charAt(0).toUpperCase() : '',
      photo: firstPhoto(user.profile),
      city: user.profile.city || '',
      state: user.profile.state || '',
      role: membership.role,
      community: communityMini(membership.community),
    });
  }

  const matchesFilter = (item) => !search || item.firstName.toLowerCase().includes(search);
  const communityFilter = (item) => !search || item.name.toLowerCase().includes(search);

  return {
    matches: matches.filter(matchesFilter),
    friends: [...friendMap.values()].filter(matchesFilter),
    communities: communities.filter(communityFilter),
    communityAdmins: [...communityAdminMap.values()].filter(
      (item) => !search || item.firstName.toLowerCase().includes(search) || item.community?.name.toLowerCase().includes(search)
    ),
    meta: {
      matches: matches.length,
      friends: friendMap.size,
      communities: communities.length,
      communityAdmins: communityAdminMap.size,
    },
  };
}

async function activeMatchBetween(firstUserId, secondUserId) {
  return Match.findOne({
    users: { $all: [firstUserId, secondUserId] },
    status: 'active',
  });
}

async function sharedCommunityIds(firstUserId, secondUserId) {
  const memberships = await CommunityMember.find({
    user: { $in: [firstUserId, secondUserId] },
    status: 'active',
  })
    .select('user community')
    .lean();
  const first = new Set(memberships.filter((item) => String(item.user) === String(firstUserId)).map((item) => String(item.community)));
  return memberships
    .filter((item) => String(item.user) === String(secondUserId) && first.has(String(item.community)))
    .map((item) => String(item.community));
}

async function assertNotBlocked(firstUserId, secondUserId) {
  const blocked = await Block.exists({
    $or: [
      { blocker: firstUserId, blocked: secondUserId },
      { blocker: secondUserId, blocked: firstUserId },
    ],
  });
  if (blocked) {
    throw new AppError('You cannot send a gift to this member.', 403, 'GIFT_BLOCKED');
  }
}

async function resolveRecipient({ senderId, recipientType, recipientUserId, communityId }) {
  if (recipientType === 'community') {
    if (!communityId) throw new AppError('Choose a community to receive the gift.', 422, 'COMMUNITY_REQUIRED');
    const community = await Community.findOne({ _id: communityId, status: 'active' });
    if (!community) throw new AppError('Community not found.', 404, 'COMMUNITY_NOT_FOUND');
    await requireMembership(community._id, senderId);
    return { recipientType, community };
  }

  if (!recipientUserId) {
    throw new AppError('Choose who should receive this gift.', 422, 'RECIPIENT_REQUIRED');
  }
  if (String(recipientUserId) === String(senderId)) {
    throw new AppError('You cannot send a gift to yourself.', 422, 'GIFT_SELF');
  }

  const recipient = await User.findOne({
    _id: recipientUserId,
    status: 'active',
    onboardingComplete: true,
  }).select('profile');
  if (!recipient) throw new AppError('That member is not available to receive gifts.', 404, 'RECIPIENT_NOT_FOUND');
  await assertNotBlocked(senderId, recipientUserId);

  if (recipientType === 'match') {
    const match = await activeMatchBetween(senderId, recipientUserId);
    if (!match) throw new AppError('You can only send this gift to an active match.', 403, 'NOT_A_MATCH');
    return { recipientType, recipient, match };
  }

  if (recipientType === 'community_admin') {
    if (!communityId) throw new AppError('Choose the community this administrator helps lead.', 422, 'COMMUNITY_REQUIRED');
    const community = await Community.findOne({ _id: communityId, status: 'active' });
    if (!community) throw new AppError('Community not found.', 404, 'COMMUNITY_NOT_FOUND');
    await requireMembership(community._id, senderId);
    const membership = await CommunityMember.findOne({
      community: community._id,
      user: recipientUserId,
      status: 'active',
      role: { $in: [...ADMIN_ROLES] },
    });
    if (!membership) {
      throw new AppError('That member is not an administrator of this community.', 403, 'NOT_A_COMMUNITY_ADMIN');
    }
    return { recipientType, recipient, community };
  }

  if (recipientType === 'friend') {
    const shared = await sharedCommunityIds(senderId, recipientUserId);
    if (!shared.length) {
      throw new AppError('You can send a friend gift to a member who shares an active community with you.', 403, 'NOT_A_FRIEND');
    }
    return { recipientType, recipient, sharedCommunities: shared };
  }

  if (recipientType === 'user') {
    const [match, shared] = await Promise.all([
      activeMatchBetween(senderId, recipientUserId),
      sharedCommunityIds(senderId, recipientUserId),
    ]);
    if (!match && !shared.length) {
      throw new AppError('You can gift members you are matched with or share an active community with.', 403, 'GIFT_RECIPIENT_NOT_ELIGIBLE');
    }
    return { recipientType, recipient, match, sharedCommunities: shared };
  }

  throw new AppError('Choose a valid gift recipient type.', 422, 'INVALID_RECIPIENT_TYPE');
}

export async function sendGift({
  senderId,
  giftKey,
  recipientType,
  recipientUserId = null,
  communityId = null,
  message = '',
  idempotencyKey,
}) {
  const requestKey = String(idempotencyKey || '').trim();
  if (requestKey.length < 8 || requestKey.length > 120) {
    throw new AppError('A valid gift request key is required.', 422, 'INVALID_GIFT_REQUEST_KEY');
  }
  const cleanMessage = String(message || '').replace(/\u0000/g, '').trim().slice(0, 240);
  const key = `gift:${senderId}:${requestKey}`;

  let gift = await Gift.findOne({ idempotencyKey: key });
  if (gift?.status === 'sent') {
    const populated = await Gift.findById(gift._id).populate(giftPopulate);
    return {
      gift: serializeGift(populated),
      wallet: serializeWallet(await ensureWallet(senderId)),
      duplicate: true,
    };
  }

  const catalog = await GiftCatalog.findOne({ key: String(giftKey || '').toLowerCase(), active: true });
  if (!catalog) throw new AppError('That gift is not available right now.', 404, 'GIFT_NOT_FOUND');

  const resolved = await resolveRecipient({
    senderId,
    recipientType,
    recipientUserId,
    communityId,
  });

  if (!gift) {
    try {
      gift = await Gift.create({
        sender: senderId,
        recipientType,
        recipientUser: resolved.recipient?._id || null,
        recipientCommunity: resolved.community?._id || null,
        match: resolved.match?._id || null,
        catalog: catalog._id,
        gift: {
          key: catalog.key,
          name: catalog.name,
          icon: catalog.icon,
          category: catalog.category,
          animation: catalog.animation,
          priceCoins: catalog.priceCoins,
        },
        priceCoins: catalog.priceCoins,
        message: cleanMessage,
        status: 'pending',
        idempotencyKey: key,
      });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      gift = await Gift.findOne({ idempotencyKey: key });
      if (!gift) throw error;
      if (gift.status === 'sent') {
        const populated = await Gift.findById(gift._id).populate(giftPopulate);
        return {
          gift: serializeGift(populated),
          wallet: serializeWallet(await ensureWallet(senderId)),
          duplicate: true,
        };
      }
    }
  }

  const sender = await loadSender(senderId);
  let walletResult;
  try {
    walletResult = await changeWalletBalance({
      userId: senderId,
      amount: -catalog.priceCoins,
      type: 'gift_sent',
      description: `${catalog.name} for ${
        resolved.community?.name || resolved.recipient?.profile?.firstName || 'a member'
      }`,
      idempotencyKey: `gift-payment:${gift._id}`,
      gift: gift._id,
      counterparty: resolved.recipient?._id || null,
      metadata: { giftKey: catalog.key, recipientType },
    });
  } catch (error) {
    if (gift.status === 'pending' && error.code === 'INSUFFICIENT_COINS') {
      await Gift.deleteOne({ _id: gift._id, status: 'pending' });
    }
    throw error;
  }

  const sentGift = await Gift.findOneAndUpdate(
    { _id: gift._id, status: 'pending' },
    { $set: { status: 'sent', sentAt: new Date() } },
    { new: true }
  );

  if (!sentGift) {
    const existing = await Gift.findById(gift._id).populate(giftPopulate);
    return {
      gift: serializeGift(existing),
      wallet: serializeWallet(walletResult.wallet),
      duplicate: true,
    };
  }

  const populated = await Gift.findById(sentGift._id).populate(giftPopulate);
  const senderName = sender.profile?.firstName || 'An EKORA member';
  const giftText = `${catalog.icon} ${catalog.name}`;

  if (recipientType === 'community') {
    await Community.updateOne(
      { _id: resolved.community._id },
      { $inc: { giftCount: 1, giftCoins: catalog.priceCoins } }
    );
    const staff = await CommunityMember.find({
      community: resolved.community._id,
      status: 'active',
      role: { $in: [...STAFF_ROLES] },
    })
      .select('user')
      .lean();
    await Promise.all(
      staff
        .filter((item) => String(item.user) !== String(senderId))
        .map((item) =>
          createNotification({
            recipient: item.user,
            actor: senderId,
            type: 'gift',
            title: `${senderName} sent ${giftText} to ${resolved.community.name}`.slice(0, 120),
            body: cleanMessage || 'A gift has landed on your community gift wall.',
            link: `/communities/${resolved.community._id}?tab=gifts`,
          })
        )
    );
    emitToCommunity(resolved.community._id, 'community:gift', {
      communityId: String(resolved.community._id),
      gift: serializeGift(populated),
    });
  } else {
    const link = '/gifts/history?tab=received';
    const context =
      recipientType === 'community_admin' && resolved.community
        ? ` for your work leading ${resolved.community.name}`
        : '';
    await createNotification({
      recipient: resolved.recipient._id,
      actor: senderId,
      type: 'gift',
      title: `${senderName} sent you ${giftText}${context}`.slice(0, 120),
      body: cleanMessage || 'Open your gift history to see the moment they chose for you.',
      link,
    });
    emitToUser(resolved.recipient._id, 'gift:received', {
      gift: serializeGift(populated),
    });
  }

  return {
    gift: serializeGift(populated),
    wallet: serializeWallet(walletResult.wallet),
    duplicate: Boolean(walletResult.duplicate),
  };
}

export async function listSentGifts(userId, { limit = 30 } = {}) {
  const safeLimit = Math.min(60, Math.max(1, Number(limit) || 30));
  const gifts = await Gift.find({ sender: userId, status: 'sent' })
    .sort({ sentAt: -1 })
    .limit(safeLimit)
    .populate(giftPopulate);
  return gifts.map(serializeGift);
}

export async function listReceivedGifts(userId, { limit = 30 } = {}) {
  const safeLimit = Math.min(60, Math.max(1, Number(limit) || 30));
  const gifts = await Gift.find({ recipientUser: userId, status: 'sent' })
    .sort({ sentAt: -1 })
    .limit(safeLimit)
    .populate(giftPopulate);
  return gifts.map(serializeGift);
}

export async function getGiftSummary(userId) {
  const [sent, received] = await Promise.all([
    Gift.countDocuments({ sender: userId, status: 'sent' }),
    Gift.countDocuments({ recipientUser: userId, status: 'sent' }),
  ]);
  return { sent, received };
}

export async function getCommunityGiftWall(communityId, userId, { limit = 24, before = null } = {}) {
  // Aggregation pipelines do not run Mongoose casting, so every match must use
  // a real ObjectId. Passing the route string would make the find work while
  // quietly returning empty totals and supporters.
  if (!mongoose.Types.ObjectId.isValid(communityId)) {
    throw new AppError('Community not found.', 404, 'COMMUNITY_NOT_FOUND');
  }
  const communityObjectId = new mongoose.Types.ObjectId(communityId);
  await requireMembership(communityObjectId, userId);
  const safeLimit = Math.min(48, Math.max(1, Number(limit) || 24));
  const query = {
    recipientType: 'community',
    recipientCommunity: communityObjectId,
    status: 'sent',
  };
  if (before) {
    const date = new Date(before);
    if (!Number.isNaN(date.getTime())) query.sentAt = { $lt: date };
  }

  const [gifts, summaryRows, supporterRows, community] = await Promise.all([
    Gift.find(query).sort({ sentAt: -1 }).limit(safeLimit + 1).populate(giftPopulate),
    Gift.aggregate([
      {
        $match: {
          recipientType: 'community',
          recipientCommunity: communityObjectId,
          status: 'sent',
        },
      },
      {
        $group: {
          _id: null,
          totalGifts: { $sum: 1 },
          totalCoins: { $sum: '$priceCoins' },
          supporters: { $addToSet: '$sender' },
        },
      },
    ]),
    Gift.aggregate([
      {
        $match: {
          recipientType: 'community',
          recipientCommunity: communityObjectId,
          status: 'sent',
        },
      },
      {
        $group: {
          _id: '$sender',
          gifts: { $sum: 1 },
          coins: { $sum: '$priceCoins' },
        },
      },
      { $sort: { coins: -1, gifts: -1 } },
      { $limit: 5 },
    ]),
    Community.findById(communityObjectId).select('name slug avatar memberCount giftCount giftCoins'),
  ]);

  const supporterIds = supporterRows.map((item) => item._id);
  const users = supporterIds.length
    ? await User.find({ _id: { $in: supporterIds } })
        .select('profile')
        .populate({ path: 'profile', select: 'firstName lastName photos city state' })
    : [];
  const userMap = new Map(users.map((user) => [String(user._id), user]));

  const hasMore = gifts.length > safeLimit;
  const visibleGifts = hasMore ? gifts.slice(0, safeLimit) : gifts;
  const summary = summaryRows[0] || { totalGifts: 0, totalCoins: 0, supporters: [] };

  return {
    community: communityMini(community),
    gifts: visibleGifts.map(serializeGift),
    summary: {
      totalGifts: summary.totalGifts || 0,
      totalCoins: summary.totalCoins || 0,
      supporterCount: summary.supporters?.length || 0,
    },
    topSupporters: supporterRows.map((row) => {
      const user = userMap.get(String(row._id));
      return {
        ...personFromUser(user),
        gifts: row.gifts,
        coins: row.coins,
      };
    }),
    meta: {
      hasMore,
      nextBefore: hasMore ? visibleGifts[visibleGifts.length - 1]?.sentAt : null,
      currencyName: config.coins.currencyName,
    },
  };
}


