import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  Globe2,
  ImagePlus,
  Info,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import CommunityCard from '../../components/communities/CommunityCard';
import { communitiesApi } from '../../api';
import { useAppData } from '../../context/AppDataContext';
import {
  COMMUNITY_CATEGORIES,
  COMMUNITY_VISIBILITIES,
  NIGERIAN_STATES,
  STATE_NAMES,
  communityCategoryLabel,
} from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { cn } from '../../utils/cn';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function validate(form) {
  const errors = {};
  if (form.name.trim().length < 3) errors.name = 'Give your community a name of at least 3 characters.';
  if (form.name.trim().length > 60) errors.name = 'Keep the name under 60 characters.';
  if (!form.category) errors.category = 'Choose the category that fits best.';
  if (form.description.trim().length < 30) {
    errors.description = 'Write at least 30 characters so people know what the community is for.';
  }
  if (form.description.trim().length > 1200) errors.description = 'Keep the description under 1,200 characters.';
  if (form.tags.trim()) {
    const tags = form.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (tags.length > 8) errors.tags = 'Choose up to 8 tags.';
    else if (tags.some((tag) => tag.length > 28)) errors.tags = 'Keep each tag under 28 characters.';
  }
  if (form.rules.length > 2000) errors.rules = 'Keep the rules under 2,000 characters.';
  return errors;
}

