import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Coins,
  Gift,
  HeartHandshake,
  Search,
  ShieldCheck,
  UsersRound,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Avatar from '../ui/Avatar';
import GiftArtwork from './GiftArtwork';
import { giftsApi } from '../../api';
import { useAppData } from '../../context/AppDataContext';
import { apiErrorCode, apiErrorMessage } from '../../utils/errors';
import { pluralize } from '../../utils/format';
import { cn } from '../../utils/cn';

const recipientTabs = [
  { value: 'matches', label: 'Matches', icon: HeartHandshake },
  { value: 'friends', label: 'Friends', icon: UsersRound },
  { value: 'communityAdmins', label: 'Community admins', icon: ShieldCheck },
  { value: 'communities', label: 'Communities', icon: UsersRound },
];

function requestKey() {
  return globalThis.crypto?.randomUUID?.() || `gift-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function sublineFor(option) {
  if (option.recipientType === 'community') {
    return option.memberCount ? pluralize(option.memberCount, 'member') : 'Community gift wall';
  }
  if (option.recipientType === 'community_admin') {
    return [option.role === 'owner' ? 'Owner' : 'Administrator', option.community?.name].filter(Boolean).join(' · ');
  }
  if (option.recipientType === 'friend' && option.sharedCommunities?.length) {
    return option.sharedCommunities.map((item) => item.name).slice(0, 2).join(' · ');
  }
  return [option.city, option.state].filter(Boolean).join(', ') || 'EKORA member';
}

function optionKey(option) {
  if (option.recipientType === 'community') return `community:${option.communityId || option.id}`;
  return `${option.recipientType}:${option.userId}:${option.communityId || ''}`;
}

export default function GiftComposer({ open, onClose, gift = null, catalog = null, community = null, onSent }) {
  const navigate = useNavigate();
  const { wallet, coinMeta, refreshWallet } = useAppData();
  const [catalogItems, setCatalogItems] = useState(catalog || []);
  const [selectedGift, setSelectedGift] = useState(gift);
  const [showPicker, setShowPicker] = useState(!gift);
  const [category, setCategory] = useState(gift?.category || 'basic');
  const [recipients, setRecipients] = useState(null);
  const [recipientsLoading, setRecipientsLoading] = useState(false);
  const [recipientType, setRecipientType] = useState('matches');
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [key, setKey] = useState(requestKey);
  const [sending, setSending] = useState(false);
  const [insufficient, setInsufficient] = useState(false);

  const balance = Number(wallet?.balance || 0);
  const currencyName = coinMeta?.currencyName || 'coins';
  const lockedCommunity = Boolean(community?.id);

  useEffect(() => {
    if (!open) return;
    setSelectedGift(gift || null);
    setShowPicker(!gift);
    setCategory(gift?.category || 'basic');
    setMessage('');
    setKey(requestKey());
    setInsufficient(false);
    setSearch('');
    if (community?.id) {
      setSelected({
        recipientType: 'community',
        communityId: community.id,
        name: community.name,
        avatar: community.avatar,
        memberCount: community.memberCount,
      });
    } else {
      setSelected(null);
    }
  }, [open, gift?.id, gift?.key, community?.id]);

  useEffect(() => {
    if (!open) return;
    if (catalog?.length) {
      setCatalogItems(catalog);
      return;
    }
    let alive = true;
    giftsApi
      .catalog()
      .then((data) => {
        if (alive) setCatalogItems(data.catalog || []);
      })
      .catch((error) => {
        if (alive) toast.error(apiErrorMessage(error));
      });
    return () => {
      alive = false;
    };
  }, [open, catalog]);

  useEffect(() => {
    if (!open || lockedCommunity) return undefined;
    let alive = true;
    setRecipientsLoading(true);
    giftsApi
      .recipients()
      .then((data) => {
        if (!alive) return;
        setRecipients(data);
        setRecipientType((current) => {
          if (data[current]?.length) return current;
          return recipientTabs.find((tab) => data[tab.value]?.length)?.value || 'matches';
        });
      })
      .catch((error) => {
        if (alive) toast.error(apiErrorMessage(error));
      })
      .finally(() => {
        if (alive) setRecipientsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, lockedCommunity]);

  const options = recipients?.[recipientType] || [];
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return options;
    return options.filter((option) =>
      [option.firstName, option.name, option.city, option.state, option.community?.name, ...(option.sharedCommunities || []).map((item) => item.name)]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    );
  }, [options, search]);

  const visibleCatalog = useMemo(
    () => (catalogItems || []).filter((item) => item.category === category),
    [catalogItems, category]
  );

  const payload = selected
    ? selected.recipientType === 'community'
      ? {
          recipientType: 'community',
          communityId: selected.communityId || selected.id,
        }
      : {
          recipientType: selected.recipientType,
          recipientUserId: selected.userId,
          communityId: selected.recipientType === 'community_admin' ? selected.communityId : null,
        }
    : null;

  const targetName = lockedCommunity
    ? community.name
    : selected?.recipientType === 'community'
      ? selected.name
      : selected
        ? `${selected.firstName}${selected.lastInitial ? ` ${selected.lastInitial}.` : ''}`
        : '';

  const send = async () => {
    if (!selectedGift || !payload) return;
    setSending(true);
    setInsufficient(false);
    try {
      const data = await giftsApi.send({
        giftKey: selectedGift.key,
        ...payload,
        message: message.trim(),
        idempotencyKey: key,
      });
      toast.success(
        data?.duplicate
          ? 'This gift was already delivered.'
          : `${selectedGift.name} sent${targetName ? ` to ${targetName}` : ''}.`
      );
      window.dispatchEvent(
        new CustomEvent('ekora:gift-celebration', {
          detail: { gift: data.gift, direction: 'sent' },
        })
      );
      await refreshWallet();
      onSent?.(data.gift);
      onClose?.();
    } catch (error) {
      if (apiErrorCode(error) === 'INSUFFICIENT_COINS') setInsufficient(true);
      toast.error(apiErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const footer = (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink/45">
        <Coins size={13} className="text-gold-600" />
        Balance: {balance} {currencyName}
        {selectedGift ? (
          <span className="text-ink/25">· This gift: {selectedGift.priceCoins}</span>
        ) : null}
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button variant="outline" onClick={onClose} disabled={sending}>
          Cancel
        </Button>
        {insufficient ? (
          <Button
            variant="gold"
            icon={Wallet}
            onClick={() => {
              onClose?.();
              navigate('/wallet');
            }}
          >
            Top up coins
          </Button>
        ) : (
          <Button
            variant="gold"
            icon={Gift}
            loading={sending}
            disabled={!selectedGift || !payload}
            onClick={send}
          >
            {selectedGift ? `Send for ${selectedGift.priceCoins} coins` : 'Send gift'}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={sending ? undefined : onClose}
      title="Send a gift"
      description="Choose the moment, the person and a note. Coins are deducted securely on the server."
      size="lg"
      footer={footer}
    >
      <div className="space-y-5">
        {lockedCommunity ? (
          <div className="flex items-center gap-3 rounded-2xl border border-gold-500/25 bg-gold-50/60 p-3.5">
            <Avatar src={community.avatar?.url} name={community.name} size="md" />
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-gold-800/60">
                Community gift wall
              </p>
              <p className="truncate text-sm font-bold text-ink">{community.name}</p>
              <p className="mt-0.5 text-[10px] text-ink/40">
                Every member will see this gift on the community wall.
              </p>
            </div>
          </div>
        ) : (
          <section>
            <p className="label">Who is it for?</p>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {recipientTabs.map((tab) => {
                const Icon = tab.icon;
                const count = recipients?.[tab.value]?.length || 0;
                const active = recipientType === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => {
                      setRecipientType(tab.value);
                      setSearch('');
                    }}
                    className={cn(
                      'flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-[10px] font-bold transition',
                      active
                        ? 'border-ink bg-ink text-white'
                        : 'border-ink/[0.08] bg-white text-ink/45 hover:text-ink'
                    )}
                  >
                    <Icon size={12} /> {tab.label}
                    {count ? (
                      <span className={cn('rounded-full px-1.5 py-0.5 text-[8px]', active ? 'bg-white/15' : 'bg-ink/[0.06]')}>
                        {count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="relative mt-3">
              <Search size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/30" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value.slice(0, 60))}
                placeholder="Search by name or community"
                className="field py-2.5 pl-10 text-xs"
              />
            </div>

            <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-2xl border border-ink/[0.06] p-1.5">
              {recipientsLoading ? (
                <div className="space-y-1.5 p-1">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="h-12 animate-pulse rounded-xl bg-ink/[0.05]" />
                  ))}
                </div>
              ) : filtered.length ? (
                filtered.map((option) => {
                  const active = selected && optionKey(selected) === optionKey(option);
                  return (
                    <button
                      key={optionKey(option)}
                      type="button"
                      onClick={() => setSelected(option)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition',
                        active ? 'bg-gold-50 ring-1 ring-gold-500/30' : 'hover:bg-mist'
                      )}
                    >
                      <Avatar
                        src={option.recipientType === 'community' ? option.avatar?.url : option.photo}
                        name={option.recipientType === 'community' ? option.name : option.firstName}
                        size="sm"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-ink">
                          {option.recipientType === 'community'
                            ? option.name
                            : `${option.firstName}${option.lastInitial ? ` ${option.lastInitial}.` : ''}`}
                        </span>
                        <span className="mt-0.5 block truncate text-[10px] text-ink/40">{sublineFor(option)}</span>
                      </span>
                      {option.recipientType === 'community' ? (
                        <Badge tone="gold" size="sm">
                          {option.giftCount || 0} gifts
                        </Badge>
                      ) : null}
                    </button>
                  );
                })
              ) : (
                <div className="px-3 py-6 text-center">
                  <p className="text-xs font-semibold text-ink/50">
                    {recipients
                      ? `No ${recipientTabs.find((tab) => tab.value === recipientType)?.label.toLowerCase() || 'recipients'} yet`
                      : 'Recipients are unavailable right now'}
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-ink/35">
                    Matches and active community co-members appear here automatically.
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        <section>
          <div className="flex items-center justify-between gap-2">
            <p className="label mb-0">Choose a gift</p>
            {!showPicker && selectedGift ? (
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="text-[10px] font-bold text-royal-600 hover:text-royal-700"
              >
                Change gift
              </button>
            ) : null}
          </div>

          {!showPicker && selectedGift ? (
            <div className="mt-2 flex items-center gap-3 rounded-2xl border border-ink/[0.06] bg-white p-3">
              <GiftArtwork gift={selectedGift} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{selectedGift.name}</p>
                <p className="mt-0.5 line-clamp-1 text-[10px] text-ink/40">{selectedGift.description}</p>
              </div>
              <Badge tone="gold" size="sm">
                {selectedGift.priceCoins} coins
              </Badge>
            </div>
          ) : (
            <>
              <div className="mt-2 flex gap-1.5">
                {[
                  { value: 'basic', label: 'Basic' },
                  { value: 'premium', label: 'Premium' },
                ].map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setCategory(item.value)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-[10px] font-bold transition',
                      category === item.value
                        ? 'bg-gold-500 text-ink'
                        : 'bg-ink/[0.05] text-ink/45 hover:text-ink'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {visibleCatalog.map((item) => {
                  const active = selectedGift?.id === item.id;
                  return (
                    <button
                      key={item.id || item.key}
                      type="button"
                      onClick={() => {
                        setSelectedGift(item);
                        setShowPicker(false);
                        setInsufficient(false);
                      }}
                      className={cn(
                        'flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition hover:-translate-y-0.5 hover:border-gold-400/40 hover:shadow-card',
                        active ? 'border-gold-500/50 bg-gold-50/60' : 'border-ink/[0.06] bg-white'
                      )}
                    >
                      <GiftArtwork gift={item} size="sm" />
                      <span className="line-clamp-1 text-[10px] font-bold text-ink">{item.name}</span>
                      <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-gold-700">
                        <Coins size={9} /> {item.priceCoins}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="gift-message">
              Add a note (optional)
            </label>
            <span className="text-[9px] text-ink/30">{message.length}/240</span>
          </div>
          <textarea
            id="gift-message"
            value={message}
            onChange={(event) => setMessage(event.target.value.slice(0, 240))}
            rows={3}
            placeholder="Say why this gift felt right…"
            className="field resize-none"
          />
        </section>

        <div className="rounded-2xl border border-royal-100 bg-royal-50/60 px-3.5 py-3">
          <p className="text-[10px] leading-relaxed text-royal-900/60">
            <span className="font-bold">Server-checked.</span> Your {currencyName.toLowerCase()} balance is verified
            before every send. A gift cannot be duplicated by tapping twice, and the recipient is notified instantly.
          </p>
        </div>
      </div>
    </Modal>
  );
}
