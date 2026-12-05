import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Church,
  Flag,
  GraduationCap,
  Heart,
  HeartHandshake,
  MapPin,
  MessageCircle,
  Ruler,
  Shield,
  ShieldOff,
  Sparkles,
  Star,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { VerifiedBadge, PlanBadge } from '../ui/Badge';
import { StaticChip } from '../ui/Chips';
import { Skeleton } from '../ui/Skeleton';
import CompatibilityRing from './CompatibilityRing';
import { profileApi } from '../../api';
import { assetUrl } from '../../api/client';
import {
  educationLabel,
  genderLabel,
  intentionLabel,
  LIFESTYLE_LABELS,
  LIFESTYLE_QUESTIONS,
  maritalLabel,
  religionLabel,
} from '../../constants';
import { formatRelative, getInitials, memberSince } from '../../utils/format';
import { apiErrorMessage } from '../../utils/errors';
import { cn } from '../../utils/cn';

export default function ProfileDetailsModal({
  open,
  onClose,
  profile,
  onLike,
  onPass,
  onSuperLike,
  onMessage,
  onReport,
  onBlock,
  showActions = true,
  allowSuperLike = true,
  busy = '',
  disabled = false,
  hideSafety = false,
}) {
  const [detailed, setDetailed] = useState(null);
  const [viewerAction, setViewerAction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);

  const display = detailed || profile;
  const photos = display?.photos?.length ? display.photos : display?.photo ? [{ url: display.photo, id: 'primary' }] : [];
  const currentPhoto = photos[photoIndex] || photos[0];

  useEffect(() => {
    if (!open) return;
    setPhotoIndex(0);
    setDetailed(null);
    setViewerAction(null);
  }, [open, profile?.userId]);

  useEffect(() => {
    if (!open || !profile?.userId) return undefined;
    let active = true;
    setLoading(true);
    profileApi
      .member(profile.userId)
      .then((data) => {
        if (!active) return;
        if (data?.profile) setDetailed(data.profile);
        setViewerAction(data?.viewerAction || null);
      })
      .catch((error) => {
        if (!active) return;
        if (error?.response?.status !== 404) {
          toast.error(apiErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, profile?.userId]);

  const lifestyle = useMemo(() => {
    if (!display?.lifestyle) return [];
    return Object.entries(display.lifestyle)
      .filter(([, value]) => value)
      .map(([key, value]) => ({
        key,
        label: LIFESTYLE_QUESTIONS[key] || key,
        value: LIFESTYLE_LABELS[key]?.[value] || value,
      }));
  }, [display?.lifestyle]);

  if (!display) return null;

  const name = display.firstName || 'MMK member';
  const location = [display.city, display.state].filter(Boolean).join(', ');
  const verified = display.verification?.status === 'verified';
  const compatibility = display.compatibility;

  const goPhoto = (direction) => {
    if (!photos.length) return;
    setPhotoIndex((current) => (current + direction + photos.length) % photos.length);
  };

  const footer = (
    <div className="space-y-2.5">
      {showActions ? (
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="outline"
            icon={X}
            onClick={() => onPass?.(display)}
            disabled={disabled}
            className="px-3"
          >
            Pass
          </Button>
          <Button
            variant="primary"
            icon={Heart}
            onClick={() => onLike?.(display)}
            loading={busy === 'like'}
            disabled={disabled}
            className="px-3"
          >
            Like
          </Button>
          {allowSuperLike ? (
            <Button
              variant="gold"
              icon={Star}
              onClick={() => onSuperLike?.(display)}
              loading={busy === 'superlike'}
              disabled={disabled}
              className="px-3"
            >
              Super
            </Button>
          ) : (
            <div className="flex items-center justify-center rounded-full bg-mist px-3 text-[11px] font-semibold text-ink/40">
              {viewerAction === 'like' ? 'You liked them' : 'Say hello'}
            </div>
          )}
        </div>
      ) : onMessage ? (
        <Button icon={MessageCircle} onClick={() => onMessage?.(display)} className="w-full">
          Message {name}
        </Button>
      ) : null}

      {!hideSafety ? (
        <div className="flex items-center justify-center gap-5 text-[11px] font-bold text-ink/35">
          <button
            type="button"
            onClick={() => onReport?.(display)}
            className="inline-flex items-center gap-1.5 transition hover:text-red-600"
          >
            <Flag size={12} /> Report
          </button>
          <button
            type="button"
            onClick={() => onBlock?.(display)}
            className="inline-flex items-center gap-1.5 transition hover:text-red-600"
          >
            <ShieldOff size={12} /> Block
          </button>
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <Shield size={12} /> Phone private
          </span>
        </div>
      ) : null}
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={name}
      description={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {display.age ? <span>{display.age} years</span> : null}
          {location ? <span>· {location}</span> : null}
          {display.isOnline ? (
            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online now
            </span>
          ) : display.lastActiveAt ? (
            <span>· Active {formatRelative(display.lastActiveAt)}</span>
          ) : null}
          {loading ? <span className="text-[10px] font-bold uppercase tracking-wide text-ink/25">Refreshing…</span> : null}
        </span>
      }
      size="xl"
      footer={footer}
      bodyClassName="p-0"
    >
      <div className="grid gap-0 sm:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
        <div className="relative bg-ink">
          <div className="relative aspect-[4/5] w-full overflow-hidden">
            {currentPhoto ? (
              <img
                src={assetUrl(currentPhoto.url)}
                alt={`${name}'s profile`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full w-full place-items-center bg-gradient-to-br from-ink-700 to-ink-950 font-display text-6xl text-white/30">
                {getInitials(name)}
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/55 via-transparent to-ink/15" />

            <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
              {verified ? <VerifiedBadge size="sm" showLabel /> : null}
              {display.membershipTier ? <PlanBadge tier={display.membershipTier} size="sm" /> : null}
            </div>

            {photos.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => goPhoto(-1)}
                  className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-ink/45 text-white backdrop-blur transition hover:bg-ink/65"
                  aria-label="Previous photo"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => goPhoto(1)}
                  className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-ink/45 text-white backdrop-blur transition hover:bg-ink/65"
                  aria-label="Next photo"
                >
                  <ChevronRight size={18} />
                </button>
                <span className="absolute bottom-3 right-3 rounded-full bg-ink/55 px-2 py-1 text-[9px] font-bold text-white backdrop-blur">
                  {photoIndex + 1}/{photos.length}
                </span>
              </>
            ) : null}
          </div>

          {photos.length > 1 ? (
            <div className="no-scrollbar flex gap-2 overflow-x-auto p-3">
              {photos.map((photo, index) => (
                <button
                  key={photo.id || photo.url}
                  type="button"
                  onClick={() => setPhotoIndex(index)}
                  className={cn(
                    'h-14 w-12 shrink-0 overflow-hidden rounded-xl border-2 transition',
                    index === photoIndex ? 'border-gold-400' : 'border-transparent opacity-55 hover:opacity-90'
                  )}
                  aria-label={`View photo ${index + 1}`}
                >
                  <img src={assetUrl(photo.url)} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 px-4 pb-4 pt-1 text-[10px] font-semibold text-white/45">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={11} className="text-gold-300" />
              {display.compatibility?.label || 'Worth exploring'}
            </span>
            <span>Member since {memberSince(display.memberSince)}</span>
          </div>
        </div>

        <div className="space-y-6 px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {display.relationshipIntent ? (
              <StaticChip tone="gold" icon={HeartHandshake}>
                {intentionLabel(display.relationshipIntent)}
              </StaticChip>
            ) : null}
            {display.boosted ? (
              <StaticChip tone="royal" icon={Sparkles}>
                Boosted profile
              </StaticChip>
            ) : null}
            {display.verification?.status === 'pending' ? (
              <StaticChip tone="warning" icon={BadgeCheck}>
                Verification pending
              </StaticChip>
            ) : null}
          </div>

          {compatibility ? (
            <section className="rounded-2xl border border-royal-100 bg-royal-50/50 p-4">
              <div className="flex items-center gap-4">
                <CompatibilityRing score={compatibility.score} size={68} strokeWidth={5} />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-royal-600">
                    Compatibility guide
                  </p>
                  <p className="mt-1 font-display text-lg font-semibold leading-tight text-ink">
                    {compatibility.label}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink/50">{compatibility.reason}</p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {(compatibility.breakdown || []).map((item) => (
                  <div key={item.key}>
                    <div className="flex items-center justify-between text-[10px] font-semibold">
                      <span className="text-ink/55">{item.label}</span>
                      <span className="text-ink/35">
                        {item.earned}/{item.max}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white">
                      <div
                        className="h-full rounded-full bg-royal-500"
                        style={{ width: `${Math.round((item.earned / item.max) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-ink/35">{compatibility.disclaimer}</p>
            </section>
          ) : null}

          {display.bio ? (
            <section>
              <h3 className="font-display text-lg font-semibold text-ink">About {name}</h3>
              <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-ink/65">{display.bio}</p>
            </section>
          ) : null}

          <section>
            <h3 className="font-display text-lg font-semibold text-ink">The essentials</h3>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3.5">
              <Detail icon={UserRound} label="Gender" value={genderLabel(display.gender)} />
              <Detail icon={MapPin} label="Location" value={location} />
              <Detail icon={BriefcaseBusiness} label="Occupation" value={display.occupation} />
              <Detail icon={GraduationCap} label="Education" value={educationLabel(display.education)} />
              <Detail icon={Church} label="Faith" value={religionLabel(display.religion)} />
              <Detail icon={Users} label="Marital status" value={maritalLabel(display.maritalStatus)} />
              {display.heightCm ? <Detail icon={Ruler} label="Height" value={`${display.heightCm} cm`} /> : null}
              <Detail
                icon={Heart}
                label="Looking for"
                value={intentionLabel(display.relationshipIntent)}
              />
            </div>
          </section>

          {display.interests?.length ? (
            <section>
              <h3 className="font-display text-lg font-semibold text-ink">Interests</h3>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {display.interests.map((interest) => (
                  <StaticChip key={interest} tone={compatibility?.sharedInterests?.includes(interest) ? 'gold' : 'neutral'}>
                    {interest}
                  </StaticChip>
                ))}
              </div>
            </section>
          ) : null}

          {lifestyle.length ? (
            <section>
              <h3 className="font-display text-lg font-semibold text-ink">Lifestyle</h3>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {lifestyle.map((item) => (
                  <div key={item.key} className="rounded-xl bg-mist px-3 py-2.5">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-ink/35">{item.label}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-ink/70">{item.value}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <p className="rounded-2xl bg-gold-50/70 px-4 py-3 text-[10px] leading-relaxed text-gold-800/70">
            Meet in a public place, tell someone you trust, and never send money to someone you have not met.
            MMK will never display your phone number publicly.
          </p>
        </div>
      </div>
    </Modal>
  );
}

function Detail({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2">
      <Icon size={14} className="mt-0.5 shrink-0 text-gold-600" />
      <div className="min-w-0">
        <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink/35">{label}</p>
        <p className="mt-0.5 text-[12px] font-semibold text-ink/75">{value || '—'}</p>
      </div>
    </div>
  );
}
