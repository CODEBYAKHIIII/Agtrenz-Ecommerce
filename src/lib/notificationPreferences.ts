/**
 * notificationPreferences.ts
 * --------------------------
 * Shared shape for `profiles.notification_preferences` (JSONB column).
 *
 * Read by the React UI (Settings) to preserve existing preference fields
 * when email notification preferences are updated.
 *
 * Legacy push preference fields are preserved for existing profile rows.
 */

/** Persisted shape of `profiles.notification_preferences`. */
export interface NotificationPreferences {
  /* Legacy email keys (kept for backwards compatibility). */
  emailNotifications: boolean;
  orderUpdates: boolean;
  promotions: boolean;

  /* Push master switch + per-category granularity. */
  push_enabled: boolean;
  push_orders: boolean;
  push_returns: boolean;
  push_account: boolean;
  push_system: boolean;
  push_promotions: boolean;
}

/**
 * Production defaults. Promotional pushes default OFF; everything else ON
 * so users who already opted-in to a subscription before this UI shipped
 * continue to receive transactional notifications.
 */
export const DEFAULT_NOTIFICATION_PREFERENCES: Readonly<NotificationPreferences> = Object.freeze({
  emailNotifications: true,
  orderUpdates: true,
  promotions: false,

  push_enabled: true,
  push_orders: true,
  push_returns: true,
  push_account: true,
  push_system: true,
  push_promotions: false,
});

/**
 * Coerce an unknown record (e.g. a row from Supabase) into a fully populated
 * NotificationPreferences object, filling missing keys with defaults.
 * Never returns `null`.
 */
export function mergeNotificationPreferences(
  raw: unknown,
): NotificationPreferences {
  const source = (raw && typeof raw === 'object' && !Array.isArray(raw))
    ? (raw as Record<string, unknown>)
    : {};
  const pick = (key: keyof NotificationPreferences): boolean => {
    const value = source[key];
    return typeof value === 'boolean'
      ? value
      : DEFAULT_NOTIFICATION_PREFERENCES[key];
  };
  return {
    emailNotifications: pick('emailNotifications'),
    orderUpdates: pick('orderUpdates'),
    promotions: pick('promotions'),
    push_enabled: pick('push_enabled'),
    push_orders: pick('push_orders'),
    push_returns: pick('push_returns'),
    push_account: pick('push_account'),
    push_system: pick('push_system'),
    push_promotions: pick('push_promotions'),
  };
}
