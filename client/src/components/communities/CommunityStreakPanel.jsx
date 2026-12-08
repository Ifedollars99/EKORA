import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Camera,
  Check,
  Flame,
  HeartHandshake,
  Loader2,
  Sparkles,
  Trophy,
  UsersRound,
} from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { communitiesApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import {
  COMMUNITY_STREAK_MILESTONES,
  COMMUNITY_STREAK_STATUS_LABELS,
  communityStreakActivityLabel,
} from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { pluralize } from '../../utils/format';
import { cn } from '../../utils/cn';

const dayDate = (day) => new Date(`${day}T12:00:00+01:00`);

function statusTone(streak) {
  if (streak?.status === 'active') return 'bg-emerald-50 text-emerald-700';
  if (streak?.status === 'at_risk') return 'bg-amber-50 text-amber-700';
  if (streak?.status === 'pending') return 'bg-royal-50 text-royal-700';
  if (streak?.status === 'paused') return 'bg-ink/[0.06] text-ink/45';
  return 'bg-ink/[0.05] text-ink/45';
}

function statusCopy(streak) {
  if (!streak) return '';
  const needed = Math.max(0, (streak.requiredMembers || 0) - (streak.participantsToday || 0));
  if (streak.status === 'paused') {
    return 'An administrator has paused community streaks. The history stays here for when it returns.';
  }
  if (streak.status === 'active') {
    return 'The room showed up today. The flame is safe until tomorrow.';
  }
  if (streak.status === 'at_risk') {
    return needed > 0
      ? `${needed} more ${needed === 1 ? 'member needs' : 'members need'} to participate today to keep the flame alive.`
      : 'Today is nearly complete. A few more members keep the flame alive.';
  }
  if (streak.status === 'pending') {
    return needed > 0
      ? `${needed} more ${needed === 1 ? 'member is' : 'members are'} needed to start today’s streak.`
      : 'Today is almost qualified. One more participation starts the flame.';
  }
  if (streak.status === 'expired') {
    return 'The last streak ended. Today’s activity can start a new flame for everyone.';
  }
  return 'A community streak starts when enough unique members participate on the same day.';
}

export function CommunityStreakMini({ streak, loading = false, onOpen }) {
  if (loading && !streak) {
    return <Skeleton className="h-28 rounded-3xl" />;
  }
  if (!streak) return null;
  const percent = Math.min(100, streak.percentToday || 0);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group w-full overflow-hidden rounded-3xl border border-gold-500/20 bg-gradient-to-br from-gold-50 via-white to-white p-4 text-left shadow-card transition hover:border-gold-400/50"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-gold-800/60">
          <Flame size={12} className="text-orange-500" /> Community flame
        </span>
        <span className="text-[9px] font-bold uppercase tracking-wide text-ink/30 group-hover:text-ink/50">
          View
        </span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="font-display text-3xl font-semibold leading-none text-ink">
          {streak.current || 0}
          <span className="ml-1 text-xs font-medium text-ink/40">
            day{streak.current === 1 ? '' : 's'}
          </span>
        </p>
        <span className={cn('rounded-full px-2 py-1 text-[9px] font-bold', statusTone(streak))}>
          {COMMUNITY_STREAK_STATUS_LABELS[streak.status] || 'Streak'}
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
        <span
          className="block h-full rounded-full bg-gradient-to-r from-gold-400 to-orange-500 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 flex items-center justify-between gap-2 text-[9px] font-semibold text-ink/40">
        <span>
          {streak.participantsToday || 0}/{streak.requiredMembers || 0} needed today
        </span>
        <span>{percent}% of members</span>
      </p>
    </button>
  );
}

