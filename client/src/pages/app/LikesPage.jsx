import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  Heart,
  HeartHandshake,
  Inbox,
  RefreshCw,
  Send,
  ShieldOff,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Badge, { PlanBadge, VerifiedBadge } from '../../components/ui/Badge';
import Tabs from '../../components/ui/Tabs';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { ProfileGridSkeleton } from '../../components/ui/Skeleton';
import CompatibilityRing from '../../components/profile/CompatibilityRing';
import ProfileDetailsModal from '../../components/profile/ProfileDetailsModal';
import ReportModal from '../../components/profile/ReportModal';
import MatchCelebration from '../../components/profile/MatchCelebration';
import { blocksApi, likesApi } from '../../api';
import { assetUrl } from '../../api/client';
import { useAppData } from '../../context/AppDataContext';
import { apiErrorMessage } from '../../utils/errors';
import { formatRelative, getInitials, pluralize } from '../../utils/format';
import { cn } from '../../utils/cn';

export default function LikesPage() {
  const navigate = useNavigate();
  const { setCounts, refreshCounts } = useAppData();
  const [tab, setTab] = useState('received');
  const [received, setReceived] = useState([]);
  const [sent, setSent] = useState([]);
  const [receivedMeta, setReceivedMeta] = useState(null);
  const [sentMeta, setSentMeta] = useState(null);
  const [loadedSent, setLoadedSent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState({ userId: null, action: '' });
  const [celebration, setCelebration] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blocking, setBlocking] = useState(false);

  const loadReceived = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const data = await likesApi.received();
      setReceived(data.likes || []);
      setReceivedMeta(data.meta || null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  const loadSent = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const data = await likesApi.sent();
      setSent(data.likes || []);
      setSentMeta(data.meta || null);
      setLoadedSent(true);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReceived(true);
  }, [loadReceived]);

  useEffect(() => {
    if (tab === 'sent' && !loadedSent) loadSent(true);
  }, [tab, loadedSent, loadSent]);

  const refresh = () => {
    if (tab === 'received') loadReceived(true);
    else loadSent(true);
  };

  const act = async (profile, type) => {
    if (!profile?.userId || busy.userId) return;
    setBusy({ userId: profile.userId, action: type });
    try {
      const response = await likesApi.act(profile.userId, type);
      const data = response.data || {};
      if (data.superLikesRemaining !== undefined) {
        setCounts((current) => ({ ...current, superLikesRemaining: data.superLikesRemaining }));
      }
      if (type === 'pass') {
        setReceived((current) => current.filter((item) => item.profile.userId !== profile.userId));
        toast('Passed. They won’t appear in your likes again.', { icon: '👋' });
      } else if (data.match) {
        setReceived((current) => current.filter((item) => item.profile.userId !== profile.userId));
        if (data.newMatch) {
          setCelebration({ profile: data.profile || profile, conversationId: data.conversationId });
        } else {
          toast.success(`You and ${profile.firstName} are already matched.`);
        }
      } else {
        setReceived((current) =>
          current.map((item) =>
            item.profile.userId === profile.userId ? { ...item, viewerAction: type } : item
          )
        );
        toast.success(type === 'superlike' ? 'Super Like sent.' : 'Like sent.');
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
      await blocksApi.block(blockTarget.userId, 'Blocked from likes');
      setReceived((current) => current.filter((item) => item.profile.userId !== blockTarget.userId));
      setSent((current) => current.filter((item) => item.profile.userId !== blockTarget.userId));
      toast.success(`${blockTarget.firstName} is blocked.`);
      setSelected(null);
      setBlockTarget(null);
      refreshCounts();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBlocking(false);
    }
  };

  const items = tab === 'received' ? received : sent;
  const meta = tab === 'received' ? receivedMeta : sentMeta;

  const tabs = [
    {
      value: 'received',
      label: 'Received',
      icon: Inbox,
      count: receivedMeta?.total ?? received.length,
    },
    {
      value: 'sent',
      label: 'Sent',
      icon: Send,
      count: sentMeta?.total ?? sent.length,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Interest, both ways"
        title="Likes"
        description="See who has shown interest and revisit the likes you have sent. Mutual likes become matches you can message."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={refresh} loading={loading}>
            Refresh
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
        <div className="flex flex-wrap items-center gap-2">
          {tab === 'received' && receivedMeta?.newCount ? (
            <Badge tone="gold" size="sm" icon={Sparkles}>
              {receivedMeta.newCount} new
            </Badge>
          ) : null}
          {tab === 'received' && receivedMeta?.superLikeCount ? (
            <Badge tone="royal" size="sm" icon={Star}>
              {receivedMeta.superLikeCount} Super Like{receivedMeta.superLikeCount === 1 ? '' : 's'}
            </Badge>
          ) : null}
          {tab === 'sent' ? (
            <span className="text-[10px] font-medium text-ink/35">
              {meta?.total ? `${pluralize(meta.total, 'like')} sent` : 'No likes sent yet'}
            </span>
          ) : null}
        </div>
      </div>

      {tab === 'received' && receivedMeta?.note ? (
        <div className="rounded-2xl border border-gold-500/20 bg-gold-50/60 px-4 py-3 text-[11px] leading-relaxed text-gold-800/75">
          {receivedMeta.note}
        </div>
      ) : null}

      {loading ? (
        <ProfileGridSkeleton count={6} />
      ) : items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((like) => {
            const profile = like.profile;
            const alreadyLiked = Boolean(like.viewerAction);
            return (
              <article
                key={like.id}
                className="group overflow-hidden rounded-3xl border border-ink/[0.06] bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-soft"
              >
                <button
                  type="button"
                  onClick={() => setSelected(profile)}
                  className="relative block aspect-[4/5] w-full overflow-hidden bg-gradient-to-br from-ink-700 to-ink-950 text-left"
                >
                  {profile.photo ? (
                    <img
                      src={assetUrl(profile.photo)}
                      alt={`${profile.firstName}'s profile`}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  ) : (
                    <span className="absolute inset-0 grid place-items-center font-display text-5xl text-white/30">
                      {getInitials(profile.firstName)}
                    </span>
                  )}
                  <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-transparent" />
                  <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    {like.type === 'superlike' ? (
                      <Badge tone="gold" size="sm" icon={Star}>
                        Super Like
                      </Badge>
                    ) : (
                      <Badge tone="white" size="sm" icon={Heart}>
                        Liked you
                      </Badge>
                    )}
                    {like.isNew ? (
                      <Badge tone="royal" size="sm">
                        New
                      </Badge>
                    ) : null}
                  </span>
                  <span className="absolute right-3 top-3 flex flex-col items-end gap-1.5">
                    {profile.verification?.status === 'verified' ? <VerifiedBadge size="sm" /> : null}
                    {profile.membershipTier ? <PlanBadge tier={profile.membershipTier} size="sm" /> : null}
                  </span>
                  <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
                    <span className="min-w-0">
                      <span className="flex items-baseline gap-2">
                        <span className="truncate font-display text-2xl font-semibold text-white">
                          {profile.firstName}
                        </span>
                        <span className="font-display text-lg text-white/65">{profile.age}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] font-semibold text-white/60">
                        {[profile.city, profile.state].filter(Boolean).join(', ')}
                      </span>
                      <span className="mt-1 block text-[9px] font-medium uppercase tracking-wide text-white/35">
                        {like.type === 'superlike' ? 'Super Liked' : 'Liked'} {formatRelative(like.likedAt)}
                      </span>
                    </span>
                    {profile.compatibility ? (
                      <CompatibilityRing score={profile.compatibility.score} size={48} strokeWidth={4} dark />
                    ) : null}
                  </span>
                </button>

                <div className="space-y-2 p-3">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <p className="truncate text-[10px] font-semibold text-ink/45">
                      {profile.occupation || 'MMK member'}
                    </p>
                    {alreadyLiked ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-emerald-700">
                        <HeartHandshake size={11} /> {tab === 'sent' ? 'Waiting' : 'You liked them'}
                      </span>
                    ) : (
                      <span className="shrink-0 text-[9px] font-bold uppercase tracking-wide text-gold-600">
                        {profile.compatibility?.score ?? '—'}% guide
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    {tab === 'received' && !alreadyLiked ? (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          icon={Heart}
                          loading={busy.userId === profile.userId && busy.action === 'like'}
                          disabled={Boolean(busy.userId)}
                          onClick={() => act(profile, 'like')}
                          className="flex-1"
                        >
                          Like back
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          icon={X}
                          disabled={Boolean(busy.userId)}
                          onClick={() => act(profile, 'pass')}
                          className="px-3"
                          aria-label={`Pass on ${profile.firstName}`}
                        >
                          Pass
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Eye}
                        onClick={() => setSelected(profile)}
                        className="flex-1"
                      >
                        View full profile
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => setBlockTarget(profile)}
                      className="icon-btn h-9 w-9 shrink-0 text-ink/30 hover:text-red-600"
                      aria-label={`Block ${profile.firstName}`}
                    >
                      <ShieldOff size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
          <EmptyState
            icon={tab === 'received' ? Inbox : Send}
            tone={tab === 'received' ? 'rose' : 'royal'}
            title={tab === 'received' ? 'No likes waiting right now' : 'You haven’t sent any likes yet'}
            description={
              tab === 'received'
                ? 'When someone likes or Super Likes you, they will appear here. Keep your profile fresh and check back soon.'
                : 'Explore discovery and like the people who feel right. Your sent likes will be listed here.'
            }
            action={
              <Button variant="primary" onClick={() => navigate('/discover')}>
                Discover people
              </Button>
            }
          />
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-2xl bg-mist px-4 py-3">
        <HeartHandshake size={16} className="mt-0.5 shrink-0 text-royal-600" />
        <p className="text-[11px] leading-relaxed text-ink/50">
          A like is an invitation, not an obligation. You can pass, block or report anyone at any time —
          safety tools are available to every member.
        </p>
      </div>

      <ProfileDetailsModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        profile={selected}
        showActions={tab === 'received' && !selected?.viewerAction}
        allowSuperLike={false}
        busy={busy.userId === selected?.userId ? busy.action : ''}
        disabled={Boolean(busy.userId)}
        onLike={(profile) => act(profile, 'like')}
        onPass={(profile) => act(profile, 'pass')}
        onReport={(profile) => setReportTarget(profile)}
        onBlock={(profile) => setBlockTarget(profile)}
      />

      <ReportModal open={Boolean(reportTarget)} onClose={() => setReportTarget(null)} profile={reportTarget} />

      <ConfirmDialog
        open={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        onConfirm={confirmBlock}
        loading={blocking}
        title={`Block ${blockTarget?.firstName || 'this member'}?`}
        description="They will no longer find you or message you. Any existing likes between you will be removed."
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
