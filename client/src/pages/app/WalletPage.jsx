import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDownLeft,
  CheckCircle2,
  Clock3,
  Coins,
  CreditCard,
  Gift,
  History,
  Loader2,
  Receipt,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Tabs from '../../components/ui/Tabs';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { walletApi } from '../../api';
import { useAppData } from '../../context/AppDataContext';
import { apiErrorMessage } from '../../utils/errors';
import { formatDateTime, naira } from '../../utils/format';
import { cn } from '../../utils/cn';

const purchaseTone = {
  completed: 'success',
  pending: 'warning',
  processing: 'royal',
  failed: 'danger',
  abandoned: 'neutral',
};

const ledgerMeta = {
  purchase: { icon: ArrowDownLeft, className: 'bg-emerald-50 text-emerald-700', label: 'Purchase' },
  gift_sent: { icon: Gift, className: 'bg-gold-50 text-gold-700', label: 'Gift sent' },
  bonus: { icon: Sparkles, className: 'bg-royal-50 text-royal-700', label: 'Bonus' },
  refund: { icon: ArrowDownLeft, className: 'bg-royal-50 text-royal-700', label: 'Refund' },
  admin_adjustment: { icon: ShieldCheck, className: 'bg-ink/[0.05] text-ink/60', label: 'Adjustment' },
};

