import { Suspense } from 'react';
import { ResetPasswordForm } from './ResetPasswordForm';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthHeader } from '@/components/auth/auth-header';
import { getAuthI18n, getBrandPrefs } from '@/i18n/server';

export default async function ResetPasswordPage() {
  const [i18n, prefs] = await Promise.all([getAuthI18n(), getBrandPrefs()]);
  const t = i18n.messages;
  return (
    <AuthShell prefs={prefs} i18n={i18n}>
      <AuthHeader title={t.reset.title} subtitle={t.reset.subtitle} />
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
