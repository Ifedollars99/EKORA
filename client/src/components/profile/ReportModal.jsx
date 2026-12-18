import { useEffect, useState } from 'react';
import { Flag, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Textarea } from '../ui/Field';
import { REPORT_REASONS } from '../../constants';
import { reportsApi } from '../../api';
import { apiErrorMessage } from '../../utils/errors';
import { cn } from '../../utils/cn';

export default function ReportModal({
  open,
  onClose,
  profile,
  targetType = 'user',
  targetMessageId,
  photoId,
  onSubmitted,
}) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReason('');
    setDetails('');
    setSubmitting(false);
  }, [open, profile?.userId]);

  const submit = async () => {
    if (!reason) {
      toast.error('Choose a reason for your report.');
      return;
    }
    setSubmitting(true);
    try {
      await reportsApi.create({
        targetUser: profile?.userId,
        targetType,
        targetMessageId,
        photoId,
        reason,
        details,
      });
      toast.success('Report submitted. Our safety team will review it confidentially.');
      onSubmitted?.();
      onClose?.();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title="Report a concern"
      description={
        profile?.firstName
          ? `Tell us what happened with ${profile.firstName}. Reports are confidential and reviewed by the EKORA safety team.`
          : 'Reports are confidential and reviewed by the EKORA safety team.'
      }
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="danger" icon={Flag} loading={submitting} onClick={submit}>
            Submit report
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          {REPORT_REASONS.map((option) => (
            <label
              key={option.value}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition',
                reason === option.value
                  ? 'border-red-300 bg-red-50/70'
                  : 'border-ink/[0.07] bg-white hover:border-ink/15 hover:bg-mist/60'
              )}
            >
              <input
                type="radio"
                name="report-reason"
                value={option.value}
                checked={reason === option.value}
                onChange={() => setReason(option.value)}
                className="mt-1 h-4 w-4 accent-red-600"
              />
              <span className="min-w-0">
                <span className="block text-[13px] font-bold text-ink">{option.label}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-ink/45">{option.description}</span>
              </span>
            </label>
          ))}
        </div>

        <div>
          <label htmlFor="report-details" className="label">
            Anything else we should know? <span className="font-normal text-ink/35">(optional)</span>
          </label>
          <Textarea
            id="report-details"
            value={details}
            onChange={(event) => setDetails(event.target.value.slice(0, 1200))}
            placeholder="Add context that will help our team understand the situation."
            className="min-h-24"
          />
          <p className="hint text-right">{details.length}/1200</p>
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl bg-mist px-4 py-3">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-royal-600" />
          <p className="text-[11px] leading-relaxed text-ink/50">
            We may contact you for more information. The person you report is not told who reported them.
            If you feel unsafe, block them as well — blocking is always free.
          </p>
        </div>
      </div>
    </Modal>
  );
}