export default function WalletPage() {
  const { refreshWallet } = useAppData();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [overview, setOverview] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('buy');
  const [buying, setBuying] = useState('');
  const [busyReference, setBusyReference] = useState('');
  const [sandboxPurchase, setSandboxPurchase] = useState(null);
  const [verifying, setVerifying] = useState(false);

  const reference = searchParams.get('reference') || searchParams.get('trxref');

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const [overviewData, purchaseData, transactionData] = await Promise.all([
          walletApi.overview(),
          walletApi.purchases({ limit: 30 }),
          walletApi.transactions({ limit: 40 }),
        ]);
        setOverview(overviewData);
        setPurchases(purchaseData.purchases || []);
        setTransactions(transactionData.transactions || []);
        await refreshWallet();
      } catch (error) {
        if (!silent) toast.error(apiErrorMessage(error));
      } finally {
        setLoading(false);
      }
    },
    [refreshWallet]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!reference) return;
    let alive = true;
    setVerifying(true);
    walletApi
      .verifyPurchase(reference)
      .then((data) => {
        if (!alive) return;
        toast.success(
          data?.alreadyProcessed
            ? 'This payment was already confirmed. Your coins are safe.'
            : `${data?.purchase?.coins || ''} coins added to your wallet.`
        );
        load({ silent: true });
      })
      .catch((error) => {
        if (alive) toast.error(apiErrorMessage(error));
      })
      .finally(() => {
        if (!alive) return;
        setVerifying(false);
        setSearchParams(
          (current) => {
            const next = new URLSearchParams(current);
            next.delete('reference');
            next.delete('trxref');
            return next;
          },
          { replace: true }
        );
      });
    return () => {
      alive = false;
    };
  }, [reference, load, setSearchParams]);

  const wallet = overview?.wallet || null;
  const coins = overview?.coins || null;
  const payments = coins?.payments || null;
  const packages = coins?.packages || [];
  const currencyName = coins?.currencyName || 'coins';
  const balance = Number(wallet?.balance || 0);
  const canBuy = Boolean(payments?.enabled || payments?.sandbox);

  const pendingPurchases = useMemo(
    () => purchases.filter((item) => ['pending', 'processing'].includes(item.status)),
    [purchases]
  );

  const buy = async (packageKey) => {
    setBuying(packageKey);
    try {
      const data = await walletApi.createPurchase(packageKey);
      if (data?.checkout?.mode === 'paystack' && data.checkout.authorizationUrl) {
        toast.success('Opening secure Paystack checkout…');
        window.location.assign(data.checkout.authorizationUrl);
        return;
      }
      if (data?.checkout?.mode === 'sandbox') {
        setSandboxPurchase(data.purchase);
        setTab('purchases');
        load({ silent: true });
        return;
      }
      toast.success('Checkout created.');
      load({ silent: true });
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBuying('');
    }
  };

  const completeSandbox = async (purchaseReference) => {
    setBusyReference(purchaseReference);
    try {
      const data = await walletApi.completeSandbox(purchaseReference);
      toast.success(`${data?.purchase?.coins || ''} sandbox coins added.`);
      setSandboxPurchase(null);
      await load({ silent: true });
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusyReference('');
    }
  };

  const tabs = [
    { value: 'buy', label: 'Buy coins', icon: CreditCard, count: packages.length },
    { value: 'purchases', label: 'Purchases', icon: Receipt, count: purchases.length },
    { value: 'ledger', label: 'Coin activity', icon: History, count: transactions.length },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Secure coin wallet"
        title="Wallet"
        description={`Top up ${currencyName}, keep track of every purchase and see exactly where your coins went.`}
        actions={
          <>
            <Button variant="outline" icon={Gift} onClick={() => navigate('/gifts')}>
              Gift shop
            </Button>
            <Button variant="gold" icon={Coins} onClick={() => setTab('buy')}>
              Buy coins
            </Button>
          </>
        }
      />

      {verifying ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-royal-100 bg-royal-50/70 px-4 py-3 text-[11px] font-semibold text-royal-800">
          <Loader2 size={15} className="animate-spin" /> Confirming your payment with the server…
        </div>
      ) : null}

      <section className="relative overflow-hidden rounded-[32px] bg-ink p-5 text-white shadow-soft sm:p-7">
        <span className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl" />
        <span className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-royal-500/20 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">
              <Wallet size={11} className="text-gold-300" /> Available balance
            </span>
            {loading && !overview ? (
              <Skeleton className="mt-4 h-16 w-44 rounded-2xl bg-white/10" />
            ) : (
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <p className="font-display text-5xl font-semibold leading-none sm:text-6xl">{balance}</p>
                <div className="pb-1">
                  <p className="text-sm font-bold text-gold-300">{currencyName}</p>
                  <p className="text-[10px] text-white/40">ready to spend on gifts</p>
                </div>
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="gold" icon={CreditCard} onClick={() => setTab('buy')}>
                Choose a coin pack
              </Button>
              <Button
                variant="outline"
                icon={Gift}
                onClick={() => navigate('/gifts')}
                className="border-white/20 bg-white/10 text-white hover:border-white/35 hover:bg-white/15"
              >
                Send a gift
              </Button>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
            {[
              { label: 'Coins purchased', value: wallet?.totalPurchased || 0, icon: ArrowDownLeft },
              { label: 'Coins spent on gifts', value: wallet?.totalSpent || 0, icon: Gift },
              {
                label: 'Pending purchases',
                value: pendingPurchases.length,
                icon: Clock3,
              },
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

      <PaymentBanner payments={payments} />

      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'buy' ? (
        <section>
          {loading && !overview ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-56 rounded-3xl" />
              ))}
            </div>
          ) : packages.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {packages.map((item) => (
                <article
                  key={item.key}
                  className={cn(
                    'relative flex h-full flex-col overflow-hidden rounded-3xl border p-5 shadow-card',
                    item.popular
                      ? 'border-gold-500/40 bg-gradient-to-b from-gold-50/80 to-white'
                      : 'border-ink/[0.06] bg-white'
                  )}
                >
                  {item.popular ? (
                    <span className="absolute right-4 top-4">
                      <Badge tone="gold" size="sm" icon={Sparkles}>
                        Most popular
                      </Badge>
                    </span>
                  ) : null}
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold-100 text-gold-700">
                    <Coins size={22} />
                  </span>
                  <h2 className="mt-4 font-display text-2xl font-semibold text-ink">{item.name}</h2>
                  <p className="mt-0.5 text-[11px] font-semibold text-gold-700">{item.tagline}</p>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <p className="font-display text-3xl font-semibold text-ink">{item.coins}</p>
                    <span className="text-[10px] font-semibold text-ink/35">{currencyName}</span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-ink/60">{naira(item.priceNgn)}</p>
                  <div className="mt-auto pt-5">
                    <Button
                      variant={item.popular ? 'gold' : 'primary'}
                      icon={CreditCard}
                      loading={buying === item.key}
                      disabled={!canBuy || (buying && buying !== item.key)}
                      onClick={() => buy(item.key)}
                      className="w-full"
                    >
                      {payments?.sandbox && !payments?.enabled ? 'Create sandbox checkout' : 'Pay with Paystack'}
                    </Button>
                    <p className="mt-2 text-center text-[9px] leading-relaxed text-ink/30">
                      Secure checkout. Coins are credited only after server-side payment verification.
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
              <EmptyState
                icon={Coins}
                tone="gold"
                title="Coin packs are not available yet"
                description="The server has not published any coin packages. Please check back soon."
              />
            </div>
          )}
        </section>
      ) : null}

      {tab === 'purchases' ? (
        <section className="space-y-3">
          {loading && !purchases.length ? (
            <Skeleton className="h-48 rounded-3xl" />
          ) : purchases.length ? (
            purchases.map((purchase) => (
              <article
                key={purchase.id}
                className="flex flex-col gap-3 rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:flex-row sm:items-center"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-mist text-ink/50">
                  <Receipt size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-ink">{purchase.packageName}</p>
                    <Badge tone={purchaseTone[purchase.status] || 'neutral'} size="sm">
                      {purchase.status}
                    </Badge>
                    {purchase.sandbox ? (
                      <Badge tone="warning" size="sm">
                        Sandbox
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[11px] text-ink/45">
                    {purchase.coins} {currencyName} · {naira(purchase.amountNgn)} ·{' '}
                    {formatDateTime(purchase.createdAt)}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[9px] text-ink/25">{purchase.reference}</p>
                  {purchase.failureReason ? (
                    <p className="mt-1 text-[10px] font-medium text-rose-600">{purchase.failureReason}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {purchase.status === 'completed' ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                      <CheckCircle2 size={13} /> Credited
                    </span>
                  ) : purchase.sandbox && ['pending', 'processing'].includes(purchase.status) ? (
                    <Button
                      variant="outline"
                      size="sm"
                      loading={busyReference === purchase.reference}
                      onClick={() => completeSandbox(purchase.reference)}
                    >
                      Complete sandbox
                    </Button>
                  ) : null}
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
              <EmptyState
                icon={Receipt}
                tone="royal"
                title="No purchases yet"
                description="When you buy a coin pack, every attempt and its verification status will be listed here."
                action={
                  <Button variant="gold" icon={CreditCard} onClick={() => setTab('buy')}>
                    Choose a coin pack
                  </Button>
                }
              />
            </div>
          )}
        </section>
      ) : null}

      {tab === 'ledger' ? (
        <section className="space-y-2">
          {loading && !transactions.length ? (
            <Skeleton className="h-48 rounded-3xl" />
          ) : transactions.length ? (
            transactions.map((transaction) => {
              const meta = ledgerMeta[transaction.type] || ledgerMeta.admin_adjustment;
              const Icon = meta.icon;
              const positive = transaction.amount > 0;
              return (
                <article
                  key={transaction.id}
                  className="flex items-center gap-3 rounded-2xl border border-ink/[0.05] bg-white p-3.5 shadow-sm"
                >
                  <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', meta.className)}>
                    <Icon size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-bold text-ink">{transaction.description || meta.label}</p>
                    <p className="mt-0.5 text-[10px] text-ink/40">
                      {meta.label} · {formatDateTime(transaction.createdAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn('text-sm font-bold', positive ? 'text-emerald-700' : 'text-ink')}>
                      {positive ? '+' : ''}
                      {transaction.amount}
                    </p>
                    <p className="mt-0.5 text-[9px] text-ink/30">Balance {transaction.balanceAfter}</p>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
              <EmptyState
                icon={History}
                tone="neutral"
                title="No coin activity yet"
                description="Purchases, gifts and bonuses will appear here with the balance after each entry."
              />
            </div>
          )}
        </section>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700">
            <ShieldCheck size={13} /> Payment safety
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">Coins are never guessed</h2>
          <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-ink/50">
            <li>Every Paystack payment is verified again on the server before any coin is credited.</li>
            <li>The amount, currency and payment reference must match the coin pack exactly.</li>
            <li>Webhook signatures are checked and repeated events are idempotent — no double credits.</li>
            <li>Closing the checkout without paying leaves your wallet unchanged.</li>
          </ul>
        </section>
        <section className="rounded-3xl border border-gold-500/20 bg-gold-50/45 p-5">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-gold-800/60">
            <Gift size={13} /> How coins work
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">A wallet for gestures, not pressure</h2>
          <p className="mt-2 text-[11px] leading-relaxed text-gold-900/60">
            {currencyName} can only be used for gifts and catalogue items. Recipients do not receive spendable coins,
            and nobody can transfer a balance to another member. If a request for gifts ever feels like pressure,
            report it.
          </p>
        </section>
      </div>

      <Modal
        open={Boolean(sandboxPurchase)}
        onClose={() => setSandboxPurchase(null)}
        title="Development sandbox checkout"
        description="This test checkout exists only outside production. No real card is charged and no real money is involved."
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setSandboxPurchase(null)}>
              Leave pending
            </Button>
            <Button
              variant="gold"
              icon={CheckCircle2}
              loading={busyReference === sandboxPurchase?.reference}
              onClick={() => completeSandbox(sandboxPurchase?.reference)}
            >
              Complete sandbox purchase
            </Button>
          </div>
        }
      >
        {sandboxPurchase ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-mist p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-ink">{sandboxPurchase.packageName}</p>
                <Badge tone="gold" size="sm">
                  {sandboxPurchase.coins} {currencyName}
                </Badge>
              </div>
              <p className="mt-1 text-[11px] text-ink/45">
                {naira(sandboxPurchase.amountNgn)} · {sandboxPurchase.reference}
              </p>
            </div>
            <p className="text-[11px] leading-relaxed text-ink/45">
              Completing this will exercise the same idempotent crediting path as a verified Paystack payment. It is
              disabled automatically in production.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function PaymentBanner({ payments }) {
  if (!payments) {
    return (
      <div className="flex items-start gap-2.5 rounded-2xl border border-ink/[0.06] bg-white px-4 py-3">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-ink/35" />
        <p className="text-[11px] leading-relaxed text-ink/45">Payment configuration is still loading.</p>
      </div>
    );
  }

  if (payments.enabled) {
    return (
      <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-700" />
        <p className="text-[11px] leading-relaxed text-emerald-900/65">
          <span className="font-bold">Paystack checkout is enabled.</span> Payments are verified securely on the server
          before coins are credited. {payments.sandbox ? 'Test keys may be active in this environment.' : ''}
        </p>
      </div>
    );
  }

  if (payments.sandbox) {
    return (
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3">
        <Clock3 size={15} className="mt-0.5 shrink-0 text-amber-700" />
        <p className="text-[11px] leading-relaxed text-amber-900/70">
          <span className="font-bold">Development sandbox only.</span> Paystack is not configured, so a test checkout
          can be completed manually. This path is disabled in production and never charges a card.
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-rose-100 bg-rose-50/70 px-4 py-3">
      <ShieldCheck size={15} className="mt-0.5 shrink-0 text-rose-600" />
      <p className="text-[11px] leading-relaxed text-rose-900/65">
        <span className="font-bold">Coin purchases are disabled.</span> Add Paystack keys to the server configuration
        to enable secure checkout. No payment can be simulated in production.
      </p>
    </div>
  );
}
