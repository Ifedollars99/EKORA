import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crown,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { DeckSkeleton } from '../../components/ui/Skeleton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import SwipeDeck from '../../components/profile/SwipeDeck';
import DiscoveryFilters, { activeFilterCount } from '../../components/profile/DiscoveryFilters';
import ProfileDetailsModal from '../../components/profile/ProfileDetailsModal';
import ReportModal from '../../components/profile/ReportModal';
import MatchCelebration from '../../components/profile/MatchCelebration';
import { blocksApi, discoveryApi, likesApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { apiErrorMessage } from '../../utils/errors';
import { pluralize } from '../../utils/format';

const DECK_BATCH_SIZE = 12;
const DECK_REFILL_THRESHOLD = 3;

function feedParams(filters, page = 1) {
  const params = { page, limit: DECK_BATCH_SIZE };
  Object.entries(filters).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      if (value.length) params[key] = value.join(',');
    } else if (value !== '' && value !== null && value !== undefined) {
      params[key] = value;
    }
  });
  return params;
}

export default function DiscoverPage() {
  const { user } = useAuth();
  const { refreshCounts } = useAppData();
  const [profiles, setProfiles] = useState([]);
  const [meta, setMeta] = useState(null);
  const [feedKey, setFeedKey] = useState('');
  const [filters, setFilters] = useState({});
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState({ userId: null, action: '' });
  const [celebration, setCelebration] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blocking, setBlocking] = useState(false);

  const filterCount = activeFilterCount(filters);
  const filterKey = useMemo(() => JSON.stringify(filters), [filters]);
  const actionLockRef = useRef(false);
  const replacingRef = useRef(false);
  const loadingMoreRef = useRef(false);
  const requestIdRef = useRef(0);

  const reload = useCallback(async (activeFilters, key) => {
    const requestId = ++requestIdRef.current;
    replacingRef.current = true;
    setLoading(true);
    setLoadMoreError('');
    try {
      const data = await discoveryApi.feed(feedParams(activeFilters, 1));
      if (requestId !== requestIdRef.current) return;
      setProfiles(data.profiles || []);
      setMeta(data.meta || null);
      setFeedKey(key);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      toast.error(apiErrorMessage(error));
    } finally {
      if (requestId === requestIdRef.current) {
        replacingRef.current = false;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    reload(filters, filterKey);
  }, [filterKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    discoveryApi
      .summary()
      .then((data) => setSummary(data))
      .catch(() => setSummary(null));
  }, []);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || replacingRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError('');
    const requestId = requestIdRef.current;
    try {
      const data = await discoveryApi.feed(feedParams(filters, 1));
      if (requestId !== requestIdRef.current) return;
      setMeta(data.meta || null);
      setFeedKey(filterKey);
      setProfiles((current) => {
        const existing = new Set(current.map((profile) => profile.userId));
        return [...current, ...(data.profiles || []).filter((profile) => !existing.has(profile.userId))];
      });
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      const message = apiErrorMessage(error);
      setLoadMoreError(message);
      toast.error(message);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [filters, filterKey]);

  useEffect(() => {
    if (loading || loadingMore || replacingRef.current) return;
    if (loadMoreError) return;
    if (!meta?.hasMore || feedKey !== filterKey) return;
    if (profiles.length > DECK_REFILL_THRESHOLD) return;
    loadMore();
  }, [loading, loadingMore, loadMoreError, meta?.hasMore, feedKey, filterKey, profiles.length, loadMore]);

  const act = useCallback(
    async (profile, type) => {
      if (!profile?.userId || actionLockRef.current) return false;
      actionLockRef.current = true;
      setBusy({ userId: profile.userId, action: type });
      try {
        const response = await likesApi.act(profile.userId, type);
        const data = response.data || {};
        setProfiles((current) => current.filter((item) => item.userId !== profile.userId));
        setSummary((current) =>
          current ? { ...current, available: Math.max(0, (current.available || 1) - 1) } : current
        );
        setMeta((current) =>
          current ? { ...current, total: Math.max(0, (current.total || 0) - 1) } : current
        );
        setSelected((current) => (current?.userId === profile.userId ? null : current));

        if (type === 'pass') {
          toast('Profile passed. We’ll show someone new.', { icon: '👋', duration: 2200 });
        } else if (data.match) {
          if (data.newMatch) {
            setCelebration({
              profile: data.profile || profile,
              conversationId: data.conversationId,
            });
          } else {
            toast.success(`You and ${profile.firstName} are already matched. Open Messages to continue.`);
          }
        } else {
          toast.success(`Like sent to ${profile.firstName}.`, { icon: '💛' });
        }

        refreshCounts();
        return true;
      } catch (error) {
        toast.error(apiErrorMessage(error));
        return false;
      } finally {
        actionLockRef.current = false;
        setBusy({ userId: null, action: '' });
      }
    },
    [refreshCounts]
  );

  const confirmBlock = async () => {
    if (!blockTarget) return;
    setBlocking(true);
    try {
      await blocksApi.block(blockTarget.userId, 'Blocked from discovery');
      setProfiles((current) => current.filter((item) => item.userId !== blockTarget.userId));
      setSummary((current) =>
        current ? { ...current, available: Math.max(0, (current.available || 1) - 1) } : current
      );
      setMeta((current) =>
        current ? { ...current, total: Math.max(0, (current.total || 0) - 1) } : current
      );
      toast.success(`${blockTarget.firstName} is blocked. They can no longer find or message you.`);
      setSelected(null);
      setBlockTarget(null);
      refreshCounts();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBlocking(false);
    }
  };

  const refreshDiscovery = () => reload(filters, filterKey);
  const retryRefill = () => {
    setLoadMoreError('');
    loadMore();
  };
  const resetFilters = () => setFilters({});
  const firstName = user?.profile?.firstName;
  const awaitingMore =
    !profiles.length &&
    !loading &&
    !loadMoreError &&
    feedKey === filterKey &&
    (loadingMore || Boolean(meta?.hasMore));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Curated for you"
        title={firstName ? `${firstName}, meet someone intentional.` : 'Discover someone intentional.'}
        description="Profiles are ranked around the preferences you set, with a transparent compatibility guide. Take your time and read beyond the first photo."
        actions={
          <>
            <Button
              variant="outline"
              icon={SlidersHorizontal}
              onClick={() => setFiltersOpen(true)}
              className="relative"
            >
              Filters
              {filterCount ? (
                <span className="ml-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-royal-600 px-1 text-[9px] font-bold text-white">
                  {filterCount}
                </span>
              ) : null}
            </Button>
            <Button
              variant="ghost"
              icon={RefreshCw}
              onClick={refreshDiscovery}
              loading={loading}
              aria-label="Refresh discovery"
            >
              Refresh
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="relative overflow-hidden rounded-3xl bg-ink p-4 text-white shadow-card sm:p-5">
          <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full border border-white/10" />
          <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">
            <Compass size={13} className="text-gold-300" /> Available to discover
          </div>
          <p className="mt-2 font-display text-3xl font-semibold">{summary?.available ?? '—'}</p>
          <p className="mt-1 text-[10px] leading-relaxed text-white/45">
            {filterCount
              ? `${pluralize(filterCount, 'filter')} applied. ${meta?.total ?? '—'} profiles fit right now.`
              : `${meta?.total ?? '—'} match your saved preferences right now.`}
          </p>
        </div>

        <div className="rounded-3xl border border-gold-500/20 bg-gradient-to-br from-gold-50 to-white p-4 shadow-card sm:p-5">
          <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.18em] text-gold-700">
            <Zap size={13} /> Want more visibility?
          </div>
          <p className="mt-2 font-display text-xl font-semibold leading-tight text-ink">
            {user?.membership?.plan === 'free' ? 'Gold members are seen sooner.' : 'Your membership is working for you.'}
          </p>
          <Link
            to="/membership"
            className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-gold-700 hover:underline"
          >
            {user?.membership?.plan === 'free' ? 'Explore membership' : 'Manage membership'}
            <Crown size={11} />
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-ink/[0.05] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-600" />
          <p className="text-[11px] leading-relaxed text-ink/50">
            Email addresses stay private. Compatibility is a guide based on your preferences — never a guarantee
            about a relationship.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-royal-600 hover:underline"
        >
          <Sparkles size={11} /> Refine who you see
        </button>
      </div>

      {loading ? (
        <DeckStage>
          <DeckSkeleton />
        </DeckStage>
      ) : profiles.length ? (
        <DeckStage>
          <SwipeDeck
            profiles={profiles}
            busy={busy}
            onAct={act}
            onOpen={setSelected}
            loadingMore={loadingMore}
            refillError={loadMoreError}
            onRetryRefill={retryRefill}
            remaining={meta?.total}
            hotkeysEnabled={!filtersOpen && !selected && !reportTarget && !blockTarget && !celebration}
          />
        </DeckStage>
      ) : awaitingMore ? (
        <DeckStage>
          <DeckSkeleton />
        </DeckStage>
      ) : loadMoreError ? (
        <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
          <EmptyState
            icon={RefreshCw}
            tone="royal"
            title="We couldn’t load more profiles"
            description={loadMoreError}
            action={
              <Button variant="primary" icon={RefreshCw} onClick={retryRefill}>
                Try again
              </Button>
            }
            secondaryAction={
              <Button variant="outline" icon={SlidersHorizontal} onClick={() => setFiltersOpen(true)}>
                Adjust filters
              </Button>
            }
          />
        </div>
      ) : (
        <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
          <EmptyState
            icon={filterCount ? SlidersHorizontal : Compass}
            tone={filterCount ? 'royal' : 'gold'}
            title={filterCount ? 'No one matches those filters yet' : 'You’re all caught up'}
            description={
              filterCount
                ? 'Try widening the age range, removing a city, or choosing fewer shared interests. Your saved preferences are always the fallback.'
                : 'You have swiped through everyone in this selection for now. Adjust your preferences, check back later, or refresh to look again.'
            }
            action={
              filterCount ? (
                <Button variant="primary" icon={SlidersHorizontal} onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button variant="primary" icon={RefreshCw} onClick={refreshDiscovery}>
                  Refresh discovery
                </Button>
              )
            }
            secondaryAction={
              <Button variant="outline" onClick={() => setFiltersOpen(true)} icon={SlidersHorizontal}>
                Adjust filters
              </Button>
            }
          />
        </div>
      )}

      <DiscoveryFilters
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onApply={(next) => {
          setFilters(next);
          toast.success(activeFilterCount(next) ? 'Discovery filters applied.' : 'Showing your saved preferences.');
        }}
      />

      <ProfileDetailsModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        profile={selected}
        busy={busy.userId === selected?.userId ? busy.action : ''}
        disabled={Boolean(busy.userId)}
        onLike={(profile) => act(profile, 'like')}
        onPass={(profile) => act(profile, 'pass')}
        onReport={(profile) => setReportTarget(profile)}
        onBlock={(profile) => setBlockTarget(profile)}
      />

      <ReportModal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        profile={reportTarget}
      />

      <ConfirmDialog
        open={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        onConfirm={confirmBlock}
        loading={blocking}
        title={`Block ${blockTarget?.firstName || 'this member'}?`}
        description="They will no longer find your profile, message you or appear in your discovery. You can unblock them later in Settings."
        confirmLabel="Block member"
      />

      <MatchCelebration
        open={Boolean(celebration)}
        profile={celebration?.profile}
        conversationId={celebration?.conversationId}
        onClose={() => setCelebration(null)}
      />
    </div>
  );
}

function DeckStage({ children }) {
  return (
    <div className="relative overflow-hidden rounded-[34px] border border-ink/[0.06] bg-gradient-to-b from-royal-50/70 via-white to-gold-50/60 px-3 pb-6 pt-6 shadow-card sm:px-8 sm:pb-8 sm:pt-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 top-8 h-56 w-56 rounded-full bg-royal-100/50 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 bottom-0 h-60 w-60 rounded-full bg-gold-100/60 blur-3xl"
      />
      <div className="relative">{children}</div>
    </div>
  );
}
