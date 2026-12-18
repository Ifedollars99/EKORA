import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { Heart, Loader2, X } from 'lucide-react';
import DiscoveryCard from './DiscoveryCard';
import { cn } from '../../utils/cn';
import { pluralize } from '../../utils/format';

const SWIPE_X = 110;
const VELOCITY_X = 480;
const EASE_OUT = [0.22, 1, 0.36, 1];

function resolveIntent(offset, velocity) {
  if (offset.x > 0 && (offset.x > SWIPE_X || (velocity.x > VELOCITY_X && offset.x > 36))) return 'like';
  if (
    offset.x < 0 &&
    (Math.abs(offset.x) > SWIPE_X || (velocity.x < -VELOCITY_X && Math.abs(offset.x) > 36))
  ) {
    return 'pass';
  }
  return null;
}

function springBack(x) {
  return animate(x, 0, { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 });
}

function flyOut(x, type) {
  const viewportWidth = typeof window === 'undefined' ? 560 : window.innerWidth;
  const transition = { duration: 0.24, ease: EASE_OUT };
  const direction = type === 'pass' ? -1 : 1;
  return animate(x, direction * Math.max(viewportWidth * 0.9, 560), transition);
}

const SwipeCard = forwardRef(function SwipeCard(
  { profile, active, disabled, onOpen, onAct, onFlightChange },
  ref
) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-320, 0, 320], [-16, 0, 16]);
  const likeOpacity = useTransform(x, [-SWIPE_X, 0, SWIPE_X], [0, 0, 1]);
  const passOpacity = useTransform(x, [-SWIPE_X, 0, SWIPE_X], [1, 0, 0]);

  const lockedRef = useRef(false);
  const doneRef = useRef(false);
  const didDragRef = useRef(false);
  const canInteract = active && !disabled;

  const commit = async (type) => {
    if (lockedRef.current || doneRef.current || !canInteract) return false;
    lockedRef.current = true;
    onFlightChange?.(type);

    let ok = false;
    try {
      await flyOut(x, type);
      ok = Boolean(await onAct(profile, type));
    } catch {
      ok = false;
    }

    if (ok) doneRef.current = true;
    else await springBack(x);
    lockedRef.current = false;
    onFlightChange?.('');
    return ok;
  };

  useImperativeHandle(ref, () => ({ swipe: commit }));

  const handleDragEnd = (_event, info) => {
    if (lockedRef.current) return;
    if (!canInteract) {
      springBack(x);
      return;
    }
    const intent = resolveIntent(info.offset, info.velocity);
    if (intent) commit(intent);
    else springBack(x);
  };

  return (
    <motion.div
      drag={canInteract ? 'x' : false}
      dragMomentum={false}
      dragElastic={0.9}
      onDragStart={() => {
        didDragRef.current = false;
      }}
      onDrag={(_event, info) => {
        if (Math.abs(info.offset.x) > 6) didDragRef.current = true;
      }}
      onDragEnd={handleDragEnd}
      onPointerDownCapture={() => {
        didDragRef.current = false;
      }}
      onClickCapture={(event) => {
        if (!didDragRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        didDragRef.current = false;
      }}
      style={{ x, rotate }}
      className={cn(
        'absolute inset-0 touch-pan-y',
        canInteract ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      )}
    >
      <DiscoveryCard profile={profile} onOpen={onOpen} interactive={active} />

      <motion.span
        aria-hidden="true"
        style={{ opacity: likeOpacity }}
        className="pointer-events-none absolute left-4 top-6 z-20 -rotate-12 select-none rounded-2xl border-[3px] border-royal-500 bg-white/90 px-3.5 py-1.5 shadow-lg sm:left-5"
      >
        <span className="flex items-center gap-1.5 font-display text-lg font-bold uppercase tracking-[0.16em] text-royal-600 sm:text-xl">
          <Heart size={18} fill="currentColor" /> Like
        </span>
      </motion.span>

      <motion.span
        aria-hidden="true"
        style={{ opacity: passOpacity }}
        className="pointer-events-none absolute right-4 top-6 z-20 rotate-12 select-none rounded-2xl border-[3px] border-rose-400 bg-white/90 px-3.5 py-1.5 shadow-lg sm:right-5"
      >
        <span className="flex items-center gap-1.5 font-display text-lg font-bold uppercase tracking-[0.16em] text-rose-500 sm:text-xl">
          <X size={18} strokeWidth={2.6} /> Pass
        </span>
      </motion.span>
    </motion.div>
  );
});

