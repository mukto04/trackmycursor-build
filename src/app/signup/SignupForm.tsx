'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import styles from '../auth.module.css';

export function SignupForm() {
  const router = useRouter();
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
      setError('Please fill in all required fields.');
      return;
    }

    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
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
        setError(data.error || 'Failed to send verification code.');
        setLoading(false);
        return;
      }

      setStep('verify');
      setCountdown(60);
      setInfoMessage(data.message || `A 6-digit verification code has been sent to ${form.email}`);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Confirm OTP & Complete Registration
  const handleVerifyAndRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.otpCode || form.otpCode.trim().length !== 6) {
      setError('Please enter the 6-digit verification code.');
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
        setError(data.error || 'Failed to create account.');
        setLoading(false);
        return;
      }

      router.push(data.redirectTo || '/company-admin');
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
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
        setError(data.error || 'Failed to resend code.');
      } else {
        setCountdown(60);
        setInfoMessage('New verification code sent to your email.');
      }
    } catch {
      setError('Network error resending code.');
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
          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#166534' }}>Verify Your Email</div>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.82rem', color: '#4b5563', lineHeight: 1.4 }}>
            We sent a 6-digit code to <strong style={{ color: '#0f172a' }}>{form.email}</strong>. Enter it below to complete your registration.
          </p>
        </div>

        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.45rem', textAlign: 'center' }}>
            6-Digit Verification Code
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
          {loading ? 'Verifying...' : 'Verify & Create Workspace →'}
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
            ← Edit Details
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
            {countdown > 0 ? `Resend code in ${countdown}s` : 'Resend Code'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSendOtp}>
      <Input
        label="Company Name"
        type="text"
        placeholder="Acme Technologies"
        value={form.companyName}
        onChange={(e) => setForm({ ...form, companyName: e.target.value })}
        required
      />

      <Input
        label="Your Full Name"
        type="text"
        placeholder="John Doe"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        required
      />

      <Input
        label="Work Email Address"
        type="email"
        placeholder="admin@company.com"
        value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })}
        required
      />

      <Input
        label="WhatsApp Number (with country code)"
        type="tel"
        placeholder="+1 234 567 8900"
        value={form.whatsappNumber}
        onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
        required
      />

      <div style={{ position: 'relative' }}>
        <Input
          label="Password (min 8 characters)"
          type={showPassword ? 'text' : 'password'}
          placeholder="Create a strong password"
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
            right: '12px',
            top: '38px',
            background: 'none',
            border: 'none',
            color: '#64748b',
            cursor: 'pointer',
            padding: '4px',
            display: 'flex',
            alignItems: 'center',
          }}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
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
          Sign In & Verify Your Account →
        </Link>
      )}

      <Button type="submit" variant="primary" fullWidth size="lg" className={styles.submitBtn} disabled={loading || isAlreadyRegistered}>
        {loading ? 'Sending Verification Code...' : 'Verify Email & Continue →'}
      </Button>

      <div style={{ textAlign: 'center', marginTop: '0.5rem', fontSize: '0.78rem', color: '#94a3b8' }}>
        🔒 A 6-digit confirmation code will be sent to your email to verify ownership.
      </div>
    </form>
  );
}
