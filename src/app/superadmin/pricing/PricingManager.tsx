'use client';

import React, { useState } from 'react';
import { updateSeatPriceAction } from './actions';

interface PricingManagerProps {
  initialData: {
    seatPriceDollars: number;
    seatPriceCents: number;
    totalActiveSeats: number;
    activeCompanyCount: number;
    estimatedMonthlyRevenueDollars: number;
  };
}

export default function PricingManager({ initialData }: PricingManagerProps) {
  const [priceInput, setPriceInput] = useState<string>(String(initialData.seatPriceDollars));
  const [currentPrice, setCurrentPrice] = useState<number>(initialData.seatPriceDollars);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const parsedInput = parseFloat(priceInput);
  const previewPrice = (!isNaN(parsedInput) && parsedInput > 0) ? parsedInput : currentPrice;

  const handleQuickPreset = (preset: number) => {
    setPriceInput(String(preset));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const num = parseFloat(priceInput);
    if (isNaN(num) || num <= 0) {
      setStatusMessage({ text: 'Please enter a valid price greater than $0', type: 'error' });
      return;
    }

    setIsSaving(true);
    try {
      const res = await updateSeatPriceAction(num);
      if (res.success && res.seatPriceDollars !== undefined) {
        setCurrentPrice(res.seatPriceDollars);
        setPriceInput(String(res.seatPriceDollars));
        setStatusMessage({
          text: `Success! Base seat price updated to $${res.seatPriceDollars.toFixed(2)} / employee / month. Landing page & checkout updated immediately.`,
          type: 'success',
        });
      } else {
        setStatusMessage({ text: res.error || 'Failed to update price.', type: 'error' });
      }
    } catch {
      setStatusMessage({ text: 'An unexpected error occurred.', type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '2rem', boxSizing: 'border-box' }}>
      
      {/* STATS OVERVIEW CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.5rem' }}>
          <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
            Current Seat Price
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#38bdf8' }}>
            ${currentPrice.toFixed(2)}
            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500 }}> / user / mo</span>
          </div>
        </div>

        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.5rem' }}>
          <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
            Total Licensed Seats
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981' }}>
            {initialData.totalActiveSeats}
            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500 }}> seats across {initialData.activeCompanyCount} companies</span>
          </div>
        </div>

        <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.5rem' }}>
          <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
            Estimated Monthly Revenue
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#fbbf24' }}>
            ${initialData.estimatedMonthlyRevenueDollars.toFixed(2)}
            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500 }}> / mo</span>
          </div>
        </div>
      </div>

      {/* NOTIFICATION MESSAGE */}
      {statusMessage && (
        <div style={{
          padding: '1rem 1.25rem',
          borderRadius: '8px',
          background: statusMessage.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
          border: `1px solid ${statusMessage.type === 'success' ? '#10b981' : '#ef4444'}`,
          color: statusMessage.type === 'success' ? '#34d399' : '#f87171',
          fontSize: '0.9rem',
          fontWeight: 600,
        }}>
          {statusMessage.text}
        </div>
      )}

      {/* PRICING CONTROL PANEL */}
      <div style={{
        background: '#0f172a',
        border: '1px solid #1e293b',
        borderRadius: '16px',
        padding: '2rem',
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.25)',
      }}>
        <div style={{ marginBottom: '1.75rem', borderBottom: '1px solid #1e293b', paddingBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#ffffff', margin: '0 0 0.35rem' }}>
            Base Plan Pricing Settings
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.875rem', margin: 0 }}>
            Configure how much each customer is billed per employee seat every month. Changes take effect on the public pricing calculator and any new checkouts immediately.
          </p>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.6rem' }}>
              Price Per Seat (in USD $)
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', maxWidth: '360px' }}>
              <div style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                width: '100%',
              }}>
                <span style={{
                  position: 'absolute',
                  left: '1rem',
                  color: '#94a3b8',
                  fontSize: '1.25rem',
                  fontWeight: 800,
                }}>$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.10"
                  max="1000"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.85rem 1rem 0.85rem 2.25rem',
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '1.2rem',
                    fontWeight: 700,
                    outline: 'none',
                  }}
                  placeholder="1.00"
                  required
                />
              </div>
              <span style={{ color: '#94a3b8', fontSize: '0.85rem', whiteSpace: 'nowrap', fontWeight: 600 }}>
                / seat / mo
              </span>
            </div>
          </div>

          {/* QUICK PRESET BUTTONS */}
          <div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
              Quick Presets
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              {[1.00, 1.50, 2.00, 2.50, 3.00, 5.00].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleQuickPreset(preset)}
                  style={{
                    padding: '0.4rem 0.85rem',
                    borderRadius: '6px',
                    background: parseFloat(priceInput) === preset ? '#2563eb' : '#1e293b',
                    border: `1px solid ${parseFloat(priceInput) === preset ? '#3b82f6' : '#334155'}`,
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  ${preset.toFixed(2)}
                </button>
              ))}
            </div>
          </div>

          {/* LIVE CUSTOMER IMPACT PREVIEW */}
          <div style={{
            background: 'rgba(37, 99, 235, 0.08)',
            border: '1px solid rgba(59, 130, 246, 0.25)',
            borderRadius: '12px',
            padding: '1.25rem 1.5rem',
          }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#60a5fa', marginBottom: '0.75rem' }}>
              🔍 Customer Billing Preview (at ${previewPrice.toFixed(2)}/seat/mo)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', fontSize: '0.82rem' }}>
              <div style={{ background: '#0f172a', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #1e293b' }}>
                <span style={{ color: '#94a3b8', display: 'block' }}>5 Employees</span>
                <strong style={{ fontSize: '1.1rem', color: '#ffffff' }}>${(5 * previewPrice).toFixed(2)}/mo</strong>
              </div>
              <div style={{ background: '#0f172a', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #1e293b' }}>
                <span style={{ color: '#94a3b8', display: 'block' }}>10 Employees</span>
                <strong style={{ fontSize: '1.1rem', color: '#ffffff' }}>${(10 * previewPrice).toFixed(2)}/mo</strong>
              </div>
              <div style={{ background: '#0f172a', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #1e293b' }}>
                <span style={{ color: '#94a3b8', display: 'block' }}>25 Employees</span>
                <strong style={{ fontSize: '1.1rem', color: '#ffffff' }}>${(25 * previewPrice).toFixed(2)}/mo</strong>
              </div>
              <div style={{ background: '#0f172a', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #1e293b' }}>
                <span style={{ color: '#94a3b8', display: 'block' }}>50 Employees</span>
                <strong style={{ fontSize: '1.1rem', color: '#ffffff' }}>${(50 * previewPrice).toFixed(2)}/mo</strong>
              </div>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={isSaving}
              style={{
                padding: '0.85rem 2rem',
                borderRadius: '8px',
                background: '#2563eb',
                color: '#ffffff',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: isSaving ? 'not-allowed' : 'pointer',
                opacity: isSaving ? 0.7 : 1,
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)',
                transition: 'all 0.2s ease',
              }}
            >
              {isSaving ? 'Saving Changes...' : 'Save Pricing Changes'}
            </button>
          </div>
        </form>
      </div>

    </div>
  );
}
