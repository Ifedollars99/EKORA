import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  Flame,
  GraduationCap,
  Heart,
  HeartHandshake,
  ImagePlus,
  Info,
  Loader2,
  MapPin,
  Ruler,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Logo from '../../components/branding/Logo';
import Button from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { ChipSelect } from '../../components/ui/Chips';
import MultiSelect from '../../components/ui/MultiSelect';
import { authApi } from '../../api';
import { REGISTRATION_TOKEN_KEY } from '../../api/client';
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
import {
  calculateAge,
  formatPhoneDisplay,
  maxAdultBirthDate,
  minBirthDate,
} from '../../utils/format';
import { apiErrorMessage, apiErrorCode, fieldErrors } from '../../utils/errors';
import { cn } from '../../utils/cn';

const DRAFT_KEY = 'ekora_onboarding_draft';

const initialData = {
  firstName: '',
  lastName: '',
  dob: '',
  gender: '',
  state: '',
  city: '',
  occupation: '',
  education: '',
  religion: 'prefer-not-say',
  maritalStatus: '',
  heightCm: '',
  relationshipIntents: [],
  interests: [],
  bio: '',
  lifestyle: {
    smoking: '',
    drinking: '',
    exercise: '',
    children: '',
    diet: '',
  },
  preferences: {
    ageMin: 27,
    ageMax: 38,
    gender: '',
    states: [],
    religions: [],
    education: [],
    intentions: [],
  },
};

const steps = [
  {
    key: 'basics',
    short: 'The basics',
    title: 'Let’s start with you',
    subtitle: 'The small details that help someone put a name and a story to your face.',
    icon: UserRound,
  },
  {
    key: 'life',
    short: 'Your life',
    title: 'Where life happens',
    subtitle: 'Your city, your work and the rhythm of your everyday life.',
    icon: MapPin,
  },
  {
    key: 'story',
    short: 'Your story',
    title: 'What you’re building',
    subtitle: 'Your intentions and the things that make you, you.',
    icon: HeartHandshake,
  },
  {
    key: 'photos',
    short: 'Photos',
    title: 'Show up as yourself',
    subtitle: 'One clear photo is enough to begin. You can add more later.',
    icon: Camera,
  },
  {
    key: 'preferences',
    short: 'Preferences',
    title: 'Who you’d like to meet',
    subtitle: 'A little guidance helps EKORA bring more of the right people your way.',
    icon: Sparkles,
  },
];

const intentionIcon = {
  marriage: Heart,
  'long-term': HeartHandshake,
  'serious-dating': Sparkles,
  friendship: Users,
  hookup: Flame,
};

const ageOptions = Array.from({ length: 82 }, (_, index) => 18 + index);

