# AG TRENZ email authentication setup

The application now uses Supabase Auth for email/password authentication. Firebase Auth, SMS OTP, and reCAPTCHA are no longer used.

## Supabase Dashboard

In **Authentication → Providers → Email**:
- Enable Email provider and new signups.
- Enable email confirmations.
- Set OTP length to **6** and expiry to **600 seconds**.

In **Authentication → Email Templates**:
- Confirmation template: use the contents of `supabase/templates/confirmation.html`.
- Recovery template: use the contents of `supabase/templates/recovery.html`.
- Both templates must render `{{ .Token }}` (not only `{{ .ConfirmationURL }}`) so the UI receives a six-digit code.

In **Authentication → URL Configuration**:
- Set the production Site URL to the deployed AG TRENZ web origin.
- Add each deployed buyer/seller origin and local development origin to Redirect URLs, including the `/new-password` route.

In **Authentication → SMTP Settings**:
- Enable custom SMTP and enter the Resend SMTP host, port, username, password, and verified sender address.
- Keep the SMTP password only in Supabase Dashboard secrets/settings. Never commit it to this repository.

Disable the Phone provider if it is enabled. The app stores a mobile number only as seller/buyer contact data; it is not used to authenticate.

## Database

The Supabase migrations in this branch add a Supabase Auth UUID mapping to `public.users`, retain legacy Firebase profile identifiers for account continuity, and expose role/profile RPCs that derive the authenticated identity from `auth.uid()`. Admin role provisioning remains a manual backend/database operation.
