import mongoose from 'mongoose';
import config from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import Block from '../models/Block.js';
import Conversation from '../models/Conversation.js';
import Like from '../models/Like.js';
import Match from '../models/Match.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';
import OtpVerification from '../models/OtpVerification.js';
import Profile from '../models/Profile.js';
import Report from '../models/Report.js';
import Subscription from '../models/Subscription.js';
import User from '../models/User.js';
import { calculateProfileCompletion } from '../utils/profileCompletion.js';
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
    superLikesRemaining: plan === 'premium' ? 10 : plan === 'gold' ? 5 : 1,
    boostsRemaining: plan === 'premium' ? 2 : plan === 'gold' ? 1 : 0,
    lastAllowanceAt: new Date(),
    lastBoostAt: new Date(),
  };
}

async function createAccount({ person, phone, role = 'user', createdAt, lastActiveAt }) {
  const user = await User.create({
    phone,
    role,
    status: 'active',
    phoneVerifiedAt: atDaysAgo(60),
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
    relationshipIntent: person.relationshipIntent,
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
  const existing = await Like.findOne({ from: fromId, to: toId });
  // Never let a seeded match downgrade an intentional Super Like to a regular
  // like when it backfills the reciprocal likes for a conversation.
  const resolvedType = existing?.type === 'superlike' && type === 'like' ? 'superlike' : type;
  return Like.findOneAndUpdate(
    { from: fromId, to: toId },
    { $set: { type: resolvedType, viewedByRecipient: false, createdAt } },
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
      Conversation.deleteMany({}),
      Like.deleteMany({}),
      Match.deleteMany({}),
      Message.deleteMany({}),
      Notification.deleteMany({}),
      OtpVerification.deleteMany({}),
      Profile.deleteMany({}),
      Report.deleteMany({}),
      Subscription.deleteMany({}),
      User.deleteMany({}),
    ]);
    if (!silent) console.log('[seed] Cleared existing data.');
  }

  const admin = await User.create({
    phone: config.adminPhones[0],
    role: 'admin',
    status: 'active',
    phoneVerifiedAt: atDaysAgo(90),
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
    phone: config.demoPhone,
    createdAt: atDaysAgo(5),
    lastActiveAt: new Date(),
  });
  accounts.kemi = demoAccount;

  for (const [index, person] of SEED_PROFILES.filter((item) => item.key !== 'kemi').entries()) {
    const phone = `+234802000${String(10 + index).padStart(4, '0')}`;
    const account = await createAccount({
      person,
      phone,
      createdAt: atDaysAgo(person.joinedDaysAgo || (index % 25) + 2),
      lastActiveAt: atDaysAgo(0, (index % 12) * 2),
    });
    accounts[person.key] = account;
  }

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
      features: plan === 'premium' ? ['Priority visibility', '10 Super Likes daily'] : ['Advanced filters', '5 Super Likes daily'],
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
  };

  if (!silent) {
    console.log('\n[seed] MMK Matchmaking demo data ready.');
    console.log(`[seed] Admin: ${config.adminPhones[0]}`);
    console.log(`[seed] Demo member: ${config.demoPhone} (Kemi, Gold member)`);
    console.log('[seed] Use the in-app development OTP when signing in.\n');
    console.table(counts);
  }

  return { skipped: false, adminPhone: config.adminPhones[0], demoPhone: config.demoPhone, ...counts };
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
