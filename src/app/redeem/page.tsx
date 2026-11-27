'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import styles from './redeem.module.css';

interface VerifiedCodeInfo {
  code: string;
  tier: number;
  planName: string;
  priceUsd: number;
  seatCount: number;
  durationDays: number;
  durationYears: number;
  source?: string;
  isLifetime?: boolean;
}

interface RedemptionSuccessData {
  companyName: string;
  tier: number;
  planName: string;
  seats: number;
  durationYears: number;
  source?: string;
  isLifetime?: boolean;
  endDate: string;
  email: string;
  loginUrl: string;
}

export default function DealMirrorRedeemPage() {
  const [code, setCode] = useState('');
  const [partnerHint, setPartnerHint] = useState<'appsumo' | 'dealmirror' | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Live code verification state
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [verifiedInfo, setVerifiedInfo] = useState<VerifiedCodeInfo | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<RedemptionSuccessData | null>(null);

  // Read code & partner hint from URL if provided (e.g. ?partner=appsumo&code=AS1-XXXX-XXXX-XXXX)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlCode = params.get('code');
      const partner = (params.get('partner') || '').toLowerCase();
      if (partner === 'appsumo') setPartnerHint('appsumo');
      else if (partner === 'dealmirror') setPartnerHint('dealmirror');
      if (urlCode) {
        setCode(urlCode.toUpperCase().trim());
      }
    }
  }, []);

  const isAppSumoMode =
    verifiedInfo?.source === 'AppSumo' ||
    successData?.source === 'AppSumo' ||
    code.trim().toUpperCase().startsWith('AS') ||
    partnerHint === 'appsumo';
  const partnerLabel = isAppSumoMode ? 'AppSumo' : partnerHint === 'dealmirror' ? 'DealMirror' : 'DealMirror & AppSumo';

  // Debounced live validation of code
  useEffect(() => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 8) {
      setVerifiedInfo(null);
      setCodeError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsVerifyingCode(true);
      setCodeError(null);
      try {
        const res = await fetch(`/api/redeem?code=${encodeURIComponent(clean)}`);
        const data = await res.json();
        if (res.ok && data.valid) {
          setVerifiedInfo(data);
          setCodeError(null);
        } else {
          setVerifiedInfo(null);
          setCodeError(data.error || 'Invalid purchase code');
        }
      } catch {
        setCodeError('Could not verify code. Please check your network.');
      } finally {
        setIsVerifyingCode(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [code]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          companyName: companyName.trim(),
          email: email.trim().toLowerCase(),
          whatsappNumber: whatsappNumber.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessData(data);
      } else {
        setSubmitError(data.error || 'Failed to redeem license code. Please try again.');
      }
    } catch {
      setSubmitError('Network error while redeeming code. Please check your connection and retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.pageWrapper}>
      {/* Navigation Header */}
      <header className={styles.header}>
        <Link href="/" className={styles.brandLink}>
          <img src="/images/trackmycursor-logo.png" alt="TrackMyCursor" style={{ height: '34px', width: 'auto', objectFit: 'contain' }} />
        </Link>
        <div className={styles.headerActions}>
          <Link href="/" className={styles.headerLink}>
            ← Back to Home
          </Link>
          <Link href="/login" className={styles.headerLoginBtn}>
            Sign In
          </Link>
        </div>
      </header>

      {/* Main Container */}
      <main className={styles.mainContainer}>
        {/* Hero Section */}
        <div className={styles.heroHeader}>
          <div className={styles.partnerBadge}>
            <span>🤝</span>
            <span>Official {partnerLabel} Partner Redemption</span>
          </div>
          <h1>Redeem Your {partnerLabel} License</h1>
          <p>
            Enter your unique single-use {partnerLabel} license code below to instantly provision your dedicated workspace and unlock real-time workforce monitoring.
          </p>
        </div>

        {/* Success View OR Redemption Form */}
        {successData ? (
          <div className={styles.successCard}>
            <div className={styles.successIcon}>✓</div>
            <h2 className={styles.successTitle}>Workspace Successfully Activated!</h2>
            <p className={styles.successSubtitle}>
              Congratulations! Your {successData.source || partnerLabel} license has been verified and your workspace is fully live.
            </p>

            <div className={styles.successSummaryBox}>
              <div className={styles.successSummaryRow}>
                <span className={styles.successSummaryLabel}>Company Workspace:</span>
                <span className={styles.successSummaryValue}>{successData.companyName}</span>
              </div>
              <div className={styles.successSummaryRow}>
                <span className={styles.successSummaryLabel}>Activated Plan:</span>
                <span className={styles.successSummaryValue}>Tier {successData.tier} ({successData.planName})</span>
              </div>
              <div className={styles.successSummaryRow}>
                <span className={styles.successSummaryLabel}>Allotted Seats:</span>
                <span className={styles.successSummaryValue} style={{ color: '#2563eb' }}>
                  {successData.seats} Employee Seats
                </span>
              </div>
              <div className={styles.successSummaryRow}>
                <span className={styles.successSummaryLabel}>License Validity:</span>
                <span className={styles.successSummaryValue} style={{ color: '#059669' }}>
                  {successData.isLifetime
                    ? 'Lifetime Access (Never expires)'
                    : `${successData.durationYears} Year${successData.durationYears === 1 ? '' : 's'} (Valid until ${successData.endDate})`}
                </span>
              </div>
              <div className={styles.successSummaryRow}>
                <span className={styles.successSummaryLabel}>Admin Email:</span>
                <span className={styles.successSummaryValue}>{successData.email}</span>
              </div>
            </div>

            <div style={{ marginBottom: '1.5rem', fontSize: '0.86rem', color: '#64748b', lineHeight: 1.6 }}>
              <span>✉️</span> A welcome confirmation email with your workspace details has been dispatched to <strong>{successData.email}</strong>.
            </div>

            <Link href={successData.loginUrl} className={styles.loginCtaBtn}>
              Sign In to Your Workspace Dashboard →
            </Link>
          </div>
        ) : (
          <div className={styles.formCard}>
            <form onSubmit={handleSubmit} className={styles.formGrid}>
              {/* Purchase Code Input */}
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  <span>{isAppSumoMode ? 'AppSumo License Code' : 'Partner Purchase Code'}</span>
                  <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>
                    {isAppSumoMode ? 'e.g. AS1-XXXX-XXXX-XXXX' : 'e.g. DM1-XXXX or AS1-XXXX'}
                  </span>
                </label>
                <div className={styles.formInputWrapper}>
                  <span className={styles.inputIcon}>🎟️</span>
                  <input
                    type="text"
                    required
                    placeholder={isAppSumoMode ? 'Enter your AppSumo license code' : 'Enter your DealMirror or AppSumo code'}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className={`${styles.formInput} ${styles.codeInput}`}
                  />
                </div>

                {/* Live Code Verification Feedback */}
                {isVerifyingCode && (
                  <div className={`${styles.codeVerifyBox} ${styles.codeVerifyLoading}`}>
                    <span>⏳</span>
                    <span>Verifying license code...</span>
                  </div>
                )}

                {verifiedInfo && (
                  <div className={`${styles.codeVerifyBox} ${styles.codeVerifySuccess}`}>
                    <span>✓</span>
                    <span>
                      Verified ({verifiedInfo.source || 'Partner'}): <strong>Tier {verifiedInfo.tier}</strong> — {verifiedInfo.seatCount} Seats • {verifiedInfo.isLifetime ? 'Lifetime Access' : `${verifiedInfo.durationYears} Year(s) License`} (${verifiedInfo.priceUsd} Value)
                    </span>
                  </div>
                )}

                {codeError && (
                  <div className={`${styles.codeVerifyBox} ${styles.codeVerifyError}`}>
                    <span>✕</span>
                    <span>{codeError}</span>
                  </div>
                )}
              </div>

              {/* Company / Workspace Name */}
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  <span>Company or Team Workspace Name</span>
                </label>
                <div className={styles.formInputWrapper}>
                  <span className={styles.inputIcon}>🏢</span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Acme Studio or Global Dev Team"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className={styles.formInput}
                  />
                </div>
              </div>

              {/* Administrator Email */}
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  <span>Administrator Work Email</span>
                </label>
                <div className={styles.formInputWrapper}>
                  <span className={styles.inputIcon}>✉️</span>
                  <input
                    type="email"
                    required
                    placeholder="admin@yourcompany.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={styles.formInput}
                  />
                </div>
              </div>

              {/* WhatsApp Contact Number */}
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  <span>WhatsApp Contact Number (with Country Code)</span>
                  <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>
                    e.g. +1 555... or +880 17...
                  </span>
                </label>
                <div className={styles.formInputWrapper}>
                  <span className={styles.inputIcon}>💬</span>
                  <input
                    type="tel"
                    required
                    placeholder="+1 555 123 4567"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    className={styles.formInput}
                  />
                </div>
              </div>

              {/* Administrator Password */}
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  <span>Create Administrator Password</span>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {showPassword ? 'Hide Password' : 'Show Password'}
                  </button>
                </label>
                <div className={styles.formInputWrapper}>
                  <span className={styles.inputIcon}>🔒</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Min. 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={styles.formInput}
                  />
                </div>
              </div>

              {/* Error Banner */}
              {submitError && (
                <div className={`${styles.codeVerifyBox} ${styles.codeVerifyError}`} style={{ marginTop: '0.5rem' }}>
                  <span>⚠️</span>
                  <span>{submitError}</span>
                </div>
              )}

              {/* Submit Button */}
              <button type="submit" disabled={isSubmitting} className={styles.submitBtn}>
                {isSubmitting ? (
                  <>
                    <span>⏳</span> Provisioning Your Workspace...
                  </>
                ) : (
                  <>
                    <span>🚀</span> Redeem License &amp; Launch Workspace →
                  </>
                )}
              </button>

              <div className={styles.formFooterSecurity}>
                <span>🔒 Single-Use Atomic Lock</span>
                <span>•</span>
                <span>256-Bit SSL Encrypted</span>
                <span>•</span>
                <span>Instant Activation</span>
              </div>
            </form>
          </div>
        )}

        {/* 24/7 Dedicated Support Banner */}
        <div className={styles.supportBox}>
          <div className={styles.supportLeft}>
            <div className={styles.supportIcon}>💬</div>
            <div>
              <div className={styles.supportTitle}>Need Help with Your DealMirror License?</div>
              <div className={styles.supportDesc}>
                If your code appears invalid, has already been redeemed, or you need onboarding help, our engineering team is here 24/7.
              </div>
            </div>
          </div>
          <a
            href="https://wa.me/447882760266"
            target="_blank"
            rel="noreferrer"
            className={styles.whatsappBtn}
          >
            <span>💬</span> WhatsApp Support
          </a>
        </div>
      </main>
    </div>
  );
}
