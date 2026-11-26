'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthMessages } from '@/components/auth/auth-i18n';
import styles from '../auth.module.css';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useAuthMessages();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isNativeApp, setIsNativeApp] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isNative = Boolean(
        (window as any).__TAURI__ ||
        (window as any).electronAPI ||
        navigator.userAgent.includes('TrackMyCursorNative') ||
        navigator.userAgent.includes('Electron') ||
        window.location.search.includes('isNative=true')
      );
      setIsNativeApp(isNative);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const cleanEmail = email.trim().toLowerCase();
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || t.login.invalid);
      } else {
        const data = (await res.json()) as { user?: { role?: string } };
        const callbackUrl = searchParams.get('callbackUrl');
        const role = data.user?.role;
        const roleHome = role === 'SUPERADMIN' ? '/superadmin/dashboard' : role === 'ADMIN' ? '/company-admin' : '/dashboard';
        const allowedCallback =
          callbackUrl &&
          callbackUrl.startsWith('/') &&
          !callbackUrl.startsWith('//') &&
          (
            (role === 'SUPERADMIN' && callbackUrl.startsWith('/superadmin')) ||
            (role === 'ADMIN' && callbackUrl.startsWith('/company-admin')) ||
            (role === 'EMPLOYEE' && (callbackUrl.startsWith('/dashboard') || callbackUrl.startsWith('/desktop') || callbackUrl.startsWith('/employee')))
          );

        const targetUrl = allowedCallback ? callbackUrl : roleHome;
        window.location.href = targetUrl;
      }
    } catch {
      setError(t.common.somethingWrong);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="email">{t.common.email}</label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError('');
          }}
          placeholder={t.common.emailPlaceholder}
          className={error ? styles.invalidInput : undefined}
          required
        />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="password">{t.common.password}</label>
        <div className={styles.passwordField}>
          <Input
            id="password"
            type={isPasswordVisible ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError('');
            }}
            placeholder={t.common.passwordPlaceholder}
            className={`${styles.passwordInput} ${error ? styles.invalidInput : ''}`}
            required
          />
          <button
            type="button"
            className={styles.passwordToggle}
            onClick={() => setIsPasswordVisible((visible) => !visible)}
            aria-label={isPasswordVisible ? t.common.hidePassword : t.common.showPassword}
            aria-pressed={isPasswordVisible}
            title={isPasswordVisible ? t.common.hidePassword : t.common.showPassword}
          >
            {isPasswordVisible ? (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="m3 3 18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M9.9 4.2A10.8 10.8 0 0 1 12 4c5.5 0 9.4 4.9 10 7.1a.9.9 0 0 1 0 .5 12 12 0 0 1-3 4.5M6.6 6.6A12 12 0 0 0 2 11.1a.9.9 0 0 0 0 .5C2.6 13.8 6.5 18 12 18c1 0 2-.2 2.9-.5" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
                <circle cx="12" cy="12" r="2.7" />
              </svg>
            )}
          </button>
        </div>
      </div>
      <Link
        href="/forgot-password"
        className={styles.forgotPassword}
        onClick={(e) => {
          if (typeof window !== 'undefined' && (window as any).__TAURI__) {
            e.preventDefault();
            const win = window as any;
            const url = `${window.location.origin}/forgot-password`;
            if (win.__TAURI__?.core) {
              win.__TAURI__.core.invoke('open_browser', { url }).catch(() => window.open(url, '_blank'));
            } else {
              window.open(url, '_blank');
            }
          }
        }}
      >
        {t.login.forgot}
      </Link>
      {error && (
        <p className={styles.error} role="alert">
          <span aria-hidden="true">!</span>
          {error}
        </p>
      )}
      <Button type="submit" disabled={isLoading} className={styles.submitBtn}>
        {isLoading ? t.login.signingIn : t.login.signIn}
      </Button>

      {!isNativeApp && (
        <>
          <div style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.875rem', color: '#64748b' }}>
            {t.login.newCompany}{' '}
            <Link
              href="/signup"
              style={{ color: '#10b981', fontWeight: 700, textDecoration: 'none' }}
              onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
              onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
            >
              {t.login.createAccount}
            </Link>
          </div>
          <div style={{ textAlign: 'center', marginTop: '0.65rem' }}>
            <Link
              href="/"
              className={styles.backLink}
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
              onMouseEnter={(e) => (e.currentTarget.style.color = '#10b981')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#64748b')}
            >
              {t.common.backHome}
            </Link>
          </div>
        </>
      )}
    </form>
  );
}
