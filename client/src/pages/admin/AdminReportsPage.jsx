import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Image as ImageIcon,
  Inbox,
  RefreshCw,
  Scale,
  ShieldAlert,
  UserRound,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Avatar from '../../components/ui/Avatar';
import Tabs from '../../components/ui/Tabs';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { ListSkeleton } from '../../components/ui/Skeleton';
import AdminPagination from '../../components/admin/AdminPagination';
import { adminApi } from '../../api';
import { assetUrl } from '../../api/client';
import { ADMIN_PAGE_SIZE, REPORT_REASONS } from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { formatDate, formatDateTime, formatPhoneDisplay } from '../../utils/format';
import { cn } from '../../utils/cn';
import { accountStatusMeta, reportReasonLabel, reportStatusMeta } from './adminUtils';

const TABS = [
  { value: 'all', label: 'All reports', icon: Inbox },
  { value: 'pending', label: 'Pending', icon: Clock },
  { value: 'reviewing', label: 'Reviewing', icon: ShieldAlert },
  { value: 'resolved', label: 'Resolved', icon: CheckCircle2 },
  { value: 'dismissed', label: 'Dismissed', icon: X },
];

const emptyForm = {
  status: 'reviewing',
  adminNote: '',
  actionTaken: '',
  targetAction: 'none',
  targetReason: '',
  durationDays: 7,
  acknowledge: false,
};

function reasonTone(reason) {
  if (['scam', 'underage', 'harassment'].includes(reason)) return 'bg-red-50 text-red-600';
  if (['fake-profile', 'inappropriate-photos'].includes(reason)) return 'bg-amber-50 text-amber-600';
  return 'bg-royal-50 text-royal-600';
}

