'use client';

import { getClientAttributionPayload, trackMetaBrowserEvent } from '@/lib/meta-client';

import { useEffect, useState } from 'react';
import BillingActions from '../settings/BillingActions';

type Payment = {
  id: string;
  amount: number;
  currency: string;
  status: string;
  description: string;
  dueAt: string | null;
  paidAt: string | null;
  createdAt: string;
};

type Subscription = {
  id: string;
  plan: string;
  seatCount: number;
  unitAmount: number;
  currency: string;
  interval: string;
  status: string;
  paymentMethodLabel: string | null;
  stripeCustomerId: string | null;
  currentPeriodEnd: string | null;
  payments: Payment[];
};

type AccessStatus = {
  isFrozen: boolean;
  isTrialing: boolean;
  daysLeft: number;
  trialEndsAt: string | null;
  reason?: string | null;
  status: string;
};

type Data = {
  activeEmployeeCount?: number;
  access?: AccessStatus;
  billing: { stripeConfigured: boolean };
  company: { purchaseDate: string | null; trialEndsAt: string | null; paidSeats?: number; subscriptions: Subscription[] };
};

const formatPlanName = (plan: string) => {
  if (plan === 'DEALMIRROR_T1') return 'DealMirror Tier 1 (10 Seats · Lifetime)';
  if (plan === 'DEALMIRROR_T2') return 'DealMirror Tier 2 (30 Seats · Lifetime)';
  if (plan === 'DEALMIRROR_T3') return 'DealMirror Tier 3 (50 Seats · Lifetime)';
  if (plan === 'APPSUMO_T1') return 'AppSumo Tier 1 (10 Seats · Lifetime)';
  if (plan === 'APPSUMO_T2') return 'AppSumo Tier 2 (30 Seats · Lifetime)';
  if (plan === 'APPSUMO_T3') return 'AppSumo Tier 3 (50 Seats · Lifetime)';
  return `${plan} Plan`;
};

const getPartnerDurationLabel = (plan: string) => {
  if (plan.startsWith('DEALMIRROR_') || plan.startsWith('APPSUMO_')) return 'Lifetime';
  return 'Prepaid';
};

const card: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #dbe5f1',
  borderRadius: '12px',
  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.04)',
};

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(
    amount / 100
  );

const formatDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Not available';

