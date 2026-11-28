const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

export function loadRazorpayScript() {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export async function openRazorpayCheckout({
  orderData,
  onSuccess,
  onDismiss,
  onFailure,
}) {
  const loaded = await loadRazorpayScript();
  if (!loaded || typeof window === 'undefined' || !window.Razorpay) {
    throw new Error('Could not load Razorpay Checkout SDK. Please check your internet connection.');
  }

  const options = {
    key: orderData.key_id,
    amount: orderData.amount_paise,
    currency: orderData.currency || 'INR',
    name: orderData.merchant_name || 'WeatherGPT',
    description: `${orderData.plan_name} (Consumer Subscription)`,
    order_id: orderData.order_id,
    prefill: {
      name: orderData.prefill_name || '',
      email: orderData.prefill_email || '',
    },
    notes: {
      plan_code: orderData.plan_code,
      flow: 'consumer_one_way',
    },
    theme: {
      color: '#21865B',
    },
    handler: (response) => {
      if (onSuccess) onSuccess(response);
    },
    modal: {
      ondismiss: () => {
        if (onDismiss) onDismiss();
      },
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.on('payment.failed', (response) => {
    if (onFailure) onFailure(response);
  });
  rzp.open();
}
