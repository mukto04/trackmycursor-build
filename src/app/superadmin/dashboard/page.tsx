import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireSuperadmin } from '@/lib/superadmin';

export const dynamic = 'force-dynamic';

function formatCurrency(amount: number) {
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatHours(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

export default async function SuperadminDashboardPage() {
  const admin = await requireSuperadmin('/superadmin/dashboard');

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const fourteenDaysFromNow = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [
    companies,
    totalUsers,
    activeSessionsCount,
    recentEntries,
    totalScreenshots,
    todayScreenshots,
    recentPayments,
    paidPaymentsAgg,
    seatPriceSetting,
  ] = await Promise.all([
    prisma.company.findMany({
      where: { name: { not: 'Superadmin HQ' } },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { users: true, projects: true } },
        users: {
          where: { role: 'ADMIN' },
          select: { email: true, name: true },
          take: 1,
        },
      },
    }),
    prisma.user.count({ where: { role: { not: 'SUPERADMIN' } } }),
    prisma.timeEntry.count({ where: { endTime: null } }),
    prisma.timeEntry.findMany({
      where: { startTime: { gte: sevenDaysAgo } },
      select: { startTime: true, endTime: true, duration: true },
    }),
    prisma.screenshot.count(),
    prisma.screenshot.count({ where: { createdAt: { gte: startOfToday } } }),
    prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: { company: { select: { name: true } } },
    }),
    prisma.payment.aggregate({
      where: { status: 'PAID' },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.setting.findUnique({ where: { key: 'seat_price_usd' } }),
  ]);

  const seatPrice = seatPriceSetting ? parseFloat(seatPriceSetting.value) || 1 : 1;

  // Company status metrics
  const activeCompanies = companies.filter((c) => c.subscriptionStatus === 'Active');
  const terminatedCompanies = companies.filter(
    (c) => c.subscriptionStatus === 'Terminated' || c.subscriptionStatus === 'Expired'
  );
  const deletedCompanies = companies.filter((c) => c.subscriptionStatus === 'Deleted');
  const nonDeletedCompanies = companies.filter((c) => c.subscriptionStatus !== 'Deleted');

  const totalLicensedSeats = activeCompanies.reduce((sum, c) => sum + (c.paidSeats || 0), 0);
  const estimatedMRR = totalLicensedSeats * seatPrice;
  const totalCollectedRevenue = (paidPaymentsAgg._sum.amount || 0) / 100;

  // Plan distribution
  const planCounts = {
    PRO: nonDeletedCompanies.filter((c) => c.plan === 'PRO').length,
    ENTERPRISE: nonDeletedCompanies.filter((c) => c.plan === 'ENTERPRISE').length,
    FREE: nonDeletedCompanies.filter((c) => c.plan === 'FREE').length,
  };
  const planDenominator = Math.max(nonDeletedCompanies.length, 1);

  // Expiring soon (within 14 days) or already past endDate while Active
  const expiringCompanies = activeCompanies
    .filter((c) => c.endDate && new Date(c.endDate) <= fourteenDaysFromNow)
    .map((c) => {
      const diffMs = new Date(c.endDate!).getTime() - now.getTime();
      const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      return { ...c, daysLeft };
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);

  // 7-day tracked hours chart buckets
  const dayBuckets: { label: string; dateKey: string; seconds: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(startOfToday);
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    dayBuckets.push({ label, dateKey: key, seconds: 0 });
  }

  let todayLoggedSeconds = 0;
  for (const entry of recentEntries) {
    const d = new Date(entry.startTime);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const secs =
      entry.duration != null
        ? entry.duration
        : entry.endTime
        ? Math.max(0, Math.floor((new Date(entry.endTime).getTime() - d.getTime()) / 1000))
        : Math.max(0, Math.floor((now.getTime() - d.getTime()) / 1000));

    const bucket = dayBuckets.find((b) => b.dateKey === key);
    if (bucket) bucket.seconds += secs;
    if (d >= startOfToday) todayLoggedSeconds += secs;
  }

  const maxBucketSeconds = Math.max(...dayBuckets.map((b) => b.seconds), 3600);
  const totalWeekSeconds = dayBuckets.reduce((sum, b) => sum + b.seconds, 0);

  return (
    <div style={{ padding: '2.25rem 2.5rem', minHeight: '100vh', backgroundColor: '#0a0f1c', color: '#e2e8f0' }}>
      {/* HEADER */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '2rem',
          paddingBottom: '1.5rem',
          borderBottom: '1px solid #1e293b',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.72rem',
                fontWeight: 700,
                color: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  backgroundColor: '#10b981',
                  display: 'inline-block',
                }}
              />
              System Operational
            </span>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
              {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </span>
          </div>
          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#ffffff', margin: 0, letterSpacing: '-0.02em' }}>
            Executive Overview
          </h1>
          <p style={{ color: '#94a3b8', margin: '0.3rem 0 0', fontSize: '0.92rem' }}>
            Welcome back, {admin.name || 'Super Admin'}. Live telemetry across all TrackMyCursor workspaces.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link
            href="/superadmin/pricing"
            style={{
              padding: '0.65rem 1.15rem',
              borderRadius: '10px',
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              color: '#e2e8f0',
              fontSize: '0.85rem',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Seat Price ({formatCurrency(seatPrice)})
          </Link>
          <Link
            href="/superadmin"
            style={{
              padding: '0.65rem 1.25rem',
              borderRadius: '10px',
              backgroundColor: '#3b82f6',
              color: '#ffffff',
              fontSize: '0.85rem',
              fontWeight: 700,
              textDecoration: 'none',
              boxShadow: '0 4px 14px rgba(59, 130, 246, 0.35)',
            }}
          >
            + Onboard Client
          </Link>
        </div>
      </header>

      {/* PRIMARY KPI CARDS */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
          gap: '1.25rem',
          marginBottom: '2rem',
        }}
      >
        {/* MRR */}
        <div style={cardStyle}>
          <div style={cardTopRow}>
            <span style={cardLabel}>ESTIMATED MRR</span>
            <span style={{ ...iconPill, backgroundColor: 'rgba(245, 158, 11, 0.14)', color: '#fbbf24' }}>$</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#fbbf24', letterSpacing: '-0.02em' }}>
            {formatCurrency(estimatedMRR)}
            <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#64748b' }}> /mo</span>
          </div>
          <div style={cardFoot}>
            <span>Collected total:</span>
            <strong style={{ color: '#e2e8f0' }}>{formatCurrency(totalCollectedRevenue)}</strong>
          </div>
        </div>

        {/* Active Companies */}
        <div style={cardStyle}>
          <div style={cardTopRow}>
            <span style={cardLabel}>ACTIVE COMPANIES</span>
            <span style={{ ...iconPill, backgroundColor: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' }}>🏢</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
            {activeCompanies.length}
            <span style={{ fontSize: '0.9rem', fontWeight: 500, color: '#64748b' }}>
              {' '}
              / {nonDeletedCompanies.length} total
            </span>
          </div>
          <div style={cardFoot}>
            <span style={{ color: '#38bdf8', fontWeight: 600 }}>{totalLicensedSeats} licensed seats</span>
            <span>{terminatedCompanies.length} inactive</span>
          </div>
        </div>

        {/* Total Users & Live */}
        <div style={cardStyle}>
          <div style={cardTopRow}>
            <span style={cardLabel}>USERS & LIVE TRACKING</span>
            <span style={{ ...iconPill, backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399' }}>●</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
            {totalUsers}
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#10b981', marginLeft: '0.6rem' }}>
              {activeSessionsCount} live now
            </span>
          </div>
          <div style={cardFoot}>
            <span>Across {nonDeletedCompanies.length} workspaces</span>
            <span style={{ color: activeSessionsCount > 0 ? '#10b981' : '#64748b' }}>
              {activeSessionsCount > 0 ? 'Tracking active' : 'No active timers'}
            </span>
          </div>
        </div>

        {/* Today Activity & Screenshots */}
        <div style={cardStyle}>
          <div style={cardTopRow}>
            <span style={cardLabel}>TODAY&apos;S TELEMETRY</span>
            <span style={{ ...iconPill, backgroundColor: 'rgba(168, 85, 247, 0.15)', color: '#c084fc' }}>⏱</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
            {formatHours(todayLoggedSeconds)}
          </div>
          <div style={cardFoot}>
            <span>{todayScreenshots} captures today</span>
            <span>{totalScreenshots.toLocaleString()} total stored</span>
          </div>
        </div>
      </section>

      {/* MIDDLE ROW: 7-DAY CHART + PLAN & HEALTH */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.65fr) minmax(0, 1fr)',
          gap: '1.25rem',
          marginBottom: '2rem',
        }}
      >
        {/* 7-Day Tracked Activity Chart */}
        <div style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <div>
              <h2 style={panelTitle}>Platform Hours Tracked (Last 7 Days)</h2>
              <p style={panelSub}>Aggregated active work duration across all client companies</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                7-Day Total
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#38bdf8' }}>
                {formatHours(totalWeekSeconds)}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '0.75rem',
              alignItems: 'end',
              height: '190px',
              paddingTop: '1.25rem',
            }}
          >
            {dayBuckets.map((day, idx) => {
              const pct = Math.max(6, Math.round((day.seconds / maxBucketSeconds) * 100));
              const isToday = idx === dayBuckets.length - 1;
              return (
                <div
                  key={day.dateKey}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    height: '100%',
                    justifyContent: 'flex-end',
                    gap: '0.5rem',
                  }}
                >
                  <span style={{ fontSize: '0.72rem', color: isToday ? '#60a5fa' : '#94a3b8', fontWeight: 600 }}>
                    {day.seconds > 0 ? formatHours(day.seconds) : '0m'}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '44px',
                      height: `${day.seconds > 0 ? pct : 6}%`,
                      borderRadius: '8px 8px 4px 4px',
                      background: isToday
                        ? 'linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)'
                        : day.seconds > 0
                        ? 'linear-gradient(180deg, #334155 0%, #1e293b 100%)'
                        : '#131c2e',
                      border: isToday ? '1px solid #60a5fa' : '1px solid #263449',
                      transition: 'height 0.25s ease',
                    }}
                  />
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: isToday ? 700 : 500,
                      color: isToday ? '#ffffff' : '#64748b',
                    }}
                  >
                    {isToday ? 'Today' : day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Plan Distribution & Subscription Health */}
        <div style={panelStyle}>
          <h2 style={panelTitle}>Plan Distribution</h2>
          <p style={panelSub}>Workspace breakdown by subscription tier</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.25rem' }}>
            {[
              { name: 'Pro Plan', count: planCounts.PRO, color: '#3b82f6' },
              { name: 'Enterprise Plan', count: planCounts.ENTERPRISE, color: '#a855f7' },
              { name: 'Free / Trial', count: planCounts.FREE, color: '#64748b' },
            ].map((tier) => {
              const pct = Math.round((tier.count / planDenominator) * 100);
              return (
                <div key={tier.name}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '0.4rem' }}>
                    <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{tier.name}</span>
                    <span style={{ color: '#94a3b8' }}>
                      {tier.count} ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: '8px', backgroundColor: '#1e293b', borderRadius: '999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        backgroundColor: tier.color,
                        borderRadius: '999px',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              marginTop: '1.5rem',
              paddingTop: '1.15rem',
              borderTop: '1px solid #1e293b',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '0.5rem',
              textAlign: 'center',
            }}
          >
            <div style={miniStatBox}>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#10b981' }}>{activeCompanies.length}</div>
              <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Active</div>
            </div>
            <div style={miniStatBox}>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f59e0b' }}>{expiringCompanies.length}</div>
              <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Expiring ≤14d</div>
            </div>
            <div style={miniStatBox}>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ef4444' }}>{deletedCompanies.length}</div>
              <div style={{ fontSize: '0.7rem', color: '#64748b' }}>In Trash</div>
            </div>
          </div>
        </div>
      </section>

      {/* BOTTOM ROW: RECENT COMPANIES + EXPIRING / RECENT PAYMENTS */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)',
          gap: '1.25rem',
        }}
      >
        {/* Recent Companies */}
        <div style={panelStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.1rem' }}>
            <div>
              <h2 style={panelTitle}>Recent Workspaces</h2>
              <p style={panelSub}>Latest onboarded client organizations</p>
            </div>
            <Link href="/superadmin" style={{ fontSize: '0.8rem', color: '#60a5fa', fontWeight: 600, textDecoration: 'none' }}>
              Manage All →
            </Link>
          </div>

          {nonDeletedCompanies.length === 0 ? (
            <div style={emptyState}>No companies onboarded yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {nonDeletedCompanies.slice(0, 5).map((company) => {
                const adminEmail = company.users[0]?.email || 'No admin email';
                const isActive = company.subscriptionStatus === 'Active';
                return (
                  <div
                    key={company.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '1rem',
                      padding: '0.8rem 1rem',
                      borderRadius: '10px',
                      backgroundColor: '#111a2e',
                      border: '1px solid #1e293b',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '9px',
                          backgroundColor: '#1e293b',
                          border: '1px solid #334155',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: '0.8rem',
                          color: '#ffffff',
                          flexShrink: 0,
                        }}
                      >
                        {company.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#ffffff' }}>{company.name}</div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: '#64748b',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {adminEmail} • {company._count.users} users
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.55rem',
                          borderRadius: '6px',
                          backgroundColor: 'rgba(139, 92, 246, 0.15)',
                          color: '#a78bfa',
                        }}
                      >
                        {company.plan} • {company.paidSeats} seats
                      </span>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.6rem',
                          borderRadius: '6px',
                          backgroundColor: isActive ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
                          color: isActive ? '#34d399' : '#f87171',
                        }}
                      >
                        {company.subscriptionStatus}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Renewals Alert + Recent Payments */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Expiring Soon */}
          <div style={panelStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
              <h2 style={panelTitle}>Expiring Soon (≤14 Days)</h2>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '0.18rem 0.55rem',
                  borderRadius: '999px',
                  backgroundColor: expiringCompanies.length > 0 ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                  color: expiringCompanies.length > 0 ? '#fbbf24' : '#34d399',
                }}
              >
                {expiringCompanies.length} alerts
              </span>
            </div>

            {expiringCompanies.length === 0 ? (
              <div style={{ ...emptyState, color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.2)' }}>
                ✓ All active subscriptions have more than 14 days remaining.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {expiringCompanies.slice(0, 4).map((c) => (
                  <div
                    key={c.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(245, 158, 11, 0.08)',
                      border: '1px solid rgba(245, 158, 11, 0.22)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#ffffff' }}>{c.name}</div>
                      <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                        Expires {new Date(c.endDate!).toLocaleDateString()}
                      </div>
                    </div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: c.daysLeft <= 3 ? '#f87171' : '#fbbf24' }}>
                      {c.daysLeft <= 0 ? 'Expired' : `${c.daysLeft}d left`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Payments */}
          <div style={panelStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
              <h2 style={panelTitle}>Recent Payments</h2>
              <Link href="/superadmin/purchases" style={{ fontSize: '0.8rem', color: '#60a5fa', fontWeight: 600, textDecoration: 'none' }}>
                View All →
              </Link>
            </div>

            {recentPayments.length === 0 ? (
              <div style={emptyState}>No payment records yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {recentPayments.slice(0, 4).map((p) => {
                  const isPaid = p.status === 'PAID';
                  return (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '8px',
                        backgroundColor: '#111a2e',
                        border: '1px solid #1e293b',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#ffffff' }}>
                          {p.company?.name || 'Workspace'}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          {new Date(p.createdAt).toLocaleDateString()} • {p.description}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#ffffff' }}>
                          {formatCurrency(p.amount / 100)}
                        </div>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: isPaid ? '#34d399' : '#fbbf24',
                          }}
                        >
                          {p.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  backgroundColor: '#0f172a',
  border: '1px solid #1e293b',
  borderRadius: '14px',
  padding: '1.35rem 1.4rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.65rem',
};

const cardTopRow: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const cardLabel: React.CSSProperties = {
  fontSize: '0.72rem',
  fontWeight: 700,
  color: '#64748b',
  letterSpacing: '0.06em',
};

const iconPill: React.CSSProperties = {
  width: '28px',
  height: '28px',
  borderRadius: '8px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '0.85rem',
  fontWeight: 800,
};

const cardFoot: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  fontSize: '0.76rem',
  color: '#94a3b8',
  paddingTop: '0.5rem',
  borderTop: '1px solid #1e293b',
};

const panelStyle: React.CSSProperties = {
  backgroundColor: '#0f172a',
  border: '1px solid #1e293b',
  borderRadius: '14px',
  padding: '1.4rem 1.5rem',
};

const panelTitle: React.CSSProperties = {
  fontSize: '1.05rem',
  fontWeight: 700,
  color: '#ffffff',
  margin: 0,
};

const panelSub: React.CSSProperties = {
  fontSize: '0.8rem',
  color: '#64748b',
  margin: '0.2rem 0 0',
};

const miniStatBox: React.CSSProperties = {
  backgroundColor: '#111a2e',
  border: '1px solid #1e293b',
  borderRadius: '10px',
  padding: '0.6rem 0.5rem',
};

const emptyState: React.CSSProperties = {
  padding: '1.25rem',
  borderRadius: '10px',
  border: '1px dashed #334155',
  backgroundColor: '#0b1222',
  color: '#64748b',
  fontSize: '0.84rem',
  textAlign: 'center',
};
