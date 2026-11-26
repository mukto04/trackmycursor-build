'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthMessages } from '@/components/auth/auth-i18n';
import styles from '../auth.module.css';

export function ForgotPasswordForm() {
  const t = useAuthMessages();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
      });
      if (!response.ok) throw new Error('Request failed');
      setIsSubmitted(true);
    } catch {
      setError(t.forgot.error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return <form className={styles.form} onSubmit={submit}>
    {isSubmitted ? <p className={styles.success} role="status">{t.forgot.sent}</p> : <div className={styles.field}><label className={styles.label} htmlFor="email">{t.common.email}</label><Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t.common.emailPlaceholder} required /></div>}
    {error && <p className={styles.error} role="alert"><span aria-hidden="true">!</span>{error}</p>}
    {!isSubmitted && <Button type="submit" disabled={isSubmitting} className={styles.submitBtn}>{isSubmitting ? t.forgot.sending : t.forgot.send}</Button>}
    <Link href="/login" className={styles.backLink}>{t.common.backToSignIn}</Link>
  </form>;
}
