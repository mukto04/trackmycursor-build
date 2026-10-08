'use client';

import React, { useState } from 'react';

export function PricingForm() {
  const [employees, setEmployees] = useState(10);
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pricePerSeat, setPricePerSeat] = useState(1);

  React.useEffect(() => {
    fetch('/api/pricing')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.seatPriceDollars) {
          setPricePerSeat(data.seatPriceDollars);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employees, companyName, email }),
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

  const calculatedTotal = (Math.max(1, employees) * pricePerSeat);
  const totalPriceFormatted = calculatedTotal % 1 === 0 ? String(calculatedTotal) : calculatedTotal.toFixed(2);

  return (
    <div style={{
      backgroundColor: '#ffffff',
      padding: '2.5rem',
      borderRadius: '20px',
      border: '1px solid #e2e8f0',
      boxShadow: '0 20px 50px -15px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(15, 23, 42, 0.04)',
      maxWidth: '540px',
      margin: '0 auto',
      textAlign: 'left'
    }}>
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <div style={{
          display: 'inline-block',
          padding: '0.35rem 0.85rem',
          borderRadius: '99px',
          background: '#eff6ff',
          color: '#2563eb',
          fontSize: '0.75rem',
          fontWeight: 700,
          marginBottom: '0.75rem',
          letterSpacing: '0.04em'
        }}>
          SIMPLE & TRANSPARENT PRICING
        </div>
        <h3 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem', letterSpacing: '-0.02em' }}>
          Calculate Your Workspace Plan
        </h3>
        <p style={{ color: '#64748b', fontSize: '0.95rem', margin: 0 }}>
          Just <strong>${pricePerSeat} per team member / month</strong>. No hidden fees or enterprise lock-ins.
        </p>
      </div>

      <div style={{
        backgroundColor: '#f8fafc',
        borderRadius: '14px',
        padding: '1.5rem',
        border: '1px solid #e2e8f0',
        marginBottom: '1.75rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#334155' }}>
            Team Size:
          </span>
          <span style={{ fontSize: '1.4rem', fontWeight: 800, color: '#2563eb' }}>
            {employees} {employees === 1 ? 'Employee' : 'Employees'}
          </span>
        </div>

        <input
          type="range"
          min="1"
          max="100"
          value={employees}
          onChange={(e) => setEmployees(parseInt(e.target.value, 10))}
          style={{
            width: '100%',
            height: '8px',
            borderRadius: '99px',
            accentColor: '#2563eb',
            cursor: 'pointer',
            marginBottom: '1.25rem'
          }}
        />

        {/* Quick select pills */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          {[5, 10, 20, 50].map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => setEmployees(count)}
              style={{
                padding: '0.3rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: employees === count ? '#2563eb' : '#cbd5e1',
                background: employees === count ? '#eff6ff' : '#ffffff',
                color: employees === count ? '#2563eb' : '#475569',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {count} Seats
            </button>
          ))}
        </div>

        <div style={{
          marginTop: '1.5rem',
          paddingTop: '1.25rem',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
              Total Monthly Price
            </span>
            <span style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 600 }}>
              ✓ 14-Day Free Trial Included
            </span>
          </div>
          <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.03em' }}>
            ${totalPriceFormatted}
            <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 500 }}>/mo</span>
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
              boxSizing: 'border-box'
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
              boxSizing: 'border-box'
            }}
          />
        </div>

        {/* Feature inclusions */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.5rem',
          margin: '0.5rem 0',
          fontSize: '0.78rem',
          color: '#475569',
          fontWeight: 600
        }}>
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
            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
            color: '#ffffff',
            border: 'none',
            fontSize: '1rem',
            fontWeight: 800,
            cursor: isLoading ? 'not-allowed' : 'pointer',
            boxShadow: '0 10px 25px -5px rgba(37, 99, 235, 0.4)',
            transition: 'transform 0.2s ease, box-shadow 0.2s ease',
            width: '100%'
          }}
        >
          {isLoading ? 'Setting Up Your Workspace...' : `Get Started for $${totalPriceFormatted}/mo →`}
        </button>

        <p style={{ textAlign: 'center', margin: '0.4rem 0 0', fontSize: '0.75rem', color: '#94a3b8' }}>
          🔒 Secure 256-bit encrypted checkout via Stripe. Cancel anytime with 1 click.
        </p>
      </form>
    </div>
  );
}
