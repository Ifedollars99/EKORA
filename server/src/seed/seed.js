import mongoose from 'mongoose';
import config from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import Block from '../models/Block.js';
import CoinPurchase from '../models/CoinPurchase.js';
import CoinTransaction from '../models/CoinTransaction.js';
import Community from '../models/Community.js';
import CommunityInvitation from '../models/CommunityInvitation.js';
import CommunityJoinRequest from '../models/CommunityJoinRequest.js';
import CommunityMember from '../models/CommunityMember.js';
import CommunityMessage from '../models/CommunityMessage.js';
import CommunityStreak from '../models/CommunityStreak.js';
import CommunityStreakActivity from '../models/CommunityStreakActivity.js';
import Conversation from '../models/Conversation.js';
import Gift from '../models/Gift.js';
import GiftCatalog from '../models/GiftCatalog.js';
import EmailVerification from '../models/EmailVerification.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import Profile from '../models/Profile.js';
import Report from '../models/Report.js';
import Story from '../models/Story.js';
import StoryReaction from '../models/StoryReaction.js';
import StoryReply from '../models/StoryReply.js';
import StoryView from '../models/StoryView.js';
import Streak from '../models/Streak.js';
import StreakActivity from '../models/StreakActivity.js';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import {
  STREAK_MILESTONES,
  getDailyChallenge,
  lagosDayAtNoon,
  lagosDayKey,
  shiftDayKey,
} from '../services/streakService.js';
import { calculateProfileCompletion } from '../utils/profileCompletion.js';
import { GIFT_CATALOG_SEED } from '../utils/constants.js';
import { ensureCommunityAssets } from './communityAssets.js';
import {
  SEED_COMMUNITIES,
  SEED_COMMUNITY_INVITATIONS,
  SEED_COMMUNITY_REQUESTS,
} from './communitySeedData.js';
import { NOTIFICATION_SEED, SEED_PROFILES, SEED_RELATIONSHIPS } from './seedData.js';

const photo = (filename, { primary = false, status = 'approved' } = {}) => ({
  url: `/uploads/seed/${filename}`,
  filename,
  width: 1000,
  height: 1300,
  status,
  isPrimary: primary,
  uploadedAt: new Date(),
});

const DAY = 24 * 60 * 60 * 1000;
const atDaysAgo = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 60 * 60 * 1000);

const dobForAge = (age, month, day) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - age, month - 1, day));
};

function createProfilePhotos(person) {
  const photos = [photo(person.photo, { primary: true })];
  if (person.secondPhoto) {
    photos.push(
      photo(person.secondPhoto, {
        status: person.pendingSecondPhoto ? 'pending' : 'approved',
      })
    );
  }
  return photos;
}

function membershipFor(plan) {
  const expires = plan === 'free' ? null : new Date(Date.now() + 30 * DAY);
  return {
    plan,
    since: atDaysAgo(12),
    expiresAt: expires,
    boostsRemaining: plan === 'premium' ? 2 : plan === 'gold' ? 1 : 0,
    lastBoostAt: new Date(),
  };
}

async function createAccount({ person, email, role = 'user', createdAt, lastActiveAt }) {
  const user = await User.create({
    email,
    role,
    status: 'active',
    emailVerifiedAt: atDaysAgo(60),
    onboardingComplete: true,
    membership: membershipFor(person.plan || 'free'),
    lastActiveAt,
    lastLoginAt: lastActiveAt,
    createdAt,
    updatedAt: createdAt,
  });

  const photos = createProfilePhotos(person);
  const profileFields = {
    user: user._id,
    firstName: person.firstName,
    lastName: person.lastName,
    dob: dobForAge(person.age, person.birthMonth, person.birthDay),
    gender: person.gender,
    state: person.state,
    city: person.city,
    occupation: person.occupation,
    education: person.education,
    religion: person.religion,
    maritalStatus: person.maritalStatus,
    bio: person.bio,
    interests: person.interests,
    relationshipIntents: person.relationshipIntents,
    relationshipIntent: person.relationshipIntents?.[0],
    heightCm: person.heightCm,
    lifestyle: person.lifestyle,
    preferences: person.preferences,
    photos,
    verification: {
      status: person.verification || 'unverified',
      reviewedAt: person.verification === 'verified' ? atDaysAgo(10) : null,
    },
    visibility: { discoverable: true, showOnlineStatus: true },
    profileViews: person.profileViews || 0,
  };
  const profile = await Profile.create({
    ...profileFields,
    completion: calculateProfileCompletion(profileFields),
    createdAt,
    updatedAt: createdAt,
  });

  user.profile = profile._id;
  await user.save();
  await User.collection.updateOne(
    { _id: user._id },
    { $set: { createdAt, updatedAt: createdAt, lastActiveAt } }
  );
  await Profile.collection.updateOne(
    { _id: profile._id },
    { $set: { createdAt, updatedAt: createdAt } }
  );
  return { user, profile };
}

