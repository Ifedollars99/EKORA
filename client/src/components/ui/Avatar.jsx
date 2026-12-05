import { assetUrl } from '../../api/client';
import { getInitials } from '../../utils/format';
import { cn } from '../../utils/cn';

const sizeMap = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-xl',
  '2xl': 'h-28 w-28 text-2xl',
  '3xl': 'h-36 w-36 text-3xl',
};

export default function Avatar({
  src,
  name = '',
  size = 'md',
  online = false,
  ring = false,
  className,
  imgClassName,
}) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <span
        className={cn(
          'relative inline-flex items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-royal-600 to-ink text-white',
          typeof size === 'number' ? '' : sizeMap[size] || sizeMap.md,
          ring && 'ring-2 ring-white ring-offset-2 ring-offset-cream',
          'font-bold uppercase tracking-wide'
        )}
        style={typeof size === 'number' ? { width: size, height: size, fontSize: Math.max(10, size / 3.2) } : undefined}
      >
        {src ? (
          <img
            src={assetUrl(src)}
            alt={name ? `${name}'s profile photo` : 'Profile photo'}
            className={cn('h-full w-full object-cover', imgClassName)}
            loading="lazy"
          />
        ) : (
          <span aria-hidden="true">{getInitials(name) || 'M'}</span>
        )}
      </span>
      {online ? (
        <span
          className="absolute bottom-0 right-0 block h-3 w-3 rounded-full border-2 border-white bg-emerald-500"
          aria-label="Online now"
        />
      ) : null}
    </span>
  );
}
