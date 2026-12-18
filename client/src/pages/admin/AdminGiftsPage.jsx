import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Coins,
  Gift,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import Tabs from '../../components/ui/Tabs';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { Skeleton } from '../../components/ui/Skeleton';
import GiftArtwork from '../../components/gifts/GiftArtwork';
import { adminApi } from '../../api';
import { apiErrorMessage } from '../../utils/errors';
import { cn } from '../../utils/cn';

const categories = [
  { value: 'basic', label: 'Basic gifts' },
  { value: 'premium', label: 'Premium gifts' },
];

const animations = [
  { value: 'none', label: 'Still' },
  { value: 'sparkle', label: 'Sparkle' },
  { value: 'hearts', label: 'Floating hearts' },
  { value: 'confetti', label: 'Confetti' },
  { value: 'fireworks', label: 'Fireworks' },
];

const emptyForm = {
  key: '',
  name: '',
  description: '',
  category: 'basic',
  priceCoins: 10,
  icon: '🎁',
  animation: 'sparkle',
  sortOrder: 0,
  active: true,
};

function formFrom(gift) {
  if (!gift) return { ...emptyForm };
  return {
    key: gift.key || '',
    name: gift.name || '',
    description: gift.description || '',
    category: gift.category || 'basic',
    priceCoins: gift.priceCoins ?? 10,
    icon: gift.icon || '🎁',
    animation: gift.animation || 'none',
    sortOrder: gift.sortOrder ?? 0,
    active: gift.active !== false,
  };
}

