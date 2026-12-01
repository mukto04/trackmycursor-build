'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { getSuperadminUser } from '@/lib/superadmin';
import { encryptSetting } from '@/lib/secure-settings';
import { getStripeSecretKey, isStripeConfigured } from '@/lib/stripe-settings';
import { sendTestEmail } from '@/lib/email';

export async function getSettings() {
  const admin = await getSuperadminUser();
  if (!admin) return {};

  const settingsArray = await prisma.setting.findMany();
  const settings: Record<string, string | boolean> = {};
  for (const s of settingsArray) {
    if (['smtp_pass', 'reachead_api_key', 'stripe_secret_key', 'stripe_webhook_secret'].includes(s.key)) {
      settings[`${s.key}_configured`] = Boolean(s.value);
      continue;
    }
    settings[s.key] = s.value;
  }
  return settings;
}

export async function updateSetting(key: string, value: string) {
  try {
    const admin = await getSuperadminUser();
    if (!admin) return { success: false, error: 'Unauthorized' };

    const allowedKeys = [
      'login_title',
      'login_subtitle',
      'stripe_public_key',
      'stripe_secret_key',
      'stripe_webhook_secret',
      'email_provider',
      'reachead_api_key',
      'reachead_from_email',
      'reachead_from_name',
      'smtp_host',
      'smtp_port',
      'smtp_user',
      'smtp_pass',
      'smtp_from_name',
    ];
    if (!allowedKeys.includes(key)) return { success: false, error: 'Invalid setting' };

    const sensitiveKeys = ['smtp_pass', 'reachead_api_key', 'stripe_secret_key', 'stripe_webhook_secret'];
    if (sensitiveKeys.includes(key) && !value.trim()) return { success: true };
    const storedValue = sensitiveKeys.includes(key) ? await encryptSetting(value.trim()) : value;
    await prisma.setting.upsert({
      where: { key },
      update: { value: storedValue },
      create: { key, value: storedValue }
    });
    revalidatePath('/superadmin/settings');
    return { success: true };
  } catch (error) {
    console.error('Failed to update setting:', error);
    return { success: false, error: 'Internal error' };
  }
}

export async function updateMasterSecret(newPass: string, currentPass?: string) {
  try {
    const superAdmin = await getSuperadminUser();
    if (!superAdmin) return { success: false, error: 'Unauthorized' };
    if (!newPass || newPass.length < 8) return { success: false, error: 'Password must be at least 8 characters' };

    if (currentPass && currentPass.trim()) {
      const user = await prisma.user.findUnique({ where: { id: superAdmin.id } });
      if (user) {
        const matches = await bcrypt.compare(currentPass.trim(), user.password).catch(() => false);
        if (!matches) {
          return { success: false, error: 'Current password is incorrect.' };
        }
      }
    }

    const hashedPassword = await bcrypt.hash(newPass, 10);
    await prisma.user.update({
      where: { id: superAdmin.id },
      data: { password: hashedPassword }
    });

    return { success: true };
  } catch (error) {
    console.error('Failed to update master secret:', error);
    return { success: false, error: 'Internal error' };
  }
}

export async function testStripeConfiguration() {
  try {
    const admin = await getSuperadminUser();
    if (!admin) return { success: false, error: 'Unauthorized' };

    const [secretKey, publicKeySetting] = await Promise.all([
      getStripeSecretKey(),
      prisma.setting.findUnique({ where: { key: 'stripe_public_key' }, select: { value: true } }),
    ]);
    if (!isStripeConfigured(secretKey)) return { success: false, error: 'Add and save a Stripe secret key first.' };

    const mode = secretKey.startsWith('sk_live_') ? 'live' : secretKey.startsWith('sk_test_') ? 'test' : 'unknown';
    const publicKey = publicKeySetting?.value || '';
    if (mode !== 'unknown' && publicKey && !publicKey.startsWith(`pk_${mode}_`)) {
      return { success: false, error: 'Publishable and secret keys are from different Stripe modes.' };
    }

    const response = await fetch('https://api.stripe.com/v1/account', {
      headers: { Authorization: `Bearer ${secretKey}` },
      cache: 'no-store',
    });
    const result = await response.json() as { charges_enabled?: boolean; details_submitted?: boolean; error?: { message?: string } };
    if (!response.ok) return { success: false, error: result.error?.message || 'Stripe rejected this key.' };

    return {
      success: true,
      mode,
      chargesEnabled: Boolean(result.charges_enabled),
      detailsSubmitted: Boolean(result.details_submitted),
    };
  } catch (error) {
    console.error('Stripe configuration test failed:', error);
    return { success: false, error: 'Unable to reach Stripe. Check the server network connection and try again.' };
  }
}

export async function testEmailConfiguration(toEmail: string) {
  try {
    const admin = await getSuperadminUser();
    if (!admin) return { success: false, error: 'Unauthorized' };

    const cleanTo = (toEmail || '').trim();
    if (!cleanTo || !cleanTo.includes('@')) {
      return { success: false, error: 'Enter a valid recipient email address for the test.' };
    }

    const result = await sendTestEmail(cleanTo);
    if (!result.ok) {
      return {
        success: false,
        provider: result.provider,
        error: result.error || 'Failed to send test email.',
      };
    }

    return {
      success: true,
      provider: result.provider,
      message: `Test email sent to ${cleanTo} via ${result.provider === 'reachead' ? 'ReacheAD API' : 'SMTP'}!`,
    };
  } catch (error) {
    console.error('Email gateway test failed:', error);
    return { success: false, error: 'Unexpected error testing email gateway.' };
  }
}
