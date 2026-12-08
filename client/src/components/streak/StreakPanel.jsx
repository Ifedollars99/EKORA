import { Camera, Check, Flame, Sparkles, Trophy } from 'lucide-react';
import { format } from 'date-fns';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { cn } from '../../utils/cn';

const dayDate = (day) => new Date(`${day}T12:00:00+01:00`);

function statusCopy(streak, name) {
  if (!streak) return '';
  const them = name || 'your match';
  if (streak.status === 'active') return `You are both safe today. The flame stays lit.`;
  if (streak.status === 'at_risk') {
    if (streak.today?.you?.qualified && !streak.today?.partner?.qualified) {
      return `${them} still needs to check in today. A nudge before midnight keeps it alive.`;
    }
    if (streak.today?.partner?.qualified && !streak.today?.you?.qualified) {
      return `${them} is waiting on you today. A message or photo keeps the flame alive.`;
    }
    return `You both still need to check in today. One message or photo each keeps it alive.`;
  }
  if (streak.status === 'pending') {
    if (streak.today?.you?.qualified && !streak.today?.partner?.qualified) {
      return `You have started today. ${them}'s reply begins the next streak.`;
    }
    if (streak.today?.partner?.qualified && !streak.today?.you?.qualified) {
      return `${them} has started today. Your reply begins the next streak.`;
    }
    return `Today is started. Both of you need to show up to begin the streak.`;
  }
  if (streak.status === 'expired') return 'Your last streak has ended. A new one is one message away.';
  return 'A streak begins when you both show up on the same day.';
}

function statusTone(streak) {
  if (streak?.status === 'active') return 'bg-emerald-50 text-emerald-700';
  if (streak?.status === 'at_risk') return 'bg-amber-50 text-amber-700';
  if (streak?.status === 'pending') return 'bg-royal-50 text-royal-700';
  return 'bg-ink/[0.05] text-ink/45';
}

