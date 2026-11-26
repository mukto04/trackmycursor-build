'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthMessages } from '@/components/auth/auth-i18n';
import { format } from '@/i18n/messages';
import { interpolate } from '@/i18n/interpolate';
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

  // Unverified user login verification state
  const [isVerifying, setIsVerifying] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [unverifiedData, setUnverifiedData] = useState<any>(null);
  const [resendCountdown, setResendCountdown] = useState(60);
  const [newPassword, setNewPassword] = useState('');
  const [isResending, setIsResending] = useState(false);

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

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (resendCountdown > 0 && isVerifying) {
      timer = setTimeout(() => setResendCountdown((c) => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendCountdown, isVerifying]);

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

      let data: any = null;
      try {
        data = await res.json();
      } catch {
        // Fallback when response is non-JSON
      }

      if (!res.ok) {
        setError(data?.error || t.login.invalid);
      } else if (data?.unverified) {
        setIsVerifying(true);
        setUnverifiedData(data);
        setResendCountdown(60);
        setError('');
      } else {
        const callbackUrl = searchParams.get('callbackUrl');
        const role = data?.user?.role;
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
      setError(t.common.networkError);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || otpCode.trim().length !== 6) {
      setError(t.signup.errorOtpRequired);
      return;
    }
    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: password || newPassword,
          otpCode: otpCode.trim(),
          name: unverifiedData?.name,
          companyName: unverifiedData?.companyName,
          whatsappNumber: unverifiedData?.whatsappNumber,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || t.login.verifyFailed);
        setIsLoading(false);
        return;
      }

      window.location.href = data?.redirectTo || '/company-admin';
    } catch {
      setError(t.common.networkError);
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCountdown > 0 || isResending) return;
    setIsResending(true);
    setError('');
    try {
      const res = await fetch('/api/signup/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          isResend: true,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setResendCountdown(60);
      } else {
        setError(data?.error || t.signup.errorResendFailed);
      }
    } catch {
      setError(t.signup.errorResendNetwork);
    } finally {
      setIsResending(false);
    }
  };

  if (isVerifying) {
    return (
      <form className={styles.form} onSubmit={handleVerifyOtp}>
        <div
          style={{
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '10px',
            padding: '1rem',
            textAlign: 'center',
            marginBottom: '1rem',
          }}
        >
          <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>✉️</div>
          <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#166534' }}>{t.signup.verifyTitle}</div>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.82rem', color: '#4b5563', lineHeight: 1.4 }}>
            {interpolate(t.login.verifyBody, { email: <strong style={{ color: '#0f172a' }}>{email}</strong> })}
          </p>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="otpCode" style={{ textAlign: 'center', display: 'block' }}>
            {t.signup.codeLabel}
          </label>
          <Input
            id="otpCode"
            type="text"
            maxLength={6}
            autoFocus
            pattern="\d{6}"
            value={otpCode}
            onChange={(e) => {
              setOtpCode(e.target.value.replace(/\D/g, ''));
              if (error) setError('');
            }}
            placeholder="1 2 3 4 5 6"
            dir="ltr"
            style={{
              textAlign: 'center',
              fontSize: '1.4rem',
              letterSpacing: '0.35em',
              fontWeight: 800,
            }}
            required
          />
        </div>

        {!unverifiedData?.hasPassword && !password && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="newPassword">{t.login.setPassword}</label>
            <Input
              id="newPassword"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t.login.setPasswordPlaceholder}
              required
            />
          </div>
        )}

        {error && (
          <p className={styles.error} role="alert">
            <span aria-hidden="true">!</span>
            {error}
          </p>
        )}

        <Button type="submit" disabled={isLoading} className={styles.submitBtn}>
          {isLoading ? t.signup.verifying : t.login.verifyLogin}
        </Button>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.85rem', fontSize: '0.82rem' }}>
          <button
            type="button"
            onClick={() => {
              setIsVerifying(false);
              setError('');
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#64748b',
              cursor: 'pointer',
              fontWeight: 600,
              padding: 0,
            }}
          >
            ← {t.common.backToSignIn}
          </button>

          <button
            type="button"
            onClick={handleResendOtp}
            disabled={resendCountdown > 0 || isResending}
            style={{
              background: 'none',
              border: 'none',
              color: resendCountdown > 0 ? '#94a3b8' : '#10b981',
              cursor: resendCountdown > 0 ? 'default' : 'pointer',
              fontWeight: 600,
              padding: 0,
            }}
          >
            {resendCountdown > 0 ? format(t.signup.resendIn, { seconds: resendCountdown }) : t.signup.resend}
          </button>
        </div>
      </form>
    );
  }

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
