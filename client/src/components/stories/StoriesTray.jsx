import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Lock, Plus, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import StoryComposer from './StoryComposer';
import StoryViewer from './StoryViewer';
import { storiesApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { apiErrorMessage } from '../../utils/errors';
import { cn } from '../../utils/cn';

const EMPTY_TRAY = { mine: null, groups: [], meta: { totalGroups: 0, unseenGroups: 0 } };

function StoryRing({ children, active = false, unseen = false, className }) {
  return (
    <span
      className={cn(
        'relative grid h-[74px] w-[74px] place-items-center rounded-full p-[3px] transition duration-300',
        active
          ? 'bg-[conic-gradient(from_140deg,#F8EFD3,#C89B3C,#855F23,#E4C26C,#C89B3C)] shadow-[0_10px_24px_-14px_rgba(200,155,60,0.9)]'
          : 'border-2 border-dashed border-ink/15',
        unseen && 'ring-2 ring-gold-300/30 ring-offset-2 ring-offset-white',
        className
      )}
    >
      <span className="h-full w-full overflow-hidden rounded-full border-[3px] border-white bg-cream">
        {children}
      </span>
    </span>
  );
}

function StoryTile({ label, sublabel, photo, name, active, unseen, count, isOwn, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-[82px] shrink-0 flex-col items-center gap-2 text-center outline-none"
    >
      <span className="relative">
        <StoryRing active={active} unseen={unseen}>
          <Avatar src={photo} name={name} size={64} className="h-full w-full" imgClassName="h-full w-full" />
        </StoryRing>
        {isOwn ? (
          <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-white bg-gold-400 text-ink shadow-sm">
            <Plus size={13} strokeWidth={2.6} />
          </span>
        ) : unseen ? (
          <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-gold-500 shadow-sm">
            <span className="absolute inset-0 animate-ping rounded-full bg-gold-400/60" />
          </span>
        ) : count > 0 ? (
          <span className="absolute -bottom-0.5 -right-0.5 grid h-6 min-w-6 place-items-center rounded-full border-2 border-white bg-ink px-1 text-[9px] font-bold text-white">
            {count > 9 ? '9+' : count}
          </span>
        ) : null}
      </span>
      <span className="w-full min-w-0">
        <span
          className={cn(
            'block truncate text-[11px] font-bold transition',
            unseen ? 'text-ink' : 'text-ink/70',
            'group-hover:text-royal-700'
          )}
        >
          {label}
        </span>
        <span className={cn('mt-0.5 block truncate text-[9px] font-medium', unseen ? 'text-gold-700' : 'text-ink/35')}>
          {sublabel}
        </span>
      </span>
    </button>
  );
}

export default function StoriesTray({ className, hideHeader = false, initialStoryId = null }) {
  const { user } = useAuth();
  const [tray, setTray] = useState(EMPTY_TRAY);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewer, setViewer] = useState(null);
  const reloadTimer = useRef(null);
  const initialHandledRef = useRef(null);

  const load = useCallback(async ({ silent = true } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await storiesApi.tray();
      setTray(data || EMPTY_TRAY);
      return data;
    } catch (error) {
      if (!silent) toast.error(apiErrorMessage(error));
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load({ silent: false });
  }, [load]);

  useEffect(() => {
    const onActivity = () => {
      if (reloadTimer.current) window.clearTimeout(reloadTimer.current);
      reloadTimer.current = window.setTimeout(() => load(), 350);
    };
    window.addEventListener('ekora:story-activity', onActivity);
    return () => {
      window.removeEventListener('ekora:story-activity', onActivity);
      if (reloadTimer.current) window.clearTimeout(reloadTimer.current);
    };
  }, [load]);

  const viewerGroups = useMemo(() => {
    const groups = [];
    if (tray.mine) groups.push({ ...tray.mine, isMine: true });
    (tray.groups || []).forEach((group) => groups.push({ ...group, isMine: false }));
    return groups;
  }, [tray]);

  const openGroup = (index) => {
    if (!viewerGroups[index]) return;
    setViewer({ groups: viewerGroups, startIndex: index });
  };

  const openOwnStory = () => {
    if (!tray.mine) {
      setComposerOpen(true);
      return;
    }
    openGroup(0);
  };

  const openOtherStory = (groupIndex) => {
    const offset = tray.mine ? 1 : 0;
    openGroup(groupIndex + offset);
  };

  const handleCreated = async () => {
    const data = await load();
    if (!data?.mine) return;
    const groups = [{ ...data.mine, isMine: true }, ...(data.groups || []).map((group) => ({ ...group, isMine: false }))];
    setViewer({ groups, startIndex: 0 });
  };

  useEffect(() => {
    if (!initialStoryId || loading || initialHandledRef.current === initialStoryId) return;
    initialHandledRef.current = initialStoryId;
    const existingIndex = viewerGroups.findIndex((group) =>
      group.stories.some((story) => story.id === initialStoryId)
    );
    if (existingIndex >= 0) {
      setViewer({ groups: viewerGroups, startIndex: existingIndex });
      return;
    }
    storiesApi
      .get(initialStoryId)
      .then((data) => {
        const story = data.story;
        if (!story) return;
        const group = {
          owner: story.owner,
          stories: [story],
          latestAt: story.createdAt,
          hasUnseen: false,
          isMine: Boolean(story.isOwner),
        };
        setViewer({ groups: [group], startIndex: 0 });
      })
      .catch(() => {});
  }, [initialStoryId, loading, viewerGroups]);

  const ownPhoto = tray.mine?.owner?.photo || user?.profile?.photo;
  const ownName = tray.mine?.owner?.firstName || user?.profile?.firstName || 'You';
  const ownCount = tray.mine?.stories?.length || 0;
  const unseenGroups = tray.meta?.unseenGroups || 0;

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-[28px] border border-gold-500/15 bg-white p-4 shadow-card sm:p-5',
        className
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-gold-50/70 to-transparent" />
      <div className="relative">
        {!hideHeader ? (
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">Stories</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-gold-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-gold-700">
                  <Lock size={9} /> Private
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                Moments from your matches and communities. Gone in 24 hours.
              </p>
            </div>
            <Button variant="gold" size="sm" icon={Camera} onClick={() => setComposerOpen(true)}>
              New story
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-gold-700">
              <Lock size={11} /> Private · 24 hours
            </p>
            <Button variant="gold" size="sm" icon={Camera} onClick={() => setComposerOpen(true)}>
              New story
            </Button>
          </div>
        )}

        <div className={cn('no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1', hideHeader ? 'mt-3' : 'mt-5')}>
          {loading ? (
            Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex w-[82px] shrink-0 flex-col items-center gap-2">
                <Skeleton className="h-[74px] w-[74px] rounded-full" />
                <Skeleton className="h-2.5 w-14" />
                <Skeleton className="h-2 w-9" />
              </div>
            ))
          ) : (
            <>
              <StoryTile
                label="Your story"
                sublabel={ownCount ? `${ownCount} active · 24h` : 'Add a moment'}
                photo={ownPhoto}
                name={ownName}
                active={ownCount > 0}
                unseen={false}
                count={ownCount}
                isOwn
                onClick={openOwnStory}
              />

              {(tray.groups || []).map((group, index) => (
                <StoryTile
                  key={group.owner?.id || index}
                  label={group.owner?.firstName || 'EKORA member'}
                  sublabel={
                    group.hasUnseen
                      ? `${group.stories.length} new`
                      : `${group.stories.length} ${group.stories.length === 1 ? 'story' : 'stories'}`
                  }
                  photo={group.owner?.photo}
                  name={group.owner?.firstName}
                  active
                  unseen={group.hasUnseen}
                  count={group.stories.length}
                  onClick={() => openOtherStory(index)}
                />
              ))}

              {!tray.mine && !tray.groups?.length ? (
                <div className="flex min-w-[220px] max-w-[260px] shrink-0 items-center gap-3 rounded-2xl bg-mist/70 px-4 py-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gold-600 shadow-sm">
                    <Sparkles size={17} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-ink">Your circles are quiet</p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-ink/40">
                      Share the first story, or check back when your matches do.
                    </p>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>

        {!loading && unseenGroups > 0 ? (
          <p className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-gold-700">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
            {unseenGroups} {unseenGroups === 1 ? 'person has' : 'people have'} something new
          </p>
        ) : null}
      </div>

      <StoryComposer open={composerOpen} onClose={() => setComposerOpen(false)} onCreated={handleCreated} />

      {viewer ? (
        <StoryViewer
          groups={viewer.groups}
          initialGroupIndex={viewer.startIndex}
          onClose={() => {
            setViewer(null);
            load();
          }}
          onChanged={() => load()}
        />
      ) : null}
    </section>
  );
}
