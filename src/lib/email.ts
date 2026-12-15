import { EmailLogRecord, User } from '@/types';
import { isValidEmail } from '@/lib/validation';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

export function resolveUserEmail(user: Pick<User, 'email' | 'username'>): string | null {
  if (user.email && isValidEmail(user.email)) {
    return user.email.trim().toLowerCase();
  }
  if (isValidEmail(user.username)) {
    return user.username.trim().toLowerCase();
  }
  return null;
}

export function isEmailConfigured(): boolean {
  const key = process.env.RESEND_API_KEY?.trim();
  return Boolean(key && key.startsWith('re_'));
}

export function getEmailFromAddress(): string {
  return (
    process.env.EMAIL_FROM?.trim() ||
    process.env.RESEND_FROM_EMAIL?.trim() ||
    'CUBIQ OPS <onboarding@resend.dev>'
  );
}

export function resolveAppBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
  return new URL(configured).origin;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function wrapEmailLayout(params: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  footerNote?: string;
}): string {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#121416;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#121416;padding:20px 28px;border-bottom:3px solid #C2410C;">
              <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#FF8C5A;">
                CUBIQ OPS • ${escapeHtml(params.eyebrow)}
              </div>
              <div style="font-size:20px;font-weight:800;color:#FFFFFF;margin-top:6px;">
                ${escapeHtml(params.heading)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;font-size:14px;line-height:1.6;color:#2D333B;">
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background-color:#F9FAFB;border-top:1px solid #E5E7EB;font-size:12px;color:#6B7280;line-height:1.5;">
              ${escapeHtml(
                params.footerNote ||
                  'This is an automated security and operations email from CUBIQ Attendance Management System.'
              )}
              <div style="margin-top:6px;">© ${year} CUBIQ OPS</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface SendEmailResult {
  success: boolean;
  providerId?: string;
  error?: string;
  skipped?: boolean;
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  eventType: EmailLogRecord['event_type'];
  logCallback?: (entry: EmailLogRecord) => Promise<void>;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const toEmail = params.to.trim();

  const recordLog = async (
    status: EmailLogRecord['status'],
    providerId?: string,
    error?: string
  ) => {
    if (!params.logCallback) return;
    try {
      await params.logCallback({
        email_id: `MAIL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        to_email: toEmail,
        subject: params.subject,
        event_type: params.eventType,
        status,
        provider_id: providerId,
        error,
        created_at: new Date().toISOString(),
      });
    } catch {
      // Never block app flow on email audit log failure
    }
  };

  if (!apiKey) {
    const msg = 'RESEND_API_KEY is not configured.';
    await recordLog('SKIPPED', undefined, msg);
    return { success: false, skipped: true, error: msg };
  }

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: getEmailFromAddress(),
        to: [toEmail],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
      cache: 'no-store',
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
      error?: string;
    };

    if (!response.ok) {
      const errorMsg =
        data.message || data.error || `Resend API error (HTTP ${response.status})`;
      await recordLog('FAILED', undefined, errorMsg);
      return { success: false, error: errorMsg };
    }

    await recordLog('SENT', data.id);
    return { success: true, providerId: data.id };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error sending email.';
    await recordLog('FAILED', undefined, msg);
    return { success: false, error: msg };
  }
}

export function buildLoginAlertEmail(params: {
  name: string;
  username: string;
  roleLabel: string;
  timestamp: string;
  ip: string;
  signInUrl: string;
}): { subject: string; html: string; text: string } {
  const subject = `New sign-in to CUBIQ OPS (@${params.username})`;
  const html = wrapEmailLayout({
    eyebrow: 'Security Notification',
    heading: 'New sign-in detected',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(params.name)}</strong>,</p>
      <p style="margin:0 0 16px;">Your CUBIQ OPS account was just signed in:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F9FAFB;border:1px solid #E5E7EB;border-radius:12px;padding:12px 16px;font-size:13px;margin-bottom:18px;">
        <tr><td style="padding:4px 0;color:#6B7280;width:130px;">Account</td><td style="padding:4px 0;font-weight:700;">@${escapeHtml(params.username)} (${escapeHtml(params.roleLabel)})</td></tr>
        <tr><td style="padding:4px 0;color:#6B7280;">Time (UTC)</td><td style="padding:4px 0;font-family:monospace;">${escapeHtml(params.timestamp)}</td></tr>
        <tr><td style="padding:4px 0;color:#6B7280;">IP / Source</td><td style="padding:4px 0;font-family:monospace;">${escapeHtml(params.ip)}</td></tr>
      </table>
      <p style="margin:0;font-size:12px;color:#6B7280;">If this wasn't you, contact your administrator. <a href="${escapeHtml(params.signInUrl)}" style="color:#C2410C;font-weight:700;text-decoration:none;">Open CUBIQ OPS</a>.</p>
    `,
  });
  const text = `Hi ${params.name},\n\nYour CUBIQ OPS account (@${params.username}, ${params.roleLabel}) signed in at ${params.timestamp} (IP: ${params.ip}).\n\nIf this wasn't you, contact your administrator. Sign in: ${params.signInUrl}`;
  return { subject, html, text };
}

export function buildLogoutAlertEmail(params: {
  name: string;
  username: string;
  timestamp: string;
  loginUrl: string;
}): { subject: string; html: string; text: string } {
  const subject = `Signed out of CUBIQ OPS (@${params.username})`;
  const html = wrapEmailLayout({
    eyebrow: 'Session Activity',
    heading: 'You signed out of CUBIQ OPS',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(params.name)}</strong>,</p>
      <p style="margin:0 0 16px;">Your session for <strong>@${escapeHtml(params.username)}</strong> was securely signed out at <span style="font-family:monospace;">${escapeHtml(params.timestamp)}</span>.</p>
      <div style="text-align:center;margin:20px 0;">
        <a href="${escapeHtml(params.loginUrl)}" style="display:inline-block;padding:11px 22px;border-radius:10px;background-color:#121416;color:#FFFFFF;font-weight:700;font-size:13px;text-decoration:none;">
          Sign back in
        </a>
      </div>
    `,
  });
  const text = `Hi ${params.name},\n\nYour CUBIQ OPS session (@${params.username}) was signed out at ${params.timestamp}.\nSign back in anytime: ${params.loginUrl}`;
  return { subject, html, text };
}

export function buildPasswordChangedEmail(params: {
  name: string;
  username: string;
  timestamp: string;
  loginUrl: string;
}): { subject: string; html: string; text: string } {
  const subject = 'Your CUBIQ OPS password was changed';
  const html = wrapEmailLayout({
    eyebrow: 'Security Alert',
    heading: 'Password updated',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(params.name)}</strong>,</p>
      <p style="margin:0 0 16px;">The password for <strong>@${escapeHtml(params.username)}</strong> was changed at <span style="font-family:monospace;">${escapeHtml(params.timestamp)}</span>.</p>
      <div style="text-align:center;margin:20px 0;">
        <a href="${escapeHtml(params.loginUrl)}" style="display:inline-block;padding:11px 22px;border-radius:10px;background-color:#C2410C;color:#FFFFFF;font-weight:700;font-size:13px;text-decoration:none;">
          Go to Sign In
        </a>
      </div>
      <p style="margin:0;font-size:12px;color:#6B7280;">If you did not authorize this change, contact your Master Administrator immediately.</p>
    `,
  });
  const text = `Hi ${params.name},\n\nThe password for @${params.username} was changed at ${params.timestamp}.\nSign in: ${params.loginUrl}\n\nIf you did not authorize this change, contact your administrator immediately.`;
  return { subject, html, text };
}

export function buildWelcomeCredentialsEmail(params: {
  name: string;
  roleLabel: string;
  username: string;
  password: string;
  loginUrl: string;
  extra?: string;
}): { subject: string; html: string; text: string } {
  const subject = `Welcome to CUBIQ OPS — Your ${params.roleLabel} Account`;
  const html = wrapEmailLayout({
    eyebrow: 'Account Provisioned',
    heading: 'Welcome to CUBIQ OPS',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(params.name)}</strong>,</p>
      <p style="margin:0 0 16px;">Your <strong>${escapeHtml(params.roleLabel)}</strong> account has been created in CUBIQ OPS. Use the credentials below to sign in:</p>
      <div style="margin:18px 0;padding:16px;border-radius:12px;background-color:#FFF7F2;border:1px solid #FED7C3;font-family:monospace;font-size:13px;">
        <div style="margin-bottom:6px;"><span style="color:#6B7280;">Username:</span> <strong>${escapeHtml(params.username)}</strong></div>
        <div style="margin-bottom:6px;"><span style="color:#6B7280;">Password:</span> <strong style="color:#C2410C;">${escapeHtml(params.password)}</strong></div>
        ${params.extra ? `<div style="color:#374151;">${escapeHtml(params.extra)}</div>` : ''}
      </div>
      <div style="text-align:center;margin:22px 0;">
        <a href="${escapeHtml(params.loginUrl)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background-color:#C2410C;color:#FFFFFF;font-weight:700;font-size:14px;text-decoration:none;">
          Sign in to CUBIQ OPS
        </a>
      </div>
      <p style="margin:0;font-size:12px;color:#6B7280;">We recommend updating your password from Account Settings after your first sign-in.</p>
    `,
  });
  const text = `Hi ${params.name},\n\nYour CUBIQ OPS (${params.roleLabel}) account is ready.\nUsername: ${params.username}\nPassword: ${params.password}${params.extra ? `\n${params.extra}` : ''}\n\nSign in here: ${params.loginUrl}`;
  return { subject, html, text };
}
