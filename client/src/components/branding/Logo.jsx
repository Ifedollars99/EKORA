import { cn } from '../../utils/cn';

export default function Logo({ variant = 'dark', compact = false, className, markClassName, wordmarkClassName }) {
  const isLight = variant === 'light';

  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <span
        className={cn(
          'relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl',
          isLight ? 'bg-white/10 ring-1 ring-white/15' : 'bg-ink',
          markClassName
        )}
      >
        <svg viewBox="0 0 44 44" className="h-7 w-7" aria-hidden="true">
          <circle cx="17" cy="22" r="10.2" fill="none" stroke="#C89B3C" strokeWidth="2.4" />
          <circle
            cx="27"
            cy="22"
            r="10.2"
            fill="none"
            stroke={isLight ? '#FFFFFF' : '#2457C5'}
            strokeWidth="2.4"
            opacity="0.85"
          />
          <path
            d="M22 19.4c1.2-2.2 4.4-1.4 4.4 1.1 0 2.2-2.7 3.9-4.4 5.3-1.7-1.4-4.4-3.1-4.4-5.3 0-2.5 3.2-3.3 4.4-1.1Z"
            fill="#C89B3C"
          />
        </svg>
      </span>
      {!compact ? (
        <span className={cn('min-w-0 leading-none', wordmarkClassName)}>
          <span
            className={cn(
              'block font-display text-[26px] font-semibold tracking-tight',
              isLight ? 'text-white' : 'text-ink'
            )}
          >
            EIM
          </span>
          <span
            className={cn(
              'mt-1 block text-[8px] font-extrabold uppercase leading-[1.35] tracking-[0.12em]',
              isLight ? 'text-gold-300' : 'text-gold-600'
            )}
          >
            <span className="block">EKORA International</span>
            <span className="block">Matchmaking</span>
          </span>
        </span>
      ) : null}
    </span>
  );
}
