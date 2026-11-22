'use client';

import React, { useState, useEffect } from 'react';
import styles from './premium-landing.module.css';

export function PricingForm() {
  const [employees, setEmployees] = useState(10);
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pricePerSeat, setPricePerSeat] = useState(1);
  const [checkoutMode, setCheckoutMode] = useState<'trial' | 'direct'>('trial');
  const [trialSubmitted, setTrialSubmitted] = useState<{
    companyName: string;
    email: string;
    whatsappNumber: string;
    seats: number;
    message: string;
  } | null>(null);

  useEffect(() => {
    fetch('/api/pricing')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.seatPriceDollars) {
          setPricePerSeat(data.seatPriceDollars);
        }
      })
      .catch(() => {});

    if (typeof window !== 'undefined') {
      const hash = window.location.hash.toLowerCase();
      const search = window.location.search.toLowerCase();
      if (hash.includes('direct') || search.includes('mode=direct')) {
        setCheckoutMode('direct');
      } else if (hash.includes('trial') || search.includes('mode=trial')) {
        setCheckoutMode('trial');
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (checkoutMode === 'trial') {
        const response = await fetch('/api/trials/request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyName,
            adminEmail: email,
            whatsappNumber,
            seatCount: employees,
          }),
        });
        const data = (await response.json()) as { success?: boolean; message?: string; error?: string };

        if (response.ok && data.success) {
          setTrialSubmitted({
            companyName,
            email,
            whatsappNumber,
            seats: employees,
            message: data.message || 'Trial request submitted successfully!',
          });
        } else {
          alert(data.error || 'Failed to submit free trial request.');
        }
        setIsLoading(false);
      } else {
        const response = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            employees,
            companyName,
            email,
            whatsappNumber,
            isTrial: false,
          }),
        });
        const data = (await response.json()) as { url?: string; error?: string };

        if (data.url) {
          window.location.href = data.url; // Redirect to Stripe Checkout
        } else {
          alert(data.error || 'Failed to start checkout');
          setIsLoading(false);
        }
      }
    } catch {
      alert('Network error. Please try again.');
      setIsLoading(false);
    }
  };

  const calculatedTotal = Math.max(1, employees) * pricePerSeat;
  const totalPriceFormatted = calculatedTotal % 1 === 0 ? String(calculatedTotal) : calculatedTotal.toFixed(2);
  const estimatedLegacyPrice = Math.max(1, employees) * 10;
  const estimatedSavings = estimatedLegacyPrice - calculatedTotal;

  return (
    <div className={styles.pricingSectionWrapper}>
      {/* Section Header */}
      <div className={styles.sectionHeader}>
        <span className={styles.kicker}>FLEXIBLE &amp; TRANSPARENT PRICING</span>
        <h2>Calculate Your Workspace Plan</h2>
        <p>
          Pay only for active seats. Just <strong>${pricePerSeat} per team member / month</strong> flat with zero hidden setup fees.
        </p>
      </div>

      <div className={styles.pricingSplitGrid}>
        {/* Left Column: Interactive Workspace Configurator */}
        <div className={styles.pricingConfigCard}>
          {/* Mode Switcher */}
          <div className={styles.pricingModeToggle}>
            <button
              type="button"
              onClick={() => setCheckoutMode('trial')}
              className={`${styles.pricingModeBtn} ${checkoutMode === 'trial' ? styles.pricingModeBtnActive : ''}`}
            >
              <span className={styles.modeIcon}>🎁</span>
              <div>
                <div className={styles.modeTitle}>14-Day Free Trial</div>
                <div className={styles.modeSubtitle}>$0.00 Today • 100% Risk Free</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setCheckoutMode('direct')}
              className={`${styles.pricingModeBtn} ${checkoutMode === 'direct' ? styles.pricingModeBtnActive : ''}`}
            >
              <span className={styles.modeIcon}>⚡</span>
              <div>
                <div className={styles.modeTitle}>Direct Subscription</div>
                <div className={styles.modeSubtitle}>Instant Workspace Activation</div>
              </div>
            </button>
          </div>

          {/* Team Size Slider & Stepper */}
          <div className={styles.pricingSliderBox}>
            <div className={styles.pricingSliderHeader}>
              <span className={styles.pricingFieldLabel}>Team Size:</span>
              <div className={styles.pricingStepperGroup}>
                <button
                  type="button"
                  onClick={() => setEmployees(Math.max(1, employees - 1))}
                  className={styles.stepperBtn}
                  title="Decrease seats"
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  value={employees}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setEmployees(isNaN(val) ? 1 : Math.max(1, Math.min(1000, val)));
                  }}
                  className={styles.stepperInput}
                />
                <button
                  type="button"
                  onClick={() => setEmployees(Math.min(1000, employees + 1))}
                  className={styles.stepperBtn}
                  title="Increase seats"
                >
                  +
                </button>
                <span className={styles.stepperUnit}>{employees === 1 ? 'Seat' : 'Seats'}</span>
              </div>
            </div>

            <input
              type="range"
              min="1"
              max="250"
              value={employees}
              onChange={(e) => setEmployees(parseInt(e.target.value, 10))}
              className={styles.pricingRangeSlider}
            />

            {/* Quick select pills */}
            <div className={styles.pricingPresetPills}>
              {[5, 10, 25, 50, 100, 250].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setEmployees(count)}
                  className={`${styles.presetPill} ${employees === count ? styles.presetPillActive : ''}`}
                >
                  {count} Seats
                </button>
              ))}
            </div>
          </div>

          {/* Form Fields or Success State */}
          {trialSubmitted ? (
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '2rem', textAlign: 'center', marginTop: '1.5rem' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#ecfdf5', color: '#059669', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '32px', marginBottom: '1rem', border: '1px solid #a7f3d0' }}>
                ✓
              </div>
              <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: '0 0 8px 0' }}>
                Free Trial Request Submitted!
              </h3>
              <p style={{ color: '#475569', fontSize: '0.925rem', lineHeight: '1.6', margin: '0 0 1.25rem 0' }}>
                Thank you! Your 14-day free trial application for <strong>{trialSubmitted.companyName}</strong> ({trialSubmitted.seats} Team Seats) is now in our admin review queue.
              </p>

              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem', textAlign: 'left', marginBottom: '1.25rem', fontSize: '0.875rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: '#64748b' }}>Admin Email:</span>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>{trialSubmitted.email}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>WhatsApp:</span>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>{trialSubmitted.whatsappNumber}</span>
                </div>
              </div>

              <p style={{ color: '#64748b', fontSize: '0.825rem', lineHeight: '1.5', marginBottom: '1.5rem' }}>
                Our team will review your application and reach out to you directly on WhatsApp / Email within a few hours to activate your workspace credentials.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <a
                  href={`https://wa.me/447882760266?text=${encodeURIComponent(
                    `Hi TrackMyCursor Support! I just submitted a 14-day free trial request for "${trialSubmitted.companyName}". My email is ${trialSubmitted.email}. Please approve my workspace.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    background: '#22c55e',
                    color: '#ffffff',
                    padding: '12px 20px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    textDecoration: 'none',
                    boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)',
                    fontSize: '0.9rem',
                  }}
                >
                  💬 Fast-Track Approval via WhatsApp →
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setTrialSubmitted(null);
                    setCompanyName('');
                    setEmail('');
                    setWhatsappNumber('');
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#64748b',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Submit another request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className={styles.pricingFormFields}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  Company or Workspace Name
                </label>
                <div className={styles.inputWrapper}>
                  <span className={styles.inputIcon}>🏢</span>
                  <input
                    type="text"
                    placeholder="e.g. Acme Studio or Engineering Team"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                    className={styles.formInput}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  Admin Work Email
                </label>
                <div className={styles.inputWrapper}>
                  <span className={styles.inputIcon}>✉️</span>
                  <input
                    type="email"
                    placeholder="admin@yourcompany.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className={styles.formInput}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>
                  WhatsApp Number (with Country Code)
                </label>
                <div className={styles.inputWrapper}>
                  <span className={styles.inputIcon}>💬</span>
                  <input
                    type="tel"
                    placeholder="e.g. +1 555 123 4567 or +880 17..."
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    required
                    className={styles.formInput}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className={styles.pricingSubmitBtn}
              >
                {isLoading ? (
                  checkoutMode === 'trial' ? 'Submitting Application...' : 'Redirecting to Checkout...'
                ) : checkoutMode === 'trial' ? (
                  '🚀 Submit 14-Day Free Trial Request →'
                ) : (
                  `💳 Subscribe for $${totalPriceFormatted}/mo & Launch →`
                )}
              </button>

              <div className={styles.pricingFormFooterNotes}>
                {checkoutMode === 'trial' ? (
                  <>
                    <span>🛡️ Manual verification required</span>
                    <span>•</span>
                    <span>Approved via WhatsApp / Email</span>
                  </>
                ) : (
                  <>
                    <span>🔒 256-Bit SSL Encrypted checkout via Stripe</span>
                    <span>•</span>
                    <span>Cancel or adjust seats anytime</span>
                  </>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Right Column: Live Executive Plan Summary Card */}
        <div className={styles.pricingSummaryCard}>
          <div>
            <div className={styles.summaryBadgeRow}>
              <span className={styles.planKicker}>CONFIGURED WORKSPACE PLAN</span>
              <span className={styles.planSeatsPill}>
                {employees} {employees === 1 ? 'Seat' : 'Seats'}
              </span>
            </div>

            {/* Dynamic Price Box */}
            <div className={styles.summaryPriceBox} style={{ marginTop: '1.25rem' }}>
              <div className={styles.summaryPriceRow}>
                <span className={styles.summaryPriceNumber}>
                  {checkoutMode === 'trial' ? '$0' : `$${totalPriceFormatted}`}
                </span>
                <div className={styles.summaryPriceDetails}>
                  <span className={styles.summaryDueTag}>
                    {checkoutMode === 'trial' ? 'Due Today (14-Day Trial)' : '/ month flat'}
                  </span>
                  <span className={styles.summaryRateNote}>
                    ${pricePerSeat}/seat/mo • Transparent pricing
                  </span>
                </div>
              </div>
              {checkoutMode === 'trial' && (
                <div className={styles.trialBillingNote}>
                  Then <strong>${totalPriceFormatted}/month</strong> for {employees} seats after your 14-day trial ends. Cancel anytime.
                </div>
              )}
            </div>
          </div>

          {/* ROI / Savings Banner */}
          <div className={styles.savingsBanner}>
            <span className={styles.savingsIcon}>💡</span>
            <div className={styles.savingsText}>
              <strong>Save ~${estimatedSavings > 0 ? estimatedSavings : 90}/month:</strong> Legacy tools like Hubstaff &amp; TimeDoctor charge $7–$15/user for identical features.
            </div>
          </div>

          {/* Everything Included Checklist */}
          <div className={styles.includedSection}>
            <div className={styles.includedTitle}>EVERYTHING INCLUDED IN EVERY SEAT:</div>
            <div className={styles.includedGrid}>
              <div className={styles.includedItem}>
                <span className={styles.checkIcon}>✓</span>
                <span>Automatic multi-monitor dual screen panoramic capture</span>
              </div>
              <div className={styles.includedItem}>
                <span className={styles.checkIcon}>✓</span>
                <span>Ultra-lightweight native Rust client (&lt;15MB RAM, 0% CPU)</span>
              </div>
              <div className={styles.includedItem}>
                <span className={styles.checkIcon}>✓</span>
                <span>Zero-keylogging privacy shield (no keystrokes or passwords)</span>
              </div>
              <div className={styles.includedItem}>
                <span className={styles.checkIcon}>✓</span>
                <span>100% offline time tracking &amp; seamless cloud sync</span>
              </div>
              <div className={styles.includedItem}>
                <span className={styles.checkIcon}>✓</span>
                <span>Smart auto-idle detection &amp; inactive time purge</span>
              </div>
              <div className={styles.includedItem}>
                <span className={styles.checkIcon}>✓</span>
                <span>1-Click verified timesheets &amp; CSV work report export</span>
              </div>
              <div className={styles.includedItem}>
                <span className={styles.checkIcon}>✓</span>
                <span>Silent background auto-updates with zero data loss</span>
              </div>
              <div className={styles.includedItem}>
                <span className={styles.checkIcon}>✓</span>
                <span>Dedicated personal dashboard for every team member</span>
              </div>
            </div>
          </div>

          {/* Priority Support Help Note */}
          <div className={styles.pricingHelpBox}>
            <span>Need custom seat sizing, annual PO, or VAT invoicing?</span>
            <a
              href="https://wa.me/447882760266"
              target="_blank"
              rel="noreferrer"
              className={styles.pricingHelpLink}
            >
              💬 Chat on WhatsApp →
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
