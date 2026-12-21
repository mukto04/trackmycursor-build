import { prisma } from '@/lib/prisma';
import { decryptSetting } from '@/lib/secure-settings';
import nodemailer from 'nodemailer';

function toBase64Utf8(str: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str, 'utf-8').toString('base64');
  }
  return btoa(unescape(encodeURIComponent(str)));
}

async function sendSmtpViaCloudflareSockets({
  host,
  port,
  user,
  pass,
  from,
  fromName,
  to,
  subject,
  html,
}: {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  fromName: string;
  to: string;
  subject: string;
  html: string;
}): Promise<boolean> {
  const cfSocketsModule = 'cloudflare:sockets';
  // @ts-ignore
  const { connect } = await import(/* webpackIgnore: true */ cfSocketsModule);
  if (!connect) {
    throw new Error('cloudflare:sockets connect function not available');
  }

  const socket = connect(
    { hostname: host, port },
    { secureTransport: port === 465 ? 'on' : 'off' }
  );

  const writer = socket.writable.getWriter();
  const reader = socket.readable.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  let buffer = '';

  async function readReply(): Promise<string> {
    while (true) {
      const lineEnd = buffer.indexOf('\n');
      if (lineEnd !== -1) {
        const line = buffer.slice(0, lineEnd + 1);
        buffer = buffer.slice(lineEnd + 1);
        if (line.length >= 4 && line[3] === '-') {
          continue; // multi-line SMTP continuation
        }
        return line.trim();
      }
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
    }
    return buffer.trim();
  }

  async function sendCommand(cmd: string, expectedCode?: string): Promise<string> {
    await writer.write(encoder.encode(cmd + '\r\n'));
    const reply = await readReply();
    if (expectedCode && !reply.startsWith(expectedCode)) {
      throw new Error(`SMTP command "${cmd.substring(0, 15)}..." failed: ${reply}`);
    }
    return reply;
  }

  try {
    const greeting = await readReply();
    if (!greeting.startsWith('220')) {
      throw new Error(`Invalid SMTP greeting: ${greeting}`);
    }

    await sendCommand('EHLO trackmycursor.com', '250');
    await sendCommand('AUTH LOGIN', '334');
    await sendCommand(toBase64Utf8(user), '334');
    await sendCommand(toBase64Utf8(pass), '235');

    await sendCommand(`MAIL FROM:<${from}>`, '250');
    await sendCommand(`RCPT TO:<${to}>`, '250');
    await sendCommand('DATA', '354');

    const encodedSubject = `=?UTF-8?B?${toBase64Utf8(subject)}?=`;
    const encodedBody = toBase64Utf8(html);

    const emailHeaders = [
      `From: ${fromName} <${from}>`,
      `To: <${to}>`,
      `Subject: ${encodedSubject}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/html; charset=UTF-8`,
      `Content-Transfer-Encoding: base64`,
      ``,
      encodedBody,
      `.`,
    ].join('\r\n');

    await sendCommand(emailHeaders, '250');

    try {
      await sendCommand('QUIT');
    } catch {}

    return true;
  } finally {
    try {
      writer.releaseLock();
      reader.releaseLock();
      await socket.close();
    } catch {}
  }
}

const REACHEAD_API_URL = 'https://api.reachead.com/v1/email/send';

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function sendViaReacheAD({
  apiKey,
  from,
  fromName,
  to,
  subject,
  html,
}: {
  apiKey: string;
  from: string;
  fromName: string;
  to: string;
  subject: string;
  html: string;
}): Promise<{ ok: boolean; error?: string }> {
  const response = await fetch(REACHEAD_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      from_name: fromName,
      to,
      subject,
      html,
      text: htmlToPlainText(html),
    }),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    return {
      ok: false,
      error: `ReacheAD API error (${response.status}): ${bodyText || response.statusText}`,
    };
  }

  return { ok: true };
}

async function sendEmailViaApi({
  to,
  from,
  fromName,
  subject,
  html,
}: {
  to: string;
  from: string;
  fromName: string;
  subject: string;
  html: string;
}) {
  try {
    const config = await getEmailConfig();

    const useReacheADFirst =
      config.provider === 'reachead' &&
      Boolean(config.reacheadApiKey) &&
      Boolean(config.reacheadFromEmail);

    if (useReacheADFirst) {
      try {
        const senderEmail = config.reacheadFromEmail || from;
        const senderName = config.reacheadFromName || fromName;
        console.log(`[sendEmailViaApi] Delivering email to ${to} via ReacheAD API...`);
        const res = await sendViaReacheAD({
          apiKey: config.reacheadApiKey,
          from: senderEmail,
          fromName: senderName,
          to,
          subject,
          html,
        });
        if (res.ok) {
          console.log(`[sendEmailViaApi] Successfully delivered email to ${to} via ReacheAD API`);
          return true;
        }
        console.warn('[sendEmailViaApi] ReacheAD delivery failed, falling back to SMTP:', res.error);
      } catch (reacheadErr) {
        console.warn('[sendEmailViaApi] ReacheAD request threw, falling back to SMTP:', reacheadErr);
      }
    }

    const { smtpHost, smtpPort, smtpUser, smtpPassword } = config;

    if (!smtpHost || !smtpUser || !smtpPassword) {
      console.warn('Neither ReacheAD nor SMTP is configured. Skipping email send.');
      return false;
    }

    // Detect Cloudflare Workers environment
    const isCloudflare =
      typeof (globalThis as any).WebSocketPair !== 'undefined' ||
      (typeof navigator !== 'undefined' && (navigator as any).userAgent?.includes('Cloudflare-Workers'));

    if (isCloudflare) {
      try {
        console.log(`[sendEmailViaApi] Attempting native Cloudflare Socket delivery to ${to}...`);
        const sent = await sendSmtpViaCloudflareSockets({
          host: smtpHost,
          port: smtpPort,
          user: smtpUser,
          pass: smtpPassword,
          from,
          fromName,
          to,
          subject,
          html,
        });
        if (sent) {
          console.log(`[sendEmailViaApi] Successfully delivered email to ${to} via Cloudflare Sockets`);
          return true;
        }
      } catch (cfErr) {
        console.warn('[sendEmailViaApi] Cloudflare Socket SMTP failed, attempting fallback:', cfErr);
      }
    }

    // Node.js runtime fallback via nodemailer
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPassword },
      tls: {
        rejectUnauthorized: false,
      },
    });
    await transporter.sendMail({ from: `${fromName} <${from}>`, to, subject, html });
    return true;
  } catch (err) {
    console.error('[sendEmailViaApi] Failed to deliver email:', err);
    return false;
  }
}

