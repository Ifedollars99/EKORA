import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  ArrowLeft,
  BriefcaseBusiness,
  Check,
  Flame,
  GraduationCap,
  Heart,
  HeartHandshake,
  Info,
  MapPin,
  Ruler,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { ChipSelect } from '../../components/ui/Chips';
import MultiSelect from '../../components/ui/MultiSelect';
import { Skeleton } from '../../components/ui/Skeleton';
import PhotoManager from '../../components/profile/PhotoManager';
import { profileApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import {
  EDUCATION_LEVELS,
  GENDERS,
  INTENTIONS,
  INTERESTS,
  LIFESTYLE,
  LIFESTYLE_LABELS,
  LIFESTYLE_QUESTIONS,
  MARITAL_STATUSES,
  NIGERIAN_STATES,
  PREFERENCE_GENDERS,
  RELIGIONS,
  STATE_NAMES,
} from '../../constants';
import { apiErrorMessage, fieldErrors } from '../../utils/errors';
import { cn } from '../../utils/cn';

const ageOptions = Array.from({ length: 83 }, (_, index) => 18 + index);

const intentIcons = {
  marriage: Heart,
  'long-term': HeartHandshake,
  'serious-dating': Sparkles,
  friendship: Users,
  hookup: Flame,
};

function profileToForm(profile) {
  return {
    firstName: profile?.firstName || '',
    lastName: profile?.lastName || '',
    gender: profile?.gender || '',
    state: profile?.state || '',
    city: profile?.city || '',
    occupation: profile?.occupation || '',
    education: profile?.education || '',
    religion: profile?.religion || 'prefer-not-say',
    maritalStatus: profile?.maritalStatus || '',
    heightCm: profile?.heightCm || '',
    relationshipIntents: Array.isArray(profile?.relationshipIntents)
      ? profile.relationshipIntents
      : profile?.relationshipIntent
        ? [profile.relationshipIntent]
        : [],
    bio: profile?.bio || '',
    interests: profile?.interests || [],
    lifestyle: {
      smoking: profile?.lifestyle?.smoking || '',
      drinking: profile?.lifestyle?.drinking || '',
      exercise: profile?.lifestyle?.exercise || '',
      children: profile?.lifestyle?.children || '',
      diet: profile?.lifestyle?.diet || '',
    },
    preferences: {
      ageMin: profile?.preferences?.ageMin || 24,
      ageMax: profile?.preferences?.ageMax || 40,
      gender: profile?.preferences?.gender || 'everyone',
      states: profile?.preferences?.states || [],
      religions: profile?.preferences?.religions || [],
      education: profile?.preferences?.education || [],
      intentions: profile?.preferences?.intentions || [],
    },
  };
}

export default function EditProfilePage() {
  const navigate = useNavigate();
  const { applySelf } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [photos, setPhotos] = useState([]);
  const [saveError, setSaveError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ defaultValues: profileToForm(null), mode: 'onBlur' });

  const values = watch();
  const state = values.state;
  const cities = useMemo(() => NIGERIAN_STATES[state] || [], [state]);

  useEffect(() => {
    let alive = true;
    profileApi
      .me()
      .then((data) => {
        if (!alive) return;
        setProfile(data.profile);
        setPhotos(data.profile?.photos || []);
        reset(profileToForm(data.profile));
      })
      .catch((error) => toast.error(apiErrorMessage(error)))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [reset]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const setListValue = (path, next, options = {}) => {
    setValue(path, next, { shouldDirty: true, shouldValidate: true, ...options });
  };

  const onSave = async (form) => {
    setSaveError('');
    if (!form.relationshipIntents?.length) {
      setError('relationshipIntents', { message: 'Choose at least one option.' });
      toast.error('Choose at least one thing you are looking for.');
      return;
    }
    if (!form.interests.length) {
      setError('interests', { message: 'Choose at least one interest.' });
      toast.error('Choose at least one interest before saving.');
      return;
    }
    if (Number(form.preferences.ageMin) > Number(form.preferences.ageMax)) {
      setError('preferences.ageMax', { message: 'Maximum age must be at least the minimum.' });
      toast.error('Check your preferred age range.');
      return;
    }

    const payload = {
      firstName: form.firstName,
      lastName: form.lastName,
      gender: form.gender,
      state: form.state,
      city: form.city,
      occupation: form.occupation,
      education: form.education,
      religion: form.religion,
      maritalStatus: form.maritalStatus,
      heightCm: form.heightCm,
      relationshipIntents: form.relationshipIntents,
      bio: form.bio,
      interests: form.interests,
      lifestyle: form.lifestyle,
      preferredAgeMin: form.preferences.ageMin,
      preferredAgeMax: form.preferences.ageMax,
      preferredGender: form.preferences.gender,
      preferredStates: form.preferences.states,
      preferredReligions: form.preferences.religions,
      preferredEducation: form.preferences.education,
      preferredIntentions: form.preferences.intentions,
    };

    try {
      const response = await profileApi.update(payload);
      if (response.data?.user) applySelf(response.data.user);
      if (response.data?.profile) {
        setProfile(response.data.profile);
        setPhotos(response.data.profile.photos || []);
        reset(profileToForm(response.data.profile));
      }
      toast.success(response.message || 'Your profile has been updated.');
    } catch (error) {
      const details = fieldErrors(error);
      const map = {
        preferredAgeMin: 'preferences.ageMin',
        preferredAgeMax: 'preferences.ageMax',
        preferredGender: 'preferences.gender',
        preferredStates: 'preferences.states',
        preferredReligions: 'preferences.religions',
        preferredEducation: 'preferences.education',
        preferredIntentions: 'preferences.intentions',
      };
      Object.entries(details).forEach(([key, message]) => {
        setError(map[key] || key, { message: String(message) });
      });
      setSaveError(apiErrorMessage(error));
      toast.error(apiErrorMessage(error));
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Make it yours" title="Edit profile" description="Loading your profile…" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
          <div className="space-y-5">
            <Skeleton className="h-80 rounded-3xl" />
            <Skeleton className="h-96 rounded-3xl" />
          </div>
          <div className="space-y-5">
            <Skeleton className="h-80 rounded-3xl" />
            <Skeleton className="h-56 rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSave)} className="space-y-6">
      <PageHeader
        eyebrow="Make it yours"
        title="Edit profile"
        description="Keep the details honest and current. Changes are visible to members as soon as you save."
        actions={
          <>
            <Button
              variant="outline"
              icon={ArrowLeft}
              onClick={() => navigate('/profile')}
              className="hidden sm:inline-flex"
            >
              Back to profile
            </Button>
            <Button type="submit" icon={Save} loading={isSubmitting} disabled={!isDirty}>
              Save changes
            </Button>
          </>
        }
      />

      {saveError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {saveError}
        </div>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <div className="space-y-5">
          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={UserRound}
              eyebrow="The basics"
              title="How people will know you"
              description="Only your first name and last initial are shown publicly."
            />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="First name" htmlFor="firstName" error={errors.firstName?.message} required>
                <Input
                  id="firstName"
                  autoComplete="given-name"
                  error={errors.firstName?.message}
                  {...register('firstName', {
                    required: 'Enter your first name.',
                    minLength: { value: 2, message: 'First name is too short.' },
                    maxLength: { value: 40, message: 'First name is too long.' },
                  })}
                />
              </Field>
              <Field label="Last name" htmlFor="lastName" error={errors.lastName?.message} required>
                <Input
                  id="lastName"
                  autoComplete="family-name"
                  error={errors.lastName?.message}
                  {...register('lastName', {
                    required: 'Enter your last name.',
                    minLength: { value: 2, message: 'Last name is too short.' },
                    maxLength: { value: 40, message: 'Last name is too long.' },
                  })}
                />
              </Field>
            </div>

            <div className="mt-4">
              <Field label="I am a" error={errors.gender?.message} required>
                <div className="grid grid-cols-2 gap-2">
                  {GENDERS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setValue('gender', option.value, { shouldDirty: true, shouldValidate: true })}
                      className={cn(
                        'rounded-2xl border px-4 py-3 text-sm font-semibold transition',
                        values.gender === option.value
                          ? 'border-royal-600 bg-royal-50 text-royal-700 ring-2 ring-royal/10'
                          : 'border-ink/10 bg-white text-ink/50 hover:border-royal/30'
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <input
                  type="hidden"
                  {...register('gender', { required: 'Choose the option that describes you.' })}
                />
              </Field>
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-mist px-4 py-3">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-600" />
              <p className="text-[11px] leading-relaxed text-ink/50">
                You appear as <span className="font-bold text-ink/70">{profile?.age || '—'} years old</span>. Date of
                birth cannot be edited here for safety. Contact support through a report if it is incorrect.
              </p>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={MapPin}
              eyebrow="Your everyday life"
              title="Where life happens"
              description="Location helps EKORA bring nearby, compatible people into your discovery."
            />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="State" htmlFor="state" error={errors.state?.message} required>
                <Select
                  id="state"
                  error={errors.state?.message}
                  {...register('state', {
                    required: 'Choose your state.',
                    onChange: (event) => {
                      const nextState = event.target.value;
                      const nextCities = NIGERIAN_STATES[nextState] || [];
                      if (!nextCities.includes(values.city)) {
                        setValue('city', '', { shouldDirty: true });
                      }
                    },
                  })}
                >
                  <option value="">Choose your state</option>
                  {STATE_NAMES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="City or area" htmlFor="city" error={errors.city?.message} required>
                <Select
                  id="city"
                  disabled={!state}
                  error={errors.city?.message}
                  {...register('city', { required: 'Choose your city or area.' })}
                >
                  <option value="">{state ? 'Choose your city' : 'Choose a state first'}</option>
                  {cities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="What do you do?" htmlFor="occupation" error={errors.occupation?.message} required>
                <Input
                  id="occupation"
                  leftIcon={BriefcaseBusiness}
                  maxLength={80}
                  error={errors.occupation?.message}
                  {...register('occupation', {
                    required: 'Tell us what you do.',
                    minLength: { value: 2, message: 'Tell us a little more.' },
                  })}
                />
              </Field>
              <Field label="Highest education" htmlFor="education" error={errors.education?.message} required>
                <Select
                  id="education"
                  error={errors.education?.message}
                  {...register('education', { required: 'Choose your highest education level.' })}
                >
                  <option value="">Choose education level</option>
                  {EDUCATION_LEVELS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Religion" htmlFor="religion">
                <Select id="religion" {...register('religion')}>
                  {RELIGIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Marital status" htmlFor="maritalStatus" error={errors.maritalStatus?.message} required>
                <Select
                  id="maritalStatus"
                  error={errors.maritalStatus?.message}
                  {...register('maritalStatus', { required: 'Choose your marital status.' })}
                >
                  <option value="">Choose marital status</option>
                  {MARITAL_STATUSES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Height (optional)" htmlFor="heightCm" error={errors.heightCm?.message}>
                <Input
                  id="heightCm"
                  type="number"
                  min={120}
                  max={230}
                  leftIcon={Ruler}
                  rightSlot={<span className="pr-2 text-[11px] font-bold text-ink/35">cm</span>}
                  error={errors.heightCm?.message}
                  {...register('heightCm', {
                    min: { value: 120, message: 'Height must be at least 120 cm.' },
                    max: { value: 230, message: 'Height must be 230 cm or less.' },
                  })}
                />
              </Field>
              <div className="flex items-end pb-1">
                <div className="flex items-start gap-2 rounded-2xl bg-mist px-3.5 py-3">
                  <Info size={14} className="mt-0.5 shrink-0 text-royal-600" />
                  <p className="text-[10px] leading-relaxed text-ink/45">
                    Height is shown as a profile detail, never used as a filter.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={HeartHandshake}
              eyebrow="Your story"
              title="What you’re building"
              description="The details that help someone decide whether to say hello."
            />
            <div className="mt-5">
              <Field
                label="What are you looking for?"
                error={errors.relationshipIntents?.message}
                hint="Select all that apply. At least one is required."
                required
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  {INTENTIONS.map((option) => {
                    const Icon = intentIcons[option.value] || Heart;
                    const active = values.relationshipIntents?.includes(option.value);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          const current = values.relationshipIntents || [];
                          const next = active
                            ? current.filter((item) => item !== option.value)
                            : [...current, option.value];
                          setValue('relationshipIntents', next, {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                        }}
                        className={cn(
                          'flex items-start gap-3 rounded-2xl border p-3.5 text-left transition',
                          active
                            ? 'border-royal-600 bg-royal-50/70 ring-2 ring-royal/10'
                            : 'border-ink/10 bg-white hover:border-royal/30'
                        )}
                      >
                        <span
                          className={cn(
                            'grid h-8 w-8 shrink-0 place-items-center rounded-xl',
                            active ? 'bg-royal-600 text-white' : 'bg-mist text-ink/35'
                          )}
                        >
                          <Icon size={15} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[12px] font-bold text-ink">{option.label}</span>
                          <span className="mt-0.5 block text-[10px] leading-relaxed text-ink/40">
                            {option.short}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="hidden"
                  {...register('relationshipIntents', {
                    validate: (value) =>
                      (Array.isArray(value) && value.length > 0) || 'Choose at least one option.',
                  })}
                />
              </Field>
            </div>

            <div className="mt-5">
              <Field
                label="Your interests"
                error={errors.interests?.message}
                hint={`Choose up to 8. ${values.interests.length} selected.`}
                required
              >
                <ChipSelect
                  multiple
                  max={8}
                  value={values.interests}
                  onChange={(next) => setListValue('interests', next)}
                  options={INTERESTS.map((interest) => ({ value: interest, label: interest }))}
                  size="sm"
                />
              </Field>
            </div>

            <div className="mt-5">
              <Field
                label="About you"
                htmlFor="bio"
                error={errors.bio?.message}
                hint={`${(values.bio || '').length}/600 characters. Minimum 30.`}
                required
              >
                <Textarea
                  id="bio"
                  rows={5}
                  maxLength={600}
                  error={errors.bio?.message}
                  {...register('bio', {
                    required: 'Write a short bio about yourself.',
                    minLength: { value: 30, message: 'Write at least 30 characters.' },
                    maxLength: { value: 600, message: 'Keep your bio under 600 characters.' },
                  })}
                  placeholder="Share what matters to you, how you spend a free weekend, and the kind of connection you hope to build."
                />
              </Field>
            </div>

            <div className="mt-5">
              <p className="mb-2 text-[13px] font-semibold text-ink/75">Lifestyle details</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.keys(LIFESTYLE).map((key) => (
                  <Field key={key} label={LIFESTYLE_QUESTIONS[key]} htmlFor={`lifestyle-${key}`}>
                    <Select id={`lifestyle-${key}`} {...register(`lifestyle.${key}`)}>
                      <option value="">Prefer not to say</option>
                      {LIFESTYLE[key].map((value) => (
                        <option key={value} value={value}>
                          {LIFESTYLE_LABELS[key][value]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ))}
              </div>
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={Sparkles}
              eyebrow="Match preferences"
              title="Who you’d like to meet"
              description="These preferences guide discovery. They never override your control over who you connect with."
            />
            <div className="mt-5">
              <Field label="I would like to meet" error={errors.preferences?.gender?.message}>
                <div className="grid grid-cols-3 gap-2">
                  {PREFERENCE_GENDERS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setValue('preferences.gender', option.value, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      className={cn(
                        'rounded-2xl border px-3 py-3 text-xs font-bold transition',
                        values.preferences.gender === option.value
                          ? 'border-royal-600 bg-royal-600 text-white'
                          : 'border-ink/10 bg-white text-ink/50 hover:border-royal/30'
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <input
                  type="hidden"
                  {...register('preferences.gender', { required: 'Choose who you would like to meet.' })}
                />
              </Field>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Youngest age" error={errors.preferences?.ageMin?.message} required>
                <Select
                  error={errors.preferences?.ageMin?.message}
                  {...register('preferences.ageMin', {
                    required: 'Choose a minimum age.',
                    onChange: (event) => {
                      if (Number(event.target.value) > Number(values.preferences.ageMax)) {
                        setValue('preferences.ageMax', Number(event.target.value), { shouldDirty: true });
                      }
                    },
                  })}
                >
                  {ageOptions.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Oldest age" error={errors.preferences?.ageMax?.message} required>
                <Select
                  error={errors.preferences?.ageMax?.message}
                  {...register('preferences.ageMax', {
                    required: 'Choose a maximum age.',
                    validate: (value) =>
                      Number(value) >= Number(values.preferences.ageMin) ||
                      'Maximum age must be at least the minimum.',
                  })}
                >
                  {ageOptions.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="mt-4">
              <Field label="Preferred states" hint="Leave empty to see compatible people across Nigeria.">
                <MultiSelect
                  options={STATE_NAMES.map((item) => ({ value: item, label: item }))}
                  value={values.preferences.states}
                  onChange={(next) => setListValue('preferences.states', next)}
                  placeholder="Add a state"
                  emptyLabel="All of Nigeria"
                />
              </Field>
            </div>

            <div className="mt-4">
              <Field label="Faith preference" hint="Optional.">
                <ChipSelect
                  multiple
                  value={values.preferences.religions}
                  onChange={(next) => setListValue('preferences.religions', next)}
                  options={RELIGIONS.map((item) => ({ value: item.value, label: item.label }))}
                  size="sm"
                />
              </Field>
            </div>

            <div className="mt-4">
              <Field label="Education preference" hint="Optional.">
                <ChipSelect
                  multiple
                  value={values.preferences.education}
                  onChange={(next) => setListValue('preferences.education', next)}
                  options={EDUCATION_LEVELS.map((item) => ({ value: item.value, label: item.label }))}
                  size="sm"
                />
              </Field>
            </div>

            <div className="mt-4">
              <Field label="Relationship goals you’re open to" hint="Optional.">
                <ChipSelect
                  multiple
                  value={values.preferences.intentions}
                  onChange={(next) => setListValue('preferences.intentions', next)}
                  options={INTENTIONS.map((item) => ({ value: item.value, label: item.label }))}
                  size="sm"
                />
              </Field>
            </div>
          </section>

          <div className="flex flex-col-reverse gap-2 rounded-3xl border border-ink/[0.06] bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] leading-relaxed text-ink/35">
              {isDirty ? 'You have unsaved changes.' : 'All your changes are saved.'}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" onClick={() => navigate('/profile')} disabled={isSubmitting}>
                Back to profile
              </Button>
              <Button type="submit" icon={Save} loading={isSubmitting} disabled={!isDirty}>
                Save changes
              </Button>
            </div>
          </div>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-[86px]">
          <PhotoManager
            photos={photos}
            onChange={(nextPhotos) => {
              setPhotos(nextPhotos);
              setProfile((current) => {
                if (!current) return current;
                const primary = nextPhotos.find((photo) => photo.isPrimary)?.url || nextPhotos[0]?.url || null;
                return { ...current, photos: nextPhotos, photo: primary };
              });
            }}
          />

          <section className="card p-5">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-ink/35">
              <ShieldCheck size={13} className="text-emerald-600" /> A better profile
            </p>
            <ul className="mt-3 space-y-3">
              {[
                'Use a clear, recent photo where your face is visible.',
                'Write about your values, not just your job.',
                'Choose interests you would genuinely enjoy talking about.',
                'Keep preferences realistic — compatibility is a guide, not a promise.',
              ].map((tip) => (
                <li key={tip} className="flex items-start gap-2 text-[11px] leading-relaxed text-ink/50">
                  <Check size={13} className="mt-0.5 shrink-0 text-gold-600" />
                  {tip}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl bg-gold-50/70 p-5">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-gold-800/70">
              <Info size={13} /> Privacy note
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-gold-900/55">
              Your email address, exact date of birth and private preferences are never exposed publicly. Other members
              only see your first name, last initial and the profile details you choose to share.
            </p>
          </section>
        </aside>
      </div>
    </form>
  );
}

function SectionHeading({ icon: Icon, eyebrow, title, description }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal-600">
        <Icon size={18} />
      </span>
      <div>
        <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-gold-600">{eyebrow}</p>
        <h2 className="mt-0.5 font-display text-xl font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-ink/45">{description}</p>
      </div>
    </div>
  );
}
