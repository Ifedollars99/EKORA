import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Inbox,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import Tabs from '../../components/ui/Tabs';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import CommunityCard from '../../components/communities/CommunityCard';
import { CommunityAvatar, VisibilityBadge } from '../../components/communities/CommunityBadges';
import SectionNav from '../../components/layout/SectionNav';
import { matchSections } from '../../components/layout/navigation';
import { communitiesApi } from '../../api';
import { assetUrl } from '../../api/client';
import { useAppData } from '../../context/AppDataContext';
import { COMMUNITY_CATEGORIES, communityCategoryLabel } from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { formatRelative, pluralize } from '../../utils/format';
import { cn } from '../../utils/cn';

const tabs = [
  { value: 'discover', label: 'Explore', icon: Search },
  { value: 'mine', label: 'My communities', icon: UsersRound },
  { value: 'invitations', label: 'Invitations', icon: Inbox },
];

function CommunityCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[26px] border border-ink/[0.06] bg-white">
      <Skeleton className="h-40 w-full rounded-none" />
      <div className="space-y-3 p-5">
        <Skeleton className="h-10 w-10 rounded-full" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-8 w-full rounded-full" />
      </div>
    </div>
  );
}

function InvitationCard({ invitation, onAccept, onDecline, responding }) {
  const community = invitation.community;
  return (
    <article className="overflow-hidden rounded-3xl border border-gold-500/20 bg-white shadow-card">
      <div className="relative h-28 overflow-hidden bg-gradient-to-br from-ink via-ink-800 to-royal-900">
        {community.cover?.url ? (
          <img src={assetUrl(community.cover.url)} alt="" className="h-full w-full object-cover opacity-70" />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 to-transparent" />
        <div className="absolute inset-x-4 bottom-3 flex items-center gap-2 text-white/80">
          <Lock size={13} className="text-gold-300" />
          <span className="text-[10px] font-bold uppercase tracking-[0.14em]">
            Private invitation
          </span>
        </div>
      </div>
      <div className="p-5">
        <div className="flex items-start gap-3">
          <CommunityAvatar community={community} size="lg" />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-xl font-semibold leading-tight text-ink">{community.name}</h3>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-ink/35">
              {communityCategoryLabel(community.category)} · {community.memberCount} members
            </p>
          </div>
          <Badge tone="gold" size="sm">Invited</Badge>
        </div>
        {invitation.message ? (
          <blockquote className="mt-4 rounded-2xl bg-gold-50/70 px-4 py-3 text-[12px] leading-relaxed text-ink/65">
            “{invitation.message}”
          </blockquote>
        ) : null}
        <div className="mt-3 flex items-center gap-2 text-[10px] text-ink/40">
          <Avatar src={invitation.inviter?.photo} name={invitation.inviter?.firstName} size="xs" />
          <span>
            Invited by <strong className="text-ink/60">{invitation.inviter?.firstName || 'an EKORA member'}</strong> ·{' '}
            {formatRelative(invitation.createdAt)}
          </span>
        </div>
        <div className="mt-5 flex gap-2">
          <Button
            variant="gold"
            className="flex-1"
            icon={Check}
            loading={responding === invitation.id}
            onClick={() => onAccept(invitation)}
          >
            Accept
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onDecline(invitation)}
            disabled={responding === invitation.id}
          >
            Decline
          </Button>
        </div>
      </div>
    </article>
  );
}

export default function CommunitiesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { counts, refreshCounts } = useAppData();
  const initialTab = searchParams.get('tab') === 'invitations' ? 'invitations' : 'discover';
  const [tab, setTab] = useState(initialTab);
  const [discover, setDiscover] = useState({ communities: [], meta: { total: 0 } });
  const [mine, setMine] = useState({ communities: [], meta: { total: 0 } });
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mineLoading, setMineLoading] = useState(true);
  const [invitationsLoading, setInvitationsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [joiningId, setJoiningId] = useState(null);
  const [joinTarget, setJoinTarget] = useState(null);
  const [requestNote, setRequestNote] = useState('');
  const [requestSending, setRequestSending] = useState(false);
  const [responding, setResponding] = useState(null);

  useEffect(() => {
    if (searchParams.get('tab') === 'invitations') setTab('invitations');
  }, [searchParams]);

  const setActiveTab = (value) => {
    setTab(value);
    const next = new URLSearchParams(searchParams);
    if (value === 'invitations') next.set('tab', 'invitations');
    else next.delete('tab');
    setSearchParams(next, { replace: true });
  };

  const loadDiscover = useCallback(async () => {
    setLoading(true);
    try {
      const data = await communitiesApi.list({ q: search.trim() || undefined, category: category || undefined, limit: 24 });
      setDiscover(data);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [search, category]);

  const loadMine = useCallback(async () => {
    setMineLoading(true);
    try {
      const data = await communitiesApi.mine({ limit: 24 });
      setMine(data);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setMineLoading(false);
    }
  }, []);

  const loadInvitations = useCallback(async () => {
    setInvitationsLoading(true);
    try {
      const data = await communitiesApi.invitations();
      setInvitations(data.invitations || []);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setInvitationsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadDiscover, 260);
    return () => window.clearTimeout(timer);
  }, [loadDiscover]);

  useEffect(() => {
    loadMine();
    loadInvitations();
  }, [loadMine, loadInvitations]);

  useEffect(() => {
    const onInvitation = () => {
      loadInvitations();
      loadMine();
    };
    const onMembership = () => {
      loadMine();
      loadDiscover();
    };
    window.addEventListener('ekora:community-invitation', onInvitation);
    window.addEventListener('ekora:community-membership', onMembership);
    return () => {
      window.removeEventListener('ekora:community-invitation', onInvitation);
      window.removeEventListener('ekora:community-membership', onMembership);
    };
  }, [loadInvitations, loadMine, loadDiscover]);

  const refreshAfterMembership = async () => {
    await Promise.all([loadMine(), loadDiscover(), loadInvitations(), refreshCounts()]);
  };

  const joinNow = async (community, message) => {
    setJoiningId(community.id);
    try {
      const data = await communitiesApi.join(community.id, message);
      if (data.status === 'requested') {
        toast.success('Your request was sent to the community team.');
        setJoinTarget(null);
        setRequestNote('');
        await refreshAfterMembership();
        return;
      }
      toast.success('Welcome to the community.');
      setJoinTarget(null);
      setRequestNote('');
      await refreshAfterMembership();
      navigate(`/communities/${community.id}`);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setJoiningId(null);
      setRequestSending(false);
    }
  };

  const handleJoinClick = (community) => {
    if (community.visibility === 'private') {
      setJoinTarget(community);
      setRequestNote('');
      return;
    }
    joinNow(community);
  };

  const acceptInvitation = async (invitation) => {
    setResponding(invitation.id);
    try {
      const data = await communitiesApi.respondInvitation(invitation.id, 'accept');
      toast.success(`You joined ${invitation.community.name}.`);
      await refreshAfterMembership();
      if (data?.community?.id) navigate(`/communities/${data.community.id}`);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setResponding(null);
    }
  };

  const declineInvitation = async (invitation) => {
    setResponding(invitation.id);
    try {
      await communitiesApi.respondInvitation(invitation.id, 'decline');
      toast.success('Invitation declined.');
      await loadInvitations();
      refreshCounts();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setResponding(null);
    }
  };

  const actionFor = (community) => {
    if (community.isMember) {
      return (
        <Button variant="dark" size="sm" iconRight={ArrowRight} onClick={() => navigate(`/communities/${community.id}`)}>
          Open
        </Button>
      );
    }
    if (community.invitation) {
      return (
        <Button
          variant="gold"
          size="sm"
          icon={Check}
          loading={responding === community.invitation.id}
          onClick={() => acceptInvitation(community.invitation)}
        >
          Accept
        </Button>
      );
    }
    if (community.hasPendingRequest) {
      return (
        <span className="rounded-full bg-ink/[0.05] px-3 py-2 text-[10px] font-bold text-ink/40">
          Request pending
        </span>
      );
    }
    return (
      <Button
        variant={community.visibility === 'private' ? 'outline' : 'primary'}
        size="sm"
        icon={community.visibility === 'private' ? Lock : UsersRound}
        loading={joiningId === community.id}
        onClick={() => handleJoinClick(community)}
      >
        {community.visibility === 'private' ? 'Request' : 'Join'}
      </Button>
    );
  };

  const filteredMine = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return mine.communities;
    return mine.communities.filter((community) =>
      [community.name, community.description, communityCategoryLabel(community.category)]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [mine.communities, search]);

  const currentCommunities = tab === 'mine' ? filteredMine : discover.communities;
  const currentLoading = tab === 'mine' ? mineLoading : loading;
  const invitationCount = invitations.length || counts.communityInvitations || 0;

  return (
    <div className="space-y-5">
      <SectionNav items={matchSections} label="Matches sections" />

      <section className="relative overflow-hidden rounded-[32px] bg-ink px-5 py-7 text-white shadow-[0_30px_80px_-45px_rgba(11,27,51,0.8)] sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full border border-gold-400/20" />
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full bg-gold-500/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-royal-500/20 blur-3xl" />
        <div className="relative grid gap-7 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-gold-300">
              <ShieldCheck size={14} /> Private spaces · Real belonging
            </p>
            <h1 className="mt-3 max-w-2xl font-display text-[34px] font-semibold leading-[1.05] tracking-tight sm:text-[48px]">
              Find your people.
              <span className="block text-gold-300">Keep the conversation close.</span>
            </h1>
            <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-white/55 sm:text-sm">
              Interest-based circles with their own group chat, members and rules. Nothing here is posted to a public
              feed — every conversation stays inside its community.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button variant="gold" icon={Plus} onClick={() => navigate('/communities/new')}>
                Create a community
              </Button>
              <Button
                variant="outline"
                className="border-white/15 bg-white/[0.06] text-white hover:border-white/30 hover:bg-white/10"
                icon={UsersRound}
                onClick={() => setActiveTab('mine')}
              >
                My communities
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 rounded-3xl border border-white/10 bg-white/[0.055] p-3 backdrop-blur">
            <div className="rounded-2xl px-3 py-3">
              <p className="font-display text-2xl font-semibold text-gold-300">{mine.meta.total || counts.communityRequests ? mine.meta.total || 0 : 0}</p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-white/40">Joined</p>
            </div>
            <div className="rounded-2xl px-3 py-3">
              <p className="font-display text-2xl font-semibold text-white">{counts.communityUnread || 0}</p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-white/40">Unread</p>
            </div>
            <div className="rounded-2xl px-3 py-3">
              <p className="font-display text-2xl font-semibold text-white">{invitationCount}</p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-white/40">Invites</p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          tabs={tabs.map((item) => ({
            ...item,
            ...(item.value === 'mine' ? { count: mine.meta.total } : {}),
            ...(item.value === 'invitations' ? { count: invitationCount } : {}),
          }))}
          value={tab}
          onChange={setActiveTab}
        />
        <div className="relative w-full sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/30" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tab === 'mine' ? 'Search your communities' : 'Search by name, interest or city'}
            className="field py-3 pl-10 pr-10 text-xs"
            aria-label="Search communities"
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

      {tab !== 'invitations' ? (
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={cn(
              'shrink-0 rounded-full border px-3.5 py-2 text-[11px] font-bold transition',
              !category
                ? 'border-ink bg-ink text-white'
                : 'border-ink/[0.08] bg-white text-ink/50 hover:border-ink/20 hover:text-ink'
            )}
          >
            All circles
          </button>
          {COMMUNITY_CATEGORIES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setCategory(category === item.value ? '' : item.value)}
              className={cn(
                'shrink-0 rounded-full border px-3.5 py-2 text-[11px] font-bold transition',
                category === item.value
                  ? 'border-gold-500 bg-gold-50 text-gold-800'
                  : 'border-ink/[0.08] bg-white text-ink/50 hover:border-gold-400/50 hover:text-ink'
              )}
            >
              {item.short}
            </button>
          ))}
        </div>
      ) : null}

      {tab === 'invitations' ? (
        <div>
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-gold-500/20 bg-gold-50/60 px-4 py-3">
            <Sparkles size={16} className="mt-0.5 shrink-0 text-gold-600" />
            <p className="text-[11px] leading-relaxed text-gold-900/65">
              Invitations are personal. Accepting one opens that community’s private chat and member space only to you.
            </p>
          </div>
          {invitationsLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="rounded-3xl border border-ink/[0.06] bg-white p-5">
                  <Skeleton className="h-24 w-full rounded-2xl" />
                  <Skeleton className="mt-4 h-5 w-2/3" />
                  <Skeleton className="mt-2 h-3 w-4/5" />
                  <Skeleton className="mt-4 h-10 w-full rounded-full" />
                </div>
              ))}
            </div>
          ) : invitations.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {invitations.map((invitation) => (
                <InvitationCard
                  key={invitation.id}
                  invitation={invitation}
                  onAccept={acceptInvitation}
                  onDecline={declineInvitation}
                  responding={responding}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
              <EmptyState
                icon={Inbox}
                tone="gold"
                title="No invitations waiting"
                description="When a community invites you, their note and private space will appear here. You can also request to join a private circle from Discover."
                action={
                  <Button variant="outline" onClick={() => setActiveTab('discover')}>
                    Explore communities
                  </Button>
                }
              />
            </div>
          )}
        </div>
      ) : (
        <>
          {tab === 'discover' ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-ink/40">
                {discover.meta.total
                  ? `${pluralize(discover.meta.total, 'community', 'communities')} to explore`
                  : 'A quiet place to start'}
              </p>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-ink/35">
                <Lock size={12} className="text-gold-600" /> Chats and members stay inside each circle
              </div>
            </div>
          ) : null}

          {currentLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <CommunityCardSkeleton key={index} />
              ))}
            </div>
          ) : currentCommunities.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {currentCommunities.map((community) => (
                <CommunityCard key={community.id} community={community} action={actionFor(community)} />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
              <EmptyState
                icon={tab === 'mine' ? UsersRound : Search}
                tone={tab === 'mine' ? 'royal' : 'gold'}
                title={
                  search || category
                    ? 'No community matches that search'
                    : tab === 'mine'
                      ? 'Your first circle is waiting'
                      : 'Be the one who starts it'
                }
                description={
                  search || category
                    ? 'Try another interest, category or city. You can also create a community for something that is missing.'
                    : tab === 'mine'
                      ? 'Join a public circle or accept an invitation. You can also create a private space around an interest you care about.'
                      : 'Create a thoughtful space around your faith, work, food, books or anything that brings people together.'
                }
                action={
                  <Button
                    variant={tab === 'mine' ? 'primary' : 'gold'}
                    icon={Plus}
                    onClick={() => navigate('/communities/new')}
                  >
                    Create a community
                  </Button>
                }
                secondaryAction={
                  search || category ? (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSearch('');
                        setCategory('');
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : (
                    <Button variant="outline" onClick={() => setActiveTab(tab === 'mine' ? 'discover' : 'mine')}>
                      {tab === 'mine' ? 'Discover circles' : 'My communities'}
                    </Button>
                  )
                }
              />
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(joinTarget)}
        onClose={requestSending ? undefined : () => setJoinTarget(null)}
        title={joinTarget ? `Request to join ${joinTarget.name}` : 'Request to join'}
        description="A community moderator will review your request. Nothing in the community is visible until you are approved."
        size="md"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setJoinTarget(null)} disabled={requestSending}>
              Cancel
            </Button>
            <Button
              variant="gold"
              icon={Lock}
              loading={requestSending}
              onClick={() => {
                setRequestSending(true);
                joinNow(joinTarget, requestNote);
              }}
            >
              Send request
            </Button>
          </div>
        }
      >
        {joinTarget ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-mist px-4 py-3">
              <CommunityAvatar community={joinTarget} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{joinTarget.name}</p>
                <p className="mt-0.5 text-[10px] text-ink/40">
                  {communityCategoryLabel(joinTarget.category)} · {joinTarget.memberCount} members
                </p>
              </div>
              <VisibilityBadge visibility={joinTarget.visibility} className="ml-auto" />
            </div>
            <label className="label" htmlFor="join-note">A short note for the community team</label>
            <textarea
              id="join-note"
              value={requestNote}
              onChange={(event) => setRequestNote(event.target.value.slice(0, 500))}
              rows={4}
              placeholder="Tell them what draws you to this community…"
              className="field resize-none"
            />
            <p className="text-[10px] leading-relaxed text-ink/35">
              This note is only visible to the community owner, administrators and moderators.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
