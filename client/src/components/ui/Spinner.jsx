import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export default function Spinner({ size = 20, className }) {
  return <Loader2 size={size} className={cn('animate-spin text-royal-600', className)} />;
}

export function PageLoader({ label = 'Loading EKORA' }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-ink shadow-soft">
        <Loader2 size={24} className="animate-spin text-gold-400" />
      </span>
      <p className="text-sm font-semibold text-ink/45">{label}…</p>
    </div>
  );
}
