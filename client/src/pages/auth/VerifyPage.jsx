import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, KeyRound, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../../components/auth/AuthLayout';
import Button from '../../components/ui/Button';
import { PENDING_AUTH_KEY, REGISTRATION_TOKEN_KEY } from '../../api/client';
import { authApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { formatEmail } from '../../utils/format';
import { apiErrorMessage, apiErrorCode, apiErrorDetails } from '../../utils/errors';
import { cn } from '../../utils/cn';

export default function VerifyPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [pending, setPending] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(PENDING_AUTH_KEY) || 'null');
    } catch {
      return null;
    }
  });
  const [digits, setDigits] = useState(['', '', '', '', '']);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(pending?.resendAfter || 60);
  const [devOtp, setDevOtp] = useState(pending?.devOtp || '');
  const inputRefs = useRef([]);

  useEffect(() => {
    if (!pending) navigate('/auth', { replace: true });
  }, [pending, navigate]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const setCode = (value) => {
    const clean = value.replace(/\D/g, '').slice(0, 5);
    const next = ['', '', '', '', ''];
    clean.split('').forEach((char, index) => {
      next[index] = char;
    });
    setDigits(next);
    setError('');
    if (clean.length === 5) inputRefs.current[4]?.focus();
    else inputRefs.current[Math.min(clean.length, 4)]?.focus();
  };

  const handleChange = (index, value) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      setDigits((current) => current.map((digit, position) => (position === index ? '' : digit)));
      return;
    }
    if (clean.length > 1) {
      setCode(digits.join('').slice(0, index) + clean);
      return;
    }
    setDigits((current) => current.map((digit, position) => (position === index ? clean : digit)));
    setError('');
    if (index < 4) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (event.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < 4) inputRefs.current[index + 1]?.focus();
  };

  const handlePaste = (event) => {
    event.preventDefault();
    setCode(event.clipboardData.getData('text'));
  };

  const submit = async (event) => {
    event?.preventDefault();
    const code = digits.join('');
    if (code.length !== 5) {
      setError('Enter all five digits from the code shown above.');
      return;
    }
    if (!pending) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await authApi.verifyOtp({
        email: pending.email,
        purpose: pending.purpose,
        code,
      });
      const data = response.data;
      if (data.next === 'onboarding') {
        sessionStorage.setItem(REGISTRATION_TOKEN_KEY, data.registrationToken);
        sessionStorage.setItem('ekora_registration_email', data.email);
        sessionStorage.removeItem(PENDING_AUTH_KEY);
        toast.success('Code verified. Let’s build your profile.');
        navigate('/onboarding', { replace: true });
        return;
      }
      sessionStorage.removeItem(PENDING_AUTH_KEY);
      login(data.accessToken, data.user);
      toast.success(response.message || 'Welcome back to EKORA.');
      navigate(data.user?.role === 'admin' ? '/admin' : '/discover', { replace: true });
    } catch (requestError) {
      const codeName = apiErrorCode(requestError);
      const message = apiErrorMessage(requestError);
      setError(message);
      setDigits(['', '', '', '', '']);
      inputRefs.current[0]?.focus();
      if (codeName === 'OTP_EXPIRED' || codeName === 'OTP_LOCKED' || codeName === 'OTP_NOT_FOUND') {
        setSecondsLeft(0);
      }
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    if (!pending || secondsLeft > 0) return;
    setResending(true);
    try {
      const response = await authApi.requestOtp({ email: pending.email, purpose: pending.purpose });
      const next = {
        ...pending,
        devOtp: response.data.devOtp || '',
        resendAfter: response.data.resendAfter || 60,
        developmentMode: Boolean(response.data.developmentMode),
      };
      sessionStorage.setItem(PENDING_AUTH_KEY, JSON.stringify(next));
      setPending(next);
      setDevOtp(next.devOtp);
      setSecondsLeft(next.resendAfter);
      setDigits(['', '', '', '', '']);
      setError('');
      inputRefs.current[0]?.focus();
      toast.success(next.developmentMode ? 'A new code is ready below.' : 'A new code has been sent.');
    } catch (requestError) {
      const retryAfter = apiErrorDetails(requestError)?.retryAfter;
      if (retryAfter) setSecondsLeft(Number(retryAfter));
      toast.error(apiErrorMessage(requestError));
    } finally {
      setResending(false);
    }
  };

  const changeEmail = () => {
    sessionStorage.removeItem(PENDING_AUTH_KEY);
    navigate('/auth', { state: { mode: pending?.purpose, email: pending?.email } });
  };

  if (!pending) return null;

  const onScreenCode = Boolean(pending.developmentMode || devOtp);

  return (
    <AuthLayout>
      <div className="animate-fade-up">
        <button
          type="button"
          onClick={changeEmail}
          className="mb-6 inline-flex items-center gap-1.5 text-[11px] font-bold text-ink/40 transition hover:text-ink"
        >
          <ArrowLeft size={14} /> Use a different email
        </button>

        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-royal-50 text-royal-600">
          <KeyRound size={25} strokeWidth={1.8} />
        </span>
        <p className="eyebrow mt-5">{onScreenCode ? 'Verification code' : 'One last check'}</p>
        <h2 className="mt-2 font-display text-[34px] font-semibold leading-tight tracking-tight text-ink sm:text-[40px]">
          Enter your five-digit code.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-ink/50">
          {onScreenCode ? (
            <>
              Use the code shown below for <span className="font-bold text-ink">{formatEmail(pending.email)}</span>.
              It expires in 10 minutes.
            </>
          ) : (
            <>
              We sent a code to <span className="font-bold text-ink">{formatEmail(pending.email)}</span>. It expires
              in 10 minutes.
            </>
          )}
        </p>

        {onScreenCode ? (
          <div className="mt-5 rounded-2xl border border-gold-500/25 bg-gold-50/80 p-4">
            <div className="flex items-start gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700">
                <Sparkles size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-800">On-screen verification code</p>
                {devOtp ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-2xl font-bold tracking-[0.28em] text-ink">{devOtp}</span>
                    <button
                      type="button"
                      onClick={() => setCode(devOtp)}
                      className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-gold-800 shadow-sm transition hover:bg-gold-100"
                    >
                      Fill code
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-[11px] leading-relaxed text-gold-800/70">
                    The code was not displayed. Generate a new one below.
                  </p>
                )}
                <p className="mt-1.5 text-[10px] leading-relaxed text-gold-800/55">
                  No email is sent right now. Enter this code above to continue.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <form onSubmit={submit} className="mt-6" noValidate>
          <div className="flex justify-between gap-1.5 sm:gap-2" onPaste={handlePaste}>
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(node) => {
                  inputRefs.current[index] = node;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                aria-label={`Digit ${index + 1}`}
                maxLength={1}
                value={digit}
                onChange={(event) => handleChange(index, event.target.value)}
                onKeyDown={(event) => handleKeyDown(index, event)}
                className={cn(
                  'h-14 w-full rounded-2xl border bg-white text-center font-display text-2xl font-semibold text-ink outline-none transition sm:h-16',
                  error
                    ? 'border-red-300 focus:border-red-500 focus:ring-4 focus:ring-red-100'
                    : 'border-ink/12 focus:border-royal/60 focus:ring-4 focus:ring-royal/10'
                )}
              />
            ))}
          </div>

          {error ? (
            <div className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">{error}</div>
          ) : (
            <p className="mt-3 text-center text-[11px] text-ink/35">
              Tip: you can paste the whole code at once.
            </p>
          )}

          <Button type="submit" loading={submitting} disabled={digits.join('').length !== 5} className="mt-5 w-full" size="lg" iconRight={ArrowRight}>
            Verify and continue
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-ink/40">
          {secondsLeft > 0 ? (
            <span>
              Need a new code? Available in{' '}
              <span className="font-bold text-ink/60">
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              </span>
            </span>
          ) : (
            <button
              type="button"
              onClick={resend}
              disabled={resending}
              className="inline-flex items-center gap-1.5 font-bold text-royal-600 hover:underline disabled:opacity-50"
            >
              <RotateCcw size={13} className={resending ? 'animate-spin' : ''} /> Generate a new code
            </button>
          )}
        </div>

        <div className="mt-8 flex items-start gap-2.5 rounded-2xl bg-mist px-4 py-3.5">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-royal-600" />
          <p className="text-[11px] leading-relaxed text-ink/50">
            EKORA will never ask for this code outside this screen. Never share it with anyone.
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
