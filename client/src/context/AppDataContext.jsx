import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Bell, Camera, Flame, Gift, Heart, MessageCircle, ShieldAlert, Sparkles, BadgeCheck, UsersRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { communitiesApi, conversationsApi, likesApi, matchesApi, notificationsApi, walletApi } from '../api';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';

const AppDataContext = createContext(null);

const notificationIcon = (type) => {
  if (type === 'like') return Heart;
  if (type === 'match') return Sparkles;
  if (type === 'message') return MessageCircle;
  if (type === 'verification') return BadgeCheck;
  if (type === 'moderation') return ShieldAlert;
  if (type === 'community') return UsersRound;
  if (type === 'story') return Camera;
  if (type === 'streak') return Flame;
  if (type === 'gift') return Gift;
  return Bell;
};

function showNotificationToast(notification, navigate) {
  const Icon = notificationIcon(notification.type);
  toast.custom(
    (t) => (
      <button
        type="button"
        onClick={() => {
          toast.dismiss(t.id);
          navigate(notification.link || '/notifications');
        }}
        className={`pointer-events-auto flex w-[min(92vw,380px)] items-start gap-3 rounded-2xl border border-ink/10 bg-white p-4 text-left shadow-soft transition ${
          t.visible ? 'animate-fade-up' : 'opacity-0'
        }`}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold-50 text-gold-600">
          <Icon size={18} />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-bold text-ink">{notification.title}</span>
          {notification.body ? (
            <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-ink/55">{notification.body}</span>
          ) : null}
          <span className="mt-1 block text-[10px] font-bold uppercase tracking-wider text-royal-600">Open</span>
        </span>
      </button>
    ),
    { duration: 5200, position: 'top-center' }
  );
}

