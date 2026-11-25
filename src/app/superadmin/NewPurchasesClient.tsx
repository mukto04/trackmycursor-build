'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';

export interface PurchaseOrderItem {
  id: string;
  companyId: string;
  companyName: string;
  adminName: string;
  adminEmail: string;
  whatsappNumber: string | null;
  plan: string;
  seats: number;
  interval: string;
  amountCents: number;
  currency: string;
  gateway: string;
  status: 'Paid' | 'Pending' | 'Failed';
  purchaseDate: string;
}

export default function NewPurchasesClient({ orders }: { orders: PurchaseOrderItem[] }) {
  const [filterTab, setFilterTab] = useState<'all' | 'paid' | 'pending'>('all');
  const [search, setSearch] = useState('');

  const stats = useMemo(() => {
    const paidOrders = orders.filter((o) => o.status === 'Paid');
    const pendingOrders = orders.filter((o) => o.status === 'Pending');
    const totalRevenueCents = paidOrders.reduce((acc, o) => acc + o.amountCents, 0);
    const totalSeats = paidOrders.reduce((acc, o) => acc + o.seats, 0);
    return {
      total: orders.length,
      paid: paidOrders.length,
      pending: pendingOrders.length,
      totalRevenueCents,
      totalSeats,
    };
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filterTab === 'paid' && o.status !== 'Paid') return false;
      if (filterTab === 'pending' && o.status !== 'Pending') return false;
      if (q) {
        const hay = `${o.companyName} ${o.adminName} ${o.adminEmail} ${o.plan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, filterTab, search]);

  const formatMoney = (cents: number, currency = 'usd') =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(cents / 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div
            style={{
              backgroundColor: '#3b82f6',
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              boxShadow: '0 4px 14px rgba(59, 130, 246, 0.35)',
              flexShrink: 0,
            }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="14" x="2" y="5" rx="2" />
              <line x1="2" x2="22" y1="10" y2="10" />
            </svg>
          </div>
          <div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#ffffff', margin: 0, letterSpacing: '-0.02em' }}>
              New Purchases &amp; Orders
            </h1>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.86rem', color: '#94a3b8' }}>
              Verified subscription activations, seat orders, and payment history across workspaces.
            </p>
          </div>
        </div>

        <Link
          href="/superadmin"
          style={{
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            color: '#e2e8f0',
            padding: '0.6rem 1.1rem',
            borderRadius: '10px',
            fontSize: '0.84rem',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Manage Subscriptions →
        </Link>
      </div>

      {/* KPI SUMMARY CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div style={kpiCard}>
          <div style={kpiLabel}>TOTAL ORDERS</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#ffffff' }}>{stats.total}</div>
          <div style={kpiSub}>All recent workspace orders</div>
        </div>
        <div style={kpiCard}>
          <div style={kpiLabel}>PAID / ACTIVE</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#4ade80' }}>{stats.paid}</div>
          <div style={kpiSub}>{stats.totalSeats} total seats activated</div>
        </div>
        <div style={kpiCard}>
          <div style={kpiLabel}>AWAITING PAYMENT</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fbbf24' }}>{stats.pending}</div>
          <div style={kpiSub}>Pending manual or card checkout</div>
        </div>
        <div style={kpiCard}>
          <div style={kpiLabel}>CONFIRMED REVENUE</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#38bdf8' }}>
            {formatMoney(stats.totalRevenueCents)}
          </div>
          <div style={kpiSub}>Active MRR from listed orders</div>
        </div>
      </div>

      {/* FILTER TABS & SEARCH */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.4rem', backgroundColor: '#111827', padding: '0.35rem', borderRadius: '10px', border: '1px solid #1f2937' }}>
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'paid', label: `Paid / Active (${stats.paid})` },
            { id: 'pending', label: `Pending (${stats.pending})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id as any)}
              style={{
                padding: '0.45rem 0.9rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: filterTab === tab.id ? '#3b82f6' : 'transparent',
                color: filterTab === tab.id ? '#ffffff' : '#94a3b8',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search company, admin, email..."
          style={{
            backgroundColor: '#111827',
            border: '1px solid #334155',
            color: '#f8fafc',
            padding: '0.55rem 0.95rem',
            borderRadius: '10px',
            fontSize: '0.84rem',
            width: '280px',
            maxWidth: '100%',
            outline: 'none',
          }}
        />
      </div>

      {/* ORDERS TABLE */}
      <div
        style={{
          backgroundColor: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '16px',
          overflowX: 'auto',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '920px' }}>
          <thead>
            <tr style={{ backgroundColor: '#111827', borderBottom: '1px solid #1e293b' }}>
              <th style={thStyle}>#</th>
              <th style={thStyle}>Client &amp; Admin</th>
              <th style={thStyle}>Contact</th>
              <th style={thStyle}>Plan &amp; Seats</th>
              <th style={thStyle}>Amount &amp; Gateway</th>
              <th style={thStyle}>Status</th>
              <th style={thStyle}>Purchase Date</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleOrders.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ ...tdStyle, textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                  No matching purchase orders found.
                </td>
              </tr>
            ) : (
              visibleOrders.map((order, index) => {
                const pDate = new Date(order.purchaseDate);
                const isPaid = order.status === 'Paid';
                return (
                  <tr key={order.id} style={{ borderBottom: '1px solid #1e293b' }}>
                    <td style={{ ...tdStyle, color: '#64748b', fontWeight: 700 }}>
                      {(index + 1).toString().padStart(2, '0')}
                    </td>

                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '10px',
                            backgroundColor: 'rgba(59, 130, 246, 0.15)',
                            color: '#60a5fa',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '0.82rem',
                            flexShrink: 0,
                          }}
                        >
                          {order.companyName.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, color: '#ffffff', fontSize: '0.92rem' }}>
                            {order.companyName}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                            Admin: {order.adminName || 'Workspace Admin'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td style={tdStyle}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ color: '#e2e8f0', fontSize: '0.84rem', fontWeight: 500 }}>
                          {order.adminEmail}
                        </div>
                        {order.whatsappNumber && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{order.whatsappNumber}</span>
                            <a
                              href={`https://wa.me/${order.whatsappNumber.replace(/[^0-9]/g, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                backgroundColor: '#16a34a',
                                color: '#ffffff',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                textDecoration: 'none',
                              }}
                            >
                              WhatsApp
                            </a>
                          </div>
                        )}
                      </div>
                    </td>

                    <td style={tdStyle}>
                      <span
                        style={{
                          backgroundColor: 'rgba(59, 130, 246, 0.15)',
                          color: '#60a5fa',
                          padding: '0.2rem 0.6rem',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          border: '1px solid rgba(59, 130, 246, 0.3)',
                          display: 'inline-block',
                        }}
                      >
                        {order.plan}
                      </span>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                        {order.seats} Seats · {order.interval}
                      </div>
                    </td>

                    <td style={tdStyle}>
                      <div style={{ fontWeight: 800, color: '#ffffff', fontSize: '1rem' }}>
                        {formatMoney(order.amountCents, order.currency)}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{order.gateway}</div>
                    </td>

                    <td style={tdStyle}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.25rem 0.65rem',
                          borderRadius: '999px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          backgroundColor: isPaid ? 'rgba(34, 197, 94, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                          color: isPaid ? '#4ade80' : '#fbbf24',
                          border: `1px solid ${isPaid ? 'rgba(34, 197, 94, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                        }}
                      >
                        ● {order.status}
                      </span>
                    </td>

                    <td style={tdStyle}>
                      <div style={{ fontWeight: 600, color: '#e2e8f0', fontSize: '0.84rem' }}>
                        {pDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        {pDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </td>

                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                        {order.adminEmail && order.adminEmail !== 'No email' && (
                          <a
                            href={`mailto:${order.adminEmail}`}
                            style={{
                              padding: '0.35rem 0.65rem',
                              borderRadius: '7px',
                              border: '1px solid #334155',
                              backgroundColor: '#1e293b',
                              color: '#e2e8f0',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              textDecoration: 'none',
                            }}
                          >
                            Email
                          </a>
                        )}
                        <Link
                          href={`/superadmin?q=${encodeURIComponent(order.companyName)}`}
                          style={{
                            padding: '0.35rem 0.7rem',
                            borderRadius: '7px',
                            backgroundColor: '#3b82f6',
                            color: '#ffffff',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            textDecoration: 'none',
                          }}
                        >
                          Manage
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const kpiCard: React.CSSProperties = {
  backgroundColor: '#0f172a',
  border: '1px solid #1e293b',
  borderRadius: '14px',
  padding: '1.1rem 1.25rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.25rem',
};

const kpiLabel: React.CSSProperties = {
  fontSize: '0.72rem',
  fontWeight: 700,
  color: '#64748b',
  letterSpacing: '0.06em',
};

const kpiSub: React.CSSProperties = {
  fontSize: '0.74rem',
  color: '#94a3b8',
};

const thStyle: React.CSSProperties = {
  textAlign: 'left',
  padding: '0.95rem 1.15rem',
  color: '#94a3b8',
  fontSize: '0.72rem',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  fontWeight: 700,
};

const tdStyle: React.CSSProperties = {
  padding: '1rem 1.15rem',
  fontSize: '0.86rem',
  color: '#e2e8f0',
  verticalAlign: 'middle',
};
