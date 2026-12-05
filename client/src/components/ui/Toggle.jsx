import { cn } from '../../utils/cn';

export default function Toggle({ checked, onChange, label, description, disabled = false }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3', disabled && 'cursor-not-allowed opacity-60')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn(
          'relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors duration-200',
          checked ? 'bg-royal-600' : 'bg-ink/20'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
            checked ? 'translate-x-[22px]' : 'translate-x-0.5'
          )}
        />
      </button>
      {label || description ? (
        <span className="min-w-0">
          {label ? <span className="block text-sm font-semibold text-ink">{label}</span> : null}
          {description ? <span className="mt-0.5 block text-xs leading-relaxed text-ink/50">{description}</span> : null}
        </span>
      ) : null}
    </label>
  );
}
