import { forwardRef } from 'react';
import { motion } from 'framer-motion';
import { BadgeCheck, Heart, MapPin, Sparkles, Star, X, Zap } from 'lucide-react';
import { assetUrl } from '../../api/client';
import { getInitials } from '../../utils/format';
import { cn } from '../../utils/cn';
import CompatibilityRing from './CompatibilityRing';
import { PlanBadge, VerifiedBadge } from '../ui/Badge';

const DiscoveryCard = forwardRef(function DiscoveryCard(
  { profile, onOpen, onPass, onLike, onSuperLike, busy = '', disabled = false, className },
  ref
) {
  if (!profile) return null;
  const photo = profile.photo || profile.photos?.[0]?.url;
  const name = profile.firstName || 'MMK member';

  return (
    <motion.article
      ref={ref}
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-[26px] border border-ink/[0.06] bg-white shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-soft',
        className
      )}
    >
      <button
        type="button"
        onClick={() => onOpen?.(profile)}
        className="relative block aspect-[4/5] w-full overflow-hidden bg-gradient-to-br from-ink-700 via-ink to-ink-950 text-left"
        aria-label={`Open ${name}'s full profile`}
      >
        {photo ? (
          <img
            src={assetUrl(photo)}
            alt={`${name}'s profile`}
            className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.035]"
            loading="lazy"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center font-display text-5xl text-white/35">
            {getInitials(name)}
          </span>
        )}
        <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-transparent opacity-90" />

        <span className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          {profile.isOnline ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/95 px-2 py-1 text-[8px] font-bold uppercase tracking-wide text-white shadow-sm backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-white" /> Online
            </span>
          ) : null}
          {profile.boosted ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold-400 px-2 py-1 text-[8px] font-bold uppercase tracking-wide text-ink shadow-sm">
              <Zap size={9} /> Boosted
            </span>
          ) : null}
          {profile.verification?.status === 'verified' ? (
            <VerifiedBadge size="sm" showLabel />
          ) : null}
        </span>

        {profile.membershipTier ? (
          <span className="absolute right-3 top-3">
            <PlanBadge tier={profile.membershipTier} size="sm" />
          </span>
        ) : null}

        <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
          <span className="min-w-0">
            <span className="flex items-baseline gap-2">
              <span className="truncate font-display text-[26px] font-semibold leading-tight text-white text-shadow">
                {name}
              </span>
              {profile.age ? (
                <span className="font-display text-xl font-medium text-white/75">{profile.age}</span>
              ) : null}
            </span>
            <span className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-white/70">
              <MapPin size={11} className="shrink-0 text-gold-300" />
              <span className="truncate">
                {[profile.city, profile.state].filter(Boolean).join(', ')}
              </span>
            </span>
            {profile.occupation ? (
              <span className="mt-1.5 block truncate text-[10px] font-medium text-white/45">
                {profile.occupation}
              </span>
            ) : null}
          </span>
          {profile.compatibility?.score !== undefined ? (
            <CompatibilityRing score={profile.compatibility.score} size={56} strokeWidth={4} dark label="match" />
          ) : null}
        </span>
      </button>

      <div className="flex flex-1 flex-col gap-3 p-3.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <p className="min-w-0 truncate text-[11px] font-semibold text-ink/50">
            {profile.compatibility?.label || 'A new connection'}
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-royal-600">
            <Sparkles size={11} /> {profile.compatibility?.score ?? '—'}%
          </span>
        </div>

        <div className="mt-auto grid grid-cols-[1fr_1.35fr_1fr] gap-2">
          <button
            type="button"
            onClick={() => onPass?.(profile)}
            disabled={disabled}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-ink/10 bg-white text-[11px] font-bold text-ink/50 transition hover:border-ink/20 hover:bg-ink/[0.03] hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={`Pass on ${name}`}
          >
            <X size={16} /> Pass
          </button>
          <button
            type="button"
            onClick={() => onLike?.(profile)}
            disabled={disabled}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-royal-600 text-[11px] font-bold text-white shadow-[0_10px_24px_-12px_rgba(36,87,197,0.75)] transition hover:bg-royal-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={`Like ${name}`}
          >
            {busy === 'like' ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Heart size={16} />}
            Like
          </button>
          <button
            type="button"
            onClick={() => onSuperLike?.(profile)}
            disabled={disabled}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-gold-50 text-[11px] font-bold text-gold-700 transition hover:bg-gold-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={`Send a Super Like to ${name}`}
            title="Super Likes make you stand out"
          >
            {busy === 'superlike' ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-gold-600/30 border-t-gold-700" /> : <Star size={16} />}
            Super
          </button>
        </div>
      </div>
    </motion.article>
  );
});

export default DiscoveryCard;
