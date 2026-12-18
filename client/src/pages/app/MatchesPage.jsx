import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Eye,
  HeartHandshake,
  MessageCircle,
  MoreHorizontal,
  RefreshCw,
  ShieldOff,
  Sparkles,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Avatar from '../../components/ui/Avatar';
import Badge, { PlanBadge } from '../../components/ui/Badge';
import Dropdown, { DropdownItem } from '../../components/ui/Dropdown';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { ListSkeleton } from '../../components/ui/Skeleton';
import CompatibilityRing from '../../components/profile/CompatibilityRing';
import ProfileDetailsModal from '../../components/profile/ProfileDetailsModal';
import ReportModal from '../../components/profile/ReportModal';
import SectionNav from '../../components/layout/SectionNav';
import { matchSections } from '../../components/layout/navigation';
import { blocksApi, matchesApi } from '../../api';
import { assetUrl } from '../../api/client';
import { useAppData } from '../../context/AppDataContext';
import { useSocket } from '../../context/SocketContext';
import { apiErrorMessage } from '../../utils/errors';
import { formatRelative, pluralize } from '../../utils/format';
import { cn } from '../../utils/cn';

export default function MatchesPage() {
  const navigate = useNavigate();
  const { counts, refreshCounts } = useAppData();
  const { socket } = useSocket();
  const [matches, setMatches] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [pendingUnmatch, setPendingUnmatch] = useState(null);
  const [unmatching, setUnmatching] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blocking, setBlocking] = useState(false);

  const load = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    try {
      const data = await matchesApi.list();
      setMatches(data.matches || []);
      setMeta(data.meta || null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  useEffect(() => {
    const handler = () => load(false);
    window.addEventListener('ekora:match-created', handler);
    window.addEventListener('ekora:relationship-removed', handler);
    if (socket) {
      socket.on('match:new', handler);
      socket.on('relationship:removed', handler);
    }
    return () => {
      window.removeEventListener('ekora:match-created', handler);
      window.removeEventListener('ekora:relationship-removed', handler);
      if (socket) {
        socket.off('match:new', handler);
        socket.off('relationship:removed', handler);
      }
    };
  }, [load, socket]);

  const unmatch = async () => {
    if (!pendingUnmatch) return;
    setUnmatching(true);
    try {
      const response = await matchesApi.unmatch(pendingUnmatch.id);
      setMatches((current) => current.filter((item) => item.id !== pendingUnmatch.id));
      toast.success(response.message || 'Match removed.');
      setPendingUnmatch(null);
      setSelected(null);
      refreshCounts();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setUnmatching(false);
    }
  };

  const confirmBlock = async () => {
    if (!blockTarget) return;
    setBlocking(true);
    try {
      await blocksApi.block(blockTarget.userId, 'Blocked from matches');
      setMatches((current) => current.filter((item) => item.profile.userId !== blockTarget.userId));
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

  const newMatches = matches.filter((match) => match.isNew);
  const openMessage = (match) => {
    if (match?.conversationId) navigate(`/messages/${match.conversationId}`);
    else navigate('/messages');
  };

  return (
    <div className="space-y-6">
      <SectionNav items={matchSections} label="Matches sections" />

      <PageHeader
        eyebrow="Mutual connections"
        title="Your matches"
        description="These are people who chose you back. A thoughtful message is often better than a perfect opening line."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={() => load(true)} loading={loading}>
            Refresh
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-5">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-ink/35">Active matches</p>
          <p className="mt-2 font-display text-3xl font-semibold text-ink">{meta?.total ?? matches.length}</p>
          <p className="mt-1 text-[10px] text-ink/45">Every match is a two-way connection.</p>
        </div>
        <div className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-5">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-ink/35">New this visit</p>
          <p className="mt-2 font-display text-3xl font-semibold text-royal-600">{newMatches.length || meta?.newMatches || 0}</p>
          <p className="mt-1 text-[10px] text-ink/45">Say hello while the connection is fresh.</p>
        </div>
        <div className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-5">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-ink/35">Unread messages</p>
          <p className="mt-2 font-display text-3xl font-semibold text-ink">{counts.messages}</p>
          <Link to="/messages" className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-royal-600 hover:underline">
            Open messages <MessageCircle size={11} />
          </Link>
        </div>
      </div>

      {loading ? (
        <ListSkeleton rows={4} />
      ) : matches.length ? (
        <>
          {newMatches.length ? (
            <section className="rounded-3xl border border-royal-100 bg-royal-50/40 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="eyebrow text-royal-600">Fresh connections</p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-ink">Someone chose you back.</h2>
                </div>
                <Sparkles size={20} className="text-gold-500" />
              </div>
              <div className="no-scrollbar mt-4 flex gap-4 overflow-x-auto pb-1">
                {newMatches.map((match) => (
                  <button
                    key={match.id}
                    type="button"
                    onClick={() => openMessage(match)}
                    className="group flex w-20 shrink-0 flex-col items-center gap-2 text-center"
                  >
                    <span className="relative">
                      <Avatar src={match.profile.photo} name={match.profile.firstName} size={64} ring />
                      <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-royal-50 bg-gold-400 text-ink">
                        <HeartHandshake size={12} />
                      </span>
                    </span>
                    <span className="w-full truncate text-[10px] font-bold text-ink group-hover:text-royal-600">
                      {match.profile.firstName}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {matches.map((match) => {
              const profile = match.profile;
              return (
                <article
                  key={match.id}
                  className="group overflow-hidden rounded-3xl border border-ink/[0.06] bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-soft"
                >
                  <button
                    type="button"
                    onClick={() => setSelected(profile)}
                    className="relative block aspect-[16/10] w-full overflow-hidden bg-ink text-left"
                  >
                    {profile.photo ? (
                      <img
                        src={assetUrl(profile.photo)}
                        alt={`${profile.firstName}'s profile`}
                        className="h-full w-full object-cover object-top transition duration-700 group-hover:scale-[1.03]"
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : null}
                    <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-transparent" />
                    <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      {match.isNew ? (
                        <Badge tone="gold" size="sm">
                          New match
                        </Badge>
                      ) : null}
                      {profile.isOnline ? (
                        <Badge tone="success" size="sm" dot>
                          Online
                        </Badge>
                      ) : null}
                    </span>
                    {profile.membershipTier ? (
                      <span className="absolute right-3 top-3">
                        <PlanBadge tier={profile.membershipTier} size="sm" />
                      </span>
                    ) : null}
                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
                      <span className="min-w-0">
                        <span className="flex items-baseline gap-2">
                          <span className="truncate font-display text-2xl font-semibold text-white">
                            {profile.firstName}
                          </span>
                          <span className="font-display text-lg text-white/65">{profile.age}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-[10px] font-semibold text-white/60">
                          {[profile.city, profile.state].filter(Boolean).join(', ')} · Matched{' '}
                          {formatRelative(match.matchedAt)}
                        </span>
                      </span>
                      {profile.compatibility ? (
                        <CompatibilityRing score={profile.compatibility.score} size={48} strokeWidth={4} dark />
                      ) : null}
                    </span>
                  </button>

                  <div className="flex items-center gap-2 p-3">
                    <Button
                      variant="primary"
                      size="sm"
                      icon={MessageCircle}
                      onClick={() => openMessage(match)}
                      className="flex-1"
                    >
                      Message
                    </Button>
                    <Button variant="outline" size="sm" icon={Eye} onClick={() => setSelected(profile)}>
                      Profile
                    </Button>
                    <Dropdown
                      trigger={
                        <button
                          type="button"
                          className="icon-btn h-9 w-9 shrink-0 text-ink/35"
                          aria-label={`More options for ${profile.firstName}`}
                        >
                          <MoreHorizontal size={17} />
                        </button>
                      }
                      menuClassName="w-52"
                    >
                      <DropdownItem icon={Eye} onClick={() => setSelected(profile)}>
                        View full profile
                      </DropdownItem>
                      <DropdownItem icon={ShieldOff} onClick={() => setBlockTarget(profile)}>
                        Block member
                      </DropdownItem>
                      <DropdownItem icon={Trash2} tone="danger" onClick={() => setPendingUnmatch(match)}>
                        Unmatch
                      </DropdownItem>
                    </Dropdown>
                  </div>

                  {match.unreadCount > 0 ? (
                    <div className="border-t border-royal-100 bg-royal-50/60 px-4 py-2 text-[10px] font-bold text-royal-700">
                      {pluralize(match.unreadCount, 'unread message')} waiting
                    </div>
                  ) : match.lastMessageAt ? (
                    <div className="border-t border-ink/[0.04] px-4 py-2 text-[10px] font-medium text-ink/35">
                      Last activity {formatRelative(match.lastMessageAt)}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
          <EmptyState
            icon={HeartHandshake}
            tone="rose"
            title="No matches yet — and that’s okay"
            description="When someone you like also likes you back, the connection will appear here. Keep showing up as yourself."
            action={
              <Button variant="primary" onClick={() => navigate('/discover')}>
                Discover people
              </Button>
            }
            secondaryAction={
              <Button variant="outline" onClick={() => navigate('/likes')}>
                See your likes
              </Button>
            }
          />
        </div>
      )}

      <ProfileDetailsModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        profile={selected}
        showActions={false}
        onMessage={() => {
          const match = matches.find((item) => item.profile.userId === selected?.userId);
          openMessage(match);
        }}
        onReport={(profile) => setReportTarget(profile)}
        onBlock={(profile) => setBlockTarget(profile)}
      />

      <ReportModal open={Boolean(reportTarget)} onClose={() => setReportTarget(null)} profile={reportTarget} />

      <ConfirmDialog
        open={Boolean(pendingUnmatch)}
        onClose={() => setPendingUnmatch(null)}
        onConfirm={unmatch}
        loading={unmatching}
        title={`Unmatch ${pendingUnmatch?.profile?.firstName || 'this member'}?`}
        description="The conversation will close and neither of you will appear in the other’s discovery. This cannot be undone."
        confirmLabel="Unmatch"
      />

      <ConfirmDialog
        open={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        onConfirm={confirmBlock}
        loading={blocking}
        title={`Block ${blockTarget?.firstName || 'this member'}?`}
        description="Blocking also ends the match and closes your conversation. You can unblock them later in Settings."
        confirmLabel="Block member"
      />
    </div>
  );
}
