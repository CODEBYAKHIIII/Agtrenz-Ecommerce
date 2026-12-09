import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import nodemailer from 'nodemailer';

initializeApp();

const db = getFirestore();
const SMTP_PASSWORD = defineSecret('SMTP_PASSWORD');
const OTP_HMAC_SECRET = defineSecret('OTP_HMAC_SECRET');
const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_DELAY_MS = 60 * 1000;
const MAX_EMAIL_SENDS_PER_DAY = 10;
const MAX_IP_SENDS_PER_HOUR = 20;
const MAX_VERIFY_ATTEMPTS = 5;

const normalizeEmail = (value) => value.trim().toLowerCase();
const normalizeFullName = (value) => {
  const trimmed = value.trim();
  return trimmed ? trimmed[0].toUpperCase() + trimmed.slice(1) : '';
};
const keyedHash = (value) =>
  createHmac('sha256', OTP_HMAC_SECRET.value()).update(value).digest('hex');
const isValidEmail = (email) =>
  email.length >= 5 && email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const isValidPassword = (password) =>
  password.length >= 8 &&
  password.length <= 128 &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /[0-9]/.test(password) &&
  /[^A-Za-z0-9]/.test(password);
const isValidFullName = (name) =>
  name.length >= 2 && name.length <= 100 && /^[a-zA-Z\s'-]+$/.test(name);

const createMailer = () =>
  nodemailer.createTransport({
    host: 'smtp.mailer91.com',
    port: 587,
    secure: false,
    requireTLS: true,
    auth: {
      user: 'emailer@agtrenz.com',
      pass: SMTP_PASSWORD.value(),
    },
    tls: { minVersion: 'TLSv1.2' },
  });

const sendOtpEmail = async (email, code) => {
  await createMailer().sendMail({
    from: '"AGTRENZ" <noreply@agtrenz.com>',
    to: email,
    subject: 'Your AGTRENZ verification code',
    text: `Your AGTRENZ verification code is ${code}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#172033"><h2>Verify your AGTRENZ account</h2><p>Enter this code to continue:</p><p style="font-size:30px;font-weight:700;letter-spacing:8px">${code}</p><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>`,
  });
};

const reserveRateLimit = (snapshot, now, periodMs, limit, message) => {
  const data = snapshot.data();
  const previousStart = data?.periodStartedAt?.toMillis?.() ?? 0;
  const count = now - previousStart >= periodMs ? 0 : data?.count ?? 0;
  if (count >= limit) {
    throw new HttpsError('resource-exhausted', message);
  }
  return { periodStartedAt: count === 0 ? Timestamp.fromMillis(now) : data.periodStartedAt, count: count + 1 };
};

export const requestEmailOtp = onCall(
  {
    region: 'us-central1',
    secrets: [SMTP_PASSWORD, OTP_HMAC_SECRET],
  },
  async (request) => {
    const rawEmail = request.data?.email;
    const role = request.data?.role;
    if (typeof rawEmail !== 'string' || (role !== 'buyer' && role !== 'seller')) {
      throw new HttpsError('invalid-argument', 'Enter a valid email address and account type.');
    }

    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) {
      throw new HttpsError('invalid-argument', 'Enter a valid email address.');
    }

    try {
      const existingUser = await getAuth().getUserByEmail(email);
      if (existingUser.emailVerified) {
        throw new HttpsError('already-exists', 'An account already exists with this email address.');
      }
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      if (error?.code !== 'auth/user-not-found') {
        console.error('Could not check for an existing Firebase account:', error instanceof Error ? error.message : 'Unknown error');
        throw new HttpsError('unavailable', 'Could not validate this email address. Please try again.');
      }
    }

    const now = Date.now();
    const code = String(randomInt(100000, 1000000));
    const emailHash = keyedHash(`email:${email}`);
    const sessionRef = db.collection('emailOtpSessions').doc(emailHash);
    const emailLimitRef = db.collection('emailOtpRateLimits').doc(`email_${emailHash}`);
    const ip = request.rawRequest.ip;
    const ipLimitRef = ip
      ? db.collection('emailOtpRateLimits').doc(`ip_${keyedHash(`ip:${ip}`)}`)
      : null;

    await db.runTransaction(async (transaction) => {
      const [sessionSnapshot, emailLimitSnapshot, ipLimitSnapshot] = await Promise.all([
        transaction.get(sessionRef),
        transaction.get(emailLimitRef),
        ipLimitRef ? transaction.get(ipLimitRef) : Promise.resolve(null),
      ]);

      const previousSentAt = sessionSnapshot.data()?.lastSentAt?.toMillis?.() ?? 0;
      if (previousSentAt && now - previousSentAt < RESEND_DELAY_MS) {
        throw new HttpsError('resource-exhausted', 'Wait 60 seconds before requesting another code.');
      }

      const emailRate = reserveRateLimit(
        emailLimitSnapshot,
        now,
        24 * 60 * 60 * 1000,
        MAX_EMAIL_SENDS_PER_DAY,
        'Too many codes requested for this email. Try again tomorrow.',
      );
      const ipRate = ipLimitSnapshot
        ? reserveRateLimit(
            ipLimitSnapshot,
            now,
            60 * 60 * 1000,
            MAX_IP_SENDS_PER_HOUR,
            'Too many verification requests. Try again later.',
          )
        : null;

      transaction.set(sessionRef, {
        codeHash: keyedHash(`otp:${email}:${code}`),
        role,
        attempts: 0,
        lastSentAt: Timestamp.fromMillis(now),
        expiresAt: Timestamp.fromMillis(now + OTP_TTL_MS),
      });
      transaction.set(emailLimitRef, emailRate);
      if (ipLimitRef && ipRate) transaction.set(ipLimitRef, ipRate);
    });

    try {
      await sendOtpEmail(email, code);
    } catch (error) {
      console.error('Email OTP delivery failed:', error instanceof Error ? error.message : 'Unknown SMTP error');
      throw new HttpsError('unavailable', 'Could not send the verification code. Please try again later.');
    }

    return { success: true };
  },
);

