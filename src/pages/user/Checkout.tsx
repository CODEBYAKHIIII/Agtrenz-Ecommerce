import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import type { OrderData } from '../../types';
import { backend } from '../../lib/backendUnavailable';
import { fetchMultiSellerTat, checkDeliveryServiceability } from '../../lib/tatService';
import { calculateDestinationCheckoutPricing, type DestinationCheckoutPricing } from '../../lib/checkoutPricingService';
import { useCurrency } from '../../contexts/CurrencyContext';
import { useCart } from '../../contexts/CartContext';
import { Header } from '../../components/layout/Header';
import { Footer } from '../../components/layout/Footer';
import { FullScreenSkeletonOverlay, PageSkeleton } from '../../components/common/Skeleton';
import { notifyOrderEvent } from '../../lib/notificationService';
import { generateInvoicePdfBase64, type InvoicePdfData } from '../../utils/invoicePdf';
import { buildInvoiceNumber } from '../../utils/idFormatter';
import { openRazorpayCheckout } from '../../lib/razorpayService';

const PLATFORM_FEE_RATE = 0.03;
const INDIA_COUNTRY_TOKENS = new Set(['INDIA', 'IN', 'IND']);

interface CheckoutItem {
  cartItemId?: string;
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  buyerUnitPrice?: number;
  sellerId?: string;
  selectedSize?: string;
  selectedColor?: string;
  selectedVariantSku?: string;
  productImage?: string;
}

interface ShippingAddr {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  countryCode?: string;
  [key: string]: unknown;
}

interface CheckoutLocationState {
  items: CheckoutItem[];
  totalAmount: number;
  currency?: string;
  subtotalAmount?: number;
  buyerProductSubtotalAmount?: number;
  shippingAmount?: number;
  platformChargeAmount?: number;
  actualShippingCost?: number;
  platformShippingMargin?: number;
  customerId: string;
  customerEmail: string;
  customerName: string;
  shippingAddress: ShippingAddr;
  customerPhone?: string;
  notes?: string;
  codEligible?: boolean;
  estimatedDeliveryDate?: string;
  estimatedDeliveryDays?: string;
  shippingTier?: 'standard' | 'premium' | 'express';
  shippingCarrier?: string;
  shippingServiceLevel?: string;
  shippingRateId?: string;
  shippingProvider?: string;
}

const normalizeCountryToken = (value?: string) =>
  String(value || '').trim().toUpperCase().replace(/\s+/g, '');

const resolveCheckoutShippingProvider = (
  provider?: string,
  country?: string,
  countryCode?: string,
): string | null => {
  const normalizedProvider = String(provider || '').trim().toLowerCase();
  if (normalizedProvider) return normalizedProvider;
  if (INDIA_COUNTRY_TOKENS.has(normalizeCountryToken(countryCode))
    || INDIA_COUNTRY_TOKENS.has(normalizeCountryToken(country))) {
    return 'shiprocket';
  }
  return null;
};

const shouldRetryCreateOrderWithoutCountry = (message: string): boolean => {
  const normalized = String(message || '').toLowerCase();
  return normalized.includes('create_order_secure')
    && normalized.includes('p_country')
    && (normalized.includes('function') || normalized.includes('parameter') || normalized.includes('signature'));
};

const callCreateOrderSecure = async (params: Record<string, unknown>) => {
  const payload: Record<string, unknown> = { ...params };
  const shippingAddress = payload.p_shipping_address as Record<string, unknown> | null | undefined;
  const explicitCountry = String(payload.p_country || '').trim();
  const inferredCountry = String(shippingAddress?.country || '').trim();
  const destinationCountry = explicitCountry || inferredCountry;

  if (destinationCountry) payload.p_country = destinationCountry;

  let result = await backend.rpc('create_order_secure', payload);
  if (result.error && destinationCountry && shouldRetryCreateOrderWithoutCountry(result.error.message || '')) {
    const { p_country: _country, ...legacyPayload } = payload;
    result = await backend.rpc('create_order_secure', legacyPayload);
  }
  return result;
};