export default function StreakPanel({
  open,
  onClose,
  streak,
  profile,
  loading = false,
  onSendPhoto,
  sendingPhoto = false,
}) {
  const name = profile?.firstName || 'your match';
  const current = streak?.current || 0;
  const longest = streak?.longest || 0;
  const active = Boolean(streak?.active);
  const nextMilestone = streak?.nextMilestone || null;
  const challenge = streak?.challenge;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Your daily streak"
      description="A message, a photo, or today's photo prompt from each of you keeps the flame alive."
      size="md"
      bodyClassName="space-y-5 bg-mist/25"
    >
      {loading && !streak ? (
        <div className="space-y-3">
          <div className="h-40 animate-pulse rounded-3xl bg-ink/[0.05]" />
          <div className="h-24 animate-pulse rounded-3xl bg-white" />
          <div className="h-32 animate-pulse rounded-3xl bg-white" />
        </div>
      ) : !streak ? (
        <p className="rounded-2xl bg-white p-5 text-sm text-ink/50 shadow-sm">
          This conversation is not quite ready for a streak yet. Send a message to begin.
        </p>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2B1606] via-[#7A2E0B] to-[#E87722] p-5 text-white shadow-gold">
            <div className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-24 left-8 h-40 w-40 rounded-full bg-gold-300/20 blur-2xl" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em]', statusTone(streak))}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {streak.status === 'active'
                    ? 'Safe today'
                    : streak.status === 'at_risk'
                      ? 'Needs a check-in'
                      : streak.status === 'pending'
                        ? 'In progress'
                        : streak.status === 'expired'
                          ? 'Start again'
                          : 'No streak yet'}
                </span>
                <div className="mt-4 flex items-end gap-3">
                  <span className={cn('grid h-16 w-16 place-items-center rounded-2xl bg-white/12 backdrop-blur', active && 'animate-pulse-soft')}>
                    <Flame size={38} className={cn('drop-shadow-[0_0_18px_rgba(255,196,120,0.65)]', active ? 'text-gold-200' : 'text-white/55')} />
                  </span>
                  <div className="pb-1">
                    <p className="font-display text-5xl font-semibold leading-none tracking-tight">
                      {current}
                      <span className="ml-1.5 text-sm font-medium text-white/70">day{current === 1 ? '' : 's'}</span>
                    </p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/55">
                      {active ? 'Current streak' : 'Start your streak'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="rounded-2xl bg-black/15 px-3 py-2 text-right backdrop-blur">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/50">Longest</p>
                <p className="mt-1 flex items-center justify-end gap-1 text-sm font-bold">
                  <Trophy size={13} className="text-gold-200" /> {longest}
                </p>
              </div>
            </div>
            <p className="relative mt-4 text-[11px] leading-relaxed text-white/75">{statusCopy(streak, name)}</p>
          </div>

          <section className="rounded-3xl border border-ink/[0.05] bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">Last seven days</p>
                <p className="mt-0.5 text-[11px] text-ink/45">Both must contribute for a day to count.</p>
              </div>
              <div className="flex items-center gap-2 text-[9px] font-semibold text-ink/35">
                <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-royal-500" /> You</span>
                <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-gold-500" /> {name}</span>
              </div>
            </div>
            <div className="mt-4 flex items-start justify-between gap-1">
              {(streak.recentDays || []).map((day) => (
                <div key={day.day} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" title={format(dayDate(day.day), 'EEEE, d MMMM')}>
                  <span
                    className={cn(
                      'grid h-9 w-9 place-items-center rounded-full border text-[10px] font-bold',
                      day.complete
                        ? 'border-orange-200 bg-orange-50 text-orange-600'
                        : day.isToday
                          ? 'border-royal/30 bg-royal-50 text-royal-600'
                          : 'border-ink/[0.07] bg-mist text-ink/30'
                    )}
                  >
                    {day.complete ? <Flame size={16} /> : format(dayDate(day.day), 'd')}
                  </span>
                  <span className={cn('text-[9px] font-bold uppercase tracking-wide', day.isToday ? 'text-royal-600' : 'text-ink/30')}>
                    {format(dayDate(day.day), 'EEEEE')}
                  </span>
                  <span className="flex items-center gap-0.5">
                    <span className={cn('h-1.5 w-1.5 rounded-full', day.mine ? 'bg-royal-500' : 'bg-ink/10')} />
                    <span className={cn('h-1.5 w-1.5 rounded-full', day.partner ? 'bg-gold-500' : 'bg-ink/10')} />
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-ink/[0.05] bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">
                  <Sparkles size={12} className="text-gold-500" /> Milestones
                </p>
                <p className="mt-1 text-[11px] text-ink/45">
                  {nextMilestone ? `${nextMilestone - current} more day${nextMilestone - current === 1 ? '' : 's'} to ${nextMilestone}.` : 'You have reached every milestone. Extraordinary.'}
                </p>
              </div>
              {nextMilestone ? (
                <span className="rounded-full bg-gold-50 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-gold-700">
                  Next {nextMilestone}
                </span>
              ) : null}
            </div>
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
              {(streak.milestones || []).map((milestone) => {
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
          </section>

          {challenge ? (
            <section className="overflow-hidden rounded-3xl border border-gold-500/20 bg-gradient-to-br from-gold-50 to-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gold-600 shadow-sm">
                  <Camera size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-700">Today's photo challenge</p>
                  <p className="mt-1 font-display text-lg font-semibold leading-snug text-ink">{challenge.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink/45">{challenge.hint}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-1', challenge.doneByYou ? 'bg-emerald-50 text-emerald-700' : 'bg-white text-ink/40')}>
                      {challenge.doneByYou ? <Check size={10} /> : null} You
                    </span>
                    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-1', challenge.doneByPartner ? 'bg-emerald-50 text-emerald-700' : 'bg-white text-ink/40')}>
                      {challenge.doneByPartner ? <Check size={10} /> : null} {name}
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-[9px] leading-relaxed text-ink/35">
                  A challenge photo is also your daily check-in. One contribution per person per day.
                </p>
                <Button
                  variant="gold"
                  size="sm"
                  icon={Camera}
                  onClick={onSendPhoto}
                  loading={sendingPhoto}
                  disabled={challenge.doneByYou}
                  className="shrink-0"
                >
                  {challenge.doneByYou ? 'Shared' : 'Send photo'}
                </Button>
              </div>
            </section>
          ) : null}
        </>
      )}
    </Modal>
  );
}