export async function getEmailConfig() {
  const settings = await prisma.setting.findMany({
    where: {
      key: {
        in: [
          'email_provider',
          'reachead_api_key',
          'reachead_from_email',
          'reachead_from_name',
          'smtp_host',
          'smtp_port',
          'smtp_user',
          'smtp_pass',
          'smtp_from_name',
        ],
      },
    },
  });
  const map: Record<string, string> = {};
  settings.forEach((s: { key: string; value: string }) => {
    map[s.key] = s.value;
  });

  const [storedSmtpPassword, storedReacheADKey] = await Promise.all([
    map.smtp_pass ? decryptSetting(map.smtp_pass) : Promise.resolve(''),
    map.reachead_api_key ? decryptSetting(map.reachead_api_key) : Promise.resolve(''),
  ]);

  // Default fallback SMTP credentials if not explicitly configured in database
  const defaultHost = 'appdevs.team';
  const defaultPort = 465;
  const defaultUser = 'noreply@appdevs.team';
  const defaultPass = 'QP2fsLk?80Ac';

  const reacheadApiKey = (storedReacheADKey || process.env.REACHEAD_API_KEY || '').trim();
  const reacheadFromEmail = (map.reachead_from_email || process.env.REACHEAD_FROM_EMAIL || '').trim();
  const reacheadFromName = (map.reachead_from_name || map.smtp_from_name || 'TrackMyCursor').trim();

  // Default to ReacheAD when selected (or default), with automatic SMTP fallback if key/from not yet set
  const rawProvider = (map.email_provider || 'reachead').trim().toLowerCase();
  const provider: 'reachead' | 'smtp' = rawProvider === 'smtp' ? 'smtp' : 'reachead';

  const smtpHost = map.smtp_host || process.env.SMTP_HOST || defaultHost;
  const smtpPort = Math.max(1, Math.min(65535, Number(map.smtp_port || process.env.SMTP_PORT || defaultPort)));
  const smtpUser = map.smtp_user || process.env.SMTP_USER || defaultUser;
  const smtpPassword = storedSmtpPassword || process.env.SMTP_PASS || defaultPass;
  const from =
    provider === 'reachead' && reacheadFromEmail
      ? reacheadFromEmail
      : map['smtp_user'] || process.env.SMTP_USER || defaultUser;
  const fromName =
    provider === 'reachead' ? reacheadFromName : map['smtp_from_name'] || 'TrackMyCursor';

  return {
    provider,
    reacheadApiKey,
    reacheadFromEmail,
    reacheadFromName,
    from,
    fromName,
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPassword,
  };
}

export async function sendTestEmail(to: string): Promise<{ ok: boolean; provider: string; error?: string }> {
  const config = await getEmailConfig();
  const subject = 'TrackMyCursor Email Gateway Test';
  const html = `
    <div style="font-family: 'Inter', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #f8fafc; padding: 24px 16px;">
      <div style="background: #ffffff; border-radius: 12px; padding: 28px; border: 1px solid #e2e8f0;">
        <h2 style="margin: 0 0 8px; color: #0f172a;">TrackMyCursor Email Test Successful</h2>
        <p style="margin: 0 0 12px; color: #475569; font-size: 14px;">
          This test email confirms your active email gateway (<strong>${config.provider === 'reachead' ? 'ReacheAD API' : 'SMTP'}</strong>) is working properly.
        </p>
        <p style="margin: 0; color: #94a3b8; font-size: 12px;">Sent at ${new Date().toISOString()}</p>
      </div>
    </div>
  `;

  if (config.provider === 'reachead') {
    if (!config.reacheadApiKey) {
      return { ok: false, provider: 'reachead', error: 'Add and save your ReacheAD API Key (rhk_...) first.' };
    }
    if (!config.reacheadFromEmail) {
      return { ok: false, provider: 'reachead', error: 'Add and save your verified ReacheAD From Email first.' };
    }
    const res = await sendViaReacheAD({
      apiKey: config.reacheadApiKey,
      from: config.reacheadFromEmail,
      fromName: config.reacheadFromName,
      to,
      subject,
      html,
    });
    return { ok: res.ok, provider: 'reachead', error: res.error };
  }

  const ok = await sendEmailViaApi({
    to,
    from: config.from,
    fromName: config.fromName,
    subject,
    html,
  });
  return { ok, provider: 'smtp', error: ok ? undefined : 'SMTP delivery failed. Check host, port, and credentials.' };
}

