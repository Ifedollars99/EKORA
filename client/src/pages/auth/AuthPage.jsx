import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Crown, Heart, Phone, ShieldCheck, Sparkles, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../../components/auth/AuthLayout';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { authApi } from '../../api';
import { PENDING_AUTH_KEY } from '../../api/client';
import { isValidPhoneDigits, phoneToDigits, toE164, formatPhoneDisplay } from '../../utils/format';
import { apiErrorMessage, apiErrorCode } from '../../utils/errors';
import { cn } from '../../utils/cn';

const modes = [
  { value: 'login', label: 'Sign in' },
  { value: 'register', label: 'Join MMK' },
];

export default function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState(location.state?.mode === 'register' ? 'register' : 'login');
  const [config, setConfig] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: { digits: phoneToDigits(location.state?.digits || '') },
    mode: 'onTouched',
  });

  useEffect(() => {
    authApi
      .config()
      .then(setConfig)
      .catch(() => setConfig(null));
  }, []);

  const onSubmit = async ({ digits }) => {
    if (!isValidPhoneDigits(digits)) {
      setError('digits', { message: 'Enter a valid Nigerian mobile number.' });
      return;
    }
    setSubmitting(true);
    try {
      const phone = toE164(digits);
      const response = await authApi.requestOtp({ phone, purpose: mode });
      const pending = {
        phone: response.data.phone,
        purpose: mode,
        devOtp: response.data.devOtp || '',
        resendAfter: response.data.resendAfter || 60,
        expiresIn: response.data.expiresIn || 600,
        developmentMode: Boolean(response.data.developmentMode),
      };
      sessionStorage.setItem(PENDING_AUTH_KEY, JSON.stringify(pending));
      toast.success(
        response.data.developmentMode
          ? 'Mock verification code ready. Nothing was sent by SMS.'
          : `Code sent to ${formatPhoneDisplay(response.data.phone)}.`
      );
      navigate('/auth/verify');
    } catch (error) {
      const code = apiErrorCode(error);
      if (code === 'ACCOUNT_EXISTS' && mode === 'register') {
        setMode('login');
        toast.error('That number already has an MMK account. Sign in instead.');
      } else if (code === 'ACCOUNT_NOT_FOUND' && mode === 'login') {
        setMode('register');
        toast('That number is new to MMK. Create your profile to join.', { icon: '✨' });
      } else {
        toast.error(apiErrorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (phone) => {
    setMode('login');
    setValue('digits', phoneToDigits(phone), { shouldValidate: true, shouldTouch: true });
  };

  const isRegister = mode === 'register';

  return (
    <AuthLayout>
      <div className="animate-fade-up">
        <div className="mb-7">
          <p className="eyebrow">{isRegister ? 'Begin something intentional' : 'Welcome back'}</p>
          <h2 className="mt-2 font-display text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
            {isRegister ? 'Your person could be one hello away.' : 'Good to see you again.'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink/50">
            {isRegister
              ? 'Create a thoughtful profile, meet phone-verified people, and take your time.'
              : 'Sign in with the phone number linked to your MMK profile.'}
          </p>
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
          <div>
            <label htmlFor="phone" className="label">
              Nigerian mobile number
            </label>
            <Controller
              name="digits"
              control={control}
              rules={{
                validate: (value) =>
                  isValidPhoneDigits(value) || 'Enter a valid Nigerian mobile number.',
              }}
              render={({ field }) => (
                <div
                  className={cn(
                    'flex overflow-hidden rounded-2xl border bg-white transition focus-within:border-royal/60 focus-within:ring-4 focus-within:ring-royal/10',
                    errors.digits ? 'border-red-400' : 'border-ink/12'
                  )}
                >
                  <span className="flex items-center gap-1.5 border-r border-ink/[0.07] bg-mist/60 px-3.5 text-sm font-bold text-ink/55">
                    <Phone size={14} className="text-ink/30" />
                    +234
                  </span>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="803 123 4567"
                    maxLength={10}
                    className="min-w-0 flex-1 bg-transparent px-3.5 py-3.5 text-sm font-semibold tracking-wide text-ink outline-none placeholder:font-normal placeholder:text-ink/30"
                    value={field.value}
                    onChange={(event) => field.onChange(phoneToDigits(event.target.value))}
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                  />
                </div>
              )}
            />
            {errors.digits ? (
              <p className="error-text">{errors.digits.message}</p>
            ) : (
              <p className="hint">We accept 070, 080, 081, 090 and 091 numbers. Standard SMS rates may apply.</p>
            )}
          </div>

          <Button type="submit" loading={submitting} className="w-full" size="lg" iconRight={ArrowRight}>
            {isRegister ? 'Send my verification code' : 'Send sign-in code'}
          </Button>

          <p className="text-center text-[11px] leading-relaxed text-ink/35">
            By continuing, you confirm you are 18 or older and agree to MMK’s community standards. Your phone number
            is never shown publicly.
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
                  Development mock SMS
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-gold-800/65">
                  No live SMS is sent in this environment. The six-digit code appears on the next screen.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {config.demoPhone ? (
                    <button
                      type="button"
                      onClick={() => fillDemo(config.demoPhone)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-gold-600/20 bg-white px-2.5 py-1.5 text-[10px] font-bold text-gold-800 transition hover:border-gold-600/40"
                    >
                      <Heart size={11} /> Demo: {formatPhoneDisplay(config.demoPhone)}
                    </button>
                  ) : null}
                  {config.adminPhone ? (
                    <button
                      type="button"
                      onClick={() => fillDemo(config.adminPhone)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-gold-600/20 bg-white px-2.5 py-1.5 text-[10px] font-bold text-gold-800 transition hover:border-gold-600/40"
                    >
                      <Crown size={11} /> Admin: {formatPhoneDisplay(config.adminPhone)}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-7 grid grid-cols-3 gap-2 border-t border-ink/[0.06] pt-5">
          {[
            { icon: ShieldCheck, label: 'Phone verified' },
            { icon: Star, label: 'Intentional profiles' },
            { icon: ShieldCheck, label: 'Safety for all' },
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
          {isRegister ? 'Already have an account?' : 'New to MMK?'}{' '}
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
