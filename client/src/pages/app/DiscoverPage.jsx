import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  Compass,
  Crown,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { ProfileGridSkeleton } from '../../components/ui/Skeleton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DiscoveryCard from '../../components/profile/DiscoveryCard';
import DiscoveryFilters, { activeFilterCount } from '../../components/profile/DiscoveryFilters';
import ProfileDetailsModal from '../../components/profile/ProfileDetailsModal';
import ReportModal from '../../components/profile/ReportModal';
import MatchCelebration from '../../components/profile/MatchCelebration';
import StoriesTray from '../../components/stories/StoriesTray';
import { blocksApi, discoveryApi, likesApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { MEMBER_PAGE_SIZE } from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { pluralize } from '../../utils/format';

export default function DiscoverPage() {
  const { user } = useAuth();
  const { counts, setCounts, refreshCounts } = useAppData();
  const [profiles, setProfiles] = useState([]);
  const [meta, setMeta] = useState(null);
  const [filters, setFilters] = useState({});
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState({ userId: null, action: '' });
  const [celebration, setCelebration] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blocking, setBlocking] = useState(false);

  const filterCount = activeFilterCount(filters);
  const filterKey = useMemo(() => JSON.stringify(filters), [filters]);

  const fetchFeed = useCallback(async (pageNumber, append, activeFilters) => {
    const params = { page: pageNumber, limit: MEMBER_PAGE_SIZE };
    Object.entries(activeFilters).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        if (value.length) params[key] = value.join(',');
      } else if (value !== '' && value !== null && value !== undefined) {
        params[key] = value;
      }
    });
    const data = await discoveryApi.feed(params);
    setMeta(data.meta || null);
    setProfiles((current) => {
      if (!append) return data.profiles || [];
      const existing = new Set(current.map((profile) => profile.userId));
      return [...current, ...(data.profiles || []).filter((profile) => !existing.has(profile.userId))];
    });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchFeed(1, false, filters)
      .catch((error) => {
        if (active) toast.error(apiErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filterKey, fetchFeed]);

  useEffect(() => {
    discoveryApi
      .summary()
      .then((data) => setSummary(data))
      .catch(() => setSummary(null));
  }, []);

  const loadMore = async () => {
    if (!meta?.hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      await fetchFeed((meta.page || 1) + 1, true, filters);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoadingMore(false);
    }
  };

  const act = async (profile, type) => {
    if (!profile?.userId || busy.userId) return;
    setBusy({ userId: profile.userId, action: type });
    try {
      const response = await likesApi.act(profile.userId, type);
      const data = response.data || {};
      setProfiles((current) => current.filter((item) => item.userId !== profile.userId));
      setSummary((current) =>
        current ? { ...current, available: Math.max(0, (current.available || 1) - 1) } : current
      );
      if (data.superLikesRemaining !== undefined) {
        setCounts((current) => ({ ...current, superLikesRemaining: data.superLikesRemaining }));
      }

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
      } else if (type === 'superlike') {
        toast.success(`Super Like sent to ${profile.firstName}. You’ll stand out in their likes.`, {
          icon: '⭐',
        });
      } else {
        toast.success(`Like sent to ${profile.firstName}.`, { icon: '💛' });
      }

      if (selected?.userId === profile.userId) setSelected(null);
      refreshCounts();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy({ userId: null, action: '' });
    }
  };

  const confirmBlock = async () => {
    if (!blockTarget) return;
    setBlocking(true);
    try {
      await blocksApi.block(blockTarget.userId, 'Blocked from discovery');
      setProfiles((current) => current.filter((item) => item.userId !== blockTarget.userId));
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

  const resetFilters = () => setFilters({});
  const firstName = user?.profile?.firstName;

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
              onClick={() => {
                setLoading(true);
                fetchFeed(1, false, filters)
                  .catch((error) => toast.error(apiErrorMessage(error)))
                  .finally(() => setLoading(false));
              }}
              aria-label="Refresh discovery"
            >
              Refresh
            </Button>
          </>
        }
      />

      <StoriesTray hideHeader />

      <div className="grid gap-3 sm:grid-cols-3">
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

        <div className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-5">
          <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.18em] text-ink/35">
            <Star size={13} className="text-gold-500" /> Super Likes left
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-ink">{counts.superLikesRemaining}</p>
          <p className="mt-1 text-[10px] leading-relaxed text-ink/45">
            Refreshes daily. Super Likes put you at the top of someone’s likes.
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
            Phone numbers stay private. Compatibility is a guide based on your preferences — never a guarantee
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
        <ProfileGridSkeleton count={6} />
      ) : profiles.length ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {profiles.map((profile) => (
                <DiscoveryCard
                  key={profile.userId}
                  profile={profile}
                  busy={busy.userId === profile.userId ? busy.action : ''}
                  disabled={Boolean(busy.userId) && busy.userId !== profile.userId}
                  onOpen={setSelected}
                  onPass={(item) => act(item, 'pass')}
                  onLike={(item) => act(item, 'like')}
                  onSuperLike={(item) => act(item, 'superlike')}
                />
              ))}
            </AnimatePresence>
          </div>

          <div className="flex flex-col items-center gap-3 pt-1">
            {meta?.hasMore ? (
              <Button variant="outline" onClick={loadMore} loading={loadingMore}>
                Show more profiles
              </Button>
            ) : (
              <p className="text-[11px] font-medium text-ink/35">
                You’ve reached the end of this selection. New members join every day.
              </p>
            )}
            {meta?.total ? (
              <p className="text-[10px] text-ink/30">
                Showing {profiles.length} of {meta.total} profiles that match this feed.
              </p>
            ) : null}
          </div>
        </>
      ) : (
        <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
          <EmptyState
            icon={filterCount ? SlidersHorizontal : Compass}
            tone={filterCount ? 'royal' : 'gold'}
            title={filterCount ? 'No one matches those filters yet' : 'You’re all caught up'}
            description={
              filterCount
                ? 'Try widening the age range, removing a city, or choosing fewer shared interests. Your saved preferences are always the fallback.'
                : 'You have seen everyone in this selection for now. Adjust your preferences, check back later, or refresh to look again.'
            }
            action={
              filterCount ? (
                <Button variant="primary" icon={SlidersHorizontal} onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button
                  variant="primary"
                  icon={RefreshCw}
                  onClick={() => {
                    setLoading(true);
                    fetchFeed(1, false, filters)
                      .catch((error) => toast.error(apiErrorMessage(error)))
                      .finally(() => setLoading(false));
                  }}
                >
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
        onSuperLike={(profile) => act(profile, 'superlike')}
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