export default function SubscriptionsClient() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  
  // Seat modification state
  const [isModifyingSeats, setIsModifyingSeats] = useState(false);
  const [targetSeats, setTargetSeats] = useState<number>(10);
  const [isUpdatingSeats, setIsUpdatingSeats] = useState(false);
  const [seatUpdateMessage, setSeatUpdateMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Card update state
  const [isUpdateCardModalOpen, setIsUpdateCardModalOpen] = useState(false);
  const [cardForm, setCardForm] = useState({
    cardHolder: '',
    cardNumber: '',
    expMonth: '',
    expYear: '',
    cvc: '',
  });
  const [isUpdatingCard, setIsUpdatingCard] = useState(false);
  const [cardUpdateError, setCardUpdateError] = useState('');
  const [cardUpdateSuccess, setCardUpdateSuccess] = useState('');
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);

  const fetchSubscriptions = () => {
    fetch('/api/company-admin/settings', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('Unable to load subscriptions.'))))
      .then((json) => {
        const d = json as Data;
        setData(d);
        if (d.company.subscriptions?.[0]?.seatCount) {
          setTargetSeats(d.company.subscriptions[0].seatCount);
        }
      })
      .catch((err: Error) => setError(err.message));
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  if (error) return <p style={{ color: '#b91c1c' }}>{error}</p>;
  if (!data) return <p style={{ color: '#64748b' }}>Loading subscriptions...</p>;

  const subscription = data.company.subscriptions[0];
  if (!subscription || (data.company.paidSeats ?? 0) <= 0) {
    return (
      <FreeWorkspaceSubscribeView
        stripeConfigured={data.billing.stripeConfigured}
        currency={subscription?.currency || 'usd'}
        unitAmount={subscription?.unitAmount || 100}
      />
    );
  }

  const activeEmployees = data.activeEmployeeCount || 0;
  const due = subscription.payments.find((payment) => payment.status === 'Pending');
  const isActive = subscription.status === 'Active';
  const isAppSumo = subscription.plan.startsWith('APPSUMO_');
  const isDealMirror = subscription.plan.startsWith('DEALMIRROR_');
  const isPartnerLicense = isDealMirror || isAppSumo;
  const partnerBrand = isAppSumo ? 'AppSumo' : 'DealMirror';
  const partnerDuration = getPartnerDurationLabel(subscription.plan);
  const firstPayment = subscription.payments?.[0] || null;
  const effectivePurchaseDate = data.company.purchaseDate || firstPayment?.paidAt || firstPayment?.createdAt || null;
  const total = subscription.seatCount * subscription.unitAmount;
  const displayPriceCents = isPartnerLicense && firstPayment?.amount ? firstPayment.amount : total;
  const unitPriceFormatted = money(subscription.unitAmount, subscription.currency);

  const newTotalAmount = targetSeats * subscription.unitAmount;
  const seatDifference = targetSeats - subscription.seatCount;
  const costDifference = seatDifference * subscription.unitAmount;

  const handleUpdateSeats = async () => {
    setSeatUpdateMessage(null);
    if (targetSeats < activeEmployees) {
      setSeatUpdateMessage({
        text: `Cannot reduce seats to ${targetSeats}. You currently have ${activeEmployees} active employees.`,
        type: 'error',
      });
      return;
    }

    setIsUpdatingSeats(true);
    try {
      const res = await fetch('/api/company-admin/subscriptions/update-seats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newSeatCount: targetSeats }),
      });
      const resData = await res.json() as { success?: boolean; error?: string; message?: string };
      if (res.ok && resData.success) {
        setSeatUpdateMessage({
          text: resData.message || `Plan updated to ${targetSeats} seats. New monthly billing is ${money(newTotalAmount, subscription.currency)}/mo.`,
          type: 'success',
        });
        fetchSubscriptions();
        setTimeout(() => setIsModifyingSeats(false), 2500);
      } else {
        setSeatUpdateMessage({
          text: resData.error || 'Failed to update seats.',
          type: 'error',
        });
      }
    } catch {
      setSeatUpdateMessage({
        text: 'Network error. Please try again.',
        type: 'error',
      });
    } finally {
      setIsUpdatingSeats(false);
    }
  };

  const handleUpdateCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCardUpdateError('');
    setCardUpdateSuccess('');
    setIsUpdatingCard(true);

    try {
      const res = await fetch('/api/company-admin/subscriptions/update-card', {
        method: 'POST',
      });
      const resData = (await res.json()) as { url?: string; error?: string };
      if (res.ok && resData.url) {
        window.location.assign(resData.url);
      } else {
        setCardUpdateError(resData.error || 'Unable to open the secure payment portal.');
      }
    } catch {
      setCardUpdateError('Network error. Please try again.');
    } finally {
      setIsUpdatingCard(false);
    }
  };

  const handleOpenStripePortal = async () => {
    setIsOpeningPortal(true);
    setCardUpdateError('');
    try {
      const res = await fetch('/api/billing/portal', { method: 'POST' });
      const resData = (await res.json()) as { url?: string; error?: string };
      if (res.ok && resData.url) {
        window.location.href = resData.url;
      } else {
        setCardUpdateError(resData.error || 'Unable to open Stripe customer portal.');
      }
    } catch {
      setCardUpdateError('Failed to connect to billing portal.');
    } finally {
      setIsOpeningPortal(false);
    }
  };

  return (
    <div style={{ width: '100%', color: '#102b4e', fontFamily: 'inherit' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .sub-metrics-grid {
              grid-template-columns: repeat(3, minmax(0, 1fr));
            }
            @media (max-width: 768px) {
              .sub-metrics-grid {
                grid-template-columns: 1fr !important;
              }
              .sub-metrics-grid > div {
                border-right: none !important;
                border-bottom: 1px solid #dbe5f1;
                padding: 1.15rem 1.25rem !important;
              }
              .sub-metrics-grid > div:last-child {
                border-bottom: none;
              }
            }
          `,
        }}
      />
      
      {/* HEADER */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '1rem',
          alignItems: 'start',
          flexWrap: 'wrap',
          borderBottom: '1px solid #dbe5f1',
          paddingBottom: '1.5rem',
          marginBottom: '2.5rem',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 800 }}>Your Subscriptions</h1>
          <p style={{ margin: '0.45rem 0 0', color: '#56709a', fontSize: '0.95rem' }}>
            Manage your active plan, scale employee seats, and view billing history.
          </p>
        </div>
        <span style={{ color: '#15803d', fontSize: '0.8rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
          ● System operational
        </span>
      </header>

      {/* 14-DAY TRIAL BANNER */}
      {data.access?.isTrialing && (
        <div style={{
          background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
          border: '1px solid #93c5fd',
          borderRadius: '12px',
          padding: '1.25rem 1.75rem',
          marginBottom: '2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
          boxShadow: '0 4px 12px rgba(37, 99, 235, 0.06)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontWeight: 800, color: '#1e40af', fontSize: '1.1rem' }}>
              <span>🎉 14-Day Free Trial Active</span>
              <span style={{ background: '#14b268', color: '#ffffff', fontSize: '0.72rem', padding: '0.2rem 0.6rem', borderRadius: '99px', fontWeight: 800 }}>
                {data.access.daysLeft} {data.access.daysLeft === 1 ? 'day' : 'days'} left
              </span>
            </div>
            <p style={{ margin: '0.35rem 0 0', color: '#059669', fontSize: '0.875rem' }}>
              Your entire team has full unrestricted access to all features. Your card on file will be charged automatically on <b>{formatDate(data.access.trialEndsAt)}</b>.
            </p>
          </div>
        </div>
      )}

      {/* FROZEN / TRIAL EXPIRED BANNER */}
      {data.access?.isFrozen && (
        <div style={{
          background: '#fef2f2',
          border: '2px solid #ef4444',
          borderRadius: '12px',
          padding: '1.5rem 1.75rem',
          marginBottom: '2rem',
          boxShadow: '0 4px 14px rgba(239, 68, 68, 0.12)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#991b1b', fontWeight: 800, fontSize: '1.15rem', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '1.5rem' }}>⚠️</span>
            <span>
              {subscription.plan.startsWith('DEALMIRROR_')
                ? 'Workspace Frozen — License Refunded or Inactive'
                : 'Workspace Paused — 14-Day Free Trial Ended'}
            </span>
          </div>
          <p style={{ margin: '0 0 1.25rem', color: '#7f1d1d', fontSize: '0.9rem', lineHeight: 1.5 }}>
            {subscription.plan.startsWith('DEALMIRROR_')
              ? 'This DealMirror workspace subscription is currently frozen (refunded or suspended). Time tracking and employee dashboards are paused.'
              : 'Your 14-day trial has completed. To protect your data, time tracking and employee dashboards are currently paused. Add a payment card or complete payment to immediately unfreeze your workspace and resume employee tracking.'}
          </p>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <BillingActions
              hasOutstandingPayment={true}
              hasCustomer={Boolean(subscription.stripeCustomerId)}
              stripeConfigured={data.billing.stripeConfigured}
            />
          </div>
        </div>
      )}

      {/* ACTIVE PLAN CARD */}
      <section style={{ ...card, overflow: 'hidden', marginBottom: '2.5rem' }}>
        <div
          style={{
            padding: '2rem 2.5rem 1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            gap: '1.5rem',
            alignItems: 'start',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800 }}>{formatPlanName(subscription.plan)}</h2>
              <span
                style={{
                  color: isActive ? '#14b268' : '#b45309',
                  background: isActive ? '#eff6ff' : '#fef3c7',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '99px',
                  fontWeight: 800,
                  fontSize: '0.72rem',
                  textTransform: 'uppercase',
                }}
              >
                {subscription.status}
              </span>
            </div>
            <p style={{ margin: '0.7rem 0 0', color: '#56709a', fontSize: '0.9rem' }}>
              {isPartnerLicense
                ? `Purchased on ${formatDate(effectivePurchaseDate)} • ${partnerBrand} One-Time License (${partnerDuration})`
                : `Purchased on ${formatDate(effectivePurchaseDate)} • Rate: ${unitPriceFormatted}/employee/month`}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {!isPartnerLicense && (
              <button
                type="button"
                onClick={() => {
                  setIsModifyingSeats(!isModifyingSeats);
                  setTargetSeats(subscription.seatCount);
                  setSeatUpdateMessage(null);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.65rem 1.25rem',
                  borderRadius: '8px',
                  border: '1px solid #14b268',
                  background: isModifyingSeats ? '#eff6ff' : '#ffffff',
                  color: '#14b268',
                  fontWeight: 700,
                  fontSize: '0.875rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                👥 {isModifyingSeats ? 'Close Seat Adjuster' : 'Add / Reduce Seats'}
              </button>
            )}

            {!isPartnerLicense && (
              <BillingActions
                hasOutstandingPayment={Boolean(due)}
                hasCustomer={Boolean(subscription.stripeCustomerId)}
                stripeConfigured={data.billing.stripeConfigured}
              />
            )}
          </div>
        </div>

        {/* METRICS ROW */}
        <div
          className="sub-metrics-grid"
          style={{
            display: 'grid',
            borderTop: '1px solid #dbe5f1',
            borderBottom: '1px solid #dbe5f1',
          }}
        >
          <div style={{ padding: '1.5rem 2rem', borderRight: '1px solid #dbe5f1' }}>
            <div style={{ color: '#56709a', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
              Licensed Seats
            </div>
            <strong style={{ fontSize: '1.35rem', color: '#0f172a' }}>{subscription.seatCount} Employees</strong>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              ({activeEmployees} currently assigned)
            </div>
          </div>

          <div style={{ padding: '1.5rem 2rem', borderRight: '1px solid #dbe5f1' }}>
            <div style={{ color: '#56709a', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
              Billing Interval
            </div>
            <strong style={{ fontSize: '1.35rem', color: '#0f172a' }}>
              {isAppSumo
                ? 'Lifetime Access'
                : isDealMirror
                ? `${partnerDuration} Prepaid`
                : subscription.interval === 'month'
                ? 'Monthly cycle'
                : subscription.interval}
            </strong>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              {isPartnerLicense ? `One-time ${partnerBrand} license` : 'Automatic renewal'}
            </div>
          </div>

          <div style={{ padding: '1.5rem 2rem' }}>
            <div style={{ color: '#56709a', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.5rem' }}>
              Subscription Price
            </div>
            <strong style={{ fontSize: '1.35rem', color: '#14b268' }}>
              {isPartnerLicense
                ? `${money(displayPriceCents, subscription.currency)} one-time`
                : `${money(total, subscription.currency)}/mo`}
            </strong>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
              {isPartnerLicense
                ? `${subscription.seatCount} seats included • ${partnerDuration} access`
                : `${unitPriceFormatted} × ${subscription.seatCount} seats`}
            </div>
          </div>
        </div>

        {/* SEAT MODIFICATION PANEL */}
        {isModifyingSeats && (
          <div
            style={{
              padding: '2rem 2.5rem',
              backgroundColor: '#f8fafc',
              borderBottom: '1px solid #dbe5f1',
            }}
          >
            <div style={{ maxWidth: '640px' }}>
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                Adjust Team Size & Billing
              </h3>
              <p style={{ margin: '0 0 1.5rem', fontSize: '0.875rem', color: '#64748b' }}>
                Scale seats up or down anytime. You have <b>{activeEmployees} active employee accounts</b>, so seats cannot be reduced below {Math.max(1, activeEmployees)}.
              </p>

              {seatUpdateMessage && (
                <div
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: '8px',
                    marginBottom: '1.25rem',
                    backgroundColor: seatUpdateMessage.type === 'success' ? '#ecfdf5' : '#fef2f2',
                    border: `1px solid ${seatUpdateMessage.type === 'success' ? '#10b981' : '#ef4444'}`,
                    color: seatUpdateMessage.type === 'success' ? '#065f46' : '#991b1b',
                    fontSize: '0.875rem',
                    fontWeight: 600,
                  }}
                >
                  {seatUpdateMessage.text}
                </div>
              )}

              {/* SLIDER & CONTROLS */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', marginBottom: '1.25rem' }}>
                <input
                  type="range"
                  min={Math.max(1, activeEmployees)}
                  max={1000}
                  value={targetSeats}
                  onChange={(e) => setTargetSeats(parseInt(e.target.value, 10))}
                  style={{ flex: 1, accentColor: '#14b268', height: '8px', cursor: 'pointer' }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    type="button"
                    disabled={targetSeats <= Math.max(1, activeEmployees)}
                    onClick={() => setTargetSeats((s) => Math.max(Math.max(1, activeEmployees), s - 1))}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      background: '#fff',
                      cursor: 'pointer',
                      fontWeight: 700,
                    }}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={Math.max(1, activeEmployees)}
                    max={1000}
                    value={targetSeats}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setTargetSeats(isNaN(val) ? Math.max(1, activeEmployees) : Math.max(Math.max(1, activeEmployees), Math.min(1000, val)));
                    }}
                    style={{
                      width: '64px',
                      textAlign: 'center',
                      fontWeight: 800,
                      fontSize: '1.1rem',
                      color: '#0f172a',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      padding: '0.2rem',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setTargetSeats((s) => Math.min(1000, s + 1))}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      background: '#fff',
                      cursor: 'pointer',
                      fontWeight: 700,
                    }}
                  >
                    +
                  </button>
                </div>
              </div>

              {/* QUICK PILLS */}
              <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                {[10, 25, 50, 100, 250, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={preset < activeEmployees}
                    onClick={() => setTargetSeats(preset)}
                    style={{
                      padding: '0.3rem 0.65rem',
                      borderRadius: '6px',
                      border: '1px solid',
                      borderColor: targetSeats === preset ? '#14b268' : '#cbd5e1',
                      background: targetSeats === preset ? '#eff6ff' : '#ffffff',
                      color: targetSeats === preset ? '#14b268' : preset < activeEmployees ? '#cbd5e1' : '#475569',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: preset < activeEmployees ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {preset} Seats
                  </button>
                ))}
              </div>

              {/* PRORATED / COST SUMMARY */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '1rem 1.25rem',
                  marginBottom: '1.5rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.8rem', color: '#64748b' }}>New Monthly Subscription:</div>
                  <strong style={{ fontSize: '1.25rem', color: '#0f172a' }}>
                    {money(newTotalAmount, subscription.currency)}/mo
                  </strong>
                </div>

                {seatDifference !== 0 && (
                  <span
                    style={{
                      padding: '0.35rem 0.75rem',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      background: seatDifference > 0 ? '#eff6ff' : '#f8fafc',
                      color: seatDifference > 0 ? '#14b268' : '#64748b',
                    }}
                  >
                    {seatDifference > 0 ? `+${seatDifference} seats (${money(costDifference, subscription.currency)}/mo)` : `${seatDifference} seats`}
                  </span>
                )}
              </div>

              {/* ACTION BUTTON */}
              <button
                type="button"
                disabled={isUpdatingSeats || targetSeats === subscription.seatCount}
                onClick={handleUpdateSeats}
                style={{
                  padding: '0.75rem 1.75rem',
                  borderRadius: '8px',
                  border: 'none',
                  background: targetSeats === subscription.seatCount ? '#94a3b8' : '#14b268',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  cursor: targetSeats === subscription.seatCount || isUpdatingSeats ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
                }}
              >
                {isUpdatingSeats ? 'Updating Subscription...' : targetSeats === subscription.seatCount ? 'No Changes' : `Confirm & Update to ${targetSeats} Seats`}
              </button>
            </div>
          </div>
        )}

        {/* FOOTER BAR */}
        <div
          style={{
            background: '#eff6ff',
            padding: '1.35rem 2.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ color: '#14b268', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase' }}>
                Default payment method
              </div>
              <strong style={{ fontSize: '1.05rem', color: '#0f172a' }}>
                {isPartnerLicense
                  ? subscription.paymentMethodLabel || `${partnerBrand} ${isAppSumo ? 'Lifetime' : 'Prepaid'} License`
                  : subscription.paymentMethodLabel || (subscription.stripeCustomerId ? 'Card on file' : 'No card added')}
              </strong>
            </div>

            {!isPartnerLicense && (
              <button
                type="button"
                onClick={() => {
                  setCardUpdateError('');
                  setCardUpdateSuccess('');
                  setIsUpdateCardModalOpen(true);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 1rem',
                  backgroundColor: '#ffffff',
                  border: '1.5px solid #14b268',
                  borderRadius: '8px',
                  color: '#14b268',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 2px 4px rgba(37, 99, 235, 0.1)',
                  transition: 'all 0.15s ease',
                }}
              >
                💳 Update Card
              </button>
            )}
          </div>
          <span style={{ color: due ? '#b45309' : '#56709a', fontWeight: 600 }}>
            {due
              ? `${money(due.amount, due.currency)} payment due`
              : isActive
              ? isAppSumo
                ? 'Never expires (Lifetime Access)'
                : `${isDealMirror ? 'Valid until' : 'Renews'} ${formatDate(subscription.currentPeriodEnd)}`
              : isPartnerLicense
              ? `${partnerBrand} license inactive`
              : 'Add a card to activate your subscription'}
          </span>
        </div>
      </section>

      {/* PAYMENT HISTORY TABLE */}
      <section>
        <div style={{ marginBottom: '1.25rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800 }}>Payment History</h2>
          <p style={{ margin: '0.4rem 0 0', color: '#56709a' }}>
            Your complete billing and subscription transaction log.
          </p>
        </div>
        <div style={{ ...card, overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: '720px', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#56709a', fontSize: '0.7rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '1rem 1.5rem' }}>Payment date</th>
                <th>Plan</th>
                <th>Employees</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {subscription.payments.map((payment) => (
                <tr key={payment.id} style={{ borderTop: '1px solid #dbe5f1' }}>
                  <td style={{ padding: '1.2rem 1.5rem', fontWeight: 700 }}>
                    {formatDate(payment.paidAt || payment.dueAt || payment.createdAt)}
                    <div style={{ color: '#56709a', fontWeight: 400, fontSize: '0.8rem', marginTop: '0.25rem' }}>
                      {payment.description}
                    </div>
                  </td>
                  <td>
                    {formatPlanName(subscription.plan)}
                    <div style={{ color: '#56709a', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                      {isPartnerLicense
                        ? `One-time ${partnerBrand} license (${partnerDuration})`
                        : subscription.interval === 'month'
                        ? 'Monthly billing'
                        : `${subscription.interval} billing`}
                    </div>
                  </td>
                  <td>{subscription.seatCount}</td>
                  <td style={{ fontWeight: 700 }}>{money(payment.amount, payment.currency)}</td>
                  <td>
                    <span
                      style={{
                        color: payment.status === 'Paid' ? '#15803d' : '#b45309',
                        fontWeight: 800,
                      }}
                    >
                      {payment.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* UPDATE CARD MODAL */}
      {isUpdateCardModalOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              maxWidth: '480px',
              width: '100%',
              padding: '2rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                  Update Payment Method
                </h3>
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.875rem', color: '#64748b' }}>
                  Card information is collected and protected by Stripe. TrackMyCursor never receives card numbers or CVC codes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsUpdateCardModalOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.25rem',
                  cursor: 'pointer',
                  color: '#94a3b8',
                  lineHeight: 1,
                  padding: '0.2rem',
                }}
              >
                ✕
              </button>
            </div>

            {/* Current card pill */}
            <div
              style={{
                backgroundColor: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: '8px',
                padding: '0.65rem 1rem',
                fontSize: '0.85rem',
                color: '#1e40af',
                marginBottom: '1.5rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <span>💳</span>
              <span>
                Current card: <b>{subscription.paymentMethodLabel || 'No card on file'}</b>
              </span>
            </div>

            {cardUpdateError && (
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  color: '#dc2626',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                }}
              >
                ⚠️ {cardUpdateError}
              </div>
            )}

            {cardUpdateSuccess && (
              <div
                style={{
                  backgroundColor: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  color: '#16a34a',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                  fontWeight: 600,
                }}
              >
                ✓ {cardUpdateSuccess}
              </div>
            )}

            <button
              type="button"
              onClick={() => handleUpdateCardSubmit({ preventDefault: () => undefined } as React.FormEvent)}
              disabled={isUpdatingCard}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '8px', border: 'none', background: '#14b268', color: '#fff', fontWeight: 800, cursor: isUpdatingCard ? 'not-allowed' : 'pointer', marginBottom: '1rem' }}
            >
              {isUpdatingCard ? 'Opening secure Stripe portal...' : 'Continue securely with Stripe'}
            </button>
            <form onSubmit={handleUpdateCardSubmit} style={{ display: 'none' }} aria-hidden="true">
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                  Cardholder Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. John Doe"
                  value={cardForm.cardHolder}
                  onChange={(e) => setCardForm({ ...cardForm, cardHolder: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    padding: '0.7rem 0.9rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                  Card Number
                </label>
                <input
                  type="text"
                  placeholder="4242 •••• •••• 4242"
                  value={cardForm.cardNumber}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
                    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ');
                    setCardForm({ ...cardForm, cardNumber: formatted });
                  }}
                  required
                  style={{
                    width: '100%',
                    padding: '0.7rem 0.9rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    outline: 'none',
                    letterSpacing: '0.05em',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    Expiration (MM / YY)
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="text"
                      placeholder="MM"
                      maxLength={2}
                      value={cardForm.expMonth}
                      onChange={(e) => setCardForm({ ...cardForm, expMonth: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                      required
                      style={{
                        width: '50%',
                        padding: '0.7rem 0.6rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.9rem',
                        textAlign: 'center',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                    <input
                      type="text"
                      placeholder="YY"
                      maxLength={2}
                      value={cardForm.expYear}
                      onChange={(e) => setCardForm({ ...cardForm, expYear: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                      required
                      style={{
                        width: '50%',
                        padding: '0.7rem 0.6rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.9rem',
                        textAlign: 'center',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    CVC / CVV
                  </label>
                  <input
                    type="password"
                    placeholder="•••"
                    maxLength={4}
                    value={cardForm.cvc}
                    onChange={(e) => setCardForm({ ...cardForm, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                    required
                    style={{
                      width: '100%',
                      padding: '0.7rem 0.9rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.9rem',
                      textAlign: 'center',
                      letterSpacing: '0.15em',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button
                  type="button"
                  onClick={() => setIsUpdateCardModalOpen(false)}
                  style={{
                    padding: '0.7rem 1.25rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#475569',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingCard}
                  style={{
                    padding: '0.7rem 1.5rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#14b268',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.875rem',
                    cursor: isUpdatingCard ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 10px rgba(37, 99, 235, 0.25)',
                  }}
                >
                  {isUpdatingCard ? 'Saving Card...' : 'Save & Update Card'}
                </button>
              </div>
            </form>

            {subscription.stripeCustomerId && (
              <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid #e2e8f0', textAlign: 'center' }}>
                <button
                  type="button"
                  disabled={isOpeningPortal}
                  onClick={handleOpenStripePortal}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#14b268',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: isOpeningPortal ? 'not-allowed' : 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  {isOpeningPortal ? 'Opening Stripe Portal...' : 'Or manage directly on Stripe Customer Portal ↗'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function FreeWorkspaceSubscribeView({
  stripeConfigured,
  currency = 'usd',
  unitAmount = 100,
}: {
  stripeConfigured: boolean;
  currency?: string;
  unitAmount?: number;
}) {
  const [seats, setSeats] = useState(5);
  const [loading, setLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [isFromAddEmployee, setIsFromAddEmployee] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('reason=add_employee')) {
      setIsFromAddEmployee(true);
    }
  }, []);

  const totalMonthly = (seats * unitAmount) / 100;

  const handleSubscribe = async () => {
    setLoading(true);
    setCheckoutError('');
    try {
      const icEventId = `ic_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const attribution = { ...getClientAttributionPayload(), eventId: icEventId };
      trackMetaBrowserEvent(
        'InitiateCheckout',
        { value: totalMonthly, currency: 'USD', num_items: seats, content_type: 'product' },
        icEventId
      );
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestedSeats: seats, attribution }),
      });
      const result = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !result.url) {
        throw new Error(result.error || 'Unable to open checkout.');
      }
      window.location.assign(result.url);
    } catch (err: any) {
      setCheckoutError(err.message || 'Unable to initiate checkout.');
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '820px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {isFromAddEmployee && (
        <div
          style={{
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '12px',
            padding: '1.15rem 1.4rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.85rem',
            color: '#1e40af',
          }}
        >
          <span style={{ fontSize: '1.4rem' }}>💡</span>
          <div style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>
            <strong>Ready to invite your team?</strong> Adding team members requires an active seat plan. Select how many seats your company needs below to proceed.
          </div>
        </div>
      )}

      <div style={{ ...card, padding: '2.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1.5rem', marginBottom: '2rem' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#ecfdf5', color: '#059669', fontSize: '0.75rem', fontWeight: 800, padding: '0.2rem 0.65rem', borderRadius: '999px', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
              Free Workspace Exploration
            </div>
            <h2 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800, color: '#0f172a' }}>
              Activate Team Tracking Subscription
            </h2>
            <p style={{ margin: '0.45rem 0 0', color: '#64748b', fontSize: '0.92rem' }}>
              Choose the number of employee seats to unlock automated screenshots, desktop tracking, and daily target reports.
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
              ${totalMonthly.toFixed(2)}
              <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#64748b' }}> / month</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: 700, marginTop: '0.15rem' }}>
              ${(unitAmount / 100).toFixed(2)} per seat / mo
            </div>
          </div>
        </div>

        {/* SEAT SELECTOR */}
        <div style={{ marginBottom: '2rem' }}>
          <label style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.75rem' }}>
            Select Team Size ({seats} Employee Seats)
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            {[3, 5, 10, 15, 25, 50].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setSeats(preset)}
                style={{
                  padding: '0.55rem 1.15rem',
                  borderRadius: '8px',
                  border: seats === preset ? '2px solid #10b981' : '1px solid #cbd5e1',
                  backgroundColor: seats === preset ? '#ecfdf5' : '#ffffff',
                  color: seats === preset ? '#065f46' : '#334155',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {preset} Seats
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <input
              type="range"
              min={1}
              max={100}
              value={seats}
              onChange={(e) => setSeats(Math.max(1, parseInt(e.target.value, 10) || 1))}
              style={{ flex: 1, accentColor: '#10b981', height: '6px', cursor: 'pointer' }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <input
                type="number"
                min={1}
                max={500}
                value={seats}
                onChange={(e) => setSeats(Math.max(1, parseInt(e.target.value, 10) || 1))}
                style={{
                  width: '70px',
                  padding: '0.45rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  textAlign: 'center',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                }}
              />
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>seats</span>
            </div>
          </div>
        </div>

        {/* INCLUDED FEATURES */}
        <div style={{ backgroundColor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '1.25rem', marginBottom: '2rem' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.75rem' }}>
            Everything Included in Your Plan:
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: '#334155' }}>
              <span style={{ color: '#10b981', fontWeight: 800 }}>✓</span> Dual-screen automated screenshots
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: '#334155' }}>
              <span style={{ color: '#10b981', fontWeight: 800 }}>✓</span> Real-time cursor & keyboard telemetry
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: '#334155' }}>
              <span style={{ color: '#10b981', fontWeight: 800 }}>✓</span> Automated daily target missed alert emails
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: '#334155' }}>
              <span style={{ color: '#10b981', fontWeight: 800 }}>✓</span> 1-click exportable timesheets & PDF reports
            </div>
          </div>
        </div>

        {checkoutError && (
          <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.85rem', fontWeight: 600, marginBottom: '1.25rem' }}>
            {checkoutError}
          </div>
        )}

        <button
          type="button"
          onClick={handleSubscribe}
          disabled={loading}
          style={{
            width: '100%',
            padding: '0.95rem 2rem',
            borderRadius: '10px',
            border: 'none',
            backgroundColor: '#10b981',
            color: '#ffffff',
            fontWeight: 800,
            fontSize: '1rem',
            cursor: loading ? 'wait' : 'pointer',
            boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            transition: 'background-color 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#059669')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#10b981')}
        >
          {loading ? 'Opening Stripe Checkout...' : `Subscribe with Card (${money(seats * unitAmount, currency)}/mo) →`}
        </button>

        <div style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.78rem', color: '#94a3b8' }}>
          🔒 Payments secured by Stripe. Cancel, upgrade, or modify seats anytime.
        </div>
      </div>
    </div>
  );
}
