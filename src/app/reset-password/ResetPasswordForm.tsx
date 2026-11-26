'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthMessages } from '@/components/auth/auth-i18n';
import styles from '../auth.module.css';

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const m = useAuthMessages();
  const t = m.reset;
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const token = searchParams.get('token');
    if (!token) return setError(t.invalidLink);
    if (password.length < 8) return setError(t.tooShort);
    if (password !== confirmPassword) return setError(t.mismatch);
    setError(''); setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || t.failed);
      setIsComplete(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t.failed);
    } finally { setIsSubmitting(false); }
  };

  if (isComplete) return <div className={styles.form}><p className={styles.success} role="status">{t.done}</p><Link href="/login" className={styles.backLink}>{m.common.goToSignIn}</Link></div>;
  return <form className={styles.form} onSubmit={submit}><div className={styles.field}><label className={styles.label} htmlFor="password">{t.newPassword}</label><Input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required /></div><div className={styles.field}><label className={styles.label} htmlFor="confirmPassword">{t.confirmPassword}</label><Input id="confirmPassword" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required /></div>{error && <p className={styles.error} role="alert"><span aria-hidden="true">!</span>{error}</p>}<Button type="submit" disabled={isSubmitting} className={styles.submitBtn}>{isSubmitting ? t.updating : t.update}</Button></form>;
}
