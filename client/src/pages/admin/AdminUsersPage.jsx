import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  Briefcase,
  CalendarDays,
  ChevronRight,
  Clock,
  Crown,
  Eye,
  Flag,
  HeartHandshake,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import Badge, { PlanBadge, VerifiedBadge } from '../../components/ui/Badge';
import Avatar from '../../components/ui/Avatar';
import Drawer from '../../components/ui/Drawer';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { ListSkeleton, Skeleton } from '../../components/ui/Skeleton';
import AdminPagination from '../../components/admin/AdminPagination';
import { adminApi } from '../../api';
import { assetUrl } from '../../api/client';
import { ADMIN_PAGE_SIZE, genderLabel, labelFor } from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import {
  formatDate,
  formatPhoneDisplay,
  formatRelative,
  memberSince,
} from '../../utils/format';
import { cn } from '../../utils/cn';
import {
  ACCOUNT_STATUS_OPTIONS,
  accountStatusMeta,
  PLAN_OPTIONS,
  planName,
  reportReasonLabel,
  reportStatusMeta,
  VERIFICATION_OPTIONS,
} from './adminUtils';

const nameOf = (profile, phone) =>
  profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || 'Member' : 'Incomplete profile';

const verificationTone = { verified: 'success', pending: 'warning', unverified: 'neutral' };

