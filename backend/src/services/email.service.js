import nodemailer from 'nodemailer';
import { env, isSmtpConfigured } from '../config/env.js';

let cachedTransporter = null;

function getTransporter() {
  if (!isSmtpConfigured) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
}

async function sendViaResend({ to, subject, text, html }) {
  if (!env.RESEND_API_KEY?.trim()) {
    const error = new Error(
      'Email codes are unavailable until RESEND_API_KEY is configured in backend/.env.'
    );
    error.code = 'EMAIL_PROVIDER_NOT_CONFIGURED';
    throw error;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.RESEND_FROM,
      to: Array.isArray(to) ? to : [to],
      subject,
      text,
      html,
    }),
  });

  if (!response.ok) {
    const raw = await response.text().catch(() => '');
    let parsedMessage = raw;
    try {
      const json = JSON.parse(raw);
      parsedMessage = json?.message || json?.error?.message || raw;
    } catch {
      // Keep plain text body
    }
    const error = new Error(
      parsedMessage
        ? `Resend delivery error (${response.status}): ${parsedMessage}`
        : `Resend could not deliver the email (${response.status}).`
    );
    error.code = 'EMAIL_DELIVERY_FAILED';
    error.detail = parsedMessage;
    throw error;
  }

  const data = await response.json().catch(() => ({}));
  return { sent: true, configured: true, provider: 'resend', messageId: data?.id || null };
}

function buildEmeraldEmailShell({ eyebrow, heading, bodyText, codeBlock, footerNote }) {
  return `
    <div style="background:#F7FAF8;padding:32px 16px;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#092218;">
      <div style="max-width:540px;margin:0 auto;background:#FFFFFF;border:1px solid #D1E2D8;border-radius:4px;overflow:hidden;">
        <div style="background:#064E3B;padding:20px 28px;color:#FFFFFF;">
          <div style="font-family:'IBM Plex Mono',monospace;font-size:11px;letter-spacing:0.08em;color:#A7F3D0;">NIGRANI AI · ${eyebrow}</div>
          <div style="font-size:18px;font-weight:700;margin-top:4px;">Public Infrastructure Audit Portal</div>
        </div>
        <div style="padding:28px;">
          <h1 style="margin:0 0 10px;font-size:22px;color:#064E3B;">${heading}</h1>
          <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#3F554B;">${bodyText}</p>
          ${codeBlock}
          <p style="margin:22px 0 0;font-size:12px;line-height:1.5;color:#5B7468;">${footerNote}</p>
        </div>
      </div>
    </div>
  `;
}

export async function sendLoginOtpEmail({ to, name, otp, purpose = 'login' }) {
  const isRegister = purpose === 'register';
  const subject = isRegister
    ? `${otp} is your Nigrani AI verification code`
    : `${otp} is your Nigrani AI sign-in code`;
  const heading = isRegister ? 'Verify your email address' : 'Your one-time sign-in code';
  const bodyText = isRegister
    ? `Hello ${name || 'there'}, enter this 6-digit verification code to complete your Nigrani AI account setup. It expires in 10 minutes.`
    : `Hello ${name || 'there'}, enter this 6-digit verification code to sign in to Nigrani AI. It expires in 10 minutes.`;

  const html = buildEmeraldEmailShell({
    eyebrow: isRegister ? 'ACCOUNT VERIFICATION' : 'SECURE SIGN-IN OTP',
    heading,
    bodyText,
    codeBlock: `<div style="display:inline-block;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:4px;padding:16px 24px;font-family:'IBM Plex Mono',monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#064E3B;">${otp}</div>`,
    footerNote: 'If you did not request this code, you can safely ignore this email.',
  });

  return sendViaResend({
    to,
    subject,
    text: `${bodyText}\n\nCode: ${otp}\n\nIf you did not request this code, ignore this message.`,
    html,
  });
}

export async function sendPasswordResetEmail({ to, name, resetToken }) {
  const origin = env.CLIENT_ORIGIN.split(',')[0].trim();
  const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(resetToken)}`;

  if (isResendConfigured) {
    const html = buildEmeraldEmailShell({
      eyebrow: 'PASSWORD RECOVERY',
      heading: 'Reset your portal password',
      bodyText: `Hello ${name}, use the secure recovery link below to choose a new password. This link expires in 30 minutes.`,
      codeBlock: `<a href="${resetUrl}" style="display:inline-block;background:#047857;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:4px;">Reset Password</a><p style="margin:12px 0 0;font-family:'IBM Plex Mono',monospace;font-size:11px;color:#3F554B;word-break:break-all;">Token: ${resetToken}</p>`,
      footerNote: 'If you did not request a password reset, no changes were made to your account.',
    });
    return sendViaResend({
      to,
      subject: 'Nigrani AI — Password Reset Request',
      text: `Hello ${name},\n\nUse the link below to reset your Nigrani AI password (valid for 30 minutes):\n${resetUrl}\n`,
      html,
    });
  }

  const transporter = getTransporter();
  if (!transporter) {
    return {
      sent: false,
      configured: false,
      reason: 'Neither Resend nor SMTP email delivery is configured in backend/.env.',
    };
  }

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: 'Nigrani AI — Password Reset Request',
    text: `Hello ${name},\n\nUse the following link to reset your Nigrani AI password (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this reset, please ignore this email.`,
  });

  return { sent: true, configured: true, provider: 'smtp' };
}

export async function sendVerificationEmail({ to, name, verificationToken }) {
  const origin = env.CLIENT_ORIGIN.split(',')[0].trim();
  const verifyUrl = `${origin}/verify-email?token=${encodeURIComponent(verificationToken)}`;

  if (isResendConfigured) {
    const html = buildEmeraldEmailShell({
      eyebrow: 'EMAIL CONFIRMATION',
      heading: 'Confirm your email address',
      bodyText: `Hello ${name}, confirm your email address to activate full portal notifications.`,
      codeBlock: `<a href="${verifyUrl}" style="display:inline-block;background:#047857;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:4px;">Verify Email</a>`,
      footerNote: 'If you did not create this account, ignore this email.',
    });
    return sendViaResend({
      to,
      subject: 'Nigrani AI — Verify Your Email Address',
      text: `Hello ${name},\n\nVerify your email address by visiting:\n${verifyUrl}\n`,
      html,
    });
  }

  const transporter = getTransporter();
  if (!transporter) {
    return {
      sent: false,
      configured: false,
      reason: 'Neither Resend nor SMTP email delivery is configured in backend/.env.',
    };
  }

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: 'Nigrani AI — Verify Your Email Address',
    text: `Hello ${name},\n\nVerify your email address by visiting:\n${verifyUrl}\n`,
  });

  return { sent: true, configured: true, provider: 'smtp' };
}
