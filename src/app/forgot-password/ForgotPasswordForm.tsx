'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useAuthMessages } from '@/components/auth/auth-i18n';
import { authField, authInput, authLabel, authSubmit, authTextButton } from '@/components/auth/field-styles';
import { FormMessage } from '@/components/auth/form-message';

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

  return (
    <form className="grid gap-5" onSubmit={submit}>
      {isSubmitted ? (
        <FormMessage tone="success">{t.forgot.sent}</FormMessage>
      ) : (
        <div className={authField}>
          <label className={authLabel} htmlFor="email">{t.common.email}</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t.common.emailPlaceholder}
            dir="ltr"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'forgot-error' : undefined}
            className={authInput}
            required
          />
        </div>
      )}
      {error && <FormMessage tone="error" id="forgot-error">{error}</FormMessage>}
      {!isSubmitted && (
        <button type="submit" disabled={isSubmitting} className={authSubmit}>
          {isSubmitting ? t.forgot.sending : t.forgot.send}
        </button>
      )}
      <div className="flex justify-center">
        <Link href="/login" className={authTextButton}>
          <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
          {t.common.backToSignIn}
        </Link>
      </div>
    </form>
  );
}
