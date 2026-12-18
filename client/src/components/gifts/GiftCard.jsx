import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import GiftArtwork from './GiftArtwork';
import { formatRelative } from '../../utils/format';
import { cn } from '../../utils/cn';

function personName(person) {
  if (!person) return 'An EKORA member';
  return `${person.firstName || 'EKORA member'}${person.lastInitial ? ` ${person.lastInitial}.` : ''}`;
}

function targetFor(gift) {
  if (gift.recipientType === 'community') {
    return {
      name: gift.community?.name || 'a community',
      photo: gift.community?.avatar?.url,
      fallback: 'Community',
    };
  }
  return {
    name: personName(gift.recipient),
    photo: gift.recipient?.photo,
    fallback: gift.recipient?.firstName,
  };
}

export default function GiftCard({ gift, mode = 'received', className, compact = false }) {
  if (!gift) return null;
  const sent = mode === 'sent';
  const target = targetFor(gift);
  const contextName = sent ? target.name : personName(gift.sender);
  const contextPrefix =
    mode === 'wall' ? 'From' : sent ? (gift.recipientType === 'community' ? 'To community' : 'To') : 'From';

  return (
    <article
      className={cn(
        'relative flex h-full flex-col overflow-hidden rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <GiftArtwork gift={gift.gift} size={compact ? 'sm' : 'md'} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate font-display text-lg font-semibold leading-tight text-ink">
                {gift.gift?.name || 'A gift'}
              </h3>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-gold-700">
                {gift.gift?.category === 'premium' ? 'Premium gift' : 'Basic gift'}
              </p>
            </div>
            <Badge tone="gold" size="sm">
              {gift.priceCoins} coins
            </Badge>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Avatar
              src={mode === 'wall' || !sent ? gift.sender?.photo : target.photo}
              name={mode === 'wall' || !sent ? gift.sender?.firstName : target.fallback}
              size="xs"
            />
            <p className="min-w-0 truncate text-[11px] font-semibold text-ink/50">
              {contextPrefix} {contextName}
            </p>
          </div>
        </div>
      </div>

      {gift.message ? (
        <p className="mt-3 rounded-2xl bg-mist px-3.5 py-2.5 text-[11px] leading-relaxed text-ink/60">
          “{gift.message}”
        </p>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-ink/30">
          {formatRelative(gift.sentAt || gift.createdAt)}
        </span>
        {gift.recipientType === 'community' && gift.community ? (
          <span className="truncate text-[10px] font-semibold text-ink/35">{gift.community.name}</span>
        ) : gift.recipientType === 'community_admin' ? (
          <span className="truncate text-[10px] font-semibold text-ink/35">Community admin</span>
        ) : gift.recipientType === 'match' ? (
          <span className="truncate text-[10px] font-semibold text-ink/35">Match</span>
        ) : gift.recipientType === 'friend' ? (
          <span className="truncate text-[10px] font-semibold text-ink/35">Friend</span>
        ) : null}
      </div>
    </article>
  );
}
