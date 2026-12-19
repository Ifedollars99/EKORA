import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronRight,
  ChevronUp,
  Crown,
  Flag,
  Flame,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  RefreshCw,
  Search,
  Send,
  ShieldOff,
  Sparkles,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { isToday, isYesterday } from 'date-fns';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Dropdown, { DropdownItem } from '../../components/ui/Dropdown';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { ListSkeleton } from '../../components/ui/Skeleton';
import ProfileDetailsModal from '../../components/profile/ProfileDetailsModal';
import ReportModal from '../../components/profile/ReportModal';
import SectionNav from '../../components/layout/SectionNav';
import { matchSections } from '../../components/layout/navigation';
import AiAvatar from '../../components/ai/AiAvatar';
import AiChat from '../../components/ai/AiChat';
import CommunityChat from '../../components/communities/CommunityChat';
import StreakPanel from '../../components/streak/StreakPanel';
import StreakCelebration from '../../components/streak/StreakCelebration';
import { blocksApi, communitiesApi, conversationsApi, matchesApi } from '../../api';
import { assetUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useSocket } from '../../context/SocketContext';
import { apiErrorCode, apiErrorMessage } from '../../utils/errors';
import { formatDate, formatRelative, formatTime, pluralize } from '../../utils/format';
import { cn } from '../../utils/cn';

const starters = [
  'What’s a small thing that made you smile today?',
  'I’d love to hear more about what you’re building.',
  'What does a perfect quiet weekend look like for you?',
];

