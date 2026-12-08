/**
 * Single source of truth for the public website origin.
 *
 * User-facing URLs can use `BASE_URL` or `buildAppRedirect()` in
 * `utils/authEnv.ts`, which also supports the current browser origin.
 */
export const BASE_URL: string = (() => {
  const raw = (import.meta.env.VITE_PUBLIC_APP_URL?.trim()
    || import.meta.env.VITE_DOMAIN?.trim()
    || 'https://bzead.com');
  try {
    return new URL(raw).origin;
  } catch {
    return 'https://bzead.com';
  }
})();

/** Join `BASE_URL` with a path, ensuring exactly one slash between them. */
export function withBase(path: string = '/'): string {
  const safePath = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_URL.replace(/\/+$/, '')}${safePath}`;
}
