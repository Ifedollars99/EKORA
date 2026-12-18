import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronRight,
  Crown,
  Eye,
  EyeOff,
  Flag,
  Gift,
  History,
  LogOut,
  LockKeyhole,
  Shield,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import Toggle from '../../components/ui/Toggle';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { Field, Input } from '../../components/ui/Field';
import EmptyState from '../../components/ui/EmptyState';
import { ListSkeleton } from '../../components/ui/Skeleton';
import { accountApi, blocksApi, profileApi, reportsApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { REPORT_REASONS, REPORT_STATUSES } from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { formatDate, formatPhoneDisplay, formatRelative } from '../../utils/format';

const planNames = { free: 'EKORA Free', gold: 'EKORA Gold', premium: 'EKORA Premium' };

const reportReasonLabel = (value) => REPORT_REASONS.find((item) => item.value === value)?.label || value;
const reportStatus = (value) => REPORT_STATUSES.find((item) => item.value === value) || REPORT_STATUSES[0];

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, logout, clearSession, applySelf } = useAuth();
  const profile = user?.profile;
  const [blocked, setBlocked] = useState([]);
  const [reports, setReports] = useState([]);
  const [loadingBlocked, setLoadingBlocked] = useState(true);
  const [loadingReports, setLoadingReports] = useState(true);
  const [savingVisibility, setSavingVisibility] = useState('');
  const [pendingUnblock, setPendingUnblock] = useState(null);
  const [unblocking, setUnblocking] = useState(false);
  const [signOutAllOpen, setSignOutAllOpen] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadBlocked = useCallback(async () => {
    setLoadingBlocked(true);
    try {
      const data = await blocksApi.list();
      setBlocked(data.blocked || []);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoadingBlocked(false);
    }
  }, []);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const data = await reportsApi.mine();
      setReports(data.reports || []);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    loadBlocked();
    loadReports();
  }, [loadBlocked, loadReports]);

  const visibility = {
    discoverable: profile?.visibility?.discoverable !== false,
    showOnlineStatus: profile?.visibility?.showOnlineStatus !== false,
  };

  const updateVisibility = async (key, value) => {
    if (savingVisibility) return;
    setSavingVisibility(key);
    const next = { ...visibility, [key]: value };
    try {
      const response = await profileApi.update({ visibility: next });
      if (response.data?.user) applySelf(response.data.user);
      toast.success(
        key === 'discoverable'
          ? value
            ? 'Your profile is visible in discovery again.'
            : 'Your profile is now hidden from discovery.'
          : value
            ? 'Your online status is visible to matches.'
            : 'Your online status is now hidden.'
      );
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSavingVisibility('');
    }
  };

  const unblock = async () => {
    if (!pendingUnblock) return;
    setUnblocking(true);
    try {
      await blocksApi.unblock(pendingUnblock.profile.userId);
      setBlocked((current) => current.filter((item) => item.id !== pendingUnblock.id));
      toast.success(`${pendingUnblock.profile.firstName} has been unblocked.`);
      setPendingUnblock(null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setUnblocking(false);
    }
  };

  const signOutEverywhere = async () => {
    setSigningOutAll(true);
    try {
      await logout({ everywhere: true });
      toast.success('Signed out of all devices.');
      navigate('/auth', { replace: true });
    } catch {
      toast.error('We could not sign you out everywhere. Please try again.');
    } finally {
      setSigningOutAll(false);
      setSignOutAllOpen(false);
    }
  };

  const deleteAccount = async () => {
    if (deleteText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      await accountApi.delete('DELETE');
      clearSession();
      toast.success('Your account and personal data have been permanently deleted.');
      navigate('/auth', { replace: true });
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const closeDelete = () => {
    if (deleting) return;
    setDeleteOpen(false);
    setDeleteText('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your account, your control"
        title="Settings"
        description="Manage your privacy, safety tools and account. Safety features are available on every plan."
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(290px,1fr)]">
        <div className="space-y-5">
          <section className="relative overflow-hidden rounded-[28px] border border-gold-500/20 bg-gradient-to-br from-gold-50 via-white to-white p-5 shadow-card sm:p-6">
            <span className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-gold-200/40 blur-3xl" />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink text-gold-300">
                  <Gift size={20} />
                </span>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-gold-700">Gifts &amp; coins</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Gift shop</h2>
                  <p className="mt-1 max-w-lg text-[11px] leading-relaxed text-ink/50">
                    Send a rose, a crown or a celebration to a match, friend or community — all from your coin wallet.
                  </p>
                </div>
              </div>
              <Link
                to="/gifts"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-xs font-bold text-white transition hover:bg-ink-800"
              >
                <Gift size={15} className="text-gold-300" /> Open gift shop
              </Link>
            </div>
            <div className="relative mt-4 grid gap-2 sm:grid-cols-2">
              <Link
                to="/gifts/history"
                className="flex items-center gap-2.5 rounded-2xl border border-ink/[0.06] bg-white px-4 py-3 text-[11px] font-bold text-ink/60 transition hover:border-gold-400/50 hover:text-ink"
              >
                <History size={15} className="text-gold-600" />
                Gift history
                <ChevronRight size={13} className="ml-auto text-ink/25" />
              </Link>
              <Link
                to="/wallet"
                className="flex items-center gap-2.5 rounded-2xl border border-ink/[0.06] bg-white px-4 py-3 text-[11px] font-bold text-ink/60 transition hover:border-gold-400/50 hover:text-ink"
              >
                <Wallet size={15} className="text-gold-600" />
                Coin wallet
                <ChevronRight size={13} className="ml-auto text-ink/25" />
              </Link>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal-600">
                <Eye size={18} />
              </span>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-gold-600">Privacy</p>
                <h2 className="mt-0.5 font-display text-xl font-semibold text-ink">Who can see you</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                  You decide whether you appear in discovery and whether matches see when you are online.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="flex items-start justify-between gap-4 rounded-2xl border border-ink/[0.06] p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-ink/50">
                    {visibility.discoverable ? <Eye size={16} /> : <EyeOff size={16} />}
                  </span>
                  <div>
                    <p className="text-[13px] font-bold text-ink">Show me in discovery</p>
                    <p className="mt-0.5 max-w-md text-[11px] leading-relaxed text-ink/45">
                      When off, your profile is hidden from discovery and likes. Existing matches can still message you.
                    </p>
                  </div>
                </div>
                <Toggle
                  checked={visibility.discoverable}
                  disabled={Boolean(savingVisibility)}
                  onChange={(value) => updateVisibility('discoverable', value)}
                />
              </div>

              <div className="flex items-start justify-between gap-4 rounded-2xl border border-ink/[0.06] p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-ink/50">
                    {visibility.showOnlineStatus ? <CheckCircle2 size={16} /> : <EyeOff size={16} />}
                  </span>
                  <div>
                    <p className="text-[13px] font-bold text-ink">Show my online status</p>
                    <p className="mt-0.5 max-w-md text-[11px] leading-relaxed text-ink/45">
                      When hidden, your matches will see your last active time instead of a live online indicator.
                    </p>
                  </div>
                </div>
                <Toggle
                  checked={visibility.showOnlineStatus}
                  disabled={Boolean(savingVisibility)}
                  onChange={(value) => updateVisibility('showOnlineStatus', value)}
                />
              </div>
            </div>

            {savingVisibility ? (
              <p className="mt-3 text-[10px] font-semibold text-ink/35">Saving your privacy choice…</p>
            ) : null}
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-red-50 text-red-600">
                  <ShieldOff size={18} />
                </span>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-gold-600">Blocked members</p>
                  <h2 className="mt-0.5 font-display text-xl font-semibold text-ink">People you’ve blocked</h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                    Blocked members cannot find, like or message you. Unblocking allows them to appear in discovery again.
                  </p>
                </div>
              </div>
              {blocked.length ? (
                <Badge tone="neutral" size="sm">
                  {blocked.length}
                </Badge>
              ) : null}
            </div>

            <div className="mt-4">
              {loadingBlocked ? (
                <ListSkeleton rows={2} />
              ) : blocked.length ? (
                <div className="space-y-2">
                  {blocked.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-2xl border border-ink/[0.05] bg-mist/40 p-3"
                    >
                      <Avatar src={item.profile.photo} name={item.profile.firstName} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-bold text-ink">
                          {item.profile.firstName}
                          {item.profile.lastInitial ? ` ${item.profile.lastInitial}.` : ''}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-ink/40">
                          Blocked {formatRelative(item.blockedAt)}
                          {item.reason ? ` · ${item.reason}` : ''}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPendingUnblock(item)}
                        className="shrink-0"
                      >
                        Unblock
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-mist/50">
                  <EmptyState
                    icon={ShieldCheck}
                    tone="neutral"
                    title="No blocked members"
                    description="If someone makes you uncomfortable, you can block them from their profile, a like or a conversation."
                    className="py-8"
                  />
                </div>
              )}
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-50 text-gold-600">
                <Flag size={18} />
              </span>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-gold-600">Reports</p>
                <h2 className="mt-0.5 font-display text-xl font-semibold text-ink">Reports you’ve submitted</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                  Our safety team reviews reports confidentially. The person you reported is never told who reported them.
                </p>
              </div>
            </div>

            <div className="mt-4">
              {loadingReports ? (
                <ListSkeleton rows={2} />
              ) : reports.length ? (
                <div className="space-y-2">
                  {reports.map((report) => {
                    const meta = reportStatus(report.status);
                    return (
                      <div key={report.id} className="rounded-2xl border border-ink/[0.05] p-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[12px] font-bold text-ink">
                              {reportReasonLabel(report.reason)}
                            </p>
                            <p className="mt-0.5 text-[10px] text-ink/40">
                              About {report.targetFirstName || 'a member'} · Submitted {formatDate(report.createdAt)}
                            </p>
                          </div>
                          <Badge tone={meta.tone} size="sm">
                            {meta.label}
                          </Badge>
                        </div>
                        {report.details ? (
                          <p className="mt-2 line-clamp-2 rounded-xl bg-mist px-3 py-2 text-[10px] leading-relaxed text-ink/50">
                            {report.details}
                          </p>
                        ) : null}
                        {report.reviewedAt ? (
                          <p className="mt-2 text-[9px] font-semibold uppercase tracking-wide text-ink/30">
                            Reviewed {formatDate(report.reviewedAt)}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl bg-mist/50">
                  <EmptyState
                    icon={Flag}
                    tone="neutral"
                    title="No reports submitted"
                    description="If you ever need to flag a profile, photo or message, the report option is available everywhere on EKORA."
                    className="py-8"
                  />
                </div>
              )}
            </div>
            <Link to="/guidelines" className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-royal-600 hover:underline">
              Read the community guidelines <ChevronRight size={12} />
            </Link>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <div className="flex items-center gap-3">
              <Avatar src={profile?.photo} name={profile?.firstName} size="lg" online={profile?.isOnline} />
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-semibold text-ink">
                  {profile?.firstName} {profile?.lastName}
                </p>
                <p className="mt-0.5 truncate text-[10px] font-medium text-ink/40">
                  {formatPhoneDisplay(user?.phone)}
                </p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-emerald-700">
                  Phone verified
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2.5 border-t border-ink/[0.06] pt-4 text-[11px]">
              <SettingLine label="Membership" value={planNames[user?.membership?.plan || 'free']} />
              <SettingLine label="Member since" value={formatDate(user?.createdAt, 'MMMM yyyy')} />
              <SettingLine
                label="Profile visibility"
                value={visibility.discoverable ? 'Discoverable' : 'Hidden'}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              className="mt-4 w-full"
              icon={Crown}
              onClick={() => navigate('/membership')}
            >
              Manage membership
            </Button>
          </section>

          <section className="card p-5">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-ink/35">
              <LockKeyhole size={13} className="text-royal-600" /> Security
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-ink/45">
              You sign in with a one-time code sent to your phone. We never use passwords, so there is no password to
              leak or forget.
            </p>
            <div className="mt-4 space-y-2">
              <Button
                variant="outline"
                icon={LogOut}
                className="w-full justify-start"
                onClick={async () => {
                  await logout();
                  navigate('/auth', { replace: true });
                }}
              >
                Sign out
              </Button>
              <Button
                variant="outline"
                icon={Shield}
                className="w-full justify-start"
                onClick={() => setSignOutAllOpen(true)}
              >
                Sign out of all devices
              </Button>
            </div>
          </section>

          <section className="card border-red-100 p-5">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-red-600">
              <AlertTriangle size={13} /> Danger zone
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-ink/50">
              Deleting your account permanently removes your profile, photos, matches, messages and reports. This
              cannot be undone.
            </p>
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              className="mt-4 w-full"
              onClick={() => setDeleteOpen(true)}
            >
              Delete my account
            </Button>
          </section>

          <section className="rounded-3xl bg-ink p-5 text-white">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-gold-300">
              <ShieldCheck size={13} /> Safety first
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-white/50">
              Meet in public, tell someone you trust, and never send money to someone you have not met. If you feel
              unsafe, report and block — you never owe anyone an explanation.
            </p>
            <Link
              to="/guidelines"
              className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-gold-300 hover:underline"
            >
              Safety guidelines <ChevronRight size={11} />
            </Link>
          </section>

          <p className="px-2 text-center text-[9px] font-medium text-ink/25">
            EKORA · Built for intentional connections in Nigeria
          </p>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(pendingUnblock)}
        onClose={() => setPendingUnblock(null)}
        onConfirm={unblock}
        loading={unblocking}
        tone="primary"
        title={`Unblock ${pendingUnblock?.profile?.firstName || 'this member'}?`}
        description="They may appear in your discovery again. Any previous match or conversation is not restored automatically."
        confirmLabel="Unblock"
      />

      <ConfirmDialog
        open={signOutAllOpen}
        onClose={() => setSignOutAllOpen(false)}
        onConfirm={signOutEverywhere}
        loading={signingOutAll}
        tone="primary"
        title="Sign out of all devices?"
        description="Every active session will end, including this one. You will need a fresh one-time code to sign back in."
        confirmLabel="Sign out everywhere"
      />

      <Modal
        open={deleteOpen}
        onClose={closeDelete}
        title="Permanently delete your account?"
        description="This removes your profile, photos, matches, conversations and personal data. It cannot be undone."
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={closeDelete} disabled={deleting}>
              Keep my account
            </Button>
            <Button
              variant="danger"
              icon={Trash2}
              onClick={deleteAccount}
              loading={deleting}
              disabled={deleteText.trim().toUpperCase() !== 'DELETE'}
            >
              Delete forever
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
            <p className="flex items-center gap-2 text-[12px] font-bold text-red-800">
              <Ban size={15} /> This is permanent
            </p>
            <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-red-700/70">
              <li>Your photos are deleted from our storage.</li>
              <li>Your matches are notified that a connection is no longer available.</li>
              <li>Your reports and safety history are removed with the account.</li>
            </ul>
          </div>
          <Field label="Type DELETE to confirm" htmlFor="delete-confirmation">
            <Input
              id="delete-confirmation"
              value={deleteText}
              onChange={(event) => setDeleteText(event.target.value)}
              placeholder="DELETE"
              autoComplete="off"
            />
          </Field>
          <p className="text-[10px] leading-relaxed text-ink/35">
            If you only need a break, you can hide your profile in privacy settings instead.
          </p>
        </div>
      </Modal>
    </div>
  );
}

function SettingLine({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink/40">{label}</span>
      <span className="truncate font-semibold text-ink/70">{value}</span>
    </div>
  );
}