const actionStyles = {
  pass: 'border border-ink/10 bg-white text-ink/55 shadow-card hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500',
  like: 'bg-royal-600 text-white shadow-[0_14px_30px_-14px_rgba(36,87,197,0.8)] hover:bg-royal-700',
};

function DeckAction({ label, icon: Icon, onClick, disabled, loading, tone, primary = false }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={cn(
          'grid place-items-center rounded-full transition duration-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40',
          primary ? 'h-16 w-16 sm:h-[70px] sm:w-[70px]' : 'h-14 w-14 sm:h-16 sm:w-16',
          actionStyles[tone]
        )}
      >
        {loading ? (
          <Loader2 size={primary ? 26 : 22} className="animate-spin" />
        ) : (
          <Icon size={primary ? 26 : 22} strokeWidth={2.1} />
        )}
      </button>
      <span className="whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.14em] text-ink/35">
        {label}
      </span>
    </div>
  );
}

export default function SwipeDeck({
  profiles,
  busy,
  onAct,
  onOpen,
  loadingMore = false,
  refillError = '',
  onRetryRefill,
  remaining,
  hotkeysEnabled = true,
}) {
  const topCardRef = useRef(null);
  const [flightType, setFlightType] = useState('');
  const blocked = Boolean(flightType) || Boolean(busy?.userId);
  const action = flightType || busy?.action || '';
  const visible = profiles.slice(0, 3);
  const hasCards = profiles.length > 0;

  const trigger = (type) => {
    if (blocked || !hasCards) return;
    topCardRef.current?.swipe(type);
  };

  const handleKeyDown = (event) => {
    if (!hotkeysEnabled || blocked || !hasCards) return;
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const keys = { ArrowLeft: 'pass', ArrowRight: 'like' };
    const type = keys[event.key];
    if (!type) return;
    event.preventDefault();
    trigger(type);
  };

  return (
    <div className="relative mx-auto w-full max-w-[400px]">
      <div
        role="group"
        aria-label="Swipe through profiles. Left passes, right likes."
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="relative rounded-[32px]"
      >
        <div className="relative h-[clamp(420px,64vh,560px)]">
          {visible.map((profile, index) => (
            <motion.div
              key={profile.userId}
              aria-hidden={index > 0 || undefined}
              className={cn('absolute inset-0', index > 0 && 'pointer-events-none')}
              style={{ zIndex: 30 - index }}
              initial={{ opacity: 0, scale: 0.9, y: 28 }}
              animate={{
                opacity: index === 0 ? 1 : index === 1 ? 0.92 : 0.7,
                scale: index === 0 ? 1 : index === 1 ? 0.95 : 0.9,
                y: index === 0 ? 0 : index === 1 ? 14 : 28,
              }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            >
              <SwipeCard
                ref={index === 0 ? topCardRef : null}
                profile={profile}
                active={index === 0}
                disabled={blocked}
                onOpen={onOpen}
                onAct={onAct}
                onFlightChange={index === 0 ? setFlightType : undefined}
              />
            </motion.div>
          ))}
        </div>
      </div>

      <div className="mt-10 flex items-center justify-center gap-6 sm:mt-12">
        <DeckAction
          label="Pass"
          tone="pass"
          icon={X}
          onClick={() => trigger('pass')}
          disabled={blocked || !hasCards}
          loading={action === 'pass' && blocked}
        />
        <DeckAction
          label="Like"
          tone="like"
          icon={Heart}
          onClick={() => trigger('like')}
          disabled={blocked || !hasCards}
          loading={action === 'like' && blocked}
          primary
        />
      </div>

      <div className="mt-4 flex min-h-[36px] flex-col items-center gap-1 text-center">
        <p className="text-[10px] font-semibold leading-relaxed text-ink/40">
          <span className="hidden sm:inline">Drag or use ← → · </span>
          Swipe right to like · left to pass
        </p>
        {refillError ? (
          <p className="text-[10px] font-semibold text-red-600">
            Couldn’t load more profiles.{' '}
            <button
              type="button"
              onClick={onRetryRefill}
              className="underline underline-offset-2 hover:text-red-700"
            >
              Try again
            </button>
          </p>
        ) : loadingMore ? (
          <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-ink/35">
            <Loader2 size={11} className="animate-spin" /> Finding more profiles…
          </p>
        ) : Number(remaining) > 0 ? (
          <p className="text-[10px] font-medium text-ink/30">
            {pluralize(remaining, 'profile')} left in this selection
          </p>
        ) : null}
      </div>
    </div>
  );
}
