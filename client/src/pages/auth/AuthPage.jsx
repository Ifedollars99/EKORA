import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Crown, Heart, Mail, ShieldAlert, ShieldCheck, Sparkles, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../../components/auth/AuthLayout';
import Button from '../../components/ui/Button';
import { Field, Input } from '../../components/ui/Field';
import { authApi } from '../../api';
import { PENDING_AUTH_KEY } from '../../api/client';
import { formatEmail } from '../../utils/format';
import { apiErrorMessage, apiErrorCode } from '../../utils/errors';
import { cn } from '../../utils/cn';

const modes = [
  { value: 'login', label: 'Sign in' },
  { value: 'register', label: 'Join EKORA' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState(location.state?.mode === 'register' ? 'register' : 'login');
  const [config, setConfig] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: { email: formatEmail(location.state?.email) },
    mode: 'onTouched',
  });

  useEffect(() => {
    authApi
      .config()
      .then(setConfig)
      .catch(() => setConfig(null));
  }, []);

  const validateEmail = (value) => {
    const email = formatEmail(value);
    if (!email) return 'Enter your email address.';
    if (!EMAIL_PATTERN.test(email)) return 'Enter a valid email address.';
    return true;
  };

  const onSubmit = async ({ email }) => {
    const normalized = formatEmail(email);
    setSubmitting(true);
    try {
      const response = await authApi.requestOtp({ email: normalized, purpose: mode });
      const pending = {
        email: response.data.email,
        purpose: mode,
        devOtp: response.data.devOtp || '',
        resendAfter: response.data.resendAfter || 60,
        expiresIn: response.data.expiresIn || 600,
        developmentMode: Boolean(response.data.developmentMode),
      };
      sessionStorage.setItem(PENDING_AUTH_KEY, JSON.stringify(pending));
      toast.success(
        response.data.developmentMode
          ? 'Mock verification code ready. Nothing was sent by email.'
          : `Code sent to ${response.data.email}.`
      );
      navigate('/auth/verify');
    } catch (error) {
      const code = apiErrorCode(error);
      if (code === 'ACCOUNT_EXISTS' && mode === 'register') {
        setMode('login');
        toast.error('That email already has an EKORA account. Sign in instead.');
      } else if (code === 'ACCOUNT_NOT_FOUND' && mode === 'login') {
        setMode('register');
        toast('That email is new to EKORA. Create your profile to join.', { icon: '✨' });
      } else {
        toast.error(apiErrorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (email) => {
    if (!email) return;
    setMode('login');
    setValue('email', formatEmail(email), { shouldValidate: true, shouldDirty: true, shouldTouch: true });
  };

  const isRegister = mode === 'register';

  return (
    <AuthLayout>
      <div className="animate-fade-up">
        <div className="mb-6">
          <p className="eyebrow">{isRegister ? 'Begin something intentional' : 'Welcome back'}</p>
          <h2 className="mt-2 font-display text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
            {isRegister ? 'Your person could be one hello away.' : 'Good to see you again.'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink/50">
            {isRegister
              ? 'Create a thoughtful profile, meet email-verified people, and take your time.'
              : 'Sign in with the email address linked to your EKORA profile.'}
          </p>
        </div>

        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-gold-500/25 bg-gold-50/80 px-4 py-3.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700">
            <ShieldAlert size={16} />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold-800">
              Adults only · 18+ · Not for kids
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-gold-900/60">
              EKORA is a dating community for adults. If you are under 18, this space is not for you.
            </p>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-1 rounded-full border border-ink/[0.07] bg-white p-1 shadow-sm">
          {modes.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setMode(item.value)}
              className={cn(
                'rounded-full px-4 py-2.5 text-xs font-bold transition',
                mode === item.value ? 'bg-ink text-white shadow-sm' : 'text-ink/45 hover:text-ink'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field
            label="Email address"
            htmlFor="email"
            error={errors.email?.message}
            hint="We’ll email you a 6-digit verification code. Delivered straight to your inbox — completely free."
            required
          >
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              leftIcon={Mail}
              error={errors.email?.message}
              {...register('email', { validate: validateEmail })}
            />
          </Field>

          <Button type="submit" loading={submitting} className="w-full" size="lg" iconRight={ArrowRight}>
            {isRegister ? 'Send my verification code' : 'Send sign-in code'}
          </Button>

          <p className="text-center text-[11px] leading-relaxed text-ink/35">
            By continuing, you confirm you are at least 18 years old.{' '}
            <span className="font-bold text-ink/55">EKORA is not for kids.</span> You agree to EKORA’s
            community standards. Your email address is never shown publicly.
          </p>
        </form>

        {config?.devOtpEnabled ? (
          <div className="mt-6 rounded-2xl border border-gold-500/25 bg-gold-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700">
                <Sparkles size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gold-800">
                  Development mock email
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-gold-800/65">
                  No live email is sent in this environment. The six-digit code appears on the next screen.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {config.demoEmail ? (
                    <button
                      type="button"
                      onClick={() => fillDemo(config.demoEmail)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-gold-600/20 bg-white px-2.5 py-1.5 text-[10px] font-bold text-gold-800 transition hover:border-gold-600/40"
                    >
                      <Heart size={11} /> Demo: {formatEmail(config.demoEmail)}
                    </button>
                  ) : null}
                  {config.adminEmail ? (
                    <button
                      type="button"
                      onClick={() => fillDemo(config.adminEmail)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-gold-600/20 bg-white px-2.5 py-1.5 text-[10px] font-bold text-gold-800 transition hover:border-gold-600/40"
                    >
                      <Crown size={11} /> Admin: {formatEmail(config.adminEmail)}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-7 grid grid-cols-3 gap-2 border-t border-ink/[0.06] pt-5">
          {[
            { icon: ShieldCheck, label: 'Email verified' },
            { icon: Star, label: 'Intentional profiles' },
            { icon: ShieldAlert, label: '18+ community' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex flex-col items-center gap-1.5 text-center">
                <Icon size={15} className="text-gold-600" />
                <span className="text-[9px] font-bold uppercase tracking-wide text-ink/35">{item.label}</span>
              </div>
            );
          })}
        </div>

        <p className="mt-5 text-center text-[11px] text-ink/40">
          {isRegister ? 'Already have an account?' : 'New to EKORA?'}{' '}
          <button
            type="button"
            onClick={() => setMode(isRegister ? 'login' : 'register')}
            className="font-bold text-royal-600 hover:underline"
          >
            {isRegister ? 'Sign in' : 'Create your profile'}
          </button>
        </p>
      </div>
    </AuthLayout>
  );
}
