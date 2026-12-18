import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronUp,
  ImagePlus,
  Loader2,
  MessageCircle,
  Send,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { isToday, isYesterday } from 'date-fns';
import toast from 'react-hot-toast';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import ConfirmDialog from '../ui/ConfirmDialog';
import Modal from '../ui/Modal';
import { communitiesApi } from '../../api';
import { privateAssetUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useAppData } from '../../context/AppDataContext';
import { apiErrorMessage } from '../../utils/errors';
import { formatDate, formatDateTime, formatTime } from '../../utils/format';
import { cn } from '../../utils/cn';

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

export default function CommunityChat({
  community,
  onCommunityRefresh,
  onMembershipLost,
  onBack = null,
  embedded = false,
  className,
}) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { setActiveCommunityId, refreshCounts } = useAppData();
  const communityId = community?.id;

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [typingUsers, setTypingUsers] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [previewMessage, setPreviewMessage] = useState(null);

  const listRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const typingStopTimer = useRef(null);
  const typingActiveRef = useRef(false);
  const typingTimers = useRef(new Map());
  const lastMessageIdRef = useRef(null);
  const mountedCommunityRef = useRef(null);

  useEffect(() => {
    mountedCommunityRef.current = communityId;
  }, [communityId]);

  const scrollToBottom = useCallback((behavior = 'auto') => {
    window.requestAnimationFrame(() => {
      const list = listRef.current;
      if (list) list.scrollTo({ top: list.scrollHeight, behavior });
    });
  }, []);

  const clearTypingUser = useCallback((id) => {
    const timer = typingTimers.current.get(String(id));
    if (timer) window.clearTimeout(timer);
    typingTimers.current.delete(String(id));
    setTypingUsers((current) => current.filter((item) => item !== String(id)));
  }, []);

  const stopTyping = useCallback(() => {
    if (typingStopTimer.current) window.clearTimeout(typingStopTimer.current);
    if (typingActiveRef.current && socket && mountedCommunityRef.current) {
      socket.emit('community:typing:stop', { communityId: mountedCommunityRef.current });
      typingActiveRef.current = false;
    }
  }, [socket]);

  useEffect(() => {
    if (!communityId) return undefined;
    let alive = true;
    setLoading(true);
    setLoadError('');
    setMessages([]);
    setHasMore(false);
    setNextCursor(null);
    setTypingUsers([]);
    setText('');
    setActiveCommunityId(communityId);

    communitiesApi
      .messages(communityId, { limit: 40 })
      .then((data) => {
        if (!alive) return;
        setMessages(data.messages || []);
        setHasMore(Boolean(data.meta?.hasMore));
        setNextCursor(data.meta?.nextCursor || null);
        communitiesApi.markRead(communityId).then(() => refreshCounts()).catch(() => {});
      })
      .catch((error) => {
        if (!alive) return;
        setLoadError(apiErrorMessage(error));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    if (socket) socket.emit('community:join', { communityId });
    return () => {
      alive = false;
      stopTyping();
      setActiveCommunityId(null);
    };
  }, [communityId, socket, setActiveCommunityId, refreshCounts, stopTyping, reloadKey]);

  const lastMessageId = messages[messages.length - 1]?.id || null;

  useEffect(() => {
    if (loading) return;
    if (lastMessageId && lastMessageId !== lastMessageIdRef.current) {
      lastMessageIdRef.current = lastMessageId;
      scrollToBottom(messages.length <= 1 ? 'auto' : 'smooth');
    }
  }, [lastMessageId, loading, messages.length, scrollToBottom]);

  useEffect(() => {
    if (!socket || !communityId) return undefined;

    const handleNewMessage = (message) => {
      if (!message?.id || String(message.communityId) !== String(communityId)) return;
      const isMine = String(message.sender) === String(user?.id);
      const list = listRef.current;
      const nearBottom =
        !list || list.scrollHeight - list.scrollTop - list.clientHeight < 180;
      setMessages((current) => mergeMessages(current, [message]));
      if (!isMine) {
        communitiesApi.markRead(communityId).then(() => refreshCounts()).catch(() => {});
        if (nearBottom) scrollToBottom('smooth');
      }
    };

    const handleRemoved = (payload) => {
      if (!payload?.messageId || String(payload.communityId) !== String(communityId)) return;
      setMessages((current) =>
        current.map((message) =>
          message.id === payload.messageId
            ? { ...message, hidden: true, text: '', image: null }
            : message
        )
      );
      setPreviewMessage((current) => (current?.id === payload.messageId ? null : current));
      setDeleteTarget((current) => (current?.id === payload.messageId ? null : current));
    };

    const handleTypingStart = (payload) => {
      if (!payload?.communityId || String(payload.communityId) !== String(communityId)) return;
      if (!payload.userId || String(payload.userId) === String(user?.id)) return;
      const id = String(payload.userId);
      setTypingUsers((current) => (current.includes(id) ? current : [...current, id]));
      const existing = typingTimers.current.get(id);
      if (existing) window.clearTimeout(existing);
      typingTimers.current.set(
        id,
        window.setTimeout(() => clearTypingUser(id), 4500)
      );
    };

    const handleTypingStop = (payload) => {
      if (!payload?.communityId || String(payload.communityId) !== String(communityId)) return;
      if (payload.userId) clearTypingUser(payload.userId);
    };

    const handleMembership = (payload) => {
      if (!payload?.communityId || String(payload.communityId) !== String(communityId)) return;
      if (String(payload.userId) !== String(user?.id)) return;
      if (['removed', 'banned', 'left'].includes(payload.action)) {
        onMembershipLost?.();
        return;
      }
      if (payload.action === 'updated') onCommunityRefresh?.();
    };

    socket.on('community:message:new', handleNewMessage);
    socket.on('community:message:removed', handleRemoved);
    socket.on('community:typing:start', handleTypingStart);
    socket.on('community:typing:stop', handleTypingStop);
    socket.on('community:membership', handleMembership);

    return () => {
      socket.off('community:message:new', handleNewMessage);
      socket.off('community:message:removed', handleRemoved);
      socket.off('community:typing:start', handleTypingStart);
      socket.off('community:typing:stop', handleTypingStop);
      socket.off('community:membership', handleMembership);
    };
  }, [
    socket,
    communityId,
    user?.id,
    refreshCounts,
    scrollToBottom,
    clearTypingUser,
    onCommunityRefresh,
    onMembershipLost,
  ]);

  useEffect(
    () => () => {
      stopTyping();
      typingTimers.current.forEach((timer) => window.clearTimeout(timer));
      typingTimers.current.clear();
    },
    [stopTyping]
  );

  const handleTextChange = (event) => {
    const value = event.target.value.slice(0, 2000);
    setText(value);
    if (!socket || !communityId || !community.permissions?.canChat) return;
    if (!value.trim()) {
      stopTyping();
      return;
    }
    if (!typingActiveRef.current) {
      socket.emit('community:typing:start', { communityId });
      typingActiveRef.current = true;
    }
    if (typingStopTimer.current) window.clearTimeout(typingStopTimer.current);
    typingStopTimer.current = window.setTimeout(stopTyping, 1700);
  };

  const send = async () => {
    const body = text.trim();
    if (!body || !communityId || sending || !community.permissions?.canChat) return;
    setSending(true);
    stopTyping();
    try {
      const data = await communitiesApi.sendMessage(communityId, body);
      if (data?.message) setMessages((current) => mergeMessages(current, [data.message]));
      setText('');
      onCommunityRefresh?.({ silent: true });
      inputRef.current?.focus();
    } catch (error) {
      toast.error(apiErrorMessage(error));
      onCommunityRefresh?.({ silent: true });
    } finally {
      setSending(false);
    }
  };

  const sendImage = async (file) => {
    if (!file || !communityId || uploading || !community.permissions?.canChat) return;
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
    if (text.trim()) formData.append('caption', text.trim().slice(0, 300));
    setUploading(true);
    stopTyping();
    try {
      const data = await communitiesApi.sendImage(communityId, formData);
      if (data?.message) setMessages((current) => mergeMessages(current, [data.message]));
      setText('');
      onCommunityRefresh?.({ silent: true });
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const loadOlder = async () => {
    if (!communityId || !hasMore || loadingOlder) return;
    const list = listRef.current;
    const previousHeight = list?.scrollHeight || 0;
    const previousTop = list?.scrollTop || 0;
    setLoadingOlder(true);
    try {
      const data = await communitiesApi.messages(communityId, { before: nextCursor, limit: 40 });
      setMessages((current) => mergeMessages(data.messages || [], current));
      setHasMore(Boolean(data.meta?.hasMore));
      setNextCursor(data.meta?.nextCursor || null);
      window.requestAnimationFrame(() => {
        if (list) list.scrollTop = previousTop + (list.scrollHeight - previousHeight);
      });
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoadingOlder(false);
    }
  };

  const removeMessage = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await communitiesApi.deleteMessage(communityId, deleteTarget.id);
      setMessages((current) =>
        current.map((message) =>
          message.id === deleteTarget.id
            ? { ...message, hidden: true, text: '', image: null }
            : message
        )
      );
      toast.success('Message removed for everyone.');
      setDeleteTarget(null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const memberNames = useMemo(() => {
    const map = new Map();
    messages.forEach((message) => {
      if (message.sender && message.senderName) map.set(String(message.sender), message.senderName);
    });
    return map;
  }, [messages]);

  const typingLabel = useMemo(() => {
    const names = typingUsers.map((id) => memberNames.get(id)).filter(Boolean);
    if (!names.length) return typingUsers.length ? 'Someone is typing…' : '';
    if (names.length === 1) return `${names[0]} is typing…`;
    if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
    return `${names[0]} and ${names.length - 1} others are typing…`;
  }, [typingUsers, memberNames]);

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

  const canChat = Boolean(community.permissions?.canChat);
  const isStaff = Boolean(community.permissions?.canModerateContent);
  const muted = Boolean(community.permissions?.isMuted);
  const chatPaused = community.settings?.chatEnabled === false;

  return (
    <div
      className={cn(
        embedded
          ? 'flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-white'
          : 'flex min-h-[560px] flex-col overflow-hidden rounded-[28px] border border-ink/[0.07] bg-white shadow-card lg:h-[calc(100dvh-330px)] lg:min-h-[580px]',
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-ink/[0.06] px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="icon-btn -ml-1 h-9 w-9 shrink-0 lg:hidden"
              aria-label="Back to chats"
            >
              <ArrowLeft size={18} />
            </button>
          ) : null}
          {embedded ? (
            <Avatar src={community.avatar?.url || community.avatar} name={community.name} size="sm" />
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-gold-300">
              <MessageCircle size={16} />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-[12px] font-bold text-ink">
              {embedded ? community.name : 'Community chat'}
            </p>
            <p className="mt-0.5 truncate text-[10px] text-ink/40">
              {typingLabel || `${community.memberCount || 0} members · private chat`}
            </p>
          </div>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-emerald-700 sm:inline-flex">
          <ShieldOff size={11} /> Members only
        </span>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto bg-mist/25 px-3 py-4 sm:px-5">
        {loading ? (
          <div className="space-y-4">
            <div className="flex justify-start">
              <div className="h-12 w-52 animate-pulse rounded-2xl bg-ink/[0.05]" />
            </div>
            <div className="flex justify-end">
              <div className="h-16 w-64 animate-pulse rounded-2xl bg-royal-100" />
            </div>
            <div className="flex justify-start">
              <div className="h-24 w-60 animate-pulse rounded-2xl bg-ink/[0.05]" />
            </div>
          </div>
        ) : loadError ? (
          <EmptyState
            icon={MessageCircle}
            tone="neutral"
            title="The chat could not load"
            description={loadError}
            action={
              <Button variant="outline" onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </Button>
            }
            className="py-16"
          />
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
            ) : (
              <div className="mx-auto max-w-md rounded-2xl border border-gold-500/15 bg-white px-4 py-3 text-center shadow-sm">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-gold-700">
                  <ShieldOff size={12} /> A private room
                </p>
                <p className="mt-1 text-[10px] leading-relaxed text-ink/40">
                  This conversation belongs to this community only. Be generous, be specific, and keep what is shared
                  here.
                </p>
              </div>
            )}

            {dateGroups.map((group) => (
              <div key={group.key} className="space-y-2.5">
                <div className="flex items-center justify-center">
                  <span className="rounded-full bg-white px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-ink/35 shadow-sm">
                    {group.label}
                  </span>
                </div>

                {group.messages.map((message) => {
                  const mine = String(message.sender) === String(user?.id);
                  if (message.hidden || message.type === 'system') {
                    return (
                      <div key={message.id} className="flex justify-center py-1">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/[0.045] px-3 py-1.5 text-[9px] font-semibold text-ink/35">
                          <ShieldOff size={11} /> Message removed by a moderator
                        </span>
                      </div>
                    );
                  }
                  const canRemove = mine || isStaff;
                  return (
                    <div
                      key={message.id}
                      className={cn('group flex items-end gap-2', mine ? 'justify-end' : 'justify-start')}
                    >
                      {!mine ? (
                        <Avatar
                          src={message.senderPhoto}
                          name={message.senderName}
                          size={28}
                          className="mb-4 shrink-0"
                        />
                      ) : null}
                      <div className={cn('max-w-[84%] sm:max-w-[72%]', mine ? 'items-end' : 'items-start')}>
                        {!mine ? (
                          <p className="mb-1 pl-1 text-[10px] font-bold text-ink/45">
                            {message.senderName}
                            {isStaff ? null : null}
                          </p>
                        ) : null}
                        {message.type === 'image' && message.image?.url ? (
                          <button
                            type="button"
                            onClick={() => setPreviewMessage(message)}
                            className={cn(
                              'block overflow-hidden rounded-2xl border border-ink/[0.06] bg-white p-1 shadow-sm',
                              mine ? 'rounded-br-md' : 'rounded-bl-md'
                            )}
                          >
                            <img
                              src={privateAssetUrl(message.image.url)}
                              alt={message.text || 'Private community photo'}
                              className="max-h-72 w-full rounded-xl object-cover"
                              loading="lazy"
                            />
                          </button>
                        ) : null}
                        {message.text ? (
                          <div
                            className={cn(
                              'mt-1 whitespace-pre-wrap break-words px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm',
                              mine
                                ? 'rounded-2xl rounded-br-md bg-ink text-white'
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
                          {mine ? <span className="font-semibold text-gold-700/80">You</span> : null}
                          {canRemove ? (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(message)}
                              className="inline-flex items-center gap-0.5 opacity-0 transition hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
                              aria-label="Remove this message"
                            >
                              <Trash2 size={10} />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={MessageCircle}
            tone="gold"
            title="Start the conversation"
            description={`Say hello to ${community.name}. A short introduction and a real question go a long way.`}
            action={
              canChat ? (
                <Button variant="gold" onClick={() => inputRef.current?.focus()}>
                  Write the first message
                </Button>
              ) : null
            }
            className="py-16"
          />
        )}
      </div>

      <div className="border-t border-ink/[0.06] bg-white px-3 py-3 sm:px-4">
        {chatPaused ? (
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
            <ShieldOff size={15} className="shrink-0 text-amber-700" />
            <p className="text-[11px] leading-relaxed text-amber-900/70">
              Community chat is paused by the administrators. Members can still read earlier messages.
            </p>
          </div>
        ) : muted ? (
          <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
            <ShieldOff size={15} className="shrink-0 text-rose-700" />
            <p className="text-[11px] leading-relaxed text-rose-900/70">
              You are muted in this community
              {community.mutedUntil ? ` until ${formatDateTime(community.mutedUntil)}` : ''}. You can read the chat,
              but not post until a moderator lifts the mute.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-end gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) sendImage(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading || sending}
                className="icon-btn h-10 w-10 shrink-0 border border-ink/[0.08] bg-white text-ink/45 hover:text-royal-600 disabled:opacity-50"
                aria-label="Send a private photo"
                title="Send a private photo"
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
                  placeholder={`Message ${community.name}…`}
                  className="field max-h-32 min-h-[44px] resize-none py-3 pr-3 text-sm"
                  aria-label="Community message"
                />
                <div className="mt-1 flex items-center justify-between gap-2 px-1">
                  <p className="truncate text-[9px] text-ink/30">
                    Enter to send · Shift + Enter for a new line
                  </p>
                  {text.length > 1700 ? (
                    <span className="shrink-0 text-[9px] font-semibold text-ink/35">{text.length}/2000</span>
                  ) : null}
                </div>
              </div>
              <Button
                variant="primary"
                size="icon"
                icon={Send}
                onClick={send}
                loading={sending}
                disabled={!text.trim() || sending || uploading}
                className="h-10 w-10 shrink-0"
                aria-label="Send message"
              />
            </div>
            <p className="mt-1.5 flex items-center justify-center gap-1 text-[9px] text-ink/30">
              <ShieldOff size={10} className="text-emerald-600" /> Photos and messages are visible only to this
              community’s members.
            </p>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeMessage}
        loading={deleting}
        title="Remove this message?"
        description="The message and any photo will disappear for every member. Community staff may remove content that breaks the rules."
        confirmLabel="Remove message"
      />

      <Modal
        open={Boolean(previewMessage)}
        onClose={() => setPreviewMessage(null)}
        title="Community photo"
        size="lg"
      >
        {previewMessage?.image?.url ? (
          <div className="space-y-3">
            <img
              src={privateAssetUrl(previewMessage.image.url)}
              alt={previewMessage.text || 'Private community photo'}
              className="max-h-[68dvh] w-full rounded-2xl bg-ink object-contain"
            />
            {previewMessage.text ? (
              <p className="text-sm leading-relaxed text-ink/65">{previewMessage.text}</p>
            ) : null}
            <p className="text-[10px] leading-relaxed text-ink/35">
              This photo is private to {community.name}. Do not download, repost or share it outside the community
              without the owner’s permission.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
