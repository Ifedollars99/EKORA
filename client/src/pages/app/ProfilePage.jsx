import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Church,
  Crown,
  Eye,
  GraduationCap,
  Heart,
  HeartHandshake,
  MapPin,
  Pencil,
  Ruler,
  Shield,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import Badge, { PlanBadge, VerifiedBadge } from '../../components/ui/Badge';
import { StaticChip } from '../../components/ui/Chips';
import { Skeleton } from '../../components/ui/Skeleton';
import InfoRow from '../../components/ui/InfoRow';
import PhotoManager from '../../components/profile/PhotoManager';
import StoriesTray from '../../components/stories/StoriesTray';
import { profileApi } from '../../api';
import { assetUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
  educationLabel,
  genderLabel,
  intentionLabel,
  intentionLabels,
  LIFESTYLE_LABELS,
  LIFESTYLE_QUESTIONS,
  maritalLabel,
  MEMBERSHIP_PLANS,
  preferenceGenderLabel,
  religionLabel,
} from '../../constants';
import { apiErrorMessage } from '../../utils/errors';
import { formatDate, memberSince } from '../../utils/format';
import { cn } from '../../utils/cn';

const planNames = { free: 'EKORA Free', gold: 'EKORA Gold', premium: 'EKORA Premium' };

export default function ProfilePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, refresh } = useAuth();
  const [profile, setProfile] = useState(user?.profile || null);
  const [loading, setLoading] = useState(!user?.profile);
  const [verificationBusy, setVerificationBusy] = useState(false);
  const [boostBusy, setBoostBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await profileApi.me();
      setProfile(data.profile || null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const plan = user?.membership?.plan || 'free';
  const boostsRemaining = user?.membership?.boostsRemaining || 0;
  const messageLimit = MEMBERSHIP_PLANS[plan]?.messagesPerDay ?? null;
  const verification = profile?.verification?.status || 'unverified';
  const photos = profile?.photos || [];
  const primaryPhoto = photos.find((photo) => photo.isPrimary)?.url || photos[0]?.url || profile?.photo;

  const lifestyle = useMemo(() => {
    if (!profile?.lifestyle) return [];
    return Object.entries(profile.lifestyle)
      .filter(([, value]) => value)
      .map(([key, value]) => ({
        key,
        label: LIFESTYLE_QUESTIONS[key] || key,
        value: LIFESTYLE_LABELS[key]?.[value] || value,
      }));
  }, [profile?.lifestyle]);

  const requestVerification = async () => {
    setVerificationBusy(true);
    try {
      const response = await profileApi.requestVerification();
      setProfile((current) =>
        current ? { ...current, verification: { ...current.verification, status: 'pending' } } : current
      );
      toast.success(response.message || 'Verification requested.');
      refresh();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setVerificationBusy(false);
    }
  };

  const boost = async () => {
    setBoostBusy(true);
    try {
      const response = await profileApi.boost();
      const boostedUntil = response.data?.boostedUntil;
      setProfile((current) => (current ? { ...current, boostedUntil, boosted: true } : current));
      await refresh();
      toast.success(response.message || 'Your profile is boosted for 30 minutes.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBoostBusy(false);
    }
  };

  if (loading && !profile) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Your corner of EKORA" title="My profile" description="Loading your profile…" />
        <div className="overflow-hidden rounded-[32px] bg-white shadow-card">
          <div className="grid lg:grid-cols-[320px_1fr]">
            <Skeleton className="aspect-[4/5] rounded-none" />
            <div className="space-y-4 p-6">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-24 w-full rounded-2xl" />
              <div className="flex gap-2">
                <Skeleton className="h-11 w-32 rounded-full" />
                <Skeleton className="h-11 w-32 rounded-full" />
              </div>
            </div>
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-3xl lg:col-span-2" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Your corner of EKORA" title="My profile" />
        <div className="card p-10 text-center">
          <p className="font-display text-2xl font-semibold text-ink">We couldn’t load your profile</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink/50">
            Check your connection and try again. If this continues, sign out and back in.
          </p>
          <Button className="mt-5" onClick={load} loading={loading}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
  const location = [profile.city, profile.state].filter(Boolean).join(', ');
  const completion = Math.max(0, Math.min(100, Number(profile.completion) || 0));
  const age = profile.age;
  const relationshipIntents = profile.relationshipIntents?.length
    ? profile.relationshipIntents
    : profile.relationshipIntent
      ? [profile.relationshipIntent]
      : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your corner of EKORA"
        title="My profile"
        description="This is how you show up. Keep it honest, current and unmistakably you — then let the right people find you."
        actions={
          <>
            <Button variant="outline" icon={Crown} onClick={() => navigate('/membership')}>
              Membership
            </Button>
            <Button variant="primary" icon={Pencil} onClick={() => navigate('/profile/edit')}>
              Edit profile
            </Button>
          </>
        }
      />

      <section className="overflow-hidden rounded-[32px] bg-ink text-white shadow-soft">
        <div className="grid lg:grid-cols-[340px_minmax(0,1fr)]">
          <div className="relative min-h-[340px] overflow-hidden bg-ink-800 sm:min-h-[420px] lg:min-h-[460px]">
            {primaryPhoto ? (
              <img
                src={assetUrl(primaryPhoto)}
                alt={`${profile.firstName}'s profile`}
                className="absolute inset-0 h-full w-full object-cover object-top"
              />
            ) : (
              <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-royal-700 to-ink-950">
                <Avatar src={null} name={profile.firstName} size={120} />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-ink/10 lg:to-ink" />
            <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
              {verification === 'verified' ? <VerifiedBadge showLabel /> : null}
              {plan !== 'free' ? <PlanBadge tier={plan} /> : null}
              {profile.boosted ? (
                <Badge tone="white" icon={Zap} size="sm">
                  Boosted
                </Badge>
              ) : null}
            </div>
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 lg:hidden">
              <div>
                <p className="font-display text-3xl font-semibold">
                  {fullName}
                  {age ? <span className="text-white/55">, {age}</span> : null}
                </p>
                <p className="mt-1 text-[11px] font-medium text-white/55">{location}</p>
              </div>
            </div>
          </div>

          <div className="relative flex flex-col justify-center p-6 sm:p-8 lg:p-10">
            <div className="pointer-events-none absolute right-0 top-0 h-48 w-48 rounded-full bg-gold-400/10 blur-3xl" />
            <div className="relative">
              <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-gold-300">
                <Sparkles size={12} /> {profile.isOnline ? 'Active on EKORA now' : 'Your EKORA profile'}
              </p>
              <h1 className="mt-3 hidden font-display text-4xl font-semibold leading-tight tracking-tight lg:block xl:text-5xl">
                {fullName}
                {age ? <span className="font-normal text-white/45">, {age}</span> : null}
              </h1>
              <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-medium text-white/55">
                {location ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={13} className="text-gold-300" /> {location}
                  </span>
                ) : null}
                {profile.occupation ? (
                  <span className="inline-flex items-center gap-1.5">
                    <BriefcaseBusiness size={13} className="text-gold-300" /> {profile.occupation}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={13} className="text-gold-300" /> Joined {memberSince(profile.memberSince)}
                </span>
              </p>
              <p className="mt-5 max-w-xl text-[13px] leading-relaxed text-white/65">
                {profile.bio || 'Your story is still unwritten. Add a short bio to help people understand who you are.'}
              </p>

              {relationshipIntents.length ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {relationshipIntents.map((intent) => (
                    <StaticChip key={intent} tone="gold" icon={HeartHandshake}>
                      {intentionLabel(intent)}
                    </StaticChip>
                  ))}
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap gap-2">
                <Button variant="gold" icon={Pencil} onClick={() => navigate('/profile/edit')}>
                  Edit profile
                </Button>
                {boostsRemaining > 0 ? (
                  <Button
                    variant="outline"
                    icon={Zap}
                    onClick={boost}
                    loading={boostBusy}
                    className="border-white/20 bg-white/5 text-white hover:border-white/35 hover:bg-white/10"
                  >
                    Boost for 30 min
                  </Button>
                ) : (
                  <Link
                    to="/membership"
                    className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white/75 transition hover:border-white/35 hover:bg-white/10"
                  >
                    <Zap size={16} /> Unlock boosts
                  </Link>
                )}
              </div>

              <div className="mt-7 grid max-w-lg grid-cols-3 gap-3 border-t border-white/10 pt-5">
                <div>
                  <p className="font-display text-2xl font-semibold">{profile.profileViews || 0}</p>
                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-white/35">Profile views</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold">{completion}%</p>
                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-white/35">Complete</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-semibold">{photos.length}/6</p>
                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-white/35">Photos</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <StoriesTray initialStoryId={searchParams.get('story')} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <div className="space-y-5">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">About you</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">The story behind the face</h2>
              </div>
              <Button variant="ghost" size="sm" icon={Pencil} onClick={() => navigate('/profile/edit')}>
                Edit
              </Button>
            </div>
            <p className="mt-4 whitespace-pre-line text-[13px] leading-[1.8] text-ink/65">
              {profile.bio || 'Add a bio so people can understand what matters to you.'}
            </p>

            <div className="mt-6 grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <InfoRow icon={UserRound} label="Gender" value={genderLabel(profile.gender)} />
              <InfoRow icon={MapPin} label="Location" value={location} />
              <InfoRow icon={BriefcaseBusiness} label="Occupation" value={profile.occupation} />
              <InfoRow icon={GraduationCap} label="Education" value={educationLabel(profile.education)} />
              <InfoRow icon={Church} label="Faith" value={religionLabel(profile.religion)} />
              <InfoRow icon={Users} label="Marital status" value={maritalLabel(profile.maritalStatus)} />
              {profile.heightCm ? <InfoRow icon={Ruler} label="Height" value={`${profile.heightCm} cm`} /> : null}
              <InfoRow
                icon={Heart}
                label="Looking for"
                value={intentionLabels(relationshipIntents)}
              />
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">What lights you up</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Interests & lifestyle</h2>
              </div>
              <Button variant="ghost" size="sm" icon={Pencil} onClick={() => navigate('/profile/edit')}>
                Edit
              </Button>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {(profile.interests || []).length ? (
                profile.interests.map((interest) => (
                  <StaticChip key={interest} tone="gold">
                    {interest}
                  </StaticChip>
                ))
              ) : (
                <p className="text-xs text-ink/40">Add interests so people can find a natural way in.</p>
              )}
            </div>
            {lifestyle.length ? (
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {lifestyle.map((item) => (
                  <div key={item.key} className="rounded-2xl bg-mist px-3.5 py-3">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink/35">{item.label}</p>
                    <p className="mt-1 text-[12px] font-semibold text-ink/70">{item.value}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          <PhotoManager
            photos={photos}
            onChange={(nextPhotos) => {
              setProfile((current) => {
                if (!current) return current;
                const primary = nextPhotos.find((photo) => photo.isPrimary)?.url || nextPhotos[0]?.url || null;
                return { ...current, photos: nextPhotos, photo: primary };
              });
            }}
          />
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink/35">Profile strength</p>
              <span className="font-display text-xl font-semibold text-ink">{completion}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/[0.06]">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-700',
                  completion >= 90 ? 'bg-gold-500' : completion >= 70 ? 'bg-royal-600' : 'bg-amber-500'
                )}
                style={{ width: `${completion}%` }}
              />
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-ink/45">
              {completion >= 100
                ? 'Your profile is complete and in excellent shape. Keep it current.'
                : completion >= 90
                  ? 'Almost at full strength. A third photo makes your first impression even stronger.'
                  : 'Add more detail and photos to help the right people recognise a good match.'}
            </p>
            <div className="mt-4 space-y-2.5">
              <StatusLine
                label="At least 3 photos"
                done={photos.filter((item) => item.status === 'approved').length >= 3}
              />
              <StatusLine label="Detailed bio" done={(profile.bio || '').length >= 80} />
              <StatusLine label="Interests added" done={(profile.interests || []).length >= 3} />
              <StatusLine label="Email verified" done />
            </div>
            <Button variant="outline" size="sm" className="mt-4 w-full" icon={Pencil} onClick={() => navigate('/profile/edit')}>
              Improve profile
            </Button>
          </section>

          <section
            className={cn(
              'card p-5',
              verification === 'verified' && 'border-emerald-200 bg-emerald-50/40',
              verification === 'pending' && 'border-amber-200 bg-amber-50/40'
            )}
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  'grid h-10 w-10 shrink-0 place-items-center rounded-2xl',
                  verification === 'verified'
                    ? 'bg-emerald-100 text-emerald-700'
                    : verification === 'pending'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-royal-50 text-royal-600'
                )}
              >
                {verification === 'verified' ? <BadgeCheck size={19} /> : <ShieldCheck size={19} />}
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  {verification === 'verified'
                    ? 'Verified profile'
                    : verification === 'pending'
                      ? 'Verification in review'
                      : 'Build extra trust'}
                </h2>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/50">
                  {verification === 'verified'
                    ? 'Your verified badge is visible on your profile. It signals that our team has reviewed your account.'
                    : verification === 'pending'
                      ? 'Our safety team is reviewing your verification request. You can keep using EKORA while you wait.'
                      : 'Request a review of your profile to show others that you are serious about a genuine connection.'}
                </p>
                {verification === 'unverified' ? (
                  <Button
                    variant="primary"
                    size="sm"
                    className="mt-3"
                    loading={verificationBusy}
                    onClick={requestVerification}
                  >
                    Request verification
                  </Button>
                ) : null}
                {verification === 'pending' ? (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-bold text-amber-700">
                    <CheckCircle2 size={12} /> Request received
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-ink to-ink-800 p-5 text-white shadow-card">
            <div className="flex items-center justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/10 text-gold-300">
                {plan === 'free' ? <Sparkles size={18} /> : <Crown size={18} />}
              </span>
              <PlanBadge tier={plan === 'free' ? null : plan} size="sm" />
            </div>
            <p className="mt-4 font-display text-xl font-semibold leading-tight">{planNames[plan]}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/45">
              {plan === 'free'
                ? 'A thoughtful start with 5 messages a day and every safety tool included.'
                : user?.membership?.expiresAt
                  ? `Active until ${formatDate(user.membership.expiresAt)}.`
                  : 'Your membership benefits are active.'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-white/[0.07] px-3 py-2.5">
                <p className="text-[8px] font-bold uppercase tracking-wider text-white/35">Messages</p>
                <p className="mt-0.5 font-display text-lg font-semibold">
                  {messageLimit ? `${messageLimit} / day` : 'Unlimited'}
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.07] px-3 py-2.5">
                <p className="text-[8px] font-bold uppercase tracking-wider text-white/35">Boosts</p>
                <p className="mt-0.5 font-display text-lg font-semibold">{boostsRemaining}</p>
              </div>
            </div>
            <Link
              to="/membership"
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gold-500 px-4 py-2.5 text-[11px] font-bold text-ink transition hover:bg-gold-400"
            >
              {plan === 'free' ? 'Explore membership' : 'Manage membership'} <Crown size={12} />
            </Link>
          </section>

          <section className="card p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink/35">Who you’d like to meet</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-ink">Your preferences</h2>
              </div>
              <Button variant="ghost" size="sm" icon={Pencil} onClick={() => navigate('/profile/edit')}>
                Edit
              </Button>
            </div>
            <div className="mt-4 space-y-3 text-[12px]">
              <PreferenceLine label="Age range" value={`${profile.preferences?.ageMin || 18}–${profile.preferences?.ageMax || 100} years`} />
              <PreferenceLine
                label="Gender"
                value={preferenceGenderLabel(profile.preferences?.gender) || 'Everyone'}
              />
              <PreferenceLine
                label="States"
                value={profile.preferences?.states?.length ? profile.preferences.states.join(', ') : 'All of Nigeria'}
              />
              <PreferenceLine
                label="Faith"
                value={
                  profile.preferences?.religions?.length
                    ? profile.preferences.religions.map((item) => religionLabel(item)).join(', ')
                    : 'Open to all'
                }
              />
              <PreferenceLine
                label="Education"
                value={
                  profile.preferences?.education?.length
                    ? profile.preferences.education.map((item) => educationLabel(item)).join(', ')
                    : 'Open to all'
                }
              />
              <PreferenceLine
                label="Intentions"
                value={
                  profile.preferences?.intentions?.length
                    ? profile.preferences.intentions.map((item) => intentionLabel(item)).join(', ')
                    : 'Open to all'
                }
              />
            </div>
            <p className="mt-4 rounded-2xl bg-mist px-3.5 py-3 text-[10px] leading-relaxed text-ink/40">
              Preferences guide discovery; they never guarantee a connection. You can still see people outside your
              filters when you choose to.
            </p>
          </section>

          <section className="card p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink/35">Privacy & safety</p>
            <div className="mt-3 space-y-3">
              <div className="flex items-start gap-2.5">
                <Shield size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                <p className="text-[11px] leading-relaxed text-ink/50">
                  Your email address is never shown publicly. Only your first name and last initial are visible.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <Eye size={15} className="mt-0.5 shrink-0 text-royal-600" />
                <p className="text-[11px] leading-relaxed text-ink/50">
                  Visibility: {profile.visibility?.discoverable === false ? 'hidden from discovery' : 'discoverable'} ·{' '}
                  {profile.visibility?.showOnlineStatus === false ? 'online status hidden' : 'online status visible'}.
                </p>
              </div>
            </div>
            <Link to="/settings" className="mt-3 inline-flex text-[11px] font-bold text-royal-600 hover:underline">
              Manage privacy settings
            </Link>
          </section>
        </aside>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-gold-500/20 bg-gold-50/60 px-4 py-3">
        <HeartHandshake size={16} className="mt-0.5 shrink-0 text-gold-600" />
        <p className="text-[11px] leading-relaxed text-gold-900/65">
          Honest profiles lead to better matches. Keep your photos recent, your bio true, and report anyone who
          misrepresents themselves. Safety features are available on every plan.
        </p>
      </div>
    </div>
  );
}

function StatusLine({ label, done }) {
  return (
    <div className="flex items-center gap-2 text-[11px]">
      {done ? (
        <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
      ) : (
        <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-ink/20" />
      )}
      <span className={done ? 'font-semibold text-ink/65' : 'text-ink/40'}>{label}</span>
    </div>
  );
}

function PreferenceLine({ label, value }) {
  return (
    <div>
      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink/30">{label}</p>
      <p className="mt-0.5 font-semibold leading-relaxed text-ink/70">{value || '—'}</p>
    </div>
  );
}
