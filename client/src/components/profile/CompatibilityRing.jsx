import { cn } from '../../utils/cn';

export default function CompatibilityRing({ score = 0, size = 64, strokeWidth = 5, label, className, dark = false }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(100, Number(score) || 0));
  const offset = circumference - (progress / 100) * circumference;
  const color = progress >= 85 ? '#C89B3C' : progress >= 70 ? '#2457C5' : progress >= 55 ? '#3B8C7A' : '#9BAFCB';

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={dark ? 'rgba(255,255,255,0.18)' : 'rgba(11,27,51,0.08)'}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span
          className={cn('font-display font-semibold', dark ? 'text-white' : 'text-ink')}
          style={{ fontSize: Math.max(12, size / 3.5) }}
        >
          {progress}
        </span>
        {label ? (
          <span className={cn('mt-0.5 text-[8px] font-bold uppercase tracking-wider', dark ? 'text-white/60' : 'text-ink/40')}>
            {label}
          </span>
        ) : null}
      </span>
    </div>
  );
}

export function CompatibilityPill({ compatibility, className, dark = false }) {
  if (!compatibility?.score && compatibility?.score !== 0) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide backdrop-blur',
        dark ? 'bg-white/15 text-white' : 'bg-white/90 text-ink shadow-sm',
        className
      )}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: compatibility.score >= 85 ? '#C89B3C' : '#2457C5' }}
      />
      {compatibility.score}% compatible
    </span>
  );
}
