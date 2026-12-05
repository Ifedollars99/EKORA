import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { socketBaseUrl } from '../api/client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState(() => new Set());
  const socketRef = useRef(null);

  useEffect(() => {
    if (!token || !user || user.role === 'admin') {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
        setConnected(false);
      }
      return undefined;
    }

    const nextSocket = io(socketBaseUrl, {
      auth: { token },
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1000,
      timeout: 15000,
    });

    socketRef.current = nextSocket;
    setSocket(nextSocket);

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onPresence = (payload) => {
      if (!payload?.userId) return;
      setOnlineUsers((current) => {
        const next = new Set(current);
        if (payload.online) next.add(String(payload.userId));
        else next.delete(String(payload.userId));
        return next;
      });
    };

    nextSocket.on('connect', onConnect);
    nextSocket.on('disconnect', onDisconnect);
    nextSocket.on('presence:update', onPresence);

    return () => {
      nextSocket.off('connect', onConnect);
      nextSocket.off('disconnect', onDisconnect);
      nextSocket.off('presence:update', onPresence);
      nextSocket.disconnect();
      socketRef.current = null;
      setSocket(null);
      setConnected(false);
    };
  }, [token, user?.id, user?.role]);

  useEffect(() => {
    if (user?.profile?.isOnline) {
      setOnlineUsers((current) => new Set(current).add(String(user.id)));
    }
  }, [user?.profile?.isOnline, user?.id]);

  const isOnline = (userId) => {
    if (!userId) return false;
    return onlineUsers.has(String(userId));
  };

  const value = useMemo(
    () => ({ socket, connected, onlineUsers, isOnline }),
    [socket, connected, onlineUsers]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used inside SocketProvider');
  return context;
}
