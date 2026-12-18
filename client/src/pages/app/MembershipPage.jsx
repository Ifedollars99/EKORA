import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Crown,
  Gem,
  HeartHandshake,
  Info,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Badge, { PlanBadge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import { StaticChip } from '../../components/ui/Chips';
import { subscriptionsApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { MEMBERSHIP_PLANS, PLAN_ORDER } from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { formatDate, naira } from '../../utils/format';
import { cn } from '../../utils/cn';

const planIcons = { free: HeartHandshake, gold: Crown, premium: Gem };

const planAccent = {
  free: {
    card: 'border-ink/[0.08] bg-white',
    icon: 'bg-royal-50 text-royal-600',
    button: 'outline',
    badge: 'neutral',
  },
  gold: {
    card: 'border-gold-500/35 bg-gradient-to-b from-gold-50/80 to-white',
    icon: 'bg-gold-100 text-gold-700',
    button: 'gold',
    badge: 'gold',
  },
  premium: {
    card: 'border-ink/15 bg-gradient-to-b from-ink to-ink-800 text-white',
    icon: 'bg-white/10 text-gold-300',
    button: 'gold',
    badge: 'premium',
  },
};

export default function MembershipPage() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState('');
  const [joinedPlan, setJoinedPlan] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await subscriptionsApi.me();
      setData(response);
      refresh();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [refresh]);

  useEffect(() => {
    load();
  }, [load]);

  const joinLaunchList = async (planKey) => {
    setBusyPlan(planKey);
    try {
      const response = await subscriptionsApi.interest(planKey);
      setJoinedPlan(planKey);
      toast.success(
        response.message ||
          `You’re on the ${MEMBERSHIP_PLANS[planKey].name} launch list. We’ll notify you when payments open.`
      );
      setData((current) => (current ? { ...current, pendingInterest: response.data?.subscription || null } : current));
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusyPlan('');
    }
  };

  const currentPlan = data?.plan || 'free';
  const membership = data?.membership || {};
  const messaging = data?.messaging || null;
  const pendingPlan = joinedPlan || data?.pendingInterest?.plan || '';
  const currentDetails = MEMBERSHIP_PLANS[currentPlan] || MEMBERSHIP_PLANS.free;

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Choose what fits" title="Membership" description="Loading your membership…" />
        <Skeleton className="h-56 rounded-[32px]" />
        <div className="grid gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-[420px] rounded-3xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Intentional, not exclusive"
        title="Membership"
        description="EKORA works beautifully on Free. Gold and Premium add more visibility and flexibility for members who want to go further."
        actions={
          <Button variant="outline" icon={ShieldCheck} onClick={() => navigate('/guidelines')}>
            Safety is always free
          </Button>
        }
      />

      <section className="overflow-hidden rounded-[32px] bg-ink text-white shadow-soft">
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.25fr_0.75fr] lg:p-10">
          <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-gold-400/15 blur-3xl" />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">
                <Sparkles size={11} className="text-gold-300" /> Your membership
              </span>
              {currentPlan !== 'free' ? <PlanBadge tier={currentPlan} size="sm" /> : null}
            </div>
            <div className="mt-5 flex items-center gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gold-400/15 text-gold-300">
                {currentPlan === 'free' ? <HeartHandshake size={26} /> : <Crown size={26} />}
              </span>
              <div>
                <h2 className="font-display text-3xl font-semibold leading-tight">{currentDetails.name}</h2>
                <p className="mt-1 text-[12px] text-white/45">
                  {currentPlan === 'free'
                    ? 'Everything you need for a meaningful start, including every safety tool.'
                    : membership.expiresAt
                      ? `Active until ${formatDate(membership.expiresAt)}.`
                      : 'Your membership benefits are active.'}
                </p>
              </div>
            </div>
            <p className="mt-5 max-w-xl text-[12px] leading-relaxed text-white/50">
              {currentDetails.description}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <StaticChip tone="gold" icon={MessageCircle} className="bg-gold-400/15 text-gold-200">
                {messaging?.unlimited
                  ? 'Unlimited messaging'
                  : `${messaging?.remaining ?? 5} of ${messaging?.limit ?? 5} messages left today`}
              </StaticChip>
              <StaticChip tone="royal" icon={Zap} className="bg-white/10 text-white/70">
                {membership.boostsRemaining ?? 0} boosts available
              </StaticChip>
              <StaticChip tone="success" icon={ShieldCheck} className="bg-emerald-400/10 text-emerald-200">
                Safety tools included
              </StaticChip>
            </div>
          </div>

          <div className="relative flex flex-col justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/35">Membership snapshot</p>
            <div className="mt-2 space-y-2.5 text-[11px]">
              <SnapshotLine label="Current plan" value={currentDetails.name} />
              <SnapshotLine
                label="Next renewal"
                value={membership.expiresAt ? formatDate(membership.expiresAt) : 'No renewal on Free'}
              />
              <SnapshotLine
                label="Messages today"
                value={
                  messaging?.unlimited
                    ? 'Unlimited'
                    : `${messaging?.remaining ?? 5} of ${messaging?.limit ?? 5} left`
                }
              />
              <SnapshotLine
                label="Profile boosts"
                value={membership.boostsRemaining ? `${membership.boostsRemaining} this month` : 'Gold and Premium'}
              />
            </div>
            {pendingPlan ? (
              <div className="mt-3 rounded-xl border border-gold-400/25 bg-gold-400/10 px-3 py-2.5">
                <p className="text-[10px] font-bold text-gold-200">
                  On the {MEMBERSHIP_PLANS[pendingPlan]?.name || pendingPlan} launch list
                </p>
                <p className="mt-0.5 text-[9px] leading-relaxed text-white/45">
                  No payment has been taken. We’ll notify you before anything is charged.
                </p>
              </div>
            ) : (
              <Button
                variant="gold"
                size="sm"
                className="mt-3 w-full"
                onClick={() => document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              >
                Compare plans
              </Button>
            )}
          </div>
        </div>
      </section>

      <div className="rounded-2xl border border-royal-100 bg-royal-50/60 px-4 py-3.5">
        <div className="flex items-start gap-2.5">
          <Info size={15} className="mt-0.5 shrink-0 text-royal-600" />
          <p className="text-[11px] leading-relaxed text-royal-900/65">
            <span className="font-bold">Secure payments are coming soon.</span> We have not enabled card payments yet.
            Joining a launch list only records your interest — no card details are requested and no money is collected
            today. We will never activate a paid plan without a real, completed payment.
          </p>
        </div>
      </div>

      <section id="plans" className="scroll-mt-24">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Three ways to be here</p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-ink">Choose your pace</h2>
          </div>
          <p className="max-w-md text-[11px] leading-relaxed text-ink/40">
            Prices shown in Nigerian naira. Gold and Premium will launch with Paystack. Safety features are never
            paywalled.
          </p>
        </div>

        <div className="grid items-stretch gap-4 lg:grid-cols-3">
          {PLAN_ORDER.map((planKey) => {
            const plan = MEMBERSHIP_PLANS[planKey];
            const accent = planAccent[planKey];
            const isCurrent = currentPlan === planKey;
            const isPending = pendingPlan === planKey && !isCurrent;
            const isLowerThanCurrent =
              (currentPlan === 'premium' && planKey === 'gold') ||
              (currentPlan === 'premium' && planKey === 'free');
            const Icon = planIcons[planKey];
            const isDark = planKey === 'premium';

            let button = null;
            if (isCurrent) {
              button = (
                <Button
                  variant={isDark ? 'gold' : 'outline'}
                  disabled
                  icon={Check}
                  className="w-full"
                >
                  Your current plan
                </Button>
              );
            } else if (isPending) {
              button = (
                <Button variant={isDark ? 'gold' : 'outline'} disabled icon={Check} className="w-full">
                  On the launch list
                </Button>
              );
            } else if (isLowerThanCurrent) {
              button = (
                <Button variant="outline" disabled icon={Crown} className="w-full">
                  Included in Premium
                </Button>
              );
            } else if (planKey === 'free') {
              button = (
                <Button variant="outline" disabled className="w-full">
                  Included with every account
                </Button>
              );
            } else {
              button = (
                <Button
                  variant={planKey === 'gold' ? 'gold' : 'primary'}
                  icon={Crown}
                  loading={busyPlan === planKey}
                  onClick={() => joinLaunchList(planKey)}
                  className="w-full"
                >
                  Join {plan.name.replace('EKORA ', '')} launch list
                </Button>
              );
            }

            return (
              <article
                key={planKey}
                className={cn(
                  'relative flex flex-col overflow-hidden rounded-3xl border p-5 shadow-card sm:p-6',
                  accent.card,
                  planKey === 'gold' && 'lg:-translate-y-1 lg:shadow-soft'
                )}
              >
                {planKey === 'gold' ? (
                  <span className="absolute right-4 top-4 rounded-full bg-gold-500 px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.16em] text-ink">
                    Most popular
                  </span>
                ) : null}
                <span className={cn('grid h-12 w-12 place-items-center rounded-2xl', accent.icon)}>
                  <Icon size={22} />
                </span>
                <h3 className={cn('mt-4 font-display text-2xl font-semibold', isDark ? 'text-white' : 'text-ink')}>
                  {plan.name}
                </h3>
                <p className={cn('mt-0.5 text-[11px] font-semibold', isDark ? 'text-gold-300' : 'text-gold-700')}>
                  {plan.tagline}
                </p>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className={cn('font-display text-4xl font-semibold', isDark ? 'text-white' : 'text-ink')}>
                    {plan.priceNgn === 0 ? 'Free' : naira(plan.priceNgn)}
                  </span>
                  {plan.priceNgn > 0 ? (
                    <span className={cn('text-[10px] font-medium', isDark ? 'text-white/35' : 'text-ink/35')}>
                      / month
                    </span>
                  ) : null}
                </div>
                <p className={cn('mt-3 text-[11px] leading-relaxed', isDark ? 'text-white/45' : 'text-ink/45')}>
                  {plan.description}
                </p>

                <ul className="mt-5 flex-1 space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <span
                        className={cn(
                          'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full',
                          isDark ? 'bg-gold-400/15 text-gold-300' : 'bg-emerald-50 text-emerald-600'
                        )}
                      >
                        <Check size={10} />
                      </span>
                      <span className={cn('text-[11px] leading-relaxed', isDark ? 'text-white/60' : 'text-ink/60')}>
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5">
                  {button}
                  {planKey !== 'free' ? (
                    <p className={cn('mt-2 text-center text-[9px] leading-relaxed', isDark ? 'text-white/30' : 'text-ink/30')}>
                      No payment today. Launch list only.
                    </p>
                  ) : (
                    <p className={cn('mt-2 text-center text-[9px] leading-relaxed', isDark ? 'text-white/30' : 'text-ink/30')}>
                      No card required. Yours forever.
                    </p>
                  )}
                </div>

                {planKey === 'gold' ? (
                  <div className="mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-gold-100/60 px-3 py-2 text-[9px] font-bold text-gold-800/70">
                    <MessageCircle size={10} /> Unlimited messaging · {plan.boostsPerMonth} boost monthly
                  </div>
                ) : null}
                {planKey === 'premium' ? (
                  <div className="mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-3 py-2 text-[9px] font-bold text-white/55">
                    <MessageCircle size={10} className="text-gold-300" /> Unlimited messaging · {plan.boostsPerMonth} boosts monthly
                  </div>
                ) : null}
                {planKey === 'free' ? (
                  <div className="mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-royal-50 px-3 py-2 text-[9px] font-bold text-royal-700/70">
                    <ShieldCheck size={10} /> All safety tools included
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700">
            <ShieldCheck size={13} /> Never behind a paywall
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">Safety belongs to everyone</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              'Blocking and reporting',
              'Account verification',
              'Private phone numbers',
              'Moderation and support',
              'Control over visibility',
              'Clear community guidelines',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2.5">
                <Check size={12} className="shrink-0 text-emerald-600" />
                <span className="text-[10px] font-semibold text-emerald-900/65">{item}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-ink/35">
            <HeartHandshake size={13} className="text-royal-600" /> What membership never buys
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">Respect is not a feature tier</h2>
          <ul className="mt-3 space-y-2.5">
            {[
              'A guarantee of matches, replies or affection.',
              'Access to someone who has blocked or passed on you.',
              'The right to send more messages to someone who is not interested.',
              'Immunity from moderation or community guidelines.',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 text-[11px] leading-relaxed text-ink/50">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-2xl bg-mist px-3.5 py-3 text-[10px] leading-relaxed text-ink/40">
            Compatibility scores and discovery boosts are guidance tools. They are not promises about another person’s
            feelings or the future of a relationship.
          </p>
        </section>
      </div>

      <div className="flex flex-col items-center justify-between gap-3 rounded-3xl border border-ink/[0.06] bg-white p-5 text-center shadow-card sm:flex-row sm:text-left">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gold-50 text-gold-600">
            <Badge tone="gold" size="sm" icon={Sparkles}>
              Launch
            </Badge>
          </span>
          <div>
            <p className="text-[12px] font-bold text-ink">We’ll tell you before payments open.</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-ink/40">
              Launch-list members get a notification in EKORA. No card is stored, and nothing is charged today.
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => navigate('/settings')} className="shrink-0">
          Manage account
        </Button>
      </div>
    </div>
  );
}

function SnapshotLine({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-2 last:border-0 last:pb-0">
      <span className="text-white/35">{label}</span>
      <span className="truncate font-semibold text-white/70">{value}</span>
    </div>
  );
}
