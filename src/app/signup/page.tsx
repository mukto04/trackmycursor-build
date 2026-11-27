import React from 'react';
import Link from 'next/link';
import styles from '../auth.module.css';
import { SignupForm } from './SignupForm';
import { AuthI18nProvider } from '@/components/auth/auth-i18n';
import { getAuthI18n } from '@/i18n/server';

export default async function SignupPage() {
  const i18n = await getAuthI18n();
  const t = i18n.messages;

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
          <h1 className={styles.title}>{t.signup.title}</h1>
          <p className={styles.subtitle}>
            {t.signup.subtitle}
          </p>
        </div>
        
        <SignupForm />
        <div className={styles.footer} style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.875rem', color: '#64748b' }}>
          {t.signup.haveAccount}{' '}
          <Link href="/login" className={styles.link} style={{ color: '#10b981', fontWeight: 600, textDecoration: 'none' }}>
            {t.signup.login}
          </Link>
        </div>
        <div style={{ textAlign: 'center', marginTop: '0.65rem', paddingBottom: '2rem' }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              color: '#64748b',
              fontWeight: 600,
              fontSize: '0.875rem',
              textDecoration: 'none',
              transition: 'color 0.15s ease',
            }}
          >
            {t.common.backHome}
          </Link>
        </div>
      </div>
    </div>
    </AuthI18nProvider>
  );
}
