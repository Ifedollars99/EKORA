import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Flame, Sparkles, Trophy } from 'lucide-react';
import Button from '../ui/Button';

const CONFETTI_COLOURS = ['#F4B942', '#E87722', '#2457C5', '#EF6F6C', '#2F9E73', '#F8EFD3'];

export default function StreakCelebration({ open, milestone, streak, profile, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => onClose?.(), 7500);
    return () => window.clearTimeout(timer);
  }, [open, onClose]);

  if (!open || !milestone) return null;

  const name = profile?.firstName || 'your match';

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden p-5" role="dialog" aria-modal="true" aria-label={`${milestone}-day streak milestone`}>
      <button type="button" aria-label="Close celebration" className="absolute inset-0 cursor-default bg-ink/70 backdrop-blur-sm" onClick={onClose} />
      <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
        {Array.from({ length: 22 }).map((_, index) => (
          <span
            key={index}
            className="absolute top-0 h-2.5 w-2.5 animate-confetti-fall rounded-sm opacity-90"
            style={{
              left: `${(index * 17 + 7) % 100}%`,
              backgroundColor: CONFETTI_COLOURS[index % CONFETTI_COLOURS.length],
              animationDelay: `${(index % 8) * 0.16}s`,
              animationDuration: `${2.4 + (index % 5) * 0.28}s`,
              animationIterationCount: 1,
              '--drift': `${(index % 2 === 0 ? 1 : -1) * (30 + (index % 6) * 18)}px`,
            }}
          />
        ))}
      </div>
      <div className="relative z-10 w-full max-w-sm animate-scale-in overflow-hidden rounded-[32px] bg-gradient-to-br from-[#2B1606] via-[#7A2E0B] to-[#E87722] p-6 text-center text-white shadow-soft">
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-gold-300/25 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-12 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
        <div className="relative">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-white/12 shadow-[0_0_50px_rgba(255,196,120,0.4)] backdrop-blur">
            <Flame size={48} className="animate-float text-gold-200 drop-shadow-[0_0_18px_rgba(255,196,120,0.8)]" />
          </span>
          <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-gold-200 backdrop-blur">
            <Sparkles size={11} /> Milestone unlocked
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold leading-none">{milestone}-day streak</h2>
          <p className="mt-3 text-sm leading-relaxed text-white/75">
            You and {name} have shown up for each other {milestone} days in a row. That is worth a little celebration.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-wide text-white/60">
            <Trophy size={13} className="text-gold-200" />
            Longest streak: {streak?.longest || milestone} days
          </div>
          <Button variant="gold" className="mt-5 w-full" onClick={onClose}>
            Keep the flame alive
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