async function buildOrderInvoiceAttachment(args: {
  orderId: string;
  orderDate: string;
  paymentMethod: string;
  buyerName: string;
  buyerAddress: string;
  buyerPhone?: string;
  items: Array<{ name: string; qty: number; unitPrice: number }>;
  currency: string;
  totalPaid: number;
  shippingCharge?: number;
  formatPrice: (value: number, currency?: string) => string;
}): Promise<{ filename: string; base64: string; contentType: string } | undefined> {
  try {
    const invoiceData: InvoicePdfData = {
      invoiceNumber: buildInvoiceNumber(new Date().toISOString(), undefined, args.orderId),
      orderId: args.orderId.slice(0, 8).toUpperCase(),
      orderDate: args.orderDate,
      paymentMethod: args.paymentMethod,
      buyerName: args.buyerName,
      buyerAddress: args.buyerAddress,
      buyerPhone: args.buyerPhone,
      items: args.items.map((item) => ({
        name: item.name,
        qty: item.qty,
        unitPrice: item.unitPrice,
        total: item.unitPrice * item.qty,
      })),
      currency: args.currency,
      totalPaid: args.totalPaid,
      platformFeeRate: PLATFORM_FEE_RATE,
      shippingCharge: args.shippingCharge ?? 0,
      summaryMode: 'customer',
    };
    const { base64, filename } = await generateInvoicePdfBase64(invoiceData, args.formatPrice);
    return { filename, base64, contentType: 'application/pdf' };
  } catch (error) {
    console.error('[buildOrderInvoiceAttachment] failed:', error);
    return undefined;
  }
}

