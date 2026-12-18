import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Ban,
  Check,
  Clock,
  Crown,
  Flame,
  ImagePlus,
  Info,
  LayoutDashboard,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  UsersRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import Tabs from '../../components/ui/Tabs';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Dropdown, { DropdownItem } from '../../components/ui/Dropdown';
import EmptyState from '../../components/ui/EmptyState';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import Toggle from '../../components/ui/Toggle';
import { Skeleton } from '../../components/ui/Skeleton';
import {
  CommunityAvatar,
  RoleBadge,
  VisibilityBadge,
} from '../../components/communities/CommunityBadges';
import CommunityInviteDialog from '../../components/communities/CommunityInviteDialog';
import CommunityMemberModal from '../../components/communities/CommunityMemberModal';
import { communitiesApi } from '../../api';
import { assetUrl } from '../../api/client';
import { useAppData } from '../../context/AppDataContext';
import {
  COMMUNITY_CATEGORIES,
  COMMUNITY_ROLES,
  COMMUNITY_STREAK_ACTIVITY_TYPES,
  COMMUNITY_STREAK_THRESHOLD_TYPES,
  COMMUNITY_VISIBILITIES,
  NIGERIAN_STATES,
  STATE_NAMES,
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

const requestFilters = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Declined' },
];

const muteDurations = [
  { value: 1, label: '1 hour' },
  { value: 6, label: '6 hours' },
  { value: 24, label: '24 hours' },
  { value: 72, label: '3 days' },
  { value: 168, label: '7 days' },
  { value: 720, label: '30 days' },
];

function ManageSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-48 rounded-[32px]" />
      <Skeleton className="h-12 w-full max-w-xl rounded-full" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-3xl" />
    </div>
  );
}

function StatCard({ icon: Icon, label, value, hint, tone = 'gold' }) {
  const tones = {
    gold: 'bg-gold-50 text-gold-700',
    royal: 'bg-royal-50 text-royal-600',
    success: 'bg-emerald-50 text-emerald-700',
    rose: 'bg-rose-50 text-rose-700',
    neutral: 'bg-ink/[0.05] text-ink/55',
  };
  return (
    <div className="rounded-2xl border border-ink/[0.06] bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink/35">{label}</p>
          <p className="mt-1.5 font-display text-3xl font-semibold leading-none text-ink">{value}</p>
        </div>
        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', tones[tone])}>
          <Icon size={16} />
        </span>
      </div>
      {hint ? <p className="mt-2 text-[10px] leading-relaxed text-ink/35">{hint}</p> : null}
    </div>
  );
}

function RequestCard({ request, onDecide, busy }) {
  const person = request.user;
  return (
    <article className="rounded-2xl border border-ink/[0.06] bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <Avatar src={person?.photo} name={person?.firstName} size="lg" className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-[13px] font-bold text-ink">
              {person?.firstName || 'EKORA member'}
              {person?.lastInitial ? ` ${person.lastInitial}.` : ''}
            </h3>
            {person?.verification === 'verified' ? (
              <BadgeCheck size={13} className="text-royal-600" aria-label="Verified" />
            ) : null}
            <Badge tone="neutral" size="sm">
              {request.status}
            </Badge>
          </div>
          <p className="mt-0.5 text-[10px] text-ink/40">
            {[person?.city, person?.state].filter(Boolean).join(', ') || 'Location private'}
            {person?.age ? ` · ${person.age}` : ''} · Requested {formatRelative(request.createdAt)}
          </p>
          {request.message ? (
            <blockquote className="mt-3 rounded-xl bg-mist/70 px-3.5 py-3 text-[11px] leading-relaxed text-ink/60">
              “{request.message}”
            </blockquote>
          ) : (
            <p className="mt-3 text-[11px] italic text-ink/30">No note was included.</p>
          )}
          {request.status === 'pending' ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="gold"
                size="sm"
                icon={Check}
                loading={busy?.id === request.id && busy.action === 'approve'}
                disabled={Boolean(busy)}
                onClick={() => onDecide(request, 'approve')}
              >
                Approve
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={X}
                loading={busy?.id === request.id && busy.action === 'reject'}
                disabled={Boolean(busy)}
                onClick={() => onDecide(request, 'reject')}
              >
                Decline
              </Button>
            </div>
          ) : request.reviewedAt ? (
            <p className="mt-3 text-[10px] font-semibold text-ink/35">
              Reviewed {formatRelative(request.reviewedAt)}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function MemberRow({ member, community, onView, onChangeRole, onMute, onRemove, onTransfer }) {
  const actorRole = community.role;
  const canChangeRole =
    community.permissions?.isManager &&
    !member.isSelf &&
    member.role !== 'owner' &&
    (actorRole === 'owner' || member.role !== 'admin');
  const canMute =
    community.permissions?.canModerateContent &&
    !member.isSelf &&
    member.role !== 'owner' &&
    (actorRole === 'owner' ||
      (actorRole === 'admin' && member.role !== 'admin') ||
      (actorRole === 'moderator' && member.role === 'member'));
  const canRemove =
    community.permissions?.isManager &&
    !member.isSelf &&
    member.role !== 'owner' &&
    (actorRole === 'owner' || member.role !== 'admin');
  const canTransfer = actorRole === 'owner' && !member.isSelf;
  const hasActions = canChangeRole || canMute || canRemove || canTransfer;

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-ink/[0.06] bg-white p-4">
      <button type="button" onClick={() => onView(member)} className="shrink-0" aria-label={`View ${member.firstName}`}>
        <Avatar src={member.photo} name={member.firstName} size="lg" online={member.isOnline} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onView(member)}
            className="truncate text-left text-[13px] font-bold text-ink hover:text-royal-700"
          >
            {member.firstName}
            {member.lastInitial ? ` ${member.lastInitial}.` : ''}
            {member.isSelf ? <span className="ml-1 font-medium text-ink/35">(you)</span> : null}
          </button>
          <RoleBadge role={member.role} size="sm" />
          {member.isMuted ? (
            <Badge tone="danger" size="sm" icon={VolumeX}>
              Muted
            </Badge>
          ) : null}
        </div>
        <p className="mt-1 truncate text-[10px] text-ink/40">
          {[member.city, member.state].filter(Boolean).join(', ') || 'Location private'}
          {member.occupation ? ` · ${member.occupation}` : ''}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] font-semibold text-ink/30">
          <span>Joined {formatDate(member.joinedAt, 'MMM yyyy')}</span>
          {member.verification === 'verified' ? <span className="text-royal-600">Verified</span> : null}
          {member.isOnline ? <span className="text-emerald-700">Online now</span> : null}
          {member.isMuted && member.mutedUntil ? (
            <span className="text-rose-600">Until {formatRelative(member.mutedUntil)}</span>
          ) : null}
        </p>
      </div>
      <Dropdown
        trigger={
          <button type="button" className="icon-btn h-9 w-9 shrink-0" aria-label="Member actions">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="1.7" />
              <circle cx="12" cy="12" r="1.7" />
              <circle cx="19" cy="12" r="1.7" />
            </svg>
          </button>
        }
        menuClassName="w-56"
      >
        <DropdownItem icon={UsersRound} onClick={() => onView(member)}>
          View member
        </DropdownItem>
        {canChangeRole ? (
          <DropdownItem icon={ShieldCheck} onClick={() => onChangeRole(member)}>
            Change role
          </DropdownItem>
        ) : null}
        {canMute ? (
          <DropdownItem icon={member.isMuted ? Volume2 : VolumeX} onClick={() => onMute(member)}>
            {member.isMuted ? 'Adjust mute' : 'Mute in chat'}
          </DropdownItem>
        ) : null}
        {canTransfer ? (
          <DropdownItem icon={Crown} tone="gold" onClick={() => onTransfer(member)}>
            Transfer ownership
          </DropdownItem>
        ) : null}
        {canRemove ? (
          <>
            <DropdownItem icon={Trash2} tone="danger" onClick={() => onRemove(member, false)}>
              Remove from community
            </DropdownItem>
            <DropdownItem icon={Ban} tone="danger" onClick={() => onRemove(member, true)}>
              Ban member
            </DropdownItem>
          </>
        ) : null}
      </Dropdown>
      {!hasActions ? (
        <span className="sr-only">No management actions available for this member.</span>
      ) : null}
    </div>
  );
}

