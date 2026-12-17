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

export async function sendPasswordResetEmail({ to, name, resetToken }) {
  const transporter = getTransporter();
  if (!transporter) {
    return {
      sent: false,
      configured: false,
      reason: 'SMTP email delivery is not configured in environment variables.',
    };
  }

  const resetUrl = `${env.CLIENT_ORIGIN}/reset-password?token=${encodeURIComponent(resetToken)}`;
  await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: 'Nigrani AI — Password Reset Request',
    text: `Hello ${name},\n\nUse the following link to reset your Nigrani AI password (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this reset, please ignore this email.`,
  });

  return {
    sent: true,
    configured: true,
  };
}

export async function sendVerificationEmail({ to, name, verificationToken }) {
  const transporter = getTransporter();
  if (!transporter) {
    return {
      sent: false,
      configured: false,
      reason: 'SMTP email delivery is not configured in environment variables.',
    };
  }

  const verifyUrl = `${env.CLIENT_ORIGIN}/verify-email?token=${encodeURIComponent(verificationToken)}`;
  await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: 'Nigrani AI — Verify Your Email Address',
    text: `Hello ${name},\n\nVerify your email address by visiting:\n${verifyUrl}\n`,
  });

  return {
    sent: true,
    configured: true,
  };
}