export default function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [status, setStatus] = useState('');
  const [plan, setPlan] = useState('');
  const [role, setRole] = useState('user');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [statusForm, setStatusForm] = useState({ status: 'active', reason: '', durationDays: 7 });
  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [verificationBusy, setVerificationBusy] = useState('');
  const [planForm, setPlanForm] = useState({ plan: 'free', months: 1 });
  const [savingPlan, setSavingPlan] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (debouncedSearch) next.set('search', debouncedSearch);
        else next.delete('search');
        return next;
      },
      { replace: true }
    );
    setPage(1);
  }, [debouncedSearch, setSearchParams]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await adminApi.users({
        page,
        limit: ADMIN_PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: status || undefined,
        plan: plan || undefined,
        role: role || undefined,
      });
      setData(response);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, status, plan, role]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openUser = async (userId) => {
    setSelectedId(userId);
    setDrawerOpen(true);
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const response = await adminApi.user(userId);
      setDetail(response);
      const currentStatus = response.user?.status;
      setStatusForm({
        status: ['active', 'suspended', 'banned'].includes(currentStatus) ? currentStatus : 'active',
        reason: response.user?.statusReason || '',
        durationDays: 7,
      });
      setPlanForm({ plan: response.user?.membership?.plan || 'free', months: 1 });
    } catch (err) {
      setDetailError(apiErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setSelectedId(null);
    setDetail(null);
    setDetailError('');
  };

  const refreshList = () => loadUsers();

  const mergeListUser = (patch) => {
    setData((current) =>
      current
        ? {
            ...current,
            users: current.users.map((user) => (user.id === patch.id ? { ...user, ...patch } : user)),
          }
        : current
    );
  };

  const applyStatus = async () => {
    if (!selectedId || !detail) return;
    if (statusForm.status !== 'active' && statusForm.reason.trim().length < 4) {
      toast.error('Add a clear reason for this account action.');
      return;
    }
    setSavingStatus(true);
    try {
      const response = await adminApi.updateStatus(selectedId, {
        status: statusForm.status,
        reason: statusForm.reason.trim(),
        durationDays: Number(statusForm.durationDays) || 7,
      });
      const updated = response.data?.user;
      if (updated) {
        setDetail((current) =>
          current ? { ...current, user: { ...current.user, ...updated } } : current
        );
        mergeListUser(updated);
      }
      toast.success(response.message || 'Account status updated.');
      setStatusConfirmOpen(false);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setSavingStatus(false);
    }
  };

  const setVerification = async (nextStatus) => {
    if (!selectedId) return;
    setVerificationBusy(nextStatus);
    try {
      const response = await adminApi.updateVerification(selectedId, nextStatus);
      const verification = response.data?.verification || { status: nextStatus };
      setDetail((current) =>
        current && current.profile
          ? { ...current, profile: { ...current.profile, verification: { ...current.profile.verification, ...verification } } }
          : current
      );
      setData((current) =>
        current
          ? {
              ...current,
              users: current.users.map((user) =>
                user.id === selectedId && user.profile
                  ? {
                      ...user,
                      profile: {
                        ...user.profile,
                        verification: { ...user.profile.verification, ...verification },
                      },
                    }
                  : user
              ),
            }
          : current
      );
      toast.success(response.message || 'Verification status updated.');
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setVerificationBusy('');
    }
  };

  const savePlan = async () => {
    if (!selectedId) return;
    setSavingPlan(true);
    try {
      const response = await adminApi.updatePlan(selectedId, {
        plan: planForm.plan,
        months: Number(planForm.months) || 1,
      });
      const membership = response.data?.membership;
      if (membership) {
        setDetail((current) =>
          current ? { ...current, user: { ...current.user, membership } } : current
        );
        setData((current) =>
          current
            ? {
                ...current,
                users: current.users.map((user) =>
                  user.id === selectedId ? { ...user, membership } : user
                ),
              }
            : current
        );
      }
      toast.success(response.message || 'Membership updated.');
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setSavingPlan(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatus('');
    setPlan('');
    setRole('user');
    setPage(1);
  };

  const hasFilters = Boolean(search || status || plan || role !== 'user');
  const users = data?.users || [];
  const meta = data?.meta || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Trust & safety directory</p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Member records
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/50">
            Search every member, review reports and photos, verify identities and apply account actions with a clear
            audit trail.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" icon={RefreshCw} onClick={refreshList} loading={loading}>
            Refresh
          </Button>
        </div>
      </div>

      <div className="card p-4">
        <div className="grid gap-3 md:grid-cols-[1.5fr_repeat(3,1fr)_auto]">
          <Input
            leftIcon={Search}
            placeholder="Search name, phone, city or occupation"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search members"
          />
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by account status"
          >
            <option value="">All statuses</option>
            {ACCOUNT_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            value={plan}
            onChange={(event) => {
              setPlan(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by membership plan"
          >
            <option value="">All plans</option>
            {PLAN_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by role"
          >
            <option value="user">Members</option>
            <option value="admin">Administrators</option>
            <option value="">All roles</option>
          </Select>
          <Button variant="outline" icon={X} onClick={clearFilters} disabled={!hasFilters} className="md:px-4">
            Clear
          </Button>
        </div>
        {meta ? (
          <p className="mt-3 text-[10px] font-semibold text-ink/35">
            {meta.total} record{meta.total === 1 ? '' : 's'} match the current filters.
          </p>
        ) : null}
      </div>

      {loading ? (
        <div className="card p-4 sm:p-5">
          <ListSkeleton rows={7} />
        </div>
      ) : error ? (
        <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert size={26} />
          </span>
          <h2 className="mt-4 font-display text-2xl font-semibold text-ink">Member records could not load</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink/50">{error}</p>
          <Button variant="primary" icon={RefreshCw} onClick={loadUsers} className="mt-5">
            Try again
          </Button>
        </div>
      ) : users.length ? (
        <>
          <div className="card hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left">
                <thead>
                  <tr className="border-b border-ink/[0.06] bg-mist/60">
                    {['Member', 'Location', 'Membership', 'Status', 'Reports', 'Activity', ''].map((heading) => (
                      <th
                        key={heading || 'actions'}
                        className="px-4 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-ink/35"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/[0.05]">
                  {users.map((user) => {
                    const profile = user.profile;
                    const statusMeta = accountStatusMeta(user.status);
                    const verification = profile?.verification?.status || 'unverified';
                    return (
                      <tr key={user.id} className="transition hover:bg-mist/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar
                              src={profile?.photo}
                              name={profile?.firstName || user.phone}
                              size="md"
                              online={profile?.isOnline}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="max-w-[190px] truncate text-[12px] font-bold text-ink">
                                  {nameOf(profile, user.phone)}
                                </p>
                                {verification === 'verified' ? <VerifiedBadge size="sm" /> : null}
                              </div>
                              <p className="mt-0.5 text-[10px] font-medium text-ink/40">
                                {formatPhoneDisplay(user.phone)}
                              </p>
                              <p className="mt-0.5 text-[9px] text-ink/30">
                                {profile ? `${profile.age} · ${genderLabel(profile.gender)}` : 'Onboarding incomplete'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-[11px] font-semibold text-ink/60">
                            {[profile?.city, profile?.state].filter(Boolean).join(', ') || '—'}
                          </p>
                          <p className="mt-0.5 max-w-[150px] truncate text-[9px] text-ink/30">
                            {profile?.occupation || 'No occupation'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            {user.membership?.plan && user.membership.plan !== 'free' ? (
                              <PlanBadge tier={user.membership.plan} size="sm" />
                            ) : (
                              <Badge tone="neutral" size="sm">
                                Free
                              </Badge>
                            )}
                            <span className="text-[9px] text-ink/30">
                              {user.membership?.expiresAt
                                ? `Until ${formatDate(user.membership.expiresAt)}`
                                : 'No expiry'}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={statusMeta.tone} size="sm" dot>
                            {statusMeta.label}
                          </Badge>
                          {user.suspendedUntil ? (
                            <p className="mt-1 text-[9px] text-amber-700">
                              Until {formatDate(user.suspendedUntil)}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <Flag
                              size={12}
                              className={user.reports?.pending ? 'text-amber-600' : 'text-ink/20'}
                            />
                            <span
                              className={cn(
                                'text-[11px] font-bold',
                                user.reports?.pending ? 'text-amber-700' : 'text-ink/40'
                              )}
                            >
                              {user.reports?.pending || 0} pending
                            </span>
                          </div>
                          <p className="mt-0.5 text-[9px] text-ink/30">{user.reports?.total || 0} total</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-[10px] font-semibold text-ink/50">
                            Joined {formatDate(user.createdAt)}
                          </p>
                          <p className="mt-0.5 text-[9px] text-ink/30">
                            Active {user.lastActiveAt ? formatRelative(user.lastActiveAt) : '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            iconRight={ChevronRight}
                            onClick={() => openUser(user.id)}
                          >
                            Review
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {users.map((user) => {
              const profile = user.profile;
              const statusMeta = accountStatusMeta(user.status);
              return (
                <article key={user.id} className="card p-4">
                  <div className="flex items-start gap-3">
                    <Avatar
                      src={profile?.photo}
                      name={profile?.firstName || user.phone}
                      size="lg"
                      online={profile?.isOnline}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[13px] font-bold text-ink">{nameOf(profile, user.phone)}</p>
                        {profile?.verification?.status === 'verified' ? <VerifiedBadge size="sm" /> : null}
                      </div>
                      <p className="mt-0.5 text-[10px] text-ink/40">{formatPhoneDisplay(user.phone)}</p>
                      <p className="mt-1 text-[10px] text-ink/45">
                        {[profile?.city, profile?.state].filter(Boolean).join(', ') || 'Location not set'}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge tone={statusMeta.tone} size="sm" dot>
                          {statusMeta.label}
                        </Badge>
                        {user.membership?.plan !== 'free' ? (
                          <PlanBadge tier={user.membership.plan} size="sm" />
                        ) : (
                          <Badge tone="neutral" size="sm">
                            Free
                          </Badge>
                        )}
                        {user.reports?.pending ? (
                          <Badge tone="warning" size="sm" icon={Flag}>
                            {user.reports.pending} pending
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-ink/[0.05] pt-3">
                    <p className="text-[9px] text-ink/30">Joined {formatDate(user.createdAt)}</p>
                    <Button variant="outline" size="sm" onClick={() => openUser(user.id)}>
                      Review record
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          <AdminPagination
            meta={meta}
            onPageChange={setPage}
            loading={loading}
            noun="members"
          />
        </>
      ) : (
        <div className="card">
          <EmptyState
            icon={Users}
            tone="royal"
            title="No members match these filters"
            description="Try a different name, phone number, status or membership plan. Search covers first name, last name, city and occupation."
            action={
              hasFilters ? (
                <Button variant="primary" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null
            }
          />
        </div>
      )}

      <Drawer
        open={drawerOpen}
        onClose={closeDrawer}
        title="Member record"
        description={detail?.user ? formatPhoneDisplay(detail.user.phone) : 'Loading account details'}
        width="max-w-2xl"
        footer={
          <div className="flex items-center justify-between gap-2">
            <p className="text-[9px] text-ink/30">Actions are logged against your admin account.</p>
            <Button variant="outline" size="sm" onClick={closeDrawer}>
              Close
            </Button>
          </div>
        }
      >
        {detailLoading ? (
          <div className="space-y-4 p-5">
            <div className="flex items-center gap-4">
              <Skeleton className="h-20 w-20 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-3 w-52" />
              </div>
            </div>
            <ListSkeleton rows={4} />
          </div>
        ) : detailError ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600">
              <ShieldAlert size={26} />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold text-ink">Record unavailable</h2>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-ink/50">{detailError}</p>
            <Button variant="primary" icon={RefreshCw} onClick={() => selectedId && openUser(selectedId)} className="mt-4">
              Try again
            </Button>
          </div>
        ) : detail ? (
          <div className="space-y-6 p-5">
            <MemberHeader detail={detail} />
            <MemberStats detail={detail} />

            <section>
              <SectionTitle icon={ImageIcon} title="Profile photos" hint="Including photos awaiting review" />
              {detail.profile?.photos?.length ? (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {detail.profile.photos.map((photo) => (
                    <a
                      key={photo.id}
                      href={assetUrl(photo.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-mist"
                    >
                      <img
                        src={assetUrl(photo.url)}
                        alt={`${nameOf(detail.profile, detail.user.phone)} profile`}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                      <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-ink/80 to-transparent px-2 pb-1.5 pt-4">
                        <span className="text-[8px] font-bold uppercase tracking-wide text-white/75">
                          {photo.status || 'approved'}
                        </span>
                        {photo.isPrimary ? (
                          <span className="rounded-full bg-gold-500 px-1.5 py-0.5 text-[7px] font-bold uppercase text-ink">
                            Primary
                          </span>
                        ) : null}
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-2xl bg-mist/70 px-4 py-5 text-center text-[11px] text-ink/40">
                  No photos have been uploaded.
                </p>
              )}
            </section>

            <section>
              <SectionTitle icon={BadgeCheck} title="Verification" hint="Approve identity evidence after review" />
              <div className="mt-3 flex flex-wrap gap-2">
                {VERIFICATION_OPTIONS.map((option) => {
                  const current = (detail.profile?.verification?.status || 'unverified') === option.value;
                  return (
                    <Button
                      key={option.value}
                      variant={current ? 'dark' : 'outline'}
                      size="sm"
                      loading={verificationBusy === option.value}
                      disabled={Boolean(verificationBusy) || current || !detail.profile}
                      onClick={() => setVerification(option.value)}
                    >
                      {current ? 'Current: ' : ''}
                      {option.label}
                    </Button>
                  );
                })}
              </div>
              <p className="mt-2 text-[9px] leading-relaxed text-ink/35">
                Verification changes are communicated to the member in their notifications.
              </p>
            </section>

            <section className="rounded-2xl border border-ink/[0.06] p-4">
              <SectionTitle
                icon={ShieldAlert}
                title="Account status"
                hint="Suspending or banning revokes all active sessions immediately"
              />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Status">
                  <Select
                    value={statusForm.status}
                    onChange={(event) =>
                      setStatusForm((current) => ({ ...current, status: event.target.value }))
                    }
                  >
                    {ACCOUNT_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                    {detail.user.status === 'deleted' ? (
                      <option value="deleted" disabled>
                        Deleted
                      </option>
                    ) : null}
                  </Select>
                </Field>
                {statusForm.status === 'suspended' ? (
                  <Field label="Suspension length (days)">
                    <Input
                      type="number"
                      min="1"
                      max="365"
                      value={statusForm.durationDays}
                      onChange={(event) =>
                        setStatusForm((current) => ({ ...current, durationDays: event.target.value }))
                      }
                    />
                  </Field>
                ) : (
                  <div className="flex items-end">
                    <div className="w-full rounded-2xl bg-mist/70 px-3.5 py-3 text-[10px] leading-relaxed text-ink/40">
                      {statusForm.status === 'active'
                        ? 'Restoring access reactivates discovery and messaging.'
                        : 'A permanent ban cannot be lifted by the member.'}
                    </div>
                  </div>
                )}
              </div>
              {statusForm.status !== 'active' ? (
                <Field
                  label="Reason shown to the member"
                  className="mt-3"
                  hint="Be specific and factual. This is stored on the account and sent as a notification."
                >
                  <Textarea
                    rows={3}
                    value={statusForm.reason}
                    onChange={(event) =>
                      setStatusForm((current) => ({ ...current, reason: event.target.value }))
                    }
                    placeholder="e.g. Repeated harassment after being asked to stop."
                    maxLength={500}
                  />
                </Field>
              ) : null}
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-[9px] text-ink/30">
                  Current: {accountStatusMeta(detail.user.status).label}
                  {detail.user.suspendedUntil ? ` until ${formatDate(detail.user.suspendedUntil)}` : ''}
                </p>
                <Button
                  variant={statusForm.status === 'active' ? 'primary' : 'danger'}
                  size="sm"
                  icon={statusForm.status === 'active' ? UserCheck : Ban}
                  disabled={savingStatus || detail.user.role === 'admin'}
                  onClick={() => {
                    if (statusForm.status !== 'active' && statusForm.reason.trim().length < 4) {
                      toast.error('Add a clear reason for this account action.');
                      return;
                    }
                    setStatusConfirmOpen(true);
                  }}
                >
                  {statusForm.status === 'active' ? 'Restore access' : `Apply ${statusForm.status}`}
                </Button>
              </div>
              {detail.user.role === 'admin' ? (
                <p className="mt-2 flex items-center gap-1.5 text-[9px] font-semibold text-amber-700">
                  <AlertTriangle size={11} /> Administrator accounts cannot be moderated here.
                </p>
              ) : null}
            </section>

            <section className="rounded-2xl border border-ink/[0.06] p-4">
              <SectionTitle icon={Crown} title="Membership" hint="Admin grants are recorded without a payment" />
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_0.6fr_auto]">
                <Field label="Plan">
                  <Select
                    value={planForm.plan}
                    onChange={(event) => setPlanForm((current) => ({ ...current, plan: event.target.value }))}
                  >
                    {PLAN_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Months">
                  <Input
                    type="number"
                    min="1"
                    max="12"
                    disabled={planForm.plan === 'free'}
                    value={planForm.months}
                    onChange={(event) => setPlanForm((current) => ({ ...current, months: event.target.value }))}
                  />
                </Field>
                <div className="flex items-end">
                  <Button
                    variant="gold"
                    size="sm"
                    loading={savingPlan}
                    disabled={savingPlan || detail.user.role === 'admin'}
                    onClick={savePlan}
                    className="w-full sm:w-auto"
                  >
                    Apply plan
                  </Button>
                </div>
              </div>
              <p className="mt-2 text-[9px] leading-relaxed text-ink/35">
                Current plan: {planName(detail.user.membership?.plan)}. Paid plans assigned here are complimentary and
                do not create a payment record.
              </p>
            </section>

            <section>
              <SectionTitle
                icon={Flag}
                title="Report history"
                hint={`${detail.counts?.reports || 0} reports involving this member`}
              />
              {detail.reports?.length ? (
                <div className="mt-3 space-y-2">
                  {detail.reports.map((report) => {
                    const meta = reportStatusMeta(report.status);
                    return (
                      <div key={report.id} className="rounded-2xl border border-ink/[0.06] p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] font-bold text-ink">{reportReasonLabel(report.reason)}</p>
                          <Badge tone={meta.tone} size="sm">
                            {meta.label}
                          </Badge>
                        </div>
                        {report.details ? (
                          <p className="mt-1.5 text-[10px] leading-relaxed text-ink/50">{report.details}</p>
                        ) : null}
                        <p className="mt-1.5 text-[9px] text-ink/30">
                          By {report.reporterFirstName} · {formatDate(report.createdAt)}
                          {report.adminNote ? ` · Note: ${report.adminNote}` : ''}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 rounded-2xl bg-mist/70 px-4 py-5 text-center text-[11px] text-ink/40">
                  No reports involve this member.
                </p>
              )}
            </section>

            {detail.subscriptions?.length ? (
              <section>
                <SectionTitle icon={Clock} title="Membership records" hint="Latest subscriptions" />
                <div className="mt-3 space-y-2">
                  {detail.subscriptions.map((subscription) => (
                    <div
                      key={subscription._id || subscription.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mist/60 px-3 py-2.5"
                    >
                      <div>
                        <p className="text-[10px] font-bold text-ink/65">{planName(subscription.plan)}</p>
                        <p className="mt-0.5 text-[9px] text-ink/35">
                          {subscription.status} · {formatDate(subscription.startedAt || subscription.createdAt)}
                          {subscription.expiresAt ? ` → ${formatDate(subscription.expiresAt)}` : ''}
                        </p>
                      </div>
                      <Badge
                        tone={subscription.status === 'active' ? 'success' : 'neutral'}
                        size="sm"
                      >
                        {subscription.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={statusConfirmOpen}
        onClose={() => setStatusConfirmOpen(false)}
        onConfirm={applyStatus}
        loading={savingStatus}
        tone={statusForm.status === 'active' ? 'primary' : 'danger'}
        title={
          statusForm.status === 'active'
            ? 'Restore this member’s access?'
            : statusForm.status === 'banned'
              ? 'Permanently ban this member?'
              : 'Suspend this member?'
        }
        description={
          statusForm.status === 'active'
            ? 'Their profile will become visible again and they will be able to sign in and message matches.'
            : 'Their sessions will be revoked immediately and their profile will be hidden from discovery.'
        }
        confirmLabel={
          statusForm.status === 'active'
            ? 'Restore access'
            : statusForm.status === 'banned'
              ? 'Ban account'
              : `Suspend for ${statusForm.durationDays || 7} days`
        }
      >
        <div className="rounded-2xl bg-mist px-3.5 py-3 text-[11px] leading-relaxed text-ink/55">
          <p className="font-bold text-ink">{detail ? nameOf(detail.profile, detail.user.phone) : 'This member'}</p>
          <p className="mt-0.5 text-[10px] text-ink/40">
            {detail?.user?.phone ? formatPhoneDisplay(detail.user.phone) : ''}
          </p>
          {statusForm.status !== 'active' ? (
            <p className="mt-2 rounded-xl bg-white px-3 py-2 text-[10px] text-ink/50">
              <span className="font-bold text-ink/70">Reason: </span>
              {statusForm.reason.trim()}
            </p>
          ) : null}
        </div>
      </ConfirmDialog>
    </div>
  );
}

function MemberHeader({ detail }) {
  const { user, profile } = detail;
  const verification = profile?.verification?.status || 'unverified';
  const statusMeta = accountStatusMeta(user.status);
  const plan = user.membership?.plan || 'free';

  return (
    <div className="rounded-3xl border border-ink/[0.06] bg-gradient-to-br from-mist/80 to-white p-4">
      <div className="flex items-start gap-4">
        <Avatar
          src={profile?.photo}
          name={profile?.firstName || user.phone}
          size="xl"
          online={profile?.isOnline}
          ring
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl font-semibold leading-tight text-ink">
              {nameOf(profile, user.phone)}
            </h2>
            {verification === 'verified' ? <VerifiedBadge size="sm" /> : null}
            {plan !== 'free' ? <PlanBadge tier={plan} size="sm" /> : null}
          </div>
          <p className="mt-1 text-[11px] font-semibold text-ink/45">
            {formatPhoneDisplay(user.phone)}
            {profile ? ` · ${profile.age} · ${genderLabel(profile.gender)}` : ''}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-ink/40">
            <span className="inline-flex items-center gap-1">
              <MapPin size={11} /> {[profile?.city, profile?.state].filter(Boolean).join(', ') || 'Location not set'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Briefcase size={11} /> {profile?.occupation || 'Occupation not set'}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={11} /> Joined {memberSince(user.createdAt) || formatDate(user.createdAt)}
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Badge tone={statusMeta.tone} size="sm" dot>
              {statusMeta.label}
            </Badge>
            <Badge tone={verificationTone[verification] || 'neutral'} size="sm" icon={BadgeCheck}>
              {labelFor(VERIFICATION_OPTIONS, verification)}
            </Badge>
            <Badge tone="neutral" size="sm">
              {user.role === 'admin' ? 'Administrator' : 'Member'}
            </Badge>
            {user.onboardingComplete ? (
              <Badge tone="royal" size="sm">
                Onboarded
              </Badge>
            ) : (
              <Badge tone="warning" size="sm">
                Onboarding incomplete
              </Badge>
            )}
          </div>
        </div>
      </div>

      {user.statusReason ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200/60 bg-amber-50 px-3 py-2.5">
          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-600" />
          <p className="text-[10px] leading-relaxed text-amber-900/65">
            <span className="font-bold">Status reason:</span> {user.statusReason}
            {user.suspendedUntil ? ` · Until ${formatDate(user.suspendedUntil)}` : ''}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function MemberStats({ detail }) {
  const stats = [
    { label: 'Reports', value: detail.counts?.reports || 0, icon: Flag },
    { label: 'Matches', value: detail.counts?.matches || 0, icon: HeartHandshake },
    { label: 'Messages', value: detail.counts?.messages || 0, icon: MessageCircle },
    { label: 'Profile views', value: detail.profile?.profileViews || 0, icon: Eye },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stats.map((stat) => (
        <div key={stat.label} className="rounded-2xl border border-ink/[0.06] bg-white px-3 py-2.5">
          <stat.icon size={14} className="text-ink/25" />
          <p className="mt-1.5 font-display text-xl font-semibold leading-none text-ink">{stat.value}</p>
          <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-ink/35">{stat.label}</p>
        </div>
      ))}
    </div>
  );
}

function SectionTitle({ icon: Icon, title, hint }) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink/45">
        <Icon size={13} className="text-royal-600" /> {title}
      </p>
      {hint ? <p className="mt-0.5 text-[9px] text-ink/30">{hint}</p> : null}
    </div>
  );
}