export default function ManageCommunityPage() {
  const { communityId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshCounts } = useAppData();

  const [community, setCommunity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);

  const [requests, setRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestStatus, setRequestStatus] = useState('pending');
  const [requestBusy, setRequestBusy] = useState(null);

  const [members, setMembers] = useState([]);
  const [memberMeta, setMemberMeta] = useState({ total: 0 });
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');
  const [memberRole, setMemberRole] = useState('');
  const [memberRefresh, setMemberRefresh] = useState(0);
  const [selectedMember, setSelectedMember] = useState(null);

  const [invitations, setInvitations] = useState([]);
  const [invitationsLoading, setInvitationsLoading] = useState(false);
  const [revokingId, setRevokingId] = useState(null);

  const [roleTarget, setRoleTarget] = useState(null);
  const [roleValue, setRoleValue] = useState('member');
  const [roleSaving, setRoleSaving] = useState(false);
  const [muteTarget, setMuteTarget] = useState(null);
  const [muteHours, setMuteHours] = useState(24);
  const [muteSaving, setMuteSaving] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [transferTarget, setTransferTarget] = useState(null);
  const [transferring, setTransferring] = useState(false);

  const [settingsForm, setSettingsForm] = useState({
    name: '',
    description: '',
    category: '',
    visibility: 'public',
    tags: '',
    state: '',
    city: '',
    rules: '',
    allowMemberInvites: true,
    chatEnabled: true,
  });
  const [settingsErrors, setSettingsErrors] = useState({});
  const [savingSettings, setSavingSettings] = useState(false);
  const [streakForm, setStreakForm] = useState({
    enabled: true,
    activityKinds: ['check_in', 'discussion', 'photo_challenge'],
    thresholdType: 'percent',
    thresholdValue: 50,
    notifyDaily: true,
  });
  const [streakSaving, setStreakSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const avatarRef = useRef(null);
  const coverRef = useRef(null);

  const canManageSettings = Boolean(community?.permissions?.canManageSettings);
  const canApproveRequests = Boolean(community?.permissions?.canApproveRequests);
  const canInvite = Boolean(community?.permissions?.canInvite);
  const isStaff = Boolean(community?.permissions?.isStaff);

  const loadCommunity = useCallback(
    async (options = {}) => {
      const silent = options === true || options?.silent;
      if (!silent) setLoading(true);
      try {
        const data = await communitiesApi.detail(communityId);
        setCommunity(data.community);
        setLoadError('');
        return data.community;
      } catch (error) {
        if (!silent) setLoadError(apiErrorMessage(error));
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [communityId]
  );

  const loadStats = useCallback(async () => {
    if (!communityId) return;
    setStatsLoading(true);
    try {
      const data = await communitiesApi.stats(communityId);
      setStats(data);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setStatsLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    setCommunity(null);
    loadCommunity();
  }, [loadCommunity]);

  useEffect(() => {
    if (!community) return;
    if (!community.isMember || !community.permissions?.isStaff) {
      toast.error('Community management is available to the owner, administrators and moderators.');
      navigate(`/communities/${community.id}`, { replace: true });
      return;
    }
    loadStats();
    refreshCounts();
  }, [community?.id, community?.isMember, community?.permissions?.isStaff, loadStats, navigate, refreshCounts]);

  useEffect(() => {
    if (!community) return;
    if (canManageSettings && ['settings'].includes(searchParams.get('tab'))) {
      setSettingsForm({
        name: community.name || '',
        description: community.description || '',
        category: community.category || '',
        visibility: community.visibility || 'public',
        tags: (community.tags || []).join(', '),
        state: community.state || '',
        city: community.city || '',
        rules: community.rules || '',
        allowMemberInvites: community.settings?.allowMemberInvites !== false,
        chatEnabled: community.settings?.chatEnabled !== false,
      });
    }
  }, [community?.id, community?.updatedAt, canManageSettings, searchParams]);

  useEffect(() => {
    if (!community?.streak?.config) return;
    const config = community.streak.config;
    setStreakForm({
      enabled: config.enabled !== false,
      activityKinds:
        Array.isArray(config.activityKinds) && config.activityKinds.length
          ? [...config.activityKinds]
          : ['check_in', 'discussion', 'photo_challenge'],
      thresholdType: config.thresholdType === 'count' ? 'count' : 'percent',
      thresholdValue: Number(config.thresholdValue) || 50,
      notifyDaily: config.notifyDaily !== false,
    });
  }, [community?.id, community?.streak?.config]);

  useEffect(() => {
    if (!community?.id || !canApproveRequests) return undefined;
    const selected = searchParams.get('tab') || 'overview';
    if (selected !== 'requests') return undefined;
    let alive = true;
    setRequestsLoading(true);
    communitiesApi
      .requests(community.id, { status: requestStatus })
      .then((data) => {
        if (!alive) return;
        setRequests(data.requests || []);
      })
      .catch((error) => {
        if (!alive) return;
        toast.error(apiErrorMessage(error));
      })
      .finally(() => {
        if (alive) setRequestsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [community?.id, canApproveRequests, searchParams, requestStatus]);

  useEffect(() => {
    if (!community?.id) return undefined;
    const selected = searchParams.get('tab') || 'overview';
    if (selected !== 'members') return undefined;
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
  }, [community?.id, searchParams, memberQuery, memberRole, memberRefresh]);

  useEffect(() => {
    if (!community?.id || !canInvite) return undefined;
    const selected = searchParams.get('tab') || 'overview';
    if (selected !== 'invitations') return undefined;
    let alive = true;
    setInvitationsLoading(true);
    communitiesApi
      .sentInvitations(community.id)
      .then((data) => {
        if (!alive) return;
        setInvitations(data.invitations || []);
      })
      .catch((error) => {
        if (!alive) return;
        toast.error(apiErrorMessage(error));
      })
      .finally(() => {
        if (alive) setInvitationsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [community?.id, canInvite, searchParams]);

  const tabs = useMemo(() => {
    const items = [{ value: 'overview', label: 'Overview', icon: LayoutDashboard }];
    if (canApproveRequests) {
      items.push({
        value: 'requests',
        label: 'Join requests',
        icon: UserCheck,
        count: stats?.pendingRequests || 0,
      });
    }
    items.push({ value: 'members', label: 'Members', icon: UsersRound, count: community?.memberCount || 0 });
    if (canInvite) {
      items.push({
        value: 'invitations',
        label: 'Invitations',
        icon: Send,
        count: stats?.pendingInvitations || 0,
      });
    }
    if (canManageSettings) items.push({ value: 'settings', label: 'Settings', icon: Settings });
    return items;
  }, [canApproveRequests, canManageSettings, canInvite, stats, community?.memberCount]);

  const rawTab = searchParams.get('tab') || 'overview';
  const tab = tabs.some((item) => item.value === rawTab) ? rawTab : 'overview';

  const changeTab = useCallback(
    (value) => {
      const next = new URLSearchParams(searchParams);
      if (value === 'overview') next.delete('tab');
      else next.set('tab', value);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const refreshManagement = async () => {
    await Promise.allSettled([loadCommunity({ silent: true }), loadStats(), refreshCounts()]);
  };

  const decideRequest = async (request, action) => {
    setRequestBusy({ id: request.id, action });
    try {
      await communitiesApi.decideRequest(community.id, request.id, action);
      toast.success(action === 'approve' ? `${request.user?.firstName || 'Member'} joined.` : 'Request declined.');
      setRequests((current) =>
        requestStatus === 'pending'
          ? current.filter((item) => item.id !== request.id)
          : current.map((item) =>
              item.id === request.id
                ? { ...item, status: action === 'approve' ? 'approved' : 'rejected', reviewedAt: new Date().toISOString() }
                : item
            )
      );
      await refreshManagement();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setRequestBusy(null);
    }
  };

  const openRoleChange = (member) => {
    setRoleTarget(member);
    setRoleValue(member.role === 'member' ? 'moderator' : member.role);
  };

  const saveRole = async () => {
    if (!roleTarget) return;
    setRoleSaving(true);
    try {
      const data = await communitiesApi.updateMember(community.id, roleTarget.userId, { role: roleValue });
      setMembers((current) =>
        current.map((member) =>
          member.userId === roleTarget.userId ? { ...member, role: data.member.role } : member
        )
      );
      toast.success(`${roleTarget.firstName} is now ${communityRoleLabel(data.member.role).toLowerCase()}.`);
      setRoleTarget(null);
      refreshManagement();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setRoleSaving(false);
    }
  };

  const openMute = (member) => {
    setMuteTarget(member);
    setMuteHours(member.isMuted ? 0 : 24);
  };

  const saveMute = async () => {
    if (!muteTarget) return;
    setMuteSaving(true);
    try {
      const data = await communitiesApi.updateMember(community.id, muteTarget.userId, { mutedHours: muteHours });
      setMembers((current) =>
        current.map((member) =>
          member.userId === muteTarget.userId
            ? { ...member, isMuted: Boolean(data.member.isMuted), mutedUntil: data.member.mutedUntil }
            : member
        )
      );
      toast.success(
        Number(muteHours) > 0
          ? `${muteTarget.firstName} is muted for ${Number(muteHours)} hours.`
          : `${muteTarget.firstName} can chat again.`
      );
      setMuteTarget(null);
      refreshManagement();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setMuteSaving(false);
    }
  };

  const removeMember = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await communitiesApi.removeMember(community.id, removeTarget.member.userId, removeTarget.ban);
      setMembers((current) => current.filter((member) => member.userId !== removeTarget.member.userId));
      toast.success(removeTarget.ban ? `${removeTarget.member.firstName} is banned.` : `${removeTarget.member.firstName} was removed.`);
      setRemoveTarget(null);
      await refreshManagement();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setRemoving(false);
    }
  };

  const transferOwnership = async () => {
    if (!transferTarget) return;
    setTransferring(true);
    try {
      await communitiesApi.transferOwnership(community.id, transferTarget.userId);
      toast.success(`${transferTarget.firstName} now owns ${community.name}.`);
      setTransferTarget(null);
      await refreshManagement();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setTransferring(false);
    }
  };

  const revokeInvitation = async (invitation) => {
    setRevokingId(invitation.id);
    try {
      await communitiesApi.revokeInvitation(invitation.id);
      setInvitations((current) => current.filter((item) => item.id !== invitation.id));
      toast.success('Invitation revoked.');
      refreshManagement();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setRevokingId(null);
    }
  };

  const updateSettings = (key, value) => {
    setSettingsForm((current) => ({ ...current, [key]: value }));
    setSettingsErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    if (savingSettings) return;
    const errors = {};
    if (settingsForm.name.trim().length < 3) errors.name = 'Name must be at least 3 characters.';
    if (settingsForm.description.trim().length < 30) {
      errors.description = 'Description must be at least 30 characters.';
    }
    if (!settingsForm.category) errors.category = 'Choose a category.';
    const tags = settingsForm.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (tags.length > 8) errors.tags = 'Choose up to 8 tags.';
    else if (tags.some((tag) => tag.length > 28)) errors.tags = 'Keep each tag under 28 characters.';
    if (Object.keys(errors).length) {
      setSettingsErrors(errors);
      toast.error('Check the highlighted settings before saving.');
      return;
    }

    setSavingSettings(true);
    try {
      const data = await communitiesApi.update(community.id, {
        name: settingsForm.name.trim(),
        description: settingsForm.description.trim(),
        category: settingsForm.category,
        visibility: settingsForm.visibility,
        tags,
        state: settingsForm.state,
        city: settingsForm.city.trim(),
        rules: settingsForm.rules.trim(),
        settings: {
          allowMemberInvites: settingsForm.allowMemberInvites,
          chatEnabled: settingsForm.chatEnabled,
        },
      });
      setCommunity((current) => ({
        ...data.community,
        streak: data.community.streak ?? current?.streak ?? null,
      }));
      setSettingsErrors({});
      toast.success('Community settings saved.');
      refreshCounts();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleStreakActivity = (value) => {
    setStreakForm((current) => ({
      ...current,
      activityKinds: current.activityKinds.includes(value)
        ? current.activityKinds.filter((item) => item !== value)
        : [...current.activityKinds, value],
    }));
  };

  const saveStreakSettings = async () => {
    if (streakSaving) return;
    if (streakForm.enabled && !streakForm.activityKinds.length) {
      toast.error('Choose at least one activity that counts toward the streak.');
      return;
    }
    const thresholdValue = Number(streakForm.thresholdValue);
    if (!Number.isFinite(thresholdValue) || thresholdValue < 1) {
      toast.error('Choose a threshold of at least 1.');
      return;
    }
    if (streakForm.thresholdType === 'percent' && thresholdValue > 100) {
      toast.error('A percentage threshold cannot be above 100.');
      return;
    }
    setStreakSaving(true);
    try {
      const streak = await communitiesApi.updateStreak(community.id, {
        enabled: streakForm.enabled,
        activityKinds: streakForm.activityKinds,
        thresholdType: streakForm.thresholdType,
        thresholdValue: Math.round(thresholdValue),
        notifyDaily: streakForm.notifyDaily,
      });
      setCommunity((current) =>
        current ? { ...current, streak: { ...(current.streak || {}), ...streak } } : current
      );
      toast.success('Community streak settings saved.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setStreakSaving(false);
    }
  };

  const uploadBranding = async (kind, file) => {
    if (!file) return;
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
    if (kind === 'avatar') setUploadingAvatar(true);
    else setUploadingCover(true);
    try {
      const data =
        kind === 'avatar'
          ? await communitiesApi.uploadAvatar(community.id, formData)
          : await communitiesApi.uploadCover(community.id, formData);
      setCommunity((current) => ({
        ...data.community,
        streak: data.community.streak ?? current?.streak ?? null,
      }));
      toast.success(kind === 'avatar' ? 'Community photo updated.' : 'Cover image updated.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      if (kind === 'avatar') {
        setUploadingAvatar(false);
        if (avatarRef.current) avatarRef.current.value = '';
      } else {
        setUploadingCover(false);
        if (coverRef.current) coverRef.current.value = '';
      }
    }
  };

  if (loading && !community) return <ManageSkeleton />;

  if (!community) {
    return (
      <div className="rounded-[32px] border border-ink/[0.06] bg-white shadow-card">
        <EmptyState
          icon={ShieldOff}
          tone="neutral"
          title="Management is not available"
          description={loadError || 'This community may have been archived, or you may not have permission to manage it.'}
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
  const cities = NIGERIAN_STATES[settingsForm.state] || [];
  const streakMembers = community.memberCount || 0;
  const streakThreshold = Number(streakForm.thresholdValue) || 0;
  const requiredPreview = streakMembers
    ? streakForm.thresholdType === 'percent'
      ? Math.min(
          streakMembers,
          Math.max(1, Math.ceil((streakMembers * Math.min(100, streakThreshold)) / 100))
        )
      : Math.min(streakMembers, Math.max(1, Math.round(streakThreshold)))
    : 0;
  const roleOptions =
    community.role === 'owner'
      ? ['admin', 'moderator', 'member']
      : ['moderator', 'member'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={`/communities/${community.id}`}
          className="inline-flex items-center gap-2 text-[11px] font-bold text-ink/40 transition hover:text-ink"
        >
          <ArrowLeft size={14} /> Back to {community.name}
        </Link>
        <Button
          variant="outline"
          size="sm"
          icon={ArrowRight}
          onClick={() => navigate(`/communities/${community.id}`)}
        >
          View community
        </Button>
      </div>

      <section className="overflow-hidden rounded-[32px] border border-ink/[0.06] bg-white shadow-card">
        <div className="relative h-32 overflow-hidden bg-gradient-to-br from-ink via-ink-800 to-royal-900 sm:h-40">
          {cover ? <img src={cover} alt="" className="h-full w-full object-cover opacity-70" /> : null}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/90 to-ink/25" />
          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 sm:p-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-white/65 backdrop-blur">
              <ShieldCheck size={11} className="text-gold-300" /> Community management
            </span>
            <VisibilityBadge visibility={community.visibility} />
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-5 pb-4">
            <div className="flex items-end gap-3">
              <CommunityAvatar community={community} size="xl" className="rounded-2xl ring-4 ring-white" />
              <div className="pb-0.5">
                <h1 className="font-display text-2xl font-semibold leading-tight text-white sm:text-3xl">
                  {community.name}
                </h1>
                <p className="mt-0.5 text-[10px] font-semibold text-white/45">
                  {categoryLabel} · {pluralize(community.memberCount, 'member')} · You are {communityRoleLabel(community.role).toLowerCase()}
                </p>
              </div>
            </div>
            {canInvite ? (
              <Button
                variant="gold"
                size="sm"
                icon={UserPlus}
                onClick={() => setInviteOpen(true)}
                className="hidden sm:inline-flex"
              >
                Invite
              </Button>
            ) : null}
          </div>
        </div>

        <div className="px-4 py-3 sm:px-5">
          <Tabs
            tabs={tabs}
            value={tab}
            onChange={changeTab}
            className="border-0 bg-transparent p-0 shadow-none"
          />
        </div>
      </section>

      {community.role === 'moderator' ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-royal-100 bg-royal-50/60 px-4 py-3">
          <Info size={15} className="mt-0.5 shrink-0 text-royal-600" />
          <p className="text-[11px] leading-relaxed text-royal-900/65">
            <strong>Moderator access.</strong> You can review join requests, mute members and remove content in the
            community chat. Branding, settings, member roles and bans are controlled by the owner and administrators.
          </p>
        </div>
      ) : null}

      {tab === 'overview' ? (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {statsLoading && !stats ? (
              Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-28 rounded-2xl" />)
            ) : (
              <>
                <StatCard
                  icon={UsersRound}
                  label="Members"
                  value={stats?.members ?? community.memberCount}
                  hint="Active members with access to the private chat."
                  tone="royal"
                />
                <StatCard
                  icon={MessageCircle}
                  label="Messages · 7 days"
                  value={stats?.messagesLast7Days ?? 0}
                  hint="Visible messages posted by members this week."
                  tone="gold"
                />
                <StatCard
                  icon={UserCheck}
                  label="Join requests"
                  value={stats?.pendingRequests ?? 0}
                  hint="Private community requests waiting for a decision."
                  tone="success"
                />
                <StatCard
                  icon={Send}
                  label="Invitations"
                  value={stats?.pendingInvitations ?? 0}
                  hint="Unaccepted invitations that have not expired."
                  tone="rose"
                />
              </>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-5">
              <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
                <p className="eyebrow">A healthy room</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">What needs your attention</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => changeTab('requests')}
                    className="flex items-start gap-3 rounded-2xl border border-ink/[0.06] p-4 text-left transition hover:border-gold-400/50 hover:bg-gold-50/30"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-700">
                      <UserCheck size={16} />
                    </span>
                    <span>
                      <span className="block text-[12px] font-bold text-ink">Review join requests</span>
                      <span className="mt-0.5 block text-[10px] leading-relaxed text-ink/40">
                        {stats?.pendingRequests
                          ? `${pluralize(stats.pendingRequests, 'request')} waiting for a decision.`
                          : 'Nobody is waiting at the door right now.'}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => changeTab('members')}
                    className="flex items-start gap-3 rounded-2xl border border-ink/[0.06] p-4 text-left transition hover:border-royal/30 hover:bg-royal-50/30"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-royal-50 text-royal-600">
                      <UsersRound size={16} />
                    </span>
                    <span>
                      <span className="block text-[12px] font-bold text-ink">Look after the room</span>
                      <span className="mt-0.5 block text-[10px] leading-relaxed text-ink/40">
                        Manage roles, mute a member or review the team.
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => changeTab('invitations')}
                    className="flex items-start gap-3 rounded-2xl border border-ink/[0.06] p-4 text-left transition hover:border-emerald-200 hover:bg-emerald-50/30"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Send size={16} />
                    </span>
                    <span>
                      <span className="block text-[12px] font-bold text-ink">Invite thoughtfully</span>
                      <span className="mt-0.5 block text-[10px] leading-relaxed text-ink/40">
                        {canInvite
                          ? 'Bring in one or two people who will add to the room.'
                          : 'Member invitations are currently turned off.'}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => (canManageSettings ? changeTab('settings') : navigate(`/communities/${community.id}`))}
                    className="flex items-start gap-3 rounded-2xl border border-ink/[0.06] p-4 text-left transition hover:border-gold-400/50 hover:bg-gold-50/30"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-ink/50">
                      <Settings size={16} />
                    </span>
                    <span>
                      <span className="block text-[12px] font-bold text-ink">
                        {canManageSettings ? 'Community settings' : 'See the member view'}
                      </span>
                      <span className="mt-0.5 block text-[10px] leading-relaxed text-ink/40">
                        {canManageSettings
                          ? 'Branding, access, rules and invitation controls.'
                          : 'Open the community chat and member directory.'}
                      </span>
                    </span>
                  </button>
                </div>
              </section>

              <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow">Roles and care</p>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Who can do what</h2>
                  </div>
                  <ShieldCheck size={19} className="text-gold-600" />
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {[
                    {
                      role: 'owner',
                      text: 'Full control: appoint administrators, change roles, review requests, branding, settings and ownership.',
                    },
                    {
                      role: 'admin',
                      text: 'Manage members, roles (except administrators), requests, invitations, branding and settings.',
                    },
                    {
                      role: 'moderator',
                      text: 'Review join requests, mute members and moderate chat content. Settings stay with admins.',
                    },
                    {
                      role: 'member',
                      text: 'Read and post in the member chat, view the directory and invite members if enabled.',
                    },
                  ].map((item) => (
                    <div key={item.role} className="rounded-2xl border border-ink/[0.06] p-3.5">
                      <RoleBadge role={item.role} size="sm" />
                      <p className="mt-2 text-[10px] leading-relaxed text-ink/45">{item.text}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <aside className="space-y-4">
              <section className="rounded-3xl border border-gold-500/20 bg-gold-50/45 p-5">
                <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-gold-800/60">
                  <Lock size={11} /> Private by design
                </p>
                <p className="mt-2 text-[11px] leading-relaxed text-gold-900/60">
                  Members only see this community after joining or accepting an invitation. Photos are stored privately
                  and delivered only to active members.
                </p>
              </section>
              <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card">
                <h2 className="font-display text-lg font-semibold text-ink">Community at a glance</h2>
                <dl className="mt-4 space-y-3 text-[11px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink/45">Category</dt>
                    <dd className="font-bold text-ink">{categoryLabel}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink/45">Access</dt>
                    <dd className="font-bold text-ink">{community.visibility === 'private' ? 'Private' : 'Public'}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink/45">Member invites</dt>
                    <dd className="font-bold text-ink">
                      {community.settings?.allowMemberInvites === false ? 'Staff only' : 'Members allowed'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink/45">Chat</dt>
                    <dd className="font-bold text-ink">
                      {community.settings?.chatEnabled === false ? 'Paused' : 'Open'}
                    </dd>
                  </div>
                </dl>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4 w-full"
                  icon={ArrowRight}
                  onClick={() => navigate(`/communities/${community.id}`)}
                >
                  Open the community
                </Button>
              </section>
            </aside>
          </div>
        </div>
      ) : null}

      {tab === 'requests' ? (
        <section className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">The door</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Join requests</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-ink/40">
                Review notes from people who want to join. Approving opens the private chat and member directory to
                them immediately.
              </p>
            </div>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {requestFilters.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setRequestStatus(filter.value)}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-2 text-[10px] font-bold transition',
                    requestStatus === filter.value
                      ? 'border-ink bg-ink text-white'
                      : 'border-ink/[0.08] bg-white text-ink/45 hover:text-ink'
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {requestsLoading ? (
            <div className="mt-5 space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-40 rounded-2xl" />
              ))}
            </div>
          ) : requests.length ? (
            <div className="mt-5 space-y-3">
              {requests.map((request) => (
                <RequestCard
                  key={request.id}
                  request={request}
                  onDecide={decideRequest}
                  busy={requestBusy}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={requestStatus === 'pending' ? UserCheck : ShieldCheck}
              tone="royal"
              title={
                requestStatus === 'pending'
                  ? 'No one is waiting right now'
                  : `No ${requestStatus} requests`
              }
              description={
                requestStatus === 'pending'
                  ? 'New requests for this private community will appear here. You can also invite someone directly.'
                  : 'Switch back to pending to see who is waiting for a decision.'
              }
              action={
                requestStatus !== 'pending' ? (
                  <Button variant="outline" onClick={() => setRequestStatus('pending')}>
                    View pending
                  </Button>
                ) : canInvite ? (
                  <Button variant="gold" icon={UserPlus} onClick={() => setInviteOpen(true)}>
                    Invite someone
                  </Button>
                ) : null
              }
              className="py-12"
            />
          )}
        </section>
      ) : null}

      {tab === 'members' ? (
        <section className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">The people in the room</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                Members
                <span className="ml-2 text-base font-medium text-ink/30">{memberMeta.total}</span>
              </h2>
              <p className="mt-1 text-[11px] leading-relaxed text-ink/40">
                Roles, mutes and removals apply immediately. Removed members lose access to the chat, member list and
                all private photos.
              </p>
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
                aria-label="Search members"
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
            <div className="mt-5 space-y-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : members.length ? (
            <div className="mt-5 space-y-2">
              {members.map((member) => (
                <MemberRow
                  key={member.id}
                  member={member}
                  community={community}
                  onView={setSelectedMember}
                  onChangeRole={openRoleChange}
                  onMute={openMute}
                  onRemove={(target, ban) => setRemoveTarget({ member: target, ban })}
                  onTransfer={setTransferTarget}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={memberQuery || memberRole ? Search : UsersRound}
              tone="royal"
              title={memberQuery || memberRole ? 'No member matches' : 'No members to show'}
              description="Try a different name, city or role. Only active members appear here."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setMemberQuery('');
                    setMemberRole('');
                    setMemberRefresh((value) => value + 1);
                  }}
                >
                  Clear filters
                </Button>
              }
              className="py-12"
            />
          )}
        </section>
      ) : null}

      {tab === 'invitations' ? (
        <section className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Open doors</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Pending invitations</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-ink/40">
                Invitations expire after 30 days. Revoking one closes the invitation immediately, before the person
                joins.
              </p>
            </div>
            <Button variant="gold" size="sm" icon={UserPlus} onClick={() => setInviteOpen(true)}>
              New invitation
            </Button>
          </div>

          {invitationsLoading ? (
            <div className="mt-5 space-y-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : invitations.length ? (
            <div className="mt-5 space-y-2">
              {invitations.map((invitation) => {
                const person = invitation.invitee;
                return (
                  <div
                    key={invitation.id}
                    className="flex items-start gap-3 rounded-2xl border border-ink/[0.06] bg-white p-4"
                  >
                    <Avatar src={person?.photo} name={person?.firstName} size="lg" className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[13px] font-bold text-ink">
                          {person?.firstName || 'EKORA member'}
                          {person?.lastInitial ? ` ${person.lastInitial}.` : ''}
                        </p>
                        <Badge tone="gold" size="sm">
                          Invited
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-[10px] text-ink/40">
                        {[person?.city, person?.state].filter(Boolean).join(', ') || 'Location private'} · Sent{' '}
                        {formatRelative(invitation.createdAt)}
                      </p>
                      {invitation.message ? (
                        <p className="mt-2 rounded-xl bg-mist/70 px-3 py-2 text-[10px] leading-relaxed text-ink/55">
                          “{invitation.message}”
                        </p>
                      ) : null}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={X}
                      loading={revokingId === invitation.id}
                      onClick={() => revokeInvitation(invitation)}
                    >
                      Revoke
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={Send}
              tone="gold"
              title="No invitations waiting"
              description="Invite someone you trust into the room. They will only see the community after accepting, and you can revoke a pending invitation at any time."
              action={
                <Button variant="gold" icon={UserPlus} onClick={() => setInviteOpen(true)}>
                  Invite someone
                </Button>
              }
              className="py-12"
            />
          )}

          <div className="mt-5 rounded-2xl border border-gold-500/20 bg-gold-50/50 px-4 py-3">
            <p className="flex items-start gap-2 text-[10px] leading-relaxed text-gold-900/65">
              <Lock size={12} className="mt-0.5 shrink-0" />
              Invitations do not expose the member list, chat or photos. The invitation and your note are visible only
              to the person you chose.
            </p>
          </div>
        </section>
      ) : null}

      {tab === 'settings' && canManageSettings ? (
        <div className="space-y-5">
          <form onSubmit={saveSettings} className="space-y-5">
            <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal-600">
                  <Pencil size={18} />
                </span>
                <div>
                  <p className="eyebrow">The public face</p>
                  <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">Community details</h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                    This information appears in discovery. The member chat and photos remain private.
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <Field label="Community name" htmlFor="manage-name" required error={settingsErrors.name}>
                  <Input
                    id="manage-name"
                    value={settingsForm.name}
                    onChange={(event) => updateSettings('name', event.target.value.slice(0, 60))}
                    error={Boolean(settingsErrors.name)}
                  />
                </Field>
                <Field
                  label="Description"
                  htmlFor="manage-description"
                  required
                  error={settingsErrors.description}
                  hint="30–1,200 characters."
                >
                  <Textarea
                    id="manage-description"
                    value={settingsForm.description}
                    onChange={(event) => updateSettings('description', event.target.value.slice(0, 1200))}
                    rows={5}
                    error={Boolean(settingsErrors.description)}
                  />
                  <div className="mt-1 flex justify-end">
                    <span className="text-[10px] font-semibold text-ink/30">{settingsForm.description.length}/1200</span>
                  </div>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Category" htmlFor="manage-category" required error={settingsErrors.category}>
                    <Select
                      id="manage-category"
                      value={settingsForm.category}
                      onChange={(event) => updateSettings('category', event.target.value)}
                      error={Boolean(settingsErrors.category)}
                    >
                      <option value="">Choose a category</option>
                      {COMMUNITY_CATEGORIES.map((category) => (
                        <option key={category.value} value={category.value}>
                          {category.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Visibility" htmlFor="manage-visibility">
                    <Select
                      id="manage-visibility"
                      value={settingsForm.visibility}
                      onChange={(event) => updateSettings('visibility', event.target.value)}
                    >
                      {COMMUNITY_VISIBILITIES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field
                  label="Interest tags"
                  htmlFor="manage-tags"
                  error={settingsErrors.tags}
                  hint="Up to 8 tags, separated by commas."
                >
                  <Input
                    id="manage-tags"
                    value={settingsForm.tags}
                    onChange={(event) => updateSettings('tags', event.target.value.slice(0, 260))}
                    error={Boolean(settingsErrors.tags)}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="State" htmlFor="manage-state">
                    <Select
                      id="manage-state"
                      value={settingsForm.state}
                      onChange={(event) => {
                        updateSettings('state', event.target.value);
                        updateSettings('city', '');
                      }}
                    >
                      <option value="">No specific state</option>
                      {STATE_NAMES.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="City or town" htmlFor="manage-city">
                    <Input
                      id="manage-city"
                      value={settingsForm.city}
                      onChange={(event) => updateSettings('city', event.target.value.slice(0, 60))}
                      placeholder={cities[0] || 'e.g. Lagos'}
                      list="manage-city-options"
                    />
                    <datalist id="manage-city-options">
                      {cities.map((city) => (
                        <option key={city} value={city} />
                      ))}
                    </datalist>
                  </Field>
                </div>
                <Field
                  label="Community rules"
                  htmlFor="manage-rules"
                  error={settingsErrors.rules}
                  hint="Up to 2,000 characters. These are visible to members on the community page."
                >
                  <Textarea
                    id="manage-rules"
                    value={settingsForm.rules}
                    onChange={(event) => updateSettings('rules', event.target.value.slice(0, 2000))}
                    rows={5}
                    error={Boolean(settingsErrors.rules)}
                  />
                  <div className="mt-1 flex justify-end">
                    <span className="text-[10px] font-semibold text-ink/30">{settingsForm.rules.length}/2000</span>
                  </div>
                </Field>
              </div>
            </section>

            <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <p className="eyebrow">How the door works</p>
                  <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">Access and chat</h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                    Changes take effect immediately for everyone in the community.
                  </p>
                </div>
              </div>
              <div className="mt-5 space-y-5">
                <Toggle
                  checked={settingsForm.allowMemberInvites}
                  onChange={(value) => updateSettings('allowMemberInvites', value)}
                  label="Allow members to invite people"
                  description="When off, only owners, administrators and moderators can send invitations. Public joins and join requests still follow the visibility setting."
                />
                <div className="h-px bg-ink/[0.06]" />
                <Toggle
                  checked={settingsForm.chatEnabled}
                  onChange={(value) => updateSettings('chatEnabled', value)}
                  label="Community chat is open"
                  description="Turn this off to pause posting during a difficult moment. Members can still read earlier messages, and staff can still moderate."
                />
              </div>
            </section>

            <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-orange-50 text-orange-600">
                  <Flame size={18} />
                </span>
                <div>
                  <p className="eyebrow">A reason to show up</p>
                  <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">Daily community streak</h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                    The flame grows one day at a time when enough unique members take part. All counting happens
                    on the server and stays inside this community.
                  </p>
                </div>
              </div>

              {community.streak ? (
                <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-mist/60 p-3 text-center">
                  <div>
                    <p className="font-display text-xl font-semibold leading-none text-ink">
                      {community.streak.current || 0}
                    </p>
                    <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-ink/35">Current</p>
                  </div>
                  <div>
                    <p className="font-display text-xl font-semibold leading-none text-ink">
                      {community.streak.longest || 0}
                    </p>
                    <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-ink/35">Longest</p>
                  </div>
                  <div>
                    <p className="font-display text-xl font-semibold leading-none text-ink">
                      {community.streak.participantsToday || 0}/{community.streak.requiredMembers || 0}
                    </p>
                    <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-ink/35">Today</p>
                  </div>
                </div>
              ) : null}

              <div className="mt-5 space-y-5">
                <Toggle
                  checked={streakForm.enabled}
                  onChange={(value) => setStreakForm((current) => ({ ...current, enabled: value }))}
                  label="Daily streak is active"
                  description="Turn this off to pause counting without erasing the longest streak. Members keep their history for when it returns."
                />

                <div>
                  <p className="label">Activities that count</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-ink/40">
                    A member only needs one qualifying activity each day. Repeated messages, photos or taps never
                    add a second day.
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {COMMUNITY_STREAK_ACTIVITY_TYPES.map((type) => {
                      const checked = streakForm.activityKinds.includes(type.value);
                      return (
                        <button
                          key={type.value}
                          type="button"
                          aria-pressed={checked}
                          onClick={() => toggleStreakActivity(type.value)}
                          className={cn(
                            'flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-left transition',
                            checked
                              ? 'border-gold-400 bg-gold-50/60'
                              : 'border-ink/[0.07] bg-white hover:border-gold-300/60'
                          )}
                        >
                          <span
                            className={cn(
                              'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border',
                              checked
                                ? 'border-gold-600 bg-gold-500 text-ink'
                                : 'border-ink/20 text-transparent'
                            )}
                          >
                            <Check size={11} />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[11px] font-bold text-ink">{type.label}</span>
                            <span className="mt-0.5 block text-[10px] leading-relaxed text-ink/40">
                              {type.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
                  <Field label="How the threshold is measured" htmlFor="streak-threshold-type">
                    <Select
                      id="streak-threshold-type"
                      value={streakForm.thresholdType}
                      onChange={(event) =>
                        setStreakForm((current) => ({
                          ...current,
                          thresholdType: event.target.value,
                          thresholdValue:
                            event.target.value === 'percent'
                              ? Math.min(100, Number(current.thresholdValue) || 50)
                              : current.thresholdValue,
                        }))
                      }
                    >
                      {COMMUNITY_STREAK_THRESHOLD_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field
                    label={streakForm.thresholdType === 'percent' ? 'Percent needed' : 'Members needed'}
                    htmlFor="streak-threshold-value"
                  >
                    <Input
                      id="streak-threshold-value"
                      type="number"
                      min={1}
                      max={streakForm.thresholdType === 'percent' ? 100 : streakMembers || undefined}
                      value={streakForm.thresholdValue}
                      onChange={(event) =>
                        setStreakForm((current) => ({
                          ...current,
                          thresholdValue: event.target.value,
                        }))
                      }
                    />
                  </Field>
                </div>
                <p className="rounded-2xl bg-mist/60 px-4 py-3 text-[10px] leading-relaxed text-ink/45">
                  With {pluralize(streakMembers, 'active member')} today, this means at least{' '}
                  <strong className="text-ink">{requiredPreview}</strong> unique{' '}
                  {requiredPreview === 1 ? 'person needs' : 'people need'} to take part before midnight in Lagos.
                </p>

                <Toggle
                  checked={streakForm.notifyDaily}
                  onChange={(value) => setStreakForm((current) => ({ ...current, notifyDaily: value }))}
                  label="Send a daily reminder"
                  description="At most one nudge per day, sent after the Lagos day is underway. Members also see progress on the community page."
                />

                <div className="flex justify-end">
                  <Button
                    variant="gold"
                    icon={Flame}
                    loading={streakSaving}
                    onClick={saveStreakSettings}
                  >
                    Save streak settings
                  </Button>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-50 text-gold-700">
                  <ImagePlus size={18} />
                </span>
                <div>
                  <p className="eyebrow">The visual door</p>
                  <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">Branding</h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                    Choose images that make the community feel like itself. These are the only community images served
                    publicly.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
                <div>
                  <p className="label">Profile picture</p>
                  <input
                    ref={avatarRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                    className="hidden"
                    onChange={(event) => uploadBranding('avatar', event.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => avatarRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-3xl border border-dashed border-ink/15 bg-mist/50 text-ink/35 transition hover:border-gold-500 hover:text-gold-700 disabled:opacity-60"
                  >
                    <CommunityAvatar community={community} size={180} />
                    {uploadingAvatar ? (
                      <span className="absolute inset-0 grid place-items-center bg-ink/45 text-white">
                        <Loader2 size={22} className="animate-spin" />
                      </span>
                    ) : (
                      <span className="absolute inset-x-0 bottom-0 bg-ink/60 px-3 py-2 text-center text-[9px] font-bold uppercase tracking-wide text-white backdrop-blur">
                        Change photo
                      </span>
                    )}
                  </button>
                </div>
                <div>
                  <p className="label">Cover image</p>
                  <input
                    ref={coverRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                    className="hidden"
                    onChange={(event) => uploadBranding('cover', event.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => coverRef.current?.click()}
                    disabled={uploadingCover}
                    className="relative grid aspect-[16/7] w-full place-items-center overflow-hidden rounded-3xl border border-dashed border-ink/15 bg-ink text-white/45 transition hover:border-gold-400/60 disabled:opacity-60"
                  >
                    {cover ? (
                      <img src={cover} alt="" className="h-full w-full object-cover opacity-80" />
                    ) : (
                      <span className="flex flex-col items-center gap-2 text-center">
                        <ImagePlus size={24} />
                        <span className="text-[10px] font-bold uppercase tracking-wide">Add a cover image</span>
                      </span>
                    )}
                    {uploadingCover ? (
                      <span className="absolute inset-0 grid place-items-center bg-ink/45 text-white">
                        <Loader2 size={22} className="animate-spin" />
                      </span>
                    ) : (
                      <span className="absolute inset-x-0 bottom-0 bg-ink/60 px-3 py-2 text-center text-[9px] font-bold uppercase tracking-wide text-white backdrop-blur">
                        Change cover
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </section>

            <div className="flex flex-col-reverse gap-2 rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[10px] leading-relaxed text-ink/35">
                Changes to name, description, rules and branding are visible to members immediately.
              </p>
              <Button type="submit" variant="gold" icon={Check} loading={savingSettings}>
                Save settings
              </Button>
            </div>
          </form>

          {community.role === 'owner' ? (
            <section className="rounded-3xl border border-amber-200 bg-amber-50/60 p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-amber-800/70">
                    <Crown size={11} /> Owner only
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-ink">Ownership transfer</h2>
                  <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-amber-900/60">
                    You must transfer ownership before leaving this community. Choose the member you trust most from
                    the members tab; the change is immediate and cannot be undone by you afterwards.
                  </p>
                </div>
                <Button
                  variant="outline"
                  icon={UsersRound}
                  onClick={() => changeTab('members')}
                  className="border-amber-300 bg-white text-amber-900 hover:bg-amber-50"
                >
                  Choose a member
                </Button>
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {tab === 'settings' && !canManageSettings ? (
        <section className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
          <EmptyState
            icon={Lock}
            tone="neutral"
            title="Settings are managed by administrators"
            description="As a moderator you can review join requests, mute members and moderate content. Ask the owner or an administrator if something needs changing."
            action={
              <Button variant="outline" onClick={() => changeTab('overview')}>
                Back to overview
              </Button>
            }
          />
        </section>
      ) : null}

      <CommunityInviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        community={community}
        onInvited={() => {
          refreshManagement();
          if (tab === 'invitations') setInvitations((current) => current);
        }}
      />

      <CommunityMemberModal
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        member={selectedMember}
        communityName={community.name}
      />

      <Modal
        open={Boolean(roleTarget)}
        onClose={roleSaving ? undefined : () => setRoleTarget(null)}
        title={roleTarget ? `Change role for ${roleTarget.firstName}` : 'Change member role'}
        description="Roles control what a member can do inside this community. Changes are immediate."
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setRoleTarget(null)} disabled={roleSaving}>
              Cancel
            </Button>
            <Button
              variant="gold"
              icon={ShieldCheck}
              loading={roleSaving}
              disabled={!roleTarget || roleValue === roleTarget.role}
              onClick={saveRole}
            >
              Save role
            </Button>
          </div>
        }
      >
        {roleTarget ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-mist px-4 py-3">
              <Avatar src={roleTarget.photo} name={roleTarget.firstName} size="md" />
              <div>
                <p className="text-sm font-bold text-ink">
                  {roleTarget.firstName}
                  {roleTarget.lastInitial ? ` ${roleTarget.lastInitial}.` : ''}
                </p>
                <p className="mt-0.5 text-[10px] text-ink/40">Current role: {communityRoleLabel(roleTarget.role)}</p>
              </div>
            </div>
            <div className="space-y-2">
              {roleOptions.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleValue(role)}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition',
                    roleValue === role
                      ? 'border-gold-500 bg-gold-50/70'
                      : 'border-ink/[0.08] hover:border-gold-400/40'
                  )}
                >
                  <span>
                    <span className="block text-[12px] font-bold text-ink">{communityRoleLabel(role)}</span>
                    <span className="mt-0.5 block text-[10px] leading-relaxed text-ink/40">
                      {role === 'admin'
                        ? 'Manage members, settings, branding and requests. Only the owner can appoint administrators.'
                        : role === 'moderator'
                          ? 'Review join requests, mute members and moderate chat content.'
                          : 'Take part in the private chat and member directory.'}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'grid h-5 w-5 shrink-0 place-items-center rounded-full border',
                      roleValue === role ? 'border-gold-500 bg-gold-500 text-ink' : 'border-ink/15 text-transparent'
                    )}
                  >
                    <Check size={12} />
                  </span>
                </button>
              ))}
            </div>
            {community.role !== 'owner' ? (
              <p className="text-[10px] leading-relaxed text-ink/35">
                As an administrator you can promote members to moderators, but only the owner can appoint or demote
                administrators.
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(muteTarget)}
        onClose={muteSaving ? undefined : () => setMuteTarget(null)}
        title={muteTarget ? `Chat access for ${muteTarget.firstName}` : 'Mute member'}
        description="A mute stops a member from posting in the community chat. They can still read the room."
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setMuteTarget(null)} disabled={muteSaving}>
              Cancel
            </Button>
            <Button
              variant={Number(muteHours) > 0 ? 'danger' : 'gold'}
              icon={Number(muteHours) > 0 ? VolumeX : Volume2}
              loading={muteSaving}
              onClick={saveMute}
            >
              {Number(muteHours) > 0 ? 'Apply mute' : 'Lift mute'}
            </Button>
          </div>
        }
      >
        {muteTarget ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-mist px-4 py-3">
              <Avatar src={muteTarget.photo} name={muteTarget.firstName} size="md" />
              <div>
                <p className="text-sm font-bold text-ink">
                  {muteTarget.firstName}
                  {muteTarget.lastInitial ? ` ${muteTarget.lastInitial}.` : ''}
                </p>
                <p className="mt-0.5 text-[10px] text-ink/40">
                  {muteTarget.isMuted
                    ? `Currently muted${muteTarget.mutedUntil ? ` until ${formatRelative(muteTarget.mutedUntil)}` : ''}.`
                    : 'Not currently muted.'}
                </p>
              </div>
            </div>
            <Field label="Mute duration" htmlFor="mute-hours">
              <Select
                id="mute-hours"
                value={muteHours}
                onChange={(event) => setMuteHours(Number(event.target.value))}
              >
                <option value={0}>Lift the mute — let them chat</option>
                {muteDurations.map((duration) => (
                  <option key={duration.value} value={duration.value}>
                    {duration.label}
                  </option>
                ))}
              </Select>
            </Field>
            <p className="rounded-2xl bg-royal-50/60 px-4 py-3 text-[10px] leading-relaxed text-royal-900/60">
              A muted member can still read earlier messages. They will see the mute status themselves. Use the mute
              for cooling a conversation, not for punishment without context.
            </p>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={removeMember}
        loading={removing}
        title={
          removeTarget?.ban
            ? `Ban ${removeTarget.member.firstName}?`
            : `Remove ${removeTarget?.member?.firstName || 'this member'}?`
        }
        description={
          removeTarget?.ban
            ? 'They will lose access immediately and will not be able to request to join again. Their past messages stay in the chat unless individually removed.'
            : 'They will lose access to the chat, member list and private photos. They can request to join again if the community is open.'
        }
        confirmLabel={removeTarget?.ban ? 'Ban member' : 'Remove member'}
      >
        {removeTarget ? (
          <div className="flex items-center gap-3 rounded-2xl bg-mist px-4 py-3">
            <Avatar src={removeTarget.member.photo} name={removeTarget.member.firstName} size="md" />
            <div>
              <p className="text-sm font-bold text-ink">
                {removeTarget.member.firstName}
                {removeTarget.member.lastInitial ? ` ${removeTarget.member.lastInitial}.` : ''}
              </p>
              <p className="mt-0.5 text-[10px] text-ink/40">{communityRoleLabel(removeTarget.member.role)}</p>
            </div>
          </div>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        onConfirm={transferOwnership}
        loading={transferring}
        tone="gold"
        title={`Transfer ownership to ${transferTarget?.firstName || 'this member'}?`}
        description="You will become an administrator and lose owner-only powers immediately. The new owner will control the community, its team and its future. This cannot be undone by you alone."
        confirmLabel="Transfer ownership"
      >
        {transferTarget ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-gold-50 px-4 py-3">
              <Avatar src={transferTarget.photo} name={transferTarget.firstName} size="md" />
              <div>
                <p className="text-sm font-bold text-ink">
                  {transferTarget.firstName}
                  {transferTarget.lastInitial ? ` ${transferTarget.lastInitial}.` : ''}
                </p>
                <p className="mt-0.5 text-[10px] text-ink/40">Current role: {communityRoleLabel(transferTarget.role)}</p>
              </div>
              <Crown size={18} className="ml-auto text-gold-600" />
            </div>
            <p className="flex items-start gap-2 text-[10px] leading-relaxed text-amber-900/60">
              <Info size={12} className="mt-0.5 shrink-0" />
              Only choose someone you trust to look after the community and its members.
            </p>
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
