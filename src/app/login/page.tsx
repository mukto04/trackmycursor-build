import React, { Suspense } from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { LoginForm } from './LoginForm';
import { AuthI18nProvider } from '@/components/auth/auth-i18n';
import { getAuthI18n } from '@/i18n/server';
import styles from '../auth.module.css';

export default async function LoginPage() {
  const i18n = await getAuthI18n();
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
    <AuthI18nProvider value={i18n}>
    <div className={styles.container} lang={i18n.locale} dir={i18n.dir}>
      <div className={styles.authCard}>
        <div className={styles.header}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <img
              src="/images/trackmycursor-logo.png"
              alt={t.common.logoAlt}
              style={{ height: '34px', maxWidth: '230px', width: 'auto', objectFit: 'contain', userSelect: 'none', pointerEvents: 'none' }}
            />
          </div>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        
        <Suspense fallback={<div>{t.common.loadingForm}</div>}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
    </AuthI18nProvider>
  );
}
