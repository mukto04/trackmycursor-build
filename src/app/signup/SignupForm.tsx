'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthMessages } from '@/components/auth/auth-i18n';
import { format } from '@/i18n/messages';
import { interpolate } from '@/i18n/interpolate';
import styles from '../auth.module.css';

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
      const response = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as { error?: string; redirectTo?: string };

      if (!response.ok) {
        setError(data.error || t.errorCreateFailed);
        setLoading(false);
        return;
      }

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
      <form className={styles.form} onSubmit={handleVerifyAndRegister}>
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
          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#166534' }}>{t.verifyTitle}</div>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.82rem', color: '#4b5563', lineHeight: 1.4 }}>
            {interpolate(t.verifyBody, { email: <strong style={{ color: '#0f172a' }}>{form.email}</strong> })}
          </p>
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.45rem', textAlign: 'center' }}>
            {t.codeLabel}
          </label>
          <input
            type="text"
            required
            maxLength={6}
            autoFocus
            pattern="\d{6}"
            value={form.otpCode}
            onChange={(e) => setForm({ ...form, otpCode: e.target.value.replace(/\D/g, '') })}
            placeholder="1 2 3 4 5 6"
            dir="ltr"
            style={{
              width: '100%',
              padding: '0.85rem',
              borderRadius: '10px',
              border: '2px solid #10b981',
              textAlign: 'center',
              fontSize: '1.5rem',
              fontWeight: 800,
              letterSpacing: '0.4em',
              fontFamily: 'monospace',
              outline: 'none',
              backgroundColor: '#f8fafc',
            }}
          />
        </div>

        {error && <p className={styles.error} style={{ textAlign: 'center' }}>{error}</p>}
        {infoMessage && !error && (
          <p style={{ fontSize: '0.8rem', color: '#059669', textAlign: 'center', margin: '0.25rem 0 0.75rem' }}>
            {infoMessage}
          </p>
        )}

        <Button type="submit" variant="primary" fullWidth size="lg" className={styles.submitBtn} disabled={loading || form.otpCode.length !== 6}>
          {loading ? t.verifying : t.verifyCreate}
        </Button>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', fontSize: '0.84rem' }}>
          <button
            type="button"
            onClick={() => {
              setStep('details');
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
            {t.editDetails}
          </button>

          <button
            type="button"
            onClick={handleResendOtp}
            disabled={countdown > 0 || loading}
            style={{
              background: 'none',
              border: 'none',
              color: countdown > 0 ? '#94a3b8' : '#10b981',
              cursor: countdown > 0 ? 'default' : 'pointer',
              fontWeight: 700,
              padding: 0,
            }}
          >
            {countdown > 0 ? format(t.resendIn, { seconds: countdown }) : t.resend}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSendOtp}>
      <Input
        label={t.companyName}
        type="text"
        placeholder={t.companyPlaceholder}
        value={form.companyName}
        onChange={(e) => setForm({ ...form, companyName: e.target.value })}
        required
      />

      <Input
        label={t.fullName}
        type="text"
        placeholder={t.fullNamePlaceholder}
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        required
      />

      <Input
        label={t.workEmail}
        type="email"
        placeholder={t.workEmailPlaceholder}
        value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })}
        required
      />

      <Input
        label={t.whatsapp}
        type="tel"
        placeholder={t.whatsappPlaceholder}
        value={form.whatsappNumber}
        onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
        required
      />

      <div style={{ position: 'relative' }}>
        <Input
          label={t.password}
          type={showPassword ? 'text' : 'password'}
          placeholder={t.passwordPlaceholder}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          minLength={8}
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          style={{
            position: 'absolute',
            insetInlineEnd: '12px',
            top: '38px',
            background: 'none',
            border: 'none',
            color: '#64748b',
            cursor: 'pointer',
            padding: '4px',
            display: 'flex',
            alignItems: 'center',
          }}
          aria-label={showPassword ? m.common.hidePassword : m.common.showPassword}
        >
          {showPassword ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
              <line x1="1" y1="1" x2="23" y2="23"/>
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          )}
        </button>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {isAlreadyRegistered && (
        <Link
          href="/login"
          style={{
            display: 'block',
            textAlign: 'center',
            backgroundColor: '#059669',
            color: '#ffffff',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            fontWeight: 700,
            textDecoration: 'none',
            fontSize: '0.9rem',
            marginBottom: '1rem',
            boxShadow: '0 4px 12px rgba(5, 150, 105, 0.3)',
          }}
        >
          {t.signInVerify}
        </Link>
      )}

      <Button type="submit" variant="primary" fullWidth size="lg" className={styles.submitBtn} disabled={loading || isAlreadyRegistered}>
        {loading ? t.sending : t.verifyContinue}
      </Button>

      <div style={{ textAlign: 'center', marginTop: '0.5rem', fontSize: '0.78rem', color: '#94a3b8' }}>
        {t.codeNotice}
      </div>
    </form>
  );
}
