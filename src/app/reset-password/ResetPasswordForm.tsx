'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { useAuthMessages } from '@/components/auth/auth-i18n';
import { authField, authInput, authLabel, authSubmit } from '@/components/auth/field-styles';
import { FormMessage } from '@/components/auth/form-message';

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

  if (isComplete) {
    return (
      <div className="grid gap-5">
        <FormMessage tone="success">{t.done}</FormMessage>
        <Link href="/login" className={authSubmit}>
          {m.common.goToSignIn}
          <ArrowUpRight aria-hidden className="size-4 rtl:-scale-x-100" />
        </Link>
      </div>
    );
  }
  return (
    <form className="grid gap-5" onSubmit={submit}>
      <div className={authField}>
        <label className={authLabel} htmlFor="password">{t.newPassword}</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          aria-describedby={error ? 'reset-error' : undefined}
          className={authInput}
          required
        />
      </div>
      <div className={authField}>
        <label className={authLabel} htmlFor="confirmPassword">{t.confirmPassword}</label>
        <input
          id="confirmPassword"
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          autoComplete="new-password"
          aria-describedby={error ? 'reset-error' : undefined}
          className={authInput}
          required
        />
      </div>
      {error && <FormMessage tone="error" id="reset-error">{error}</FormMessage>}
      <button type="submit" disabled={isSubmitting} className={authSubmit}>
        {isSubmitting ? t.updating : t.update}
      </button>
    </form>
  );
}
