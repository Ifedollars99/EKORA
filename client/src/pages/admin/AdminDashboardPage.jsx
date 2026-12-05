import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Ban,
  CalendarDays,
  ChevronRight,
  Flag,
  Heart,
  HeartHandshake,
  Images,
  MapPin,
  MessageCircle,
  Radio,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { Skeleton, StatSkeleton } from '../../components/ui/Skeleton';
import { StaticChip } from '../../components/ui/Chips';
import { adminApi } from '../../api';
import { apiErrorMessage } from '../../utils/errors';
import { formatDate, formatTime } from '../../utils/format';
import { genderLabel } from '../../constants';
import { planName, reportReasonLabel } from './adminUtils';
import { cn } from '../../utils/cn';

const PLAN_COLORS = {
  free: 'bg-royal-500',
  gold: 'bg-gold-500',
  premium: 'bg-ink',
};

function sumCounts(items = []) {
  return items.reduce((total, item) => total + (item.count || 0), 0);
}

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await adminApi.stats();
      setData(response);
      setUpdatedAt(new Date());
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-3 h-9 w-72" />
            <Skeleton className="mt-3 h-3 w-96 max-w-full" />
          </div>
          <Skeleton className="h-11 w-36 rounded-full" />
        </div>
        <StatSkeleton count={4} />
        <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
          <Skeleton className="h-80 rounded-3xl" />
          <Skeleton className="h-80 rounded-3xl" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-64 rounded-3xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600">
          <ShieldAlert size={26} />
        </span>
        <h2 className="mt-4 font-display text-2xl font-semibold text-ink">The overview could not load</h2>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink/50">{error}</p>
        <Button variant="primary" icon={RefreshCw} onClick={() => load()} className="mt-5">
          Try again
        </Button>
      </div>
    );
  }

  const totals = data?.totals || {};
  const daily = data?.dailyRegistrations || [];
  const maxDaily = Math.max(1, ...daily.map((item) => item.count));
  const dailyTotal = daily.reduce((total, item) => total + item.count, 0);
  const planTotal = sumCounts(data?.planDistribution);
  const genderTotal = sumCounts(data?.genderDistribution);
  const stateTotal = sumCounts(data?.stateDistribution);
  const reasonTotal = sumCounts(data?.reportReasons);
  const queueTotal = (totals.pendingReports || 0) + (totals.pendingPhotos || 0);

  const primaryStats = [
    {
      label: 'Total members',
      value: totals.users || 0,
      hint: `${totals.activeUsers || 0} active accounts`,
      icon: Users,
      tone: 'bg-royal-50 text-royal-600',
    },
    {
      label: 'New this week',
      value: totals.newThisWeek || 0,
      hint: `${totals.newToday || 0} joined today`,
      icon: UserPlus,
      tone: 'bg-gold-50 text-gold-600',
    },
    {
      label: 'Online now',
      value: totals.onlineNow || 0,
      hint: `${totals.activeToday || 0} active in the last 24h`,
      icon: Radio,
      tone: 'bg-emerald-50 text-emerald-600',
      live: true,
    },
    {
      label: 'Moderation queue',
      value: queueTotal,
      hint: `${totals.pendingReports || 0} reports · ${totals.pendingPhotos || 0} photos`,
      icon: ShieldAlert,
      tone: queueTotal ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600',
    },
  ];

  const secondaryStats = [
    {
      label: 'Active matches',
      value: totals.matches || 0,
      icon: HeartHandshake,
      detail: `${totals.conversations || 0} conversations`,
    },
    {
      label: 'Messages today',
      value: totals.messagesToday || 0,
      icon: MessageCircle,
      detail: `${totals.messages || 0} all time`,
    },
    {
      label: 'Likes today',
      value: totals.likesToday || 0,
      icon: Heart,
      detail: 'Likes and Super Likes',
    },
    {
      label: 'Safety actions',
      value: (totals.suspendedUsers || 0) + (totals.bannedUsers || 0),
      icon: Ban,
      detail: `${totals.suspendedUsers || 0} suspended · ${totals.bannedUsers || 0} banned`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Live operational picture</p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Today at a glance
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/50">
            Community health, growth and the moderation work that keeps MMK trustworthy.
            {updatedAt ? (
              <span className="ml-1 text-[11px] text-ink/35">Updated {formatTime(updatedAt)}.</span>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            icon={RefreshCw}
            onClick={() => load(true)}
            loading={refreshing}
            disabled={refreshing}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            icon={Flag}
            onClick={() => navigate('/admin/reports')}
            disabled={!totals.pendingReports}
          >
            Review reports
            {totals.pendingReports ? (
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold">
                {totals.pendingReports}
              </span>
            ) : null}
          </Button>
        </div>
      </div>

      {error ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-100 bg-red-50 px-4 py-3">
          <p className="text-[11px] font-semibold text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => load(true)}
            className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-red-700 underline"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {primaryStats.map((stat) => (
          <div key={stat.label} className="card relative overflow-hidden p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <span className={cn('grid h-10 w-10 place-items-center rounded-2xl', stat.tone)}>
                <stat.icon size={18} />
              </span>
              {stat.live ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-emerald-700">
                  <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-emerald-500" /> Live
                </span>
              ) : null}
            </div>
            <p className="mt-4 font-display text-4xl font-semibold leading-none text-ink">{stat.value}</p>
            <p className="mt-1.5 text-[11px] font-bold text-ink/65">{stat.label}</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-ink/35">{stat.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {secondaryStats.map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-ink/[0.06] bg-white px-4 py-3.5 shadow-card">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-ink/45">
              <stat.icon size={16} />
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <p className="font-display text-xl font-semibold leading-none text-ink">{stat.value}</p>
                <p className="truncate text-[10px] font-bold text-ink/50">{stat.label}</p>
              </div>
              <p className="mt-1 truncate text-[9px] text-ink/30">{stat.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_0.55fr]">
        <section className="card p-5 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="eyebrow">Registration momentum</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Last 14 days</h2>
            </div>
            <div className="flex items-center gap-2">
              <StaticChip tone="royal" icon={CalendarDays}>
                {dailyTotal} new members
              </StaticChip>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex h-40 items-end gap-1.5 sm:gap-2">
              {daily.map((item) => {
                const height = item.count ? Math.max(6, Math.round((item.count / maxDaily) * 100)) : 2;
                return (
                  <div key={item.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="text-[9px] font-bold text-royal-700 opacity-0 transition group-hover:opacity-100">
                      {item.count}
                    </span>
                    <div
                      className={cn(
                        'w-full rounded-t-md transition duration-300',
                        item.count ? 'bg-gradient-to-t from-royal-600 to-royal-400 group-hover:from-royal-700 group-hover:to-royal-500' : 'bg-ink/[0.08]'
                      )}
                      style={{ height: `${height}%` }}
                      title={`${formatDate(`${item.date}T00:00:00`, 'd MMM')}: ${item.count} registration${item.count === 1 ? '' : 's'}`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-1.5 sm:gap-2">
              {daily.map((item, index) => (
                <span
                  key={`${item.date}-label`}
                  className="flex-1 text-center text-[8px] font-semibold text-ink/30"
                >
                  {index % 3 === 0 || index === daily.length - 1 ? formatDate(`${item.date}T00:00:00`, 'd MMM') : ''}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-ink/[0.06] pt-4 text-[10px] font-semibold text-ink/40">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-royal-500" /> Daily registrations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Activity size={12} className="text-emerald-600" /> {totals.newToday || 0} today
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserCheck size={12} className="text-royal-600" /> {totals.activeUsers || 0} active members
            </span>
          </div>
        </section>

        <section className="card flex flex-col overflow-hidden">
          <div className="border-b border-ink/[0.06] bg-ink p-5 text-white">
            <div className="flex items-center justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gold-400/15 text-gold-300">
                <ShieldAlert size={18} />
              </span>
              <Badge tone={queueTotal ? 'warning' : 'success'} size="sm">
                {queueTotal ? 'Needs attention' : 'Clear'}
              </Badge>
            </div>
            <p className="mt-4 font-display text-2xl font-semibold">Moderation queue</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/45">
              Review reported behaviour and member photos before they reach the wider community.
            </p>
          </div>
          <div className="flex flex-1 flex-col divide-y divide-ink/[0.06]">
            <button
              type="button"
              onClick={() => navigate('/admin/reports')}
              className="group flex items-center gap-3 px-5 py-4 text-left transition hover:bg-mist/60"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600">
                <Flag size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold text-ink">Reports awaiting review</span>
                <span className="mt-0.5 block text-[10px] text-ink/40">
                  {totals.pendingReports || 0} pending · {totals.totalReports || 0} all time
                </span>
              </span>
              <span className="font-display text-2xl font-semibold text-ink">{totals.pendingReports || 0}</span>
              <ChevronRight size={15} className="text-ink/25 transition group-hover:translate-x-0.5 group-hover:text-ink/50" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/photos')}
              className="group flex items-center gap-3 px-5 py-4 text-left transition hover:bg-mist/60"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal-600">
                <Images size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold text-ink">Photos awaiting review</span>
                <span className="mt-0.5 block text-[10px] text-ink/40">Manual approval before public display</span>
              </span>
              <span className="font-display text-2xl font-semibold text-ink">{totals.pendingPhotos || 0}</span>
              <ChevronRight size={15} className="text-ink/25 transition group-hover:translate-x-0.5 group-hover:text-ink/50" />
            </button>
            <div className="mt-auto flex items-center justify-between gap-3 px-5 py-4">
              <div className="flex items-center gap-2 text-[10px] font-semibold text-ink/40">
                <Ban size={13} className="text-red-500" /> {totals.suspendedUsers || 0} suspended
                <span className="text-ink/15">·</span>
                {totals.bannedUsers || 0} banned
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin/users')}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-royal-600 hover:text-royal-700"
              >
                Member directory <ArrowUpRight size={12} />
              </button>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DistributionCard
          eyebrow="Community composition"
          title="Gender split"
          total={genderTotal}
          items={(data?.genderDistribution || []).map((item) => ({
            label: genderLabel(item.key) === '—' ? 'Not set' : genderLabel(item.key),
            count: item.count,
            color: item.key === 'woman' ? 'bg-rose-400' : item.key === 'man' ? 'bg-royal-500' : 'bg-ink/30',
          }))}
          emptyText="Gender data will appear as members complete their profiles."
        />
        <DistributionCard
          eyebrow="Membership"
          title="Plan distribution"
          total={planTotal}
          items={(data?.planDistribution || []).map((item) => ({
            label: planName(item.key),
            count: item.count,
            color: PLAN_COLORS[item.key] || 'bg-ink/30',
          }))}
          emptyText="Membership data will appear as members join."
        />
        <DistributionCard
          eyebrow="Geography"
          title="Top states"
          total={stateTotal}
          icon={MapPin}
          items={(data?.stateDistribution || []).map((item, index) => ({
            label: item.key || 'Unknown',
            count: item.count,
            color: index === 0 ? 'bg-gold-500' : 'bg-royal-400',
          }))}
          emptyText="Location data will appear as members complete their profiles."
        />
        <DistributionCard
          eyebrow="Safety signals"
          title="Report reasons"
          total={reasonTotal}
          icon={Flag}
          items={(data?.reportReasons || []).map((item) => ({
            label: reportReasonLabel(item.key),
            count: item.count,
            color: item.key === 'scam' || item.key === 'underage' ? 'bg-red-500' : 'bg-amber-500',
          }))}
          emptyText="No reports have been submitted yet."
        />
      </div>

      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-ink/[0.06] bg-white px-4 py-3.5 shadow-card sm:flex-row">
        <p className="text-[10px] leading-relaxed text-ink/40">
          Figures refresh from live database counts. Online presence reflects members with an active socket connection.
        </p>
        <Button variant="outline" size="sm" onClick={() => load(true)} loading={refreshing} icon={RefreshCw}>
          Refresh figures
        </Button>
      </div>
    </div>
  );
}

function DistributionCard({ eyebrow, title, total, items, emptyText, icon: Icon }) {
  const visible = items.filter((item) => item.count > 0);
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink/30">{eyebrow}</p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-xl font-semibold text-ink">
            {Icon ? <Icon size={17} className="text-royal-600" /> : null}
            {title}
          </h2>
        </div>
        <span className="rounded-full bg-mist px-2.5 py-1 text-[9px] font-bold text-ink/45">{total}</span>
      </div>

      {visible.length ? (
        <div className="mt-5 space-y-3">
          {visible.map((item) => {
            const percent = total ? Math.round((item.count / total) * 100) : 0;
            return (
              <div key={item.label}>
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-[11px] font-semibold text-ink/60">{item.label}</span>
                  <span className="shrink-0 text-[10px] font-bold text-ink/40">
                    {item.count} · {percent}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/[0.06]">
                  <div
                    className={cn('h-full rounded-full transition-all duration-500', item.color)}
                    style={{ width: `${Math.max(2, percent)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-5 rounded-2xl bg-mist/70 px-4 py-6 text-center">
          <p className="text-[11px] leading-relaxed text-ink/40">{emptyText}</p>
        </div>
      )}
    </section>
  );
}