function mergeMessages(current, incoming) {
  const map = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => {
    if (message?.id) map.set(message.id, { ...(map.get(message.id) || {}), ...message });
  });
  return [...map.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

function dayKey(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toDateString();
}

function dayLabel(value) {
  const date = new Date(value);
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return formatDate(date, 'EEEE, d MMMM');
}

function isImageType(type) {
  return type === 'image';
}

function streakBannerCopy(streak, name) {
  if (!streak) return '';
  if (streak.status === 'active') return 'You both checked in today. The flame stays lit.';
  if (streak.today?.you?.qualified && !streak.today?.partner?.qualified) {
    return `${name} still needs to check in today.`;
  }
  if (streak.today?.partner?.qualified && !streak.today?.you?.qualified) {
    return `${name} is waiting on your check-in today.`;
  }
  if (streak.atRisk) return 'A message or photo from each of you keeps it alive.';
  if (streak.today?.any) return 'Today has started. Both of you need to show up.';
  return 'Send a message or photo to begin a new streak.';
}

export default function MessagesPage() {
  const { conversationId, communityId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, isOnline: isUserOnline } = useSocket();
  const { setActiveConversationId, refreshCounts } = useAppData();

  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [communities, setCommunities] = useState([]);
  const [communitiesLoading, setCommunitiesLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeProfile, setActiveProfile] = useState(null);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [typingUserId, setTypingUserId] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blocking, setBlocking] = useState(false);
  const [unmatchTarget, setUnmatchTarget] = useState(null);
  const [unmatching, setUnmatching] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [activeStreak, setActiveStreak] = useState(null);
  const [streakPanelOpen, setStreakPanelOpen] = useState(false);
  const [streakLoading, setStreakLoading] = useState(false);
  const [celebration, setCelebration] = useState(null);
  const [messaging, setMessaging] = useState(null);

  const listRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const activeIdRef = useRef(null);
  const typingStopTimer = useRef(null);
  const typingClearTimer = useRef(null);
  const typingActiveRef = useRef(false);
  const lastMessageIdRef = useRef(null);
  const challengeModeRef = useRef(false);
  const celebratedRef = useRef(new Set());

  const activeCommunityChatId = communityId || null;
  const isAiChat = conversationId === 'ai';
  const activeId = isAiChat ? null : conversationId || null;
  const hasActiveChat = Boolean(activeId || isAiChat || activeCommunityChatId);
  const activeCommunity = useMemo(
    () => communities.find((item) => item.id === activeCommunityChatId) || null,
    [communities, activeCommunityChatId]
  );
  const messageLimitReached = Boolean(messaging && !messaging.unlimited && messaging.remaining <= 0);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    setActiveConversationId(activeId);
    return () => setActiveConversationId(null);
  }, [activeId, setActiveConversationId]);

  const applyStreakUpdate = useCallback((conversationId, streak, milestone = null) => {
    if (!conversationId || !streak) return;
    setConversations((current) =>
      current.map((item) => (item.id === conversationId ? { ...item, streak } : item))
    );
    if (String(conversationId) !== String(activeIdRef.current)) return;
    setActiveStreak(streak);
    if (milestone) {
      const key = `${conversationId}:${milestone}`;
      if (celebratedRef.current.has(key)) return;
      celebratedRef.current.add(key);
      setCelebration({ milestone, streak });
    }
  }, []);

  const loadConversations = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setConversationsLoading(true);
    try {
      const data = await conversationsApi.list();
      setConversations(data.conversations || []);
      if (data.messaging) setMessaging(data.messaging);
      return data.conversations || [];
    } catch (error) {
      if (!silent) toast.error(apiErrorMessage(error));
      return [];
    } finally {
      if (!silent) setConversationsLoading(false);
    }
  }, []);

  const loadCommunities = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setCommunitiesLoading(true);
    try {
      const data = await communitiesApi.mine({ limit: 50 });
      setCommunities(data.communities || []);
      return data.communities || [];
    } catch (error) {
      if (!silent) toast.error(apiErrorMessage(error));
      return [];
    } finally {
      if (!silent) setCommunitiesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
    loadCommunities();
  }, [loadConversations, loadCommunities]);

  // Keep the community entries in the chat list live. CommunityChat handles the
  // open room itself; this listener updates previews for every other room.
  useEffect(() => {
    const patchCommunity = (id, patch) => {
      setCommunities((current) => {
        const index = current.findIndex((item) => item.id === String(id));
        if (index === -1) {
          loadCommunities({ silent: true });
          return current;
        }
        const updated = { ...current[index], ...patch(current[index]) };
        return [updated, ...current.filter((item) => item.id !== String(id))];
      });
    };

    const handleActivity = (event) => {
      const message = event.detail;
      if (!message?.communityId || !message?.id) return;
      const isMine = String(message.sender) === String(user?.id);
      const isActive = String(message.communityId) === String(activeCommunityChatId);
      patchCommunity(message.communityId, (previous) => ({
        lastMessage: {
          text: message.text || (message.type === 'image' ? 'Photo' : ''),
          type: message.type,
          senderId: message.sender,
          at: message.createdAt,
        },
        lastActivityAt: message.createdAt,
        unreadCount: isMine || isActive ? 0 : (previous.unreadCount || 0) + 1,
      }));
    };

    const handleRead = (event) => {
      const payload = event.detail;
      if (!payload?.communityId) return;
      patchCommunity(payload.communityId, () => ({ unreadCount: 0 }));
    };

    const handleMembership = () => loadCommunities({ silent: true });

    window.addEventListener('ekora:community-activity', handleActivity);
    window.addEventListener('ekora:community-read', handleRead);
    window.addEventListener('ekora:community-membership', handleMembership);
    return () => {
      window.removeEventListener('ekora:community-activity', handleActivity);
      window.removeEventListener('ekora:community-read', handleRead);
      window.removeEventListener('ekora:community-membership', handleMembership);
    };
  }, [activeCommunityChatId, user?.id, loadCommunities]);

  useEffect(() => {
    if (!activeId) {
      setActiveConversation(null);
      setActiveProfile(null);
      setActiveStreak(null);
      setStreakPanelOpen(false);
      setCelebration(null);
      setMessages([]);
      setHasMore(false);
      setNextCursor(null);
      setTypingUserId(null);
      return undefined;
    }

    let alive = true;
    setActiveStreak(null);
    setStreakPanelOpen(false);
    setCelebration(null);
    setMessagesLoading(true);
    setTypingUserId(null);
    setText('');

    Promise.all([
      conversationsApi.get(activeId),
      conversationsApi.messages(activeId, { limit: 35 }),
    ])
      .then(([detail, messageData]) => {
        if (!alive) return;
        setActiveConversation(detail?.conversation || null);
        setActiveProfile(detail?.profile || detail?.conversation?.profile || null);
        setActiveStreak(detail?.streak || detail?.conversation?.streak || null);
        if (detail?.messaging) setMessaging(detail.messaging);
        setMessages(messageData?.messages || []);
        setHasMore(Boolean(messageData?.meta?.hasMore));
        setNextCursor(messageData?.meta?.nextCursor || null);
        setConversations((current) =>
          current.map((item) => (item.id === activeId ? { ...item, unreadCount: 0 } : item))
        );
        refreshCounts();
      })
      .catch((error) => {
        if (!alive) return;
        const status = error?.response?.status;
        if (status === 403 || status === 404) {
          toast.error(apiErrorMessage(error));
          navigate('/messages', { replace: true });
          loadConversations({ silent: true });
        } else {
          toast.error(apiErrorMessage(error));
        }
      })
      .finally(() => {
        if (alive) setMessagesLoading(false);
      });

    if (socket) socket.emit('conversation:join', { conversationId: activeId });

    return () => {
      alive = false;
    };
  }, [activeId, navigate, refreshCounts, loadConversations, socket]);

  const scrollToBottom = useCallback((behavior = 'auto') => {
    window.requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior, block: 'end' });
    });
  }, []);

  const lastMessageId = messages[messages.length - 1]?.id || null;

  useEffect(() => {
    if (lastMessageId && lastMessageId !== lastMessageIdRef.current) {
      lastMessageIdRef.current = lastMessageId;
      scrollToBottom(messages.length <= 1 ? 'auto' : 'smooth');
    }
  }, [lastMessageId, messages.length, scrollToBottom]);

  useEffect(() => {
    if (activeId) {
      lastMessageIdRef.current = null;
      setMessages([]);
      setMessagesLoading(true);
      window.setTimeout(() => scrollToBottom('auto'), 80);
    }
  }, [activeId, scrollToBottom]);

  const stopTyping = useCallback(() => {
    if (typingStopTimer.current) window.clearTimeout(typingStopTimer.current);
    if (typingActiveRef.current && socket && activeIdRef.current) {
      socket.emit('typing:stop', { conversationId: activeIdRef.current });
      typingActiveRef.current = false;
    }
  }, [socket]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewMessage = (message) => {
      if (!message?.id) return;
      const isMine = String(message.sender) === String(user?.id);
      const isActive = String(message.conversationId) === String(activeIdRef.current);

      setConversations((current) => {
        const index = current.findIndex((item) => item.id === message.conversationId);
        if (index === -1) {
          loadConversations({ silent: true });
          return current;
        }
        const previous = current[index];
        const updated = {
          ...previous,
          lastMessage: {
            text: message.text || '',
            type: message.type,
            senderId: message.sender,
            at: message.createdAt,
            isMine,
          },
          updatedAt: message.createdAt,
          unreadCount: isActive || isMine ? 0 : (previous.unreadCount || 0) + 1,
        };
        return [updated, ...current.filter((item) => item.id !== message.conversationId)];
      });

      if (isActive) {
        setMessages((current) => mergeMessages(current, [message]));
        if (!isMine) {
          conversationsApi.markRead(message.conversationId).catch(() => {});
          setMessages((current) =>
            current.map((item) =>
              item.id === message.id && !item.readBy?.includes(user?.id)
                ? { ...item, readBy: [...(item.readBy || []), String(user?.id)] }
                : item
            )
          );
          refreshCounts();
        }
      }
    };

    const handleRead = (payload) => {
      if (!payload?.conversationId) return;
      if (String(payload.conversationId) !== String(activeIdRef.current)) return;
      const readerId = String(payload.readerId);
      const ids = new Set((payload.messageIds || []).map(String));
      setMessages((current) =>
        current.map((message) =>
          ids.has(message.id) && !message.readBy?.map(String).includes(readerId)
            ? { ...message, readBy: [...(message.readBy || []), readerId] }
            : message
        )
      );
    };

    const handleTypingStart = (payload) => {
      if (!payload?.conversationId || String(payload.conversationId) !== String(activeIdRef.current)) return;
      if (String(payload.userId) === String(user?.id)) return;
      setTypingUserId(String(payload.userId));
      if (typingClearTimer.current) window.clearTimeout(typingClearTimer.current);
      typingClearTimer.current = window.setTimeout(() => setTypingUserId(null), 4200);
    };

    const handleTypingStop = (payload) => {
      if (!payload?.conversationId || String(payload.conversationId) !== String(activeIdRef.current)) return;
      if (String(payload.userId) === String(user?.id)) return;
      setTypingUserId(null);
    };

    const handleRelationshipRemoved = () => {
      loadConversations({ silent: true });
      if (activeIdRef.current) {
        navigate('/messages', { replace: true });
        toast('That conversation is no longer available.', { icon: '🔒' });
      }
    };

    const handleStreakUpdated = (payload) => {
      if (!payload?.conversationId || !payload.streak) return;
      applyStreakUpdate(payload.conversationId, payload.streak, payload.milestone);
    };

    socket.on('message:new', handleNewMessage);
    socket.on('messages:read', handleRead);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);
    socket.on('relationship:removed', handleRelationshipRemoved);
    socket.on('streak:updated', handleStreakUpdated);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('messages:read', handleRead);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      socket.off('relationship:removed', handleRelationshipRemoved);
      socket.off('streak:updated', handleStreakUpdated);
    };
  }, [socket, user?.id, loadConversations, navigate, refreshCounts, applyStreakUpdate]);

  useEffect(
    () => () => {
      if (typingStopTimer.current) window.clearTimeout(typingStopTimer.current);
      if (typingClearTimer.current) window.clearTimeout(typingClearTimer.current);
      if (typingActiveRef.current && socket && activeIdRef.current) {
        socket.emit('typing:stop', { conversationId: activeIdRef.current });
      }
    },
    [socket]
  );

  const handleTextChange = (event) => {
    const value = event.target.value.slice(0, 2000);
    setText(value);
    if (!socket || !activeId) return;
    if (!value.trim()) {
      stopTyping();
      return;
    }
    if (!typingActiveRef.current) {
      socket.emit('typing:start', { conversationId: activeId });
      typingActiveRef.current = true;
    }
    if (typingStopTimer.current) window.clearTimeout(typingStopTimer.current);
    typingStopTimer.current = window.setTimeout(stopTyping, 1800);
  };

  const send = async () => {
    const body = text.trim();
    if (!body || !activeId || sending) return;
    if (messageLimitReached) {
      toast.error('You have reached your daily message limit. Upgrade for unlimited messaging.');
      return;
    }
    setSending(true);
    stopTyping();
    try {
      const data = await conversationsApi.send(activeId, body);
      const message = data.message;
      if (data.messaging) setMessaging(data.messaging);
      setMessages((current) => mergeMessages(current, [message]));
      if (data.streak) applyStreakUpdate(activeId, data.streak, data.milestone);
      setText('');
      setConversations((current) => {
        const previous = current.find((item) => item.id === activeId);
        if (!previous) return current;
        return [
          {
            ...previous,
            lastMessage: {
              text: body,
              type: 'text',
              senderId: user?.id,
              at: message.createdAt,
              isMine: true,
            },
            updatedAt: message.createdAt,
            unreadCount: 0,
          },
          ...current.filter((item) => item.id !== activeId),
        ];
      });
      inputRef.current?.focus();
    } catch (error) {
      if (apiErrorCode(error) === 'MESSAGE_LIMIT') {
        setMessaging((current) =>
          current ? { ...current, used: current.limit ?? current.used, remaining: 0 } : current
        );
      }
      toast.error(apiErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const sendImage = async (file, { challenge = false } = {}) => {
    if (!file || !activeId || uploading) return;
    if (messageLimitReached) {
      toast.error('You have reached your daily message limit. Upgrade for unlimited messaging.');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(file.type)) {
      toast.error('Choose a JPG, PNG, WebP or HEIC image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Images must be smaller than 8MB.');
      return;
    }
    const formData = new FormData();
    formData.append('image', file, file.name);
    if (challenge) formData.append('challenge', '1');
    setUploading(true);
    stopTyping();
    try {
      const data = await conversationsApi.sendImage(activeId, formData);
      const message = data.message;
      if (data.messaging) setMessaging(data.messaging);
      setMessages((current) => mergeMessages(current, [message]));
      if (data.streak) applyStreakUpdate(activeId, data.streak, data.milestone);
      setConversations((current) => {
        const previous = current.find((item) => item.id === activeId);
        if (!previous) return current;
        return [
          {
            ...previous,
            lastMessage: {
              text: message.text || 'Photo',
              type: 'image',
              senderId: user?.id,
              at: message.createdAt,
              isMine: true,
            },
            updatedAt: message.createdAt,
            unreadCount: 0,
          },
          ...current.filter((item) => item.id !== activeId),
        ];
      });
    } catch (error) {
      if (apiErrorCode(error) === 'MESSAGE_LIMIT') {
        setMessaging((current) =>
          current ? { ...current, used: current.limit ?? current.used, remaining: 0 } : current
        );
      }
      toast.error(apiErrorMessage(error));
    } finally {
      challengeModeRef.current = false;
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const loadOlder = async () => {
    if (!activeId || !hasMore || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const data = await conversationsApi.messages(activeId, { before: nextCursor, limit: 35 });
      setMessages((current) => mergeMessages(data.messages || [], current));
      setHasMore(Boolean(data.meta?.hasMore));
      setNextCursor(data.meta?.nextCursor || null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoadingOlder(false);
    }
  };

  const openConversation = (conversation) => {
    if (conversation.id === activeId) return;
    navigate(`/messages/${conversation.id}`);
  };

  const openCommunity = (community) => {
    if (community.id === activeCommunityChatId) return;
    navigate(`/messages/community/${community.id}`);
  };

  const openAi = () => {
    if (!isAiChat) navigate('/messages/ai');
  };

  const handleCommunityMembershipLost = useCallback(() => {
    toast('You no longer have access to that community chat.', { icon: '🔒' });
    loadCommunities({ silent: true });
    refreshCounts();
    navigate('/messages', { replace: true });
  }, [loadCommunities, navigate, refreshCounts]);

  const refreshInbox = () => {
    loadConversations();
    loadCommunities();
  };

  const openStreakPanel = async () => {
    if (!activeId) return;
    setStreakPanelOpen(true);
    setStreakLoading(true);
    try {
      const streak = await conversationsApi.streak(activeId);
      applyStreakUpdate(activeId, streak);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setStreakLoading(false);
    }
  };

  const openChallengePhoto = () => {
    challengeModeRef.current = true;
    fileRef.current?.click();
    setStreakPanelOpen(false);
  };

  const confirmBlock = async () => {
    if (!blockTarget) return;
    setBlocking(true);
    try {
      await blocksApi.block(blockTarget.userId, 'Blocked from messages');
      setConversations((current) =>
        current.filter((item) => item.profile?.userId !== blockTarget.userId)
      );
      toast.success(`${blockTarget.firstName} is blocked.`);
      setBlockTarget(null);
      setProfileOpen(false);
      refreshCounts();
      navigate('/messages', { replace: true });
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBlocking(false);
    }
  };

  const confirmUnmatch = async () => {
    if (!unmatchTarget) return;
    setUnmatching(true);
    try {
      await matchesApi.unmatch(unmatchTarget.matchId);
      setConversations((current) => current.filter((item) => item.id !== unmatchTarget.id));
      toast.success('Match removed. You will no longer see each other in discovery.');
      setUnmatchTarget(null);
      setProfileOpen(false);
      refreshCounts();
      navigate('/messages', { replace: true });
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setUnmatching(false);
    }
  };

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) => {
      const profile = conversation.profile;
      return [profile?.firstName, profile?.lastInitial, profile?.city, profile?.state]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [conversations, search]);

  const sortedCommunities = useMemo(
    () =>
      [...communities].sort((a, b) => {
        const aTime = new Date(a.lastMessage?.at || a.lastActivityAt || 0).getTime();
        const bTime = new Date(b.lastMessage?.at || b.lastActivityAt || 0).getTime();
        return bTime - aTime;
      }),
    [communities]
  );

  const filteredCommunities = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sortedCommunities;
    return sortedCommunities.filter((community) =>
      [community.name, community.description, community.category, community.city, community.state]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [sortedCommunities, search]);

  const directUnread = conversations.reduce((total, item) => total + (item.unreadCount || 0), 0);
  const communityUnread = communities.reduce((total, item) => total + (item.unreadCount || 0), 0);
  const unreadTotal = directUnread + communityUnread;
  const listLoading =
    (conversationsLoading || communitiesLoading) && !conversations.length && !communities.length;
  const otherUserId = activeProfile?.userId || activeConversation?.profile?.userId;
  const isOtherOnline = otherUserId ? isUserOnline(otherUserId) || Boolean(activeProfile?.isOnline) : false;
  const dateGroups = useMemo(() => {
    const groups = [];
    messages.forEach((message) => {
      const key = dayKey(message.createdAt);
      const last = groups[groups.length - 1];
      if (!last || last.key !== key) groups.push({ key, label: dayLabel(message.createdAt), messages: [message] });
      else last.messages.push(message);
    });
    return groups;
  }, [messages]);

  return (
    <div className="space-y-4">
      <div className={cn('space-y-4', hasActiveChat && 'hidden lg:block')}>
        <SectionNav items={matchSections} label="Matches sections" />
        <PageHeader
          eyebrow="Your inbox"
          title="Chats"
          description="Community rooms, your matches and Spark — all in one place. Only people you have matched with can DM you."
          actions={
            <Button
              variant="outline"
              icon={RefreshCw}
              onClick={refreshInbox}
              loading={conversationsLoading || communitiesLoading}
              className="hidden sm:inline-flex"
            >
              Refresh
            </Button>
          }
        />
      </div>

      <div className="overflow-hidden rounded-3xl border border-ink/[0.06] bg-white shadow-card">
        <div
          className={cn(
            'grid min-h-[520px] lg:h-[calc(100dvh-320px)] lg:min-h-0 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[350px_minmax(0,1fr)]',
            hasActiveChat && 'h-[calc(100dvh-165px)]'
          )}
        >
          <aside
            className={cn(
              'flex min-h-0 flex-col border-r border-ink/[0.06]',
              hasActiveChat ? 'hidden lg:flex' : 'flex'
            )}
          >
            <div className="border-b border-ink/[0.06] px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">
                    Chats
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink/45">
                    {unreadTotal ? `${pluralize(unreadTotal, 'unread message')}` : 'You are all caught up'}
                  </p>
                </div>
                {unreadTotal ? <Badge tone="royal" size="sm">{unreadTotal} new</Badge> : null}
              </div>
              <div className="relative mt-3">
                <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/30" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search chats and communities"
                  className="field py-2.5 pl-9 pr-9 text-xs"
                  aria-label="Search chats and communities"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-ink/35 hover:bg-ink/[0.05]"
                    aria-label="Clear search"
                  >
                    <X size={13} />
                  </button>
                ) : null}
              </div>
            </div>

            <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto">
              {listLoading ? (
                <div className="p-3">
                  <ListSkeleton rows={6} />
                </div>
              ) : (
                <div className="p-2">
                  <button
                    type="button"
                    onClick={openAi}
                    className={cn(
                      'group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border px-3 py-3 text-left transition',
                      isAiChat
                        ? 'border-royal-200 bg-royal-50'
                        : 'border-royal-100 bg-gradient-to-r from-royal-50/80 via-white to-gold-50/60 hover:border-royal-200'
                    )}
                  >
                    <AiAvatar size="lg" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-[13px] font-bold text-ink">Spark</span>
                          <span className="shrink-0 rounded-full bg-royal-600 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-white">
                            AI
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-white/80 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-royal-600">
                          Pinned
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-ink/45">
                        <Sparkles size={11} className="shrink-0 text-royal-500" />
                        <span className="truncate">Jokes, games, riddles and good company</span>
                      </span>
                    </span>
                  </button>

                  {filteredCommunities.length ? (
                    <div className="mt-3">
                      <p className="px-3 pb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-ink/30">
                        Community chats
                      </p>
                      {filteredCommunities.map((community) => {
                        const active = community.id === activeCommunityChatId;
                        const last = community.lastMessage;
                        const lastAt = last?.at || community.lastActivityAt;
                        return (
                          <button
                            key={community.id}
                            type="button"
                            onClick={() => openCommunity(community)}
                            className={cn(
                              'group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition',
                              active ? 'bg-royal-50' : 'hover:bg-mist'
                            )}
                          >
                            <Avatar
                              src={community.avatar?.url}
                              name={community.name}
                              size="md"
                              className="shrink-0"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2">
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate text-[13px] font-bold text-ink">{community.name}</span>
                                  <UsersRound size={10} className="shrink-0 text-ink/25" />
                                </span>
                                <span className="shrink-0 text-[9px] font-semibold text-ink/30">
                                  {lastAt ? formatRelative(lastAt) : formatRelative(community.createdAt)}
                                </span>
                              </span>
                              <span className="mt-0.5 flex items-center justify-between gap-2">
                                <span
                                  className={cn(
                                    'flex min-w-0 items-center gap-1 truncate text-[11px]',
                                    community.unreadCount ? 'font-semibold text-ink/65' : 'text-ink/40'
                                  )}
                                >
                                  {String(last?.senderId) === String(user?.id) ? (
                                    <span className="shrink-0 text-ink/30">You:</span>
                                  ) : null}
                                  {isImageType(last?.type) ? (
                                    <>
                                      <ImageIcon size={11} className="shrink-0" />
                                      <span className="truncate">Photo</span>
                                    </>
                                  ) : (
                                    <span className="truncate">{last?.text || 'Say hello in the room'}</span>
                                  )}
                                </span>
                                {community.unreadCount ? (
                                  <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-royal-600 px-1.5 text-[9px] font-bold text-white">
                                    {community.unreadCount > 9 ? '9+' : community.unreadCount}
                                  </span>
                                ) : null}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : !search ? (
                    <div className="mt-3 px-3">
                      <p className="pb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-ink/30">
                        Community chats
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate('/communities')}
                        className="flex w-full items-center gap-2 rounded-xl border border-dashed border-ink/15 px-3 py-2.5 text-left text-[11px] font-semibold text-ink/45 transition hover:border-royal-300 hover:text-royal-700"
                      >
                        <UsersRound size={13} /> Find a community room to join
                      </button>
                    </div>
                  ) : null}

                  <div className="mt-3">
                    <p className="px-3 pb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-ink/30">
                      Direct messages
                    </p>
                    {filteredConversations.length ? (
                      filteredConversations.map((conversation) => {
                        const profile = conversation.profile;
                        const active = conversation.id === activeId;
                        const last = conversation.lastMessage;
                        return (
                          <button
                            key={conversation.id}
                            type="button"
                            onClick={() => openConversation(conversation)}
                            className={cn(
                              'group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition',
                              active ? 'bg-royal-50' : 'hover:bg-mist'
                            )}
                          >
                            <Avatar
                              src={profile?.photo}
                              name={profile?.firstName}
                              size="lg"
                              online={profile?.isOnline}
                              className="shrink-0"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2">
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate text-[13px] font-bold text-ink">
                                    {profile?.firstName || 'EKORA member'}
                                    {profile?.age ? (
                                      <span className="font-medium text-ink/35">, {profile.age}</span>
                                    ) : null}
                                  </span>
                                  {conversation.streak?.active ? (
                                    <span
                                      className={cn(
                                        'inline-flex shrink-0 items-center gap-0.5 rounded-full bg-orange-50 px-1.5 py-0.5 text-[9px] font-bold text-orange-600',
                                        conversation.streak.atRisk && 'animate-pulse-soft'
                                      )}
                                      title={`${conversation.streak.current}-day streak. Longest: ${conversation.streak.longest} days.`}
                                    >
                                      <Flame size={10} />
                                      {conversation.streak.current}
                                    </span>
                                  ) : null}
                                </span>
                                <span className="shrink-0 text-[9px] font-semibold text-ink/30">
                                  {formatRelative(conversation.updatedAt)}
                                </span>
                              </span>
                              <span className="mt-0.5 flex items-center justify-between gap-2">
                                <span
                                  className={cn(
                                    'flex min-w-0 items-center gap-1 truncate text-[11px]',
                                    conversation.unreadCount ? 'font-semibold text-ink/65' : 'text-ink/40'
                                  )}
                                >
                                  {last?.isMine ? <span className="shrink-0 text-ink/30">You:</span> : null}
                                  {isImageType(last?.type) ? (
                                    <>
                                      <ImageIcon size={11} className="shrink-0" />
                                      <span className="truncate">Photo</span>
                                    </>
                                  ) : (
                                    <span className="truncate">
                                      {last?.text || 'Say hello — your match is waiting.'}
                                    </span>
                                  )}
                                </span>
                                {conversation.unreadCount ? (
                                  <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-royal-600 px-1.5 text-[9px] font-bold text-white">
                                    {conversation.unreadCount > 9 ? '9+' : conversation.unreadCount}
                                  </span>
                                ) : null}
                              </span>
                            </span>
                          </button>
                        );
                      })
                    ) : (
                      <p className="px-3 py-3 text-[11px] leading-relaxed text-ink/40">
                        {search
                          ? 'No direct messages match that search.'
                          : 'No conversations yet. Match with someone to start talking.'}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-ink/[0.06] bg-mist/60 px-4 py-2.5">
              <p className="flex items-center gap-1.5 text-[9px] leading-relaxed text-ink/35">
                <ShieldOff size={11} className="shrink-0 text-emerald-600" />
                Your email address is never shown. Report anything that feels wrong.
              </p>
            </div>
          </aside>

          <section className={cn('flex min-h-0 flex-col overflow-hidden', !hasActiveChat && 'hidden lg:flex')}>
            {isAiChat ? (
              <AiChat onBack={() => navigate('/messages')} />
            ) : activeCommunityChatId ? (
              activeCommunity ? (
                <CommunityChat
                  community={activeCommunity}
                  embedded
                  onBack={() => navigate('/messages')}
                  onCommunityRefresh={loadCommunities}
                  onMembershipLost={handleCommunityMembershipLost}
                />
              ) : communitiesLoading ? (
                <div className="flex flex-1 items-center justify-center bg-mist/30">
                  <Loader2 size={22} className="animate-spin text-royal-500" />
                </div>
              ) : (
                <div className="flex flex-1 items-center justify-center bg-mist/30 px-6">
                  <EmptyState
                    icon={UsersRound}
                    tone="gold"
                    title="This room is out of reach"
                    description="You may have left this community, or it is no longer available. Your other chats are still here."
                    action={
                      <Button variant="outline" onClick={() => navigate('/messages')}>
                        Back to chats
                      </Button>
                    }
                  />
                </div>
              )
            ) : !activeId ? (
              <div className="flex min-h-[540px] flex-1 items-center justify-center bg-mist/30 px-6">
                <EmptyState
                  icon={Sparkles}
                  tone="royal"
                  title="Pick a chat or say hi to Spark"
                  description="Community rooms and your matches live together here. Spark is pinned at the top whenever you want a little chaos."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button variant="primary" icon={Sparkles} onClick={openAi}>
                        Chat with Spark
                      </Button>
                      <Button variant="outline" icon={UserRound} onClick={() => navigate('/matches')}>
                        Your matches
                      </Button>
                    </div>
                  }
                />
              </div>
            ) : (
              <>
                <header className="flex items-center gap-3 border-b border-ink/[0.06] px-3 py-3 sm:px-4">
                  <button
                    type="button"
                    onClick={() => navigate('/messages')}
                    className="icon-btn h-9 w-9 shrink-0 lg:hidden"
                    aria-label="Back to chats"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileOpen(true)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Avatar
                      src={activeProfile?.photo}
                      name={activeProfile?.firstName}
                      size="md"
                      online={isOtherOnline}
                    />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-bold text-ink">
                          {activeProfile?.firstName || activeConversation?.profile?.firstName || 'Conversation'}
                        </span>
                        {activeProfile?.verification?.status === 'verified' ? (
                          <CheckCheck size={13} className="shrink-0 text-royal-600" aria-label="Verified member" />
                        ) : null}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium text-ink/40">
                        {typingUserId ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-royal-600">
                            typing
                            <span className="flex gap-0.5">
                              <span className="h-1 w-1 animate-typing-dot rounded-full bg-royal-500" />
                              <span className="h-1 w-1 animate-typing-dot rounded-full bg-royal-500 [animation-delay:120ms]" />
                              <span className="h-1 w-1 animate-typing-dot rounded-full bg-royal-500 [animation-delay:240ms]" />
                            </span>
                          </span>
                        ) : isOtherOnline ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online now
                          </span>
                        ) : activeProfile?.lastActiveAt ? (
                          `Active ${formatRelative(activeProfile.lastActiveAt)}`
                        ) : (
                          'Matched on EKORA'
                        )}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={openStreakPanel}
                    className={cn(
                      'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[10px] font-bold transition',
                      activeStreak?.active
                        ? 'border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100'
                        : 'border-ink/10 text-ink/45 hover:border-ink/20 hover:text-ink'
                    )}
                    title="View your daily streak"
                  >
                    <Flame size={14} className={activeStreak?.atRisk ? 'animate-pulse-soft' : undefined} />
                    {activeStreak?.active ? activeStreak.current : 'Streak'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileOpen(true)}
                    className="hidden rounded-full border border-ink/10 px-3 py-2 text-[10px] font-bold text-ink/55 transition hover:border-ink/20 hover:text-ink sm:inline-flex"
                  >
                    View profile
                  </button>
                  <Dropdown
                    trigger={
                      <button type="button" className="icon-btn h-9 w-9 shrink-0" aria-label="Conversation options">
                        <MoreHorizontal size={18} />
                      </button>
                    }
                    menuClassName="w-56"
                  >
                    <DropdownItem icon={UserRound} onClick={() => setProfileOpen(true)}>
                      View full profile
                    </DropdownItem>
                    <DropdownItem
                      icon={Flag}
                      onClick={() =>
                        setReportTarget({
                          profile: activeProfile,
                          messageId: null,
                        })
                      }
                    >
                      Report member
                    </DropdownItem>
                    <DropdownItem icon={ShieldOff} onClick={() => setBlockTarget(activeProfile)}>
                      Block member
                    </DropdownItem>
                    <DropdownItem
                      icon={Trash2}
                      tone="danger"
                      onClick={() => setUnmatchTarget(activeConversation)}
                    >
                      Unmatch
                    </DropdownItem>
                  </Dropdown>
                </header>

                {activeStreak && (activeStreak.active || activeStreak.today?.any) ? (
                  <button
                    type="button"
                    onClick={openStreakPanel}
                    className="flex w-full items-center gap-2.5 border-b border-orange-100 bg-gradient-to-r from-orange-50/80 via-gold-50/60 to-white px-3 py-2 text-left transition hover:from-orange-50 sm:px-4"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-orange-500 shadow-sm">
                      <Flame size={15} className={cn(activeStreak.atRisk && 'animate-pulse-soft')} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-ink">
                        {activeStreak.active ? `${activeStreak.current}-day streak` : 'A new streak is starting'}
                        <span className="hidden text-[9px] font-semibold text-ink/30 sm:inline">
                          Longest {activeStreak.longest}
                        </span>
                      </span>
                      <span className="block truncate text-[10px] text-ink/45">
                        {streakBannerCopy(activeStreak, activeProfile?.firstName || 'your match')}
                      </span>
                    </span>
                    {activeStreak.atRisk ? (
                      <span className="hidden shrink-0 rounded-full bg-amber-100/80 px-2 py-1 text-[8px] font-bold uppercase tracking-wide text-amber-700 sm:inline">
                        Check in today
                      </span>
                    ) : activeStreak.active ? (
                      <span className="hidden shrink-0 rounded-full bg-emerald-100/80 px-2 py-1 text-[8px] font-bold uppercase tracking-wide text-emerald-700 sm:inline">
                        Safe today
                      </span>
                    ) : null}
                    <ChevronRight size={14} className="shrink-0 text-ink/25" />
                  </button>
                ) : null}

                <div className="min-h-0 flex-1 overflow-y-auto bg-mist/25 px-3 py-4 sm:px-5">
                  {messagesLoading ? (
                    <div className="space-y-4">
                      <div className="flex justify-start">
                        <div className="h-10 w-48 animate-pulse rounded-2xl bg-ink/[0.05]" />
                      </div>
                      <div className="flex justify-end">
                        <div className="h-14 w-60 animate-pulse rounded-2xl bg-royal-100" />
                      </div>
                      <div className="flex justify-start">
                        <div className="h-20 w-56 animate-pulse rounded-2xl bg-ink/[0.05]" />
                      </div>
                    </div>
                  ) : messages.length ? (
                    <div className="space-y-4">
                      {hasMore ? (
                        <div className="flex justify-center">
                          <button
                            type="button"
                            onClick={loadOlder}
                            disabled={loadingOlder}
                            className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-3 py-1.5 text-[10px] font-bold text-ink/45 shadow-sm transition hover:text-ink disabled:opacity-50"
                          >
                            {loadingOlder ? <Loader2 size={12} className="animate-spin" /> : <ChevronUp size={12} />}
                            {loadingOlder ? 'Loading earlier messages' : 'Load earlier messages'}
                          </button>
                        </div>
                      ) : null}

                      <div className="mx-auto max-w-md rounded-2xl bg-white px-4 py-3 text-center shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-gold-600">
                          You matched with {activeProfile?.firstName || 'your match'}
                        </p>
                        <p className="mt-1 text-[10px] leading-relaxed text-ink/40">
                          A thoughtful message is a better start than a perfect line.
                        </p>
                      </div>

                      {dateGroups.map((group) => (
                        <div key={group.key} className="space-y-2.5">
                          <div className="flex items-center justify-center">
                            <span className="rounded-full bg-white px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-ink/35 shadow-sm">
                              {group.label}
                            </span>
                          </div>
                          {group.messages.map((message) => {
                            const mine = String(message.sender) === String(user?.id);
                            const read = otherUserId
                              ? (message.readBy || []).map(String).includes(String(otherUserId))
                              : false;
                            return (
                              <div
                                key={message.id}
                                className={cn('group flex items-end gap-2', mine ? 'justify-end' : 'justify-start')}
                              >
                                {!mine ? (
                                  <Avatar
                                    src={activeProfile?.photo}
                                    name={activeProfile?.firstName}
                                    size={26}
                                    className="mb-4 shrink-0"
                                  />
                                ) : null}
                                <div className={cn('max-w-[82%] sm:max-w-[72%]', mine ? 'items-end' : 'items-start')}>
                                  {isImageType(message.type) && message.image?.url ? (
                                    <button
                                      type="button"
                                      onClick={() => setImagePreview(message.image)}
                                      className={cn(
                                        'block overflow-hidden rounded-2xl border border-ink/[0.06] bg-white p-1 shadow-sm',
                                        mine ? 'rounded-br-md' : 'rounded-bl-md'
                                      )}
                                    >
                                      <img
                                        src={assetUrl(message.image.url)}
                                        alt={message.text || 'Shared photo'}
                                        className="max-h-72 w-full rounded-xl object-cover"
                                        loading="lazy"
                                      />
                                    </button>
                                  ) : null}
                                  {message.text && !(isImageType(message.type) && !message.text) ? (
                                    <div
                                      className={cn(
                                        'mt-1 whitespace-pre-wrap break-words px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm',
                                        mine
                                          ? 'rounded-2xl rounded-br-md bg-royal-600 text-white'
                                          : 'rounded-2xl rounded-bl-md border border-ink/[0.04] bg-white text-ink/80'
                                      )}
                                    >
                                      {message.text}
                                    </div>
                                  ) : null}
                                  <div
                                    className={cn(
                                      'mt-1 flex items-center gap-1.5 text-[9px] font-medium text-ink/30',
                                      mine ? 'justify-end' : 'justify-start'
                                    )}
                                  >
                                    <span>{formatTime(message.createdAt)}</span>
                                    {mine ? (
                                      read ? (
                                        <span className="inline-flex items-center gap-0.5 font-semibold text-royal-600">
                                          <CheckCheck size={11} /> Read
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-0.5">
                                          <Check size={11} /> Sent
                                        </span>
                                      )
                                    ) : null}
                                    {!mine ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setReportTarget({
                                            profile: activeProfile,
                                            messageId: message.id,
                                          })
                                        }
                                        className="ml-1 inline-flex items-center gap-0.5 opacity-0 transition hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
                                        aria-label="Report this message"
                                      >
                                        <Flag size={10} /> Report
                                      </button>
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                      <div ref={bottomRef} />
                    </div>
                  ) : (
                    <div className="flex min-h-[380px] flex-col items-center justify-center px-4 text-center">
                      <Avatar src={activeProfile?.photo} name={activeProfile?.firstName} size={76} ring />
                      <h2 className="mt-4 font-display text-2xl font-semibold text-ink">
                        Start with something real.
                      </h2>
                      <p className="mt-2 max-w-sm text-xs leading-relaxed text-ink/45">
                        You and {activeProfile?.firstName || 'your match'} both chose each other. Ask about something
                        you noticed in their profile — or use one of these openers.
                      </p>
                      <div className="mt-5 flex w-full max-w-lg flex-col gap-2">
                        {starters.map((starter) => (
                          <button
                            key={starter}
                            type="button"
                            onClick={() => {
                              setText(starter);
                              inputRef.current?.focus();
                            }}
                            className="rounded-2xl border border-ink/[0.06] bg-white px-4 py-3 text-left text-[11px] font-medium text-ink/60 shadow-sm transition hover:border-royal/25 hover:text-royal-700"
                          >
                            {starter}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-ink/[0.06] bg-white px-3 py-3 sm:px-4">
                  {messaging && !messaging.unlimited ? (
                    <div
                      className={cn(
                        'mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-[10px] font-semibold',
                        messageLimitReached ? 'bg-rose-50 text-rose-700' : 'bg-royal-50/70 text-royal-700'
                      )}
                    >
                      <span>
                        {messageLimitReached
                          ? `Daily message limit reached. Free accounts can send ${messaging.limit} messages per day.`
                          : `${messaging.remaining} of ${messaging.limit} messages left today on Free`}
                      </span>
                      <Link
                        to="/membership"
                        className="inline-flex items-center gap-1 font-bold underline underline-offset-2 hover:no-underline"
                      >
                        {messageLimitReached ? 'Upgrade for unlimited messaging' : 'Go unlimited'}
                        <Crown size={10} />
                      </Link>
                    </div>
                  ) : null}
                  <div className="flex items-end gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        const isChallenge = challengeModeRef.current;
                        challengeModeRef.current = false;
                        if (file) sendImage(file, { challenge: isChallenge });
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        challengeModeRef.current = false;
                        fileRef.current?.click();
                      }}
                      disabled={uploading || sending || messageLimitReached}
                      className="icon-btn h-10 w-10 shrink-0 border border-ink/[0.08] bg-white text-ink/45 hover:text-royal-600 disabled:opacity-50"
                      aria-label="Send a photo"
                      title="Send a photo"
                    >
                      {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <textarea
                        ref={inputRef}
                        value={text}
                        onChange={handleTextChange}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && !event.shiftKey) {
                            event.preventDefault();
                            send();
                          }
                        }}
                        rows={1}
                        maxLength={2000}
                        disabled={messageLimitReached}
                        placeholder={
                          messageLimitReached
                            ? 'Daily message limit reached — upgrade for unlimited messaging'
                            : 'Write a thoughtful message…'
                        }
                        className="field max-h-32 min-h-[44px] resize-none py-3 pr-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                        aria-label="Message"
                      />
                      <div className="mt-1 flex items-center justify-between px-1">
                        <p className="text-[9px] text-ink/30">
                          Enter to send · Shift + Enter for a new line
                        </p>
                        {text.length > 1700 ? (
                          <span className="text-[9px] font-semibold text-ink/35">{text.length}/2000</span>
                        ) : null}
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="icon"
                      icon={Send}
                      onClick={send}
                      loading={sending}
                      disabled={!text.trim() || sending || uploading || messageLimitReached}
                      className="h-10 w-10 shrink-0"
                      aria-label="Send message"
                    />
                  </div>
                  <p className="mt-1.5 flex items-center justify-center gap-1 text-[9px] text-ink/30">
                    <ShieldOff size={10} className="text-emerald-600" /> Never share bank details, passwords or money.
                  </p>
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      <div
        className={cn(
          'flex items-start gap-2.5 rounded-2xl border border-gold-500/20 bg-gold-50/50 px-4 py-3',
          activeId && 'hidden lg:flex'
        )}
      >
        <Sparkles size={15} className="mt-0.5 shrink-0 text-gold-600" />
        <p className="text-[10px] leading-relaxed text-gold-800/70">
          Messaging is only available between active matches. Free accounts can send up to 5 direct messages per day;
          Gold and Premium members enjoy unlimited messaging. If someone makes you uncomfortable, report and block
          them — you do not owe anyone a reply.
        </p>
      </div>

      <StreakPanel
        open={streakPanelOpen}
        onClose={() => setStreakPanelOpen(false)}
        streak={activeStreak}
        profile={activeProfile}
        loading={streakLoading}
        onSendPhoto={openChallengePhoto}
        sendingPhoto={uploading}
      />

      <StreakCelebration
        open={Boolean(celebration)}
        milestone={celebration?.milestone}
        streak={celebration?.streak || activeStreak}
        profile={activeProfile}
        onClose={() => setCelebration(null)}
      />

      <ProfileDetailsModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={activeProfile}
        showActions={false}
        onReport={(profile) => {
          setProfileOpen(false);
          setReportTarget({ profile, messageId: null });
        }}
        onBlock={(profile) => {
          setProfileOpen(false);
          setBlockTarget(profile);
        }}
      />

      <ReportModal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        profile={reportTarget?.profile}
        targetType={reportTarget?.messageId ? 'message' : 'user'}
        targetMessageId={reportTarget?.messageId || undefined}
      />

      <ConfirmDialog
        open={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        onConfirm={confirmBlock}
        loading={blocking}
        title={`Block ${blockTarget?.firstName || 'this member'}?`}
        description="Blocking ends your match and closes this conversation. They will not be able to find or message you. You can unblock them later in Settings."
        confirmLabel="Block member"
      />

      <ConfirmDialog
        open={Boolean(unmatchTarget)}
        onClose={() => setUnmatchTarget(null)}
        onConfirm={confirmUnmatch}
        loading={unmatching}
        title={`Unmatch ${activeProfile?.firstName || 'this member'}?`}
        description="The conversation will close and neither of you will appear in the other’s discovery. This cannot be undone."
        confirmLabel="Unmatch"
      />

      <Modal
        open={Boolean(imagePreview)}
        onClose={() => setImagePreview(null)}
        title="Shared photo"
        size="lg"
        showClose
      >
        {imagePreview?.url ? (
          <div className="space-y-3">
            <img
              src={assetUrl(imagePreview.url)}
              alt="Shared photo"
              className="max-h-[68dvh] w-full rounded-2xl object-contain bg-ink"
            />
            <p className="text-[10px] leading-relaxed text-ink/35">
              Photos are private to this conversation. Do not download or share someone’s photo without permission.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
