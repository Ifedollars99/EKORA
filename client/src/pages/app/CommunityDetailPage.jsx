import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  Crown,
  Flame,
  Gift,
  Info,
  Lock,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  UserPlus,
  UsersRound,
  VolumeX,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import Tabs from '../../components/ui/Tabs';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Dropdown, { DropdownItem } from '../../components/ui/Dropdown';
import { Skeleton } from '../../components/ui/Skeleton';
import CommunityChat from '../../components/communities/CommunityChat';
import CommunityInviteDialog from '../../components/communities/CommunityInviteDialog';
import CommunityMemberModal from '../../components/communities/CommunityMemberModal';
import CommunityCard from '../../components/communities/CommunityCard';
import CommunityGiftWall from '../../components/gifts/CommunityGiftWall';
import GiftComposer from '../../components/gifts/GiftComposer';
import CommunityStreakPanel, {
  CommunityStreakMini,
} from '../../components/communities/CommunityStreakPanel';
import {
  CommunityAvatar,
  RoleBadge,
  VisibilityBadge,
} from '../../components/communities/CommunityBadges';
import { communitiesApi } from '../../api';
import { assetUrl } from '../../api/client';
import { useAppData } from '../../context/AppDataContext';
import { useSocket } from '../../context/SocketContext';
import {
  COMMUNITY_ROLES,
  communityCategoryLabel,
  communityRoleLabel,
} from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { formatDate, formatRelative, pluralize } from '../../utils/format';
import { cn } from '../../utils/cn';

const roleFilters = [{ value: '', label: 'Everyone' }, ...COMMUNITY_ROLES.map((role) => ({
  value: role.value,
  label: role.label,
}))];

function HeroStat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-50 text-gold-700">
        <Icon size={15} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink">{value}</p>
        <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.13em] text-ink/40">{label}</p>
      </div>
    </div>
  );
}

function Feature({ icon: Icon, title, description }) {
  return (
    <div className="rounded-2xl border border-ink/[0.06] bg-white p-4">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-50 text-gold-700">
        <Icon size={16} />
      </span>
      <h3 className="mt-3 text-[13px] font-bold text-ink">{title}</h3>
      <p className="mt-1 text-[11px] leading-relaxed text-ink/45">{description}</p>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-56 rounded-[32px] sm:h-64" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Skeleton className="h-32 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    </div>
  );
}

