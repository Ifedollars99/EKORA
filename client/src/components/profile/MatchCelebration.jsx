import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, MessageCircle, Sparkles, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import { useAuth } from '../../context/AuthContext';

const confettiColors = ['#C89B3C', '#2457C5', '#E4C26C', '#8DB2FF', '#FBF8F2', '#5A8CFA'];

export default function MatchCelebration({ open, profile, conversationId, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const myPhoto = user?.profile?.photo;

  if (!open || !profile) return null;

  const openConversation = () => {
    onClose?.();
    if (conversationId) navigate(`/messages/${conversationId}`);
    else navigate('/messages');
  };

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center overflow-hidden p-4">
          <motion.button
            type="button"
            aria-label="Close match celebration"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 cursor-default bg-ink/80 backdrop-blur-md"
            onClick={onClose}
          />

          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {Array.from({ length: 26 }).map((_, index) => (
              <span
                key={index}
                className="animate-confetti-fall absolute top-0 block h-2.5 w-1.5 rounded-[2px] opacity-80"
                style={{
                  left: `${(index * 37) % 100}%`,
                  backgroundColor: confettiColors[index % confettiColors.length],
                  animationDelay: `${(index % 9) * 0.18}s`,
                  animationDuration: `${2.8 + (index % 5) * 0.4}s`,
                  '--drift': `${((index % 7) - 3) * 34}px`,
                }}
              />
            ))}
          </div>

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="It's a match"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', damping: 22, stiffness: 260 }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-[32px] border border-white/15 bg-ink text-center text-white shadow-soft"
          >
            <div className="grain absolute inset-0 opacity-20" />
            <div className="absolute inset-x-0 top-0 h-52 bg-radial-gold" />
            <button
              type="button"
              onClick={onClose}
              className="absolute right-3 top-3 z-20 grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white/60 transition hover:bg-white/20 hover:text-white"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="relative z-10 px-6 pb-7 pt-9 sm:px-8">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-gold-300">
                <Sparkles size={11} /> A mutual connection
              </span>

              <div className="mt-7 flex items-center justify-center">
                <Avatar
                  src={myPhoto}
                  name={user?.profile?.firstName}
                  size={96}
                  className="-mr-4 rotate-[-6deg] ring-4 ring-ink"
                  ring={false}
                />
                <span className="z-10 grid h-12 w-12 place-items-center rounded-full border-4 border-ink bg-gold-400 text-ink shadow-gold">
                  <Heart size={20} fill="currentColor" />
                </span>
                <Avatar
                  src={profile.photo}
                  name={profile.firstName}
                  size={96}
                  className="-ml-4 rotate-[6deg] ring-4 ring-ink"
                  ring={false}
                />
              </div>

              <h2 className="mt-6 font-display text-[34px] font-semibold leading-tight tracking-tight">
                It’s a match.
              </h2>
              <p className="mx-auto mt-2 max-w-xs text-[13px] leading-relaxed text-white/55">
                You and {profile.firstName} have both shown interest. Take your time — a thoughtful hello
                is always better than a rushed one.
              </p>

              {profile.compatibility?.score !== undefined ? (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-gold-300">
                  <Sparkles size={11} /> {profile.compatibility.score}% compatibility guide
                </p>
              ) : null}

              <div className="mt-7 space-y-2">
                <Button variant="gold" icon={MessageCircle} onClick={openConversation} className="w-full">
                  Start a conversation
                </Button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-full py-2.5 text-[11px] font-bold text-white/45 transition hover:text-white"
                >
                  Keep discovering
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
