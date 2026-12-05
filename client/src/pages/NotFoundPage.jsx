import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, HeartHandshake, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import Logo from '../components/branding/Logo';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';

const memberLinks = [
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/matches', label: 'Matches', icon: HeartHandshake },
  { to: '/messages', label: 'Messages', icon: MessageCircle },
  { to: '/guidelines', label: 'Community guidelines', icon: ShieldCheck },
];

export default function NotFoundPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const home = !user ? '/auth' : user.role === 'admin' ? '/admin' : '/discover';

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate(home, { replace: true });
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-cream">
      <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-gold-200/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-royal-100/50 blur-3xl" />

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-6 sm:px-6 lg:px-8">
        <Link to={home} aria-label="MMK Matchmaking home">
          <Logo />
        </Link>
        <span className="hidden items-center gap-1.5 rounded-full border border-ink/10 bg-white/70 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-ink/40 backdrop-blur sm:inline-flex">
          <ShieldCheck size={11} className="text-emerald-600" /> A safe place to start again
        </span>
      </header>

      <main className="relative mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:px-8 lg:pb-24">
        <div>
          <p className="eyebrow">Page not found</p>
          <div className="mt-3 flex items-center gap-4">
            <span className="font-display text-[96px] font-semibold leading-none tracking-tighter text-ink sm:text-[132px]">
              4
            </span>
            <span className="relative grid h-20 w-20 shrink-0 place-items-center rounded-full border-[6px] border-gold-500/70 sm:h-24 sm:w-24">
              <span className="absolute inset-2 rounded-full border-[5px] border-royal-600/70" />
              <Sparkles size={26} className="relative text-gold-600" />
            </span>
            <span className="font-display text-[96px] font-semibold leading-none tracking-tighter text-ink sm:text-[132px]">
              4
            </span>
          </div>
          <h1 className="mt-4 max-w-xl font-display text-3xl font-semibold leading-tight text-ink sm:text-[42px]">
            This page has left the conversation.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink/50">
            The link may be incomplete, the page may have moved, or it was never meant to be shared. Your account and
            your matches are exactly where you left them.
          </p>

          <div className="mt-7 flex flex-col gap-2 sm:flex-row">
            <Button variant="primary" icon={Compass} onClick={() => navigate(home, { replace: true })}>
              {user ? (user.role === 'admin' ? 'Back to admin console' : 'Back to discover') : 'Back to sign in'}
            </Button>
            <Button variant="outline" icon={ArrowLeft} onClick={goBack}>
              Go back
            </Button>
          </div>

          {user && user.role !== 'admin' ? (
            <div className="mt-8">
              <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-ink/30">Popular places</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {memberLinks.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-3.5 py-2 text-[11px] font-bold text-ink/60 shadow-sm transition hover:border-royal/30 hover:text-royal-700"
                  >
                    <link.icon size={13} /> {link.label}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="relative mx-auto w-full max-w-md lg:mx-0 lg:justify-self-end">
          <div className="animate-float rounded-[36px] border border-ink/[0.06] bg-white p-2 shadow-soft">
            <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-ink via-ink-800 to-royal-950 p-6 text-white sm:p-8">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold-400/20 blur-2xl" />
              <div className="relative">
                <div className="flex items-center gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-400/15 text-gold-300">
                    <HeartHandshake size={17} />
                  </span>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/35">While you are here</p>
                    <p className="text-xs font-bold text-white">A gentle reminder</p>
                  </div>
                </div>
                <div className="mt-6 space-y-4">
                  {[
                    {
                      title: 'Real people only',
                      body: 'Every member verifies a Nigerian phone number before joining. Your number is never public.',
                    },
                    {
                      title: 'Move at your pace',
                      body: 'A match is a beginning, not an obligation. You can unmatch, block or report at any time.',
                    },
                    {
                      title: 'Safety is never premium',
                      body: 'Blocking, reporting, privacy controls and moderation are included on every plan.',
                    },
                  ].map((item, index) => (
                    <div key={item.title} className="flex gap-3">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-gold-400/25 bg-gold-400/10 text-[9px] font-bold text-gold-300">
                        {index + 1}
                      </span>
                      <div>
                        <p className="text-[11px] font-bold text-white/85">{item.title}</p>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-white/40">{item.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-3">
                  <div>
                    <p className="text-[10px] font-bold text-white/75">MMK Matchmaking</p>
                    <p className="text-[9px] text-white/35">Intentional Nigerian dating</p>
                  </div>
                  <span className="rounded-full bg-gold-500 px-2.5 py-1 text-[8px] font-bold uppercase tracking-wider text-ink">
                    Est. 2026
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative mx-auto w-full max-w-6xl px-4 pb-8 text-center sm:px-6 lg:px-8">
        <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-ink/25">
          MMK Matchmaking · Made for meaningful connection in Nigeria
        </p>
      </footer>
    </div>
  );
}
