/**
 * notificationService.ts
 * ---------------------
 * CRUD + real-time subscription for the `notifications` table.
 */

import { backend } from './backendUnavailable';
import type { RealtimeChannel } from './backendUnavailable';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type NotificationType =
  | 'identity_approved'
  | 'identity_rejected'
  | 'identity_pending'
  | 'product_approved'
  | 'product_rejected'
  | 'product_pending'
  | 'order_new'
  | 'order_cancelled'
  | 'payout_completed'
  | 'payout_failed'
  | 'system'
  | 'info'
  | 'order_placed'
  | 'order_accepted'
  | 'order_rejected'
  | 'order_shipped'
  | 'order_in_transit'
  | 'order_out_for_delivery'
  | 'order_delivered'
  | 'order_failed_delivery'
  | 'order_picked_up'
  | 'label_ready'
  | 'return_requested'
  | 'return_approved'
  | 'return_rejected'
  | 'refund_processed'
  | 'warehouse_approved'
  | 'warehouse_rejected'
  | 'warehouse_pending';

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CreateNotificationInput {
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}

/** Notification types that are only relevant to sellers, not buyers. */
export const SELLER_ONLY_TYPES: NotificationType[] = [
  'product_approved',
  'product_rejected',
  'identity_approved',
  'identity_rejected',
  'identity_pending',
  'payout_completed',
  'payout_failed',
  'warehouse_approved',
  'warehouse_rejected',
  'warehouse_pending',
];

/* ------------------------------------------------------------------ */
/*  Queries                                                            */
/* ------------------------------------------------------------------ */

/** Fetch all notifications for a user, newest first. */
export async function fetchNotifications(userId: string, limit = 50, offset = 0): Promise<{ data: Notification[]; error: string | null }> {
  const { data, error } = await backend
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  return { data: (data as Notification[]) ?? [], error: error?.message ?? null };
}

/** Get count of unread notifications. */
export async function getUnreadCount(userId: string): Promise<{ count: number; error: string | null }> {
  const { count, error } = await backend
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  return { count: count ?? 0, error: error?.message ?? null };
}

/** Get unread count excluding seller-only notification types. */
export async function getBuyerUnreadCount(userId: string): Promise<{ count: number; error: string | null }> {
  const quotedSellerTypes = SELLER_ONLY_TYPES.map((type) => `'${type}'`).join(',');
  const { count, error } = await backend
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false)
    .not('type', 'in', `(${quotedSellerTypes})`);

  return { count: count ?? 0, error: error?.message ?? null };
}

/** Mark a single notification as read. userId scopes update to owner. */
export async function markAsRead(notificationId: string, userId?: string): Promise<{ success: boolean; error: string | null }> {
  let query = backend
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId);
  if (userId) query = query.eq('user_id', userId);
  const { error } = await query;

  return { success: !error, error: error?.message ?? null };
}

/** Mark ALL notifications for a user as read. */
export async function markAllAsRead(userId: string): Promise<{ success: boolean; error: string | null }> {
  const { error } = await backend
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  return { success: !error, error: error?.message ?? null };
}

export async function createNotification(
  input: CreateNotificationInput,
): Promise<{ data: Notification | null; error: string | null }> {
  const { data, error } = await backend
    .from('notifications')
    .insert({
      user_id: input.user_id,
      type: input.type,
      title: input.title,
      message: input.message,
      metadata: input.metadata || {},
      is_read: false,
    })
    .select('*')
    .single();

  return { data: (data as Notification) ?? null, error: error?.message ?? null };
}

export async function createNotifications(
  inputs: CreateNotificationInput[],
): Promise<{ success: boolean; error: string | null }> {
  if (inputs.length === 0) {
    return { success: true, error: null };
  }

  const payload = inputs.map((input) => ({
    user_id: input.user_id,
    type: input.type,
    title: input.title,
    message: input.message,
    metadata: input.metadata || {},
    is_read: false,
  }));

  const { error } = await backend.from('notifications').insert(payload);
  return { success: !error, error: error?.message ?? null };
}

/* ------------------------------------------------------------------ */
/*  Realtime                                                           */
/* ------------------------------------------------------------------ */

/**
 * Subscribe to new notifications for a user via Supabase Realtime.
 * Returns a channel reference so the caller can unsubscribe.
 */
