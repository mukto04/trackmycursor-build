import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { LoginForm } from './LoginForm';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthHeader } from '@/components/auth/auth-header';
import { getAuthI18n, getBrandPrefs } from '@/i18n/server';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Log in to TrackMyCursor',
  description:
    'Sign in to your TrackMyCursor company admin console or employee time tracking portal.',
  path: '/login',
});

export default async function LoginPage() {
  const [i18n, prefs] = await Promise.all([getAuthI18n(), getBrandPrefs()]);
  const t = i18n.messages;
  // Superadmin can override these in settings; otherwise use the translated defaults.
  let title = t.login.title;
  let subtitle = t.login.subtitle;

  try {
    const settings = await prisma.setting.findMany({
      where: { key: { in: ['login_title', 'login_subtitle'] } },
    });
    for (const s of settings) {
      if (s.key === 'login_title' && s.value.trim()) title = s.value.trim();
      if (s.key === 'login_subtitle' && s.value.trim()) subtitle = s.value.trim();
    }
  } catch {}

  return (
    <AuthShell prefs={prefs} i18n={i18n}>
      <AuthHeader title={title} subtitle={subtitle} />
      <Suspense fallback={<p className="text-small text-muted-foreground">{t.common.loadingForm}</p>}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
