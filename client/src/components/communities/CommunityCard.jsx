import { ArrowUpRight, CheckCircle2, Flame, MapPin, MessageCircle, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RoleBadge, VisibilityBadge, CommunityAvatar, UnreadPill } from './CommunityBadges';
import { communityCategoryLabel } from '../../constants';
import { assetUrl } from '../../api/client';
import { formatRelative } from '../../utils/format';
import { cn } from '../../utils/cn';

export default function CommunityCard({ community, action, className }) {
  if (!community) return null;
  const member = community.isMember;
  const cover = community.cover?.url ? assetUrl(community.cover.url) : null;

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-[26px] border border-ink/[0.07] bg-white shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-soft',
        className
      )}
    >
      <Link to={`/communities/${community.id}`} className="block focus-visible:outline-none">
        <div className="relative h-40 overflow-hidden bg-gradient-to-br from-ink via-ink-800 to-royal-900">
          {cover ? (
            <img
              src={cover}
              alt=""
              className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-90"
              loading="lazy"
            />
          ) : (
            <>
              <span className="absolute -right-12 -top-16 h-52 w-52 rounded-full border border-gold-400/25" />
              <span className="absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-white/[0.035]" />
            </>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/15 to-transparent" />
          <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <VisibilityBadge visibility={community.visibility} />
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white/80 backdrop-blur">
                {communityCategoryLabel(community.category)}
              </span>
            </div>
            {community.unreadCount ? <UnreadPill count={community.unreadCount} /> : null}
          </div>
          {(community.streak?.current && community.streak.enabled !== false) || community.featured ? (
            <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
              {community.streak?.current && community.streak.enabled !== false ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide backdrop-blur',
                    community.streak.status === 'at_risk'
                      ? 'bg-amber-400/90 text-ink'
                      : 'bg-ink/60 text-white'
                  )}
                >
                  <Flame
                    size={11}
                    className={
                      community.streak.status === 'at_risk' ? 'text-ink' : 'text-gold-300'
                    }
                  />
                  {community.streak.current} day{community.streak.current === 1 ? '' : 's'}
                </span>
              ) : (
                <span />
              )}
              {community.featured ? (
                <span className="rounded-full bg-gold-500 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-ink">
                  Featured
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="px-5 pb-4">
          <div className="-mt-7 flex items-end justify-between gap-3">
            <CommunityAvatar community={community} size="xl" className="ring-4 ring-white" />
            <span className="pb-1 text-[10px] font-semibold text-ink/35">
              {community.lastMessage?.at ? `Active ${formatRelative(community.lastMessage.at)}` : 'New community'}
            </span>
          </div>
          <h3 className="mt-3 line-clamp-1 font-display text-[21px] font-semibold leading-snug text-ink transition group-hover:text-royal-700">
            {community.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 min-h-[38px] text-[12px] leading-relaxed text-ink/50">
            {community.description}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] font-semibold text-ink/40">
            <span className="inline-flex items-center gap-1">
              <UsersRound size={12} /> {community.memberCount} {community.memberCount === 1 ? 'member' : 'members'}
            </span>
            {community.city || community.state ? (
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} /> {community.city || community.state}
              </span>
            ) : null}
            {member ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <CheckCircle2 size={12} /> Joined
              </span>
            ) : null}
          </div>
        </div>
      </Link>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-ink/[0.06] bg-mist/40 px-5 py-3">
        <div className="min-w-0">
          {member ? (
            <RoleBadge role={community.role} />
          ) : community.invitation ? (
            <span className="text-[10px] font-bold text-gold-700">Invitation waiting</span>
          ) : community.hasPendingRequest ? (
            <span className="text-[10px] font-bold text-ink/40">Request pending</span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-ink/40">
              <MessageCircle size={12} /> Private group chat
            </span>
          )}
        </div>
        {action || (
          <Link
            to={`/communities/${community.id}`}
            className="inline-flex items-center gap-1 rounded-full bg-ink px-3.5 py-2 text-[10px] font-bold text-white transition hover:bg-ink-800"
          >
            {member ? 'Open' : 'View'} <ArrowUpRight size={12} />
          </Link>
        )}
      </div>
    </article>
  );
}
