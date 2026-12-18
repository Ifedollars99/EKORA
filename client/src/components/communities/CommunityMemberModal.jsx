import { BriefcaseBusiness, CalendarDays, MapPin, ShieldCheck, UserRound, VolumeX } from 'lucide-react';
import Modal from '../ui/Modal';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import { RoleBadge } from './CommunityBadges';
import { PlanBadge, VerifiedBadge } from '../ui/Badge';
import { communityRoleLabel } from '../../constants';
import { formatDate } from '../../utils/format';

function Detail({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mist text-ink/45">
        <Icon size={14} />
      </span>
      <div className="min-w-0">
        <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink/30">{label}</p>
        <p className="mt-0.5 text-xs font-semibold leading-relaxed text-ink/70">{value}</p>
      </div>
    </div>
  );
}

export default function CommunityMemberModal({ open, onClose, member, communityName }) {
  if (!member) return null;
  const name = `${member.firstName || 'EKORA member'}${member.lastInitial ? ` ${member.lastInitial}.` : ''}`;
  const location = [member.city, member.state].filter(Boolean).join(', ');
  const joined = member.joinedAt
    ? formatDate(member.joinedAt, 'MMMM yyyy')
    : '';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={name}
      description={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {member.age ? <span>{member.age} years</span> : null}
          {location ? <span>· {location}</span> : null}
          {member.isOnline ? (
            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online now
            </span>
          ) : null}
        </span>
      }
      size="md"
      footer={
        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-3xl bg-ink px-5 py-6 text-white">
          <span className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full border border-gold-400/20" />
          <div className="relative flex items-center gap-4">
            <Avatar
              src={member.photo}
              name={member.firstName}
              size="2xl"
              online={member.isOnline}
              className="ring-4 ring-white/10"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap gap-1.5">
                <RoleBadge role={member.role} />
                {member.verification === 'verified' ? <VerifiedBadge size="sm" showLabel /> : null}
                {member.membershipTier ? <PlanBadge tier={member.membershipTier} size="sm" /> : null}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-white/45">
                {member.isSelf ? 'This is you in this community.' : `A member of ${communityName || 'this community'}.`}
              </p>
            </div>
          </div>
        </div>

        {member.isMuted ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
            <VolumeX size={15} className="mt-0.5 shrink-0 text-rose-700" />
            <p className="text-[11px] leading-relaxed text-rose-900/65">
              This member is currently muted in the community chat.
            </p>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Detail icon={BriefcaseBusiness} label="Occupation" value={member.occupation} />
          <Detail icon={MapPin} label="Location" value={location} />
          <Detail icon={CalendarDays} label="Joined the community" value={joined} />
          <Detail icon={UserRound} label="Role" value={communityRoleLabel(member.role)} />
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3">
          <p className="flex items-start gap-2 text-[10px] leading-relaxed text-emerald-900/65">
            <ShieldCheck size={13} className="mt-0.5 shrink-0" />
            What is shared inside this community, including chats, photos and member details, stays inside it. Do not
            screenshot or share another member’s information without permission.
          </p>
        </div>
      </div>
    </Modal>
  );
}
