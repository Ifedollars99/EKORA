import { Server } from 'socket.io';
import config from '../config/env.js';
import Conversation from '../models/Conversation.js';
import Match from '../models/Match.js';
import User from '../models/User.js';
import { verifyToken } from '../utils/tokens.js';
import { setSocketIO, emitToUser } from './emitter.js';
import { addPresence, isUserOnline, removePresence } from './presence.js';

export function createSocketServer(httpServer) {
  const io = new Server(httpServer, {
    path: config.socketPath,
    cors: {
      origin: config.clientOrigins,
      methods: ['GET', 'POST'],
    },
    pingTimeout: 25000,
    pingInterval: 20000,
    maxHttpBufferSize: 1e6,
  });

  setSocketIO(io);

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required.'));
      const payload = verifyToken(token, 'access');
      const user = await User.findById(payload.sub).select('_id role status onboardingComplete +tokenVersion');
      if (!user || user.status !== 'active') return next(new Error('This account is not available.'));
      if ((payload.ver || 0) !== (user.tokenVersion || 0)) {
        return next(new Error('Your session is no longer valid.'));
      }
      socket.user = { id: String(user._id), role: user.role };
      next();
    } catch {
      next(new Error('Authentication failed.'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user.id;
    addPresence(userId);
    socket.join(`user:${userId}`);

    const allowedConversations = new Set();
    try {
      const [conversations, matches] = await Promise.all([
        Conversation.find({ participants: userId, active: true }).select('_id').lean(),
        Match.find({ users: userId, status: 'active' }).select('users').lean(),
      ]);
      conversations.forEach((conversation) => {
        allowedConversations.add(String(conversation._id));
        socket.join(`conversation:${conversation._id}`);
      });

      const otherIds = [
        ...new Set(
          matches
            .flatMap((match) => match.users)
            .filter((id) => String(id) !== userId)
            .map(String)
        ),
      ];
      otherIds.forEach((otherId) => {
        emitToUser(otherId, 'presence:update', {
          userId,
          online: true,
          lastActiveAt: new Date(),
        });
      });

      await User.updateOne({ _id: userId }, { $set: { lastActiveAt: new Date() } });
    } catch (error) {
      console.error('[socket] setup error', error.message);
    }

    socket.on('conversation:join', async ({ conversationId } = {}) => {
      if (!conversationId) return;
      const conversation = await Conversation.findOne({
        _id: conversationId,
        participants: userId,
        active: true,
      }).select('_id');
      if (conversation) {
        allowedConversations.add(String(conversation._id));
        socket.join(`conversation:${conversation._id}`);
      }
    });

    socket.on('typing:start', ({ conversationId } = {}) => {
      if (!conversationId || !allowedConversations.has(String(conversationId))) return;
      socket.to(`conversation:${conversationId}`).emit('typing:start', {
        conversationId: String(conversationId),
        userId,
      });
    });

    socket.on('typing:stop', ({ conversationId } = {}) => {
      if (!conversationId || !allowedConversations.has(String(conversationId))) return;
      socket.to(`conversation:${conversationId}`).emit('typing:stop', {
        conversationId: String(conversationId),
        userId,
      });
    });

    socket.on('disconnect', async () => {
      removePresence(userId);
      if (!isUserOnline(userId)) {
        try {
          await User.updateOne({ _id: userId }, { $set: { lastActiveAt: new Date() } });
          const matches = await Match.find({ users: userId, status: 'active' }).select('users').lean();
          const otherIds = [
            ...new Set(
              matches
                .flatMap((match) => match.users)
                .filter((id) => String(id) !== userId)
                .map(String)
            ),
          ];
          otherIds.forEach((otherId) => {
            emitToUser(otherId, 'presence:update', {
              userId,
              online: false,
              lastActiveAt: new Date(),
            });
          });
        } catch (error) {
          console.error('[socket] disconnect error', error.message);
        }
      }
    });
  });

  console.log('[socket] Real-time messaging gateway ready.');
  return io;
}