const Checkout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const checkoutData = location.state as CheckoutLocationState | undefined;
  const { rates, formatPrice } = useCurrency();
  const { clearCart } = useCart();
  const [quote, setQuote] = useState<DestinationCheckoutPricing | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteRetry, setQuoteRetry] = useState(0);
  const [productMeta, setProductMeta] = useState<Map<string, { sku: string | null; hsn_code: string | null }>>(new Map());
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  useEffect(() => {
    if (!checkoutData) navigate('/cart', { replace: true });
  }, [checkoutData, navigate]);

  useEffect(() => {
    if (!checkoutData?.items.length) return;
    const productIds = checkoutData.items.map((item) => item.productId);
    let active = true;
    backend.from('products').select('id, hsn_code, sku').in('id', productIds)
      .then(({ data, error }) => {
        if (error) {
          console.error('[Checkout] Failed to load product metadata:', error);
          return;
        }
        if (active && data) {
          setProductMeta(new Map(data.map((row: { id: string; sku?: string | null; hsn_code?: string | null }) => [
            String(row.id),
            { sku: row.sku || null, hsn_code: row.hsn_code || null },
          ])));
        }
      }, (error: unknown) => console.error('[Checkout] Failed to load product metadata:', error));
    return () => {
      active = false;
    };
  }, [checkoutData]);

  useEffect(() => {
    if (!checkoutData) return;
    let active = true;
    setQuoteLoading(true);
    setQuoteError(null);
    calculateDestinationCheckoutPricing({
      items: checkoutData.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.price,
        currency: checkoutData.currency || 'INR',
      })),
      destinationCountry: checkoutData.shippingAddress.country || '',
      destinationPostalCode: checkoutData.shippingAddress.postalCode || '',
      rates,
      isCod: true,
    })
      .then((result) => {
        if (active) setQuote(result);
      })
      .catch((error: unknown) => {
        console.error('[Checkout] Failed to refresh COD checkout quote:', error);
        if (active) setQuoteError('Unable to load current shipping and order totals. Please try again.');
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [checkoutData, rates, quoteRetry]);

  const countryToken = normalizeCountryToken(checkoutData?.shippingAddress.countryCode)
    || normalizeCountryToken(checkoutData?.shippingAddress.country);
  const isDomesticIndia = INDIA_COUNTRY_TOKENS.has(countryToken);
  const codEligible = Boolean(checkoutData?.codEligible) && isDomesticIndia;
  const selectedTier = checkoutData?.shippingTier || 'standard';
  const tierQuote = selectedTier !== 'standard' ? quote?.intlShippingOptions?.[selectedTier] : undefined;
  const totalAmount = tierQuote?.total ?? quote?.total ?? checkoutData?.totalAmount ?? 0;
  const shippingAmount = tierQuote?.shipping ?? quote?.shipping ?? checkoutData?.shippingAmount ?? 0;
  const minimumOrderConstraint = quote?.minimumOrderConstraint;
  const minimumOrderNotMet = Boolean(minimumOrderConstraint && !minimumOrderConstraint.isMet);
  const currency = (checkoutData?.currency || 'INR').toUpperCase();
  const itemCount = useMemo(
    () => checkoutData?.items.reduce((count, item) => count + item.quantity, 0) || 0,
    [checkoutData],
  );

  const handlePlaceOrder = async () => {
    if (!checkoutData || !quote || !codEligible || minimumOrderNotMet) return;
    setPlacingOrder(true);
    setOrderError(null);
    try {
      const {
        items,
        shippingAddress,
        customerId,
        customerEmail,
        customerName,
        customerPhone,
        notes,
      } = checkoutData;
      const destinationPin = String(shippingAddress.postalCode || '').replace(/\s+/g, '');
      const freshQuote = await calculateDestinationCheckoutPricing({
        items: items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.price,
          currency,
        })),
        destinationCountry: shippingAddress.country || '',
        destinationPostalCode: shippingAddress.postalCode || '',
        rates,
        isCod: true,
      });
      if (freshQuote.minimumOrderConstraint && !freshQuote.minimumOrderConstraint.isMet) {
        setQuote(freshQuote);
        setOrderError('The minimum order amount is no longer met. Update your cart and try again.');
        return;
      }

      const freshTierQuote = selectedTier !== 'standard'
        ? freshQuote.intlShippingOptions?.[selectedTier]
        : undefined;
      const finalTotalAmount = freshTierQuote?.total ?? freshQuote.total;
      const finalShippingAmount = freshTierQuote?.shipping ?? freshQuote.shipping;
      const sellerId = items[0]?.sellerId || customerId;
      if (destinationPin.length === 6) {
        const serviceability = await checkDeliveryServiceability(destinationPin, sellerId);
        if (!serviceability.serviceable) {
          setOrderError('Your pincode is not serviceable. Please use another delivery address.');
          return;
        }
      }

      const tatResult = await fetchMultiSellerTat(items.map((item) => item.productId), destinationPin, customerId);
      const expectedDeliveryDate = tatResult.maxExpectedDate || null;
      const enrichedShippingAddress = {
        ...shippingAddress,
        full_name: customerName
          || shippingAddress.full_name
          || shippingAddress.fullName
          || shippingAddress.name
          || null,
        phone: customerPhone || shippingAddress.phone || shippingAddress.phone_number || null,
        expected_delivery_days: tatResult.maxTatDays || null,
        expected_delivery_date: expectedDeliveryDate,
      };
      const codReference = `COD-${customerId}-${items.map((item) => item.productId).sort().join('-')}`;
      const rpcItems = items.map((item) => {
        const meta = productMeta.get(item.productId);
        return {
          product_id: String(item.productId),
          quantity: item.quantity,
          product_name: item.productName,
          product_image: item.productImage || '',
          variant_info: {
            size: item.selectedSize || null,
            color: item.selectedColor || null,
            sku: item.selectedVariantSku || meta?.sku || null,
            hsn_code: meta?.hsn_code || null,
          },
        };
      });
      const shippingProvider = resolveCheckoutShippingProvider(
        checkoutData.shippingProvider,
        shippingAddress.country,
        shippingAddress.countryCode,
      );
      const { data: order, error } = await callCreateOrderSecure({
        p_user_id: customerId,
        p_items: rpcItems,
        p_shipping_address: enrichedShippingAddress,
        p_billing_address: shippingAddress,
        p_phone: customerPhone || null,
        p_notes: notes || null,
        p_payment_intent_id: codReference,
        p_payment_method: 'cod',
        p_payment_status: 'pending',
        p_order_status: 'pending',
        p_currency: currency,
        p_shipping_charge: finalShippingAmount,
        p_actual_shipping_cost: freshQuote.actualShippingCost,
        p_platform_shipping_margin: freshQuote.platformShippingMargin,
        p_idempotency_key: `cod_${codReference}`,
        p_shipping_carrier: checkoutData.shippingCarrier || null,
        p_shipping_service_level: checkoutData.shippingServiceLevel || null,
        p_shipping_provider: shippingProvider,
        p_shipping_rate_id: checkoutData.shippingRateId || null,
        p_expected_delivery_date: expectedDeliveryDate,
        p_expected_delivery_days: tatResult.maxTatDays || null,
      });
      if (error || !order) {
        console.error('[Checkout] COD order creation failed:', error);
        setOrderError('Unable to place your order right now. Please try again.');
        return;
      }

      const productSubtotal = checkoutData.buyerProductSubtotalAmount
        ?? items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const platformCharge = productSubtotal * PLATFORM_FEE_RATE;
      const deliveryDate = expectedDeliveryDate
        ? new Date(expectedDeliveryDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
        : tatResult.maxTatDays ? `~${tatResult.maxTatDays} days` : undefined;
      const invoiceAttachment = await buildOrderInvoiceAttachment({
        orderId: order.id,
        orderDate: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        paymentMethod: 'Cash on Delivery',
        buyerName: customerName,
        buyerAddress: [shippingAddress.street, shippingAddress.city, shippingAddress.state, shippingAddress.postalCode, shippingAddress.country].filter(Boolean).join(', '),
        buyerPhone: customerPhone,
        items: items.map((item) => ({ name: item.productName, qty: item.quantity, unitPrice: item.price })),
        currency,
        totalPaid: finalTotalAmount,
        shippingCharge: finalShippingAmount,
        formatPrice,
      });
      void notifyOrderEvent({
        type: 'order_placed',
        orderId: order.id,
        orderNumber: order.id,
        buyerId: customerId,
        buyerEmail: customerEmail,
        buyerName: customerName,
        sellerIds: [...new Set(items.map((item) => item.sellerId).filter((id): id is string => Boolean(id)))],
        adminNotify: true,
        title: 'Order Placed Successfully',
        message: 'Your COD order has been placed and is being processed.',
        emailAttachment: invoiceAttachment,
        emailData: {
          order_id: order.id.slice(0, 8).toUpperCase(),
          order_date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
          customer_name: customerName,
          currency,
          order_total: finalTotalAmount.toFixed(2),
          payment_method: 'Cash on Delivery',
          carrier: checkoutData.shippingCarrier,
          service_level: checkoutData.shippingServiceLevel,
          delivery_date: deliveryDate,
          items: items.map((item) => ({
            name: item.productName,
            quantity: item.quantity,
            price: `${currency} ${(item.price * item.quantity).toFixed(2)}`,
            variant: [item.selectedSize, item.selectedColor].filter(Boolean).join(' / ') || undefined,
          })),
          buyer_address: [shippingAddress.street, shippingAddress.city, shippingAddress.state, shippingAddress.postalCode, shippingAddress.country].filter(Boolean).join(', '),
          buyer_email: customerEmail,
          buyer_phone: customerPhone,
          product_subtotal: productSubtotal.toFixed(2),
          platform_charge: platformCharge.toFixed(2),
          shipping_charge_actual: freshQuote.actualShippingCost.toFixed(2),
          shipping_charge_extra: freshQuote.platformShippingMargin.toFixed(2),
          shipping_charge_total: finalShippingAmount.toFixed(2),
          carrier_actual_name: shippingProvider || checkoutData.shippingCarrier,
          platform_profit: (platformCharge + freshQuote.platformShippingMargin).toFixed(2),
        },
      }).catch((notificationError: unknown) => {
        console.error('[Checkout] Failed to send order notifications:', notificationError);
      });

      clearCart();
      localStorage.removeItem('beauzead_checkout_shipping');
      localStorage.removeItem('beauzead_checkout_selected_cart_ids');
      const orderData: OrderData = {
        id: order.id,
        customerId,
        customerEmail,
        totalAmount: finalTotalAmount,
        orderStatus: 'pending',
        paymentStatus: 'pending',
        paymentIntentId: codReference,
        items,
        shippingAddress,
        billingAddress: shippingAddress,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        notes,
      };
      navigate('/checkout/confirmation', { state: { orderData }, replace: true });
    } catch (error) {
      console.error('[Checkout] COD order placement failed:', error);
      setOrderError('Unable to place your order right now. Please try again.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleRazorpayPayment = async () => {
    if (!quote || !checkoutData) return;
    setPlacingOrder(true);
    setOrderError(null);

    try {
      const items = checkoutData.items;
      const customerId = checkoutData.customerId;
      const customerEmail = checkoutData.customerEmail;
      const customerName = checkoutData.customerName;
      const customerPhone = checkoutData.customerPhone || '';
      const shippingAddress = checkoutData.shippingAddress;
      const currency = checkoutData.currency || 'INR';
      const notes = checkoutData.notes || '';
      const destinationPin = String(shippingAddress.postalCode || '').replace(/\s+/g, '');

      const freshQuote = await calculateDestinationCheckoutPricing({
        items: items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.price,
          currency,
        })),
        destinationCountry: shippingAddress.country || '',
        destinationPostalCode: shippingAddress.postalCode || '',
        rates,
        isCod: false,
      });

      if (freshQuote.minimumOrderConstraint && !freshQuote.minimumOrderConstraint.isMet) {
        setQuote(freshQuote);
        setOrderError('The minimum order amount is no longer met. Update your cart and try again.');
        setPlacingOrder(false);
        return;
      }

      const finalTotalAmount = freshQuote.total;
      const finalShippingAmount = freshQuote.shipping;
      const sellerId = items[0]?.sellerId || customerId;

      if (destinationPin.length === 6) {
        const serviceability = await checkDeliveryServiceability(destinationPin, sellerId);
        if (!serviceability.serviceable) {
          setOrderError('Your pincode is not serviceable. Please use another delivery address.');
          setPlacingOrder(false);
          return;
        }
      }

      const tatResult = await fetchMultiSellerTat(items.map((item) => item.productId), destinationPin, customerId);
      const expectedDeliveryDate = tatResult.maxExpectedDate || null;

      const enrichedShippingAddress = {
        ...shippingAddress,
        full_name: customerName
          || shippingAddress.full_name
          || shippingAddress.fullName
          || shippingAddress.name
          || null,
        phone: customerPhone || shippingAddress.phone || shippingAddress.phone_number || null,
        expected_delivery_days: tatResult.maxTatDays || null,
        expected_delivery_date: expectedDeliveryDate,
        countryCode: shippingAddress.countryCode || shippingAddress.country,
      };

    openRazorpayCheckout({
      amount: finalTotalAmount,
      currency,
      name: 'AGTRENZ Marketplace',
      description: `Order Payment (${items.length} items)`,
      customerName,
      customerEmail,
      customerPhone,
      onSuccess: async (razorpayResp) => {
        try {
          const paymentId = razorpayResp.razorpay_payment_id;
          const rpcItems = items.map((item) => {
            const meta = productMeta.get(item.productId);
            return {
              product_id: String(item.productId),
              quantity: item.quantity,
              unit_price: item.price,
              buyer_unit_price: item.buyerUnitPrice ?? item.price,
              seller_id: item.sellerId || null,
              product_name: item.productName,
              product_image: item.productImage || '',
              variant_info: {
                size: item.selectedSize || null,
                color: item.selectedColor || null,
                sku: item.selectedVariantSku || meta?.sku || null,
                hsn_code: meta?.hsn_code || null,
              },
            };
          });
          const shippingProvider = resolveCheckoutShippingProvider(
            checkoutData.shippingProvider,
            shippingAddress.country,
            shippingAddress.countryCode,
          );
          const { data: order, error } = await callCreateOrderSecure({
            p_user_id: customerId,
            p_items: rpcItems,
            p_shipping_address: enrichedShippingAddress,
            p_billing_address: shippingAddress,
            p_phone: customerPhone || null,
            p_notes: notes || null,
            p_payment_intent_id: paymentId,
            p_payment_method: 'razorpay',
            p_payment_status: 'completed',
            p_order_status: 'pending',
            p_currency: currency,
            p_shipping_charge: finalShippingAmount,
            p_actual_shipping_cost: freshQuote.actualShippingCost,
            p_platform_shipping_margin: freshQuote.platformShippingMargin,
            p_idempotency_key: `rzp_${paymentId}`,
            p_shipping_carrier: checkoutData.shippingCarrier || null,
            p_shipping_service_level: checkoutData.shippingServiceLevel || null,
            p_shipping_provider: shippingProvider,
            p_shipping_rate_id: checkoutData.shippingRateId || null,
            p_expected_delivery_date: expectedDeliveryDate,
            p_expected_delivery_days: tatResult.maxTatDays || null,
          });

          if (error || !order) {
            console.error('[Checkout] Razorpay order creation failed:', error);
            setOrderError('Payment received, but order creation failed. Please contact support with payment ID: ' + paymentId);
            setPlacingOrder(false);
            return;
          }

          const productSubtotal = checkoutData.buyerProductSubtotalAmount
            ?? items.reduce((sum, item) => sum + item.price * item.quantity, 0);
          const platformCharge = productSubtotal * PLATFORM_FEE_RATE;
          const deliveryDate = expectedDeliveryDate
            ? new Date(expectedDeliveryDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
            : tatResult.maxTatDays ? `~${tatResult.maxTatDays} days` : undefined;

          const invoiceAttachment = await buildOrderInvoiceAttachment({
            orderId: order.id,
            orderDate: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
            paymentMethod: 'Razorpay Online',
            buyerName: customerName,
            buyerAddress: [shippingAddress.street, shippingAddress.city, shippingAddress.state, shippingAddress.postalCode, shippingAddress.country].filter(Boolean).join(', '),
            buyerPhone: customerPhone,
            items: items.map((item) => ({ name: item.productName, qty: item.quantity, unitPrice: item.price })),
            currency,
            totalPaid: finalTotalAmount,
            shippingCharge: finalShippingAmount,
            formatPrice,
          });

          void notifyOrderEvent({
            type: 'order_placed',
            orderId: order.id,
            orderNumber: order.id,
            buyerId: customerId,
            buyerEmail: customerEmail,
            buyerName: customerName,
            sellerIds: [...new Set(items.map((item) => item.sellerId).filter((id): id is string => Boolean(id)))],
            adminNotify: true,
            title: 'Order Paid & Placed Successfully',
            message: `Your Razorpay payment (${paymentId}) was successful and your order is confirmed.`,
            emailAttachment: invoiceAttachment,
            emailData: {
              order_id: order.id.slice(0, 8).toUpperCase(),
              order_date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
              customer_name: customerName,
              currency,
              order_total: finalTotalAmount.toFixed(2),
              payment_method: 'Razorpay Online',
              carrier: checkoutData.shippingCarrier,
              service_level: checkoutData.shippingServiceLevel,
              delivery_date: deliveryDate,
              items: items.map((item) => ({
                name: item.productName,
                quantity: item.quantity,
                price: `${currency} ${(item.price * item.quantity).toFixed(2)}`,
                variant: [item.selectedSize, item.selectedColor].filter(Boolean).join(' / ') || undefined,
              })),
              buyer_address: [shippingAddress.street, shippingAddress.city, shippingAddress.state, shippingAddress.postalCode, shippingAddress.country].filter(Boolean).join(', '),
              buyer_email: customerEmail,
              buyer_phone: customerPhone,
              product_subtotal: productSubtotal.toFixed(2),
              platform_charge: platformCharge.toFixed(2),
              shipping_charge_actual: freshQuote.actualShippingCost.toFixed(2),
              shipping_charge_extra: freshQuote.platformShippingMargin.toFixed(2),
              shipping_charge_total: finalShippingAmount.toFixed(2),
              carrier_actual_name: shippingProvider || checkoutData.shippingCarrier,
              platform_profit: (platformCharge + freshQuote.platformShippingMargin).toFixed(2),
            },
          }).catch((notificationError: unknown) => {
            console.error('[Checkout] Failed to send order notifications:', notificationError);
          });

          clearCart();
          localStorage.removeItem('beauzead_checkout_shipping');
          localStorage.removeItem('beauzead_checkout_selected_cart_ids');

          const orderData: OrderData = {
            id: order.id,
            customerId,
            customerEmail,
            totalAmount: finalTotalAmount,
            orderStatus: 'pending',
            paymentStatus: 'completed',
            paymentIntentId: paymentId,
            items,
            shippingAddress,
            billingAddress: shippingAddress,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            notes,
          };
          navigate('/checkout/confirmation', { state: { orderData }, replace: true });
        } catch (err) {
          console.error('[Checkout] Razorpay order post-processing failed:', err);
          setOrderError('Payment was successful, but finalizing order failed. Please contact support.');
          setPlacingOrder(false);
        }
      },
      onDismiss: () => {
        setPlacingOrder(false);
      },
      onError: (err) => {
        console.error('[Checkout] Razorpay error:', err);
        setOrderError('Payment failed or cancelled. Please try again.');
        setPlacingOrder(false);
      },
    });
    } catch (error) {
      console.error('[Checkout] Razorpay quote/serviceability check failed:', error);
      setOrderError('Unable to initiate payment right now. Please try again.');
      setPlacingOrder(false);
    }
  };

  if (!checkoutData) {
    return <PageSkeleton variant="form" />;
  }

  return (
    <div className="min-h-screen bg-[#eaeded] flex flex-col">
      {(quoteLoading || placingOrder) && (
        <FullScreenSkeletonOverlay
          variant="form"
          label={placingOrder ? 'Processing payment & placing order' : 'Loading order summary'}
        />
      )}
      <Header />
      <main className="flex-1 py-6 pb-24 md:pb-6">
        <div className="max-w-3xl mx-auto px-4 space-y-4">
          <h1 className="text-2xl font-bold text-[#0f1111]">Complete your order</h1>

          {quoteError ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-5 text-center">
              <AlertCircle size={28} className="mx-auto mb-2 text-red-600" />
              <p className="text-sm text-red-800">{quoteError}</p>
              <button
                type="button"
                onClick={() => setQuoteRetry((value) => value + 1)}
                className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              {minimumOrderNotMet && minimumOrderConstraint && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">
                  Add {formatPrice(
                    Math.max(0, minimumOrderConstraint.minimumInCheckoutCurrency - minimumOrderConstraint.currentSubtotalInCheckoutCurrency),
                    currency,
                  )} more to meet the minimum order.
                </div>
              )}
              {!codEligible && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900">
                  Cash on Delivery is available only for eligible domestic India orders.
                </div>
              )}

              <section className="bg-white border border-[#ddd] rounded-lg p-5 space-y-3">
                <h2 className="font-bold text-[#0f1111]">Order summary ({itemCount} items)</h2>
                {checkoutData.items.map((item) => (
                  <div key={`${item.productId}-${item.selectedVariantSku || ''}`} className="flex justify-between gap-4 text-sm">
                    <span className="text-gray-700">{item.productName} × {item.quantity}</span>
                    <span className="font-medium">{formatPrice(item.price * item.quantity, currency)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Shipping</span>
                  <span>{formatPrice(shippingAmount, currency)}</span>
                </div>
                <div className="border-t pt-3 flex justify-between font-bold">
                  <span>Total</span>
                  <span>{formatPrice(totalAmount, currency)}</span>
                </div>
              </section>

              <section className="bg-white border border-[#ddd] rounded-lg p-5">
                <h2 className="font-bold text-[#0f1111] mb-2">Delivery address</h2>
                <p className="text-sm text-gray-700">
                  {checkoutData.customerName}<br />
                  {checkoutData.shippingAddress.street}, {checkoutData.shippingAddress.city}, {checkoutData.shippingAddress.state} {checkoutData.shippingAddress.postalCode}<br />
                  {checkoutData.shippingAddress.country}
                </p>
                {checkoutData.customerPhone && <p className="text-sm text-gray-700 mt-1">{checkoutData.customerPhone}</p>}
              </section>

              <section className="bg-white border border-[#ddd] rounded-lg p-5 space-y-3">
                <h2 className="font-bold text-[#0f1111]">Pay Online (Razorpay)</h2>
                <p className="text-sm text-gray-600">Pay securely with UPI, Credit/Debit Card, NetBanking, or Wallets.</p>
                {orderError && (
                  <div className="bg-red-50 border border-red-200 rounded-md p-3 text-sm text-red-700">{orderError}</div>
                )}
                <button
                  type="button"
                  onClick={() => void handleRazorpayPayment()}
                  disabled={placingOrder || quoteLoading || minimumOrderNotMet}
                  className="w-full py-3.5 bg-[#0c3976] hover:bg-[#092b5a] text-white disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed rounded-lg text-[15px] font-bold transition-colors flex items-center justify-center gap-2"
                >
                  {`Pay with Razorpay — ${formatPrice(totalAmount, currency)}`}
                </button>
              </section>

              {codEligible && !minimumOrderNotMet && (
                <section className="bg-white border border-[#ddd] rounded-lg p-5 space-y-3">
                  <h2 className="font-bold text-[#0f1111]">Cash on Delivery</h2>
                  <p className="text-sm text-gray-600">Pay in cash when your order is delivered.</p>
                  <button
                    type="button"
                    onClick={() => void handlePlaceOrder()}
                    disabled={placingOrder || quoteLoading}
                    className="w-full py-3.5 bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] disabled:bg-gray-200 disabled:border-gray-300 disabled:cursor-not-allowed text-[#0f1111] rounded-lg text-[15px] font-bold transition-colors flex items-center justify-center gap-2"
                  >
                    {`Place COD order — ${formatPrice(totalAmount, currency)}`}
                  </button>
                </section>
              )}

              <div className="flex items-center justify-between">
                <button type="button" onClick={() => navigate('/checkout/review')} className="text-sm text-[#007185] hover:underline font-medium">
                  ← Back to review
                </button>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#555]" />
                  <span className="text-[11px] text-[#555] font-medium">Secure order processing</span>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Checkout;
