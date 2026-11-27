'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { useAuthMessages } from '@/components/auth/auth-i18n';
import {
  authField,
  authInput,
  authLabel,
  authLink,
  authOtpInput,
  authSubmit,
  authTextButton,
} from '@/components/auth/field-styles';
import { FormMessage } from '@/components/auth/form-message';
import { PasswordInput } from '@/components/auth/password-input';
import { VerifyNotice } from '@/components/auth/verify-notice';
import { cn } from '@/lib/utils';
import { format } from '@/i18n/messages';
import { interpolate } from '@/i18n/interpolate';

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
      <form className="grid gap-5" onSubmit={handleVerifyOtp}>
        <VerifyNotice title={t.signup.verifyTitle}>
          {interpolate(t.login.verifyBody, { email: <strong>{email}</strong> })}
        </VerifyNotice>

        <div className={authField}>
          <label className={cn(authLabel, 'text-center')} htmlFor="otpCode">
            {t.signup.codeLabel}
          </label>
          <input
            id="otpCode"
            type="text"
            inputMode="numeric"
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
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'login-error' : undefined}
            className={authOtpInput}
            required
          />
        </div>

        {!unverifiedData?.hasPassword && !password && (
          <div className={authField}>
            <label className={authLabel} htmlFor="newPassword">{t.login.setPassword}</label>
            <input
              id="newPassword"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t.login.setPasswordPlaceholder}
              className={authInput}
              required
            />
          </div>
        )}

        {error && <FormMessage tone="error" id="login-error">{error}</FormMessage>}

        <button type="submit" disabled={isLoading} className={authSubmit}>
          {isLoading ? t.signup.verifying : t.login.verifyLogin}
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setIsVerifying(false);
              setError('');
            }}
            className={authTextButton}
          >
            <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
            {t.common.backToSignIn}
          </button>

          <button
            type="button"
            onClick={handleResendOtp}
            disabled={resendCountdown > 0 || isResending}
            className={cn(authTextButton, resendCountdown <= 0 && 'text-mint-deep hover:text-mint-deep', 'tabular-nums')}
          >
            {resendCountdown > 0 ? format(t.signup.resendIn, { seconds: resendCountdown }) : t.signup.resend}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="grid gap-5" onSubmit={handleSubmit}>
      <div className={authField}>
        <label className={authLabel} htmlFor="email">{t.common.email}</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError('');
          }}
          placeholder={t.common.emailPlaceholder}
          dir="ltr"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'login-error' : undefined}
          className={authInput}
          required
        />
      </div>
      <div className={authField}>
        <div className="flex items-baseline justify-between gap-3">
          <label className={authLabel} htmlFor="password">{t.common.password}</label>
          <Link
            href="/forgot-password"
            className={cn(authLink, 'text-small')}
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
        </div>
        <PasswordInput
          id="password"
          visible={isPasswordVisible}
          onToggle={() => setIsPasswordVisible((visible) => !visible)}
          showLabel={t.common.showPassword}
          hideLabel={t.common.hidePassword}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError('');
          }}
          placeholder={t.common.passwordPlaceholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'login-error' : undefined}
          required
        />
      </div>
      {error && <FormMessage tone="error" id="login-error">{error}</FormMessage>}
      <button type="submit" disabled={isLoading} className={cn(authSubmit, 'mt-1')}>
        {isLoading ? t.login.signingIn : t.login.signIn}
        {!isLoading && (
          <ArrowUpRight
            aria-hidden
            className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 motion-reduce:transition-none"
          />
        )}
      </button>

      {!isNativeApp && (
        <>
          <p className="mt-3 border-t border-line pt-6 text-center text-small text-muted-foreground">
            {t.login.newCompany}{' '}
            <Link href="/signup" className={authLink}>
              {t.login.createAccount}
            </Link>
          </p>
          <div className="-mt-2 flex justify-center">
            <Link href="/" className={authTextButton}>
              {t.common.backHome}
            </Link>
          </div>
        </>
      )}
    </form>
  );
}
