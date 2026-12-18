import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isToday, isYesterday } from 'date-fns';
import {
  Bell,
  BellOff,
  CheckCheck,
  Gift,
  Heart,
  Inbox,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Tabs from '../../components/ui/Tabs';
import EmptyState from '../../components/ui/EmptyState';
import { ListSkeleton } from '../../components/ui/Skeleton';
import NotificationItem from '../../components/notifications/NotificationItem';
import { useAppData } from '../../context/AppDataContext';
import { cn } from '../../utils/cn';

const FILTERS = {
  all: () => true,
  unread: (item) => !item.read,
  social: (item) => ['like', 'match'].includes(item.type),
  gifts: (item) => item.type === 'gift',
  messages: (item) => item.type === 'message',
  account: (item) => ['verification', 'moderation', 'system'].includes(item.type),
};

const emptyCopy = {
  all: {
    icon: BellOff,
    title: 'No notifications yet',
    description: 'Likes, matches, messages and safety updates will appear here as they happen.',
    tone: 'neutral',
  },  unread: {
    icon: CheckCheck,
    title: 'You’re all caught up',
    description: 'There are no unread updates right now. New activity will appear here in real time.',
    tone: 'royal',
  },
  social: {
    icon: Heart,
    title: 'No likes or matches yet',
    description: 'When someone likes you or matches with you, you will see it here.',
    tone: 'rose',
  },
  messages: {
    icon: MessageCircle,
    title: 'No message updates yet',
    description: 'New messages from your matches will appear here. You can also open Messages directly.',
    tone: 'royal',
  },
  gifts: {
    icon: Gift,
    title: 'No gift updates yet',
    description: 'Gifts you receive, and gifts sent to your communities, will be announced here with their notes.',
    tone: 'gold',
  },
  account: {
    icon: ShieldCheck,
    title: 'No account notices',
    description: 'Verification, moderation and membership updates will be listed here.',
    tone: 'gold',
  },
};

function groupFor(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Earlier';
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return 'Earlier';
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const {
    notifications,
    notificationsLoading,
    loadNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAppData();
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const unread = notifications.filter((item) => !item.read).length;
  const socialCount = notifications.filter(FILTERS.social).length;
  const giftCount = notifications.filter(FILTERS.gifts).length;
  const messageCount = notifications.filter(FILTERS.messages).length;
  const accountCount = notifications.filter(FILTERS.account).length;

  const visible = useMemo(
    () => notifications.filter(FILTERS[filter] || FILTERS.all),
    [notifications, filter]
  );

  const grouped = useMemo(() => {
    const buckets = new Map();
    visible.forEach((item) => {
      const key = groupFor(item.createdAt);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(item);
    });
    return ['Today', 'Yesterday', 'Earlier']
      .filter((key) => buckets.has(key))
      .map((key) => ({ label: key, items: buckets.get(key) }));
  }, [visible]);

  const tabs = [
    { value: 'all', label: 'All', icon: Inbox, count: notifications.length },
    { value: 'unread', label: 'Unread', icon: Bell, count: unread },
    { value: 'social', label: 'Likes & matches', icon: Heart, count: socialCount },
    { value: 'gifts', label: 'Gifts', icon: Gift, count: giftCount },
    { value: 'messages', label: 'Messages', icon: MessageCircle, count: messageCount },
    { value: 'account', label: 'Account', icon: ShieldCheck, count: accountCount },
  ];

  const openNotification = useCallback(
    async (notification) => {
      if (!notification.read) await markNotificationRead(notification.id);
      if (notification.link) navigate(notification.link);
    },
    [markNotificationRead, navigate]
  );

  const markAll = async () => {
    if (!unread) return;
    await markAllNotificationsRead();
    toast.success('All notifications marked as read.');
  };

  const refresh = () => {
    loadNotifications();
  };

  const empty = emptyCopy[filter] || emptyCopy.all;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Everything in one place"
        title="Notifications"
        description="Likes, matches, messages, verification and safety updates — kept together so you never miss what matters."
        actions={
          <>
            <Button
              variant="outline"
              icon={RefreshCw}
              onClick={refresh}
              loading={notificationsLoading}
              disabled={notificationsLoading}
            >
              Refresh
            </Button>
            <Button variant="primary" icon={CheckCheck} onClick={markAll} disabled={!unread}>
              Mark all read
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-3xl bg-ink p-4 text-white shadow-card sm:p-5">
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gold-400/20 blur-2xl" />
          <div className="relative flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-400/15 text-gold-300">
              <Bell size={18} />
            </span>
            <div>
              <p className="font-display text-3xl font-semibold leading-none">{unread}</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/40">
                Unread update{unread === 1 ? '' : 's'}
              </p>
            </div>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4 sm:p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal-600">
            <Heart size={18} />
          </span>
          <div>
            <p className="font-display text-3xl font-semibold leading-none text-ink">{socialCount}</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-ink/35">Likes & matches</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4 sm:p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <ShieldCheck size={18} />
          </span>
          <div>
            <p className="font-display text-3xl font-semibold leading-none text-ink">{accountCount}</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-ink/35">Account & safety</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={tabs} value={filter} onChange={setFilter} size="sm" />
        <div className="flex items-center gap-2 text-[10px] font-semibold text-ink/35">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Updates arrive live while you are signed in
        </div>
      </div>

      {notificationsLoading && !notifications.length ? (
        <div className="card p-4 sm:p-6">
          <ListSkeleton rows={6} />
        </div>
      ) : visible.length ? (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.label}>
              <div className="mb-2 flex items-center gap-3 px-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink/35">{group.label}</p>
                <span className="h-px flex-1 bg-ink/[0.06]" />
                <span className="text-[9px] font-bold text-ink/25">{group.items.length}</span>
              </div>
              <div className="card overflow-hidden p-1.5 sm:p-2">
                {group.items.map((notification, index) => (
                  <div
                    key={notification.id}
                    className={cn(index > 0 && 'border-t border-ink/[0.04]')}
                  >
                    <NotificationItem notification={notification} onClick={openNotification} />
                  </div>
                ))}
              </div>
            </section>
          ))}

          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-ink/[0.06] bg-white px-4 py-3.5 shadow-card sm:flex-row">
            <div className="flex items-center gap-2.5">
              <Sparkles size={15} className="text-gold-600" />
              <p className="text-[10px] leading-relaxed text-ink/45">
                Want fewer updates? You can control your visibility and online status in Settings. Essential safety
                notices are always delivered.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/settings')} className="shrink-0">
              Notification settings
            </Button>
          </div>
        </div>
      ) : (
        <div className="card">
          <EmptyState
            icon={empty.icon}
            tone={empty.tone}
            title={empty.title}
            description={empty.description}
            action={
              filter === 'unread' ? (
                <Button variant="outline" onClick={() => setFilter('all')}>
                  View all notifications
                </Button>
              ) : (
                <Button variant="primary" onClick={() => navigate('/discover')}>
                  Discover people
                </Button>
              )
            }
            secondaryAction={
              filter !== 'unread' ? (
                <Button variant="outline" icon={RefreshCw} onClick={refresh} loading={notificationsLoading}>
                  Check again
                </Button>
              ) : null
            }
          />
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-2xl bg-mist px-4 py-3">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-royal-600" />
        <p className="text-[10px] leading-relaxed text-ink/45">
          Safety notices about your account, verification and reports are always delivered. EKORA will never ask for your
          OTP, password or card PIN through a notification.
        </p>
      </div>
    </div>
  );
}
