import { Compass, Heart, HeartHandshake, MessageCircle, Settings, UserRound, UsersRound } from 'lucide-react';

// Primary destinations. Features such as stories, likes, messages, communities
// and the gift shop now live inside their natural parent sections.
export const memberNav = [
  { to: '/discover', label: 'Discover', icon: Compass, sections: ['/discover'] },
  { to: '/matches', label: 'Matches', icon: HeartHandshake, sections: ['/matches', '/likes', '/messages', '/communities'] },
  { to: '/profile', label: 'My profile', icon: UserRound, sections: ['/profile', '/stories'] },
  { to: '/settings', label: 'Settings', icon: Settings, sections: ['/settings', '/gifts', '/wallet'] },
];

export const matchSections = [
  { to: '/matches', label: 'Matches', icon: HeartHandshake, end: true },
  { to: '/likes', label: 'Likes', icon: Heart, badge: 'likesReceived' },
  { to: '/messages', label: 'Chats', icon: MessageCircle, badge: 'chats' },
  { to: '/communities', label: 'Communities', icon: UsersRound, badge: 'communityInvitations' },
];

export const mobileNav = memberNav;

export const pageTitles = [
  { match: '/discover', title: 'Discover' },
  { match: '/stories', title: 'My profile' },
  { match: '/communities/new', title: 'Create community' },
  { match: '/communities', title: 'Communities' },
  { match: '/matches', title: 'Your matches' },
  { match: '/likes', title: 'Likes' },
  { match: '/messages', title: 'Chats' },
  { match: '/profile/edit', title: 'Edit profile' },
  { match: '/profile', title: 'My profile' },
  { match: '/settings', title: 'Settings' },
  { match: '/membership', title: 'Membership' },
  { match: '/guidelines', title: 'Community guidelines' },
  { match: '/notifications', title: 'Notifications' },
  { match: '/gifts/history', title: 'Gift history' },
  { match: '/gifts', title: 'Gift shop' },
  { match: '/wallet', title: 'Coin wallet' },
];

export function titleForPath(pathname) {
  return pageTitles.find((item) => pathname === item.match || pathname.startsWith(`${item.match}/`))?.title || 'EKORA';
}

export function isSectionActive(item, pathname) {
  const sections = item.sections || [item.to];
  return sections.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function navBadgeCount(item, counts = {}) {
  if (item.badge === 'chats') return (counts.messages || 0) + (counts.communityUnread || 0);
  return item.badge ? counts[item.badge] || 0 : 0;
}

export function parentNavBadgeCount(item, counts = {}) {
  if (item.to === '/matches') {
    return (counts.messages || 0) + (counts.likesReceived || 0) + (counts.communityUnread || 0);
  }
  return navBadgeCount(item, counts);
}
