import { cn } from '../../utils/cn';

export default function Tabs({ tabs, value, onChange, className, size = 'md' }) {
  return (
    <div
      role="tablist"
      className={cn(
        'no-scrollbar flex items-center gap-1 overflow-x-auto rounded-full border border-ink/[0.07] bg-white p-1 shadow-sm',
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              'relative flex shrink-0 items-center gap-2 rounded-full font-semibold transition',
              size === 'sm' ? 'px-3.5 py-2 text-xs' : 'px-4 py-2.5 text-[13px]',
              active ? 'bg-ink text-white shadow-sm' : 'text-ink/50 hover:text-ink'
            )}
          >
            {tab.icon ? <tab.icon size={14} /> : null}
            {tab.label}
            {tab.count !== undefined ? (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[9px] font-bold',
                  active ? 'bg-white/15 text-white' : 'bg-ink/[0.06] text-ink/50'
                )}
              >
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