export default function CreateCommunityPage() {
  const navigate = useNavigate();
  const { refreshCounts } = useAppData();
  const [form, setForm] = useState({
    name: '',
    category: '',
    visibility: 'public',
    description: '',
    tags: '',
    state: '',
    city: '',
    rules: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [avatar, setAvatar] = useState(null);
  const [cover, setCover] = useState(null);

  const avatarRef = useRef(null);
  const coverRef = useRef(null);

  useEffect(
    () => () => {
      if (avatar?.url) URL.revokeObjectURL(avatar.url);
    },
    [avatar]
  );

  useEffect(
    () => () => {
      if (cover?.url) URL.revokeObjectURL(cover.url);
    },
    [cover]
  );

  const cities = useMemo(() => NIGERIAN_STATES[form.state] || [], [form.state]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const chooseImage = (kind, file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(file.type)) {
      toast.error('Choose a JPG, PNG, WebP or HEIC image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Images must be smaller than 8MB.');
      return;
    }
    const next = { file, url: URL.createObjectURL(file) };
    if (kind === 'avatar') setAvatar(next);
    else setCover(next);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const nextErrors = validate(form);
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      toast.error('Check the highlighted fields before creating your community.');
      document.querySelector('[data-error="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    try {
      const data = await communitiesApi.create({
        name: form.name.trim(),
        category: form.category,
        visibility: form.visibility,
        description: form.description.trim(),
        tags: form.tags,
        state: form.state,
        city: form.city.trim(),
        rules: form.rules.trim(),
      });
      const community = data.community;
      let uploadFailed = false;

      if (avatar?.file) {
        const avatarData = new FormData();
        avatarData.append('image', avatar.file, avatar.file.name);
        try {
          await communitiesApi.uploadAvatar(community.id, avatarData);
        } catch {
          uploadFailed = true;
        }
      }
      if (cover?.file) {
        const coverData = new FormData();
        coverData.append('image', cover.file, cover.file.name);
        try {
          await communitiesApi.uploadCover(community.id, coverData);
        } catch {
          uploadFailed = true;
        }
      }

      await refreshCounts();
      toast.success(
        uploadFailed
          ? 'Community created. You can retry the photos from the manage page.'
          : 'Community created. Welcome to your new room.'
      );
      navigate(`/communities/${community.id}`);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const previewCommunity = {
    id: 'preview',
    name: form.name.trim() || 'Your community name',
    description:
      form.description.trim() ||
      'A thoughtful space for people who care about the same thing. Write a description that makes the right people feel at home.',
    category: form.category || 'culture',
    visibility: form.visibility,
    avatar: avatar ? { url: avatar.url } : null,
    cover: cover ? { url: cover.url } : null,
    memberCount: 1,
    isMember: true,
    role: 'owner',
    featured: false,
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <button
        type="button"
        onClick={() => navigate('/communities')}
        className="inline-flex items-center gap-2 text-[11px] font-bold text-ink/40 transition hover:text-ink"
      >
        <ArrowLeft size={14} /> All communities
      </button>

      <section className="relative overflow-hidden rounded-[32px] bg-ink px-5 py-7 text-white shadow-[0_30px_80px_-45px_rgba(11,27,51,0.8)] sm:px-9 sm:py-9">
        <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-gold-400/20" />
        <div className="pointer-events-none absolute -right-10 -top-10 h-52 w-52 rounded-full bg-gold-500/10 blur-2xl" />
        <div className="relative max-w-2xl">
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-gold-300">
            <Sparkles size={14} /> Start a private room
          </p>
          <h1 className="mt-3 font-display text-[34px] font-semibold leading-[1.05] tracking-tight sm:text-[44px]">
            Create a community
            <span className="block text-gold-300">worth belonging to.</span>
          </h1>
          <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-white/55">
            Give people a clear reason to gather, a private chat to talk in, and rules that keep the room kind. You
            become the owner and can invite the first members.
          </p>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-50 text-gold-700">
                <UsersRound size={18} />
              </span>
              <div>
                <p className="eyebrow">Step one</p>
                <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">Name the room</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                  Keep it clear and welcoming. The best community names tell people exactly where they are.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <Field
                label="Community name"
                htmlFor="community-name"
                required
                error={errors.name}
                hint="3–60 characters. You can change it later."
              >
                <Input
                  id="community-name"
                  value={form.name}
                  onChange={(event) => update('name', event.target.value.slice(0, 60))}
                  placeholder="e.g. The Lagos Supper Club"
                  error={Boolean(errors.name)}
                  autoFocus
                />
              </Field>

              <Field label="Category" required error={errors.category} data-error={Boolean(errors.category)}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {COMMUNITY_CATEGORIES.map((category) => {
                    const active = form.category === category.value;
                    return (
                      <button
                        key={category.value}
                        type="button"
                        onClick={() => update('category', category.value)}
                        className={cn(
                          'flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition',
                          active
                            ? 'border-gold-500 bg-gold-50/70 text-ink shadow-sm'
                            : 'border-ink/[0.08] bg-white text-ink/55 hover:border-gold-400/50 hover:text-ink'
                        )}
                      >
                        <span className="text-[12px] font-semibold">{category.label}</span>
                        <span
                          className={cn(
                            'grid h-5 w-5 shrink-0 place-items-center rounded-full border',
                            active ? 'border-gold-500 bg-gold-500 text-ink' : 'border-ink/15 text-transparent'
                          )}
                        >
                          <Check size={12} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </Field>

              <Field label="Who can join?" required>
                <div className="grid gap-2 sm:grid-cols-2">
                  {COMMUNITY_VISIBILITIES.map((option) => {
                    const active = form.visibility === option.value;
                    const Icon = option.value === 'private' ? Lock : Globe2;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => update('visibility', option.value)}
                        className={cn(
                          'rounded-2xl border p-4 text-left transition',
                          active
                            ? 'border-royal-500 bg-royal-50/70 shadow-sm'
                            : 'border-ink/[0.08] bg-white hover:border-royal/30'
                        )}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-[12px] font-bold text-ink">
                            <Icon size={15} className={active ? 'text-royal-600' : 'text-ink/40'} />
                            {option.label}
                          </span>
                          <span
                            className={cn(
                              'grid h-5 w-5 place-items-center rounded-full border',
                              active ? 'border-royal-600 bg-royal-600 text-white' : 'border-ink/15 text-transparent'
                            )}
                          >
                            <Check size={12} />
                          </span>
                        </span>
                        <span className="mt-2 block text-[10px] leading-relaxed text-ink/45">{option.description}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>
            </div>
          </section>

          <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal-600">
                <Info size={18} />
              </span>
              <div>
                <p className="eyebrow">Step two</p>
                <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">Set the tone</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                  A good description is specific about who this is for and what people will do together.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <Field
                label="Description"
                htmlFor="community-description"
                required
                error={errors.description}
                hint="30–1,200 characters. This is public, so avoid private details."
              >
                <Textarea
                  id="community-description"
                  value={form.description}
                  onChange={(event) => update('description', event.target.value.slice(0, 1200))}
                  placeholder="What brings this community together? Who should join? What will members talk about, share or do?"
                  rows={6}
                  error={Boolean(errors.description)}
                  className="min-h-[150px]"
                />
                <div className="mt-1 flex justify-end">
                  <span className="text-[10px] font-semibold text-ink/30">{form.description.length}/1200</span>
                </div>
              </Field>

              <Field
                label="Interest tags"
                htmlFor="community-tags"
                error={errors.tags}
                hint="Up to 8 tags, separated by commas. These help people find the community."
              >
                <Input
                  id="community-tags"
                  value={form.tags}
                  onChange={(event) => update('tags', event.target.value.slice(0, 260))}
                  placeholder="Sunday brunch, Home cooking, Restaurant finds"
                  error={Boolean(errors.tags)}
                />
              </Field>
            </div>
          </section>

          <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                <ShieldCheck size={18} />
              </span>
              <div>
                <p className="eyebrow">Step three</p>
                <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">Make the room safe</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                  Write the few expectations that matter. You can refine them later with your moderators.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="State" htmlFor="community-state" hint="Optional. Helps people find local circles.">
                  <Select
                    id="community-state"
                    value={form.state}
                    onChange={(event) => {
                      update('state', event.target.value);
                      update('city', '');
                    }}
                  >
                    <option value="">No specific state</option>
                    {STATE_NAMES.map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="City or town" htmlFor="community-city" hint="Optional.">
                  <Input
                    id="community-city"
                    value={form.city}
                    onChange={(event) => update('city', event.target.value.slice(0, 60))}
                    placeholder={cities[0] || 'e.g. Lagos'}
                    list="community-city-options"
                  />
                  <datalist id="community-city-options">
                    {cities.map((city) => (
                      <option key={city} value={city} />
                    ))}
                  </datalist>
                </Field>
              </div>

              <Field
                label="Community rules"
                htmlFor="community-rules"
                error={errors.rules}
                hint="Optional, up to 2,000 characters. Keep them short enough to remember."
              >
                <Textarea
                  id="community-rules"
                  value={form.rules}
                  onChange={(event) => update('rules', event.target.value.slice(0, 2000))}
                  rows={5}
                  placeholder="What is welcome here? What is not? How should members handle disagreement or private information?"
                  error={Boolean(errors.rules)}
                />
                <div className="mt-1 flex justify-end">
                  <span className="text-[10px] font-semibold text-ink/30">{form.rules.length}/2000</span>
                </div>
              </Field>
            </div>
          </section>

          <section className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-50 text-gold-700">
                <Camera size={18} />
              </span>
              <div>
                <p className="eyebrow">Optional</p>
                <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">Give it a face</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/45">
                  A clear profile picture and a warm cover image help people recognise the room. You can add or change
                  these later.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
              <div>
                <p className="label">Profile picture</p>
                <input
                  ref={avatarRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  className="hidden"
                  onChange={(event) => {
                    chooseImage('avatar', event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => avatarRef.current?.click()}
                  className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-3xl border border-dashed border-ink/15 bg-mist/50 text-ink/35 transition hover:border-gold-500 hover:text-gold-700"
                >
                  {avatar ? (
                    <img src={avatar.url} alt="Community profile preview" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex flex-col items-center gap-2 px-3 text-center">
                      <ImagePlus size={26} />
                      <span className="text-[10px] font-bold uppercase tracking-wide">Add photo</span>
                    </span>
                  )}
                </button>
                {avatar ? (
                  <button
                    type="button"
                    onClick={() => setAvatar(null)}
                    className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-red-600 hover:text-red-700"
                  >
                    <X size={11} /> Remove photo
                  </button>
                ) : null}
              </div>

              <div>
                <p className="label">Cover image</p>
                <input
                  ref={coverRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  className="hidden"
                  onChange={(event) => {
                    chooseImage('cover', event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => coverRef.current?.click()}
                  className="relative grid aspect-[16/7] w-full place-items-center overflow-hidden rounded-3xl border border-dashed border-ink/15 bg-ink/95 text-white/45 transition hover:border-gold-400/60 hover:text-gold-200"
                >
                  {cover ? (
                    <img src={cover.url} alt="Community cover preview" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex flex-col items-center gap-2 px-4 text-center">
                      <ImagePlus size={26} />
                      <span className="text-[10px] font-bold uppercase tracking-wide">Choose a wide cover image</span>
                      <span className="text-[9px] font-medium text-white/30">1600 × 900 works best</span>
                    </span>
                  )}
                </button>
                {cover ? (
                  <button
                    type="button"
                    onClick={() => setCover(null)}
                    className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-red-600 hover:text-red-700"
                  >
                    <X size={11} /> Remove cover
                  </button>
                ) : null}
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-4 self-start xl:sticky xl:top-24">
          <div>
            <p className="eyebrow">Live preview</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink">How it will look</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-ink/40">
              You can change every detail after creating the community.
            </p>
          </div>

          <CommunityCard community={previewCommunity} />

          <div className="rounded-3xl border border-gold-500/20 bg-gold-50/50 p-5">
            <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-gold-800/60">
              <Lock size={11} /> Private by default in practice
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-gold-900/60">
              Even public communities do not publish posts to a global feed. Chats, shared photos and the member list
              stay inside the community.
            </p>
          </div>

          <div className="rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card">
            <div className="flex items-start gap-2.5">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-700" />
              <div>
                <p className="text-[11px] font-bold text-ink">You will be the owner</p>
                <p className="mt-1 text-[10px] leading-relaxed text-ink/45">
                  Owners can appoint administrators and moderators, review join requests, moderate content and transfer
                  ownership later. Protect this role carefully.
                </p>
              </div>
            </div>
            <Button
              type="submit"
              variant="gold"
              size="lg"
              className="mt-4 w-full"
              loading={submitting}
              icon={Sparkles}
            >
              Create community
            </Button>
            <button
              type="button"
              onClick={() => navigate('/communities')}
              disabled={submitting}
              className="mt-2 w-full rounded-full px-4 py-2.5 text-[11px] font-bold text-ink/40 transition hover:bg-ink/[0.04] hover:text-ink disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          <div className="rounded-2xl border border-royal-100 bg-royal-50/60 px-4 py-3">
            <p className="flex items-start gap-2 text-[10px] leading-relaxed text-royal-900/60">
              <Info size={12} className="mt-0.5 shrink-0" />
              Public community descriptions appear in discovery. Anything you write here should be safe to show to
              anyone signed in to EKORA.
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
}
