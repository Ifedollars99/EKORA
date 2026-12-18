import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import GiftArtwork from './GiftArtwork';

const particles = Array.from({ length: 14 }).map((_, index) => ({
  id: index,
  left: 8 + ((index * 37) % 84),
  top: 12 + ((index * 29) % 70),
  delay: (index % 5) * 0.08,
  size: 12 + (index % 4) * 5,
}));

function personName(person) {
  if (!person) return 'An EKORA member';
  return `${person.firstName || 'EKORA member'}${person.lastInitial ? ` ${person.lastInitial}.` : ''}`;
}

export default function GiftCelebration() {
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);

  useEffect(() => {
    const onGift = (incoming) => {
      if (!incoming?.detail?.gift) return;
      setEvent({ ...incoming.detail, key: Date.now() });
    };
    window.addEventListener('ekora:gift-celebration', onGift);
    return () => window.removeEventListener('ekora:gift-celebration', onGift);
  }, []);

  useEffect(() => {
    if (!event) return undefined;
    const timer = window.setTimeout(() => setEvent(null), 4600);
    return () => window.clearTimeout(timer);
  }, [event]);

  const gift = event?.gift;
  const received = event?.direction === 'received';

  return createPortal(
    <AnimatePresence>
      {event && gift ? (
        <motion.div
          key={event.key}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close gift celebration"
            onClick={() => setEvent(null)}
            className="absolute inset-0 h-full w-full cursor-default bg-ink/75 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', damping: 20, stiffness: 260 }}
            className="relative w-full max-w-md overflow-hidden rounded-[34px] border border-gold-400/30 bg-gradient-to-b from-ink via-ink-800 to-ink p-6 text-center text-white shadow-soft sm:p-8"
          >
            <button
              type="button"
              onClick={() => setEvent(null)}
              className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white/60 transition hover:bg-white/15 hover:text-white"
              aria-label="Close"
            >
              <X size={16} />
            </button>

            <span className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-gold-400/20 blur-3xl" />
            <span className="pointer-events-none absolute -bottom-20 -right-14 h-52 w-52 rounded-full bg-royal-500/25 blur-3xl" />

            {particles.map((particle) => (
              <motion.span
                key={particle.id}
                aria-hidden
                className="pointer-events-none absolute"
                style={{ left: `${particle.left}%`, top: `${particle.top}%`, fontSize: particle.size }}
                initial={{ opacity: 0, scale: 0.2, y: 20 }}
                animate={{
                  opacity: [0, 1, 0],
                  scale: [0.4, 1, 0.7],
                  y: [20, -26 - (particle.id % 4) * 10, -54],
                  rotate: [0, particle.id % 2 ? 35 : -35, 0],
                }}
                transition={{ duration: 2.2, delay: particle.delay, repeat: 1, repeatDelay: 0.25 }}
              >
                {['✨', '💛', '💫', '🌸'][particle.id % 4]}
              </motion.span>
            ))}

            <p className="relative text-[10px] font-bold uppercase tracking-[0.26em] text-gold-300">
              {received ? 'A gift just arrived' : 'Your gift is on its way'}
            </p>

            <motion.div
              initial={{ scale: 0.4, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.1, type: 'spring', damping: 12, stiffness: 220 }}
              className="relative mx-auto mt-5 flex justify-center"
            >
              <span className="absolute h-28 w-28 animate-ping rounded-full bg-gold-400/20" />
              <GiftArtwork gift={gift.gift} size="lg" className="bg-white/10 ring-white/15" animated={false} />
            </motion.div>

            <h2 className="relative mt-5 font-display text-3xl font-semibold leading-tight">
              {gift.gift?.name || 'A gift'}
            </h2>
            <p className="relative mt-1 text-[12px] text-white/55">
              {received
                ? `From ${personName(gift.sender)}`
                : gift.community
                  ? `To ${gift.community.name}`
                  : `To ${personName(gift.recipient)}`}
              {gift.priceCoins ? ` · ${gift.priceCoins} coins` : ''}
            </p>

            {gift.message ? (
              <p className="relative mx-auto mt-4 max-w-sm rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 text-[12px] leading-relaxed text-white/70">
                “{gift.message}”
              </p>
            ) : null}

            <button
              type="button"
              onClick={() => {
                setEvent(null);
                navigate(`/gifts/history?tab=${received ? 'received' : 'sent'}`);
              }}
              className="relative mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gold-500 px-5 py-3 text-sm font-bold text-ink transition hover:bg-gold-400"
            >
              {received ? 'See it in your gift history' : 'View sent gifts'} <ArrowRight size={15} />
            </button>
            <p className="relative mt-2 text-[9px] text-white/30">
              Gifts are a gesture of appreciation, never a promise of anything more.
            </p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
