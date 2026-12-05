import { useEffect } from 'react';
import { BellOff, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Drawer from '../ui/Drawer';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { ListSkeleton } from '../ui/Skeleton';
import NotificationItem from './NotificationItem';
import { useAppData } from '../../context/AppDataContext';

export default function NotificationsDrawer() {
  const {
    notificationsOpen,
    setNotificationsOpen,
    notifications,
    notificationsLoading,
    loadNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAppData();
  const navigate = useNavigate();

  useEffect(() => {
    if (notificationsOpen) loadNotifications();
  }, [notificationsOpen, loadNotifications]);

  const handleOpenNotification = async (notification) => {
    if (!notification.read) await markNotificationRead(notification.id);
    setNotificationsOpen(false);
    if (notification.link) navigate(notification.link);
  };

  const unread = notifications.filter((item) => !item.read).length;

  return (
    <Drawer
      open={notificationsOpen}
      onClose={() => setNotificationsOpen(false)}
      title="Notifications"
      description={unread ? `${unread} unread update${unread === 1 ? '' : 's'}` : 'You are all caught up'}
      footer={
        <Button
          variant="outline"
          className="w-full"
          onClick={() => {
            setNotificationsOpen(false);
            navigate('/notifications');
          }}
        >
          View all notifications
        </Button>
      }
    >
      {notificationsLoading ? (
        <div className="p-4">
          <ListSkeleton rows={4} />
        </div>
      ) : notifications.length ? (
        <div className="space-y-1 p-3">
          <div className="flex justify-end px-2 pb-1">
            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={!unread}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-royal-600 disabled:opacity-40"
            >
              <CheckCheck size={13} /> Mark all read
            </button>
          </div>
          {notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onClick={handleOpenNotification}
              compact
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={BellOff}
          title="No notifications yet"
          description="Likes, matches, messages and safety updates will appear here."
          tone="neutral"
        />
      )}
    </Drawer>
  );
}
