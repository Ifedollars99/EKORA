import { Link, useLocation } from 'react-router-dom';
import { useAppData } from '../../context/AppDataContext';
import { isSectionActive, mobileNav, parentNavBadgeCount } from './navigation';
import { cn } from '../../utils/cn';

export default function MobileNav({ isHidden = false }) {
  const { counts } = useAppData();
  const location = useLocation();

  return (
    <nav
      aria-hidden={isHidden || undefined}
      className={cn(
        'safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-ink/[0.07] bg-white/95 backdrop-blur-lg transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none lg:hidden',
        isHidden && 'translate-y-full'
      )}
    >
      <div className="mx-auto flex h-[62px] max-w-xl items-stretch justify-between px-1">
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const active = isSectionActive(item, location.pathname);
          const badge = parentNavBadgeCount(item, counts);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[9px] font-bold transition',
                active ? 'text-royal-600' : 'text-ink/35'
              )}
            >
              <span className="relative">
                <Icon size={20} strokeWidth={active ? 2.3 : 1.8} />
                {badge > 0 ? (
                  <span className="absolute -right-2.5 -top-1.5 min-w-[16px] rounded-full bg-royal-600 px-1 text-center text-[8px] font-bold leading-4 text-white">
                    {badge > 9 ? '9+' : badge}
                  </span>
                ) : null}
              </span>
              <span className="max-w-full truncate">
                {item.shortLabel || (item.label === 'My profile' ? 'Profile' : item.label)}
              </span>
              {active ? <span className="absolute bottom-1 h-1 w-1 rounded-full bg-gold-500" /> : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
