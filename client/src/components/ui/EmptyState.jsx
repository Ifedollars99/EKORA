import { cn } from '../../utils/cn';

export default function EmptyState({ icon: Icon, title, description, action, secondaryAction, className, tone = 'gold' }) {
  const tones = {
    gold: 'bg-gold-50 text-gold-600',
    royal: 'bg-royal-50 text-royal-600',
    rose: 'bg-rose-50 text-rose-600',
    neutral: 'bg-ink/[0.05] text-ink/50',
  };
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      {Icon ? (
        <span className={cn('mb-5 grid h-16 w-16 place-items-center rounded-2xl', tones[tone])}>
          <Icon size={28} strokeWidth={1.7} />
        </span>
      ) : null}
      <h3 className="font-display text-xl font-semibold text-ink sm:text-2xl">{title}</h3>
      {description ? <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink/50">{description}</p> : null}
      {action || secondaryAction ? (
        <div className="mt-6 flex flex-col items-center gap-2 sm:flex-row">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
