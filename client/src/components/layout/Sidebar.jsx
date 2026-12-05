import { Crown, LogOut, Sparkles } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import Logo from '../branding/Logo';
import Avatar from '../ui/Avatar';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { memberNav } from './navigation';
import { formatDate } from '../../utils/format';
import { cn } from '../../utils/cn';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { counts } = useAppData();
  const navigate = useNavigate();
  const plan = user?.membership?.plan || 'free';
  const profile = user?.profile;

  const handleSignOut = async () => {
    await logout();
    navigate('/auth', { replace: true });
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] flex-col border-r border-ink/[0.06] bg-white lg:flex">
      <div className="px-6 pb-4 pt-6">
        <Link to="/discover" aria-label="MMK Matchmaking home">
          <Logo />
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2">
        <p className="px-3 pb-2 text-[9px] font-bold uppercase tracking-[0.22em] text-ink/30">Your MMK</p>
        <div className="space-y-1">
          {memberNav.map((item) => {
            const Icon = item.icon;
            const badge = item.badge ? counts[item.badge] : 0;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[13px] font-semibold transition',
                    isActive
                      ? 'bg-royal-50 text-royal-700'
                      : 'text-ink/55 hover:bg-ink/[0.035] hover:text-ink'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'grid h-8 w-8 place-items-center rounded-xl transition',
                        isActive ? 'bg-white text-royal-600 shadow-sm' : 'text-ink/40 group-hover:text-ink/70'
                      )}
                    >
                      <Icon size={17} strokeWidth={isActive ? 2.2 : 1.9} />
                    </span>
                    <span className="flex-1">{item.label}</span>
                    {badge > 0 ? (
                      <span className="min-w-5 rounded-full bg-royal-600 px-1.5 py-0.5 text-center text-[9px] font-bold text-white">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    ) : isActive ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
                    ) : null}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>

        <div className="mt-6 rounded-3xl bg-gradient-to-br from-ink to-ink-800 p-4 text-white">
          <div className="flex items-center justify-between">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-gold-300">
              {plan === 'free' ? <Sparkles size={17} /> : <Crown size={17} />}
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/65">
              {plan === 'free' ? 'Free plan' : `${plan} member`}
            </span>
          </div>
          <p className="mt-3 font-display text-lg font-semibold leading-snug">
            {plan === 'free' ? 'Go further with MMK Gold' : 'Your membership is active'}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-white/50">
            {plan === 'free'
              ? 'More Super Likes, monthly boosts and priority discovery.'
              : plan === 'gold'
                ? `${counts.superLikesRemaining} Super Likes left today.`
                : `Premium visibility and ${counts.superLikesRemaining} Super Likes today.`}
          </p>
          <Link
            to="/membership"
            className="mt-3 inline-flex w-full items-center justify-center rounded-full bg-gold-500 px-3 py-2 text-[11px] font-bold text-ink transition hover:bg-gold-400"
          >
            {plan === 'free' ? 'Explore membership' : 'Manage membership'}
          </Link>
          {plan !== 'free' && user?.membership?.expiresAt ? (
            <p className="mt-2 text-center text-[9px] font-medium text-white/35">
              Renews {formatDate(user.membership.expiresAt)}
            </p>
          ) : null}
        </div>
      </nav>

      <div className="border-t border-ink/[0.06] p-3">
        <div className="flex items-center gap-2.5 rounded-2xl p-2">
          <Link to="/profile" className="min-w-0 flex-1">
            <span className="flex items-center gap-2.5">
              <Avatar src={profile?.photo} name={profile?.firstName} size="sm" online={profile?.isOnline} />
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-ink">
                  {profile?.firstName} {profile?.lastName ? `${profile.lastName.charAt(0)}.` : ''}
                </span>
                <span className="block truncate text-[10px] text-ink/40">{profile?.city || user?.phone}</span>
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="icon-btn h-9 w-9 text-ink/35 hover:text-red-600"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}
