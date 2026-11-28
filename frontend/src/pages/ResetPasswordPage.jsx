import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudLightning,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { authApi } from '../services/api';
import { useWeather } from '../context/WeatherContext';
import { LocalLanguageSelector } from '../components/LocalLanguageSelector';

function evaluatePasswordRules(pw = '') {
  return {
    minLength: pw.length >= 8,
    uppercase: /[A-Z]/.test(pw),
    lowercase: /[a-z]/.test(pw),
    number: /\d/.test(pw),
    special: /[^A-Za-z0-9]/.test(pw),
  };
}

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const { dir } = useWeather();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const [tokenState, setTokenState] = useState({ checking: Boolean(token), valid: false, reason: token ? '' : 'invalid' });
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!token) {
      setTokenState({ checking: false, valid: false, reason: 'invalid' });
      return;
    }
    let mounted = true;
    setTokenState({ checking: true, valid: false, reason: '' });
    authApi
      .verifyResetToken(token)
      .then((res) => {
        if (mounted) {
          setTokenState({
            checking: false,
            valid: Boolean(res?.valid),
            reason: res?.reason || (res?.valid ? 'ok' : 'invalid'),
          });
        }
      })
      .catch(() => {
        if (mounted) {
          setTokenState({ checking: false, valid: false, reason: 'invalid' });
        }
      });
    return () => {
      mounted = false;
    };
  }, [token]);

  const rules = useMemo(() => evaluatePasswordRules(newPassword), [newPassword]);
  const passedCount = Object.values(rules).filter(Boolean).length;
  const allStrong = passedCount === 5;
  const passwordsMatch = Boolean(newPassword) && newPassword === confirmPassword;

  const strengthLabel =
    passedCount <= 2
      ? t('auth.strengthWeak')
      : passedCount <= 4
      ? t('auth.strengthMedium')
      : t('auth.strengthStrong');

  const strengthColor =
    passedCount <= 2 ? 'bg-[#E76F51]' : passedCount <= 4 ? 'bg-[#F3B44A]' : 'bg-[#238B62]';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token || !tokenState.valid) return;
    if (!allStrong) {
      setError(t('auth.weakPasswordError'));
      return;
    }
    if (!passwordsMatch) {
      setError(t('auth.passwordMismatchError'));
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await authApi.resetPassword({
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setSuccessMsg(t('auth.resetSuccessMessage'));
      setTimeout(() => {
        navigate('/auth', { replace: true });
      }, 2200);
    } catch (err) {
      setError(err?.response?.data?.detail || t('auth.invalidOrExpiredToken'));
    } finally {
      setSubmitting(false);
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

        <div className="rounded-3xl bg-white dark:bg-[#132622] border border-[#DCE7E0] dark:border-slate-700 shadow-elevated p-6 sm:p-8 space-y-5">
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

          <h2 className="font-display text-2xl font-extrabold text-[#193D31] dark:text-white">
            {t('auth.resetHeading')}
          </h2>

          {tokenState.checking ? (
            <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-4 text-sm text-[#64766C]">
              {t('common.loading')}
            </div>
          ) : successMsg ? (
            <div className="rounded-2xl bg-[#EAF2ED] border border-[#238B62]/30 p-5 space-y-3 text-sm text-[#193D31]">
              <div className="flex items-start gap-2 font-bold text-[#238B62]">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
              <Link
                to="/auth"
                className="inline-flex items-center justify-center w-full py-2.5 rounded-xl bg-[#238B62] text-white font-bold text-sm"
              >
                {t('auth.backToLogin')}
              </Link>
            </div>
          ) : !tokenState.valid ? (
            <div className="rounded-2xl bg-[#FEEAE5] border border-[#F6BFB1] p-5 space-y-3 text-xs text-[#9F2E1A]">
              <div className="flex items-start gap-2 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>
                  {tokenState.reason === 'expired'
                    ? t('auth.expiredTokenError')
                    : tokenState.reason === 'used'
                    ? t('auth.usedTokenError')
                    : t('auth.invalidOrExpiredToken')}
                </span>
              </div>
              <Link
                to="/forgot-password"
                className="inline-flex items-center justify-center w-full py-2.5 rounded-xl bg-[#238B62] hover:bg-[#193D31] text-white font-bold text-xs"
              >
                {t('auth.requestNewLink')}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-2xl bg-[#FEEAE5] border border-[#F6BFB1] px-4 py-3 text-xs font-semibold text-[#9F2E1A]">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#193D31] dark:text-slate-200 mb-1.5">
                  {t('auth.newPasswordLabel')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64766C] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showNew ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full ps-10 pe-10 py-3 rounded-xl bg-[#F2F6F3] dark:bg-slate-900 border border-[#DCE7E0] dark:border-slate-700 focus:border-[#238B62] focus:outline-none text-sm text-[#193D31] dark:text-white ltr-keep"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((s) => !s)}
                    aria-label={showNew ? 'Hide password' : 'Show password'}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-[#64766C] hover:text-[#193D31]"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Password Strength Indicator & 5 Policy Checks */}
              <div className="rounded-2xl bg-[#F2F6F3] dark:bg-slate-900 border border-[#DCE7E0] dark:border-slate-700 p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#64766C]">{t('auth.passwordStrength')}</span>
                  <span className="font-extrabold text-[#193D31] dark:text-white">{strengthLabel}</span>
                </div>
                <div className="h-2 rounded-full bg-[#DCE7E0] overflow-hidden">
                  <div
                    className={`h-full transition-all ${strengthColor}`}
                    style={{ width: `${(passedCount / 5) * 100}%` }}
                  />
                </div>
                <ul className="space-y-1 text-[11px]">
                  {[
                    ['minLength', t('auth.ruleMin8')],
                    ['uppercase', t('auth.ruleUppercase')],
                    ['lowercase', t('auth.ruleLowercase')],
                    ['number', t('auth.ruleNumber')],
                    ['special', t('auth.ruleSpecial')],
                  ].map(([key, label]) => (
                    <li
                      key={key}
                      className={`flex items-center gap-1.5 ${
                        rules[key] ? 'text-[#238B62] font-bold' : 'text-[#64766C]'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#193D31] dark:text-slate-200 mb-1.5">
                  {t('auth.confirmPasswordLabel')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64766C] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full ps-10 pe-10 py-3 rounded-xl bg-[#F2F6F3] dark:bg-slate-900 border border-[#DCE7E0] dark:border-slate-700 focus:border-[#238B62] focus:outline-none text-sm text-[#193D31] dark:text-white ltr-keep"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-[#64766C] hover:text-[#193D31]"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword && !passwordsMatch && (
                  <p className="text-[11px] font-semibold text-[#9F2E1A] mt-1">
                    {t('auth.passwordMismatchError')}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || !allStrong || !passwordsMatch}
                className="w-full py-3 rounded-xl bg-[#238B62] hover:bg-[#193D31] text-white font-bold text-sm transition-colors disabled:opacity-50"
              >
                {submitting ? t('common.loading') : t('auth.resetButton')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
