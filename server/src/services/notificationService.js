import Notification from '../models/Notification.js';
import { emitToUser } from '../sockets/emitter.js';
import { serializeNotification } from '../utils/serializers.js';

export async function createNotification({ recipient, actor = null, type, title, body = '', link = '/' }) {
  if (!recipient) return null;
  if (actor && String(actor) === String(recipient)) return null;
  try {
    const notification = await Notification.create({
      recipient,
      actor,
      type,
      title,
      body,
      link,
    });
    const populated = await notification.populate({
      path: 'actor',
      select: 'profile',
      populate: { path: 'profile', select: 'firstName' },
    });
    emitToUser(recipient, 'notification:new', serializeNotification(populated));
    return notification;
  } catch (error) {
    console.error('[notification] failed to create notification', error.message);
    return null;
  }
}

export async function notifyMatchUsers(firstUser, secondUser, firstProfile, secondProfile, conversationId) {
  await Promise.all([
    createNotification({
      recipient: firstUser,
      actor: secondUser,
      type: 'match',
      title: `You matched with ${secondProfile.firstName}`,
      body: 'You both liked each other. Start a conversation when you are ready.',
      link: conversationId ? `/messages/${conversationId}` : '/matches',
    }),
    createNotification({
      recipient: secondUser,
      actor: firstUser,
      type: 'match',
      title: `You matched with ${firstProfile.firstName}`,
      body: 'You both liked each other. Start a conversation when you are ready.',
      link: conversationId ? `/messages/${conversationId}` : '/matches',
    }),
  ]);
}
