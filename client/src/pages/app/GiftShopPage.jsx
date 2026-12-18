import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  Gift,
  HeartHandshake,
  History,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UsersRound,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Tabs from '../../components/ui/Tabs';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import GiftArtwork from '../../components/gifts/GiftArtwork';
import GiftComposer from '../../components/gifts/GiftComposer';
import { giftsApi } from '../../api';
import { useAppData } from '../../context/AppDataContext';
import { apiErrorMessage } from '../../utils/errors';
import { pluralize } from '../../utils/format';
import { cn } from '../../utils/cn';

const categories = [
  { value: 'basic', label: 'Basic gifts', icon: HeartHandshake },
  { value: 'premium', label: 'Premium gifts', icon: Sparkles },
];

const recipientNotes = [
  { icon: HeartHandshake, title: 'Your matches', description: 'A thoughtful gesture after a real conversation.' },
  { icon: UsersRound, title: 'Friends in your circles', description: 'Active co-members from your communities.' },
  { icon: ShieldCheck, title: 'Community administrators', description: 'Thank the people who keep your spaces safe.' },
  { icon: UsersRound, title: 'A whole community', description: 'Every gift lands on the community gift wall.' },
];

export default function GiftShopPage() {
  const navigate = useNavigate();
  const { wallet, coinMeta, refreshWallet } = useAppData();
  const [catalog, setCatalog] = useState([]);
  const [summary, setSummary] = useState({ sent: 0, received: 0 });
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('basic');
  const [composer, setComposer] = useState({ open: false, gift: null });

  const currencyName = coinMeta?.currencyName || 'coins';

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [catalogData, summaryData] = await Promise.all([giftsApi.catalog(), giftsApi.summary()]);
      setCatalog(catalogData.catalog || []);
      setSummary(summaryData || { sent: 0, received: 0 });
    } catch (error) {
      if (!silent) toast.error(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    refreshWallet();
  }, [load, refreshWallet]);

  const visible = catalog.filter((gift) => gift.category === category);
  const balance = Number(wallet?.balance || 0);
  const basicCount = catalog.filter((gift) => gift.category === 'basic').length;
  const premiumCount = catalog.filter((gift) => gift.category === 'premium').length;

  return (
    <div className="space-y-6">
      <Link
        to="/settings"
        className="inline-flex w-fit items-center gap-1.5 text-[11px] font-bold text-ink/45 transition hover:text-ink"
      >
        <ArrowLeft size={13} /> Back to Settings
      </Link>

      <PageHeader
        eyebrow="Small gestures, real meaning"
        title="Gift shop"
        description={`Choose a gift, add a note and send it to a match, a friend, a community administrator or an entire community. Every price is paid in ${currencyName}.`}
        actions={
          <>
            <Button variant="outline" icon={History} onClick={() => navigate('/gifts/history')}>
              Gift history
            </Button>
            <Button variant="gold" icon={Wallet} onClick={() => navigate('/wallet')}>
              {balance} {currencyName}
            </Button>
          </>
        }
      />

      <section className="relative overflow-hidden rounded-[32px] bg-ink p-5 text-white shadow-soft sm:p-7 lg:p-8">
        <span className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" />
        <span className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-royal-500/20 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">
              <Gift size={11} className="text-gold-300" /> Your gifting wallet
            </span>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <p className="font-display text-5xl font-semibold leading-none sm:text-6xl">{balance}</p>
              <div className="pb-1">
                <p className="text-sm font-bold text-gold-300">{currencyName}</p>
                <p className="text-[10px] text-white/40">available to send today</p>
              </div>
            </div>
            <p className="mt-4 max-w-lg text-[12px] leading-relaxed text-white/45">
              Gifts are deducted from your wallet after the server checks your balance. Recipients never receive coins
              from a gift — they receive the moment, the note and the notification.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="gold" icon={Wallet} onClick={() => navigate('/wallet')}>
                Top up coins
              </Button>
              <Button
                variant="outline"
                icon={RefreshCw}
                onClick={() => {
                  load({ silent: true });
                  refreshWallet();
                }}
                className="border-white/20 bg-white/10 text-white hover:border-white/35 hover:bg-white/15"
              >
                Refresh
              </Button>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
            {[
              { label: 'Gifts sent', value: summary.sent, icon: Gift },
              { label: 'Gifts received', value: summary.received, icon: HeartHandshake },
              { label: 'Gift designs', value: catalog.length, icon: Sparkles },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-3"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-400/15 text-gold-300">
                    <Icon size={16} />
                  </span>
                  <div>
                    <p className="font-display text-xl font-semibold leading-none">{item.value}</p>
                    <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white/35">{item.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          tabs={categories.map((item) => ({
            ...item,
            count: item.value === 'basic' ? basicCount : premiumCount,
          }))}
          value={category}
          onChange={setCategory}
        />
        <p className="flex items-center gap-1.5 text-[10px] font-semibold text-ink/35">
          <ShieldCheck size={12} className="text-emerald-600" /> Server-validated · no duplicate charges
        </p>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-64 rounded-3xl" />
          ))}
        </div>
      ) : visible.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((gift) => {
            const affordable = balance >= gift.priceCoins;
            return (
              <article
                key={gift.id || gift.key}
                className={cn(
                  'group relative flex h-full flex-col overflow-hidden rounded-3xl border bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-soft',
                  gift.category === 'premium' ? 'border-gold-500/25 bg-gradient-to-b from-gold-50/50 to-white' : 'border-ink/[0.06]'
                )}
              >
                {gift.category === 'premium' ? (
                  <span className="absolute right-4 top-4">
                    <Badge tone="gold" size="sm" icon={Sparkles}>
                      Premium
                    </Badge>
                  </span>
                ) : null}
                <GiftArtwork gift={gift} size="lg" />
                <h2 className="mt-4 font-display text-xl font-semibold text-ink">{gift.name}</h2>
                <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-ink/45">{gift.description}</p>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink/[0.05] pt-3">
                  <p className="inline-flex items-center gap-1.5 text-sm font-bold text-gold-700">
                    <Coins size={14} /> {gift.priceCoins}
                    <span className="text-[10px] font-semibold text-ink/35">{currencyName}</span>
                  </p>
                  <Button
                    variant={affordable ? 'gold' : 'outline'}
                    size="sm"
                    icon={Gift}
                    onClick={() => setComposer({ open: true, gift })}
                  >
                    {affordable ? 'Send gift' : 'Top up'}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
          <EmptyState
            icon={Gift}
            tone="gold"
            title="No gifts in this collection yet"
            description="An administrator can add gifts and set their prices from the admin gift catalogue."
            action={
              <Button variant="outline" onClick={() => setCategory(category === 'basic' ? 'premium' : 'basic')}>
                View {category === 'basic' ? 'premium' : 'basic'} gifts
              </Button>
            }
          />
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {recipientNotes.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gold-50 text-gold-700">
                <Icon size={17} />
              </span>
              <h3 className="mt-3 text-[13px] font-bold text-ink">{item.title}</h3>
              <p className="mt-1 text-[10px] leading-relaxed text-ink/45">{item.description}</p>
            </div>
          );
        })}
      </section>

      <div className="flex flex-col items-start justify-between gap-3 rounded-3xl border border-royal-100 bg-royal-50/60 p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-royal-600" />
          <p className="text-[11px] leading-relaxed text-royal-900/65">
            <span className="font-bold">Gifting is optional and never owed.</span> A gift is a kind gesture, not a
            transaction for affection, access or a reply. If someone asks you for gifts in exchange for attention,
            please report it.
          </p>
        </div>
        <Link
          to="/guidelines"
          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-royal-700 hover:text-royal-800"
        >
          Read the guidelines <ArrowRight size={13} />
        </Link>
      </div>

      <GiftComposer
        open={composer.open}
        onClose={() => setComposer({ open: false, gift: null })}
        gift={composer.gift}
        catalog={catalog}
        onSent={() => load({ silent: true })}
      />
    </div>
  );
}
