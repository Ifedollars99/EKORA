import { Bell, ChevronDown, Coins, Crown, LogOut, Settings, ShieldCheck, UserRound, BookHeart, Shield } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../branding/Logo';
import Avatar from '../ui/Avatar';
import Dropdown, { DropdownItem } from '../ui/Dropdown';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { titleForPath } from './navigation';
import { cn } from '../../utils/cn';

export default function TopBar({ isHidden = false }) {
  const { user, logout } = useAuth();
  const { counts, setNotificationsOpen, wallet, coinMeta, walletLoading } = useAppData();
  const navigate = useNavigate();
  const location = useLocation();
  const title = titleForPath(location.pathname);
  const profile = user?.profile;
  const isFree = (user?.membership?.plan || 'free') === 'free';
  const isAdmin = user?.role === 'admin';
  const balance = Number(wallet?.balance || 0);
  const currencyName = coinMeta?.currencyName || 'coins';

  const handleSignOut = async () => {
    await logout();
    navigate('/auth', { replace: true });
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-30 border-b border-ink/[0.06] bg-cream/85 backdrop-blur-xl transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none lg:translate-y-0',
        isHidden && '-translate-y-full'
      )}
    >
      <div className="mx-auto flex h-[66px] w-full max-w-[1300px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/discover" className="lg:hidden" aria-label="EKORA home">
            <Logo compact markClassName="h-9 w-9 rounded-xl" />
          </Link>
          <div className="hidden min-w-0 lg:block">
            <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-ink/30">EKORA</p>
            <h1 className="truncate font-display text-lg font-semibold text-ink">{title}</h1>
          </div>
          <span className="truncate font-display text-lg font-semibold text-ink lg:hidden">{title}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {!isAdmin ? (
            <Link
              to="/wallet"
              className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/30 bg-white px-2.5 py-2 text-[11px] font-bold text-ink transition hover:border-gold-500/50 hover:bg-gold-50 sm:px-3.5"
              aria-label={`Coin wallet, ${balance} ${currencyName}`}
            >
              <Coins size={14} className="shrink-0 text-gold-600" />
              <span className="tabular-nums">{walletLoading && !wallet ? '–' : balance}</span>
              <span className="hidden text-[9px] font-semibold uppercase tracking-wide text-ink/35 sm:inline">
                {currencyName}
              </span>
            </Link>
          ) : null}

          {isFree && !isAdmin ? (
            <Link
              to="/membership"
              className="hidden items-center gap-1.5 rounded-full border border-gold-500/30 bg-gold-50 px-3.5 py-2 text-[11px] font-bold text-gold-700 transition hover:bg-gold-100 sm:inline-flex"
            >
              <Crown size={13} /> Go Gold
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink/55 transition hover:bg-ink/[0.05] hover:text-ink"
            aria-label={`Notifications${counts.notifications ? `, ${counts.notifications} unread` : ''}`}
          >
            <Bell size={19} />
            {counts.notifications > 0 ? (
              <span className="absolute right-1.5 top-1.5 min-w-[16px] rounded-full bg-royal-600 px-1 text-center text-[8px] font-bold leading-4 text-white ring-2 ring-cream">
                {counts.notifications > 9 ? '9+' : counts.notifications}
              </span>
            ) : null}
          </button>

          <Dropdown
            trigger={
              <button
                type="button"
                className="flex items-center gap-2 rounded-full border border-ink/[0.07] bg-white py-1 pl-1 pr-2 transition hover:border-ink/15"
                aria-label="Open account menu"
              >
                <Avatar src={profile?.photo} name={profile?.firstName} size="sm" online={profile?.isOnline} />
                <span className="hidden max-w-[110px] truncate text-xs font-bold text-ink sm:block">
                  {profile?.firstName || 'Member'}
                </span>
                <ChevronDown size={14} className="hidden text-ink/35 sm:block" />
              </button>
            }
            menuClassName="w-56"
          >
            <div className="px-3 py-2">
              <p className="text-xs font-bold text-ink">
                {profile?.firstName} {profile?.lastName}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-ink/40">{user?.phone}</p>
            </div>
            <div className="my-1 h-px bg-ink/[0.06]" />
            <DropdownItem icon={UserRound} onClick={() => navigate('/profile')}>
              My profile
            </DropdownItem>
            <DropdownItem icon={Settings} onClick={() => navigate('/settings')}>
              Settings
            </DropdownItem>
            <DropdownItem icon={Crown} tone="gold" onClick={() => navigate('/membership')}>
              Membership
            </DropdownItem>
            <DropdownItem icon={Coins} onClick={() => navigate('/wallet')}>
              Coin wallet
            </DropdownItem>
            <DropdownItem icon={ShieldCheck} onClick={() => navigate('/guidelines')}>
              Community guidelines
            </DropdownItem>
            {user?.role === 'admin' ? (
              <DropdownItem icon={Shield} onClick={() => navigate('/admin')}>
                Admin console
              </DropdownItem>
            ) : null}
            <div className="my-1 h-px bg-ink/[0.06]" />
            <DropdownItem icon={LogOut} tone="danger" onClick={handleSignOut}>
              Sign out
            </DropdownItem>
          </Dropdown>
        </div>
      </div>
    </header>
  );
}
