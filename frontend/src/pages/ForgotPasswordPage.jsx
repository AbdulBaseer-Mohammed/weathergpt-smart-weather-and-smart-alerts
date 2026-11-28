import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CloudLightning, Mail, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { authApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { language, dir } = useWeather();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError(t('auth.invalidEmailError'));
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await authApi.forgotPassword({ email: cleaned, language });
      setSubmitted(true);
      setStatusMessage(t('auth.forgotGenericConfirmation'));
    } catch (err) {
      if (err?.response?.status === 429) {
        setError(err.response?.data?.detail || t('auth.rateLimitError'));
      } else if (err?.response?.status === 422) {
        setError(t('auth.invalidEmailError'));
      } else {
        setError(err?.response?.data?.detail || t('auth.recoveryRequestError'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const cleaned = email.trim();
    if (!cleaned || resending) return;
    setError('');
    setResending(true);
    try {
      await authApi.resendResetEmail({ email: cleaned, language });
      setStatusMessage(t('auth.forgotGenericConfirmation'));
    } catch (err) {
      setError(err?.response?.data?.detail || t('auth.rateLimitError'));
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      dir={dir}
      className="min-h-screen bg-[#F2F6F3] dark:bg-[#0B1714] flex flex-col justify-center items-center p-4 sm:p-6"
    >
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/auth"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#238B62] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl-mirror" />
            {t('auth.backToLogin')}
          </Link>
          <LocalLanguageSelector compact />
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#132622] border border-[#DCE7E0] dark:border-slate-700 shadow-elevated p-6 sm:p-8 space-y-6">
          {/* WeatherGPT Branding */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#238B62] flex items-center justify-center shadow-sm shrink-0">
              <CloudLightning className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-display font-extrabold text-xl text-[#193D31] dark:text-white">
                WeatherGPT
              </h1>
              <p className="text-xs font-semibold text-[#64766C] dark:text-slate-300">
                {t('auth.securityRecoveryBadge')}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-extrabold text-[#193D31] dark:text-white">
              {t('auth.forgotHeading')}
            </h2>
            <p className="text-sm text-[#64766C] dark:text-slate-300 leading-relaxed">
              {t('auth.forgotDescription')}
            </p>
          </div>

          {error && (
            <div className="rounded-2xl bg-[#FEEAE5] border border-[#F6BFB1] px-4 py-3 text-xs font-semibold text-[#9F2E1A]">
              {error}
            </div>
          )}

          {submitted && (
            <div className="rounded-2xl bg-[#EAF2ED] border border-[#238B62]/30 p-4 space-y-2.5 text-xs text-[#193D31]">
              <div className="flex items-start gap-2 font-bold text-[#238B62]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{statusMessage || t('auth.forgotGenericConfirmation')}</span>
              </div>
              <p className="text-[#64766C]">{t('auth.resetExpiryNote')}</p>
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#DCE7E0] font-bold text-[#238B62] hover:border-[#238B62] disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                {t('auth.resendEmailButton')}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#193D31] dark:text-slate-200 mb-1.5">
                {t('auth.registeredEmailLabel')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64766C] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="you@example.com"
                  className="w-full ps-10 pe-4 py-3 rounded-xl bg-[#F2F6F3] dark:bg-slate-900 border border-[#DCE7E0] dark:border-slate-700 focus:border-[#238B62] focus:outline-none text-sm text-[#193D31] dark:text-white ltr-keep"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#238B62] hover:bg-[#193D31] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {submitting ? t('common.loading') : t('auth.sendVerificationEmail')}
            </button>
          </form>

          <div className="pt-3 border-t border-[#DCE7E0] dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-[#64766C]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#238B62]" />
              {t('auth.primaryEmailChannelNote')}
            </span>
            <Link to="/auth" className="font-bold text-[#238B62] hover:underline">
              {t('auth.backToLogin')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
