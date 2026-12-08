import { Bell, BadgeCheck, Flame, Heart, MessageCircle, ShieldAlert, Sparkles, Star, UsersRound } from 'lucide-react';
import { formatRelative } from '../../utils/format';
import { cn } from '../../utils/cn';

const icons = {
  like: { Icon: Heart, className: 'bg-rose-50 text-rose-600' },
  superlike: { Icon: Star, className: 'bg-gold-50 text-gold-600' },
  match: { Icon: Sparkles, className: 'bg-royal-50 text-royal-600' },
  message: { Icon: MessageCircle, className: 'bg-royal-50 text-royal-600' },
  verification: { Icon: BadgeCheck, className: 'bg-emerald-50 text-emerald-600' },
  moderation: { Icon: ShieldAlert, className: 'bg-amber-50 text-amber-600' },
  community: { Icon: UsersRound, className: 'bg-gold-50 text-gold-600' },
  streak: { Icon: Flame, className: 'bg-orange-50 text-orange-600' },
  system: { Icon: Bell, className: 'bg-ink/[0.05] text-ink/50' },
};

export default function NotificationItem({ notification, onClick, compact = false }) {
  const meta = icons[notification.type] || icons.system;
  const Icon = meta.Icon;

  return (
    <button
      type="button"
      onClick={() => onClick?.(notification)}
      className={cn(
        'flex w-full items-start gap-3 rounded-2xl p-3 text-left transition hover:bg-mist',
        !notification.read && 'bg-royal-50/45'
      )}
    >
      <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full', meta.className)}>
        <Icon size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className={cn('block text-[13px] leading-snug', notification.read ? 'font-semibold text-ink/70' : 'font-bold text-ink')}>
            {notification.title}
          </span>
          {!notification.read ? <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-royal-600" /> : null}
        </span>
        {notification.body ? (
          <span className={cn('mt-0.5 block text-xs leading-relaxed text-ink/50', compact ? 'line-clamp-2' : '')}>
            {notification.body}
          </span>
        ) : null}
        <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-ink/30">
          {formatRelative(notification.createdAt)}
        </span>
      </span>
    </button>
  );
}
