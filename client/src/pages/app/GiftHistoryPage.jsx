import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Coins, Gift, History, Inbox, RefreshCw, Send, Sparkles, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Tabs from '../../components/ui/Tabs';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import GiftCard from '../../components/gifts/GiftCard';
import { giftsApi } from '../../api';
import { useAppData } from '../../context/AppDataContext';
import { apiErrorMessage } from '../../utils/errors';

export default function GiftHistoryPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { wallet, coinMeta } = useAppData();
  const requestedTab = searchParams.get('tab');
  const tab = requestedTab === 'sent' ? 'sent' : 'received';
  const [received, setReceived] = useState([]);
  const [sent, setSent] = useState([]);
  const [summary, setSummary] = useState({ sent: 0, received: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [receivedData, sentData, summaryData] = await Promise.all([
        giftsApi.received({ limit: 50 }),
        giftsApi.sent({ limit: 50 }),
        giftsApi.summary(),
      ]);
      setReceived(receivedData.gifts || []);
      setSent(sentData.gifts || []);
      setSummary(summaryData || { sent: 0, received: 0 });
    } catch (error) {
      if (!silent) toast.error(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onGift = (event) => {
      const direction = event?.detail?.direction;
      if (direction === 'received' || direction === 'sent') load({ silent: true });
    };
    window.addEventListener('ekora:gift-celebration', onGift);
    return () => window.removeEventListener('ekora:gift-celebration', onGift);
  }, [load]);

  const changeTab = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'received') next.delete('tab');
    else next.set('tab', value);
    setSearchParams(next, { replace: true });
  };

  const visible = tab === 'sent' ? sent : received;
  const currencyName = coinMeta?.currencyName || 'coins';
  const balance = Number(wallet?.balance || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Every gesture, remembered"
        title="Gift history"
        description="See the gifts you have received and the moments you have sent. Gifts are private to the sender and recipient, except on community gift walls."
        actions={
          <>
            <Button variant="outline" icon={Wallet} onClick={() => navigate('/wallet')}>
              {balance} {currencyName}
            </Button>
            <Button variant="gold" icon={Gift} onClick={() => navigate('/gifts')}>
              Gift shop
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-3xl bg-ink p-4 text-white shadow-card sm:p-5">
          <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gold-400/20 blur-2xl" />
          <div className="relative flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-400/15 text-gold-300">
              <Inbox size={18} />
            </span>
            <div>
              <p className="font-display text-3xl font-semibold leading-none">{summary.received}</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/40">Gifts received</p>
            </div>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4 sm:p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-50 text-gold-700">
            <Send size={18} />
          </span>
          <div>
            <p className="font-display text-3xl font-semibold leading-none text-ink">{summary.sent}</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-ink/35">Gifts sent</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4 sm:p-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal-600">
            <Coins size={18} />
          </span>
          <div>
            <p className="font-display text-3xl font-semibold leading-none text-ink">{balance}</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-ink/35">
              {currencyName} available
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          tabs={[
            { value: 'received', label: 'Received', icon: Inbox, count: summary.received },
            { value: 'sent', label: 'Sent', icon: Send, count: summary.sent },
          ]}
          value={tab}
          onChange={changeTab}
        />
        <Button
          variant="outline"
          size="sm"
          icon={RefreshCw}
          loading={loading}
          disabled={loading}
          onClick={() => load()}
          className="self-start"
        >
          Refresh
        </Button>
      </div>

      {loading && !visible.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-56 rounded-3xl" />
          ))}
        </div>
      ) : visible.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((gift) => (
            <GiftCard key={gift.id} gift={gift} mode={tab} />
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
          <EmptyState
            icon={tab === 'received' ? Gift : Sparkles}
            tone={tab === 'received' ? 'gold' : 'royal'}
            title={tab === 'received' ? 'No gifts received yet' : 'You have not sent a gift yet'}
            description={
              tab === 'received'
                ? 'When someone sends you a rose, a crown or a celebration, it will appear here with their note.'
                : 'A thoughtful gift can say what a message cannot. Explore the gift shop when the moment feels right.'
            }
            action={
              <Button variant="gold" icon={Gift} onClick={() => navigate('/gifts')}>
                Browse the gift shop
              </Button>
            }
            secondaryAction={
              tab === 'received' ? (
                <Button variant="outline" icon={History} onClick={() => changeTab('sent')}>
                  See sent gifts
                </Button>
              ) : (
                <Button variant="outline" icon={Inbox} onClick={() => changeTab('received')}>
                  See received gifts
                </Button>
              )
            }
          />
        </div>
      )}

      <p className="rounded-2xl border border-ink/[0.06] bg-white px-4 py-3 text-[10px] leading-relaxed text-ink/40">
        Gift prices are set by the EKORA team and stored in the catalogue. Your wallet and gift ledger are kept on the
        server; a gift can only be sent once per request, even if the button is tapped twice.
      </p>
    </div>
  );
}
