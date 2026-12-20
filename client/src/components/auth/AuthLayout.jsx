import { HeartHandshake, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import Logo from '../branding/Logo';
import { assetUrl } from '../../api/client';

const trustPoints = [
  { icon: KeyRound, title: 'One-time verification codes', text: 'Every account starts with a one-time code. No email is sent while on-screen verification is active.' },
  { icon: HeartHandshake, title: 'Intentional by design', text: 'Profiles show what someone is actually looking for.' },
  { icon: ShieldCheck, title: 'Safety is never premium', text: 'Blocking, reporting and moderation are available to everyone.' },
];

export default function AuthLayout({ children }) {
  return (
    <div className="min-h-dvh bg-cream lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <div className="relative hidden overflow-hidden bg-ink px-10 py-9 text-white lg:flex lg:flex-col xl:px-16">
        <div className="absolute inset-0 bg-radial-gold" />
        <div className="grain absolute inset-0 opacity-[0.18]" />
        <div className="absolute -left-28 top-1/3 h-80 w-80 rounded-full border border-white/[0.06]" />
        <div className="absolute -left-16 top-1/3 h-56 w-56 rounded-full border border-gold-400/15" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full border border-white/[0.05]" />

        <div className="relative z-10">
          <Logo variant="light" />
        </div>

        <div className="relative z-10 mt-14 max-w-xl">
          <p className="eyebrow text-gold-300">Intentional connections, wherever you are</p>
          <h1 className="mt-4 font-display text-[52px] font-medium leading-[1.03] tracking-tight xl:text-[62px]">
            Something real
            <span className="block text-gold-300">starts here.</span>
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/55">
            EKORA International Matchmaking is a calmer, safer way to meet someone who wants what you want. Verified
            people, thoughtful profiles, and no pressure to perform.
          </p>

          <div className="mt-6 flex max-w-md items-start gap-3 rounded-2xl border border-gold-400/25 bg-gold-400/[0.08] px-4 py-3.5">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-gold-300" />
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold-200">
                Adults only · 18+ · Not for kids
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-white/45">
                EKORA International Matchmaking is a community for adults. If you are under 18, this space is not for
                you.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-auto pt-12">
          <div className="relative mb-10 hidden h-44 max-w-md xl:block">
            <div className="absolute left-2 top-2 w-36 rotate-[-7deg] overflow-hidden rounded-2xl border-4 border-white/90 shadow-soft">
              <img src={assetUrl('/uploads/seed/amara.jpg')} alt="" className="aspect-[4/5] w-full object-cover" />
            </div>
            <div className="absolute left-28 top-0 z-10 w-40 rotate-[4deg] overflow-hidden rounded-2xl border-4 border-white/90 shadow-soft">
              <img src={assetUrl('/uploads/seed/emeka.jpg')} alt="" className="aspect-[4/5] w-full object-cover" />
            </div>
            <div className="absolute left-60 top-6 w-32 rotate-[9deg] overflow-hidden rounded-2xl border-4 border-white/90 shadow-soft">
              <img src={assetUrl('/uploads/seed/zainab.jpg')} alt="" className="aspect-[4/5] w-full object-cover" />
            </div>
            <div className="absolute bottom-1 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-xl">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-400" /> Real people. Real intentions.
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {trustPoints.map((point) => {
              const Icon = point.icon;
              return (
                <div key={point.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur">
                  <Icon size={18} className="text-gold-300" />
                  <p className="mt-2.5 text-[11px] font-bold leading-snug text-white">{point.title}</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-white/40">{point.text}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 mt-8 flex items-center justify-between text-[10px] text-white/25">
          <span>© {new Date().getFullYear()} EKORA International Matchmaking</span>
          <span>18+ only · Not for kids</span>
        </div>
      </div>

      <div className="flex min-h-dvh flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:hidden">
          <Link to="/auth" aria-label="EIM home">
            <Logo />
          </Link>
          <span className="rounded-full border border-ink/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-ink/40">
            18+ · Not for kids
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-[440px]">{children}</div>
        </div>
        <div className="px-5 pb-6 text-center text-[10px] leading-relaxed text-ink/30 sm:px-8">
          <p>Free one-time verification codes · Safety tools for every member</p>
          <p className="mt-1">
            Adults 18+ only · Not for kids · © {new Date().getFullYear()} EKORA International Matchmaking
          </p>
        </div>
      </div>
    </div>
  );
}
