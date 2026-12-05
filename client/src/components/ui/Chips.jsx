import { Check } from 'lucide-react';
import { cn } from '../../utils/cn';

export function ChipSelect({
  options,
  value,
  onChange,
  multiple = false,
  max,
  className,
  size = 'md',
}) {
  const selected = multiple ? (Array.isArray(value) ? value : []) : value;
  const isSelected = (optionValue) =>
    multiple ? selected.includes(optionValue) : selected === optionValue;

  const toggle = (optionValue) => {
    if (!multiple) {
      onChange?.(optionValue);
      return;
    }
    const current = selected;
    if (current.includes(optionValue)) {
      onChange?.(current.filter((item) => item !== optionValue));
      return;
    }
    if (max && current.length >= max) return;
    onChange?.([...current, optionValue]);
  };

  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {options.map((option) => {
        const active = isSelected(option.value);
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => toggle(option.value)}
            aria-pressed={active}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border font-semibold transition',
              size === 'sm' ? 'px-3 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs',
              active
                ? 'border-royal-600 bg-royal-600 text-white shadow-sm'
                : 'border-ink/10 bg-white text-ink/65 hover:border-royal/30 hover:text-ink'
            )}
          >
            {active ? <Check size={12} /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function StaticChip({ children, tone = 'neutral', className, icon: Icon }) {
  const tones = {
    neutral: 'bg-ink/[0.05] text-ink/60',
    royal: 'bg-royal-50 text-royal-700',
    gold: 'bg-gold-50 text-gold-700',
    success: 'bg-emerald-50 text-emerald-700',
    warning: 'bg-amber-50 text-amber-700',
    danger: 'bg-red-50 text-red-700',
    rose: 'bg-rose-50 text-rose-700',
  };
  return (
    <span className={cn('chip', tones[tone], className)}>
      {Icon ? <Icon size={12} /> : null}
      {children}
    </span>
  );
}
