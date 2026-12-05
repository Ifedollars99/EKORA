const activeSockets = new Map();

export function addPresence(userId) {
  const key = String(userId);
  activeSockets.set(key, (activeSockets.get(key) || 0) + 1);
}

export function removePresence(userId) {
  const key = String(userId);
  const count = activeSockets.get(key) || 0;
  if (count <= 1) activeSockets.delete(key);
  else activeSockets.set(key, count - 1);
}

export function isUserOnline(userId) {
  return activeSockets.has(String(userId));
}

export function getOnlineCount() {
  return activeSockets.size;
}