function restoreDraft() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
    if (!saved?.data) return { data: initialData, step: 0 };
    return {
      data: {
        ...initialData,
        ...saved.data,
        lifestyle: { ...initialData.lifestyle, ...(saved.data.lifestyle || {}) },
        preferences: { ...initialData.preferences, ...(saved.data.preferences || {}) },
        interests: Array.isArray(saved.data.interests) ? saved.data.interests : [],
        relationshipIntents: Array.isArray(saved.data.relationshipIntents)
          ? saved.data.relationshipIntents
          : saved.data.relationshipIntent
            ? [saved.data.relationshipIntent]
            : [],
      },
      step: Number(saved.step) || 0,
    };
  } catch {
    return { data: initialData, step: 0 };
  }
}

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const restored = useMemo(restoreDraft, []);
  const [data, setData] = useState(restored.data);
  const [step, setStep] = useState(Math.min(restored.step, steps.length - 1));
  const [errors, setErrors] = useState({});
  const [photos, setPhotos] = useState([]);
  const [photoError, setPhotoError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fatalError, setFatalError] = useState('');
  const [registrationToken] = useState(() => sessionStorage.getItem(REGISTRATION_TOKEN_KEY));
  const [phone] = useState(() => sessionStorage.getItem('ekora_registration_phone') || '');
  const cardRef = useRef(null);
  const fileInputRef = useRef(null);
  const photosRef = useRef([]);

  const age = calculateAge(data.dob);
  const cities = NIGERIAN_STATES[data.state] || [];
  const activeStep = steps[step];

  useEffect(() => {
    if (!registrationToken) navigate('/auth', { replace: true });
  }, [registrationToken, navigate]);

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ data, step }));
  }, [data, step]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(
    () => () => {
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview));
    },
    []
  );

  const setField = (key, value) => {
    setData((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const setPreference = (key, value) => {
    setData((current) => ({
      ...current,
      preferences: { ...current.preferences, [key]: value },
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next[`preferences.${key}`];
      return next;
    });
  };

  const setLifestyle = (key, value) => {
    setData((current) => ({
      ...current,
      lifestyle: { ...current.lifestyle, [key]: value },
    }));
  };

  const scrollToCard = () => {
    window.setTimeout(() => {
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const validateStep = (index) => {
    const next = {};
    if (index === 0) {
      if (data.firstName.trim().length < 2) next.firstName = 'Enter your first name.';
      if (data.lastName.trim().length < 2) next.lastName = 'Enter your last name.';
      if (!data.dob) next.dob = 'Choose your date of birth.';
      else if (age === null) next.dob = 'Enter a valid date of birth.';
      else if (age < 18) next.dob = 'You must be at least 18 to join EKORA.';
      else if (age > 100) next.dob = 'Enter a valid date of birth.';
      if (!data.gender) next.gender = 'Choose the option that describes you.';
    }
    if (index === 1) {
      if (!data.state) next.state = 'Choose your state.';
      if (!data.city) next.city = 'Choose your city or area.';
      if (data.occupation.trim().length < 2) next.occupation = 'Tell us what you do.';
      if (!data.education) next.education = 'Choose your highest education level.';
      if (!data.maritalStatus) next.maritalStatus = 'Choose your marital status.';
      if (data.heightCm && (Number(data.heightCm) < 120 || Number(data.heightCm) > 230)) {
        next.heightCm = 'Enter a height between 120 and 230 cm.';
      }
    }
    if (index === 2) {
      if (!data.relationshipIntents.length) {
        next.relationshipIntents = 'Choose at least one option. You can select as many as you like.';
      }
      if (!data.interests.length) next.interests = 'Choose at least one interest.';
      if (data.bio.trim().length < 30) next.bio = 'Write at least 30 characters about yourself.';
      if (data.bio.trim().length > 600) next.bio = 'Keep your bio under 600 characters.';
    }
    if (index === 3) {
      if (!photos.length) setPhotoError('Add at least one profile photo to continue.');
      else setPhotoError('');
    }
    if (index === 4) {
      if (!data.preferences.gender) next['preferences.gender'] = 'Choose who you would like to meet.';
      if (!data.preferences.ageMin) next['preferences.ageMin'] = 'Choose a minimum age.';
      if (!data.preferences.ageMax) next['preferences.ageMax'] = 'Choose a maximum age.';
      if (Number(data.preferences.ageMin) > Number(data.preferences.ageMax)) {
        next['preferences.ageMax'] = 'Maximum age must be at least the minimum.';
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0 && (index !== 3 || photos.length > 0);
  };

  const nextStep = () => {
    if (!validateStep(step)) {
      scrollToCard();
      return;
    }
    setStep((current) => Math.min(steps.length - 1, current + 1));
    scrollToCard();
  };

  const previousStep = () => {
    setStep((current) => Math.max(0, current - 1));
    scrollToCard();
  };

  const goToStep = (index) => {
    if (index <= step) {
      setStep(index);
      scrollToCard();
    }
  };

  const addFiles = (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
    const next = [...photos];
    const localErrors = [];
    for (const file of files) {
      if (next.length >= 6) {
        localErrors.push('You can upload up to 6 photos.');
        break;
      }
      if (!allowed.includes(file.type)) {
        localErrors.push(`${file.name} is not a supported image.`);
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        localErrors.push(`${file.name} is larger than 8MB.`);
        continue;
      }
      next.push({
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        file,
        preview: URL.createObjectURL(file),
      });
    }
    setPhotos(next);
    setPhotoError(localErrors[0] || '');
    if (next.length) setErrors((current) => {
      const copy = { ...current };
      delete copy.photos;
      return copy;
    });
  };

  const removePhoto = (id) => {
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return current.filter((photo) => photo.id !== id);
    });
  };

  const makeCover = (id) => {
    setPhotos((current) => {
      const target = current.find((photo) => photo.id === id);
      if (!target) return current;
      return [target, ...current.filter((photo) => photo.id !== id)];
    });
  };

  const buildFormData = () => {
    const formData = new FormData();
    const fields = [
      'firstName',
      'lastName',
      'dob',
      'gender',
      'state',
      'city',
      'occupation',
      'education',
      'religion',
      'maritalStatus',
      'bio',
    ];
    fields.forEach((field) => formData.append(field, data[field]));
    if (data.heightCm) formData.append('heightCm', data.heightCm);
    formData.append('relationshipIntents', JSON.stringify(data.relationshipIntents));
    formData.append('interests', JSON.stringify(data.interests));
    formData.append('lifestyle', JSON.stringify(data.lifestyle));
    formData.append('preferredAgeMin', data.preferences.ageMin);
    formData.append('preferredAgeMax', data.preferences.ageMax);
    formData.append('preferredGender', data.preferences.gender);
    formData.append('preferredStates', JSON.stringify(data.preferences.states));
    formData.append('preferredReligions', JSON.stringify(data.preferences.religions));
    formData.append('preferredEducation', JSON.stringify(data.preferences.education));
    formData.append('preferredIntentions', JSON.stringify(data.preferences.intentions));
    photos.forEach((photo) => formData.append('photos', photo.file, photo.file.name));
    return formData;
  };

  const submit = async () => {
    for (let index = 0; index < steps.length; index += 1) {
      if (!validateStep(index)) {
        setStep(index);
        scrollToCard();
        toast.error('Please check the highlighted fields.');
        return;
      }
    }
    setSubmitting(true);
    setFatalError('');
    try {
      const response = await authApi.register(buildFormData(), registrationToken);
      const { accessToken, user } = response.data;
      sessionStorage.removeItem(DRAFT_KEY);
      sessionStorage.removeItem(REGISTRATION_TOKEN_KEY);
      sessionStorage.removeItem('ekora_registration_phone');
      photos.forEach((photo) => URL.revokeObjectURL(photo.preview));
      login(accessToken, user);
      toast.success(response.message || 'Your EKORA profile is ready.');
      navigate('/discover', { replace: true });
    } catch (error) {
      const code = apiErrorCode(error);
      const details = fieldErrors(error);
      const mapped = {};
      Object.entries(details).forEach(([key, value]) => {
        const normalized = key.replace('preferredAgeMin', 'preferences.ageMin').replace('preferredAgeMax', 'preferences.ageMax');
        mapped[normalized] = value;
      });
      setErrors(mapped);
      if (code === 'PHOTO_REQUIRED') {
        setStep(3);
        setPhotoError(apiErrorMessage(error));
      } else if (code === 'REGISTRATION_TOKEN_REQUIRED' || code === 'TOKEN_INVALID' || code === 'TOKEN_EXPIRED' || code === 'UNAUTHENTICATED') {
        setFatalError('Your phone verification has expired. Verify your number again to finish creating your profile.');
      } else if (mapped.firstName || mapped.lastName || mapped.dob || mapped.gender) {
        setStep(0);
      } else if (mapped.state || mapped.city || mapped.occupation || mapped.education) {
        setStep(1);
      } else if (mapped.interests || mapped.bio || mapped.relationshipIntents || mapped.relationshipIntent) {
        setStep(2);
      }
      toast.error(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const renderErrorSummary = () =>
    Object.keys(errors).length ? (
      <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
        Please review the highlighted fields before continuing.
      </div>
    ) : null;

  return (
    <div className="min-h-dvh bg-cream">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1240px] flex-col px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <Logo />
          <div className="hidden items-center gap-2 rounded-full border border-ink/[0.07] bg-white px-3 py-1.5 text-[10px] font-bold text-ink/45 sm:flex">
            <ShieldCheck size={13} className="text-emerald-600" />
            {phone ? `${formatPhoneDisplay(phone)} verified` : 'Phone verified'}
          </div>
        </div>

        <div className="mt-8 flex flex-1 items-start justify-center">
          <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
            <aside className="hidden lg:block">
              <p className="eyebrow">Create your profile</p>
              <h1 className="mt-2 font-display text-3xl font-semibold leading-tight text-ink">
                A thoughtful start to something real.
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-ink/45">
                This takes about four minutes. Your answers can be edited later.
              </p>
              <ol className="mt-7 space-y-1">
                {steps.map((item, index) => {
                  const Icon = item.icon;
                  const complete = index < step;
                  const active = index === step;
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => goToStep(index)}
                        disabled={index > step}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition',
                          active ? 'bg-white shadow-sm' : 'hover:bg-white/60',
                          index > step && 'cursor-default opacity-55'
                        )}
                      >
                        <span
                          className={cn(
                            'grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-bold',
                            complete
                              ? 'bg-emerald-50 text-emerald-600'
                              : active
                                ? 'bg-royal-600 text-white'
                                : 'bg-ink/[0.05] text-ink/35'
                          )}
                        >
                          {complete ? <Check size={14} /> : <Icon size={14} />}
                        </span>
                        <span className={cn('text-xs font-bold', active ? 'text-ink' : 'text-ink/45')}>{item.short}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-7 rounded-2xl border border-ink/[0.06] bg-white p-4">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-ink/35">
                  <Info size={13} /> Good to know
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-ink/45">
                  Your phone number stays private. Only your first name and last initial are shown to other members.
                </p>
                <p className="mt-2 text-[11px] leading-relaxed text-ink/45">
                  Your draft is saved on this device, so you can refresh without losing your answers.
                </p>
              </div>
            </aside>

            <div ref={cardRef} className="min-w-0 scroll-mt-6">
              <div className="mb-4 lg:hidden">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-ink/40">
                  <span>
                    Step {step + 1} of {steps.length}
                  </span>
                  <span>{activeStep.short}</span>
                </div>
                <div className="mt-2 flex gap-1">
                  {steps.map((item, index) => (
                    <span
                      key={item.key}
                      className={cn(
                        'h-1.5 flex-1 rounded-full transition',
                        index < step ? 'bg-emerald-500' : index === step ? 'bg-royal-600' : 'bg-ink/10'
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="border-b border-ink/[0.06] px-5 py-5 sm:px-8 sm:py-6">
                  <div className="flex items-start gap-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-royal-50 text-royal-600">
                      <activeStep.icon size={22} strokeWidth={1.8} />
                    </span>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-600">
                        Step {step + 1} · {activeStep.short}
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">{activeStep.title}</h2>
                      <p className="mt-1 text-sm leading-relaxed text-ink/45">{activeStep.subtitle}</p>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-6 sm:px-8">
                  {fatalError ? (
                    <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                      <p className="text-sm font-semibold text-red-800">Your verification has expired</p>
                      <p className="mt-1 text-xs leading-relaxed text-red-700/70">{fatalError}</p>
                      <Button
                        variant="danger"
                        className="mt-3"
                        onClick={() => navigate('/auth', { replace: true })}
                      >
                        Verify my number again
                      </Button>
                    </div>
                  ) : (
                    <>
                      {renderErrorSummary()}

                      {step === 0 ? (
                        <div className="space-y-5 animate-fade-in">
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="First name" htmlFor="firstName" error={errors.firstName} required>
                              <Input
                                id="firstName"
                                placeholder="Kemi"
                                value={data.firstName}
                                onChange={(event) => setField('firstName', event.target.value)}
                                autoComplete="given-name"
                                error={errors.firstName}
                              />
                            </Field>
                            <Field label="Last name" htmlFor="lastName" error={errors.lastName} required>
                              <Input
                                id="lastName"
                                placeholder="Adebayo"
                                value={data.lastName}
                                onChange={(event) => setField('lastName', event.target.value)}
                                autoComplete="family-name"
                                error={errors.lastName}
                              />
                            </Field>
                          </div>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                              label="Date of birth"
                              htmlFor="dob"
                              error={errors.dob}
                              hint="Your exact date of birth is never shown publicly."
                              required
                            >
                              <Input
                                id="dob"
                                type="date"
                                value={data.dob}
                                min={minBirthDate()}
                                max={maxAdultBirthDate()}
                                onChange={(event) => setField('dob', event.target.value)}
                                error={errors.dob}
                              />
                            </Field>
                            <div className="flex items-end pb-1">
                              {age !== null && age >= 18 && age <= 100 ? (
                                <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
                                  <CheckCircle2 size={15} /> You’ll show as {age} years old
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 rounded-2xl bg-mist px-3.5 py-2.5 text-xs text-ink/40">
                                  <ShieldCheck size={15} /> EKORA is strictly 18+
                                </div>
                              )}
                            </div>
                          </div>

                          <Field label="I am a" error={errors.gender} required>
                            <div className="grid grid-cols-2 gap-3">
                              {GENDERS.map((option) => (
                                <button
                                  key={option.value}
                                  type="button"
                                  onClick={() => setField('gender', option.value)}
                                  className={cn(
                                    'flex items-center gap-3 rounded-2xl border p-4 text-left transition',
                                    data.gender === option.value
                                      ? 'border-royal-600 bg-royal-50/60 ring-2 ring-royal/10'
                                      : 'border-ink/10 bg-white hover:border-royal/30'
                                  )}
                                >
                                  <span
                                    className={cn(
                                      'grid h-10 w-10 place-items-center rounded-xl',
                                      data.gender === option.value ? 'bg-royal-600 text-white' : 'bg-mist text-ink/40'
                                    )}
                                  >
                                    <UserRound size={18} />
                                  </span>
                                  <span>
                                    <span className="block text-sm font-bold text-ink">{option.label}</span>
                                    <span className="text-[10px] text-ink/40">
                                      {option.value === 'man' ? 'I identify as a man' : 'I identify as a woman'}
                                    </span>
                                  </span>
                                </button>
                              ))}
                            </div>
                          </Field>
                        </div>
                      ) : null}

                      {step === 1 ? (
                        <div className="space-y-5 animate-fade-in">
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="State" htmlFor="state" error={errors.state} required>
                              <Select
                                id="state"
                                value={data.state}
                                onChange={(event) => {
                                  setField('state', event.target.value);
                                  setField('city', '');
                                }}
                                error={errors.state}
                              >
                                <option value="">Choose your state</option>
                                {STATE_NAMES.map((state) => (
                                  <option key={state} value={state}>
                                    {state}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                            <Field label="City or area" htmlFor="city" error={errors.city} required>
                              <Select
                                id="city"
                                value={data.city}
                                onChange={(event) => setField('city', event.target.value)}
                                disabled={!data.state}
                                error={errors.city}
                              >
                                <option value="">{data.state ? 'Choose your city' : 'Choose a state first'}</option>
                                {cities.map((city) => (
                                  <option key={city} value={city}>
                                    {city}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                          </div>

                          <Field label="What do you do?" htmlFor="occupation" error={errors.occupation} required>
                            <Input
                              id="occupation"
                              placeholder="e.g. Product manager, Teacher, Logistics entrepreneur"
                              value={data.occupation}
                              onChange={(event) => setField('occupation', event.target.value)}
                              leftIcon={Briefcase}
                              error={errors.occupation}
                              maxLength={80}
                            />
                          </Field>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Highest education" htmlFor="education" error={errors.education} required>
                              <Select
                                id="education"
                                value={data.education}
                                onChange={(event) => setField('education', event.target.value)}
                                error={errors.education}
                              >
                                <option value="">Choose education level</option>
                                {EDUCATION_LEVELS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                            <Field label="Religion" htmlFor="religion" error={errors.religion}>
                              <Select
                                id="religion"
                                value={data.religion}
                                onChange={(event) => setField('religion', event.target.value)}
                              >
                                {RELIGIONS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                          </div>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Marital status" htmlFor="maritalStatus" error={errors.maritalStatus} required>
                              <Select
                                id="maritalStatus"
                                value={data.maritalStatus}
                                onChange={(event) => setField('maritalStatus', event.target.value)}
                                error={errors.maritalStatus}
                              >
                                <option value="">Choose marital status</option>
                                {MARITAL_STATUSES.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                            <Field
                              label="Height (optional)"
                              htmlFor="heightCm"
                              error={errors.heightCm}
                              hint="Shown on your profile as a detail, not a filter."
                            >
                              <Input
                                id="heightCm"
                                type="number"
                                min={120}
                                max={230}
                                placeholder="165"
                                value={data.heightCm}
                                onChange={(event) => setField('heightCm', event.target.value)}
                                leftIcon={Ruler}
                                rightSlot={<span className="pr-2 text-[11px] font-bold text-ink/35">cm</span>}
                                error={errors.heightCm}
                              />
                            </Field>
                          </div>
                        </div>
                      ) : null}

                      {step === 2 ? (
                        <div className="space-y-5 animate-fade-in">
                          <Field
                            label="What are you looking for?"
                            error={errors.relationshipIntents}
                            hint="Select all that apply. At least one is required."
                            required
                          >
                            <div className="grid gap-3 sm:grid-cols-2">
                              {INTENTIONS.map((option) => {
                                const Icon = intentionIcon[option.value] || Heart;
                                const active = data.relationshipIntents.includes(option.value);
                                return (
                                  <button
                                    key={option.value}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => {
                                      const next = active
                                        ? data.relationshipIntents.filter((item) => item !== option.value)
                                        : [...data.relationshipIntents, option.value];
                                      setField('relationshipIntents', next);
                                    }}
                                    className={cn(
                                      'rounded-2xl border p-4 text-left transition',
                                      active
                                        ? 'border-royal-600 bg-royal-50/60 ring-2 ring-royal/10'
                                        : 'border-ink/10 bg-white hover:border-royal/30'
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        'grid h-9 w-9 place-items-center rounded-xl',
                                        active ? 'bg-royal-600 text-white' : 'bg-mist text-ink/40'
                                      )}
                                    >
                                      <Icon size={17} />
                                    </span>
                                    <span className="mt-3 block text-sm font-bold text-ink">{option.label}</span>
                                    <span className="mt-1 block text-[11px] leading-relaxed text-ink/40">
                                      {option.description}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </Field>

                          <Field
                            label="Your interests"
                            error={errors.interests}
                            hint={`Choose up to 8. ${data.interests.length} selected.`}
                            required
                          >
                            <ChipSelect
                              multiple
                              max={8}
                              value={data.interests}
                              onChange={(value) => setField('interests', value)}
                              options={INTERESTS.map((interest) => ({ value: interest, label: interest }))}
                              size="sm"
                            />
                          </Field>

                          <Field
                            label="About you"
                            htmlFor="bio"
                            error={errors.bio}
                            hint={`${data.bio.length}/600 characters. Minimum 30.`}
                            required
                          >
                            <Textarea
                              id="bio"
                              value={data.bio}
                              onChange={(event) => setField('bio', event.target.value)}
                              placeholder="What makes you, you? Share what you value, how you spend a free Saturday, and the kind of connection you’re hoping to build."
                              maxLength={600}
                              rows={5}
                              error={errors.bio}
                            />
                          </Field>

                          <div>
                            <p className="mb-2 text-[13px] font-semibold text-ink/75">A few lifestyle details</p>
                            <div className="grid gap-3 sm:grid-cols-2">
                              {Object.keys(LIFESTYLE).map((key) => (
                                <Field key={key} label={LIFESTYLE_QUESTIONS[key]} htmlFor={`lifestyle-${key}`}>
                                  <Select
                                    id={`lifestyle-${key}`}
                                    value={data.lifestyle[key]}
                                    onChange={(event) => setLifestyle(key, event.target.value)}
                                  >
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
                        </div>
                      ) : null}

                      {step === 3 ? (
                        <div className="space-y-5 animate-fade-in">
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => fileInputRef.current?.click()}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click();
                            }}
                            onDragOver={(event) => {
                              event.preventDefault();
                              setDragging(true);
                            }}
                            onDragLeave={() => setDragging(false)}
                            onDrop={(event) => {
                              event.preventDefault();
                              setDragging(false);
                              addFiles(event.dataTransfer.files);
                            }}
                            className={cn(
                              'flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-10 text-center transition',
                              dragging
                                ? 'border-royal-500 bg-royal-50'
                                : 'border-ink/15 bg-mist/60 hover:border-royal/40 hover:bg-royal-50/40'
                            )}
                          >
                            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-royal-600 shadow-sm">
                              <ImagePlus size={24} />
                            </span>
                            <p className="mt-4 text-sm font-bold text-ink">Add your profile photos</p>
                            <p className="mt-1 max-w-sm text-xs leading-relaxed text-ink/45">
                              Drag and drop or tap to choose. JPG, PNG, WebP or HEIC, up to 8MB each. Your first photo
                              becomes your cover.
                            </p>
                            <span className="mt-4 rounded-full bg-white px-4 py-2 text-[11px] font-bold text-royal-700 shadow-sm">
                              Choose photos ({photos.length}/6)
                            </span>
                          </div>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                            multiple
                            className="hidden"
                            onChange={(event) => {
                              addFiles(event.target.files);
                              event.target.value = '';
                            }}
                          />

                          {photoError ? (
                            <div className="rounded-xl bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
                              {photoError}
                            </div>
                          ) : null}

                          {photos.length ? (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                              {photos.map((photo, index) => (
                                <div
                                  key={photo.id}
                                  className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-ink/10 bg-mist"
                                >
                                  <img
                                    src={photo.preview}
                                    alt={`Profile upload ${index + 1}`}
                                    className="h-full w-full object-cover"
                                  />
                                  {index === 0 ? (
                                    <span className="absolute left-2 top-2 rounded-full bg-gold-500 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-ink shadow-sm">
                                      Cover
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => makeCover(photo.id)}
                                      className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-ink shadow-sm backdrop-blur transition hover:bg-white"
                                    >
                                      Make cover
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => removePhoto(photo.id)}
                                    className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-ink/60 text-white backdrop-blur transition hover:bg-red-600"
                                    aria-label={`Remove photo ${index + 1}`}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              ))}
                              {photos.length < 6 ? (
                                <button
                                  type="button"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/12 bg-mist/40 text-ink/35 transition hover:border-royal/40 hover:text-royal-600"
                                >
                                  <ImagePlus size={22} />
                                  <span className="text-[10px] font-bold">Add another</span>
                                </button>
                              ) : null}
                            </div>
                          ) : null}

                          <div className="rounded-2xl border border-ink/[0.06] bg-mist/60 p-4">
                            <p className="flex items-center gap-2 text-[11px] font-bold text-ink/60">
                              <ShieldCheck size={14} className="text-emerald-600" /> Photo guidelines
                            </p>
                            <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-ink/45">
                              <li>Use recent photos where your face is clearly visible.</li>
                              <li>No group photos as your cover, contact details, or nudity.</li>
                              <li>Photos are reviewed for community safety before they go live in production.</li>
                            </ul>
                          </div>
                        </div>
                      ) : null}

                      {step === 4 ? (
                        <div className="space-y-5 animate-fade-in">
                          <Field label="I would like to meet" error={errors['preferences.gender']} required>
                            <div className="grid grid-cols-3 gap-2">
                              {PREFERENCE_GENDERS.map((option) => (
                                <button
                                  key={option.value}
                                  type="button"
                                  onClick={() => setPreference('gender', option.value)}
                                  className={cn(
                                    'rounded-2xl border px-3 py-3 text-xs font-bold transition',
                                    data.preferences.gender === option.value
                                      ? 'border-royal-600 bg-royal-600 text-white'
                                      : 'border-ink/10 bg-white text-ink/50 hover:border-royal/30'
                                  )}
                                >
                                  {option.label}
                                </button>
                              ))}
                            </div>
                          </Field>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Youngest age" error={errors['preferences.ageMin']} required>
                              <Select
                                value={data.preferences.ageMin}
                                onChange={(event) => {
                                  const value = Number(event.target.value);
                                  setPreference('ageMin', value);
                                  if (value > Number(data.preferences.ageMax)) setPreference('ageMax', value);
                                }}
                                error={errors['preferences.ageMin']}
                              >
                                {ageOptions.map((value) => (
                                  <option key={value} value={value}>
                                    {value}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                            <Field label="Oldest age" error={errors['preferences.ageMax']} required>
                              <Select
                                value={data.preferences.ageMax}
                                onChange={(event) => setPreference('ageMax', Number(event.target.value))}
                                error={errors['preferences.ageMax']}
                              >
                                {[...ageOptions, 100].map((value) => (
                                  <option key={value} value={value}>
                                    {value}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                          </div>

                          <Field
                            label="Preferred states"
                            hint="Optional. Leave empty to see compatible people across Nigeria."
                          >
                            <MultiSelect
                              options={STATE_NAMES.map((state) => ({ value: state, label: state }))}
                              value={data.preferences.states}
                              onChange={(value) => setPreference('states', value)}
                              placeholder="Add a state"
                              emptyLabel="No state preference — all of Nigeria"
                            />
                          </Field>

                          <Field label="Faith preference" hint="Optional.">
                            <ChipSelect
                              multiple
                              value={data.preferences.religions}
                              onChange={(value) => setPreference('religions', value)}
                              options={RELIGIONS.map((item) => ({ value: item.value, label: item.label }))}
                              size="sm"
                            />
                          </Field>

                          <Field label="Education preference" hint="Optional.">
                            <ChipSelect
                              multiple
                              value={data.preferences.education}
                              onChange={(value) => setPreference('education', value)}
                              options={EDUCATION_LEVELS.map((item) => ({ value: item.value, label: item.label }))}
                              size="sm"
                            />
                          </Field>

                          <Field label="Relationship goals you’re open to" hint="Optional.">
                            <ChipSelect
                              multiple
                              value={data.preferences.intentions}
                              onChange={(value) => setPreference('intentions', value)}
                              options={INTENTIONS.map((item) => ({ value: item.value, label: item.label }))}
                              size="sm"
                            />
                          </Field>

                          <div className="rounded-2xl border border-gold-500/25 bg-gold-50/60 p-4">
                            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-gold-800">
                              <Sparkles size={13} /> Your profile at a glance
                            </div>
                            <div className="mt-3 flex items-center gap-3">
                              {photos[0] ? (
                                <img
                                  src={photos[0].preview}
                                  alt=""
                                  className="h-16 w-14 rounded-xl object-cover"
                                />
                              ) : (
                                <span className="grid h-16 w-14 place-items-center rounded-xl bg-white text-ink/25">
                                  <Camera size={20} />
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-display text-lg font-semibold text-ink">
                                  {data.firstName || 'Your name'} {data.lastName ? `${data.lastName.charAt(0)}.` : ''}
                                  {age ? `, ${age}` : ''}
                                </p>
                                <p className="truncate text-[11px] text-ink/45">
                                  {[data.city, data.state].filter(Boolean).join(', ') || 'Your location'}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-ink/45">
                                  {data.relationshipIntents.length
                                    ? data.relationshipIntents
                                        .map(
                                          (value) =>
                                            INTENTIONS.find((item) => item.value === value)?.label || value
                                        )
                                        .join(', ')
                                    : 'Your relationship goals'}
                                </p>
                              </div>
                            </div>
                            <p className="mt-3 text-[10px] leading-relaxed text-ink/40">
                              You can edit every detail later in your profile settings. Your preferences only guide
                              discovery; they never guarantee an outcome.
                            </p>
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>

                {!fatalError ? (
                  <div className="flex items-center justify-between gap-3 border-t border-ink/[0.06] bg-mist/50 px-5 py-4 sm:px-8">
                    <Button
                      variant="ghost"
                      onClick={previousStep}
                      disabled={step === 0 || submitting}
                      icon={ArrowLeft}
                      className="px-3"
                    >
                      Back
                    </Button>
                    <div className="flex items-center gap-2">
                      <span className="hidden text-[10px] font-semibold text-ink/30 sm:block">
                        {step + 1} of {steps.length}
                      </span>
                      {step < steps.length - 1 ? (
                        <Button onClick={nextStep} iconRight={ArrowRight}>
                          Continue
                        </Button>
                      ) : (
                        <Button onClick={submit} loading={submitting} variant="gold" iconRight={ArrowRight}>
                          Create my profile
                        </Button>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
