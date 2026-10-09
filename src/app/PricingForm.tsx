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
      const data = await response.json() as { url?: string; error?: string };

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

  return (
    <div
      className={styles.pricingForm}
      style={{
        backgroundColor: '#ffffff',
        padding: '2.5rem',
        borderRadius: '20px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 20px 50px -15px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(15, 23, 42, 0.04)',
        maxWidth: '540px',
        margin: '0 auto',
        textAlign: 'left',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
        <div
          style={{
            display: 'inline-block',
            padding: '0.35rem 0.85rem',
            borderRadius: '99px',
            background: '#eff6ff',
            color: '#2563eb',
            fontSize: '0.75rem',
            fontWeight: 700,
            marginBottom: '0.75rem',
            letterSpacing: '0.04em',
          }}
        >
          SIMPLE & TRANSPARENT PRICING
        </div>
        <h3 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem', letterSpacing: '-0.02em' }}>
          Calculate Your Workspace Plan
        </h3>
        <p style={{ color: '#64748b', fontSize: '0.95rem', margin: 0 }}>
          Just <strong>${pricePerSeat} per team member / month</strong>. No hidden fees or contracts.
        </p>
      </div>

      {/* PLAN / TRIAL TOGGLE SWITCH */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.5rem',
          background: '#f1f5f9',
          padding: '0.35rem',
          borderRadius: '12px',
          marginBottom: '1.75rem',
        }}
      >
        <button
          type="button"
          onClick={() => setCheckoutMode('trial')}
          style={{
            padding: '0.65rem 0.75rem',
            borderRadius: '9px',
            border: 'none',
            background: checkoutMode === 'trial' ? '#ffffff' : 'transparent',
            color: checkoutMode === 'trial' ? '#2563eb' : '#64748b',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
            boxShadow: checkoutMode === 'trial' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
            transition: 'all 0.15s ease',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.15rem',
          }}
        >
          <span>🎁 14-Day Free Trial</span>
          <small style={{ fontSize: '0.7rem', opacity: 0.85, fontWeight: 600 }}>$0.00 Today</small>
        </button>

        <button
          type="button"
          onClick={() => setCheckoutMode('direct')}
          style={{
            padding: '0.65rem 0.75rem',
            borderRadius: '9px',
            border: 'none',
            background: checkoutMode === 'direct' ? '#ffffff' : 'transparent',
            color: checkoutMode === 'direct' ? '#0f172a' : '#64748b',
            fontWeight: 700,
            fontSize: '0.85rem',
            cursor: 'pointer',
            boxShadow: checkoutMode === 'direct' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
            transition: 'all 0.15s ease',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.15rem',
          }}
        >
          <span>⚡ Direct Subscription</span>
          <small style={{ fontSize: '0.7rem', opacity: 0.85, fontWeight: 600 }}>Instant Activation</small>
        </button>
      </div>

      <div
        style={{
          backgroundColor: '#f8fafc',
          borderRadius: '14px',
          padding: '1.5rem',
          border: '1px solid #e2e8f0',
          marginBottom: '1.75rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#334155' }}>Team Size:</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <input
              type="number"
              min="1"
              max="1000"
              value={employees}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                setEmployees(isNaN(val) ? 1 : Math.max(1, Math.min(1000, val)));
              }}
              style={{
                width: '76px',
                padding: '0.2rem 0.4rem',
                fontSize: '1.25rem',
                fontWeight: 800,
                color: '#2563eb',
                border: '1px solid #bfdbfe',
                borderRadius: '8px',
                textAlign: 'center',
                background: '#ffffff',
                outline: 'none',
              }}
            />
            <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#2563eb' }}>
              {employees === 1 ? 'Employee' : 'Employees'}
            </span>
          </div>
        </div>

        <input
          type="range"
          min="1"
          max="1000"
          value={employees}
          onChange={(e) => setEmployees(parseInt(e.target.value, 10))}
          style={{
            width: '100%',
            height: '8px',
            borderRadius: '99px',
            accentColor: '#2563eb',
            cursor: 'pointer',
            marginBottom: '1.25rem',
          }}
        />

        {/* Quick select pills */}
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          {[5, 10, 25, 50, 100, 250, 500, 1000].map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => setEmployees(count)}
              style={{
                padding: '0.3rem 0.65rem',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: employees === count ? '#2563eb' : '#cbd5e1',
                background: employees === count ? '#eff6ff' : '#ffffff',
                color: employees === count ? '#2563eb' : '#475569',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {count} Seats
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: '1.5rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
              {checkoutMode === 'trial' ? 'Amount Due Today' : 'Total Monthly Price'}
            </span>
            <span style={{ fontSize: '0.8rem', color: checkoutMode === 'trial' ? '#10b981' : '#2563eb', fontWeight: 600 }}>
              {checkoutMode === 'trial' ? '✓ 14-Day Free Trial Active' : '⚡ Billed Monthly'}
            </span>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.03em', lineHeight: 1 }}>
              {checkoutMode === 'trial' ? (
                <>
                  $0<span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 500 }}> today</span>
                </>
              ) : (
                <>
                  ${totalPriceFormatted}
                  <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 500 }}>/mo</span>
                </>
              )}
            </div>
            {checkoutMode === 'trial' && (
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.35rem' }}>
                Then ${totalPriceFormatted}/mo after 14 days
              </div>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
            Company or Organization Name
          </label>
          <input
            type="text"
            placeholder="e.g. Acme Studio"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '0.92rem',
              color: '#0f172a',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
            Admin Account Email
          </label>
          <input
            type="email"
            placeholder="admin@yourcompany.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '0.92rem',
              color: '#0f172a',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>

        {/* Feature inclusions */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.5rem',
            margin: '0.5rem 0',
            fontSize: '0.78rem',
            color: '#475569',
            fontWeight: 600,
          }}
        >
          <div>✓ Unlimited Screenshots</div>
          <div>✓ Native Activity Tracking</div>
          <div>✓ Verified Timesheet Reports</div>
          <div>✓ Windows Desktop App</div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          style={{
            marginTop: '0.5rem',
            padding: '1rem',
            borderRadius: '10px',
            background: checkoutMode === 'trial' ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : 'linear-gradient(135deg, #0f172a, #1e293b)',
            color: '#ffffff',
            border: 'none',
            fontSize: '1rem',
            fontWeight: 800,
            cursor: isLoading ? 'not-allowed' : 'pointer',
            boxShadow: checkoutMode === 'trial' ? '0 10px 25px -5px rgba(37, 99, 235, 0.4)' : '0 10px 25px -5px rgba(15, 23, 42, 0.4)',
            transition: 'transform 0.2s ease, box-shadow 0.2s ease',
            width: '100%',
          }}
        >
          {isLoading
            ? 'Setting Up Your Workspace...'
            : checkoutMode === 'trial'
            ? '🚀 Start 14-Day Free Trial ($0 Today) →'
            : `💳 Pay $${totalPriceFormatted}/mo & Subscribe Now →`}
        </button>

        <p style={{ textAlign: 'center', margin: '0.4rem 0 0', fontSize: '0.75rem', color: '#94a3b8' }}>
          🔒 Secure 256-bit encrypted checkout via Stripe. Cancel anytime with 1 click.
        </p>

        {/* Mode switcher helper link */}
        <div style={{ textAlign: 'center', marginTop: '0.2rem' }}>
          {checkoutMode === 'trial' ? (
            <button
              type="button"
              onClick={() => setCheckoutMode('direct')}
              style={{
                background: 'none',
                border: 'none',
                color: '#2563eb',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Prefer to pay immediately? <u>Switch to Direct Subscription ($ {totalPriceFormatted}/mo)</u>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCheckoutMode('trial')}
              style={{
                background: 'none',
                border: 'none',
                color: '#2563eb',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Want to try first? <u>Switch to 14-Day Free Trial ($0 today)</u>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
