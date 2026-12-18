import { useCallback, useEffect, useState } from 'react';
import { Coins, Gift, HeartHandshake, RefreshCw, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import Badge from '../ui/Badge';
import EmptyState from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';
import GiftCard from './GiftCard';
import { communitiesApi } from '../../api';
import { useAppData } from '../../context/AppDataContext';
import { useSocket } from '../../context/SocketContext';
import { apiErrorMessage } from '../../utils/errors';
import { pluralize } from '../../utils/format';

export default function CommunityGiftWall({ community, onSendGift }) {
  const { coinMeta } = useAppData();
  const { socket } = useSocket();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const currencyName = coinMeta?.currencyName || 'coins';

  const load = useCallback(
    async ({ before = null, append = false, silent = false } = {}) => {
      if (!community?.id) return;
      if (!append && !silent) setLoading(true);
      if (append) setLoadingMore(true);
      try {
        const result = await communitiesApi.gifts(community.id, {
          limit: 24,
          before: before || undefined,
        });
        setData((current) =>
          append && current
            ? {
                ...result,
                gifts: [...current.gifts, ...result.gifts],
              }
            : result
        );
      } catch (error) {
        if (!silent) toast.error(apiErrorMessage(error));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [community?.id]
  );

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  useEffect(() => {
    if (!community?.id) return undefined;
    const matchesCommunity = (payload) => {
      const communityId = payload?.communityId || payload?.gift?.community?.id;
      return String(communityId || '') === String(community.id);
    };
    const onCommunityGift = (payload) => {
      if (matchesCommunity(payload)) load({ silent: true });
    };
    const onLocalGift = (event) => {
      if (matchesCommunity(event.detail)) load({ silent: true });
    };
    socket?.on('community:gift', onCommunityGift);
    window.addEventListener('ekora:community-gift', onLocalGift);
    window.addEventListener('ekora:gift-celebration', onLocalGift);
    return () => {
      socket?.off('community:gift', onCommunityGift);
      window.removeEventListener('ekora:community-gift', onLocalGift);
      window.removeEventListener('ekora:gift-celebration', onLocalGift);
    };
  }, [socket, community?.id, load]);

  const gifts = data?.gifts || [];
  const summary = data?.summary || { totalGifts: 0, totalCoins: 0, supporterCount: 0 };
  const supporters = data?.topSupporters || [];

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-[32px] bg-ink p-5 text-white shadow-soft sm:p-7">
        <span className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-gold-400/20 blur-3xl" />
        <span className="pointer-events-none absolute -bottom-20 -left-10 h-52 w-52 rounded-full bg-royal-500/25 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">
              <Sparkles size={11} className="text-gold-300" /> Community gift wall
            </p>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-tight sm:text-4xl">
              Generosity, on the record
            </h2>
            <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-white/45">
              Every gift here was paid for with {currencyName} and delivered through the server. Supporter names are
              only visible to active members of {community.name}.
            </p>
          </div>
          <Button variant="gold" icon={Gift} onClick={onSendGift} className="shrink-0">
            Send a gift
          </Button>
        </div>

        <div className="relative mt-6 grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-white/35">
              <Gift size={11} className="text-gold-300" /> Gifts received
            </p>
            <p className="mt-1.5 font-display text-2xl font-semibold">{summary.totalGifts}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-white/35">
              <Coins size={11} className="text-gold-300" /> Coins gifted
            </p>
            <p className="mt-1.5 font-display text-2xl font-semibold">{summary.totalCoins}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
            <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-white/35">
              <HeartHandshake size={11} className="text-gold-300" /> Supporters
            </p>
            <p className="mt-1.5 font-display text-2xl font-semibold">{summary.supporterCount}</p>
          </div>
        </div>
      </section>

      {supporters.length ? (
        <section className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Leading with generosity</p>
              <h3 className="mt-1 font-display text-xl font-semibold text-ink">Top supporters</h3>
            </div>
            <Badge tone="gold" size="sm" icon={Sparkles}>
              All time
            </Badge>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
            {supporters.map((supporter, index) => (
              <div
                key={supporter.id || index}
                className="flex items-center gap-2.5 rounded-2xl border border-ink/[0.05] bg-mist/50 p-3"
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white text-[9px] font-bold text-gold-700 shadow-sm">
                  {index + 1}
                </span>
                <Avatar src={supporter.photo} name={supporter.firstName} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-bold text-ink">
                    {supporter.firstName}
                    {supporter.lastInitial ? ` ${supporter.lastInitial}.` : ''}
                  </p>
                  <p className="mt-0.5 text-[9px] text-ink/40">
                    {supporter.coins} coins · {pluralize(supporter.gifts, 'gift')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">The wall</p>
            <h3 className="mt-1 font-display text-2xl font-semibold text-ink">Gifts from the community</h3>
          </div>
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={() => load()}
            loading={loading}
            disabled={loading}
            className="self-start"
          >
            Refresh
          </Button>
        </div>

        {loading && !data ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-56 rounded-3xl" />
            ))}
          </div>
        ) : gifts.length ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {gifts.map((gift) => (
                <GiftCard key={gift.id} gift={gift} mode="wall" />
              ))}
            </div>
            {data?.meta?.hasMore ? (
              <div className="flex justify-center pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  loading={loadingMore}
                  onClick={() => load({ before: data.meta.nextBefore, append: true })}
                >
                  Load older gifts
                </Button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
            <EmptyState
              icon={Gift}
              tone="gold"
              title="The wall is waiting for its first gift"
              description={`Be the first to celebrate ${community.name} with a rose, a crown or a full celebration.`}
              action={
                <Button variant="gold" icon={Gift} onClick={onSendGift}>
                  Send the first gift
                </Button>
              }
            />
          </div>
        )}
      </section>
    </div>
  );
}
