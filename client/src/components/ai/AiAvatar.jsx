import { Sparkles } from 'lucide-react';
import { cn } from '../../utils/cn';

const sizeMap = {
  sm: { box: 'h-9 w-9', icon: 15 },
  md: { box: 'h-11 w-11', icon: 18 },
  lg: { box: 'h-14 w-14', icon: 22 },
  xl: { box: 'h-20 w-20', icon: 30 },
};

export default function AiAvatar({ size = 'md', online = true, className, iconClassName }) {
  const preset = sizeMap[size] || sizeMap.md;
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <span
        className={cn(
          'relative inline-flex items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-royal-500 via-royal-600 to-gold-500 text-white shadow-sm ring-1 ring-white/60',
          preset.box
        )}
      >
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_28%_22%,rgba(255,255,255,0.5),transparent_55%)]" />
        <Sparkles size={preset.icon} className={cn('relative drop-shadow-sm', iconClassName)} strokeWidth={2.2} />
      </span>
      {online ? (
        <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center">
          <span className="absolute h-3.5 w-3.5 animate-ping rounded-full bg-emerald-400/60" />
          <span className="relative h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
        </span>
      ) : null}
    </span>
  );
}
