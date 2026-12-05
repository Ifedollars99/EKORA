import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

const variants = {
  primary: 'btn-primary',
  gold: 'btn-gold',
  outline: 'btn-outline',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  soft: 'btn bg-royal-50 px-5 py-3 text-royal-700 hover:bg-royal-100 active:scale-[0.98]',
  dark: 'btn bg-ink px-5 py-3 text-white hover:bg-ink-800 active:scale-[0.98]',
};

const sizes = {
  sm: 'btn-sm',
  md: '',
  lg: 'btn-lg',
  icon: 'h-10 w-10 p-0',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon: Icon,
  iconRight: IconRight,
  className,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(variants[variant] || variants.primary, sizes[size], className)}
      {...props}
    >
      {loading ? <Loader2 size={17} className="animate-spin" /> : Icon ? <Icon size={17} /> : null}
      {children}
      {IconRight && !loading ? <IconRight size={17} /> : null}
    </button>
  );
}