export default function CommunityDetailPage() {
  const { communityId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshCounts } = useAppData();
  const { socket } = useSocket();

  const [community, setCommunity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [streakLoading, setStreakLoading] = useState(false);
  const streakRefreshTimer = useRef(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinNote, setJoinNote] = useState('');
  const [joining, setJoining] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [members, setMembers] = useState([]);
  const [memberMeta, setMemberMeta] = useState({ total: 0 });
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');
  const [memberRole, setMemberRole] = useState('');
  const [selectedMember, setSelectedMember] = useState(null);
  const [composerOpen, setComposerOpen] = useState(false);

  const rawTab = searchParams.get('tab');
  const tab = ['chat', 'members', 'streak', 'gifts', 'about'].includes(rawTab) ? rawTab : 'chat';
  const isMember = Boolean(community?.isMember);

  const changeTab = useCallback(
    (value) => {
      const next = new URLSearchParams(searchParams);
      if (value === 'chat') next.delete('tab');
      else next.set('tab', value);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const loadCommunity = useCallback(
    async (options = {}) => {
      const silent = options === true || options?.silent;
      if (!silent) setLoading(true);
      try {
        const data = await communitiesApi.detail(communityId);
        setCommunity(data.community);
        setLoadError('');
        refreshCounts();
        return data.community;
      } catch (error) {
        if (!silent) setLoadError(apiErrorMessage(error));
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [communityId, refreshCounts]
  );

  useEffect(() => {
    setCommunity(null);
    setLoadError('');
    loadCommunity();
  }, [loadCommunity]);

  const loadStreak = useCallback(
    async (options = {}) => {
      const silent = options === true || options?.silent;
      if (!silent) setStreakLoading(true);
      try {
        const streak = await communitiesApi.streak(communityId);
        setCommunity((current) => (current ? { ...current, streak } : current));
        return streak;
      } catch (error) {
        if (!silent) toast.error(apiErrorMessage(error));
        return null;
      } finally {
        if (!silent) setStreakLoading(false);
      }
    },
    [communityId]
  );

  useEffect(() => {
    if (!community?.id || !community.isMember || tab !== 'streak') return;
    loadStreak({ silent: true });
  }, [community?.id, community?.isMember, tab, loadStreak]);

  useEffect(() => {
    if (!socket || !community?.id || !community.isMember) return undefined;
    const onStreakUpdate = (payload) => {
      if (String(payload?.communityId) !== String(community.id)) return;
      // Several members may qualify around the same moment. Coalesce their
      // socket events into one private summary request instead of a request
      // per participant.
      if (streakRefreshTimer.current) return;
      streakRefreshTimer.current = window.setTimeout(() => {
        streakRefreshTimer.current = null;
        loadStreak({ silent: true });
      }, 1200);
    };
    socket.on('community:streak:updated', onStreakUpdate);
    return () => {
      socket.off('community:streak:updated', onStreakUpdate);
      if (streakRefreshTimer.current) {
        window.clearTimeout(streakRefreshTimer.current);
        streakRefreshTimer.current = null;
      }
    };
  }, [socket, community?.id, community?.isMember, loadStreak]);

  useEffect(() => {
    const onMembership = () => loadCommunity({ silent: true });
    window.addEventListener('ekora:community-membership', onMembership);
    return () => window.removeEventListener('ekora:community-membership', onMembership);
  }, [loadCommunity]);

  useEffect(() => {
    if (!community?.id || !community.isMember || tab !== 'members') return undefined;
    let alive = true;
    setMembersLoading(true);
    const timer = window.setTimeout(
      () => {
        communitiesApi
          .members(community.id, {
            q: memberQuery.trim() || undefined,
            role: memberRole || undefined,
            limit: 50,
          })
          .then((data) => {
            if (!alive) return;
            setMembers(data.members || []);
            setMemberMeta(data.meta || { total: 0 });
          })
          .catch((error) => {
            if (!alive) return;
            toast.error(apiErrorMessage(error));
          })
          .finally(() => {
            if (alive) setMembersLoading(false);
          });
      },
      memberQuery ? 260 : 0
    );
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [community?.id, community?.isMember, tab, memberQuery, memberRole]);

  const handleMembershipLost = useCallback(() => {
    toast('Your access to this community has ended.', { icon: '🔒' });
    refreshCounts();
    navigate('/communities', { replace: true });
  }, [navigate, refreshCounts]);

  const openJoin = () => {
    setJoinNote('');
    setJoinOpen(true);
  };

  const joinCommunity = async () => {
    if (!community?.id) return;
    setJoining(true);
    try {
      const data = await communitiesApi.join(
        community.id,
        community.visibility === 'private' ? joinNote.trim() : undefined
      );
      setJoinOpen(false);
      setJoinNote('');
      await refreshCounts();
      if (data?.community) setCommunity(data.community);
      if (data?.status === 'requested') {
        toast.success('Your request was sent to the community team.');
        return;
      }
      toast.success(`Welcome to ${community.name}.`);
      await loadCommunity({ silent: true });
      changeTab('chat');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setJoining(false);
    }
  };

  const acceptInvitation = async () => {
    const invitationId = community?.invitation?.id;
    if (!invitationId) return;
    setAccepting(true);
    try {
      const data = await communitiesApi.respondInvitation(invitationId, 'accept');
      toast.success(`You joined ${community.name}.`);
      await refreshCounts();
      if (data?.community) setCommunity(data.community);
      await loadCommunity({ silent: true });
      changeTab('chat');
    } catch (error) {
      toast.error(apiErrorMessage(error));
      loadCommunity({ silent: true });
    } finally {
      setAccepting(false);
    }
  };

  const leaveCommunity = async () => {
    if (!community?.id) return;
    setLeaving(true);
    try {
      await communitiesApi.leave(community.id);
      toast.success('You left the community.');
      setLeaveOpen(false);
      await refreshCounts();
      navigate('/communities');
    } catch (error) {
      toast.error(apiErrorMessage(error));
      setLeaveOpen(false);
    } finally {
      setLeaving(false);
    }
  };

  if (loading && !community) {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-4 w-32" />
        </div>
        <DetailSkeleton />
      </div>
    );
  }

  if (!community) {
    return (
      <div className="rounded-[32px] border border-ink/[0.06] bg-white shadow-card">
        <EmptyState
          icon={ShieldOff}
          tone="neutral"
          title="This community is not available"
          description={loadError || 'It may have been archived or you may no longer have permission to view it.'}
          action={
            <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/communities')}>
              Back to communities
            </Button>
          }
        />
      </div>
    );
  }

  const cover = community.cover?.url ? assetUrl(community.cover.url) : '';
  const categoryLabel = communityCategoryLabel(community.category);
  const location = [community.city, community.state].filter(Boolean).join(', ');
  const roleLabel = communityRoleLabel(community.role);
  const canInvite = Boolean(community.permissions?.canInvite);
  const canManage = Boolean(community.permissions?.isStaff);
  const owner = community.role === 'owner';

  const heroActions = isMember ? (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        icon={Gift}
        onClick={() => setComposerOpen(true)}
        className="border-gold-400/40 bg-gold-500/15 text-gold-100 hover:border-gold-400/60 hover:bg-gold-500/25"
      >
        Send gift
      </Button>
      {canInvite ? (
        <Button
          variant="outline"
          icon={UserPlus}
          onClick={() => setInviteOpen(true)}
          className="border-white/20 bg-white/10 text-white hover:border-white/35 hover:bg-white/15"
        >
          Invite
        </Button>
      ) : null}
      {canManage ? (
        <Button
          variant="gold"
          icon={Pencil}
          onClick={() => navigate(`/communities/${community.id}/manage`)}
        >
          Manage
        </Button>
      ) : null}
      <Dropdown
        trigger={
          <button
            type="button"
            className="icon-btn h-11 w-11 border border-white/15 bg-white/10 text-white hover:bg-white/20"
            aria-label="Community options"
          >
            <MoreHorizontal size={18} />
          </button>
        }
        menuClassName="w-56"
      >
        {canManage ? (
          <DropdownItem icon={ShieldCheck} onClick={() => navigate(`/communities/${community.id}/manage`)}>
            Manage community
          </DropdownItem>
        ) : null}
        {canInvite ? (
          <DropdownItem icon={UserPlus} onClick={() => setInviteOpen(true)}>
            Invite a member
          </DropdownItem>
        ) : null}
        <DropdownItem
          icon={ShieldOff}
          onClick={() => navigate('/guidelines')}
        >
          EKORA safety guidelines
        </DropdownItem>
        {!owner ? (
          <DropdownItem icon={ArrowLeft} tone="danger" onClick={() => setLeaveOpen(true)}>
            Leave community
          </DropdownItem>
        ) : null}
      </Dropdown>
    </div>
  ) : null;

  return (
    <div className="space-y-5">
      <Link
        to="/communities"
        className="inline-flex items-center gap-2 text-[11px] font-bold text-ink/40 transition hover:text-ink"
      >
        <ArrowLeft size={14} /> All communities
      </Link>

      <section className="overflow-hidden rounded-[32px] border border-ink/[0.06] bg-white shadow-card">
        <div className="relative h-48 overflow-hidden bg-gradient-to-br from-ink via-ink-800 to-royal-900 sm:h-64">
          {cover ? (
            <img src={cover} alt="" className="h-full w-full object-cover opacity-80" />
          ) : (
            <>
              <span className="absolute -right-16 -top-24 h-80 w-80 rounded-full border border-gold-400/20" />
              <span className="absolute -right-4 -top-6 h-48 w-48 rounded-full bg-gold-500/10 blur-2xl" />
            </>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/30 to-ink/10" />
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <VisibilityBadge visibility={community.visibility} />
              {community.featured ? <Badge tone="gold" size="sm" icon={Sparkles}>Featured</Badge> : null}
            </div>
            {heroActions}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 px-5 pb-14 sm:px-7 sm:pb-16">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white/55">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={12} className="text-gold-300" /> {categoryLabel}
              </span>
              {location ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={12} className="text-gold-300" /> {location}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <Lock size={12} className="text-gold-300" /> Members-only space
              </span>
            </div>
            <p className="text-[10px] font-semibold text-white/40">
              {community.lastActivityAt ? `Active ${formatRelative(community.lastActivityAt)}` : 'New community'}
            </p>
          </div>
        </div>

        <div className="relative px-5 pb-5 sm:px-7 sm:pb-6">
          <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 items-end gap-3.5">
              <CommunityAvatar
                community={community}
                size="2xl"
                className="rounded-[30px] ring-4 ring-white"
              />
              <div className="min-w-0 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-[27px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
                    {community.name}
                  </h1>
                  {isMember ? <RoleBadge role={community.role} /> : null}
                </div>
                <p className="mt-1 text-[11px] font-semibold text-ink/40">
                  {pluralize(community.memberCount, 'member')} · {pluralize(community.messageCount, 'message')} in the
                  private room
                </p>
              </div>
            </div>
            {isMember ? (
              <div className="flex flex-wrap gap-2 sm:hidden">
                <Button variant="gold" size="sm" icon={Gift} onClick={() => setComposerOpen(true)}>
                  Send gift
                </Button>
                {canInvite ? (
                  <Button variant="outline" size="sm" icon={UserPlus} onClick={() => setInviteOpen(true)}>
                    Invite
                  </Button>
                ) : null}
                {canManage ? (
                  <Button
                    variant="dark"
                    size="sm"
                    icon={Pencil}
                    onClick={() => navigate(`/communities/${community.id}/manage`)}
                  >
                    Manage
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mt-5 flex flex-col gap-4 border-t border-ink/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-6">
              <HeroStat icon={UsersRound} label="Members" value={community.memberCount} />
              <HeroStat icon={MessageCircle} label="Messages" value={community.messageCount} />
              <HeroStat
                icon={CalendarDays}
                label="Since"
                value={formatDate(community.createdAt, 'MMM yyyy')}
              />
              {isMember && community.streak ? (
                <HeroStat
                  icon={Flame}
                  label="Day streak"
                  value={community.streak.current || 0}
                />
              ) : null}
            </div>
            {isMember ? (
              <div className="hidden flex-wrap items-center gap-2 sm:flex">
                {!community.permissions?.isStaff ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-[9px] font-bold uppercase tracking-wide text-ink/45">
                    <ShieldCheck size={11} /> Member access
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {!isMember ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-5">
            <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
              <p className="eyebrow">Inside this circle</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">About {community.name}</h2>
              <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-ink/60">
                {community.description}
              </p>
              {community.tags?.length ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {community.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-mist px-2.5 py-1 text-[10px] font-semibold text-ink/50"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>

            <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">Private by design</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-ink">What opens when you join</h2>
                </div>
                <span className="hidden rounded-full bg-gold-50 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wide text-gold-700 sm:inline-flex">
                  Nothing is public
                </span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Feature
                  icon={MessageCircle}
                  title="A private group chat"
                  description="One ongoing conversation for this circle, with photos stored privately for members only."
                />
                <Feature
                  icon={UsersRound}
                  title="The member room"
                  description="A current member list so you know who is in the space with you. No public follower counts."
                />
                <Feature
                  icon={ShieldCheck}
                  title="Community care"
                  description="Owners and moderators review requests, keep the rules and can moderate content."
                />
              </div>
            </section>

            {community.rules ? (
              <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
                <p className="eyebrow">How we keep it good</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Community rules</h2>
                <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-ink/60">{community.rules}</p>
              </section>
            ) : null}
          </div>

          <aside className="space-y-4 self-start lg:sticky lg:top-24">
            <section className="overflow-hidden rounded-[28px] border border-gold-500/25 bg-white shadow-card">
              <div className="bg-ink px-5 py-5 text-white">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold-500 text-ink">
                    {community.visibility === 'private' ? <Lock size={19} /> : <UsersRound size={19} />}
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-300">
                      {community.visibility === 'private' ? 'Private membership' : 'Public community'}
                    </p>
                    <h2 className="mt-0.5 font-display text-xl font-semibold">
                      {community.visibility === 'private' ? 'Request a seat at the table' : 'Join the conversation'}
                    </h2>
                  </div>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-white/50">
                  {community.visibility === 'private'
                    ? 'A community moderator will review your note. You will not see members, chats or shared photos until you are approved.'
                    : 'The community is open to join, but the member list, chat and photos stay inside the room.'}
                </p>
              </div>
              <div className="space-y-3 px-5 py-5">
                {community.isBanned ? (
                  <div className="rounded-2xl bg-red-50 px-4 py-3 text-[11px] leading-relaxed text-red-700">
                    You are not able to join this community. Contact EKORA support if you believe this is a mistake.
                  </div>
                ) : community.invitation ? (
                  <>
                    <div className="rounded-2xl border border-gold-500/25 bg-gold-50/60 px-4 py-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-gold-700">
                        You have an invitation
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-gold-900/60">
                        Accepting opens the member chat and directory for you only.
                      </p>
                    </div>
                    <Button
                      variant="gold"
                      icon={Check}
                      className="w-full"
                      loading={accepting}
                      onClick={acceptInvitation}
                    >
                      Accept invitation
                    </Button>
                  </>
                ) : community.hasPendingRequest ? (
                  <>
                    <div className="flex items-center gap-2.5 rounded-2xl bg-mist px-4 py-3">
                      <Info size={16} className="shrink-0 text-royal-600" />
                      <div>
                        <p className="text-[11px] font-bold text-ink">Your request is pending</p>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-ink/45">
                          A community moderator still needs to review it.
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      icon={Pencil}
                      className="w-full"
                      onClick={openJoin}
                    >
                      Update your request note
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant={community.visibility === 'private' ? 'gold' : 'primary'}
                      icon={community.visibility === 'private' ? Lock : UsersRound}
                      className="w-full"
                      loading={joining}
                      onClick={community.visibility === 'private' ? openJoin : joinCommunity}
                    >
                      {community.visibility === 'private' ? 'Request to join' : 'Join community'}
                    </Button>
                    <p className="text-center text-[10px] leading-relaxed text-ink/35">
                      {community.visibility === 'private'
                        ? 'Your note is seen only by the owner, administrators and moderators.'
                        : 'You can leave at any time without notifying the community.'}
                    </p>
                  </>
                )}
                <div className="flex items-center justify-center gap-1.5 text-[9px] font-semibold text-emerald-700">
                  <ShieldOff size={11} /> No global feed. No public posts.
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-ink/[0.06] bg-mist/60 p-5">
              <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-ink/35">
                <Lock size={11} className="text-gold-600" /> Privacy promise
              </p>
              <ul className="mt-3 space-y-2.5 text-[11px] leading-relaxed text-ink/50">
                <li className="flex gap-2">
                  <Check size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                  Chats, photos and member lists are visible only to approved members.
                </li>
                <li className="flex gap-2">
                  <Check size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                  Shared photos are delivered through an authenticated, private route.
                </li>
                <li className="flex gap-2">
                  <Check size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                  Community staff can remove content and manage membership.
                </li>
              </ul>
            </section>
          </aside>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              tabs={[
                { value: 'chat', label: 'Chat', icon: MessageCircle },
                { value: 'members', label: 'Members', icon: UsersRound, count: community.memberCount },
                {
                  value: 'streak',
                  label: 'Streak',
                  icon: Flame,
                  count: community.streak?.current || undefined,
                },
                { value: 'gifts', label: 'Gifts', icon: Gift, count: community.giftCount || undefined },
                { value: 'about', label: 'About & rules', icon: Info },
              ]}
              value={tab}
              onChange={changeTab}
            />
            <p className="flex items-center gap-1.5 text-[10px] font-semibold text-ink/35">
              <ShieldCheck size={12} className="text-emerald-600" /> This space is visible only to its members
            </p>
          </div>

          {tab === 'chat' ? (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
              <CommunityChat
                community={community}
                onCommunityRefresh={loadCommunity}
                onMembershipLost={handleMembershipLost}
              />
              <aside className="space-y-4">
                <CommunityStreakMini
                  streak={community.streak}
                  loading={streakLoading}
                  onOpen={() => changeTab('streak')}
                />
                <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-ink">The room</h2>
                    <Badge tone="success" size="sm" dot>
                      Private
                    </Badge>
                  </div>
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-ink/45">Members</span>
                      <strong className="text-ink">{community.memberCount}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-ink/45">Messages</span>
                      <strong className="text-ink">{community.messageCount}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-ink/45">Your role</span>
                      <strong className="text-ink">{roleLabel}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-ink/45">Last activity</span>
                      <strong className="text-ink">
                        {community.lastActivityAt ? formatRelative(community.lastActivityAt) : 'Just now'}
                      </strong>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={UsersRound}
                      onClick={() => changeTab('members')}
                    >
                      See everyone here
                    </Button>
                    {canInvite ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={UserPlus}
                        onClick={() => setInviteOpen(true)}
                      >
                        Invite someone
                      </Button>
                    ) : null}
                  </div>
                </section>

                <section className="rounded-3xl border border-gold-500/20 bg-gold-50/45 p-5">
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-gold-800/60">
                    <Lock size={11} /> A private room
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-gold-900/60">
                    What is shared here stays here. Screenshots, reposts and public sharing of member photos or
                    conversations are not allowed.
                  </p>
                </section>

                <section className="rounded-3xl border border-ink/[0.06] bg-white p-5">
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-ink/35">
                    <Crown size={11} className="text-gold-600" /> Your community
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-ink/50">
                    Owners and moderators keep the space safe. If something feels wrong, remove your own message or
                    speak to a community moderator.
                  </p>
                  {canManage ? (
                    <Button
                      variant="dark"
                      size="sm"
                      className="mt-3 w-full"
                      icon={ShieldCheck}
                      onClick={() => navigate(`/communities/${community.id}/manage`)}
                    >
                      Go to management
                    </Button>
                  ) : null}
                </section>
              </aside>
            </div>
          ) : null}

          {tab === 'streak' ? (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
              <CommunityStreakPanel
                community={community}
                streak={community.streak}
                loading={streakLoading}
                onStreakChange={(streak) =>
                  setCommunity((current) => (current ? { ...current, streak } : current))
                }
                onOpenChat={() => changeTab('chat')}
              />
              <aside className="space-y-4 self-start xl:sticky xl:top-24">
                <section className="rounded-3xl border border-gold-500/20 bg-gradient-to-br from-gold-50 via-white to-white p-5">
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-gold-800/60">
                    <Flame size={12} className="text-orange-500" /> How the flame works
                  </p>
                  <ul className="mt-3 space-y-2.5 text-[11px] leading-relaxed text-ink/55">
                    <li className="flex gap-2">
                      <Check size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                      Only unique active members count. One member can add at most one day, no matter how many
                      messages or check-ins they send.
                    </li>
                    <li className="flex gap-2">
                      <Check size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                      A day is kept when enough members take part before midnight, on the community’s Lagos
                      calendar.
                    </li>
                    <li className="flex gap-2">
                      <Check size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                      All counting happens on the server. This page only shows what the community has already
                      earned.
                    </li>
                    <li className="flex gap-2">
                      <Check size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                      Participation stays inside this community. Nothing is posted to a public feed.
                    </li>
                  </ul>
                </section>

                <section className="rounded-3xl border border-ink/[0.06] bg-white p-5">
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-ink/35">
                    <Lock size={11} className="text-gold-600" /> Private by design
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-ink/50">
                    The leaderboard is visible only to active members of {community.name}. If you leave, your
                    access to this page ends with your membership.
                  </p>
                  {canManage ? (
                    <Button
                      variant="dark"
                      size="sm"
                      className="mt-3 w-full"
                      icon={ShieldCheck}
                      onClick={() => navigate(`/communities/${community.id}/manage?tab=settings`)}
                    >
                      Manage streak settings
                    </Button>
                  ) : null}
                </section>
              </aside>
            </div>
          ) : null}

          {tab === 'gifts' ? (
            <CommunityGiftWall
              community={community}
              onSendGift={() => setComposerOpen(true)}
            />
          ) : null}

          {tab === 'members' ? (
            <section className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="eyebrow">The people in the room</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                    Community members
                    <span className="ml-2 text-base font-medium text-ink/30">{memberMeta.total}</span>
                  </h2>
                </div>
                {canInvite ? (
                  <Button variant="gold" size="sm" icon={UserPlus} onClick={() => setInviteOpen(true)}>
                    Invite a member
                  </Button>
                ) : null}
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/30"
                  />
                  <input
                    value={memberQuery}
                    onChange={(event) => setMemberQuery(event.target.value.slice(0, 60))}
                    placeholder="Search by name or city"
                    className="field py-2.5 pl-10 text-xs"
                    aria-label="Search community members"
                  />
                </div>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                  {roleFilters.map((filter) => (
                    <button
                      key={filter.value || 'all'}
                      type="button"
                      onClick={() => setMemberRole(filter.value)}
                      className={cn(
                        'shrink-0 rounded-full border px-3 py-2 text-[10px] font-bold transition',
                        memberRole === filter.value
                          ? 'border-ink bg-ink text-white'
                          : 'border-ink/[0.08] bg-white text-ink/45 hover:text-ink'
                      )}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>

              {membersLoading ? (
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className="flex animate-pulse items-center gap-3 rounded-2xl border border-ink/[0.05] p-4">
                      <div className="h-12 w-12 rounded-full bg-ink/[0.06]" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-2/3 rounded bg-ink/[0.06]" />
                        <div className="h-2.5 w-1/2 rounded bg-ink/[0.06]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : members.length ? (
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {members.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => setSelectedMember(member)}
                      className="group flex items-start gap-3 rounded-2xl border border-ink/[0.06] bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-gold-400/40 hover:shadow-card"
                    >
                      <Avatar
                        src={member.photo}
                        name={member.firstName}
                        size="lg"
                        online={member.isOnline}
                        className="shrink-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[13px] font-bold text-ink">
                            {member.firstName}
                            {member.lastInitial ? ` ${member.lastInitial}.` : ''}
                          </span>
                          <RoleBadge role={member.role} size="sm" />
                        </span>
                        <span className="mt-1 block truncate text-[10px] text-ink/40">
                          {[member.city, member.state].filter(Boolean).join(', ') || 'EKORA member'}
                          {member.occupation ? ` · ${member.occupation}` : ''}
                        </span>
                        <span className="mt-2 flex items-center justify-between gap-2 text-[9px] font-semibold text-ink/30">
                          <span>Joined {formatDate(member.joinedAt, 'MMM yyyy')}</span>
                          {member.isMuted ? (
                            <span className="inline-flex items-center gap-0.5 text-rose-600">
                              <VolumeX size={10} /> Muted
                            </span>
                          ) : member.isOnline ? (
                            <span className="text-emerald-700">Online</span>
                          ) : null}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={memberQuery || memberRole ? Search : UsersRound}
                  tone="royal"
                  title={memberQuery || memberRole ? 'No member matches that filter' : 'The room is still small'}
                  description={
                    memberQuery || memberRole
                      ? 'Try another name, city or role. Only active members of this community appear here.'
                      : 'Invite someone you trust, or keep the space small and intentional for now.'
                  }
                  action={
                    memberQuery || memberRole ? (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setMemberQuery('');
                          setMemberRole('');
                        }}
                      >
                        Clear filters
                      </Button>
                    ) : canInvite ? (
                      <Button variant="gold" icon={UserPlus} onClick={() => setInviteOpen(true)}>
                        Invite a member
                      </Button>
                    ) : null
                  }
                  className="py-12"
                />
              )}
            </section>
          ) : null}

          {tab === 'about' ? (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-5">
                <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
                  <p className="eyebrow">The heart of it</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-ink">About this community</h2>
                  <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-ink/60">
                    {community.description}
                  </p>
                  {community.tags?.length ? (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {community.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-mist px-2.5 py-1 text-[10px] font-semibold text-ink/50"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </section>

                <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
                  <div className="flex items-center gap-2">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-50 text-gold-700">
                      <ShieldCheck size={16} />
                    </span>
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-gold-700">Shared expectations</p>
                      <h2 className="font-display text-xl font-semibold text-ink">Community rules</h2>
                    </div>
                  </div>
                  <p className="mt-4 whitespace-pre-line text-[13px] leading-relaxed text-ink/60">
                    {community.rules ||
                      'The community team has not added extra rules. The EKORA safety guidelines still apply to every conversation and photo shared here.'}
                  </p>
                </section>

                <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
                  <p className="eyebrow">How this space works</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Privacy, clearly</h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <Feature
                      icon={Lock}
                      title="Members only"
                      description="The group chat, member list and every shared photo are available only to active members."
                    />
                    <Feature
                      icon={ShieldOff}
                      title="No public feed"
                      description="Nothing in a community is posted to a public profile, timeline or global discovery feed."
                    />
                    <Feature
                      icon={ShieldCheck}
                      title="Human moderation"
                      description="Community staff can remove content, mute members and review every join request."
                    />
                    <Feature
                      icon={UsersRound}
                      title="You control the door"
                      description="Owners and administrators choose who joins, who helps moderate, and how the room is run."
                    />
                  </div>
                </section>
              </div>

              <aside className="space-y-4 self-start lg:sticky lg:top-24">
                <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card">
                  <h2 className="font-display text-lg font-semibold text-ink">Community details</h2>
                  <dl className="mt-4 space-y-3 text-[11px]">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-ink/45">Category</dt>
                      <dd className="font-bold text-ink">{categoryLabel}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-ink/45">Access</dt>
                      <dd className="font-bold text-ink">{community.visibility === 'private' ? 'Private' : 'Public'}</dd>
                    </div>
                    {location ? (
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-ink/45">Location</dt>
                        <dd className="text-right font-bold text-ink">{location}</dd>
                      </div>
                    ) : null}
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-ink/45">Created</dt>
                      <dd className="font-bold text-ink">{formatDate(community.createdAt)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-ink/45">Your role</dt>
                      <dd className="font-bold text-ink">{roleLabel}</dd>
                    </div>
                  </dl>
                </section>

                <section className="rounded-3xl border border-gold-500/20 bg-gold-50/45 p-5">
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-gold-800/60">
                    <Lock size={11} /> Keep it inside
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-gold-900/60">
                    Conversations, photos and personal details shared here are not for screenshots, group forwards or
                    public posts. Protect the room by protecting each other.
                  </p>
                </section>

                <section className="rounded-3xl border border-ink/[0.06] bg-white p-5">
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-ink/35">
                    <Info size={11} /> Need help?
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-ink/50">
                    If something in this community feels unsafe, speak to a moderator or review the EKORA safety
                    guidelines.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 w-full"
                    icon={ShieldCheck}
                    onClick={() => navigate('/guidelines')}
                  >
                    Read EKORA guidelines
                  </Button>
                </section>
              </aside>
            </div>
          ) : null}
        </>
      )}

      <Modal
        open={joinOpen}
        onClose={joining ? undefined : () => setJoinOpen(false)}
        title={`Request to join ${community.name}`}
        description="A community moderator will review your note. The member list, chat and photos stay closed until you are approved."
        size="md"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setJoinOpen(false)} disabled={joining}>
              Cancel
            </Button>
            <Button variant="gold" icon={Lock} loading={joining} onClick={joinCommunity}>
              Send request
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-mist px-4 py-3">
            <CommunityAvatar community={community} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{community.name}</p>
              <p className="mt-0.5 text-[10px] text-ink/40">
                {categoryLabel} · {pluralize(community.memberCount, 'member')}
              </p>
            </div>
            <VisibilityBadge visibility={community.visibility} className="ml-auto" />
          </div>
          <div>
            <label className="label" htmlFor="community-join-note">
              A short note for the community team
            </label>
            <textarea
              id="community-join-note"
              value={joinNote}
              onChange={(event) => setJoinNote(event.target.value.slice(0, 500))}
              rows={4}
              placeholder="Tell them what draws you to this community and what you hope to contribute…"
              className="field resize-none"
            />
            <div className="mt-1 flex items-center justify-between">
              <p className="text-[10px] leading-relaxed text-ink/35">
                Only the owner, administrators and moderators can read this.
              </p>
              <span className="text-[10px] font-semibold text-ink/30">{joinNote.length}/500</span>
            </div>
          </div>
        </div>
      </Modal>

      <CommunityInviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        community={community}
      />

      <GiftComposer
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        community={community}
        onSent={() => loadCommunity({ silent: true })}
      />

      {selectedMember ? (
        <CommunityMemberModal
          open={Boolean(selectedMember)}
          onClose={() => setSelectedMember(null)}
          member={selectedMember}
          communityName={community.name}
        />
      ) : null}

      <ConfirmDialog
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onConfirm={leaveCommunity}
        loading={leaving}
        title={`Leave ${community.name}?`}
        description="You will lose access to the member chat, member list and shared photos. You can request to join again later if the community allows it."
        confirmLabel="Leave community"
      />
    </div>
  );
}
