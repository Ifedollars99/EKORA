import { cn } from '../../utils/cn';

const sizes = {
  sm: 'h-12 w-12 text-2xl rounded-xl',
  md: 'h-16 w-16 text-3xl rounded-2xl',
  lg: 'h-24 w-24 text-5xl rounded-3xl',
};

export default function GiftArtwork({ gift, size = 'md', animated = true, className }) {
  return (
    <span
      className={cn(
        'relative grid shrink-0 place-items-center bg-gradient-to-br from-gold-50 via-white to-royal-50 ring-1 ring-gold-500/15',
        sizes[size] || sizes.md,
        className
      )}
      aria-hidden
    >
      <span className={cn('drop-shadow-sm', animated && 'gift-float')}>{gift?.icon || '🎁'}</span>
      {gift?.category === 'premium' ? (
        <span className="absolute -right-1 -top-1 text-xs">✨</span>
      ) : null}
    </span>
  );
}
