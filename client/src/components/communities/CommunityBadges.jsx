import { Crown, Globe2, Lock, ShieldCheck, Sparkles, UsersRound } from 'lucide-react';
import Badge from '../ui/Badge';
import Avatar from '../ui/Avatar';
import { communityRoleLabel } from '../../constants';

const roleMeta = {
  owner: { tone: 'gold', icon: Crown },
  admin: { tone: 'royal', icon: ShieldCheck },
  moderator: { tone: 'success', icon: Sparkles },
  member: { tone: 'neutral', icon: UsersRound },
};

export function RoleBadge({ role = 'member', size = 'sm', className }) {
  const meta = roleMeta[role] || roleMeta.member;
  return (
    <Badge tone={meta.tone} size={size} icon={meta.icon} className={className}>
      {communityRoleLabel(role)}
    </Badge>
  );
}

export function VisibilityBadge({ visibility, size = 'sm', className }) {
  return (
    <Badge
      tone={visibility === 'private' ? 'gold' : 'white'}
      size={size}
      icon={visibility === 'private' ? Lock : Globe2}
      className={className}
    >
      {visibility === 'private' ? 'Private' : 'Public'}
    </Badge>
  );
}

export function CommunityAvatar({ community, size = 'lg', className, ring = false }) {
  return (
    <Avatar
      src={community?.avatar?.url}
      name={community?.name}
      size={size}
      className={className}
      ring={ring}
    />
  );
}

export function UnreadPill({ count = 0, className }) {
  if (!count) return null;
  return (
    <span
      className={`grid h-5 min-w-5 place-items-center rounded-full bg-gold-500 px-1.5 text-[9px] font-bold text-ink ${className || ''}`}
    >
      {count > 9 ? '9+' : count}
    </span>
  );
}
