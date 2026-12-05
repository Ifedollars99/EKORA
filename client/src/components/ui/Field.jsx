import { forwardRef } from 'react';
import { AlertCircle, ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';

export function Field({ label, htmlFor, error, hint, required, children, className }) {
  return (
    <div className={cn('min-w-0', className)}>
      {label ? (
        <label htmlFor={htmlFor} className="label">
          {label}
          {required ? <span className="ml-0.5 text-gold-600">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="error-text">
          <AlertCircle size={13} className="mt-px shrink-0" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="hint">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef(function Input(
  { className, error, leftIcon: LeftIcon, rightSlot, ...props },
  ref
) {
  return (
    <div className="relative">
      {LeftIcon ? (
        <LeftIcon
          size={17}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/35"
        />
      ) : null}
      <input
        ref={ref}
        className={cn('field', LeftIcon && 'pl-11', rightSlot && 'pr-24', error && 'field-error', className)}
        {...props}
      />
      {rightSlot ? <div className="absolute right-2 top-1/2 -translate-y-1/2">{rightSlot}</div> : null}
    </div>
  );
});

export const Select = forwardRef(function Select({ className, error, children, ...props }, ref) {
  return (
    <div className="relative">
      <select
        ref={ref}
        className={cn('field appearance-none pr-10', error && 'field-error', className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink/40"
      />
    </div>
  );
});

export const Textarea = forwardRef(function Textarea({ className, error, ...props }, ref) {
  return <textarea ref={ref} className={cn('field min-h-28 resize-y', error && 'field-error', className)} {...props} />;
});
