# BZEAD ecommerce UI

React application for the BZEAD multivendor ecommerce experience. Firebase
Authentication handles email/password and phone sign-in; Supabase provides
country data and signup profiles. Other backend-dependent actions remain
unavailable in this repository. No demo or mock backend data is included.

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

The web app uses Firebase project `agtrenz-13d35`; its CLI default is set in
`.firebaserc`. Email/Password and Phone providers are enabled, and
`agtrenz.com`, `www.agtrenz.com`, `sellers.agtrenz.com`, and
`bzead.abin-raj7805.workers.dev` are authorized. Firebase enforces the same
8-128 character password policy as the signup form, without forcing existing
users to change passwords at sign-in.

Buyer and seller email signup use six-digit codes sent from the Firebase callable
functions through Mailer91 SMTP. The functions hash codes with a Secret Manager
key, expire them after 10 minutes, limit resends and failed attempts, and only
create or verify the Firebase account after a valid code. Signup assigns buyer
or seller through a server-controlled Firebase claim; the client cannot request
an admin role. Email/password login and password reset still use Firebase
Authentication; reset links use Firebase's email template and the app's
`/auth/action` route. Set the **Password reset**
template action URL in Firebase Console to `https://www.agtrenz.com/auth/action`;
email verification templates are not used for signup. Email continue URLs use
the current app origin so buyer flows stay on the buyer hostname.

To deploy the email OTP backend:

1. Enable Firebase billing for Cloud Functions and confirm the default
   Firestore database is available.
2. Set `SMTP_PASSWORD` and `OTP_HMAC_SECRET` as Firebase Functions secrets
   using `firebase functions:secrets:set` (enter values at the CLI prompt; do
   not put them in source files or commit them; use a random high-entropy value
   for `OTP_HMAC_SECRET`).
3. Deploy with `firebase deploy --only functions`.
4. In Firestore TTL settings, enable TTL on the `expiresAt` field for the
   `emailOtpSessions` collection group so expired OTP records are removed.

Never use SMTP credentials in browser code.

Phone authentication requires Firebase's reCAPTCHA verification and SMS
delivery configuration. The existing SMS policy blocks Pakistan; it was left
unchanged. Signup profiles are stored in Supabase `public.users` and linked to
the Firebase UID. The `user-profile` Edge Function verifies Firebase ID tokens,
derives buyer/seller roles from trusted claims, and writes profiles through a
service-only database function. Passwords stay in Firebase Auth and are never
stored in `public.users`.

Admin profiles are not created in the UI. Provision the Firebase login identity
as needed, then create its `public.users` row through the Supabase backend with
`role = 'admin'`; the profile role controls app routing. Signup endpoints reject
admin provisioning and cannot modify an existing admin profile. An admin role
claim in Firebase remains a backend-only fallback for legacy accounts without
a Supabase profile; new admin role records should be created through Supabase.
Firebase's client password-reset API does not distinguish custom-claim roles,
so the buyer reset page can send a reset email for any account in this shared
project; strict admin-only backend resets require a trusted backend or
separate admin auth project. Firebase Authentication does not replace the
app's separate business-data services.

## Country reference table

The Supabase migrations create and seed `public."Country"` with ISO
alpha-3/alpha-2 codes. `fx_rate_usd` is foreign-currency units per 1 USD. The
seed uses the supplied ExchangeRate-API USD snapshot from 2026-12-09 and country
metadata derived from [mledoze/countries](https://github.com/mledoze/countries),
licensed under ODbL 1.0. Countries without a provided rate or required currency
and calling-code data are omitted. The table is publicly readable; writes
require the Supabase service role or SQL Editor. The repository is linked to
the Supabase project; use `supabase db push` to apply future migrations.
Buyer email, buyer phone, and seller signup country selectors read this table.
The `business_types` catalog is public-read and is used by seller signup.

Apply the signup schema and deploy its Firebase-token-verifying Edge Function
with:

```sh
supabase db push
supabase functions deploy user-profile
```

The browser uses the public Supabase URL and publishable key. These may be
overridden at build time with `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY`; never place the service-role key in the app.

The `update-country-fx` Edge Function reads the ExchangeRate-API key from
Supabase Function secrets and refreshes matching country currency rates at
11:00 and 23:00 UTC. Failed API or database updates leave the existing rates in
place. This table refresh does not change checkout's separate rate source or
historical order FX snapshots.
