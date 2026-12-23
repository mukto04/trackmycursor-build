'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { getClientAttributionPayload, trackMetaBrowserEvent } from '@/lib/meta-client';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { useAuthMessages } from '@/components/auth/auth-i18n';
import { authField, authInput, authLabel, authOtpInput, authSubmit, authTextButton } from '@/components/auth/field-styles';
import { FormMessage } from '@/components/auth/form-message';
import { PasswordInput } from '@/components/auth/password-input';
import { VerifyNotice } from '@/components/auth/verify-notice';
import { WhatsAppPhoneInput } from '@/components/auth/whatsapp-phone-input';
import { cn } from '@/lib/utils';
import { format } from '@/i18n/messages';
import { interpolate } from '@/i18n/interpolate';

export function SignupForm() {
  const router = useRouter();
  const m = useAuthMessages();
  const t = m.signup;
  const [step, setStep] = useState<'details' | 'verify'>('details');
  const [form, setForm] = useState({
    companyName: '',
    name: '',
    email: '',
    whatsappNumber: '',
    password: '',
    otpCode: '',
  });
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [isAlreadyRegistered, setIsAlreadyRegistered] = useState(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  // Step 1: Send OTP Code
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (!form.companyName.trim() || !form.name.trim() || !form.email.trim() || !form.whatsappNumber.trim()) {
      setError(t.errorFillAll);
      return;
    }

    if (form.password.length < 8) {
      setError(t.errorPasswordLength);
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/signup/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email,
          name: form.name,
          companyName: form.companyName,
          whatsappNumber: form.whatsappNumber,
          password: form.password,
        }),
      });
      const data = (await res.json()) as { error?: string; message?: string; sent?: boolean; alreadyRegistered?: boolean };

      if (!res.ok) {
        if (data.alreadyRegistered || res.status === 409) {
          setIsAlreadyRegistered(true);
        }
        setError(data.error || t.errorSendFailed);
        setLoading(false);
        return;
      }

      setStep('verify');
      setCountdown(60);
      setInfoMessage(format(t.codeSent, { email: form.email }));
    } catch {
      setError(m.common.networkError);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Confirm OTP & Complete Registration
  const handleVerifyAndRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.otpCode || form.otpCode.trim().length !== 6) {
      setError(t.errorOtpRequired);
      return;
    }

    setLoading(true);

    try {
      const regEventId = `reg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const attribution = { ...getClientAttributionPayload(), eventId: regEventId };
      const response = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, attribution }),
      });
      const data = (await response.json()) as { error?: string; redirectTo?: string };

      if (!response.ok) {
        setError(data.error || t.errorCreateFailed);
        setLoading(false);
        return;
      }

      trackMetaBrowserEvent('CompleteRegistration', { content_name: 'TrackMyCursor Workspace' }, regEventId);
      router.push(data.redirectTo || '/company-admin');
      router.refresh();
    } catch {
      setError(m.common.networkError);
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || loading) return;
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/signup/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email,
          name: form.name,
          companyName: form.companyName,
          whatsappNumber: form.whatsappNumber,
          isResend: true,
        }),
      });
      const data = (await res.json()) as { error?: string; message?: string };

      if (!res.ok) {
        setError(data.error || t.errorResendFailed);
      } else {
        setCountdown(60);
        setInfoMessage(t.newCodeSent);
      }
    } catch {
      setError(t.errorResendNetwork);
    } finally {
      setLoading(false);
    }
  };

  if (step === 'verify') {
    return (
      <form className="grid gap-5" onSubmit={handleVerifyAndRegister}>
        <VerifyNotice title={t.verifyTitle}>
          {interpolate(t.verifyBody, { email: <strong>{form.email}</strong> })}
        </VerifyNotice>

        <div className={authField}>
          <label className={cn(authLabel, 'text-center')} htmlFor="signup-otp">
            {t.codeLabel}
          </label>
          <input
            id="signup-otp"
            type="text"
            inputMode="numeric"
            required
            maxLength={6}
            autoFocus
            pattern="\d{6}"
            value={form.otpCode}
            onChange={(e) => setForm({ ...form, otpCode: e.target.value.replace(/\D/g, '') })}
            placeholder="1 2 3 4 5 6"
            dir="ltr"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'signup-error' : undefined}
            className={authOtpInput}
          />
        </div>

        {error && <FormMessage tone="error" id="signup-error">{error}</FormMessage>}
        {infoMessage && !error && <FormMessage tone="info">{infoMessage}</FormMessage>}

        <button type="submit" className={authSubmit} disabled={loading || form.otpCode.length !== 6}>
          {loading ? t.verifying : t.verifyCreate}
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setStep('details');
              setError('');
            }}
            className={authTextButton}
          >
            <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
            {t.editDetails}
          </button>

          <button
            type="button"
            onClick={handleResendOtp}
            disabled={countdown > 0 || loading}
            className={cn(authTextButton, countdown <= 0 && 'text-mint-deep hover:text-mint-deep', 'tabular-nums')}
          >
            {countdown > 0 ? format(t.resendIn, { seconds: countdown }) : t.resend}
          </button>
        </div>
      </form>
    );
  }

  const describedBy = error ? 'signup-error' : undefined;

  return (
    <form className="grid gap-4" onSubmit={handleSendOtp}>
      <div className={authField}>
        <label className={authLabel} htmlFor="signup-company">{t.companyName}</label>
        <input
          id="signup-company"
          type="text"
          placeholder={t.companyPlaceholder}
          value={form.companyName}
          onChange={(e) => setForm({ ...form, companyName: e.target.value })}
          aria-describedby={describedBy}
          className={authInput}
          required
        />
      </div>

      <div className={authField}>
        <label className={authLabel} htmlFor="signup-name">{t.fullName}</label>
        <input
          id="signup-name"
          type="text"
          placeholder={t.fullNamePlaceholder}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          aria-describedby={describedBy}
          className={authInput}
          required
        />
      </div>

      <div className={authField}>
        <label className={authLabel} htmlFor="signup-email">{t.workEmail}</label>
        <input
          id="signup-email"
          type="email"
          placeholder={t.workEmailPlaceholder}
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          dir="ltr"
          aria-describedby={describedBy}
          className={authInput}
          required
        />
      </div>

      <div className={authField}>
        <label className={authLabel} htmlFor="signup-whatsapp">{t.whatsapp}</label>
        <WhatsAppPhoneInput
          id="signup-whatsapp"
          value={form.whatsappNumber}
          onChange={(full) => setForm({ ...form, whatsappNumber: full })}
          ariaDescribedBy={describedBy}
          placeholder="234 567 8900"
          required
        />
      </div>

      <div className={authField}>
        <label className={authLabel} htmlFor="signup-password">{t.password}</label>
        <PasswordInput
          id="signup-password"
          visible={showPassword}
          onToggle={() => setShowPassword(!showPassword)}
          showLabel={m.common.showPassword}
          hideLabel={m.common.hidePassword}
          placeholder={t.passwordPlaceholder}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          minLength={8}
          aria-describedby={describedBy}
          required
        />
      </div>

      {error && <FormMessage tone="error" id="signup-error">{error}</FormMessage>}

      {isAlreadyRegistered && (
        <Link
          href="/login"
          className="surface-ink flex h-12 items-center justify-center gap-2 rounded-box bg-ink px-6 font-display text-body font-bold text-white transition-colors duration-150 hover:bg-ink/90"
        >
          {t.signInVerify}
          <ArrowUpRight aria-hidden className="size-4 text-primary rtl:-scale-x-100" />
        </Link>
      )}

      <button type="submit" className={cn(authSubmit, 'mt-1')} disabled={loading || isAlreadyRegistered}>
        {loading ? t.sending : t.verifyContinue}
      </button>
    </form>
  );
}
