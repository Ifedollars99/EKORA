import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Check, Loader2, Search, Send, UserPlus, UsersRound } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import EmptyState from '../ui/EmptyState';
import { communitiesApi } from '../../api';
import { apiErrorMessage } from '../../utils/errors';
import { formatRelative } from '../../utils/format';
import { cn } from '../../utils/cn';

export default function CommunityInviteDialog({ open, onClose, community, onInvited }) {
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCandidates([]);
    setSelected(null);
    setNote('');
    setSending(false);
    setSearching(false);
  }, [open, community?.id]);

  const search = useCallback(
    async (term) => {
      if (!community?.id || term.trim().length < 2) {
        setCandidates([]);
        setSearching(false);
        return;
      }
      setSearching(true);
      try {
        const data = await communitiesApi.inviteCandidates(community.id, { q: term.trim() });
        setCandidates(data.candidates || []);
      } catch (error) {
        toast.error(apiErrorMessage(error));
        setCandidates([]);
      } finally {
        setSearching(false);
      }
    },
    [community?.id]
  );

  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => search(query), 280);
    return () => window.clearTimeout(timer);
  }, [open, query, search]);

  const sendInvitation = async () => {
    if (!selected) return;
    setSending(true);
    try {
      const data = await communitiesApi.invite(community.id, {
        userId: selected.userId,
        message: note.trim(),
      });
      toast.success(`Invitation sent to ${selected.firstName}.`);
      onInvited?.(data?.invitation);
      onClose?.();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={sending ? undefined : onClose}
      title={community ? `Invite someone to ${community.name}` : 'Invite a member'}
      description="Invitations are personal. Only the person you choose can see the invitation and the note you write."
      size="lg"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={sending}>
            Cancel
          </Button>
          <Button
            variant="gold"
            icon={Send}
            loading={sending}
            disabled={!selected || sending}
            onClick={sendInvitation}
          >
            Send invitation
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <label className="label" htmlFor="invite-search">
            Find a member
          </label>
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/30"
            />
            <input
              id="invite-search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value.slice(0, 60));
                setSelected(null);
              }}
              placeholder="Search by first or last name"
              className="field py-3 pl-11"
              autoComplete="off"
            />
            {searching ? (
              <Loader2
                size={15}
                className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-ink/30"
              />
            ) : null}
          </div>
          <p className="hint">Type at least two letters. Existing community members and banned accounts are excluded.</p>
        </div>

        <div className="min-h-[170px] overflow-hidden rounded-2xl border border-ink/[0.07] bg-mist/30">
          {query.trim().length < 2 ? (
            <EmptyState
              icon={UsersRound}
              tone="royal"
              title="Start with a name"
              description="Search the EKORA member directory. Invite people you already know or think would add something thoughtful to the room."
              className="py-9"
            />
          ) : searching && !candidates.length ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex animate-pulse items-center gap-3 rounded-2xl bg-white p-3">
                  <div className="h-11 w-11 rounded-full bg-ink/10" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/3 rounded bg-ink/10" />
                    <div className="h-2.5 w-1/2 rounded bg-ink/10" />
                  </div>
                </div>
              ))}
            </div>
          ) : candidates.length ? (
            <div className="max-h-[280px] space-y-1 overflow-y-auto p-2">
              {candidates.map((candidate) => {
                const active = selected?.userId === candidate.userId;
                return (
                  <button
                    key={candidate.userId}
                    type="button"
                    onClick={() => setSelected(active ? null : candidate)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition',
                      active ? 'bg-gold-50 ring-1 ring-gold-500/40' : 'hover:bg-white'
                    )}
                  >
                    <Avatar
                      src={candidate.photo}
                      name={candidate.firstName}
                      size="md"
                      className="shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-bold text-ink">
                          {candidate.firstName}
                          {candidate.lastInitial ? ` ${candidate.lastInitial}.` : ''}
                        </span>
                        {candidate.verification === 'verified' ? (
                          <BadgeCheck size={13} className="shrink-0 text-royal-600" aria-label="Verified" />
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-ink/40">
                        {[candidate.city, candidate.state].filter(Boolean).join(', ') || 'EKORA member'}
                        {candidate.age ? ` · ${candidate.age}` : ''}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'grid h-6 w-6 shrink-0 place-items-center rounded-full border transition',
                        active
                          ? 'border-gold-500 bg-gold-500 text-ink'
                          : 'border-ink/15 text-transparent'
                      )}
                    >
                      <Check size={13} />
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={Search}
              tone="neutral"
              title="No matching member"
              description="Try a different name, or check the spelling. Only active EKORA members who are not already in the community appear here."
              className="py-9"
            />
          )}
        </div>

        <div>
          <label className="label" htmlFor="invite-note">
            A short personal note <span className="font-normal text-ink/35">(optional)</span>
          </label>
          <textarea
            id="invite-note"
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 500))}
            rows={3}
            placeholder="Why do you think they would enjoy this community?"
            className="field resize-none"
          />
          <div className="mt-1 flex items-center justify-between px-1">
            <p className="text-[10px] text-ink/35">This note is only visible to the invited member.</p>
            <span className="text-[10px] font-semibold text-ink/30">{note.length}/500</span>
          </div>
        </div>

        {selected ? (
          <div className="flex items-center gap-3 rounded-2xl border border-gold-500/25 bg-gold-50/60 px-4 py-3">
            <UserPlus size={16} className="shrink-0 text-gold-700" />
            <p className="text-[11px] leading-relaxed text-gold-900/70">
              You are inviting <strong>{selected.firstName}</strong>. They will join only after accepting, and will
              not see anything in the community before then.
            </p>
          </div>
        ) : null}

        <p className="text-[10px] leading-relaxed text-ink/35">
          Invitations expire after 30 days. Community staff can review and revoke pending invitations from the manage
          area.
        </p>
      </div>
    </Modal>
  );
}
