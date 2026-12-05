import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  ImageOff,
  Images,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Tabs from '../../components/ui/Tabs';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { Skeleton } from '../../components/ui/Skeleton';
import AdminPagination from '../../components/admin/AdminPagination';
import { adminApi } from '../../api';
import { assetUrl } from '../../api/client';
import { ADMIN_PAGE_SIZE } from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { formatDate, formatPhoneDisplay } from '../../utils/format';
import { accountStatusMeta } from './adminUtils';
import { cn } from '../../utils/cn';

const STATUS_TONES = { pending: 'warning', approved: 'success', rejected: 'danger' };

const emptyCopy = {
  pending: {
    icon: CheckCircle2,
    tone: 'success',
    title: 'No photos waiting for review',
    description: 'New uploads that require manual review will appear here. The queue is currently clear.',
  },
  approved: {
    icon: Images,
    tone: 'royal',
    title: 'No approved photos',
    description: 'Approved profile photos will be listed here for reference and follow-up moderation.',
  },
  rejected: {
    icon: ImageOff,
    tone: 'neutral',
    title: 'No rejected photos on record',
    description: 'Rejected photos are removed from storage immediately, so this list is normally empty.',
  },
};

export default function AdminPhotosPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [queueCount, setQueueCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState('');
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejecting, setRejecting] = useState(false);

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await adminApi.photos({ page, limit: ADMIN_PAGE_SIZE, status });
      setData(response);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  const loadQueueCount = useCallback(async () => {
    try {
      const response = await adminApi.photoQueueCount();
      setQueueCount(response.pending || 0);
    } catch {
      // The tab count is helpful but not essential; the queue itself still loads.
    }
  }, []);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  useEffect(() => {
    loadQueueCount();
  }, [loadQueueCount]);

  const afterReview = () => {
    loadQueueCount();
    if (data?.photos?.length === 1 && page > 1) setPage(page - 1);
    else loadPhotos();
  };

  const review = async (item, nextStatus) => {
    const key = `${item.userId}:${item.photo.id}:${nextStatus}`;
    setReviewing(key);
    try {
      await adminApi.reviewPhoto(item.userId, item.photo.id, nextStatus);
      toast.success(
        nextStatus === 'approved'
          ? `${item.firstName || 'Member'}’s photo was approved.`
          : `${item.firstName || 'Member'}’s photo was rejected and removed.`
      );
      afterReview();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setReviewing('');
    }
  };

  const confirmReject = async () => {
    if (!rejectTarget) return;
    setRejecting(true);
    try {
      await adminApi.reviewPhoto(rejectTarget.userId, rejectTarget.photo.id, 'rejected');
      toast.success('Photo rejected and removed from storage.');
      setRejectTarget(null);
      afterReview();
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setRejecting(false);
    }
  };

  const photos = data?.photos || [];
  const meta = data?.meta || null;
  const tabs = [
    { value: 'pending', label: 'Pending', icon: Clock, count: queueCount ?? undefined },
    { value: 'approved', label: 'Approved', icon: CheckCircle2 },
    { value: 'rejected', label: 'Rejected', icon: ImageOff },
  ];
  const empty = emptyCopy[status] || emptyCopy.pending;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Visual safety</p>
          <h1 className="mt-1 font-display text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
            Photo review queue
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/50">
            Approve photos that meet our standards, or reject and remove images that break the guidelines. Every action
            notifies the member.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" icon={RefreshCw} onClick={loadPhotos} loading={loading}>
            Refresh queue
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-3xl bg-ink p-4 text-white shadow-card">
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gold-400/20 blur-2xl" />
          <div className="relative flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-400/15 text-gold-300">
              <Camera size={18} />
            </span>
            <div>
              <p className="font-display text-3xl font-semibold leading-none">{queueCount ?? '—'}</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/40">Awaiting review</p>
            </div>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal-600">
            <Images size={18} />
          </span>
          <div>
            <p className="font-display text-3xl font-semibold leading-none text-ink">{meta?.total ?? 0}</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-ink/35">
              {status} photos
            </p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <p className="font-display text-3xl font-semibold leading-none text-ink">
              {meta?.page || 1}
              <span className="text-lg text-ink/25"> / {meta?.pages || 1}</span>
            </p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-ink/35">Current page</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          tabs={tabs}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          size="sm"
        />
        <p className="text-[10px] font-semibold text-ink/35">
          {meta ? `${meta.total} ${status} photo${meta.total === 1 ? '' : 's'}` : 'Loading queue…'}
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-royal-100 bg-royal-50/60 px-4 py-3">
        <ShieldAlert size={15} className="mt-0.5 shrink-0 text-royal-600" />
        <p className="text-[10px] leading-relaxed text-royal-900/60">
          Photos must show the member’s face clearly and contain no nudity, violence, minors, contact details or
          advertising. Rejection deletes the image immediately and cannot be undone.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="card overflow-hidden p-2">
              <Skeleton className="aspect-[4/5] w-full rounded-2xl" />
              <div className="space-y-2 px-2 py-3">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-10 w-full rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert size={26} />
          </span>
          <h2 className="mt-4 font-display text-2xl font-semibold text-ink">The photo queue could not load</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink/50">{error}</p>
          <Button variant="primary" icon={RefreshCw} onClick={loadPhotos} className="mt-5">
            Try again
          </Button>
        </div>
      ) : photos.length ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {photos.map((item) => {
              const photo = item.photo;
              const statusMeta = accountStatusMeta(item.userStatus);
              const name = `${item.firstName || ''} ${item.lastName || ''}`.trim() || 'Member';
              const approveKey = `${item.userId}:${photo.id}:approved`;
              const rejectKey = `${item.userId}:${photo.id}:rejected`;
              const busy = Boolean(reviewing);
              return (
                <article
                  key={`${item.userId}-${photo.id}`}
                  className="card group overflow-hidden transition hover:shadow-soft"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-mist">
                    <a
                      href={assetUrl(photo.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="block h-full w-full"
                      aria-label={`Open ${name}'s photo in a new tab`}
                    >
                      <img
                        src={assetUrl(photo.url)}
                        alt={`${name}'s profile`}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    </a>
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/40 to-transparent p-3 pt-12">
                      <p className="text-[13px] font-bold text-white">{name}</p>
                      <p className="text-[9px] text-white/55">{formatPhoneDisplay(item.phone)}</p>
                      <p className="mt-0.5 text-[8px] font-medium text-white/35">
                        Uploaded {formatDate(photo.uploadedAt)}
                      </p>
                    </div>
                    <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                      <Badge tone={STATUS_TONES[photo.status] || 'neutral'} size="sm">
                        {photo.status}
                      </Badge>
                      {photo.isPrimary ? (
                        <Badge tone="gold" size="sm">
                          Primary
                        </Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-3 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={statusMeta.tone} size="sm" dot>
                        {statusMeta.label}
                      </Badge>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/admin/users?search=${encodeURIComponent(item.phone || item.userId)}`)
                        }
                        className="inline-flex items-center gap-1 text-[9px] font-bold text-royal-600 transition hover:text-royal-700"
                      >
                        Member record <ArrowUpRight size={11} />
                      </button>
                    </div>

                    {status === 'pending' ? (
                      <div className="flex gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          icon={Check}
                          loading={reviewing === approveKey}
                          disabled={busy}
                          onClick={() => review(item, 'approved')}
                          className="flex-1"
                        >
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          icon={X}
                          disabled={busy}
                          onClick={() => setRejectTarget(item)}
                          className="flex-1 text-red-600 hover:border-red-200 hover:bg-red-50"
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <a
                          href={assetUrl(photo.url)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline btn-sm flex-1"
                        >
                          <ExternalLink size={14} /> View full
                        </a>
                        <Button
                          variant="danger"
                          size="sm"
                          icon={X}
                          loading={reviewing === rejectKey}
                          disabled={busy}
                          onClick={() => setRejectTarget(item)}
                        >
                          Remove
                        </Button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <AdminPagination meta={meta} onPageChange={setPage} loading={loading} noun="photos" />
        </>
      ) : (
        <div className="card">
          <EmptyState
            icon={empty.icon}
            tone={empty.tone}
            title={empty.title}
            description={empty.description}
            action={
              status !== 'pending' ? (
                <Button variant="outline" onClick={() => setStatus('pending')}>
                  Back to pending queue
                </Button>
              ) : (
                <Button variant="outline" icon={RefreshCw} onClick={loadPhotos} loading={loading}>
                  Check again
                </Button>
              )
            }
          />
        </div>
      )}

      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-ink/[0.06] bg-white px-4 py-3.5 shadow-card sm:flex-row">
        <p className={cn('text-[10px] leading-relaxed text-ink/40')}>
          Rejected images are deleted from local storage. In production, photo review should remain mandatory before an
          image is displayed publicly.
        </p>
        <Button variant="outline" size="sm" onClick={loadQueueCount} icon={RefreshCw}>
          Refresh count
        </Button>
      </div>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={confirmReject}
        loading={rejecting}
        title="Reject and remove this photo?"
        description="The image will be deleted from storage immediately. The member will be notified and can upload a replacement."
        confirmLabel="Reject photo"
      >
        {rejectTarget ? (
          <div className="flex items-center gap-3 rounded-2xl bg-mist p-2.5">
            <span className="h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-ink/5">
              <img
                src={assetUrl(rejectTarget.photo.url)}
                alt="Photo pending rejection"
                className="h-full w-full object-cover"
              />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-bold text-ink">
                {`${rejectTarget.firstName || ''} ${rejectTarget.lastName || ''}`.trim() || 'Member'}
              </p>
              <p className="text-[9px] text-ink/40">{formatPhoneDisplay(rejectTarget.phone)}</p>
              <p className="mt-0.5 text-[9px] text-ink/30">This action cannot be undone.</p>
            </div>
          </div>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