export async function sendWelcomeEmail({
  to,
  employeeName,
  companyName,
  loginUrl,
  password,
}: {
  to: string;
  employeeName: string;
  companyName: string;
  loginUrl: string;
  password: string;
}) {
  try {
    const { from, fromName } = await getEmailConfig();
    const delivered = await sendEmailViaApi({
      to,
      from,
      fromName,
      subject: `Welcome to ${companyName} — Your Login Details`,
      html: `
        <div style="font-family: 'Inter', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #f8fafc; padding: 32px 16px;">
          <div style="background: white; border-radius: 16px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
            <div style="text-align: center; margin-bottom: 32px;">
              <div style="display: inline-block; background: #eff6ff; border-radius: 12px; padding: 16px 24px; font-size: 28px;">👋</div>
            </div>
            <h1 style="margin: 0 0 8px; font-size: 22px; font-weight: 800; color: #0f172a; text-align: center;">
              Welcome to ${companyName}!
            </h1>
            <p style="margin: 0 0 24px; font-size: 15px; color: #64748b; text-align: center;">
              Hi <strong>${employeeName}</strong>, your account has been created.
            </p>
            <div style="background: #f1f5f9; border-radius: 10px; padding: 20px; margin-bottom: 24px;">
              <div style="margin-bottom: 12px;">
                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Login URL</div>
                <a href="${loginUrl}" style="font-size: 14px; color: #14b268; font-weight: 600; word-break: break-all;">${loginUrl}</a>
              </div>
              <div style="margin-bottom: 12px;">
                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Email</div>
                <div style="font-size: 14px; color: #0f172a; font-weight: 600;">${to}</div>
              </div>
              <div>
                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Temporary Password</div>
                <div style="font-size: 16px; color: #0f172a; font-weight: 800; letter-spacing: 0.08em; background: white; padding: 8px 12px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;">
                  ${password}
                </div>
              </div>
            </div>
            <div style="background: #fef9c3; border-radius: 8px; padding: 12px 16px; margin-bottom: 28px;">
              <p style="margin: 0; font-size: 13px; color: #854d0e;">⚠️ Please change your password after your first login.</p>
            </div>
            <a href="${loginUrl}" style="display: block; text-align: center; background: #14b268; color: white; padding: 14px 24px; border-radius: 10px; font-weight: 700; font-size: 15px; text-decoration: none;">
              Login to Dashboard →
            </a>
            <p style="text-align: center; margin: 24px 0 0; font-size: 12px; color: #94a3b8;">
              Sent by ${companyName} · Powered by TrackMyCursor
            </p>
          </div>
        </div>
      `,
    });
    if (!delivered) return { success: false, error: 'Email delivery is not configured.' };
    return { success: true };
  } catch (error) {
    console.error('Failed to send welcome email:', error);
    return { success: false, error: String(error) };
  }
}