export function AppDataProvider({ children }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [counts, setCounts] = useState({
    likesReceived: 0,
    matches: 0,
    messages: 0,
    notifications: 0,
    boostsRemaining: 0,
    communityUnread: 0,
    communityInvitations: 0,
    communityRequests: 0,
  });
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [walletData, setWalletData] = useState(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [activeCommunityId, setActiveCommunityId] = useState(null);
  const activeConversationRef = useRef(null);
  const activeCommunityRef = useRef(null);

  useEffect(() => {
    activeConversationRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    activeCommunityRef.current = activeCommunityId;
  }, [activeCommunityId]);

  const refreshCounts = useCallback(async () => {
    if (!user || user.role === 'admin' || !user.onboardingComplete) return;
    const results = await Promise.allSettled([
      likesApi.counts(),
      matchesApi.count(),
      conversationsApi.unreadCount(),
      notificationsApi.unreadCount(),
      communitiesApi.unread(),
    ]);
    setCounts((current) => {
      const next = { ...current };
      if (results[0].status === 'fulfilled') {
        next.likesReceived = results[0].value.received || 0;
      }
      if (results[1].status === 'fulfilled') next.matches = results[1].value.matches || 0;
      if (results[2].status === 'fulfilled') next.messages = results[2].value.unread || 0;
      if (results[3].status === 'fulfilled') next.notifications = results[3].value.unread || 0;
      if (results[4].status === 'fulfilled') {
        next.communityUnread = results[4].value.unread || 0;
        next.communityInvitations = results[4].value.invitations || 0;
        next.communityRequests = results[4].value.pendingRequests || 0;
      }
      return next;
    });
  }, [user]);

  const loadNotifications = useCallback(async () => {
    if (!user || user.role === 'admin') return;
    setNotificationsLoading(true);
    try {
      const data = await notificationsApi.list({ limit: 50 });
      setNotifications(data.notifications || []);
      setCounts((current) => ({ ...current, notifications: data.meta?.unread || 0 }));
    } catch {
      // The drawer can show an empty state; polling will retry.
    } finally {
      setNotificationsLoading(false);
    }
  }, [user]);

  const markNotificationRead = useCallback(async (id) => {
    setNotifications((current) =>
      current.map((item) => (item.id === id ? { ...item, read: true, readAt: new Date().toISOString() } : item))
    );
    setCounts((current) => ({ ...current, notifications: Math.max(0, current.notifications - 1) }));
    try {
      await notificationsApi.markRead(id);
    } catch {
      // Keep the optimistic state; the next refresh corrects it.
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((current) => current.map((item) => ({ ...item, read: true })));
    setCounts((current) => ({ ...current, notifications: 0 }));
    try {
      await notificationsApi.markAllRead();
    } catch {
      // The next refresh corrects the state.
    }
  }, []);

  const refreshWallet = useCallback(async () => {
    if (!user || user.role === 'admin' || !user.onboardingComplete) {
      setWalletData(null);
      return null;
    }
    setWalletLoading(true);
    try {
      const data = await walletApi.overview();
      setWalletData(data);
      return data;
    } catch {
      return null;
    } finally {
      setWalletLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user || user.role === 'admin' || !user.onboardingComplete) {
      setWalletData(null);
      return;
    }
    refreshWallet();
  }, [user?.id, user?.role, user?.onboardingComplete, refreshWallet]);

  useEffect(() => {
    if (!user || user.role === 'admin' || !user.onboardingComplete) {
      setNotifications([]);
      setCounts((current) => ({
        ...current,
        likesReceived: 0,
        matches: 0,
        messages: 0,
        notifications: 0,
        communityUnread: 0,
        communityInvitations: 0,
        communityRequests: 0,
      }));
      return undefined;
    }
    refreshCounts();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshCounts();
    }, 60000);
    return () => window.clearInterval(interval);
  }, [user?.id, user?.role, user?.onboardingComplete, refreshCounts]);

  useEffect(() => {
    if (!socket || !user) return undefined;

    const onNotification = (notification) => {
      if (!notification?.id) return;
      setNotifications((current) => {
        if (current.some((item) => item.id === notification.id)) return current;
        return [notification, ...current].slice(0, 50);
      });
      setCounts((current) => {
        const next = { ...current, notifications: current.notifications + 1 };
        if (notification.type === 'like') next.likesReceived += 1;
        return next;
      });
      // Gift notifications also arrive as a dedicated, animated socket event.
      // The celebration is the presentation; a second toast would be noise.
      if (notification.type !== 'gift') showNotificationToast(notification, navigate);
    };

    const onMessage = (message) => {
      if (!message?.id || String(message.sender) === String(user.id)) return;
      window.dispatchEvent(new CustomEvent('ekora:conversation-activity', { detail: message }));
      if (String(message.conversationId) !== String(activeConversationRef.current)) {
        setCounts((current) => ({ ...current, messages: current.messages + 1 }));
      }
    };

    const onMatch = (payload) => {
      setCounts((current) => ({ ...current, matches: current.matches + 1 }));
      window.dispatchEvent(new CustomEvent('ekora:match-created', { detail: payload }));
      const name = payload?.profile?.firstName || 'someone';
      toast.success(`It’s a match with ${name}. Start the conversation when you’re ready.`, {
        duration: 5000,
        icon: '✨',
      });
    };

    const onRelationshipRemoved = () => {
      refreshCounts();
      window.dispatchEvent(new CustomEvent('ekora:relationship-removed'));
    };

    const onRead = () => {
      refreshCounts();
    };

    const onCommunityMessage = (message) => {
      if (!message?.id || String(message.sender) === String(user.id)) return;
      window.dispatchEvent(new CustomEvent('ekora:community-activity', { detail: message }));
      if (String(message.communityId) !== String(activeCommunityRef.current)) {
        setCounts((current) => ({ ...current, communityUnread: current.communityUnread + 1 }));
      }
    };

    const onCommunityInvitation = () => {
      refreshCounts();
      window.dispatchEvent(new CustomEvent('ekora:community-invitation'));
    };

    const onCommunityMembership = (payload) => {
      refreshCounts();
      window.dispatchEvent(new CustomEvent('ekora:community-membership', { detail: payload }));
    };

    const onCommunityRead = (payload) => {
      refreshCounts();
      window.dispatchEvent(new CustomEvent('ekora:community-read', { detail: payload }));
    };

    const onStoryActivity = (payload) => {
      window.dispatchEvent(new CustomEvent('ekora:story-activity', { detail: payload }));
    };

    const onGiftReceived = (payload) => {
      if (!payload?.gift) return;
      refreshWallet();
      if (payload.gift.community?.id) refreshCounts();
      window.dispatchEvent(
        new CustomEvent('ekora:gift-celebration', {
          detail: { gift: payload.gift, direction: 'received' },
        })
      );
    };

    const onCommunityGift = (payload) => {
      window.dispatchEvent(new CustomEvent('ekora:community-gift', { detail: payload }));
    };

    socket.on('notification:new', onNotification);
    socket.on('message:new', onMessage);
    socket.on('match:new', onMatch);
    socket.on('relationship:removed', onRelationshipRemoved);
    socket.on('messages:read', onRead);
    socket.on('community:message:new', onCommunityMessage);
    socket.on('community:invitation', onCommunityInvitation);
    socket.on('community:membership', onCommunityMembership);
    socket.on('community:read', onCommunityRead);
    socket.on('story:new', onStoryActivity);
    socket.on('story:removed', onStoryActivity);
    socket.on('story:view', onStoryActivity);
    socket.on('story:reaction', onStoryActivity);
    socket.on('story:reply', onStoryActivity);
    socket.on('gift:received', onGiftReceived);
    socket.on('community:gift', onCommunityGift);

    return () => {
      socket.off('notification:new', onNotification);
      socket.off('message:new', onMessage);
      socket.off('match:new', onMatch);
      socket.off('relationship:removed', onRelationshipRemoved);
      socket.off('messages:read', onRead);
      socket.off('community:message:new', onCommunityMessage);
      socket.off('community:invitation', onCommunityInvitation);
      socket.off('community:membership', onCommunityMembership);
      socket.off('community:read', onCommunityRead);
      socket.off('story:new', onStoryActivity);
      socket.off('story:removed', onStoryActivity);
      socket.off('story:view', onStoryActivity);
      socket.off('story:reaction', onStoryActivity);
      socket.off('story:reply', onStoryActivity);
      socket.off('gift:received', onGiftReceived);
      socket.off('community:gift', onCommunityGift);
    };
  }, [socket, user?.id, navigate, refreshCounts, refreshWallet]);

  const value = useMemo(
    () => ({
      counts,
      setCounts,
      refreshCounts,
      notifications,
      notificationsLoading,
      notificationsOpen,
      setNotificationsOpen,
      loadNotifications,
      markNotificationRead,
      markAllNotificationsRead,
      wallet: walletData?.wallet || null,
      coinMeta: walletData?.coins || null,
      walletData,
      walletLoading,
      refreshWallet,
      activeConversationId,
      setActiveConversationId,
      activeCommunityId,
      setActiveCommunityId,
    }),
    [
      counts,
      refreshCounts,
      notifications,
      notificationsLoading,
      notificationsOpen,
      loadNotifications,
      markNotificationRead,
      markAllNotificationsRead,
      walletData,
      walletLoading,
      refreshWallet,
      activeConversationId,
      activeCommunityId,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const context = useContext(AppDataContext);
  if (!context) throw new Error('useAppData must be used inside AppDataProvider');
  return context;
}
