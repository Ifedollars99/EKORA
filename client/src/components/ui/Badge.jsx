import { BadgeCheck, Crown, Sparkles } from 'lucide-react';
import { cn } from '../../utils/cn';

const tones = {
  neutral: 'bg-ink/[0.06] text-ink/60',
  royal: 'bg-royal-50 text-royal-700',
  gold: 'bg-gold-50 text-gold-700',
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-red-50 text-red-700',
  rose: 'bg-rose-50 text-rose-700',
  white: 'bg-white/90 text-ink shadow-sm backdrop-blur',
};

const sizes = {
  sm: 'px-2 py-0.5 text-[10px]',
  md: 'px-2.5 py-1 text-[11px]',
};

export default function Badge({ children, tone = 'neutral', size = 'md', className, icon: Icon, dot = false }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-bold uppercase tracking-wide',
        tones[tone] || tones.neutral,
        sizes[size],
        className
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {Icon ? <Icon size={11} /> : null}
      {children}
    </span>
  );
}

export function VerifiedBadge({ size = 'md', showLabel = false, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-royal-600 font-bold uppercase tracking-wide text-white',
        size === 'sm' ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]',
        className
      )}
      title="Phone and identity verified by EKORA"
    >
      <BadgeCheck size={size === 'sm' ? 11 : 13} />
      {showLabel ? 'Verified' : null}
    </span>
  );
}

export function PlanBadge({ tier, size = 'md', className }) {
  if (!tier) return null;
  const isPremium = tier === 'premium';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-bold uppercase tracking-wide',
        isPremium ? 'bg-ink text-gold-300' : 'bg-gradient-to-r from-gold-500 to-gold-400 text-ink',
        size === 'sm' ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]',
        className
      )}
    >
      {isPremium ? <Sparkles size={11} /> : <Crown size={11} />}
      {isPremium ? 'Premium' : 'Gold'}
    </span>
  );
}
