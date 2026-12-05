import { Compass, Heart, HeartHandshake, MessageCircle, Settings, UserRound } from 'lucide-react';

export const memberNav = [
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/matches', label: 'Matches', icon: HeartHandshake },
  { to: '/likes', label: 'Likes', icon: Heart, badge: 'likesReceived' },
  { to: '/messages', label: 'Messages', icon: MessageCircle, badge: 'messages' },
  { to: '/profile', label: 'My profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const pageTitles = [
  { match: '/discover', title: 'Discover' },
  { match: '/matches', title: 'Your matches' },
  { match: '/likes', title: 'Likes' },
  { match: '/messages', title: 'Messages' },
  { match: '/profile/edit', title: 'Edit profile' },
  { match: '/profile', title: 'My profile' },
  { match: '/settings', title: 'Settings' },
  { match: '/membership', title: 'Membership' },
  { match: '/guidelines', title: 'Community guidelines' },
  { match: '/notifications', title: 'Notifications' },
];

export function titleForPath(pathname) {
  return pageTitles.find((item) => pathname === item.match || pathname.startsWith(`${item.match}/`))?.title || 'MMK';
}