export default function AdminGiftsPage() {
  const [catalog, setCatalog] = useState([]);
  const [stats, setStats] = useState({ activeGifts: 0, giftsSent: 0, coinsSpent: 0 });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState('');

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await adminApi.gifts();
      setCatalog(data.catalog || []);
      setStats(data.stats || { activeGifts: 0, giftsSent: 0, coinsSpent: 0 });
    } catch (error) {
      if (!silent) toast.error(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => ({
      all: catalog.length,
      basic: catalog.filter((item) => item.category === 'basic').length,
      premium: catalog.filter((item) => item.category === 'premium').length,
    }),
    [catalog]
  );

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    return catalog.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (status === 'active' && !item.active) return false;
      if (status === 'inactive' && item.active) return false;
      if (!search) return true;
      return [item.name, item.key, item.description]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search));
    });
  }, [catalog, category, status, query]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (gift) => {
    setEditing(gift);
    setForm(formFrom(gift));
    setFormError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setForm({ ...emptyForm });
    setFormError('');
  };

  const update = (field) => (event) => {
    const value = event?.target ? event.target.value : event;
    setForm((current) => ({ ...current, [field]: value }));
  };

  const save = async (event) => {
    event?.preventDefault?.();
    setFormError('');
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      priceCoins: Number(form.priceCoins),
      icon: form.icon.trim(),
      animation: form.animation,
      sortOrder: Number(form.sortOrder) || 0,
      active: Boolean(form.active),
    };
    if (!editing) payload.key = form.key.trim().toLowerCase();

    if (payload.name.length < 2) {
      setFormError('Give the gift a name of at least 2 characters.');
      return;
    }
    if (!payload.icon) {
      setFormError('Add an emoji or short icon for the gift.');
      return;
    }
    if (!Number.isInteger(payload.priceCoins) || payload.priceCoins < 1) {
      setFormError('The price must be a whole number of coins, at least 1.');
      return;
    }
    if (!editing && !/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(payload.key)) {
      setFormError('The gift key must use lowercase letters, numbers and hyphens.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await adminApi.updateGift(editing.id, payload);
        toast.success(`${payload.name} updated.`);
      } else {
        await adminApi.createGift(payload);
        toast.success(`${payload.name} added to the catalogue.`);
      }
      setFormOpen(false);
      setEditing(null);
      setForm({ ...emptyForm });
      await load({ silent: true });
    } catch (error) {
      const message = apiErrorMessage(error);
      setFormError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (gift) => {
    setTogglingId(gift.id);
    try {
      await adminApi.updateGift(gift.id, { active: !gift.active });
      toast.success(`${gift.name} ${gift.active ? 'hidden from' : 'returned to'} the gift shop.`);
      await load({ silent: true });
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setTogglingId('');
    }
  };

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-[28px] bg-ink p-5 text-white shadow-soft sm:p-7">
        <span className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-gold-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">
              <Gift size={11} className="text-gold-300" /> Coin economy
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-tight">Gift catalogue</h1>
            <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-white/45">
              Manage the gifts members can send, set their coin prices and control what appears in the gift shop. Prices
              here are charged to wallets by the server.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="outline"
              icon={RefreshCw}
              onClick={() => load()}
              loading={loading}
              disabled={loading}
              className="border-white/20 bg-white/10 text-white hover:border-white/35 hover:bg-white/15"
            >
              Refresh
            </Button>
            <Button variant="gold" icon={Plus} onClick={openCreate}>
              Add gift
            </Button>
          </div>
        </div>

        <div className="relative mt-6 grid gap-2.5 sm:grid-cols-3">
          {[
            { label: 'Active gifts', value: stats.activeGifts, icon: Sparkles },
            { label: 'Gifts sent', value: stats.giftsSent, icon: Gift },
            { label: 'Coins spent on gifts', value: stats.coinsSpent, icon: Coins },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
                <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-white/35">
                  <Icon size={11} className="text-gold-300" /> {item.label}
                </p>
                <p className="mt-1.5 font-display text-2xl font-semibold">{item.value}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          tabs={[
            { value: 'all', label: 'All gifts', count: counts.all },
            { value: 'basic', label: 'Basic', count: counts.basic },
            { value: 'premium', label: 'Premium', count: counts.premium },
          ]}
          value={category}
          onChange={setCategory}
          size="sm"
          className="self-start"
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/30"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value.slice(0, 60))}
              placeholder="Search gifts or keys"
              className="field py-2.5 pl-10 text-xs sm:w-64"
              aria-label="Search gift catalogue"
            />
          </div>
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="py-2.5 text-xs sm:w-40"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Hidden only</option>
          </Select>
          <Button variant="outline" size="sm" icon={Plus} onClick={openCreate} className="hidden sm:inline-flex">
            New gift
          </Button>
        </div>
      </div>

      {loading && !catalog.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-56 rounded-3xl" />
          ))}
        </div>
      ) : visible.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((gift) => (
            <article
              key={gift.id}
              className={cn(
                'relative flex h-full flex-col overflow-hidden rounded-3xl border bg-white p-5 shadow-card',
                gift.category === 'premium' ? 'border-gold-500/25 bg-gradient-to-b from-gold-50/40 to-white' : 'border-ink/[0.06]',
                !gift.active && 'opacity-70'
              )}
            >
              <div className="flex items-start gap-3">
                <GiftArtwork gift={gift} size="sm" animated={false} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="truncate text-sm font-bold text-ink">{gift.name}</h2>
                    {gift.category === 'premium' ? (
                      <Badge tone="gold" size="sm">
                        Premium
                      </Badge>
                    ) : null}
                    {!gift.active ? (
                      <Badge tone="neutral" size="sm">
                        Hidden
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[9px] text-ink/30">{gift.key}</p>
                </div>
              </div>

              <p className="mt-3 line-clamp-2 min-h-[32px] text-[11px] leading-relaxed text-ink/45">
                {gift.description || 'No description yet.'}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge tone="royal" size="sm" icon={Coins}>
                  {gift.priceCoins} coins
                </Badge>
                <Badge tone="neutral" size="sm" icon={Sparkles}>
                  {animations.find((item) => item.value === gift.animation)?.label || 'Still'}
                </Badge>
                <span className="text-[9px] font-semibold text-ink/30">Order {gift.sortOrder}</span>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-ink/[0.05] pt-3">
                <Button variant="outline" size="sm" icon={Pencil} onClick={() => openEdit(gift)}>
                  Edit
                </Button>
                <button
                  type="button"
                  onClick={() => toggleActive(gift)}
                  disabled={togglingId === gift.id}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold transition disabled:opacity-50',
                    gift.active
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-ink/[0.05] text-ink/50 hover:bg-ink/[0.08]'
                  )}
                >
                  {gift.active ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                  {gift.active ? 'Active' : 'Hidden'}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-ink/[0.06] bg-white shadow-card">
          <EmptyState
            icon={Gift}
            tone="gold"
            title={catalog.length ? 'No gifts match this view' : 'The catalogue is empty'}
            description={
              catalog.length
                ? 'Try a different category, status or search term.'
                : 'Add the first gift so members have something to send. Prices are charged in coins.'
            }
            action={
              <Button
                variant="gold"
                icon={catalog.length ? RefreshCw : Plus}
                onClick={() => {
                  if (!catalog.length) {
                    openCreate();
                    return;
                  }
                  setQuery('');
                  setCategory('all');
                  setStatus('all');
                }}
              >
                {catalog.length ? 'Clear filters' : 'Add the first gift'}
              </Button>
            }
          />
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? `Edit ${editing.name}` : 'Add a gift'}
        description="The icon can be any emoji. Prices are whole coins and immediately apply to new gift sends."
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={closeForm} disabled={saving}>
              Cancel
            </Button>
            <Button variant="gold" icon={Gift} loading={saving} onClick={save}>
              {editing ? 'Save changes' : 'Add to catalogue'}
            </Button>
          </div>
        }
      >
        <form className="space-y-4" onSubmit={save}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Gift name" htmlFor="gift-name" required>
              <Input
                id="gift-name"
                value={form.name}
                onChange={update('name')}
                maxLength={80}
                placeholder="A single rose"
                error={Boolean(formError && form.name.trim().length < 2)}
              />
            </Field>
            <Field
              label="Gift key"
              htmlFor="gift-key"
              required={!editing}
              hint={editing ? 'Keys cannot be changed after creation.' : 'Lowercase letters, numbers and hyphens.'}
            >
              <Input
                id="gift-key"
                value={form.key}
                onChange={update('key')}
                maxLength={60}
                placeholder="rose"
                disabled={Boolean(editing)}
                className={editing ? 'bg-mist text-ink/50' : ''}
              />
            </Field>
          </div>

          <Field label="Description" htmlFor="gift-description" hint={`${form.description.length}/300 characters`}>
            <Textarea
              id="gift-description"
              value={form.description}
              onChange={update('description')}
              maxLength={300}
              rows={3}
              placeholder="What makes this gift feel right?"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Category" htmlFor="gift-category" required>
              <Select id="gift-category" value={form.category} onChange={update('category')}>
                {categories.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Price (coins)" htmlFor="gift-price" required>
              <Input
                id="gift-price"
                type="number"
                min={1}
                max={1000000}
                step={1}
                value={form.priceCoins}
                onChange={update('priceCoins')}
              />
            </Field>
            <Field label="Display order" htmlFor="gift-order">
              <Input
                id="gift-order"
                type="number"
                min={0}
                max={9999}
                step={1}
                value={form.sortOrder}
                onChange={update('sortOrder')}
              />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Icon" htmlFor="gift-icon" required hint="An emoji, e.g. 🌹 or 🏆">
              <Input
                id="gift-icon"
                value={form.icon}
                onChange={update('icon')}
                maxLength={16}
                placeholder="🌹"
                className="text-lg"
              />
            </Field>
            <Field label="Animation" htmlFor="gift-animation">
              <Select id="gift-animation" value={form.animation} onChange={update('animation')}>
                {animations.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-ink/[0.06] bg-mist/60 p-3.5">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) => setForm((current) => ({ ...current, active: event.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded border-ink/20 text-royal-600"
            />
            <span>
              <span className="block text-[12px] font-bold text-ink">Show in the gift shop</span>
              <span className="mt-0.5 block text-[10px] leading-relaxed text-ink/40">
                Hidden gifts keep their history but can no longer be sent or bought.
              </span>
            </span>
          </label>

          {formError ? (
            <p className="rounded-2xl bg-rose-50 px-3.5 py-2.5 text-[11px] font-medium text-rose-700">{formError}</p>
          ) : null}
        </form>
      </Modal>
    </div>
  );
}