export default function CommunityStreakPanel({
  community,
  streak,
  loading = false,
  onStreakChange,
  onOpenChat,
}) {
  const { user } = useAuth();
  const [checking, setChecking] = useState(false);
  const [challenging, setChallenging] = useState(false);
  const [appreciationOpen, setAppreciationOpen] = useState(false);
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [note, setNote] = useState('');
  const [sendingAppreciation, setSendingAppreciation] = useState(false);

  const enabledTypes = useMemo(
    () => (streak?.activityTypes || []).filter((type) => type.enabled),
    [streak?.activityTypes]
  );
  const current = streak?.current || 0;
  const longest = streak?.longest || 0;
  const required = streak?.requiredMembers || 0;
  const participants = streak?.participantsToday || 0;
  const percent = Math.min(100, streak?.percentToday || 0);
  const nextMilestone = streak?.nextMilestone || null;
  const checkedIn = Boolean(streak?.today?.you?.checkedIn);
  const challengeDone = Boolean(streak?.today?.you?.challengeDone);
  const photoDone = Boolean(streak?.today?.you?.photoDone);
  const checkInEnabled = enabledTypes.some((type) => type.value === 'check_in');
  const groupChallengeEnabled = enabledTypes.some((type) => type.value === 'group_challenge');
  const photoEnabled = enabledTypes.some((type) => type.value === 'photo_challenge');
  const appreciationEnabled = enabledTypes.some((type) => type.value === 'appreciation');

  useEffect(() => {
    if (!appreciationOpen || !community?.id) return undefined;
    let alive = true;
    setMembersLoading(true);
    communitiesApi
      .members(community.id, { limit: 50 })
      .then((data) => {
        if (!alive) return;
        setMembers((data.members || []).filter((member) => member.userId !== user?.id));
      })
      .catch((error) => {
        if (!alive) return;
        toast.error(apiErrorMessage(error));
      })
      .finally(() => {
        if (alive) setMembersLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [appreciationOpen, community?.id, user?.id]);

  const updateStreak = (nextStreak) => {
    if (nextStreak) onStreakChange?.(nextStreak);
  };

  const checkIn = async () => {
    if (!community?.id || checking || checkedIn) return;
    setChecking(true);
    try {
      const data = await communitiesApi.checkIn(community.id);
      updateStreak(data.streak);
      toast.success(checkedIn ? 'You are already checked in.' : 'You checked in for today.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setChecking(false);
    }
  };

  const completeChallenge = async () => {
    if (!community?.id || challenging || challengeDone) return;
    setChallenging(true);
    try {
      const data = await communitiesApi.completeChallenge(community.id);
      updateStreak(data.streak);
      toast.success('Today’s group challenge is marked complete.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setChallenging(false);
    }
  };

  const openAppreciation = () => {
    setSelectedMemberId('');
    setNote('');
    setAppreciationOpen(true);
  };

  const sendAppreciation = async () => {
    if (!selectedMemberId || sendingAppreciation) return;
    setSendingAppreciation(true);
    try {
      const data = await communitiesApi.appreciate(community.id, {
        userId: selectedMemberId,
        note: note.trim(),
      });
      updateStreak(data.streak);
      toast.success(`Appreciation sent to ${data.recipient?.firstName || 'your community member'}.`);
      setAppreciationOpen(false);
      setSelectedMemberId('');
      setNote('');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSendingAppreciation(false);
    }
  };

  if (loading && !streak) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-52 rounded-3xl" />
        <Skeleton className="h-36 rounded-3xl" />
        <Skeleton className="h-48 rounded-3xl" />
      </div>
    );
  }

  if (!streak) return null;

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2B1606] via-[#7A2E0B] to-[#E87722] p-5 text-white shadow-gold sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-8 h-44 w-44 rounded-full bg-gold-300/20 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em]',
                statusTone(streak)
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {COMMUNITY_STREAK_STATUS_LABELS[streak.status] || 'Community streak'}
            </span>
            <div className="mt-4 flex items-end gap-3">
              <span
                className={cn(
                  'grid h-16 w-16 place-items-center rounded-2xl bg-white/12 backdrop-blur',
                  streak.active && 'animate-pulse-soft'
                )}
              >
                <Flame
                  size={38}
                  className={cn(
                    'drop-shadow-[0_0_18px_rgba(255,196,120,0.65)]',
                    streak.active ? 'text-gold-200' : 'text-white/55'
                  )}
                />
              </span>
              <div className="pb-1">
                <p className="font-display text-5xl font-semibold leading-none tracking-tight">
                  {current}
                  <span className="ml-1.5 text-sm font-medium text-white/70">
                    day{current === 1 ? '' : 's'}
                  </span>
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/55">
                  Community flame
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl bg-black/15 px-3 py-2 text-right backdrop-blur">
            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/50">Longest</p>
            <p className="mt-1 flex items-center justify-end gap-1 text-sm font-bold">
              <Trophy size={13} className="text-gold-200" /> {longest}
            </p>
            <p className="mt-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white/50">
              Next milestone
            </p>
            <p className="mt-0.5 text-sm font-bold">{nextMilestone || '—'}</p>
          </div>
        </div>
        <p className="relative mt-4 text-[11px] leading-relaxed text-white/75">{statusCopy(streak)}</p>
        {!streak.enabled ? (
          <p className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-white/65">
            Paused by an administrator
          </p>
        ) : null}
      </section>

      <section className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">
              Today’s participation
            </p>
            <p className="mt-1 text-[12px] font-semibold text-ink">
              {participants} of {pluralize(streak.activeMembers || 0, 'member')} participated
            </p>
            <p className="mt-0.5 text-[10px] text-ink/40">
              {required} unique {required === 1 ? 'member is' : 'members are'} needed to keep the day.
            </p>
          </div>
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide',
              streak.today?.complete
                ? 'bg-emerald-50 text-emerald-700'
                : streak.today?.qualified
                  ? 'bg-royal-50 text-royal-700'
                  : 'bg-amber-50 text-amber-700'
            )}
          >
            {streak.today?.complete ? 'Complete' : streak.today?.qualified ? 'Qualified' : 'In progress'}
          </span>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-ink/[0.07]">
          <span
            className="block h-full rounded-full bg-gradient-to-r from-gold-400 to-orange-500 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[9px] font-semibold text-ink/40">
          <span>{percent}% of active members</span>
          <span>{Math.max(0, required - participants)} still needed</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {checkInEnabled ? (
            <Button
              variant={checkedIn ? 'outline' : 'gold'}
              size="sm"
              icon={checkedIn ? Check : UsersRound}
              loading={checking}
              disabled={checkedIn}
              onClick={checkIn}
            >
              {checkedIn ? 'Checked in today' : 'Check in today'}
            </Button>
          ) : null}
          {groupChallengeEnabled ? (
            <Button
              variant={challengeDone ? 'outline' : 'primary'}
              size="sm"
              icon={challengeDone ? Check : Sparkles}
              loading={challenging}
              disabled={challengeDone}
              onClick={completeChallenge}
            >
              {challengeDone ? 'Challenge complete' : 'Complete challenge'}
            </Button>
          ) : null}
          {photoEnabled ? (
            <Button
              variant={photoDone ? 'outline' : 'dark'}
              size="sm"
              icon={photoDone ? Check : Camera}
              disabled={photoDone}
              onClick={onOpenChat}
            >
              {photoDone ? 'Photo shared today' : 'Share challenge photo'}
            </Button>
          ) : null}
          {appreciationEnabled ? (
            <Button variant="outline" size="sm" icon={HeartHandshake} onClick={openAppreciation}>
              Appreciate someone
            </Button>
          ) : null}
        </div>
        {!enabledTypes.length ? (
          <p className="mt-3 text-[10px] leading-relaxed text-ink/40">
            The community team has not chosen any qualifying activities yet.
          </p>
        ) : null}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">
                <CalendarDays size={12} className="text-gold-500" /> Last seven days
              </p>
              <p className="mt-1 text-[10px] text-ink/40">
                A day counts when enough unique members participate.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-start justify-between gap-1">
            {(streak.recentDays || []).map((day) => (
              <div
                key={day.day}
                className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
                title={`${format(dayDate(day.day), 'EEEE, d MMMM')} · ${day.participants} participants`}
              >
                <span
                  className={cn(
                    'grid h-9 w-9 place-items-center rounded-full border text-[10px] font-bold',
                    day.qualified
                      ? 'border-orange-200 bg-orange-50 text-orange-600'
                      : day.isToday
                        ? 'border-royal/30 bg-royal-50 text-royal-600'
                        : 'border-ink/[0.07] bg-mist text-ink/30'
                  )}
                >
                  {day.qualified ? <Flame size={15} /> : format(dayDate(day.day), 'd')}
                </span>
                <span
                  className={cn(
                    'text-[9px] font-bold uppercase tracking-wide',
                    day.isToday ? 'text-royal-600' : 'text-ink/30'
                  )}
                >
                  {format(dayDate(day.day), 'EEEEE')}
                </span>
                <span className="text-[8px] font-semibold text-ink/30">{day.participants}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-5">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">
            <Sparkles size={12} className="text-gold-500" /> Milestones
          </p>
          <p className="mt-1 text-[10px] text-ink/40">
            {nextMilestone
              ? `${nextMilestone - current} more day${nextMilestone - current === 1 ? '' : 's'} to the next milestone.`
              : 'Every community milestone has been reached.'}
          </p>
          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
            {COMMUNITY_STREAK_MILESTONES.map((milestone) => {
              const reached = current >= milestone;
              const next = nextMilestone === milestone;
              return (
                <span
                  key={milestone}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[10px] font-bold',
                    reached
                      ? 'border-orange-200 bg-orange-50 text-orange-600'
                      : next
                        ? 'border-gold-300 bg-gold-50 text-gold-700'
                        : 'border-ink/[0.06] bg-mist text-ink/25'
                  )}
                >
                  {reached ? <Check size={10} /> : <Flame size={10} />} {milestone}
                </span>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {enabledTypes.map((type) => (
              <span
                key={type.value}
                className="rounded-full bg-mist px-2.5 py-1 text-[9px] font-semibold text-ink/45"
              >
                {communityStreakActivityLabel(type.value)}
              </span>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">
              <Trophy size={12} className="text-gold-600" /> Community leaderboard
            </p>
            <p className="mt-1 text-[10px] text-ink/40">
              Unique participation days over the last {streak.leaderboardWindowDays || 30} days.
            </p>
          </div>
          {streak.viewerRank ? (
            <span className="rounded-full bg-royal-50 px-2.5 py-1 text-[9px] font-bold text-royal-700">
              You: #{streak.viewerRank.rank} · {streak.viewerRank.count} days
            </span>
          ) : null}
        </div>
        {streak.leaderboard?.length ? (
          <ol className="mt-4 space-y-2">
            {streak.leaderboard.map((entry, index) => (
              <li
                key={entry.userId}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border px-3 py-2.5',
                  entry.isYou ? 'border-gold-300 bg-gold-50/50' : 'border-ink/[0.05] bg-white'
                )}
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink/[0.05] text-[9px] font-bold text-ink/45">
                  {index + 1}
                </span>
                <Avatar src={entry.photo} name={entry.firstName} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-bold text-ink">
                    {entry.firstName}
                    {entry.lastInitial ? ` ${entry.lastInitial}.` : ''}
                    {entry.isYou ? <span className="ml-1 font-medium text-ink/35">(you)</span> : null}
                  </p>
                </div>
                <span className="text-[10px] font-bold text-ink/50">
                  {entry.count} {entry.count === 1 ? 'day' : 'days'}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 rounded-2xl bg-mist/60 px-4 py-3 text-[10px] leading-relaxed text-ink/45">
            The leaderboard starts filling as members take part. No one can appear twice for the same day.
          </p>
        )}
      </section>

      <Modal
        open={appreciationOpen}
        onClose={sendingAppreciation ? undefined : () => setAppreciationOpen(false)}
        title="Appreciate someone"
        description="One appreciation per member per day. It counts toward today’s participation and sends a private notification."
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              onClick={() => setAppreciationOpen(false)}
              disabled={sendingAppreciation}
            >
              Cancel
            </Button>
            <Button
              variant="gold"
              icon={HeartHandshake}
              loading={sendingAppreciation}
              disabled={!selectedMemberId}
              onClick={sendAppreciation}
            >
              Send appreciation
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {membersLoading ? (
            <div className="flex items-center gap-2 rounded-2xl bg-mist px-4 py-3 text-[11px] text-ink/45">
              <Loader2 size={14} className="animate-spin" /> Loading community members…
            </div>
          ) : members.length ? (
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {members.map((member) => (
                <button
                  key={member.userId}
                  type="button"
                  onClick={() => setSelectedMemberId(member.userId)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition',
                    selectedMemberId === member.userId
                      ? 'border-gold-400 bg-gold-50/60'
                      : 'border-ink/[0.06] hover:border-gold-300/60'
                  )}
                >
                  <Avatar src={member.photo} name={member.firstName} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-bold text-ink">
                      {member.firstName}
                      {member.lastInitial ? ` ${member.lastInitial}.` : ''}
                    </span>
                    <span className="block text-[9px] text-ink/40">
                      {member.isMuted ? 'Muted in chat' : member.role}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'grid h-5 w-5 place-items-center rounded-full border',
                      selectedMemberId === member.userId
                        ? 'border-gold-500 bg-gold-500 text-ink'
                        : 'border-ink/15 text-transparent'
                    )}
                  >
                    <Check size={12} />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl bg-mist px-4 py-3 text-[11px] text-ink/45">
              There is no other active member to appreciate yet.
            </p>
          )}
          <div>
            <label className="label" htmlFor="streak-appreciation-note">
              Add a short note (optional)
            </label>
            <textarea
              id="streak-appreciation-note"
              value={note}
              onChange={(event) => setNote(event.target.value.slice(0, 280))}
              rows={3}
              placeholder="Thank them for something specific…"
              className="field resize-none"
            />
            <div className="mt-1 flex justify-end">
              <span className="text-[9px] font-semibold text-ink/30">{note.length}/280</span>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
