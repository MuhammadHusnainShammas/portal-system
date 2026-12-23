import nodemailer from 'nodemailer';
import { ENV } from '../config/env.js';

interface SendPasswordResetEmailOptions {
  to: string;
  firstName: string;
  resetUrl: string;
}

const isPlaceholderValue = (val?: string): boolean => {
  if (!val) return true;
  const trimmed = val.trim();
  return !trimmed || trimmed.toLowerCase().includes('placeholder');
};

export const getClientAppUrl = (): string => {
  const base = (ENV.CLIENT_URL || ENV.CLIENT_ORIGIN || 'http://localhost:5173').trim();
  return base.replace(/\/+$/, '');
};

export const sendPasswordResetEmail = async ({
  to,
  firstName,
  resetUrl,
}: SendPasswordResetEmailOptions): Promise<{ delivery: 'smtp' | 'console' }> => {
  const host = ENV.SMTP_HOST?.trim();
  const port = Number(ENV.SMTP_PORT || 587) || 587;
  const user = ENV.SMTP_USER?.trim();
  const pass = ENV.SMTP_PASS?.trim();
  const from =
    ENV.SMTP_FROM?.trim() ||
    ENV.EMAIL_FROM?.trim() ||
    (user && !isPlaceholderValue(user) ? user : 'SmartUni Portal <no-reply@smartuni.edu>');

  const smtpConfigured =
    !isPlaceholderValue(host) && !isPlaceholderValue(user) && !isPlaceholderValue(pass);

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff; color: #111827;">
      <h2 style="margin: 0 0 12px; font-size: 20px; color: #000000;">Reset Your SmartUni Password</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #4b5563;">
        Hello ${firstName || 'Student'},
      </p>
      <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #4b5563;">
        We received a request to reset the password for your SmartUni account. Click the button below to choose a new password. This link expires in <strong>30 minutes</strong> and can only be used once.
      </p>
      <div style="margin: 24px 0; text-align: center;">
        <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background-color: #3b82f6; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; border-radius: 8px;">
          Reset Password
        </a>
      </div>
      <p style="margin: 0 0 8px; font-size: 12px; color: #6b7280;">
        If the button does not work, copy and paste this link into your browser:
      </p>
      <p style="margin: 0 0 16px; font-size: 12px; word-break: break-all; color: #3b82f6;">
        ${resetUrl}
      </p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
      <p style="margin: 0; font-size: 11px; color: #9ca3af;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
  `;

  if (!smtpConfigured) {
    console.log('\n[MAIL] SMTP not configured — dev console fallback');
    console.log(`[MAIL] Reset recipient: ${to}`);
    console.log(`[MAIL] Reset URL: ${resetUrl}\n`);
    return { delivery: 'console' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port === 587,
      auth: {
        user,
        pass,
      },
    });

    const info = await transporter.sendMail({
      from,
      to,
      subject: 'SmartUni Password Reset Request',
      text: `Hello ${firstName || 'Student'},\n\nReset your SmartUni password using this one-time link (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, please ignore this email.`,
      html,
    });

    console.log(
      `[MAIL] Sent via SMTP (${host}:${port}) to ${to} (messageId: ${info.messageId})`
    );
    return { delivery: 'smtp' };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`[MAIL ERROR] Failed to send email via SMTP (${host}:${port}): ${reason}`);
    throw error;
  }
};
