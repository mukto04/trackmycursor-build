'use client';

import React, { useState, useEffect } from 'react';
import styles from './premium-landing.module.css';

export function PricingForm() {
  const [employees, setEmployees] = useState(10);
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pricePerSeat, setPricePerSeat] = useState(1);
  const [checkoutMode, setCheckoutMode] = useState<'trial' | 'direct'>('trial');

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
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employees,
          companyName,
          email,
          isTrial: checkoutMode === 'trial',
        }),
      });
      const data = (await response.json()) as { url?: string; error?: string };

      if (data.url) {
        window.location.href = data.url; // Redirect to Stripe Checkout
      } else {
        alert(data.error || 'Failed to start checkout');
        setIsLoading(false);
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

          {/* Form Fields */}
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

            <button
              type="submit"
              disabled={isLoading}
              className={styles.pricingSubmitBtn}
            >
              {isLoading ? (
                'Provisioning Workspace...'
              ) : checkoutMode === 'trial' ? (
                '🚀 Start 14-Day Free Trial ($0 Today) →'
              ) : (
                `💳 Subscribe for $${totalPriceFormatted}/mo & Launch →`
              )}
            </button>

            <div className={styles.pricingFormFooterNotes}>
              <span>🔒 256-Bit SSL Encrypted checkout via Stripe</span>
              <span>•</span>
              <span>Cancel or adjust seats anytime</span>
            </div>
          </form>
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
