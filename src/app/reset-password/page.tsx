import { Suspense } from 'react';
import { ResetPasswordForm } from './ResetPasswordForm';
import styles from '../auth.module.css';
import { AuthI18nProvider } from '@/components/auth/auth-i18n';
import { getAuthI18n } from '@/i18n/server';

export default async function ResetPasswordPage() {
  const i18n = await getAuthI18n();
  const t = i18n.messages;
  return <AuthI18nProvider value={i18n}><main className={styles.container} lang={i18n.locale} dir={i18n.dir}><section className={styles.authCard}><div className={styles.header}><img src="/images/trackmycursor-logo.png" alt={t.common.logoAlt} style={{ height: '40px', maxWidth: '250px', width: 'auto', objectFit: 'contain', marginBottom: '1.5rem' }} /><h1 className={styles.title}>{t.reset.title}</h1><p className={styles.subtitle}>{t.reset.subtitle}</p></div><Suspense fallback={null}><ResetPasswordForm /></Suspense></section></main></AuthI18nProvider>;
}
