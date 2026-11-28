import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  CreditCard,
  Crown,
  History,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { paymentsApi, subscriptionsApi } from '../services/api';
import { openRazorpayCheckout } from '../services/razorpayCheckout';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function StatusBadge({ status }) {
  const normalized = (status || '').toLowerCase();
  const styles = {
    captured: 'bg-[#E9F7EF] text-[#21865B] border-[#BFE6D0]',
    active: 'bg-[#E9F7EF] text-[#21865B] border-[#BFE6D0]',
    failed: 'bg-red-50 text-red-700 border-red-200',
    cancelled: 'bg-amber-50 text-amber-800 border-amber-200',
    expired: 'bg-slate-100 text-slate-600 border-slate-200',
    created: 'bg-[#EAF5FC] text-[#183A30] border-[#75C8EA]/50',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border capitalize ${
        styles[normalized] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {status}
    </span>
  );
}

export function ConsumerBillingSection({ compact = false }) {
  const { user } = useAuth();
  const isFarmer = (user?.role || 'consumer').toLowerCase() !== 'consumer';

  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState('');
  const [paymentResult, setPaymentResult] = useState(null); // { type: 'success'|'failed'|'cancelled', title, message, details }
  const [errorMsg, setErrorMsg] = useState('');

  const loadBillingData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const planList = await subscriptionsApi.plans();
      setPlans(planList || []);
      if (user && !isFarmer) {
        const [subData, historyData] = await Promise.all([
          subscriptionsApi.current(),
          paymentsApi.history(),
        ]);
        setSubscription(subData);
        setHistory(historyData?.payments || []);
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.detail || 'Could not load subscription plans.');
    } finally {
      setLoading(false);
    }
  }, [user, isFarmer]);

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  const handleCheckout = async (plan) => {
    if (isFarmer || plan.price_paise <= 0) return;
    setErrorMsg('');
    setPaymentResult(null);
    setBusyPlan(plan.code);

    let activeOrderId = '';
    try {
      const orderData = await paymentsApi.createOrder(plan.code);
      activeOrderId = orderData.order_id;

      await openRazorpayCheckout({
        orderData,
        onSuccess: async (rzpResponse) => {
          try {
            const verified = await paymentsApi.verify({
              razorpay_order_id: rzpResponse.razorpay_order_id,
              razorpay_payment_id: rzpResponse.razorpay_payment_id,
              razorpay_signature: rzpResponse.razorpay_signature,
            });
            setSubscription(verified.subscription);
            setPaymentResult({
              type: 'success',
              title: 'Payment Verified & Premium Activated',
              message: verified.message,
              orderId: verified.order_id,
              paymentId: verified.payment_id,
              planName: verified.subscription?.plan_name || plan.name,
              validUntil: formatDate(verified.subscription?.ends_at),
            });
            const historyData = await paymentsApi.history();
            setHistory(historyData?.payments || []);
          } catch (verifyErr) {
            setPaymentResult({
              type: 'failed',
              title: 'Payment Verification Failed',
              message:
                verifyErr?.response?.data?.detail ||
                'Your payment could not be verified by the server.',
              orderId: rzpResponse.razorpay_order_id,
            });
          } finally {
            setBusyPlan('');
          }
        },
        onDismiss: async () => {
          if (activeOrderId) {
            try {
              await paymentsApi.recordOutcome({
                razorpay_order_id: activeOrderId,
                status: 'cancelled',
                reason: 'Consumer dismissed Razorpay checkout modal.',
              });
              const historyData = await paymentsApi.history();
              setHistory(historyData?.payments || []);
            } catch {
              // ignore logging error on dismiss
            }
          }
          setPaymentResult({
            type: 'cancelled',
            title: 'Checkout Cancelled',
            message: 'No money was charged. You can choose a plan and try again anytime.',
            orderId: activeOrderId,
          });
          setBusyPlan('');
        },
        onFailure: async (failResp) => {
          const reason =
            failResp?.error?.description ||
            failResp?.error?.reason ||
            'Payment declined or cancelled at Razorpay.';
          if (activeOrderId) {
            try {
              await paymentsApi.recordOutcome({
                razorpay_order_id: activeOrderId,
                status: 'failed',
                reason,
              });
              const historyData = await paymentsApi.history();
              setHistory(historyData?.payments || []);
            } catch {
              // ignore secondary logging error
            }
          }
          setPaymentResult({
            type: 'failed',
            title: 'Payment Failed',
            message: reason,
            orderId: activeOrderId,
          });
          setBusyPlan('');
        },
      });
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.detail || err?.message || 'Unable to start Razorpay checkout.'
      );
      setBusyPlan('');
    }
  };

  if (isFarmer) {
    return (
      <div className="wg-card rounded-3xl p-6 border border-[#D9EAE0] bg-[#F7FBF8] space-y-2">
        <div className="flex items-center gap-2 text-[#183A30] font-display font-bold text-base">
          <ShieldCheck className="w-5 h-5 text-[#21865B]" />
          Consumer-Only Billing Notice
        </div>
        <p className="text-sm text-[#53675D]">
          Your account is registered in <strong>Farmer Mode</strong>. Farmers have full access to free weather advisories and emergency alerts without any billing or payment flows. Payments in WeatherGPT are strictly one-way for Consumer accounts only.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current Subscription Card */}
      <div className="wg-card rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#E9F7EF] via-white to-[#EAF5FC] border border-[#D9EAE0] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-[#21865B]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#21865B]">
              Consumer Subscription Status
            </span>
            <StatusBadge status={subscription?.status || 'free'} />
          </div>
          <h3 className="text-xl font-display font-extrabold text-[#183A30]">
            {subscription?.plan_name || 'Free Plan'}
          </h3>
          {subscription?.is_premium ? (
            <p className="text-sm text-[#30483C] flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-4 h-4 text-[#21865B]" />
                Started: <strong>{formatDate(subscription.starts_at)}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <BadgeCheck className="w-4 h-4 text-[#21865B]" />
                Valid until: <strong>{formatDate(subscription.ends_at)}</strong> ({subscription.days_remaining} days left)
              </span>
            </p>
          ) : (
            <p className="text-sm text-[#53675D]">
              Upgrade anytime using UPI, Debit/Credit Card, or NetBanking via Razorpay. Renewing early extends your active validity automatically.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={loadBillingData}
          disabled={loading}
          className="self-start md:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#D9EAE0] text-xs font-bold text-[#183A30] hover:bg-[#E9F7EF] transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#21865B] ${loading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {/* Payment Outcome Banner (Success / Failure / Cancelled) */}
      {paymentResult && (
        <div
          className={`rounded-3xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            paymentResult.type === 'success'
              ? 'bg-[#E9F7EF] border-[#21865B]/40 text-[#183A30]'
              : paymentResult.type === 'cancelled'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-start gap-3">
            {paymentResult.type === 'success' ? (
              <CheckCircle2 className="w-6 h-6 text-[#21865B] shrink-0 mt-0.5" />
            ) : paymentResult.type === 'cancelled' ? (
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 text-sm">
              <p className="font-display font-bold text-base">{paymentResult.title}</p>
              <p>{paymentResult.message}</p>
              {(paymentResult.orderId || paymentResult.paymentId) && (
                <p className="text-xs opacity-80">
                  {paymentResult.orderId && `Order: ${paymentResult.orderId}`}
                  {paymentResult.paymentId && ` • Payment: ${paymentResult.paymentId}`}
                  {paymentResult.validUntil && ` • Active until ${paymentResult.validUntil}`}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPaymentResult(null)}
            className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-white/80 text-xs font-bold border border-current/15"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl p-4 bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Configurable Pricing Plans */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-display font-extrabold text-[#183A30] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#21865B]" />
              WeatherGPT Consumer Plans
            </h3>
            <p className="text-xs text-[#53675D]">
              Secured by Razorpay Checkout • UPI, Debit/Credit Cards & NetBanking • One-way consumer checkout
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {plans.map((plan) => {
            const isFree = plan.price_paise <= 0;
            const isCurrent = subscription?.plan_code === plan.code && (isFree ? !subscription?.is_premium : subscription?.is_premium);
            const isBusy = busyPlan === plan.code;

            return (
              <div
                key={plan.code}
                className={`wg-card rounded-3xl p-5 flex flex-col justify-between border transition-shadow ${
                  plan.is_popular
                    ? 'border-[#21865B] ring-2 ring-[#21865B]/15 bg-gradient-to-b from-[#E9F7EF]/60 to-white'
                    : 'border-[#DCE9DF] bg-white'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-base text-[#183A30]">
                      {plan.name}
                    </span>
                    {plan.is_popular && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#21865B] text-white">
                        Popular
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-display font-extrabold text-[#183A30]">
                      ₹{plan.price_inr}
                    </span>
                    <span className="text-xs font-medium text-[#53675D]">{plan.billing_label}</span>
                  </div>

                  <p className="text-xs text-[#53675D] leading-relaxed">{plan.description}</p>

                  <ul className="space-y-1.5 pt-2 border-t border-[#E9F7EF]">
                    {(plan.features || []).map((feat) => (
                      <li key={feat} className="text-xs text-[#30483C] flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#21865B] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5">
                  {isFree ? (
                    <div className="w-full py-2.5 rounded-xl text-center text-xs font-bold bg-[#F5FAF6] text-[#53675D] border border-[#DCE9DF]">
                      {isCurrent ? 'Current Active Plan' : 'Always Free'}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(busyPlan)}
                      onClick={() => handleCheckout(plan)}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${
                        plan.is_popular
                          ? 'bg-[#21865B] hover:bg-[#176645] text-white'
                          : 'bg-[#E9F7EF] hover:bg-[#21865B] text-[#183A30] hover:text-white border border-[#21865B]/25'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      {isBusy
                        ? 'Opening Razorpay...'
                        : isCurrent
                        ? 'Renew Plan'
                        : subscription?.is_premium
                        ? 'Upgrade / Extend'
                        : `Pay ₹${plan.price_inr} with Razorpay`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment History Table */}
      {!compact && (
        <div className="wg-card rounded-3xl p-5 sm:p-6 border border-[#DCE9DF] bg-white space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-display font-bold text-[#183A30] flex items-center gap-2">
              <History className="w-5 h-5 text-[#21865B]" />
              Consumer Payment History ({history.length})
            </h3>
            <span className="text-xs text-[#53675D]">
              Receipts & verified Razorpay references
            </span>
          </div>

          {history.length === 0 ? (
            <p className="text-sm text-[#71827B]">
              No transactions yet. Your consumer subscription payments will appear here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE9DF] text-[#53675D]">
                    <th className="py-2.5 pr-4 font-semibold">Date</th>
                    <th className="py-2.5 pr-4 font-semibold">Plan</th>
                    <th className="py-2.5 pr-4 font-semibold">Amount</th>
                    <th className="py-2.5 pr-4 font-semibold">Method</th>
                    <th className="py-2.5 pr-4 font-semibold">Order / Payment ID</th>
                    <th className="py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F7F2]">
                  {history.map((item) => (
                    <tr key={item.id} className="text-[#183A30]">
                      <td className="py-3 pr-4 whitespace-nowrap">{formatDate(item.created_at)}</td>
                      <td className="py-3 pr-4 font-semibold">{item.plan_name}</td>
                      <td className="py-3 pr-4 font-bold">₹{item.amount_inr}</td>
                      <td className="py-3 pr-4 uppercase">{item.payment_method || 'Razorpay'}</td>
                      <td className="py-3 pr-4 font-mono text-[11px] text-[#53675D]">
                        <div>{item.razorpay_order_id}</div>
                        {item.razorpay_payment_id && <div>{item.razorpay_payment_id}</div>}
                      </td>
                      <td className="py-3">
                        <StatusBadge status={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