async function ensureLike(fromId, toId, type = 'like', createdAt = new Date()) {
  return Like.findOneAndUpdate(
    { from: fromId, to: toId },
    { $set: { type, viewedByRecipient: false, createdAt } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

async function seedMatch({
  keyA,
  keyB,
  accounts,
  daysAgo = 3,
  seenByA = false,
  seenByB = false,
  messages = [],
  idempotent = false,
}) {
  const first = accounts[keyA].user;
  const second = accounts[keyB].user;
  const pairKey = Match.makePairKey(first._id, second._id);
  const matchedAt = atDaysAgo(daysAgo);

  await ensureLike(first._id, second._id, 'like', atDaysAgo(daysAgo + 1));
  await ensureLike(second._id, first._id, 'like', atDaysAgo(daysAgo + 1));

  let match = idempotent ? await Match.findOne({ pairKey }) : null;
  if (!match) {
    match = await Match.create({
      users: [first._id, second._id],
      pairKey,
      status: 'active',
      matchedAt,
      seenBy: [seenByA ? first._id : null, seenByB ? second._id : null].filter(Boolean),
    });
  }

  let conversation = await Conversation.findOne({ match: match._id });
  if (!conversation) {
    conversation = await Conversation.create({
      match: match._id,
      participants: [first._id, second._id],
      active: true,
      readState: [],
      createdAt: matchedAt,
    });
    match.conversation = conversation._id;
    await match.save();
  }

  const createdMessages = [];
  for (const item of messages) {
    const sender = accounts[item.from].user;
    const recipient = accounts[item.to].user;
    const createdAt = atDaysAgo(item.daysAgo || 0, item.hoursAgo || 0);
    const message = await Message.create({
      conversation: conversation._id,
      sender: sender._id,
      type: item.type || 'text',
      text: item.text || '',
      image: item.image || null,
      readBy: item.unread ? [sender._id] : [sender._id, recipient._id],
      flagged: item.flagged || false,
      createdAt,
      updatedAt: createdAt,
    });
    await Message.collection.updateOne(
      { _id: message._id },
      { $set: { createdAt, updatedAt: createdAt } }
    );
    createdMessages.push(message);
  }

  const last = createdMessages[createdMessages.length - 1];
  if (last) {
    const lastSender = String(last.sender);
    const otherId = lastSender === String(first._id) ? second._id : first._id;
    conversation.lastMessage = {
      text: last.text?.slice(0, 160) || 'Photo',
      sender: last.sender,
      type: last.type,
      at: last.createdAt,
    };
    conversation.readState = [
      { user: first._id, at: atDaysAgo(0, 1) },
      { user: second._id, at: atDaysAgo(0, 2) },
    ];
    await conversation.save();
    await Conversation.collection.updateOne(
      { _id: conversation._id },
      { $set: { createdAt: matchedAt, updatedAt: last.createdAt } }
    );
    void otherId;
  }

  return { match, conversation, messages: createdMessages };
}

const SEED_STREAKS = [
  {
    key: 'kemi:emeka',
    current: 6,
    longest: 9,
    lastCompletedOffset: -1,
    todayQualified: ['emeka'],
  },
  {
    key: 'kemi:tunde',
    current: 3,
    longest: 5,
    lastCompletedOffset: 0,
    todayQualified: ['kemi', 'tunde'],
    challengeUser: 'kemi',
  },
];

async function seedStreak(accounts, matchData, definition) {
  if (!matchData?.conversation) return null;
  const conversation = matchData.conversation;
  const first = matchData.match.users[0];
  const second = matchData.match.users[1];
  const today = lagosDayKey();
  const lastCompletedDay = shiftDayKey(today, definition.lastCompletedOffset);
  const currentStartDay = shiftDayKey(today, definition.lastCompletedOffset - definition.current + 1);

  for (let offset = definition.lastCompletedOffset - definition.current + 1; offset <= definition.lastCompletedOffset; offset += 1) {
    const day = shiftDayKey(today, offset);
    const at = lagosDayAtNoon(day);
    for (const participant of [first, second]) {
      await StreakActivity.updateOne(
        { conversation: conversation._id, user: participant, day },
        {
          $setOnInsert: {
            kind: 'text',
            at,
            createdAt: at,
            updatedAt: at,
          },
        },
        { upsert: true, timestamps: false }
      );
    }
  }

  const challenge = getDailyChallenge(conversation._id, today);
  for (const key of definition.todayQualified || []) {
    const user = accounts[key]?.user;
    if (!user) continue;
    const isChallenge = definition.challengeUser === key;
    await StreakActivity.updateOne(
      { conversation: conversation._id, user: user._id, day: today },
      {
        $setOnInsert: {
          kind: isChallenge ? 'photo_challenge' : 'text',
          challengePrompt: isChallenge ? challenge.title : '',
          at: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true, timestamps: false }
    );
    if (isChallenge) {
      await StreakActivity.updateOne(
        { conversation: conversation._id, user: user._id, day: today },
        { $set: { kind: 'photo_challenge', challengePrompt: challenge.title } },
        { timestamps: false }
      );
    }
  }

  return Streak.create({
    conversation: conversation._id,
    participants: [first, second],
    currentCount: definition.current,
    longestCount: definition.longest,
    currentStartDay,
    lastCompletedDay,
    lastExtendedAt: lagosDayAtNoon(lastCompletedDay),
    milestonesThisRun: STREAK_MILESTONES.filter((milestone) => milestone <= definition.current),
    nudgeDay: today,
  });
}

async function seedStreaks(accounts, matches) {
  for (const definition of SEED_STREAKS) {
    await seedStreak(accounts, matches[definition.key], definition);
  }
}

async function seedCommunities(accounts) {
  const assets = await ensureCommunityAssets();
  const communities = {};
  const seededInvitations = [];

  for (const definition of SEED_COMMUNITIES) {
    const ownerAccount = accounts[definition.owner];
    if (!ownerAccount) continue;
    const createdAt = atDaysAgo(definition.daysAgo);
    const memberEntries = new Map();
    memberEntries.set(definition.owner, 'owner');
    (definition.admins || []).forEach((key) => memberEntries.set(key, 'admin'));
    (definition.moderators || []).forEach((key) => memberEntries.set(key, 'moderator'));
    (definition.members || []).forEach((key) => {
      if (!memberEntries.has(key)) memberEntries.set(key, 'member');
    });
    const validEntries = [...memberEntries.entries()].filter(([key]) => accounts[key]);

    const community = await Community.create({
      name: definition.name,
      slug: definition.key,
      description: definition.description,
      category: definition.category,
      visibility: definition.visibility,
      tags: definition.tags || [],
      rules: definition.rules || '',
      state: definition.state || '',
      city: definition.city || '',
      createdBy: ownerAccount.user._id,
      memberCount: validEntries.length,
      featured: Boolean(definition.featured),
      settings: { allowMemberInvites: true, chatEnabled: true },
      avatar: assets[definition.key]?.avatar || null,
      cover: assets[definition.key]?.cover || null,
      createdAt,
      updatedAt: createdAt,
      lastActivityAt: createdAt,
    });

    const membershipDocs = [];
    for (const [index, [key, role]] of validEntries.entries()) {
      const account = accounts[key];
      const joinedAt =
        role === 'owner' ? createdAt : atDaysAgo(Math.max(1, definition.daysAgo - 8 - index * 4));
      const lastReadAt = atDaysAgo(0, role === 'owner' ? 8 : 10 + (index % 4));
      const membership = await CommunityMember.create({
        community: community._id,
        user: account.user._id,
        role,
        status: 'active',
        joinedAt,
        lastReadAt,
      });
      await CommunityMember.collection.updateOne(
        { _id: membership._id },
        { $set: { createdAt: joinedAt, updatedAt: joinedAt } }
      );
      membershipDocs.push(membership);
    }

    const messageDocs = [];
    for (const item of definition.messages || []) {
      const account = accounts[item.from];
      if (!account) continue;
      const messageAt = atDaysAgo(item.daysAgo || 0, item.hoursAgo || 0);
      const message = await CommunityMessage.create({
        community: community._id,
        sender: account.user._id,
        type: 'text',
        text: item.text,
        createdAt: messageAt,
        updatedAt: messageAt,
      });
      await CommunityMessage.collection.updateOne(
        { _id: message._id },
        { $set: { createdAt: messageAt, updatedAt: messageAt } }
      );
      messageDocs.push(message);
    }

    const latest = messageDocs[messageDocs.length - 1];
    community.messageCount = messageDocs.length;
    community.lastActivityAt = latest?.createdAt || createdAt;
    community.lastMessage = latest
      ? {
          text: latest.text.slice(0, 180),
          sender: latest.sender,
          type: 'text',
          at: latest.createdAt,
        }
      : null;
    community.memberCount = membershipDocs.length;
    await community.save();
    await Community.collection.updateOne(
      { _id: community._id },
      { $set: { createdAt, updatedAt: createdAt } }
    );
    communities[definition.key] = community;
  }

  for (const definition of SEED_COMMUNITY_INVITATIONS) {
    const community = communities[definition.community];
    const inviter = accounts[definition.inviter]?.user;
    const invitee = accounts[definition.invitee]?.user;
    if (!community || !inviter || !invitee) continue;
    const createdAt = atDaysAgo(definition.daysAgo || 0, definition.hoursAgo || 0);
    const invitation = await CommunityInvitation.create({
      community: community._id,
      inviter: inviter._id,
      invitee: invitee._id,
      message: definition.message || '',
      status: definition.status || 'pending',
      createdAt,
      updatedAt: createdAt,
    });
    await CommunityInvitation.collection.updateOne(
      { _id: invitation._id },
      { $set: { createdAt, updatedAt: createdAt } }
    );
    seededInvitations.push({ invitation, community, inviter });
  }

  for (const definition of SEED_COMMUNITY_REQUESTS) {
    const community = communities[definition.community];
    const user = accounts[definition.user]?.user;
    if (!community || !user) continue;
    const createdAt = atDaysAgo(definition.daysAgo || 0, definition.hoursAgo || 0);
    const request = await CommunityJoinRequest.create({
      community: community._id,
      user: user._id,
      message: definition.message || '',
      status: definition.status || 'pending',
      createdAt,
      updatedAt: createdAt,
    });
    await CommunityJoinRequest.collection.updateOne(
      { _id: request._id },
      { $set: { createdAt, updatedAt: createdAt } }
    );
  }

  return { communities, invitations: seededInvitations };
}

const SEED_COMMUNITY_STREAKS = [
  {
    key: 'supper-club',
    current: 5,
    longest: 9,
    lastCompletedOffset: 0,
    days: [
      { offset: -4, participants: ['kemi', 'amara', 'emeka', 'tunde', 'simi'] },
      { offset: -3, participants: ['kemi', 'amara', 'emeka', 'tunde', 'simi', 'yetunde'] },
      { offset: -2, participants: ['kemi', 'amara', 'tunde', 'yetunde', 'omolara'] },
      { offset: -1, participants: ['kemi', 'emeka', 'tunde', 'simi', 'chinedu'] },
      { offset: 0, participants: ['kemi', 'amara', 'emeka', 'tunde', 'yetunde'] },
    ],
  },
  {
    key: 'tech-builders',
    current: 3,
    longest: 6,
    lastCompletedOffset: -1,
    days: [
      { offset: -3, participants: ['emeka', 'seyi', 'tunde', 'sodiq'] },
      { offset: -2, participants: ['emeka', 'seyi', 'tunde', 'zainab'] },
      { offset: -1, participants: ['emeka', 'seyi', 'tunde', 'sodiq', 'kemi'] },
      { offset: 0, participants: ['kemi', 'emeka'] },
    ],
  },
];

async function seedCommunityStreaks(accounts, communities) {
  const today = lagosDayKey();
  for (const definition of SEED_COMMUNITY_STREAKS) {
    const community = communities[definition.key];
    if (!community) continue;
    const memberships = await CommunityMember.find({
      community: community._id,
      status: 'active',
    })
      .select('user')
      .lean();
    const activeIds = new Set(memberships.map((member) => String(member.user)));
    const lastCompletedDay = shiftDayKey(today, definition.lastCompletedOffset);
    const lastExtendedAt = lagosDayAtNoon(lastCompletedDay);

    await CommunityStreak.create({
      community: community._id,
      enabled: true,
      activityKinds: ['check_in', 'discussion', 'photo_challenge'],
      thresholdType: 'percent',
      thresholdValue: 50,
      notifyDaily: true,
      currentCount: definition.current,
      longestCount: definition.longest,
      currentStartDay: shiftDayKey(lastCompletedDay, -(definition.current - 1)),
      lastCompletedDay,
      lastExtendedAt,
      milestonesThisRun: definition.current >= 3 ? [3] : [],
      nudgeDay: lastCompletedDay,
      createdAt: atDaysAgo(definition.days.length + 2),
      updatedAt: lastExtendedAt,
    });

    for (const dayDefinition of definition.days) {
      const day = shiftDayKey(today, dayDefinition.offset);
      const at =
        dayDefinition.offset === 0 ? new Date(Date.now() - 45 * 60 * 1000) : lagosDayAtNoon(day);
      const todayKinds =
        dayDefinition.offset === 0
          ? {
              kemi: ['check_in', 'discussion'],
              amara: ['photo_challenge'],
              tunde: ['photo_challenge'],
            }
          : {};
      for (const key of dayDefinition.participants) {
        const user = accounts[key]?.user;
        if (!user || !activeIds.has(String(user._id))) continue;
        const kinds = todayKinds[key] || ['discussion'];
        await CommunityStreakActivity.updateOne(
          { community: community._id, user: user._id, day },
          {
            $setOnInsert: {
              kinds,
              firstAt: at,
              lastAt: at,
              createdAt: at,
              updatedAt: at,
            },
          },
          { upsert: true, timestamps: false }
        );
      }
    }
  }
}

const SEED_GIFTS = [
  {
    key: 'kemi-emeka-rose',
    from: 'kemi',
    to: 'emeka',
    recipientType: 'match',
    matchKey: 'kemi:emeka',
    giftKey: 'rose',
    message: 'For the jollof research. You may be onto something.',
    daysAgo: 1,
    hoursAgo: 2,
  },
  {
    key: 'emeka-kemi-coffee',
    from: 'emeka',
    to: 'kemi',
    recipientType: 'match',
    matchKey: 'kemi:emeka',
    giftKey: 'coffee',
    message: 'A proper conversation, whenever you are free.',
    daysAgo: 0,
    hoursAgo: 6,
  },
  {
    key: 'amara-ibrahim-hearts',
    from: 'amara',
    to: 'ibrahim',
    recipientType: 'match',
    matchKey: 'amara:ibrahim',
    giftKey: 'hearts',
    message: 'Thursday evening is still yours.',
    daysAgo: 2,
    hoursAgo: 3,
  },
  {
    key: 'seyi-zainab-flowers',
    from: 'seyi',
    to: 'zainab',
    recipientType: 'match',
    matchKey: 'zainab:seyi',
    giftKey: 'flowers',
    message: 'The turban photo deserved more than a like.',
    daysAgo: 1,
    hoursAgo: 5,
  },
  {
    key: 'tolu-damilare-teddy',
    from: 'tolu',
    to: 'damilare',
    recipientType: 'match',
    matchKey: 'tolu:damilare',
    giftKey: 'teddy',
    message: 'Evidence accepted, Arsenal fan.',
    daysAgo: 3,
  },
  {
    key: 'yetunde-kemi-hearts',
    from: 'yetunde',
    to: 'kemi',
    recipientType: 'friend',
    giftKey: 'hearts',
    message: 'Loved your Sunday answer. Sending a little warmth.',
    daysAgo: 1,
    hoursAgo: 9,
  },
  {
    key: 'kemi-amara-crown',
    from: 'kemi',
    to: 'amara',
    recipientType: 'community_admin',
    communityKey: 'supper-club',
    giftKey: 'crown',
    message: 'Thank you for keeping our table warm and organised.',
    daysAgo: 0,
    hoursAgo: 12,
  },
  {
    key: 'halima-ngozi-flowers',
    from: 'halima',
    to: 'ngozi',
    recipientType: 'community_admin',
    communityKey: 'faith-purpose',
    giftKey: 'flowers',
    message: 'Thank you for holding this space with such gentleness.',
    daysAgo: 2,
    hoursAgo: 5,
  },
  {
    key: 'kemi-supper-trophy',
    from: 'kemi',
    to: null,
    recipientType: 'community',
    communityKey: 'supper-club',
    giftKey: 'golden-trophy',
    message: 'For five beautiful days of showing up together.',
    daysAgo: 2,
    hoursAgo: 1,
  },
  {
    key: 'tunde-supper-coffee',
    from: 'tunde',
    to: null,
    recipientType: 'community',
    communityKey: 'supper-club',
    giftKey: 'coffee',
    message: 'Sunday brunch funds. Use them wisely.',
    daysAgo: 1,
    hoursAgo: 4,
  },
  {
    key: 'simi-supper-rose',
    from: 'simi',
    to: null,
    recipientType: 'community',
    communityKey: 'supper-club',
    giftKey: 'rose',
    message: 'The recipe thread this week was exceptional.',
    daysAgo: 0,
    hoursAgo: 5,
  },
  {
    key: 'zainab-tech-fireworks',
    from: 'zainab',
    to: null,
    recipientType: 'community',
    communityKey: 'tech-builders',
    giftKey: 'fireworks',
    message: 'Launch week deserves a proper celebration.',
    daysAgo: 1,
    hoursAgo: 2,
  },
  {
    key: 'emeka-tech-trophy',
    from: 'emeka',
    to: null,
    recipientType: 'community',
    communityKey: 'tech-builders',
    giftKey: 'golden-trophy',
    message: 'For everyone who shipped something this month.',
    daysAgo: 3,
    hoursAgo: 4,
  },
  {
    key: 'fatima-faith-diamond',
    from: 'fatima',
    to: null,
    recipientType: 'community',
    communityKey: 'faith-purpose',
    giftKey: 'diamond',
    message: 'A small shine for a space that gives me so much.',
    daysAgo: 2,
    hoursAgo: 8,
  },
  {
    key: 'ngozi-faith-luxury',
    from: 'ngozi',
    to: null,
    recipientType: 'community',
    communityKey: 'faith-purpose',
    giftKey: 'luxury-box',
    message: 'Grateful for every honest prayer and check-in.',
    daysAgo: 0,
    hoursAgo: 9,
  },
];

async function seedGiftEconomy(accounts, communities, matches, admin) {
  // Catalogue prices are seed defaults only. The database remains the single
  // source of truth once an administrator edits them.
  await GiftCatalog.bulkWrite(
    GIFT_CATALOG_SEED.map((item) => ({
      updateOne: {
        filter: { key: item.key },
        update: {
          $set: {
            name: item.name,
            description: item.description,
            category: item.category,
            priceCoins: item.priceCoins,
            icon: item.icon,
            animation: item.animation,
            active: true,
            sortOrder: item.sortOrder,
            updatedBy: admin._id,
          },
          $setOnInsert: { key: item.key, createdBy: admin._id },
        },
        upsert: true,
      },
    }))
  );
  const catalog = await GiftCatalog.find({});
  const catalogByKey = new Map(catalog.map((item) => [item.key, item]));

  const startingBalances = {
    kemi: 6000,
    emeka: 4000,
    ngozi: 4000,
    zainab: 3000,
    amara: 2500,
    tolu: 2000,
    fatima: 2000,
    default: 1200,
  };
  const walletState = new Map();

  for (const [key, account] of Object.entries(accounts)) {
    const balance = startingBalances[key] ?? startingBalances.default;
    const openedAt = atDaysAgo(25);
    const wallet = await Wallet.create({
      user: account.user._id,
      balance,
      totalPurchased: 0,
      totalSpent: 0,
      lastActivityAt: openedAt,
      createdAt: openedAt,
      updatedAt: openedAt,
    });
    await Wallet.collection.updateOne(
      { _id: wallet._id },
      { $set: { createdAt: openedAt, updatedAt: openedAt, lastActivityAt: openedAt } }
    );

    // Seeded balances are honest bonus credits, never fake Paystack payments.
    const bonus = await CoinTransaction.create({
      user: account.user._id,
      idempotencyKey: `seed:bonus:${account.user._id}`,
      type: 'bonus',
      amount: balance,
      balanceAfter: balance,
      description: 'Welcome bonus credits for the demo wallet',
      metadata: { seeded: true },
    });
    await CoinTransaction.collection.updateOne(
      { _id: bonus._id },
      { $set: { createdAt: openedAt, updatedAt: openedAt } }
    );
    walletState.set(key, { balance, totalSpent: 0 });
  }

  const notifications = [];
  for (const definition of SEED_GIFTS) {
    const senderAccount = accounts[definition.from];
    const recipientAccount = definition.to ? accounts[definition.to] : null;
    const community = definition.communityKey ? communities[definition.communityKey] : null;
    const catalogItem = catalogByKey.get(definition.giftKey);
    if (!senderAccount || !catalogItem) continue;
    if (definition.recipientType !== 'community' && !recipientAccount) continue;
    if (['community', 'community_admin'].includes(definition.recipientType) && !community) continue;

    const sentAt = atDaysAgo(definition.daysAgo, definition.hoursAgo || 0);
    const match = definition.matchKey ? matches[definition.matchKey]?.match : null;
    const giftId = new mongoose.Types.ObjectId();
    await Gift.create({
      _id: giftId,
      sender: senderAccount.user._id,
      recipientType: definition.recipientType,
      recipientUser: recipientAccount?.user._id || null,
      recipientCommunity: community?._id || null,
      match: match?._id || null,
      catalog: catalogItem._id,
      gift: {
        key: catalogItem.key,
        name: catalogItem.name,
        icon: catalogItem.icon,
        category: catalogItem.category,
        animation: catalogItem.animation,
        priceCoins: catalogItem.priceCoins,
      },
      priceCoins: catalogItem.priceCoins,
      message: definition.message || '',
      status: 'sent',
      idempotencyKey: `seed:gift:${definition.key}`,
      sentAt,
    });
    await Gift.collection.updateOne(
      { _id: giftId },
      { $set: { createdAt: sentAt, updatedAt: sentAt, sentAt } }
    );

    const state = walletState.get(definition.from);
    state.balance -= catalogItem.priceCoins;
    state.totalSpent += catalogItem.priceCoins;
    await Wallet.updateOne(
      { user: senderAccount.user._id },
      {
        $set: {
          balance: state.balance,
          totalSpent: state.totalSpent,
          lastActivityAt: sentAt,
        },
      }
    );

    const targetLabel = community?.name || recipientAccount.profile?.firstName || 'a member';
    const ledger = await CoinTransaction.create({
      user: senderAccount.user._id,
      idempotencyKey: `seed:gift-payment:${definition.key}`,
      type: 'gift_sent',
      amount: -catalogItem.priceCoins,
      balanceAfter: state.balance,
      description: `${catalogItem.name} for ${targetLabel}`,
      gift: giftId,
      counterparty: recipientAccount?.user._id || null,
      metadata: { seeded: true, recipientType: definition.recipientType },
    });
    await CoinTransaction.collection.updateOne(
      { _id: ledger._id },
      { $set: { createdAt: sentAt, updatedAt: sentAt } }
    );

    const senderName = senderAccount.profile?.firstName || 'An EKORA member';
    const giftText = `${catalogItem.icon} ${catalogItem.name}`;
    const readAt = definition.daysAgo >= 1 ? new Date(sentAt.getTime() + 2 * 60 * 60 * 1000) : null;

    if (definition.recipientType === 'community') {
      await Community.updateOne(
        { _id: community._id },
        { $inc: { giftCount: 1, giftCoins: catalogItem.priceCoins } }
      );
      const staff = await CommunityMember.find({
        community: community._id,
        status: 'active',
        role: { $in: ['owner', 'admin', 'moderator'] },
      })
        .select('user')
        .lean();
      for (const member of staff) {
        if (String(member.user) === String(senderAccount.user._id)) continue;
        notifications.push({
          recipient: member.user,
          actor: senderAccount.user._id,
          type: 'gift',
          title: `${senderName} sent ${giftText} to ${community.name}`.slice(0, 120),
          body: definition.message || 'A gift has landed on your community gift wall.',
          link: `/communities/${community._id}?tab=gifts`,
          readAt,
          createdAt: sentAt,
        });
      }
    } else {
      const context =
        definition.recipientType === 'community_admin'
          ? ` for your work leading ${community.name}`
          : '';
      notifications.push({
        recipient: recipientAccount.user._id,
        actor: senderAccount.user._id,
        type: 'gift',
        title: `${senderName} sent you ${giftText}${context}`.slice(0, 120),
        body: definition.message || 'Open your gift history to see the moment they chose for you.',
        link: '/gifts/history?tab=received',
        readAt,
        createdAt: sentAt,
      });
    }
  }

  return notifications;
}

export async function runSeed({ force = false, silent = false } = {}) {
  const existing = await User.countDocuments({});
  if (existing > 0 && !force) {
    if (!silent) console.log('[seed] Database already contains users. Use --reset to rebuild demo data.');
    return { skipped: true, users: existing };
  }
  if (force && config.isProduction && process.env.ALLOW_PROD_SEED !== 'true') {
    throw new Error('Refusing to reset a production database without ALLOW_PROD_SEED=true.');
  }

  if (force) {
    await Promise.all([
      Block.deleteMany({}),
      CoinPurchase.deleteMany({}),
      CoinTransaction.deleteMany({}),
      Community.deleteMany({}),
      CommunityInvitation.deleteMany({}),
      CommunityJoinRequest.deleteMany({}),
      CommunityMember.deleteMany({}),
      CommunityMessage.deleteMany({}),
      CommunityStreak.deleteMany({}),
      CommunityStreakActivity.deleteMany({}),
      Conversation.deleteMany({}),
      Gift.deleteMany({}),
      GiftCatalog.deleteMany({}),
      Like.deleteMany({}),
      Match.deleteMany({}),
      Message.deleteMany({}),
      Notification.deleteMany({}),
      Profile.deleteMany({}),
      Report.deleteMany({}),
      Story.deleteMany({}),
      StoryReaction.deleteMany({}),
      StoryReply.deleteMany({}),
      StoryView.deleteMany({}),
      Streak.deleteMany({}),
      StreakActivity.deleteMany({}),
      Subscription.deleteMany({}),
      User.deleteMany({}),
      Wallet.deleteMany({}),
    ]);
    await EmailVerification.deleteMany({});
    if (!silent) console.log('[seed] Cleared existing data.');
  }

  const admin = await User.create({
    email: config.adminEmails[0],
    role: 'admin',
    status: 'active',
    emailVerifiedAt: atDaysAgo(90),
    onboardingComplete: true,
    membership: membershipFor('free'),
    lastActiveAt: new Date(),
    lastLoginAt: new Date(),
    createdAt: atDaysAgo(90),
    updatedAt: atDaysAgo(90),
  });

  const accounts = {};
  const demoDefinition = SEED_PROFILES.find((person) => person.key === 'kemi');
  const demoAccount = await createAccount({
    person: demoDefinition,
    email: config.demoEmail,
    createdAt: atDaysAgo(5),
    lastActiveAt: new Date(),
  });
  accounts.kemi = demoAccount;

  for (const [index, person] of SEED_PROFILES.filter((item) => item.key !== 'kemi').entries()) {
    const email = `${person.key}@seed.ekora.app`;
    const account = await createAccount({
      person,
      email,
      createdAt: atDaysAgo(person.joinedDaysAgo || (index % 25) + 2),
      lastActiveAt: atDaysAgo(0, (index % 12) * 2),
    });
    accounts[person.key] = account;
  }

  const seededCommunityData = await seedCommunities(accounts);
  await seedCommunityStreaks(accounts, seededCommunityData.communities);

  for (const relationship of SEED_RELATIONSHIPS.likes) {
    const from = accounts[relationship[0]]?.user;
    const to = accounts[relationship[1]]?.user;
    if (from && to) await ensureLike(from._id, to._id, relationship[2] || 'like', atDaysAgo(2));
  }

  const matches = {};
  for (const relationship of SEED_RELATIONSHIPS.matches) {
    const matchData = await seedMatch({
      keyA: relationship.a,
      keyB: relationship.b,
      accounts,
      daysAgo: relationship.daysAgo,
      seenByA: relationship.seenByA,
      seenByB: relationship.seenByB,
      messages: relationship.messages || [],
      idempotent: true,
    });
    matches[`${relationship.a}:${relationship.b}`] = matchData;
  }

  await seedStreaks(accounts, matches);
  const seededGiftNotifications = await seedGiftEconomy(
    accounts,
    seededCommunityData.communities,
    matches,
    admin
  );

  // Demo notifications make the first session feel alive without inventing
  // fake auth success. They are backed by real seeded likes and messages.
  const notifications = [];
  for (const notification of NOTIFICATION_SEED) {
    if (notification.daysAgo > 6) continue;
    notifications.push({
      recipient: accounts[notification.to]?.user?._id,
      actor: accounts[notification.from]?.user?._id || null,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      link: notification.link,
      readAt: notification.read ? atDaysAgo(1) : null,
      createdAt: atDaysAgo(notification.daysAgo, notification.hoursAgo || 0),
    });
  }
  for (const { invitation, community, inviter } of seededCommunityData.invitations) {
    const invitee = accounts.kemi?.user;
    if (!invitee || String(invitation.invitee) !== String(invitee._id)) continue;
    notifications.push({
      recipient: invitee._id,
      actor: inviter._id,
      type: 'community',
      title: `Invitation to ${community.name}`,
      body: invitation.message || 'You have been invited to join a private EKORA community.',
      link: '/communities?tab=invitations',
      readAt: null,
      createdAt: invitation.createdAt,
    });
  }
  notifications.push(...seededGiftNotifications);
  if (notifications.length) await Notification.insertMany(notifications.filter((item) => item.recipient));

  // Paid memberships are seeded through the same data shape an admin or future
  // Paystack webhook would produce. No fake payment is recorded.
  for (const [key, plan] of Object.entries(SEED_RELATIONSHIPS.plans)) {
    if (!accounts[key]) continue;
    const user = accounts[key].user;
    await Subscription.create({
      user: user._id,
      plan,
      status: 'active',
      priceNgn: plan === 'premium' ? 15000 : plan === 'gold' ? 7500 : 0,
      interval: 'month',
      provider: 'none',
      providerReference: `seed:${key}:${Date.now()}`,
      features: plan === 'premium' ? ['Priority visibility', 'Unlimited messaging'] : ['Advanced filters', 'Unlimited messaging'],
      startedAt: atDaysAgo(12),
      expiresAt: new Date(Date.now() + 30 * DAY),
    });
  }
  if (accounts.seyi) {
    await Subscription.create({
      user: accounts.seyi.user._id,
      plan: 'premium',
      status: 'pending',
      priceNgn: 15000,
      interval: 'month',
      provider: 'none',
      features: [],
    });
  }

  const reports = [];
  if (accounts.halima && matches['halima:kelechi']?.messages?.length) {
    const message = matches['halima:kelechi'].messages[matches['halima:kelechi'].messages.length - 1];
    reports.push({
      reporter: accounts.halima.user._id,
      targetType: 'message',
      targetUser: accounts.kelechi.user._id,
      targetMessage: message._id,
      reason: 'scam',
      details: 'He asked me to send my bank account details and said he would transfer money for a visa application. It feels unsafe.',
      status: 'pending',
      createdAt: atDaysAgo(0, 7),
    });
  }
  if (accounts.yetunde && accounts.obinna) {
    reports.push({
      reporter: accounts.yetunde.user._id,
      targetType: 'user',
      targetUser: accounts.obinna.user._id,
      reason: 'fake-profile',
      details: 'The photos and job details on this profile do not seem consistent. Please review before anyone else is affected.',
      status: 'pending',
      createdAt: atDaysAgo(1, 4),
    });
  }
  if (accounts.simi && accounts.sodiq) {
    const targetProfile = accounts.sodiq.profile;
    reports.push({
      reporter: accounts.simi.user._id,
      targetType: 'photo',
      targetUser: accounts.sodiq.user._id,
      photoId: targetProfile.photos[0]?._id,
      reason: 'inappropriate-photos',
      details: 'This photograph looked different from the others on the profile.',
      status: 'dismissed',
      adminNote: 'Reviewed the full profile and photograph. No policy breach found.',
      actionTaken: 'No action',
      reviewedBy: admin._id,
      reviewedAt: atDaysAgo(0, 20),
      createdAt: atDaysAgo(2),
    });
  }
  if (reports.length) await Report.insertMany(reports);

  await Like.updateMany({}, { $set: { viewedByRecipient: true } });
  await Like.updateMany({ to: accounts.kemi.user._id }, { $set: { viewedByRecipient: false } });

  const counts = {
    users: await User.countDocuments({}),
    profiles: await Profile.countDocuments({}),
    likes: await Like.countDocuments({}),
    matches: await Match.countDocuments({}),
    messages: await Message.countDocuments({}),
    reports: await Report.countDocuments({}),
    communities: await Community.countDocuments({ status: 'active' }),
    communityMembers: await CommunityMember.countDocuments({ status: 'active' }),
    communityMessages: await CommunityMessage.countDocuments({ hidden: false }),
    communityStreaks: await CommunityStreak.countDocuments({}),
    communityStreakActivities: await CommunityStreakActivity.countDocuments({}),
    streaks: await Streak.countDocuments({}),
    streakActivities: await StreakActivity.countDocuments({}),
    wallets: await Wallet.countDocuments({}),
    coinTransactions: await CoinTransaction.countDocuments({}),
    giftCatalog: await GiftCatalog.countDocuments({ active: true }),
    gifts: await Gift.countDocuments({ status: 'sent' }),
  };

  if (!silent) {
    console.log('\n[seed] EKORA demo data ready.');
    console.log(`[seed] Admin: ${config.adminEmails[0]}`);
    console.log(`[seed] Demo member: ${config.demoEmail} (Kemi, Gold member)`);
    console.log('[seed] Use the in-app development verification code when signing in.\n');
    console.table(counts);
  }

  return { skipped: false, adminEmail: config.adminEmails[0], demoEmail: config.demoEmail, ...counts };
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  try {
    await connectDB();
    await runSeed({ force: process.argv.includes('--reset'), silent: false });
    await disconnectDB();
    await mongoose.disconnect().catch(() => {});
    process.exit(0);
  } catch (error) {
    console.error('[seed] Failed:', error);
    process.exit(1);
  }
}
