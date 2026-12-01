import type { Metadata } from 'next';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthHeader } from '@/components/auth/auth-header';
import { getAuthI18n, getBrandPrefs } from '@/i18n/server';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Reset Password',
  description: 'Reset your TrackMyCursor account password.',
  path: '/forgot-password',
  noIndex: true,
});

export default async function ForgotPasswordPage() {
  const [i18n, prefs] = await Promise.all([getAuthI18n(), getBrandPrefs()]);
  const t = i18n.messages;
  return (
    <AuthShell prefs={prefs} i18n={i18n}>
      <AuthHeader title={t.forgot.title} subtitle={t.forgot.subtitle} />
      <ForgotPasswordForm />
    </AuthShell>
  );
}
