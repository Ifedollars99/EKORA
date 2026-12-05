import { cn } from '../../utils/cn';

export default function InfoRow({ icon: Icon, label, value, className }) {
  return (
    <div className={cn('flex items-start gap-3', className)}>
      {Icon ? (
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-ink/[0.04] text-ink/45">
          <Icon size={15} />
        </span>
      ) : null}
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/35">{label}</p>
        <p className="mt-0.5 text-sm font-semibold text-ink/80">{value || '—'}</p>
      </div>
    </div>
  );
}
