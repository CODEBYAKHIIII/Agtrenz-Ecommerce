/**
 * Razorpay Payment Gateway Service
 * Dynamically loads the Razorpay checkout script and manages payment modal flow.
 */

declare global {
  interface Window {
    Razorpay: any;
  }
}

export interface RazorpayCheckoutParams {
  amount: number; // in major units (e.g., INR, USD)
  currency: string;
  name?: string;
  description?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  notes?: Record<string, string>;
  onSuccess: (response: {
    razorpay_payment_id: string;
    razorpay_order_id?: string;
    razorpay_signature?: string;
  }) => void;
  onDismiss?: () => void;
  onError?: (error: any) => void;
}

export const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export const openRazorpayCheckout = async (params: RazorpayCheckoutParams): Promise<void> => {
  const loaded = await loadRazorpayScript();
  if (!loaded) {
    if (params.onError) {
      params.onError(new Error('Failed to load Razorpay SDK script. Check your network connection.'));
    }
    return;
  }

  // Fallback test key if env is missing
  const keyId = import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_mockkey12345';
  
  // Convert amount to smallest currency unit (paise for INR -> amount * 100)
  // For USD/other currencies, Razorpay supports decimal or multiplying by 100 depending on account setup.
  // Standard practice for INR is amount * 100.
  const multiplier = params.currency.toUpperCase() === 'INR' ? 100 : 100;
  const amountInPaise = Math.round(params.amount * multiplier);

  const options = {
    key: keyId,
    amount: amountInPaise,
    currency: params.currency.toUpperCase(),
    name: params.name || 'AGTRENZ Marketplace',
    description: params.description || 'Secure Online Payment',
    image: '/logo.png',
    handler: (response: {
      razorpay_payment_id: string;
      razorpay_order_id?: string;
      razorpay_signature?: string;
    }) => {
      params.onSuccess(response);
    },
    prefill: {
      name: params.customerName || '',
      email: params.customerEmail || '',
      contact: params.customerPhone || '',
    },
    notes: params.notes || {},
    theme: {
      color: '#0c3976',
    },
    modal: {
      ondismiss: () => {
        if (params.onDismiss) {
          params.onDismiss();
        }
      },
    },
  };

  try {
    const rzp = new window.Razorpay(options);
    rzp.open();
  } catch (error) {
    if (params.onError) {
      params.onError(error);
    }
  }
};