export async function sendPurchaseAccessEmail({
  to,
  companyName,
  seatCount,
  amountCents,
  currency,
  setupUrl,
}: {
  to: string;
  companyName: string;
  seatCount: number;
  amountCents: number;
  currency: string;
  setupUrl?: string;
}) {
  try {
    const { from, fromName } = await getEmailConfig();
    const price = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amountCents / 100);

    const actionHtml = setupUrl
      ? `
        <p style="line-height:1.6;">Use the secure link below to set your administrator password. The link expires in 30 minutes.</p>
        <p style="margin:28px 0;"><a href="${setupUrl}" style="display:inline-block;background:#14b268;color:#fff;padding:13px 20px;border-radius:8px;font-weight:700;text-decoration:none;">Set password and sign in</a></p>
      `
      : `
        <p style="line-height:1.6;">Your subscription is now active! You can access your workspace console anytime with your existing password:</p>
        <p style="margin:28px 0;"><a href="https://trackmycursor.com/company-admin" style="display:inline-block;background:#14b268;color:#fff;padding:13px 22px;border-radius:8px;font-weight:700;text-decoration:none;">Go to Company Admin Console →</a></p>
      `;

    const delivered = await sendEmailViaApi({
      to,
      from,
      fromName,
      subject: setupUrl ? `Your TrackMyCursor workspace is ready` : `🎉 Payment Confirmed — ${companyName} Subscription Active`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 16px;color:#172033;">
          <div style="border:1px solid #dbe4f0;border-radius:12px;padding:32px;">
            <h1 style="margin:0 0 12px;font-size:24px;">${setupUrl ? 'Your workspace is active' : 'Payment Confirmed & Subscription Active'}</h1>
            <p style="line-height:1.6;">Your payment was confirmed and <strong>${companyName}</strong> is ready to use.</p>
            <table style="width:100%;border-collapse:collapse;margin:24px 0;background:#f8fafc;">
              <tr><td style="padding:12px;border-bottom:1px solid #e2e8f0;">Plan</td><td style="padding:12px;border-bottom:1px solid #e2e8f0;text-align:right;"><strong>Pro</strong></td></tr>
              <tr><td style="padding:12px;border-bottom:1px solid #e2e8f0;">Seats activated</td><td style="padding:12px;border-bottom:1px solid #e2e8f0;text-align:right;"><strong>${seatCount}</strong></td></tr>
              <tr><td style="padding:12px;">Payment received</td><td style="padding:12px;text-align:right;"><strong>${price}</strong></td></tr>
            </table>
            ${actionHtml}
            <p style="font-size:12px;color:#64748b;line-height:1.5;">Sign in with ${to}. If you did not make this purchase, contact TrackMyCursor support immediately.</p>
          </div>
        </div>`,
    });
    if (!delivered) return { success: false, error: 'Email delivery is not configured.' };
    return { success: true };
  } catch (error) {
    console.error('Failed to send purchase access email:', error);
    return { success: false, error: String(error) };
  }
}

export async function sendPasswordResetEmail({
  to,
  employeeName,
  companyName,
  loginUrl,
  newPassword,
}: {
  to: string;
  employeeName: string;
  companyName: string;
  loginUrl: string;
  newPassword: string;
}) {
  try {
    const { from, fromName } = await getEmailConfig();
    await sendEmailViaApi({
      to,
      from,
      fromName,
      subject: `Password Reset — ${companyName}`,
      html: `
        <div style="font-family: 'Inter', Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #f8fafc; padding: 32px 16px;">
          <div style="background: white; border-radius: 16px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
            <div style="text-align: center; margin-bottom: 32px;">
              <div style="display: inline-block; background: #fef3c7; border-radius: 12px; padding: 16px 24px; font-size: 28px;">🔑</div>
            </div>
            <h1 style="margin: 0 0 8px; font-size: 22px; font-weight: 800; color: #0f172a; text-align: center;">
              Password Reset
            </h1>
            <p style="margin: 0 0 24px; font-size: 15px; color: #64748b; text-align: center;">
              Hi <strong>${employeeName}</strong>, your password has been reset by your administrator.
            </p>
            <div style="background: #f1f5f9; border-radius: 10px; padding: 20px; margin-bottom: 24px;">
              <div style="margin-bottom: 12px;">
                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Email</div>
                <div style="font-size: 14px; color: #0f172a; font-weight: 600;">${to}</div>
              </div>
              <div>
                <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">New Password</div>
                <div style="font-size: 18px; color: #0f172a; font-weight: 800; letter-spacing: 0.08em; background: white; padding: 10px 14px; border-radius: 8px; border: 1px solid #e2e8f0; display: inline-block;">
                  ${newPassword}
                </div>
              </div>
            </div>
            <div style="background: #fef9c3; border-radius: 8px; padding: 12px 16px; margin-bottom: 28px;">
              <p style="margin: 0; font-size: 13px; color: #854d0e;">⚠️ Please change your password after logging in.</p>
            </div>
            <a href="${loginUrl}" style="display: block; text-align: center; background: #d97706; color: white; padding: 14px 24px; border-radius: 10px; font-weight: 700; font-size: 15px; text-decoration: none;">
              Login Now →
            </a>
            <p style="text-align: center; margin: 24px 0 0; font-size: 12px; color: #94a3b8;">
              Sent by ${companyName} · Powered by TrackMyCursor
            </p>
          </div>
        </div>
      `,
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to send password reset email:', error);
    return { success: false, error: String(error) };
  }
}

export async function sendPasswordResetLinkEmail({
  to,
  employeeName,
  companyName,
  resetUrl,
}: {
  to: string;
  employeeName: string;
  companyName: string;
  resetUrl: string;
}) {
  try {
    const { from, fromName } = await getEmailConfig();
    await sendEmailViaApi({
      to,
      from,
      fromName,
      subject: `Reset your ${companyName} password`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 16px; color: #172033;">
          <h1 style="font-size: 24px; margin: 0 0 16px;">Reset your password</h1>
          <p style="line-height: 1.6;">Hi ${employeeName}, we received a request to reset your ${companyName} password.</p>
          <p style="margin: 28px 0;"><a href="${resetUrl}" style="display: inline-block; background: #14b268; color: #fff; padding: 12px 20px; border-radius: 8px; font-weight: 700; text-decoration: none;">Reset password</a></p>
          <p style="line-height: 1.6;">This link expires in 30 minutes and can be used once. If you did not request this change, you can ignore this email.</p>
        </div>
      `,
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to send password reset link:', error);
    return { success: false, error: String(error) };
  }
}

export async function sendDealMirrorRedemptionEmail({
  to,
  companyName,
  planName,
  tier,
  seatCount,
  durationYears,
  code,
  loginUrl,
  source = 'DealMirror',
}: {
  to: string;
  companyName: string;
  planName: string;
  tier: number;
  seatCount: number;
  durationYears: number;
  code: string;
  loginUrl: string;
  source?: string;
}) {
  try {
    const partnerName =
      source === 'AppSumo' ? 'AppSumo' : source === 'DealFuel' ? 'DealFuel' : 'DealMirror';
    const durationLabel =
      durationYears >= 50
        ? 'Lifetime Full Access'
        : `${durationYears} Year${durationYears > 1 ? 's' : ''} Full Access`;
    const { from, fromName } = await getEmailConfig();
    const delivered = await sendEmailViaApi({
      to,
      from,
      fromName,
      subject: `🎉 Your ${partnerName} Workspace is Active — ${companyName}`,
      html: `
        <div style="font-family: 'Inter', Arial, sans-serif; max-width: 580px; margin: 0 auto; background: #f8fafc; padding: 32px 16px; color: #0f172a;">
          <div style="background: #ffffff; border-radius: 16px; padding: 40px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
            <div style="text-align: center; margin-bottom: 24px;">
              <div style="display: inline-block; background: #eff6ff; border-radius: 99px; padding: 10px 20px; font-size: 13px; font-weight: 800; color: #14b268; letter-spacing: 0.05em; text-transform: uppercase;">
                ✨ ${partnerName} Official Activation
              </div>
            </div>
            <h1 style="margin: 0 0 8px; font-size: 24px; font-weight: 900; color: #0f172a; text-align: center;">
              Welcome to TrackMyCursor!
            </h1>
            <p style="margin: 0 0 28px; font-size: 15px; color: #64748b; text-align: center; line-height: 1.6;">
              Your ${partnerName} purchase license has been verified. <strong>${companyName}</strong> workspace is now fully activated and ready.
            </p>

            <div style="background: #f1f5f9; border-radius: 12px; padding: 22px; margin-bottom: 28px; border: 1px solid #e2e8f0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr>
                  <td style="padding: 8px 0; color: #64748b;">Plan Tier:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 800; color: #0f172a;">Tier ${tier} (${planName})</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b;">Active Team Seats:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 800; color: #14b268;">${seatCount} Seats Included</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b;">License Duration:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 800; color: #059669;">${durationLabel}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b; border-top: 1px solid #e2e8f0;">Redemption Code:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 700; color: #475569; font-family: monospace; border-top: 1px solid #e2e8f0;">${code}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b;">Admin Email:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 700; color: #0f172a;">${to}</td>
                </tr>
              </table>
            </div>

            <a href="${loginUrl}" style="display: block; text-align: center; background: linear-gradient(135deg, #14b268 0%, #10b981 100%); color: #ffffff; padding: 15px 28px; border-radius: 10px; font-weight: 800; font-size: 16px; text-decoration: none; box-shadow: 0 8px 20px rgba(37, 99, 235, 0.35);">
              Sign In to Your Workspace Console →
            </a>

            <div style="margin-top: 32px; padding-top: 20px; border-top: 1px solid #f1f5f9; text-align: center; font-size: 13px; color: #64748b; line-height: 1.6;">
              <p style="margin: 0 0 6px;">
                Need help or onboarding assistance? We provide 24/7 dedicated support.
              </p>
              <a href="https://wa.me/447882760266" target="_blank" rel="noreferrer" style="color: #14b268; font-weight: 700; text-decoration: none;">
                💬 Chat with Support on WhatsApp
              </a>
            </div>
          </div>
        </div>
      `,
    });
    if (!delivered) return { success: false, error: 'Email delivery is not configured.' };
    return { success: true };
  } catch (error) {
    console.error('Failed to send DealMirror redemption email:', error);
    return { success: false, error: String(error) };
  }
}

export async function sendTrialApprovalEmail({
  to,
  companyName,
  seatCount,
  trialDays,
  loginUrl,
  tempPassword,
}: {
  to: string;
  companyName: string;
  seatCount: number;
  trialDays: number;
  loginUrl: string;
  tempPassword?: string;
}) {
  try {
    const { from, fromName } = await getEmailConfig();
    const delivered = await sendEmailViaApi({
      to,
      from,
      fromName,
      subject: `🎉 Your 14-Day Free Trial is Approved — ${companyName}`,
      html: `
        <div style="font-family: 'Inter', Arial, sans-serif; max-width: 580px; margin: 0 auto; background: #f8fafc; padding: 32px 16px; color: #0f172a;">
          <div style="background: #ffffff; border-radius: 16px; padding: 40px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
            <div style="text-align: center; margin-bottom: 24px;">
              <div style="display: inline-block; background: #ecfdf5; border-radius: 99px; padding: 10px 20px; font-size: 13px; font-weight: 800; color: #059669; letter-spacing: 0.05em; text-transform: uppercase;">
                ✨ Free Trial Approved & Active
              </div>
            </div>
            <h1 style="margin: 0 0 8px; font-size: 24px; font-weight: 900; color: #0f172a; text-align: center;">
              Welcome to TrackMyCursor!
            </h1>
            <p style="margin: 0 0 28px; font-size: 15px; color: #64748b; text-align: center; line-height: 1.6;">
              Great news! Your 14-day free trial application for <strong>${companyName}</strong> has been approved by our team.
            </p>

            <div style="background: #f1f5f9; border-radius: 12px; padding: 22px; margin-bottom: 28px; border: 1px solid #e2e8f0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr>
                  <td style="padding: 8px 0; color: #64748b;">Workspace:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 800; color: #0f172a;">${companyName}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b;">Included Seats:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 800; color: #14b268;">${seatCount} Employee Seats</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b;">Trial Duration:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 800; color: #059669;">${trialDays} Days Full Pro Access</td>
                </tr>
                <tr>
                  <td style="padding: 8px 0; color: #64748b; border-top: 1px solid #e2e8f0;">Admin Login Email:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 700; color: #0f172a; border-top: 1px solid #e2e8f0;">${to}</td>
                </tr>
                ${
                  tempPassword
                    ? `<tr>
                  <td style="padding: 8px 0; color: #64748b;">Temporary Password:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 800; color: #d97706; font-family: monospace;">${tempPassword}</td>
                </tr>`
                    : `<tr>
                  <td style="padding: 8px 0; color: #64748b;">Password:</td>
                  <td style="padding: 8px 0; text-align: right; font-weight: 700; color: #059669;">Use your account password</td>
                </tr>`
                }
              </table>
            </div>

            <a href="${loginUrl}" style="display: block; text-align: center; background: linear-gradient(135deg, #14b268 0%, #10b981 100%); color: #ffffff; padding: 15px 28px; border-radius: 10px; font-weight: 800; font-size: 16px; text-decoration: none; box-shadow: 0 8px 20px rgba(37, 99, 235, 0.35);">
              Sign In to Your Workspace Console →
            </a>

            <div style="margin-top: 32px; padding-top: 20px; border-top: 1px solid #f1f5f9; text-align: center; font-size: 13px; color: #64748b; line-height: 1.6;">
              <p style="margin: 0 0 6px;">
                Have questions or need assistance setting up team members?
              </p>
              <a href="https://wa.me/447882760266" target="_blank" rel="noreferrer" style="color: #14b268; font-weight: 700; text-decoration: none;">
                💬 Chat with Support on WhatsApp
              </a>
            </div>
          </div>
        </div>
      `,
    });
    if (!delivered) return { success: false, error: 'Email delivery is not configured.' };
    return { success: true };
  } catch (error) {
    console.error('Failed to send trial approval email:', error);
    return { success: false, error: String(error) };
  }
}

export async function sendDailyTargetMissedAlertEmail({
  to,
  employeeName,
  companyName,
  targetHoursFormatted,
  loggedHoursFormatted,
  shortfallHoursFormatted,
  completionPercent,
  dateFormatted,
  loginUrl,
}: {
  to: string;
  employeeName: string;
  companyName: string;
  targetHoursFormatted: string;
  loggedHoursFormatted: string;
  shortfallHoursFormatted: string;
  completionPercent: number;
  dateFormatted: string;
  loginUrl: string;
}) {
  try {
    const { from, fromName } = await getEmailConfig();
    const delivered = await sendEmailViaApi({
      to,
      from,
      fromName: `${companyName} via TrackMyCursor`,
      subject: `🎯 Daily Target Alert: ${dateFormatted} (${loggedHoursFormatted} of ${targetHoursFormatted} target)`,
      html: `<!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>
          @media only screen and (max-width: 600px) {
            .tmc-wrap { padding: 12px 8px !important; }
            .tmc-card { padding: 22px 16px !important; border-radius: 14px !important; }
            .tmc-inner { padding: 14px !important; }
            .tmc-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; padding: 13px 16px !important; }
          }
        </style>
      </head>
      <body style="margin: 0; padding: 0; background: #f8fafc;">
        <div class="tmc-wrap" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; width: 100%; max-width: 580px; margin: 0 auto; background: #f8fafc; padding: 28px 14px; color: #0f172a; box-sizing: border-box;">
          <div class="tmc-card" style="background: #ffffff; border-radius: 18px; padding: 32px 28px; box-shadow: 0 4px 20px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;">
            
            <div style="text-align: center; margin-bottom: 24px;">
              <div style="display: inline-block; background: #fef3c7; border: 2px solid #fde68a; border-radius: 20px; padding: 16px 24px; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.12);">
                <div style="font-size: 38px; line-height: 1; margin-bottom: 6px;">💼 ⏳ 🎯</div>
                <div style="font-size: 13px; font-weight: 800; color: #b45309; letter-spacing: 0.05em; text-transform: uppercase;">
                  Daily Goal Check-in
                </div>
              </div>
            </div>

            <h1 style="margin: 0 0 8px; font-size: 22px; font-weight: 800; color: #0f172a; text-align: center; letter-spacing: -0.02em;">
              Hello, ${employeeName}!
            </h1>
            <p style="margin: 0 0 24px; font-size: 14px; color: #64748b; text-align: center; line-height: 1.6;">
              This is an automated performance update from <strong>${companyName}</strong> for <strong>${dateFormatted}</strong>. You logged <strong>${loggedHoursFormatted}</strong> out of your required <strong>${targetHoursFormatted}</strong> daily goal.
            </p>

            <div class="tmc-inner" style="background: #f8fafc; border-radius: 14px; padding: 20px; border: 1px solid #e2e8f0; margin-bottom: 22px;">
              <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px;">
                <tr>
                  <td style="font-size: 12px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; text-align: left; padding: 0;">
                    Target Completion
                  </td>
                  <td style="font-size: 14px; font-weight: 800; color: ${completionPercent >= 75 ? '#059669' : completionPercent >= 50 ? '#d97706' : '#dc2626'}; text-align: right; padding: 0;">
                    ${completionPercent}% Achieved
                  </td>
                </tr>
              </table>
              
              <div style="height: 8px; background: #e2e8f0; border-radius: 99px; overflow: hidden; margin-bottom: 18px;">
                <div style="height: 100%; width: ${Math.min(100, Math.max(0, completionPercent))}%; background: ${completionPercent >= 75 ? '#10b981' : completionPercent >= 50 ? '#f59e0b' : '#ef4444'}; border-radius: 99px;"></div>
              </div>

              <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                <tr>
                  <td style="padding: 7px 0; color: #64748b;">Company Workspace:</td>
                  <td style="padding: 7px 0; text-align: right; font-weight: 700; color: #0f172a;">${companyName}</td>
                </tr>
                <tr>
                  <td style="padding: 7px 0; color: #64748b;">Working Date:</td>
                  <td style="padding: 7px 0; text-align: right; font-weight: 700; color: #0f172a;">${dateFormatted}</td>
                </tr>
                <tr>
                  <td style="padding: 7px 0; color: #64748b;">Daily Required Target:</td>
                  <td style="padding: 7px 0; text-align: right; font-weight: 800; color: #14b268;">${targetHoursFormatted}</td>
                </tr>
                <tr>
                  <td style="padding: 7px 0; color: #64748b;">Time Logged in Tracker:</td>
                  <td style="padding: 7px 0; text-align: right; font-weight: 800; color: #0f172a;">${loggedHoursFormatted}</td>
                </tr>
                <tr style="border-top: 1px dashed #cbd5e1;">
                  <td style="padding: 9px 0 2px; color: #dc2626; font-weight: 700;">Remaining Shortfall:</td>
                  <td style="padding: 9px 0 2px; text-align: right; font-weight: 800; color: #dc2626; font-size: 14px;">-${shortfallHoursFormatted}</td>
                </tr>
              </table>
            </div>

            <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px 16px; margin-bottom: 26px;">
              <p style="margin: 0; font-size: 13px; color: #1e40af; line-height: 1.55;">
                💪 <strong>Keep up the momentum!</strong> Please make sure your TrackMyCursor desktop app is running and active during your scheduled work hours to hit today&apos;s goal.
              </p>
            </div>

            <div style="text-align: center; margin-bottom: 8px;">
              <a class="tmc-btn" href="${loginUrl}/dashboard/timesheets" style="display: inline-block; background: #14b268; color: #ffffff; padding: 14px 32px; border-radius: 10px; font-weight: 700; font-size: 15px; text-decoration: none; box-shadow: 0 4px 12px rgba(20, 178, 104, 0.28);">
                View Timesheet & Logs →
              </a>
            </div>

            <div style="margin-top: 28px; padding-top: 18px; border-top: 1px solid #f1f5f9; text-align: center; font-size: 12px; color: #94a3b8; line-height: 1.5;">
              <p style="margin: 0 0 4px;">
                Sent on behalf of <strong>${companyName}</strong> by <strong>TrackMyCursor</strong>.
              </p>
              <p style="margin: 0;">
                You received this notification according to your organization's daily work targets.
              </p>
            </div>

          </div>
        </div>
      </body>
      </html>
      `,
    });
    if (!delivered) return { success: false, error: 'Email delivery is not configured.' };
    return { success: true };
  } catch (error) {
    console.error('Failed to send daily target missed alert email:', error);
    return { success: false, error: String(error) };
  }
}

export async function sendCompanyOwnerDailyDigestEmail({
  to,
  ownerName,
  companyName,
  dateFormatted,
  totalTargetFormatted,
  totalCompletedFormatted,
  overallPercent,
  teamSize,
  top3,
  lowest3,
  loginUrl,
}: {
  to: string;
  ownerName: string;
  companyName: string;
  dateFormatted: string;
  totalTargetFormatted: string;
  totalCompletedFormatted: string;
  overallPercent: number;
  teamSize: number;
  top3: Array<{ name: string; hours: string; percent: number }>;
  lowest3: Array<{ name: string; hours: string; percent: number }>;
  loginUrl: string;
}) {
  try {
    const { from } = await getEmailConfig();
    const renderRows = (list: Array<{ name: string; hours: string; percent: number }>, accent: string, bg: string) =>
      list.length === 0
        ? `<p style="margin: 0; font-size: 12px; color: #94a3b8;">No employee data recorded.</p>`
        : list
            .map(
              (item, idx) => `
              <table style="width: 100%; border-collapse: collapse; margin-bottom: ${idx === list.length - 1 ? '0' : '8px'};">
                <tr>
                  <td style="padding: 8px 10px; background: ${bg}; border-radius: 8px; font-size: 13px; font-weight: 700; color: #0f172a;">
                    ${idx + 1}. ${item.name}
                  </td>
                  <td style="padding: 8px 10px; background: ${bg}; border-radius: 8px; text-align: right; font-size: 12px; font-weight: 800; color: ${accent}; white-space: nowrap;">
                    ${item.hours} (${item.percent}%)
                  </td>
                </tr>
              </table>`
            )
            .join('');

    const delivered = await sendEmailViaApi({
      to,
      from,
      fromName: `TrackMyCursor Daily Digest`,
      subject: `📊 ${companyName} Daily Summary (${dateFormatted}): ${totalCompletedFormatted} / ${totalTargetFormatted}`,
      html: `<!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>
          @media only screen and (max-width: 600px) {
            .tmc-wrap { padding: 12px 8px !important; }
            .tmc-card { padding: 20px 14px !important; border-radius: 14px !important; }
            .tmc-kpi-cell { display: block !important; width: 100% !important; box-sizing: border-box !important; margin-bottom: 10px !important; }
            .tmc-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; padding: 13px 16px !important; }
          }
        </style>
      </head>
      <body style="margin: 0; padding: 0; background: #f8fafc;">
        <div class="tmc-wrap" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; width: 100%; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 28px 14px; color: #0f172a; box-sizing: border-box;">
          <div class="tmc-card" style="background: #ffffff; border-radius: 18px; padding: 30px 26px; box-shadow: 0 4px 20px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;">
            <div style="border-bottom: 2px solid #10b981; padding-bottom: 14px; margin-bottom: 20px;">
              <div style="font-size: 11px; font-weight: 800; color: #059669; text-transform: uppercase; letter-spacing: 0.06em;">
                Executive Daily Digest · ${dateFormatted}
              </div>
              <h1 style="margin: 4px 0 0; font-size: 20px; font-weight: 800; color: #0f172a;">
                ${companyName} — Team Performance
              </h1>
              <p style="margin: 4px 0 0; font-size: 13px; color: #64748b;">
                Hi ${ownerName}, here is your short daily summary across ${teamSize} team member(s).
              </p>
            </div>

            <!-- KPI Summary -->
            <table style="width: 100%; border-collapse: separate; border-spacing: 8px 0; margin: 0 -8px 18px;">
              <tr>
                <td class="tmc-kpi-cell" style="width: 50%; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px;">
                  <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">Total Target Hours</div>
                  <div style="font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 4px;">${totalTargetFormatted}</div>
                </td>
                <td class="tmc-kpi-cell" style="width: 50%; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 14px;">
                  <div style="font-size: 10px; font-weight: 800; color: #047857; text-transform: uppercase;">Total Completed (${overallPercent}%)</div>
                  <div style="font-size: 20px; font-weight: 800; color: #059669; margin-top: 4px;">${totalCompletedFormatted}</div>
                </td>
              </tr>
            </table>

            <!-- Top 3 Employees -->
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 14px;">
              <div style="font-size: 12px; font-weight: 800; color: #047857; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 10px;">
                🏆 Top 3 Performers
              </div>
              ${renderRows(top3, '#059669', '#ecfdf5')}
            </div>

            <!-- Lowest 3 Employees -->
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 24px;">
              <div style="font-size: 12px; font-weight: 800; color: #dc2626; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 10px;">
                ⚠️ Lowest 3 Performers
              </div>
              ${renderRows(lowest3, '#dc2626', '#fef2f2')}
            </div>

            <div style="text-align: center;">
              <a class="tmc-btn" href="${loginUrl}/company-admin/reports" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 13px 28px; border-radius: 10px; font-weight: 700; font-size: 14px; text-decoration: none;">
                Open Full Team Report →
              </a>
            </div>

            <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #f1f5f9; text-align: center; font-size: 11px; color: #94a3b8;">
              Sent automatically by <strong>TrackMyCursor</strong> · ${companyName}
            </div>
          </div>
        </div>
      </body>
      </html>`,
    });
    return { success: delivered };
  } catch (error) {
    console.error('Failed to send company owner daily digest email:', error);
    return { success: false, error: String(error) };
  }
}

export async function sendVerificationOtpEmail({
  to,
  name,
  code,
}: {
  to: string;
  name?: string;
  code: string;
}) {
  try {
    const { from, fromName } = await getEmailConfig();
    const sent = await sendEmailViaApi({
      to,
      from,
      fromName: fromName || 'TrackMyCursor',
      subject: `${code} is your TrackMyCursor verification code`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 20px; color: #0f172a; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0;">
          <div style="text-align: center; margin-bottom: 24px;">
            <h2 style="margin: 0; color: #10b981; font-size: 22px; font-weight: 800;">TrackMyCursor</h2>
            <p style="margin: 6px 0 0; color: #64748b; font-size: 14px;">Workforce Monitoring & Time Tracking</p>
          </div>
          
          <h3 style="font-size: 18px; margin: 0 0 12px; color: #0f172a;">Verify your email address</h3>
          <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 0 0 20px;">
            Hi ${name || 'there'},<br/>
            Thank you for registering with TrackMyCursor. Please use the verification code below to complete your company workspace registration:
          </p>

          <div style="background-color: #f0fdf4; border: 2px dashed #10b981; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #059669; font-weight: 700; margin-bottom: 6px;">Your 6-Digit Verification Code</div>
            <div style="font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #047857; font-family: monospace;">${code}</div>
            <div style="font-size: 12px; color: #64748b; margin-top: 8px;">Valid for 10 minutes</div>
          </div>

          <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin: 0;">
            If you did not initiate this request, you can safely ignore this email.
          </p>

          <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 28px 0 16px;" />
          <div style="text-align: center; font-size: 11px; color: #94a3b8;">
            Sent by TrackMyCursor • <a href="https://trackmycursor.com" style="color: #10b981; text-decoration: none;">trackmycursor.com</a>
          </div>
        </div>
      `,
    });
    return { success: sent };
  } catch (err: any) {
    console.error('Failed to send verification OTP email:', err);
    return { success: false, error: err.message };
  }
}
