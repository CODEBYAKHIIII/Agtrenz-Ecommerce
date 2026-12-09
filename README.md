# BZEAD ecommerce UI

React application for the BZEAD multivendor ecommerce experience. Firebase
Authentication is used for email/password and phone sign-in. Other
backend-dependent actions remain unavailable in this repository. No demo or
mock backend data is included.

## Development

```sh
npm install
npm run dev
```

## Production build

```sh
npm run build
npm run preview
```

## Cloudflare Workers deployment

Connect this repository to a Cloudflare Worker named `bzead` using Workers
Builds. Set the build command to `npm run build`, the deploy command to
`npx wrangler deploy`, and the build output directory to `dist`. Workers Builds
will build and deploy automatically when you push to the configured branch.

The Wrangler config publishes `dist/` as static assets and sends unknown paths
to the SPA entry point. `public/_headers` applies security headers and caching
rules. For a local Cloudflare preview, run `npm run build` followed by
`npm run cloudflare:dev`.

## Buyer and seller domains

The buyer app is served at `https://www.agtrenz.com`; buyer login, signup, and
password reset use `/login`, `/signup`, and `/forgot-password`. The seller
portal is served at `https://sellers.agtrenz.com`; its role-based seller/admin
login uses `/login`, and seller registration uses `/signup`. The storefront's
seller entry links open the seller subdomain.

Attach both hostnames to the Cloudflare Worker serving this app under
**Settings → Domains & Routes → Custom Domains**. Add both hostnames to Firebase
Authentication's authorized domains. No `www.sellers.agtrenz.com` alias is
required unless you separately configure that DNS hostname.

## Firebase Authentication

The web app uses the Firebase project configuration in `src/lib/firebase.ts`.
In Firebase Console, enable Email/Password and Phone providers, add each
deployed hostname to Authentication's authorized domains, and configure the
email verification and password reset templates to use the deployed
`/auth/action` route as their custom action URL. The app's continue URLs use
`VITE_PUBLIC_APP_URL` when set, otherwise the current site origin. Keep
authentication action links on the same hostname where the flow began.

Phone authentication requires Firebase's reCAPTCHA verification and SMS
delivery configuration. Seller and admin roles are read only from trusted
Firebase custom claims; create or change those claims through a trusted
server/Admin SDK, never from browser code. Firebase's client password-reset
API does not distinguish custom-claim roles: the buyer reset page can issue a
reset email for any email in this Firebase project. To guarantee admin resets
are backend-only, enforce that policy in a trusted backend and isolate admin
accounts from the buyer reset flow (for example, in a separate Firebase
project/tenant). Firebase Authentication does not replace the app's separate
business-data services.