export const verifyEmailOtpAndCreateAccount = onCall(
  {
    region: 'us-central1',
    secrets: [OTP_HMAC_SECRET],
  },
  async (request) => {
    const { email: rawEmail, code, password, fullName: rawFullName, role } = request.data ?? {};
    if (
      typeof rawEmail !== 'string' ||
      typeof code !== 'string' ||
      typeof password !== 'string' ||
      typeof rawFullName !== 'string' ||
      (role !== 'buyer' && role !== 'seller')
    ) {
      throw new HttpsError('invalid-argument', 'Complete all required fields.');
    }

    const email = normalizeEmail(rawEmail);
    const fullName = normalizeFullName(rawFullName);
    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      throw new HttpsError('invalid-argument', 'Enter a valid email and 6-digit code.');
    }
    if (!isValidPassword(password)) {
      throw new HttpsError('invalid-argument', 'Password does not meet the required strength.');
    }
    if (!isValidFullName(fullName)) {
      throw new HttpsError('invalid-argument', 'Enter a valid full name.');
    }

    const sessionRef = db.collection('emailOtpSessions').doc(keyedHash(`email:${email}`));
    const now = Date.now();
    const submittedHash = Buffer.from(keyedHash(`otp:${email}:${code}`), 'hex');
    let verificationClaimed = false;
    let accountProvisioned = false;

    let verificationResult = 'valid';
    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(sessionRef);
      const session = snapshot.data();
      if (!session) {
        verificationResult = 'missing';
        return;
      }
      if (session.expiresAt.toMillis() <= now) {
        transaction.delete(sessionRef);
        verificationResult = 'expired';
        return;
      }
      if (session.verifying) {
        verificationResult = 'verifying';
        return;
      }
      if (session.role !== role) {
        verificationResult = 'role-mismatch';
        return;
      }
      if (session.attempts >= MAX_VERIFY_ATTEMPTS) {
        verificationResult = 'attempts';
        return;
      }

      const storedHash = Buffer.from(session.codeHash, 'hex');
      if (storedHash.length !== submittedHash.length || !timingSafeEqual(storedHash, submittedHash)) {
        transaction.update(sessionRef, { attempts: FieldValue.increment(1) });
        verificationResult = 'invalid';
        return;
      }

      transaction.update(sessionRef, { verifying: true });
      verificationClaimed = true;
    });

    const verificationErrors = {
      missing: ['failed-precondition', 'The code is invalid or expired. Request a new code.'],
      expired: ['deadline-exceeded', 'The code expired. Request a new one.'],
      verifying: ['aborted', 'Verification is already in progress. Try again shortly.'],
      'role-mismatch': ['failed-precondition', 'Signup details changed. Request a new verification code.'],
      attempts: ['resource-exhausted', 'Too many incorrect codes. Request a new one.'],
      invalid: ['invalid-argument', 'That code is incorrect. Check it and try again.'],
    };
    if (verificationResult !== 'valid') {
      const [codeName, message] = verificationErrors[verificationResult];
      throw new HttpsError(codeName, message);
    }

    try {
      const auth = getAuth();
      let existingUser;
      try {
        existingUser = await auth.getUserByEmail(email);
      } catch (error) {
        if (error?.code !== 'auth/user-not-found') throw error;
      }

      const roleToSet = role === 'seller' ? 'seller' : 'user';
      if (existingUser?.customClaims?.role === 'admin') {
        throw new HttpsError('already-exists', 'Admin accounts must be provisioned through the Supabase backend.');
      }
      if (existingUser?.emailVerified && existingUser.customClaims?.role !== roleToSet) {
        throw new HttpsError('already-exists', 'An account already exists with this email address.');
      }

      let userRecord;
      if (existingUser) {
        userRecord = await auth.updateUser(existingUser.uid, {
          displayName: fullName,
          password,
          emailVerified: true,
        });
      } else {
        userRecord = await auth.createUser({
          email,
          password,
          displayName: fullName,
          emailVerified: true,
        });
      }

      await auth.setCustomUserClaims(userRecord.uid, {
        ...(userRecord.customClaims || {}),
        role: roleToSet,
      });
      accountProvisioned = true;
      try {
        await sessionRef.delete();
      } catch (error) {
        console.error('Failed to remove consumed email OTP:', error instanceof Error ? error.message : 'Unknown error');
      }
      return { success: true };
    } catch (error) {
      if (verificationClaimed && !accountProvisioned && !(error instanceof HttpsError && error.code === 'already-exists')) {
        try {
          await sessionRef.update({ verifying: false });
        } catch (cleanupError) {
          console.error('Failed to release email OTP verification lock:', cleanupError instanceof Error ? cleanupError.message : 'Unknown error');
        }
      } else if (error instanceof HttpsError && error.code === 'already-exists') {
        await sessionRef.delete();
      }
      if (error instanceof HttpsError) throw error;
      console.error('Firebase account provisioning failed:', error instanceof Error ? error.message : 'Unknown error');
      throw new HttpsError('internal', 'Could not finish account creation. Please try again.');
    }
  },
);
