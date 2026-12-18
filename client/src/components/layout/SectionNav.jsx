import { NavLink } from 'react-router-dom';
import { useAppData } from '../../context/AppDataContext';
import { navBadgeCount } from './navigation';
import { cn } from '../../utils/cn';

export default function SectionNav({ items, label = 'Section navigation', className }) {
  const { counts } = useAppData();

  return (
    <nav
      aria-label={label}
      className={cn(
        'no-scrollbar flex items-center gap-1 overflow-x-auto rounded-full border border-ink/[0.07] bg-white p-1 shadow-sm',
        className
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const badge = navBadgeCount(item, counts);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={Boolean(item.end)}
            className={({ isActive }) =>
              cn(
                'flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition',
                isActive ? 'bg-ink text-white shadow-sm' : 'text-ink/50 hover:bg-ink/[0.035] hover:text-ink'
              )
            }
          >
            {({ isActive }) => (
              <>
                {Icon ? <Icon size={14} /> : null}
                {item.label}
                {badge > 0 ? (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none',
                      isActive ? 'bg-white/15 text-white' : 'bg-ink/[0.06] text-ink/50'
                    )}
                  >
                    {badge > 99 ? '99+' : badge}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
