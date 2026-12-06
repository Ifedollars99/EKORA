let ioInstance = null;

export function setSocketIO(io) {
  ioInstance = io;
}

export function getSocketIO() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitToConversation(conversationId, event, payload) {
  if (!ioInstance || !conversationId) return;
  ioInstance.to(`conversation:${String(conversationId)}`).emit(event, payload);
}

export function emitToCommunity(communityId, event, payload) {
  if (!ioInstance || !communityId) return;
  ioInstance.to(`community:${String(communityId)}`).emit(event, payload);
}
