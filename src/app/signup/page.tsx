import React from 'react';
import Link from 'next/link';
import { SignupForm } from './SignupForm';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthHeader } from '@/components/auth/auth-header';
import { authLink } from '@/components/auth/field-styles';
import { getAuthI18n, getBrandPrefs } from '@/i18n/server';

export default async function SignupPage() {
  const [i18n, prefs] = await Promise.all([getAuthI18n(), getBrandPrefs()]);
  const t = i18n.messages;

  return (
    <AuthShell prefs={prefs} i18n={i18n}>
      <AuthHeader title={t.signup.title} />
      <SignupForm />
      <p className="mt-6 text-center text-small text-muted-foreground">
        {t.signup.haveAccount}{' '}
        <Link href="/login" className={authLink}>
          {t.signup.login}
        </Link>
      </p>
    </AuthShell>
  );
}
