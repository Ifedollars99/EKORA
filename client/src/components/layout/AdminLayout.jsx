import { Flag, Gift, Images, LayoutDashboard, LogOut, ShieldCheck, Users } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../branding/Logo';
import Avatar from '../ui/Avatar';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../utils/cn';

const adminNav = [
  { to: '/admin', label: 'Overview', mobileLabel: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Members', mobileLabel: 'Members', icon: Users },
  { to: '/admin/reports', label: 'Reports', mobileLabel: 'Reports', icon: Flag },
  { to: '/admin/photos', label: 'Photo review', mobileLabel: 'Photos', icon: Images },
  { to: '/admin/gifts', label: 'Gift catalogue', mobileLabel: 'Gifts', icon: Gift },
];

const titles = {
  '/admin': 'Trust & safety overview',
  '/admin/users': 'Member directory',
  '/admin/reports': 'Safety reports',
  '/admin/photos': 'Photo review queue',
  '/admin/gifts': 'Gift catalogue',
};

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const title = titles[location.pathname] || 'Admin console';

  const handleSignOut = async () => {
    await logout();
    navigate('/auth', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-mist">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col bg-ink text-white lg:flex">
        <div className="px-6 pb-5 pt-6">
          <Link to="/admin">
            <Logo variant="light" />
          </Link>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-gold-400/25 bg-gold-400/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-gold-300">
            <ShieldCheck size={11} /> Admin console
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-3">
          <p className="px-3 pb-2 text-[9px] font-bold uppercase tracking-[0.22em] text-white/25">Trust & safety</p>
          {adminNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[13px] font-semibold transition',
                    isActive ? 'bg-white/10 text-white' : 'text-white/45 hover:bg-white/[0.05] hover:text-white/80'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'grid h-8 w-8 place-items-center rounded-xl',
                        isActive ? 'bg-gold-400/15 text-gold-300' : 'text-white/30 group-hover:text-white/60'
                      )}
                    >
                      <Icon size={17} />
                    </span>
                    {item.label}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-2.5">
            <Avatar name="Admin" size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">EKORA Administrator</p>
              <p className="truncate text-[10px] text-white/35">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="grid h-9 w-9 place-items-center rounded-full text-white/35 transition hover:bg-white/10 hover:text-white"
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-30 border-b border-ink/[0.06] bg-white/90 backdrop-blur-xl">
          <div className="mx-auto flex min-h-[66px] max-w-[1400px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Link to="/admin" className="lg:hidden" aria-label="EKORA admin home">
                <Logo compact markClassName="h-9 w-9 rounded-xl" />
              </Link>
              <div className="min-w-0">
                <p className="hidden text-[9px] font-bold uppercase tracking-[0.22em] text-ink/30 sm:block">
                  EKORA Trust & Safety
                </p>
                <h1 className="truncate font-display text-lg font-semibold text-ink sm:text-xl">{title}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 sm:inline-flex">
                Role-restricted access
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-3 py-2 text-[11px] font-bold text-ink/55 transition hover:text-red-600 lg:hidden"
              >
                <LogOut size={14} /> Sign out
              </button>
            </div>
          </div>
          <div className="grid grid-cols-5 gap-1 border-t border-ink/[0.04] px-2 py-2 lg:hidden">
            {adminNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[9px] font-bold transition',
                      isActive ? 'bg-ink text-white' : 'text-ink/45 hover:bg-ink/[0.05]'
                    )
                  }
                >
                  <Icon size={15} />
                  {item.mobileLabel}
                </NavLink>
              );
            })}
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