export function subscribeToNotifications(
  userId: string,
  onInsert: (notification: Notification) => void,
  onUpdate?: (notification: Notification) => void,
): RealtimeChannel {
  // Use a unique channel name per subscriber so multiple components
  // (e.g. NotificationBell + Notifications page) can both listen without
  // colliding on the same channel — Supabase Realtime rejects adding new
  // .on() callbacks to an already-subscribed channel with the same name.
  const uniqueId = (globalThis.crypto && 'randomUUID' in globalThis.crypto)
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const channel = backend
    .channel(`notifications:${userId}:${uniqueId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        onInsert(payload.new as Notification);
      },
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (onUpdate) onUpdate(payload.new as Notification);
      },
    )
    .subscribe();

  return channel;
}

/** Unsubscribe from a notification channel. */
export function unsubscribeFromNotifications(channel: RealtimeChannel) {
  backend.removeChannel(channel);
}

/* ------------------------------------------------------------------ */
/*  Email via send-email edge function (Resend)                        */
/* ------------------------------------------------------------------ */




/**
 * Resolve a Bearer token for invoking the send-email edge function.
 * Prefers the current Supabase session JWT; falls back to the anon key so that
 * unauthenticated flows (e.g. guest checkout, contact form) can still pass the
 * function's auth gate.
 */


/** Send a legacy raw email (backward compat, used by non-order flows). */
export async function sendOrderEmail(_params: {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: 'Email is unavailable in this UI-only build.' };
}

/**
 * Email data passed to the send-email edge function for template rendering.
 * All fields are optional except order_id.
 */
export interface OrderEmailData {
  order_id: string;
  order_date?: string;
  customer_name?: string;
  currency?: string;
  order_total?: string;
  items?: Array<{
    name: string;
    quantity: number;
    price: string;
    variant?: string;
  }>;
  carrier?: string;
  service_level?: string;
  tracking_number?: string;
  delivery_date?: string;
  reason?: string;
  extra_note?: string;
  extra_section?: string;
  payment_method?: string;
  // ── Account-event field (KYC / product lifecycle) ──
  entity_name?: string;
  // ── Admin-only fields (shown only in admin emails) ──
  buyer_address?: string;
  buyer_email?: string;
  buyer_phone?: string;
  seller_name?: string;
  seller_email?: string;
  seller_address?: string;
  product_subtotal?: string;
  platform_charge?: string;
  shipping_charge_actual?: string;
  shipping_charge_extra?: string;
  shipping_charge_total?: string;
  carrier_actual_name?: string;
  platform_profit?: string;
}

type RecipientType = 'buyer' | 'seller' | 'admin';

/**
 * Send structured event-based email via the send-email edge function.
 * The edge function renders the universal template per recipient type.
 */
async function sendStructuredEmail(_params: {
  eventType: string;
  data: OrderEmailData;
  recipients: Array<{
    email: string | string[];
    recipientType: RecipientType;
    recipientName: string;
  }>;
  /** Optional file attachment (buyer-only, applied by the edge function). */
  attachment?: { filename: string; base64: string; contentType?: string };
}): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: 'Email is unavailable in this UI-only build.' };
}

/* ------------------------------------------------------------------ */
/*  Helpers — look up emails / names + admin IDs                       */
/* ------------------------------------------------------------------ */

/** Cached admin user IDs + emails + names (refreshed once per page load). */
let _adminCache: { ids: string[]; emails: string[]; names: string[] } | null = null;
let _adminCacheExpiresAt = 0;
const ADMIN_CACHE_TTL_MS = 5 * 60 * 1000;

async function getAdminUsersCache(): Promise<{ ids: string[]; emails: string[]; names: string[] }> {
  if (_adminCache && Date.now() < _adminCacheExpiresAt) return _adminCache;
  const { data } = await backend
    .from('profiles')
    .select('id, email, full_name')
    .eq('role', 'admin');
  const ids = (data || []).map(d => d.id).filter(Boolean);
  const emails = (data || []).map(d => d.email).filter(Boolean);
  const names = (data || []).map(d => d.full_name || 'Admin').filter(Boolean);
  _adminCache = { ids, emails, names };
  _adminCacheExpiresAt = Date.now() + ADMIN_CACHE_TTL_MS;
  return _adminCache;
}

/** Look up emails + names + IDs for a list of user IDs from the profiles table. */
async function lookupProfiles(userIds: string[]): Promise<Array<{ id: string; email: string; name: string }>> {
  if (userIds.length === 0) return [];
  const { data } = await backend
    .from('profiles')
    .select('id, email, full_name')
    .in('id', userIds);
  return (data || [])
    .filter(d => d.email)
    .map(d => ({ id: d.id, email: d.email, name: d.full_name || 'Seller' }));
}

/* ------------------------------------------------------------------ */
/*  Order Lifecycle Notification Helper                                */
/* ------------------------------------------------------------------ */

/**
 * Notify buyer + seller(s) + admin about an order event.
 * Creates in-app notifications AND sends structured email to ALL recipients.
 *
 * The email is rendered server-side by the send-email edge function using
 * the universal template. Callers pass structured `emailData` instead of
 * raw HTML — no hardcoding.
 *
 * Recipients config:
 *  - buyerId / buyerEmail / buyerName → buyer in-app + email
 *  - sellerIds                        → seller in-app + email (profiles auto-looked up)
 *  - adminNotify                      → admin in-app + email (admins auto-looked up)
 */
export async function notifyOrderEvent(params: {
  type: NotificationType;
  orderId: string;
  orderNumber: string;
  buyerId?: string;
  buyerEmail?: string;
  buyerName?: string;
  sellerIds?: string[];
  adminNotify?: boolean;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  emailData?: OrderEmailData;
  /** Optional invoice/file attachment. Edge function applies it to the buyer only. */
  emailAttachment?: { filename: string; base64: string; contentType?: string };
  /** Override push/in-app text & type for seller recipients (e.g. `order_new`). */
  sellerOverride?: { type?: NotificationType; title?: string; message?: string };
  /** Override push/in-app text & type for admin recipients. */
  adminOverride?: { type?: NotificationType; title?: string; message?: string };
}): Promise<void> {
  const {
    type, orderId, orderNumber, buyerId, buyerEmail, buyerName,
    sellerIds = [], adminNotify = false,
    title, message, metadata = {},
    emailData,
    emailAttachment,
    sellerOverride, adminOverride,
  } = params;

  const baseMeta = { order_id: orderId, order_number: orderNumber, ...metadata };
  const adminUsers = adminNotify ? await getAdminUsersCache() : null;

  const sellerType = sellerOverride?.type || type;
  const sellerTitle = sellerOverride?.title || title;
  const sellerMessage = sellerOverride?.message || message;
  const adminType = adminOverride?.type || type;
  const adminTitle = adminOverride?.title || title;
  const adminMessage = adminOverride?.message || message;

  // ── In-app notifications ──
  const inputs: CreateNotificationInput[] = [];
  if (buyerId) {
    inputs.push({ user_id: buyerId, type, title, message, metadata: baseMeta });
  }
  for (const sid of sellerIds) {
    inputs.push({ user_id: sid, type: sellerType, title: sellerTitle, message: sellerMessage, metadata: baseMeta });
  }
  if (adminUsers) {
    for (const aid of adminUsers.ids) {
      inputs.push({ user_id: aid, type: adminType, title: adminTitle, message: adminMessage, metadata: baseMeta });
    }
  }

  if (inputs.length > 0) {
    createNotifications(inputs).catch(err =>
      console.error('[notifyOrderEvent] in-app failed:', err),
    );
  }

  // ── Email notifications (structured, with idempotency via edge function) ──
  if (emailData) {
    const recipients: Array<{ email: string | string[]; recipientType: RecipientType; recipientName: string; recipientUserId?: string }> = [];

    // Enrich emailData with seller info for admin emails (looked up once, used below)
    let sellerProfiles: Array<{ id: string; email: string; name: string }> = [];
    if (sellerIds.length > 0) {
      sellerProfiles = await lookupProfiles(sellerIds);
      // Add seller details to emailData (only rendered in admin emails by the template)
      if (sellerProfiles.length > 0 && !emailData.seller_name) {
        emailData.seller_name = sellerProfiles.map(s => s.name).join(', ');
        emailData.seller_email = sellerProfiles.map(s => s.email).join(', ');
      }
    }

    // Buyer
    if (buyerEmail) {
      recipients.push({ email: buyerEmail, recipientType: 'buyer', recipientName: buyerName || 'Customer', recipientUserId: buyerId });
    }

    // Sellers
    for (const sp of sellerProfiles) {
      recipients.push({ email: sp.email, recipientType: 'seller', recipientName: sp.name, recipientUserId: sp.id });
    }

    // Admins
    if (adminUsers) {
      for (let i = 0; i < adminUsers.emails.length; i++) {
        recipients.push({
          email: adminUsers.emails[i],
          recipientType: 'admin',
          recipientName: adminUsers.names[i] || 'Admin',
          recipientUserId: adminUsers.ids[i],
        });
      }
    }

    if (recipients.length > 0) {
      sendStructuredEmail({
        eventType: type,
        data: emailData,
        recipients,
        attachment: emailAttachment,
      }).catch(err =>
        console.error('[notifyOrderEvent] email failed:', err),
      );
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Account / Product / Payout Notification Helper                     */
/* ------------------------------------------------------------------ */

/**
 * Notify one or more users about a non-order ("account") event such as
 * KYC approve/reject, product approve/reject, or payout success/failure.
 *
 * In-app notifications and optional email are sent without browser push.
 */
export async function notifyAccountEvent(params: {
  type: NotificationType;
  recipientUserIds: string[];
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  /** Optional email dispatch. If omitted, only in-app notifications are sent. */
  email?: {
    eventType: string;
    data: OrderEmailData;
    /** Pre-built recipients. If omitted, resolved from recipientUserIds. */
    recipients?: Array<{ email: string | string[]; recipientType: 'buyer' | 'seller' | 'admin'; recipientName: string }>;
    /** Recipient type used when auto-resolving emails from recipientUserIds. */
    recipientType?: 'buyer' | 'seller' | 'admin';
  };
}): Promise<void> {
  const { type, recipientUserIds, title, message, metadata = {}, email } = params;

  const dedupedRecipients = Array.from(
    new Set(recipientUserIds.filter((id): id is string => Boolean(id))),
  );
  if (dedupedRecipients.length === 0) return;

  // In-app notifications
  const inputs: CreateNotificationInput[] = dedupedRecipients.map((uid) => ({
    user_id: uid,
    type,
    title,
    message,
    metadata,
  }));
  createNotifications(inputs).catch((err) =>
    console.error('[notifyAccountEvent] in-app failed:', err),
  );

  // Optional structured email
  if (email) {
    (async () => {
      let recipients = email.recipients;
      if (!recipients || recipients.length === 0) {
        const profiles = await lookupProfiles(dedupedRecipients);
        recipients = profiles.map((p) => ({
          email: p.email,
          recipientType: email.recipientType || 'seller',
          recipientName: p.name,
        }));
      }
      if (recipients.length > 0) {
        await sendStructuredEmail({
          eventType: email.eventType,
          data: email.data,
          recipients,
        });
      }
    })().catch((err) =>
      console.error('[notifyAccountEvent] email failed:', err),
    );
  }
}

/**
 * Fan out an admin-facing alert to every admin user. Used for "new KYC
 * submission" and "product pending review" events triggered by sellers.
 *
 * Resolves admin IDs from `profiles.role = 'admin'` at call time so newly
 * added admins are included automatically. Never throws.
 */
export async function notifyAdminsOfEvent(params: {
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  /** Optional email to every admin. */
  email?: { eventType: string; data: OrderEmailData };
}): Promise<void> {
  try {
    const adminUsers = await getAdminUsersCache();
    if (adminUsers.ids.length === 0) return;
    await notifyAccountEvent({
      type: params.type,
      recipientUserIds: adminUsers.ids,
      title: params.title,
      message: params.message,
      metadata: params.metadata,
      email: params.email
        ? {
            eventType: params.email.eventType,
            data: params.email.data,
            recipients: adminUsers.emails.map((email, i) => ({
              email,
              recipientType: 'admin' as const,
              recipientName: adminUsers.names[i] || 'Admin',
            })),
          }
        : undefined,
    });
  } catch (err) {
    console.error('[notifyAdminsOfEvent] failed:', err);
  }
}

