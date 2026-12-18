import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Loader2,
  Lock,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  UsersRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import { storiesApi } from '../../api';
import { privateAssetUrl } from '../../api/client';
import { apiErrorMessage } from '../../utils/errors';
import { formatFromNow } from '../../utils/format';
import { cn } from '../../utils/cn';

const REACTIONS = ['❤️', '😂', '😮', '🔥', '👏', '😍'];
const IMAGE_DURATION_MS = 5000;

function StoryOverlay({ overlay }) {
  return (
    <span
      className="pointer-events-none absolute z-20 max-w-[86%] -translate-x-1/2 -translate-y-1/2 whitespace-pre-wrap break-words text-center font-bold leading-tight"
      style={{
        left: `${overlay.x}%`,
        top: `${overlay.y}%`,
        color: overlay.color,
        fontSize: `${overlay.size}px`,
        transform: `translate(-50%, -50%) rotate(${overlay.rotation || 0}deg)`,
        textShadow: '0 3px 18px rgba(0,0,0,0.55)',
      }}
    >
      {overlay.text}
    </span>
  );
}

function ProgressBar({ stories, currentIndex, progress }) {
  return (
    <div className="flex gap-1">
      {stories.map((story, index) => (
        <span key={story.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
          <span
            className="block h-full rounded-full bg-white transition-[width] duration-100 ease-linear"
            style={{
              width: index < currentIndex ? '100%' : index === currentIndex ? `${progress}%` : '0%',
            }}
          />
        </span>
      ))}
    </div>
  );
}

function InsightsPanel({ open, loading, insights, story, onClose }) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="max-h-[82%] w-full overflow-y-auto rounded-t-[30px] bg-white px-5 pb-8 pt-4 text-ink shadow-soft"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink/15" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Your story</p>
                <h2 className="mt-1 font-display text-2xl font-semibold">Story insights</h2>
                <p className="mt-1 text-[11px] text-ink/45">Only you can see this private activity.</p>
              </div>
              <button type="button" onClick={onClose} className="icon-btn -mr-1" aria-label="Close insights">
                <X size={19} />
              </button>
            </div>

            {loading ? (
              <div className="grid place-items-center py-16 text-ink/40">
                <Loader2 size={24} className="animate-spin" />
                <p className="mt-3 text-xs">Gathering your story activity…</p>
              </div>
            ) : (
              <>
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {[
                    { label: 'Views', value: insights?.viewCount ?? story.viewCount ?? 0, icon: Eye },
                    { label: 'Reactions', value: insights?.reactionCount ?? story.reactionCount ?? 0, icon: Heart },
                    { label: 'Replies', value: insights?.replyCount ?? story.replyCount ?? 0, icon: MessageCircle },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.label} className="rounded-2xl bg-mist px-3 py-3 text-center">
                        <Icon size={15} className="mx-auto text-gold-600" />
                        <p className="mt-1.5 font-display text-xl font-semibold">{item.value}</p>
                        <p className="text-[9px] font-bold uppercase tracking-wide text-ink/35">{item.label}</p>
                      </div>
                    );
                  })}
                </div>

                {insights?.reactions?.length ? (
                  <div className="mt-5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">Reactions</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {insights.reactions.map((reaction) => (
                        <span
                          key={reaction.emoji}
                          className="inline-flex items-center gap-1.5 rounded-full bg-gold-50 px-3 py-1.5 text-sm font-bold text-ink"
                        >
                          {reaction.emoji} <span className="text-[11px] text-ink/50">{reaction.count}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="mt-5">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">Seen by</p>
                    <span className="text-[10px] font-bold text-ink/35">{insights?.viewers?.length || 0}</span>
                  </div>
                  {insights?.viewers?.length ? (
                    <div className="mt-2 max-h-52 space-y-1 overflow-y-auto pr-1">
                      {insights.viewers.map((viewer) => (
                        <div key={`${viewer.id}-${viewer.viewedAt}`} className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5">
                          <Avatar src={viewer.photo} name={viewer.firstName} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-ink">
                              {viewer.firstName} {viewer.lastInitial ? `${viewer.lastInitial}.` : ''}
                            </p>
                            <p className="text-[9px] text-ink/35">{formatFromNow(viewer.viewedAt)}</p>
                          </div>
                          <Eye size={13} className="text-ink/25" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 rounded-2xl bg-mist px-4 py-4 text-center text-[11px] text-ink/40">
                      No views yet. Your audience can see it for 24 hours.
                    </p>
                  )}
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">Private replies</p>
                    <span className="text-[10px] font-bold text-ink/35">{insights?.replies?.length || 0}</span>
                  </div>
                  {insights?.replies?.length ? (
                    <div className="mt-2 space-y-2">
                      {insights.replies.map((reply) => (
                        <div key={reply.id} className="rounded-2xl border border-ink/[0.06] bg-mist/60 p-3">
                          <div className="flex items-center gap-2">
                            <Avatar src={reply.author?.photo} name={reply.author?.firstName} size="xs" />
                            <p className="text-[11px] font-bold text-ink">{reply.author?.firstName || 'EKORA member'}</p>
                            <span className="ml-auto text-[9px] text-ink/30">{formatFromNow(reply.createdAt)}</span>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-ink/65">{reply.text}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 rounded-2xl bg-mist px-4 py-4 text-center text-[11px] text-ink/40">
                      Private replies will appear here.
                    </p>
                  )}
                </div>

                <div className="mt-5 rounded-2xl border border-gold-500/15 bg-gold-50/60 p-4">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-gold-700">
                    <Lock size={11} /> Audience
                  </p>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink/55">
                    {[
                      insights?.audience?.matches ? 'All matches' : null,
                      insights?.audience?.communities?.length
                        ? `${insights.audience.communities.length} communit${
                            insights.audience.communities.length === 1 ? 'y' : 'ies'
                          }`
                        : null,
                      insights?.audience?.peopleCount
                        ? `${insights.audience.peopleCount} selected ${
                            insights.audience.peopleCount === 1 ? 'person' : 'people'
                          }`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Private audience'}
                  </p>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export default function StoryViewer({ groups, initialGroupIndex = 0, onClose, onChanged }) {
  const initialGroups = useMemo(
    () => (groups || []).filter((group) => Array.isArray(group.stories) && group.stories.length),
    [groups]
  );
  const [localGroups, setLocalGroups] = useState(() => initialGroups);
  const [groupIndex, setGroupIndex] = useState(() =>
    Math.min(Math.max(0, initialGroupIndex), Math.max(0, initialGroups.length - 1))
  );
  const [storyIndex, setStoryIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [reactionBusy, setReactionBusy] = useState('');
  const [burst, setBurst] = useState('');
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [muted, setMuted] = useState(true);
  const viewedRef = useRef(new Set());
  const videoRef = useRef(null);
  const replyInputRef = useRef(null);

  const currentGroup = localGroups[groupIndex] || null;
  const currentStory = currentGroup?.stories?.[storyIndex] || null;
  const storyKey = currentStory?.id || null;
  const isOwner = Boolean(currentStory?.isOwner || currentGroup?.isMine);
  const isPaused = replyOpen || insightsOpen || deleteOpen;
  const duration =
    currentStory?.media?.type === 'video'
      ? Math.max(1000, currentStory.media.durationMs || 15000)
      : IMAGE_DURATION_MS;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (!localGroups.length) onClose?.();
  }, [localGroups.length, onClose]);

  const goNext = useCallback(() => {
    if (storyIndex < (currentGroup?.stories?.length || 0) - 1) {
      setStoryIndex((current) => current + 1);
      setProgress(0);
      return;
    }
    if (groupIndex < localGroups.length - 1) {
      setGroupIndex((current) => current + 1);
      setStoryIndex(0);
      setProgress(0);
      return;
    }
    onClose?.();
  }, [currentGroup?.stories?.length, groupIndex, localGroups.length, onClose, storyIndex]);

  const goPrev = useCallback(() => {
    if (storyIndex > 0) {
      setStoryIndex((current) => current - 1);
      setProgress(0);
      return;
    }
    if (groupIndex > 0) {
      const previousGroup = localGroups[groupIndex - 1];
      setGroupIndex((current) => current - 1);
      setStoryIndex(Math.max(0, (previousGroup?.stories?.length || 1) - 1));
      setProgress(0);
      return;
    }
    setProgress(0);
  }, [groupIndex, localGroups, storyIndex]);

  useEffect(() => {
    setProgress(0);
    setReplyOpen(false);
    setReplyText('');
    setInsightsOpen(false);
    setDeleteOpen(false);
  }, [storyKey]);

  useEffect(() => {
    if (!currentStory || isOwner || viewedRef.current.has(currentStory.id)) return;
    viewedRef.current.add(currentStory.id);
    storiesApi
      .view(currentStory.id)
      .then(() => {
        setLocalGroups((current) =>
          current.map((group) => {
            if (!group.stories.some((story) => story.id === currentStory.id)) return group;
            const stories = group.stories.map((story) =>
              story.id === currentStory.id ? { ...story, viewed: true } : story
            );
            return { ...group, stories, hasUnseen: stories.some((story) => !story.viewed && !story.isOwner) };
          })
        );
      })
      .catch(() => {
        viewedRef.current.delete(currentStory.id);
      });
  }, [currentStory, isOwner]);

  useEffect(() => {
    if (!currentStory || currentStory.media?.type !== 'image' || isPaused) return undefined;
    const interval = window.setInterval(() => {
      setProgress((current) => Math.min(100, current + (50 / duration) * 100));
    }, 50);
    return () => window.clearInterval(interval);
  }, [currentStory, duration, isPaused, storyKey]);

  useEffect(() => {
    if (progress < 100 || !currentStory || currentStory.media?.type === 'video') return;
    goNext();
  }, [currentStory, goNext, progress]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || currentStory?.media?.type !== 'video') return;
    if (isPaused) video.pause();
    else video.play().catch(() => {});
  }, [currentStory?.media?.type, isPaused, storyKey]);

  useEffect(() => {
    const handler = (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(target.tagName);
      if (event.key === 'Escape') {
        if (deleteOpen) setDeleteOpen(false);
        else if (insightsOpen) setInsightsOpen(false);
        else onClose?.();
        return;
      }
      if (typing) return;
      if (event.key === 'ArrowLeft') goPrev();
      if (event.key === 'ArrowRight') goNext();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [deleteOpen, goNext, goPrev, insightsOpen, onClose]);

  const openInsights = async () => {
    if (!currentStory) return;
    setInsightsOpen(true);
    setInsights(null);
    setInsightsLoading(true);
    try {
      const data = await storiesApi.insights(currentStory.id);
      setInsights(data);
    } catch (error) {
      toast.error(apiErrorMessage(error));
      setInsightsOpen(false);
    } finally {
      setInsightsLoading(false);
    }
  };

  const react = async (emoji) => {
    if (!currentStory || reactionBusy) return;
    setReactionBusy(emoji);
    try {
      const response = await storiesApi.react(currentStory.id, emoji);
      const reaction = response.data?.reaction || null;
      setLocalGroups((current) =>
        current.map((group) => ({
          ...group,
          stories: group.stories.map((story) =>
            story.id === currentStory.id ? { ...story, myReaction: reaction } : story
          ),
        }))
      );
      if (reaction) {
        setBurst(emoji);
        window.setTimeout(() => setBurst(''), 900);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setReactionBusy('');
    }
  };

  const sendReply = async (event) => {
    event.preventDefault();
    if (!currentStory || sendingReply) return;
    const text = replyText.trim();
    if (!text) return;
    setSendingReply(true);
    try {
      const response = await storiesApi.reply(currentStory.id, text);
      toast.success(response.message || 'Reply sent privately.');
      setReplyText('');
      setReplyOpen(false);
      replyInputRef.current?.blur();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSendingReply(false);
    }
  };

  const confirmDelete = async () => {
    if (!currentStory || deleting) return;
    setDeleting(true);
    try {
      await storiesApi.remove(currentStory.id);
      toast.success('Story deleted.');
      const nextGroups = localGroups
        .map((group) => ({
          ...group,
          stories: group.stories.filter((story) => story.id !== currentStory.id),
        }))
        .filter((group) => group.stories.length);
      onChanged?.();
      setDeleteOpen(false);
      if (!nextGroups.length) {
        onClose?.();
        return;
      }
      setLocalGroups(nextGroups);
      setGroupIndex(Math.min(groupIndex, nextGroups.length - 1));
      setStoryIndex(0);
      setProgress(0);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  if (!currentGroup || !currentStory) return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#04060b]/96 backdrop-blur-xl"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.985, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex h-full w-full max-w-[520px] flex-col overflow-hidden bg-black text-white sm:h-[min(94vh,900px)] sm:rounded-[32px] sm:border sm:border-white/10 sm:shadow-[0_40px_100px_-30px_rgba(0,0,0,0.8)]"
      >
        <div className="relative flex min-h-0 flex-1 flex-col">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStory.id}
              initial={{ opacity: 0.35 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0.2 }}
              transition={{ duration: 0.22 }}
              className="absolute inset-0 bg-black"
            >
              {currentStory.media?.type === 'video' ? (
                <video
                  key={currentStory.id}
                  ref={videoRef}
                  src={privateAssetUrl(currentStory.mediaUrl)}
                  className="h-full w-full object-contain"
                  autoPlay
                  playsInline
                  muted={muted}
                  onTimeUpdate={(event) => {
                    const video = event.currentTarget;
                    const total = Number.isFinite(video.duration) && video.duration > 0
                      ? video.duration * 1000
                      : duration;
                    setProgress(Math.min(100, (video.currentTime * 1000 * 100) / total));
                  }}
                  onEnded={goNext}
                  onError={() => {
                    toast.error('This video could not be played.');
                    goNext();
                  }}
                />
              ) : (
                <img
                  src={privateAssetUrl(currentStory.mediaUrl)}
                  alt={currentStory.caption || `${currentGroup.owner?.firstName || 'A member'}'s story`}
                  className="h-full w-full object-contain"
                  draggable={false}
                  onError={() => toast.error('This story photo could not be loaded.')}
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/35" />
            </motion.div>
          </AnimatePresence>

          <div className="pointer-events-none absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-black/80 via-black/35 to-transparent px-4 pb-14 pt-3">
            <ProgressBar stories={currentGroup.stories} currentIndex={storyIndex} progress={progress} />
            <div className="pointer-events-auto mt-3 flex items-center gap-2.5">
              <Avatar
                src={currentGroup.owner?.photo}
                name={currentGroup.owner?.firstName}
                size="sm"
                className="ring-2 ring-white/25 ring-offset-2 ring-offset-black/20"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-xs font-bold text-white">
                    {isOwner ? 'Your story' : currentGroup.owner?.firstName || 'EKORA member'}
                  </p>
                  {isOwner ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gold-500/20 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-gold-200">
                      <Lock size={8} /> Private
                    </span>
                  ) : null}
                </div>
                <p className="text-[9px] font-medium text-white/45">
                  {formatFromNow(currentStory.createdAt)} · {isOwner ? 'Only your audience can see this' : 'Private story'}
                </p>
              </div>
              {currentStory.media?.type === 'video' ? (
                <button
                  type="button"
                  onClick={() => setMuted((current) => !current)}
                  className="grid h-9 w-9 place-items-center rounded-full bg-black/25 text-white/75 backdrop-blur transition hover:bg-black/40 hover:text-white"
                  aria-label={muted ? 'Unmute video' : 'Mute video'}
                >
                  {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
              ) : null}
              {isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={openInsights}
                    className="grid h-9 w-9 place-items-center rounded-full bg-black/25 text-white/75 backdrop-blur transition hover:bg-black/40 hover:text-white"
                    aria-label="View story insights"
                  >
                    <Eye size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteOpen(true)}
                    className="grid h-9 w-9 place-items-center rounded-full bg-black/25 text-white/75 backdrop-blur transition hover:bg-red-500/40 hover:text-white"
                    aria-label="Delete story"
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-full bg-black/25 text-white/75 backdrop-blur transition hover:bg-black/40 hover:text-white"
                aria-label="Close story"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={goPrev}
            className="group absolute inset-y-0 left-0 z-10 w-[26%] cursor-pointer focus-visible:ring-inset"
            aria-label="Previous story"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full bg-black/20 text-white/0 backdrop-blur-sm transition group-hover:bg-black/40 group-hover:text-white/80">
              <ChevronLeft size={20} />
            </span>
          </button>
          <button
            type="button"
            onClick={goNext}
            className="group absolute inset-y-0 right-0 z-10 flex w-[26%] cursor-pointer items-center justify-end focus-visible:ring-inset"
            aria-label="Next story"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full bg-black/20 text-white/0 backdrop-blur-sm transition group-hover:bg-black/40 group-hover:text-white/80">
              <ChevronRight size={20} />
            </span>
          </button>

          <div className="pointer-events-none absolute inset-0 z-20">
            {(currentStory.overlays || []).map((overlay, index) => (
              <StoryOverlay key={`${overlay.type}-${index}-${overlay.text}`} overlay={overlay} />
            ))}
          </div>

          {currentStory.caption ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-6 pb-6 pt-20">
              <p className="text-shadow mx-auto max-w-[90%] text-center text-sm font-semibold leading-relaxed text-white">
                {currentStory.caption}
              </p>
            </div>
          ) : null}

          <AnimatePresence>
            {burst ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.5, y: 20 }}
                animate={{ opacity: 1, scale: 1.4, y: -10 }}
                exit={{ opacity: 0, scale: 1.8, y: -50 }}
                className="pointer-events-none absolute inset-0 z-40 grid place-items-center text-6xl drop-shadow-2xl"
              >
                {burst}
              </motion.div>
            ) : null}
          </AnimatePresence>

          {isPaused && !insightsOpen && !deleteOpen ? (
            <span className="pointer-events-none absolute right-4 top-24 z-30 grid h-9 w-9 place-items-center rounded-full bg-black/35 text-white/60 backdrop-blur">
              <span className="h-3 w-1 rounded-full bg-current" />
              <span className="absolute h-3 w-1 translate-x-2 rounded-full bg-current" />
            </span>
          ) : null}
        </div>

        <div className="safe-bottom relative z-30 shrink-0 border-t border-white/10 bg-[#090d16] px-4 pb-4 pt-3">
          {isOwner ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openInsights}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-[11px] font-bold text-white/75 transition hover:bg-white/15 hover:text-white"
              >
                <Eye size={14} /> {currentStory.viewCount || 0} {currentStory.viewCount === 1 ? 'view' : 'views'}
              </button>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-2 text-[11px] font-bold text-white/55">
                <Heart size={13} /> {currentStory.reactionCount || 0}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-2 text-[11px] font-bold text-white/55">
                <MessageCircle size={13} /> {currentStory.replyCount || 0}
              </span>
              <span className="ml-auto hidden items-center gap-1 text-[9px] font-medium text-white/30 sm:flex">
                <UsersRound size={11} /> Private audience
              </span>
            </div>
          ) : (
            <>
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => react(emoji)}
                    disabled={Boolean(reactionBusy)}
                    className={cn(
                      'grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg transition hover:-translate-y-0.5 hover:bg-white/15',
                      currentStory.myReaction === emoji ? 'bg-gold-500/25 ring-1 ring-gold-400/60' : 'bg-white/[0.06]',
                      reactionBusy === emoji && 'animate-pulse'
                    )}
                    aria-label={`React with ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
                <span className="ml-1 hidden items-center gap-1 text-[9px] font-medium text-white/30 sm:flex">
                  <Sparkles size={11} /> Send a quiet reaction
                </span>
              </div>
              <form onSubmit={sendReply} className="mt-2 flex items-center gap-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.07] text-white/45">
                  <MessageCircle size={16} />
                </span>
                <input
                  ref={replyInputRef}
                  value={replyText}
                  onChange={(event) => setReplyText(event.target.value.slice(0, 500))}
                  onFocus={() => setReplyOpen(true)}
                  onBlur={() => {
                    if (!replyText.trim()) setReplyOpen(false);
                  }}
                  placeholder="Reply privately…"
                  maxLength={500}
                  className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/[0.07] px-4 py-2.5 text-xs text-white outline-none placeholder:text-white/35 focus:border-gold-400/50"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || sendingReply}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-500 text-ink transition hover:bg-gold-400 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Send private reply"
                >
                  {sendingReply ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                </button>
              </form>
            </>
          )}
        </div>

        <InsightsPanel
          open={insightsOpen}
          loading={insightsLoading}
          insights={insights}
          story={currentStory}
          onClose={() => setInsightsOpen(false)}
        />

        <AnimatePresence>
          {deleteOpen ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[70] grid place-items-center bg-black/75 p-5 backdrop-blur-sm"
              onClick={() => !deleting && setDeleteOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.94, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.96, y: 8 }}
                className="w-full max-w-sm rounded-[28px] bg-white p-5 text-ink shadow-soft"
                onClick={(event) => event.stopPropagation()}
              >
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-red-50 text-red-600">
                  <Trash2 size={20} />
                </span>
                <h3 className="mt-3 font-display text-2xl font-semibold">Delete this story?</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink/50">
                  It will disappear for everyone immediately. This cannot be undone.
                </p>
                <div className="mt-5 flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setDeleteOpen(false)}
                    disabled={deleting}
                  >
                    Keep it
                  </Button>
                  <Button
                    variant="danger"
                    className="flex-1"
                    onClick={confirmDelete}
                    loading={deleting}
                  >
                    Delete
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </motion.div>,
    document.body
  );
}