export default function AdminReportsPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState('pending');
  const [reason, setReason] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await adminApi.reports({
        page,
        limit: ADMIN_PAGE_SIZE,
        status: status === 'all' ? undefined : status,
        reason: reason || undefined,
      });
      setData(response);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, status, reason]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const openReport = (report) => {
    setSelected(report);
    setForm({
      ...emptyForm,
      status: report.status === 'pending' ? 'reviewing' : report.status,
      adminNote: report.adminNote || '',
      actionTaken: report.actionTaken || '',
    });
  };

  const closeReport = () => {
    if (saving) return;
    setSelected(null);
  };

  const updateForm = (patch) => setForm((current) => ({ ...current, ...patch }));

  const saveDecision = async () => {
    if (!selected) return;
    if (form.targetAction !== 'none' && form.targetReason.trim().length < 4) {
      toast.error('Add a clear reason for the account action.');
      return;
    }
    if (form.targetAction !== 'none' && !form.acknowledge) {
      toast.error('Confirm that you understand the account action before saving.');
      return;
    }
    setSaving(true);
    try {
      const response = await adminApi.updateReport(selected.id, {
        status: form.status,
        adminNote: form.adminNote.trim(),
        actionTaken: form.actionTaken.trim(),
        targetAction: form.targetAction === 'none' ? undefined : form.targetAction,
        targetReason: form.targetAction === 'none' ? undefined : form.targetReason.trim(),
        durationDays: Number(form.durationDays) || 7,
      });
      toast.success(response.message || 'Report updated.');
      setSelected(null);
      loadReports();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const reports = data?.reports || [];
  const meta = data?.meta || null;
  const targetStatus = selected?.target ? accountStatusMeta(selected.target.status) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Safety operations</p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Reports & enforcement
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/50">
            Review member reports, inspect the surrounding context and record a clear, defensible outcome.
          </p>
        </div>
        <Button variant="outline" icon={RefreshCw} onClick={loadReports} loading={loading}>
          Refresh queue
        </Button>
      </div>

      <div className="card p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <Tabs
            tabs={TABS}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            size="sm"
          />
          <div className="flex items-center gap-2">
            <Select
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setPage(1);
              }}
              aria-label="Filter reports by reason"
              className="min-w-[220px]"
            >
              <option value="">All report reasons</option>
              {REPORT_REASONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card p-4 sm:p-5">
          <ListSkeleton rows={5} />
        </div>
      ) : error ? (
        <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert size={26} />
          </span>
          <h2 className="mt-4 font-display text-2xl font-semibold text-ink">The report queue could not load</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink/50">{error}</p>
          <Button variant="primary" icon={RefreshCw} onClick={loadReports} className="mt-5">
            Try again
          </Button>
        </div>
      ) : reports.length ? (
        <>
          <div className="space-y-3">
            {reports.map((report) => {
              const statusMeta = reportStatusMeta(report.status);
              const target = report.target;
              const targetMeta = target ? accountStatusMeta(target.status) : null;
              return (
                <article key={report.id} className="card overflow-hidden">
                  <div className="p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-2xl', reasonTone(report.reason))}>
                          <Flag size={17} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h2 className="text-[13px] font-bold text-ink">{reportReasonLabel(report.reason)}</h2>
                            <Badge tone={statusMeta.tone} size="sm">
                              {statusMeta.label}
                            </Badge>
                            <Badge tone="neutral" size="sm">
                              {report.targetType}
                            </Badge>
                          </div>
                          <p className="mt-1 text-[10px] text-ink/40">
                            Reported by {report.reporter?.firstName || 'Member'}
                            {report.reporter?.lastName ? ` ${report.reporter.lastName}` : ''} ·{' '}
                            {formatDateTime(report.createdAt)}
                          </p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => openReport(report)} className="shrink-0">
                        Review case
                      </Button>
                    </div>

                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-2xl bg-mist/60 px-3 py-2.5">
                        <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-ink/30">Reported member</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <Avatar
                            src={target?.photo}
                            name={target?.firstName || 'Member'}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-[11px] font-bold text-ink/75">
                                {target ? `${target.firstName} ${target.lastName || ''}`.trim() : 'Member unavailable'}
                              </p>
                              {targetMeta ? (
                                <Badge tone={targetMeta.tone} size="sm" dot>
                                  {targetMeta.label}
                                </Badge>
                              ) : null}
                            </div>
                            <p className="text-[9px] text-ink/35">
                              {target?.phone ? formatPhoneDisplay(target.phone) : 'Account removed'}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="rounded-2xl bg-mist/60 px-3 py-2.5">
                        <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-ink/30">Reporter</p>
                        <p className="mt-1.5 text-[11px] font-bold text-ink/75">
                          {report.reporter
                            ? `${report.reporter.firstName || 'Member'} ${report.reporter.lastName || ''}`.trim()
                            : 'Member unavailable'}
                        </p>
                        <p className="text-[9px] text-ink/35">
                          {report.reporter?.phone ? formatPhoneDisplay(report.reporter.phone) : 'No reporter record'}
                        </p>
                      </div>
                    </div>

                    {report.details ? (
                      <div className="mt-3 rounded-2xl border-l-2 border-gold-500/60 bg-gold-50/50 px-3.5 py-2.5">
                        <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-gold-800/40">
                          Member’s account
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-ink/60">{report.details}</p>
                      </div>
                    ) : null}

                    {report.message ? (
                      <div className="mt-3 flex items-start gap-2 rounded-2xl bg-ink px-3.5 py-3 text-white">
                        <MessageIcon type={report.message.type} />
                        <div className="min-w-0 flex-1">
                          <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                            Reported message · {formatDate(report.message.createdAt)}
                          </p>
                          {report.message.type === 'image' ? (
                            <a
                              href={assetUrl(report.message.image)}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1.5 text-[10px] font-bold text-gold-300 underline"
                            >
                              <ExternalLink size={11} /> Open reported image
                            </a>
                          ) : (
                            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-white/70">
                              “{report.message.text || 'No text' }”
                            </p>
                          )}
                        </div>
                      </div>
                    ) : null}

                    {report.actionTaken || report.adminNote ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink/[0.05] pt-3">
                        {report.actionTaken ? (
                          <Badge tone="success" size="sm" icon={Scale}>
                            {report.actionTaken}
                          </Badge>
                        ) : null}
                        {report.adminNote ? (
                          <p className="min-w-0 flex-1 truncate text-[9px] text-ink/35">
                            Internal note: {report.adminNote}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>

          <AdminPagination meta={meta} onPageChange={setPage} loading={loading} noun="reports" />
        </>
      ) : (
        <div className="card">
          <EmptyState
            icon={status === 'pending' ? CheckCircle2 : Inbox}
            tone={status === 'pending' ? 'success' : 'neutral'}
            title={status === 'pending' ? 'The pending queue is clear' : 'No reports match these filters'}
            description={
              status === 'pending'
                ? 'Every submitted report has been reviewed. New reports will appear here immediately.'
                : 'Try another status or reason. Reports are ordered with pending cases first.'
            }
            action={
              status !== 'all' || reason ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setStatus('all');
                    setReason('');
                    setPage(1);
                  }}
                >
                  View all reports
                </Button>
              ) : null
            }
          />
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-2xl bg-mist px-4 py-3">
        <Scale size={15} className="mt-0.5 shrink-0 text-royal-600" />
        <p className="text-[10px] leading-relaxed text-ink/45">
          Outcomes are recorded against the report and the member’s account. Suspensions and bans revoke active sessions
          immediately. Always document the reason for an account action.
        </p>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={closeReport}
        title="Review report"
        description={selected ? `${reportReasonLabel(selected.reason)} · submitted ${formatDateTime(selected.createdAt)}` : ''}
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[9px] leading-relaxed text-ink/35">
              The reporter receives a notification when the case is resolved or dismissed.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="outline" onClick={closeReport} disabled={saving}>
                Cancel
              </Button>
              <Button variant="primary" onClick={saveDecision} loading={saving}>
                Save decision
              </Button>
            </div>
          </div>
        }
      >
        {selected ? (
          <div className="space-y-5">
            <div className="rounded-2xl border border-ink/[0.06] bg-mist/50 p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={reportStatusMeta(selected.status).tone} size="sm">
                  {reportStatusMeta(selected.status).label}
                </Badge>
                <Badge tone="neutral" size="sm">
                  {selected.targetType}
                </Badge>
                <Badge tone="gold" size="sm">
                  {reportReasonLabel(selected.reason)}
                </Badge>
              </div>
              {selected.details ? (
                <p className="mt-2.5 text-[11px] leading-relaxed text-ink/60">{selected.details}</p>
              ) : (
                <p className="mt-2.5 text-[10px] italic text-ink/30">No additional details were provided.</p>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-2xl border border-ink/[0.06] p-3">
                <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-ink/30">Reported member</p>
                <div className="mt-2 flex items-center gap-2">
                  <Avatar src={selected.target?.photo} name={selected.target?.firstName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold text-ink/75">
                      {selected.target
                        ? `${selected.target.firstName} ${selected.target.lastName || ''}`.trim()
                        : 'Member unavailable'}
                    </p>
                    <p className="text-[9px] text-ink/35">
                      {selected.target?.phone ? formatPhoneDisplay(selected.target.phone) : 'Account removed'}
                    </p>
                  </div>
                </div>
                {targetStatus ? (
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <Badge tone={targetStatus.tone} size="sm" dot>
                      {targetStatus.label}
                    </Badge>
                    {selected.target?.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(null);
                          navigate(`/admin/users?search=${encodeURIComponent(selected.target.phone || selected.target.id)}`);
                        }}
                        className="inline-flex items-center gap-1 text-[9px] font-bold text-royal-600 hover:text-royal-700"
                      >
                        Open record <ArrowUpRight size={11} />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
              <div className="rounded-2xl border border-ink/[0.06] p-3">
                <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-ink/30">Reporter</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-royal-50 text-royal-600">
                    <UserRound size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-bold text-ink/75">
                      {selected.reporter
                        ? `${selected.reporter.firstName || 'Member'} ${selected.reporter.lastName || ''}`.trim()
                        : 'Member unavailable'}
                    </p>
                    <p className="text-[9px] text-ink/35">
                      {selected.reporter?.phone ? formatPhoneDisplay(selected.reporter.phone) : 'No record'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {selected.message ? (
              <div className="rounded-2xl bg-ink p-4 text-white">
                <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                  Reported message · {formatDateTime(selected.message.createdAt)}
                </p>
                {selected.message.type === 'image' ? (
                  <div className="mt-2 flex items-center gap-3">
                    <a
                      href={assetUrl(selected.message.image)}
                      target="_blank"
                      rel="noreferrer"
                      className="block h-20 w-16 overflow-hidden rounded-xl bg-white/10"
                    >
                      <img
                        src={assetUrl(selected.message.image)}
                        alt="Reported message attachment"
                        className="h-full w-full object-cover"
                      />
                    </a>
                    <a
                      href={assetUrl(selected.message.image)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-[10px] font-bold text-gold-300 underline"
                    >
                      <ExternalLink size={11} /> Open full image
                    </a>
                  </div>
                ) : (
                  <p className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-white/70">
                    “{selected.message.text || 'No text content'}”
                  </p>
                )}
              </div>
            ) : null}

            <div className="space-y-4 rounded-2xl border border-ink/[0.06] p-4">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink/45">
                  <Scale size={13} className="text-royal-600" /> Decision
                </p>
                <p className="mt-0.5 text-[9px] text-ink/30">
                  Move the case forward and record what you did. Internal notes are not shown to members.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Report status">
                  <Select value={form.status} onChange={(event) => updateForm({ status: event.target.value })}>
                    <option value="pending">Pending review</option>
                    <option value="reviewing">Under review</option>
                    <option value="resolved">Resolved</option>
                    <option value="dismissed">Dismissed</option>
                  </Select>
                </Field>
                <Field label="Action taken" hint="Shown on the case record.">
                  <Input
                    value={form.actionTaken}
                    onChange={(event) => updateForm({ actionTaken: event.target.value })}
                    placeholder="e.g. Warning issued"
                    maxLength={120}
                  />
                </Field>
              </div>

              <Field label="Internal admin note" hint="Visible only to the admin team.">
                <Textarea
                  rows={3}
                  value={form.adminNote}
                  onChange={(event) => updateForm({ adminNote: event.target.value })}
                  placeholder="Summarise the evidence and reasoning for this outcome."
                  maxLength={1200}
                />
              </Field>

              <div className="rounded-2xl border border-ink/[0.06] bg-mist/40 p-3.5">
                <p className="text-[10px] font-bold text-ink/60">Account action</p>
                <p className="mt-0.5 text-[9px] leading-relaxed text-ink/35">
                  Optionally suspend or ban the reported member as part of this decision.
                </p>
                <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                  <Field label="Action">
                    <Select
                      value={form.targetAction}
                      onChange={(event) => updateForm({ targetAction: event.target.value, acknowledge: false })}
                    >
                      <option value="none">No account action</option>
                      <option value="suspend">Suspend account</option>
                      <option value="ban">Ban account</option>
                    </Select>
                  </Field>
                  {form.targetAction === 'suspend' ? (
                    <Field label="Suspension length (days)">
                      <Input
                        type="number"
                        min="1"
                        max="365"
                        value={form.durationDays}
                        onChange={(event) => updateForm({ durationDays: event.target.value })}
                      />
                    </Field>
                  ) : null}
                </div>

                {form.targetAction !== 'none' ? (
                  <div className="mt-3 space-y-2.5">
                    <Field label="Reason shown to the member">
                      <Textarea
                        rows={2}
                        value={form.targetReason}
                        onChange={(event) => updateForm({ targetReason: event.target.value })}
                        placeholder="Explain which guideline was broken and what happens next."
                        maxLength={500}
                      />
                    </Field>
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5">
                      <AlertTriangle size={13} className="mt-0.5 shrink-0 text-red-600" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold text-red-800">
                          This immediately revokes the member’s sessions and hides their profile.
                        </p>
                        <label className="mt-1.5 flex items-start gap-1.5 text-[9px] leading-relaxed text-red-900/60">
                          <input
                            type="checkbox"
                            checked={form.acknowledge}
                            onChange={(event) => updateForm({ acknowledge: event.target.checked })}
                            className="mt-0.5 h-3.5 w-3.5 rounded border-red-300 text-red-600 focus:ring-red-500"
                          />
                          I understand this action and have reviewed the evidence.
                        </label>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              {selected.adminNote || selected.actionTaken ? (
                <div className="rounded-2xl bg-mist/60 px-3.5 py-3">
                  <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-ink/30">Existing decision</p>
                  {selected.actionTaken ? (
                    <p className="mt-1 text-[10px] font-semibold text-ink/55">Action: {selected.actionTaken}</p>
                  ) : null}
                  {selected.adminNote ? (
                    <p className="mt-1 text-[10px] leading-relaxed text-ink/45">{selected.adminNote}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function MessageIcon({ type }) {
  const Icon = type === 'image' ? ImageIcon : UserRound;
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-gold-300">
      <Icon size={14} />
    </span>
  );
}
