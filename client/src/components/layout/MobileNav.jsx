import { NavLink } from 'react-router-dom';
import { useAppData } from '../../context/AppDataContext';
import { mobileNav } from './navigation';
import { cn } from '../../utils/cn';

export default function MobileNav() {
  const { counts } = useAppData();

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-ink/[0.07] bg-white/95 backdrop-blur-lg lg:hidden">
      <div className="mx-auto flex h-[62px] max-w-xl items-stretch justify-between px-1">
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const badge = item.badge ? counts[item.badge] : 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[9px] font-bold transition',
                  isActive ? 'text-royal-600' : 'text-ink/35'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <Icon size={20} strokeWidth={isActive ? 2.3 : 1.8} />
                    {badge > 0 ? (
                      <span className="absolute -right-2.5 -top-1.5 min-w-[16px] rounded-full bg-royal-600 px-1 text-center text-[8px] font-bold leading-4 text-white">
                        {badge > 9 ? '9+' : badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="max-w-full truncate">
                    {item.shortLabel || (item.label === 'My profile' ? 'Profile' : item.label)}
                  </span>
                  {isActive ? <span className="absolute bottom-1 h-1 w-1 rounded-full bg-gold-500" /> : null}
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
