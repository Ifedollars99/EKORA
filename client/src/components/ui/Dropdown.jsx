import { cloneElement, useEffect, useRef, useState } from 'react';
import { cn } from '../../utils/cn';

export default function Dropdown({ trigger, children, align = 'right', className, menuClassName }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const triggerNode = cloneElement(trigger, {
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    onClick: (event) => {
      event?.stopPropagation?.();
      trigger.props.onClick?.(event);
      setOpen((current) => !current);
    },
  });

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      {triggerNode}
      {open ? (
        <div
          role="menu"
          className={cn(
            'absolute z-50 mt-2 min-w-[190px] overflow-hidden rounded-2xl border border-ink/10 bg-white p-1.5 shadow-soft',
            align === 'right' ? 'right-0' : 'left-0',
            menuClassName
          )}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function DropdownItem({ children, icon: Icon, onClick, tone = 'default', disabled = false }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition disabled:opacity-40',
        tone === 'danger'
          ? 'text-red-600 hover:bg-red-50'
          : tone === 'gold'
            ? 'text-gold-700 hover:bg-gold-50'
            : 'text-ink/70 hover:bg-ink/[0.04] hover:text-ink'
      )}
    >
      {Icon ? <Icon size={15} /> : null}
      {children}
    </button>
  );
}
