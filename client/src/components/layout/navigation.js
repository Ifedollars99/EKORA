import { Camera, Compass, Heart, HeartHandshake, MessageCircle, Settings, UserRound, UsersRound } from 'lucide-react';

export const memberNav = [
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/stories', label: 'Stories', icon: Camera },
  { to: '/communities', label: 'Communities', shortLabel: 'Community', icon: UsersRound, badge: 'communityUnread' },
  { to: '/matches', label: 'Matches', icon: HeartHandshake },
  { to: '/likes', label: 'Likes', icon: Heart, badge: 'likesReceived' },
  { to: '/messages', label: 'Messages', icon: MessageCircle, badge: 'messages' },
  { to: '/profile', label: 'My profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
];

// Settings stays in the account menu on small screens so the primary member
// actions still fit comfortably at 390px.
export const mobileNav = memberNav.filter((item) => item.to !== '/settings');

export const pageTitles = [
  { match: '/discover', title: 'Discover' },
  { match: '/stories', title: 'Stories' },
  { match: '/communities/new', title: 'Create community' },
  { match: '/communities', title: 'Communities' },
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
