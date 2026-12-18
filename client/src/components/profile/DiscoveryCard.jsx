import { Info, MapPin, Sparkles, Zap } from 'lucide-react';
import { assetUrl } from '../../api/client';
import { getInitials } from '../../utils/format';
import { cn } from '../../utils/cn';
import { PlanBadge, VerifiedBadge } from '../ui/Badge';

export default function DiscoveryCard({ profile, onOpen, interactive = true, className }) {
  if (!profile) return null;
  const photo = profile.photo || profile.photos?.[0]?.url;
  const name = profile.firstName || 'EKORA member';
  const location = [profile.city, profile.state].filter(Boolean).join(', ');
  const compatibility = profile.compatibility;
  const score = compatibility?.score;
  const hasScore = typeof score === 'number';

  return (
    <article
      className={cn(
        'relative h-full w-full overflow-hidden rounded-[30px] border border-white/60 bg-ink shadow-soft',
        className
      )}
    >
      <button
        type="button"
        onClick={() => onOpen?.(profile)}
        tabIndex={interactive ? 0 : -1}
        aria-label={`Open ${name}'s full profile`}
        className="group absolute inset-0 h-full w-full overflow-hidden text-left"
      >
        {photo ? (
          <img
            src={assetUrl(photo)}
            alt={`${name}'s profile`}
            className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.025]"
            draggable={false}
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-ink-700 via-ink to-ink-950 font-display text-6xl text-white/35">
            {getInitials(name)}
          </span>
        )}

        <span className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-ink/75 via-ink/25 to-transparent" />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-ink via-ink/75 to-transparent" />

        <span className="absolute left-3 top-3 flex max-w-[76%] flex-wrap items-center gap-1.5">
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
          {profile.verification?.status === 'verified' ? <VerifiedBadge size="sm" showLabel /> : null}
        </span>

        {profile.membershipTier ? (
          <span className="absolute right-3 top-3">
            <PlanBadge tier={profile.membershipTier} size="sm" />
          </span>
        ) : null}

        <span className="absolute inset-x-0 bottom-0 block p-5">
          {compatibility ? (
            <span className="mb-3 flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur">
                <Sparkles size={12} className="shrink-0 text-gold-300" />
                <span className="truncate">{compatibility.label || 'Worth exploring'}</span>
              </span>
              {hasScore ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-extrabold text-ink shadow-sm">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: score >= 85 ? '#C89B3C' : '#2457C5' }}
                  />
                  {score}%
                  <span className="text-[8px] font-bold uppercase tracking-wide text-ink/40">match</span>
                </span>
              ) : null}
            </span>
          ) : null}

          <span className="flex items-end justify-between gap-3">
            <span className="block min-w-0">
              <span className="flex items-baseline gap-2">
                <span className="truncate font-display text-[30px] font-semibold leading-none text-white text-shadow">
                  {name}
                </span>
                {profile.age ? (
                  <span className="font-display text-2xl font-medium text-white/75">{profile.age}</span>
                ) : null}
              </span>
              <span className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-white/75">
                <MapPin size={12} className="shrink-0 text-gold-300" />
                <span className="truncate">{location || 'Location private'}</span>
              </span>
              {profile.occupation ? (
                <span className="mt-1 block truncate text-[10px] font-medium text-white/50">
                  {profile.occupation}
                </span>
              ) : null}
            </span>
            <span className="mb-0.5 inline-flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-wide text-white/80 backdrop-blur">
              <Info size={11} /> Profile
            </span>
          </span>

          {profile.bio ? (
            <span className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-white/55">
              {profile.bio}
            </span>
          ) : null}
        </span>
      </button>
    </article>
  );
}
