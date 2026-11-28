import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useWeather } from '../context/WeatherContext';
import { authApi } from '../services/api';
import { getLanguageOption } from '../utils/i18n';
import { MultiChannelNotificationSettings } from '../components/MultiChannelNotificationSettings';

export function ProfilePage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { savedLocations, alerts, notifications, dir, pushToast } = useWeather();
  const navigate = useNavigate();

  const [securityInfo, setSecurityInfo] = useState(null);
  const [securityConsent, setSecurityConsent] = useState(false);
  const [savingSecurity, setSavingSecurity] = useState(false);
  const [securityFeedback, setSecurityFeedback] = useState('');

  const loadSecurityInfo = useCallback(async () => {
    try {
      const data = await authApi.getSecurityNotifications();
      setSecurityInfo(data);
      setSecurityConsent(Boolean(data?.whatsapp_security_opt_in));
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    loadSecurityInfo();
  }, [loadSecurityInfo]);

  const handleToggleWhatsappSecurity = async (enableTarget) => {
    setSecurityFeedback('');
    setSavingSecurity(true);
    try {
      const updated = await authApi.updateSecurityNotifications({
        whatsapp_security_enabled: enableTarget,
        consent_given: enableTarget ? securityConsent : false,
      });
      setSecurityInfo(updated);
      setSecurityConsent(Boolean(updated.whatsapp_security_opt_in));
      pushToast?.({
        title: t('security.heading'),
        message: enableTarget ? t('security.enabledSuccess') : t('security.disabledSuccess'),
        severity: 'LOW',
      });
      setSecurityFeedback(enableTarget ? t('security.enabledSuccess') : t('security.disabledSuccess'));
    } catch (err) {
      setSecurityFeedback(err?.response?.data?.detail || t('security.verificationRequiredError'));
    } finally {
      setSavingSecurity(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6" dir={dir}>
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#193D31] dark:text-white">
          {t('security.profileTitle')}
        </h2>
        <p className="text-xs text-[#64766C] dark:text-slate-400">
          {t('security.profileSubtitle')}
        </p>
      </div>

      {/* User Overview Card */}
      <div className="wg-card rounded-3xl p-6 space-y-6 bg-white dark:bg-[#132622] border border-[#DCE7E0]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#238B62] text-white font-display font-bold text-2xl flex items-center justify-center shadow-sm">
              {user?.full_name?.[0]?.toUpperCase() || 'W'}
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-[#193D31] dark:text-white">{user?.full_name}</h3>
              <p className="text-xs font-semibold text-[#238B62] flex items-center gap-1.5 mt-1 ltr-keep">
                <Mail className="w-3.5 h-3.5" /> {user?.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/forgot-password"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAF2ED] hover:bg-[#DCE7E0] text-xs font-bold text-[#193D31]"
            >
              <Lock className="w-3.5 h-3.5 text-[#238B62]" />
              {t('auth.forgotHeading')}
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/auth');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FEEAE5] border border-[#F6BFB1] text-xs font-bold text-[#9F2E1A] hover:bg-[#E76F51] hover:text-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
              {t('nav.signOut')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#DCE7E0] pt-5 text-xs">
          <div className="rounded-2xl bg-[#F2F6F3] dark:bg-slate-900/75 border border-[#DCE7E0] p-4">
            <p className="text-[#64766C] flex items-center gap-1.5 font-semibold">
              <MapPin className="w-3.5 h-3.5 text-[#238B62]" /> Default Location
            </p>
            <p className="text-base font-extrabold text-[#193D31] dark:text-white mt-1">{user?.default_location}</p>
          </div>
          <div className="rounded-2xl bg-[#F2F6F3] dark:bg-slate-900/75 border border-[#DCE7E0] p-4">
            <p className="text-[#64766C] flex items-center gap-1.5 font-semibold">
              <Globe className="w-3.5 h-3.5 text-[#238B62]" /> Preferred Language
            </p>
            <p className="text-base font-extrabold text-[#193D31] dark:text-white mt-1">
              {getLanguageOption(user?.preferred_language).nativeLabel}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F2F6F3] dark:bg-slate-900/75 border border-[#DCE7E0] p-4">
            <p className="text-[#64766C] flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#238B62]" /> Auth Status
            </p>
            <p className="text-base font-extrabold text-[#238B62] mt-1">JWT Protected</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-[#DCE7E0] pt-5 text-center">
          <div>
            <p className="text-2xl font-display font-extrabold text-[#193D31] dark:text-white ltr-keep">
              {savedLocations.length}
            </p>
            <p className="text-xs text-[#64766C]">Saved Locations</p>
          </div>
          <div>
            <p className="text-2xl font-display font-extrabold text-[#F3B44A] ltr-keep">{alerts.length}</p>
            <p className="text-xs text-[#64766C]">Active Alerts</p>
          </div>
          <div>
            <p className="text-2xl font-display font-extrabold text-[#3799D0] ltr-keep">{notifications.length}</p>
            <p className="text-xs text-[#64766C]">Notifications Sent</p>
          </div>
        </div>
      </div>

      {/* Security Settings: Email Primary Recovery & Optional WhatsApp Security Updates */}
      <div className="wg-card rounded-3xl p-6 space-y-4 bg-white dark:bg-[#132622] border border-[#DCE7E0]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-extrabold text-[#193D31] dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#238B62]" />
              {t('security.heading')}
            </h3>
            <p className="text-xs text-[#64766C]">{t('security.subtitle')}</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#EAF2ED] border border-[#DCE7E0] text-[11px] font-extrabold text-[#238B62]">
            {securityInfo?.whatsapp_security_enabled ? t('security.statusActive') : t('security.statusOff')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3.5 space-y-1">
            <p className="text-[#64766C] font-semibold flex items-center gap-1">
              <Mail className="w-3.5 h-3.5 text-[#238B62]" /> {t('security.primaryEmailLabel')}
            </p>
            <p className="font-extrabold text-[#193D31] truncate ltr-keep">{securityInfo?.email || user?.email}</p>
          </div>
          <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3.5 space-y-1">
            <p className="text-[#64766C] font-semibold flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-[#238B62]" /> {t('security.registeredMobileLabel')}
            </p>
            <p className="font-extrabold text-[#193D31] ltr-keep">
              {securityInfo?.mobile_masked || t('common.unavailable')}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3.5 space-y-1">
            <p className="text-[#64766C] font-semibold">{t('security.phoneStatusLabel')}</p>
            <p className={`font-extrabold ${securityInfo?.is_mobile_verified ? 'text-[#238B62]' : 'text-[#64766C]'}`}>
              {securityInfo?.is_mobile_verified ? t('security.verified') : t('security.notVerified')}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F2F6F3] border border-[#DCE7E0] p-3.5 space-y-1">
            <p className="text-[#64766C] font-semibold flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5 text-[#238B62]" /> {t('security.whatsappStatusLabel')}
            </p>
            <p className={`font-extrabold ${securityInfo?.is_whatsapp_connected ? 'text-[#238B62]' : 'text-[#64766C]'}`}>
              {securityInfo?.is_whatsapp_connected
                ? `${t('security.connected')} (${securityInfo.whatsapp_masked || ''})`
                : t('security.notConnected')}
            </p>
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#193D31] dark:text-slate-200 rounded-2xl bg-[#EAF2ED] border border-[#DCE7E0] p-3.5 cursor-pointer">
          <input
            type="checkbox"
            checked={securityConsent}
            onChange={(e) => setSecurityConsent(e.target.checked)}
            className="accent-[#238B62] mt-0.5 w-4 h-4"
          />
          <span>{t('security.consentText')}</span>
        </label>

        {securityFeedback && (
          <div className="rounded-xl bg-[#F2F6F3] border border-[#DCE7E0] px-3.5 py-2 text-xs font-semibold text-[#193D31]">
            {securityFeedback}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-[#64766C]">{t('security.noSecretsOverWhatsappNote')}</p>

          <div className="flex flex-wrap gap-2">
            {!securityInfo?.whatsapp_security_enabled ? (
              <button
                type="button"
                disabled={savingSecurity || !securityInfo?.is_mobile_verified || !securityInfo?.is_whatsapp_connected}
                onClick={() => handleToggleWhatsappSecurity(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#238B62] hover:bg-[#193D31] text-white text-xs font-bold disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {t('security.enableButton')}
              </button>
            ) : (
              <button
                type="button"
                disabled={savingSecurity}
                onClick={() => handleToggleWhatsappSecurity(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FEEAE5] hover:bg-[#E76F51] hover:text-white text-[#9F2E1A] border border-[#F6BFB1] text-xs font-bold disabled:opacity-50"
              >
                {t('security.disableButton')}
              </button>
            )}
          </div>
        </div>

        {securityInfo?.recent_events?.length > 0 && (
          <div className="pt-3 border-t border-[#DCE7E0] space-y-1.5 text-[11px]">
            <p className="font-bold text-[#193D31]">{t('security.recentEventsTitle')}</p>
            <div className="space-y-1">
              {securityInfo.recent_events.slice(0, 4).map((ev, idx) => (
                <div key={idx} className="flex items-center justify-between text-[#64766C] ltr-keep">
                  <span className="font-semibold text-[#193D31]">{ev.event_type} ({ev.channel})</span>
                  <span>{ev.outcome} • {new Date(ev.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Multi-Channel Mobile, WhatsApp, SMS, Push & Sound Notification Settings */}
      <MultiChannelNotificationSettings onUpdated={loadSecurityInfo} />
    </div>
  );
}
