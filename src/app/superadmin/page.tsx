import React from 'react';
import { prisma } from '@/lib/prisma';
import { decryptSetting } from '@/lib/secure-settings';
import Link from 'next/link';
import CreateCompanyForm from './CreateCompanyForm';
import CompanyActionButtons from './CompanyActionButtons';

export const dynamic = 'force-dynamic';

const styles = {
  container: {
    backgroundColor: '#0a0f1c',
    minHeight: '100vh',
    padding: '2rem',
    fontFamily: '"Inter", sans-serif',
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '2rem',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  iconBox: {
    backgroundColor: '#3b82f6',
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'white',
    boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)',
  },
  title: {
    fontSize: '1.5rem',
    fontWeight: 800,
    color: '#ffffff',
    margin: 0,
    letterSpacing: '-0.5px'
  },
  subtitle: {
    fontSize: '0.875rem',
    color: '#94a3b8',
    margin: 0,
  },
  searchBox: {
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    color: 'white',
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    width: '280px',
    outline: 'none',
    fontSize: '0.875rem',
  },
  tabsContainer: {
    display: 'flex',
    gap: '0.5rem',
    backgroundColor: '#1e293b',
    padding: '0.5rem',
    borderRadius: '12px',
    width: 'fit-content',
    marginBottom: '2rem',
  },
  tabActive: {
    backgroundColor: '#3b82f6',
    color: 'white',
    padding: '0.5rem 1rem',
    borderRadius: '8px',
    fontSize: '0.75rem',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    textDecoration: 'none'
  },
  tabInactive: {
    backgroundColor: 'transparent',
    color: '#94a3b8',
    padding: '0.5rem 1rem',
    borderRadius: '8px',
    fontSize: '0.75rem',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    cursor: 'pointer',
    textDecoration: 'none'
  },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    padding: '2px 6px',
    borderRadius: '12px',
    fontSize: '0.65rem'
  },
  tableCard: {
    backgroundColor: '#111827',
    borderRadius: '16px',
    padding: '1.5rem',
    border: '1px solid #1f2937',
    overflowX: 'auto' as const,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse' as const,
  },
  th: {
    textAlign: 'left' as const,
    padding: '1rem',
    fontSize: '0.75rem',
    fontWeight: 600,
    color: '#94a3b8',
    borderBottom: '1px solid #1f2937',
    textTransform: 'uppercase' as const,
  },
  td: {
    padding: '1.25rem 1rem',
    borderBottom: '1px solid #1f2937',
    verticalAlign: 'middle' as const,
  },
  subscriberCell: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  avatar: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    backgroundColor: '#1e293b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'white',
    fontWeight: 700,
    fontSize: '0.875rem'
  },
  pillEnterprise: {
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    color: '#c084fc',
    padding: '4px 10px',
    borderRadius: '20px',
    fontSize: '0.75rem',
    fontWeight: 600,
    display: 'inline-block',
    marginBottom: '4px',
  },
  pillActive: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    color: '#22c55e',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  pillFrozen: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    color: '#60a5fa',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  pillPending: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    color: '#fbbf24',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  pillExpired: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    color: '#ef4444',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: 700,
  },
  actionBtn: {
    backgroundColor: '#1e293b',
    border: 'none',
    color: '#94a3b8',
    padding: '0.5rem',
    borderRadius: '6px',
    cursor: 'pointer',
    marginRight: '0.5rem',
  }
};

export default async function SuperadminPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const resolvedParams = await searchParams;
  const currentTab = resolvedParams?.tab || 'all';
  const searchQuery = (resolvedParams?.q || '').trim().toLowerCase();

  const [allCompanies, savedPasswordSettings] = await Promise.all([
    prisma.company.findMany({
      where: {
        name: {
          not: 'Superadmin HQ'
        }
      },
      include: {
        users: { where: { role: 'ADMIN' }, select: { id: true, name: true, email: true } },
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            unitAmount: true,
            status: true,
            plan: true,
            startedAt: true,
            currentPeriodEnd: true,
            trialEndsAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.setting.findMany({
      where: { key: { startsWith: 'company_admin_pass_' } },
    }),
  ]);

  const savedPasswordMap = new Map<string, string>();
  for (const setting of savedPasswordSettings) {
    const cid = setting.key.replace('company_admin_pass_', '');
    try {
      savedPasswordMap.set(cid, await decryptSetting(setting.value));
    } catch {
      // Ignore unreadable encrypted record
    }
  }

  // Only treat companies with an actual subscription/plan/paid seats (not pure Free exploration leads) as subscribers
  const subscriberCompanies = allCompanies.filter(
    (c) => c.subscriptionStatus !== 'Free' || c.paidSeats > 0 || c.plan !== 'FREE'
  );

  // Calculate stats
  const activeCount = subscriberCompanies.filter(
    (c) =>
      c.subscriptionStatus === 'Active' ||
      c.subscriptionStatus === 'Trialing' ||
      c.subscriptionStatus === 'Payment Pending' ||
      (c.subscriptionStatus === 'Free' && c.paidSeats > 0)
  ).length;
  const terminatedCount = subscriberCompanies.filter(
    (c) => c.subscriptionStatus === 'Terminated' || c.subscriptionStatus === 'Expired'
  ).length;
  const deletedCount = subscriberCompanies.filter((c) => c.subscriptionStatus === 'Deleted').length;
  const total = subscriberCompanies.filter((c) => c.subscriptionStatus !== 'Deleted').length;

  // Filter based on tab
  let visibleCompanies = subscriberCompanies.filter((c) => c.subscriptionStatus !== 'Deleted');
  if (currentTab === 'active') {
    visibleCompanies = subscriberCompanies.filter(
      (c) =>
        c.subscriptionStatus === 'Active' ||
        c.subscriptionStatus === 'Trialing' ||
        (c.subscriptionStatus === 'Free' && c.paidSeats > 0)
    );
  } else if (currentTab === 'terminated') {
    visibleCompanies = subscriberCompanies.filter(
      (c) => c.subscriptionStatus === 'Terminated' || c.subscriptionStatus === 'Expired'
    );
  } else if (currentTab === 'trash') {
    visibleCompanies = subscriberCompanies.filter((c) => c.subscriptionStatus === 'Deleted');
  }

  if (searchQuery) {
    visibleCompanies = visibleCompanies.filter((c) => {
      const matchName = c.name.toLowerCase().includes(searchQuery);
      const matchUser = c.users.some(
        (u) =>
          u.email.toLowerCase().includes(searchQuery) ||
          (u.name && u.name.toLowerCase().includes(searchQuery))
      );
      return matchName || matchUser;
    });
  }

  return (
    <div style={styles.container}>
      {/* HEADER */}
      <div style={styles.headerRow}>
        <div style={styles.headerLeft}>
          <div style={styles.iconBox}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>
          </div>
          <div>
            <h1 style={styles.title}>Manage Subscriptions</h1>
            <p style={styles.subtitle}>View Active & Cancelled Subscribers</p>
          </div>
        </div>
        <div>
          <form method="GET" action="/superadmin">
            <input type="hidden" name="tab" value={currentTab} />
            <input
              type="text"
              name="q"
              defaultValue={resolvedParams?.q || ''}
              placeholder="🔍 Search company or admin..."
              style={styles.searchBox}
            />
          </form>
        </div>
      </div>

      {/* TABS */}
      <div style={styles.tabsContainer}>
        <Link href="/superadmin?tab=all" prefetch={false} style={currentTab === 'all' ? styles.tabActive : styles.tabInactive}>ALL <span style={styles.badge}>{total}</span></Link>
        <Link href="/superadmin?tab=active" prefetch={false} style={currentTab === 'active' ? styles.tabActive : styles.tabInactive}>ACTIVE <span style={styles.badge}>{activeCount}</span></Link>
        <Link href="/superadmin?tab=terminated" prefetch={false} style={currentTab === 'terminated' ? styles.tabActive : styles.tabInactive}>TERMINATED <span style={styles.badge}>{terminatedCount}</span></Link>
        <Link href="/superadmin?tab=trash" prefetch={false} style={currentTab === 'trash' ? styles.tabActive : styles.tabInactive}>TRASH BIN <span style={styles.badge}>{deletedCount}</span></Link>
      </div>

      {/* For MVP manually onboarding, we still include the form but styled dark */}
      <div style={{ marginBottom: '2rem' }}>
        <CreateCompanyForm />
      </div>

      {/* TABLE */}
      <div style={styles.tableCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>#</th>
              <th style={styles.th}>Subscriber</th>
              <th style={styles.th}>Contact</th>
              <th style={styles.th}>Plan</th>
              <th style={styles.th}>Purchase Date</th>
              <th style={styles.th}>Renewal Date</th>
              <th style={styles.th}>End Date</th>
              <th style={styles.th}>Remaining</th>
              <th style={styles.th}>Status</th>
              <th style={styles.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleCompanies.map((company, index) => {
              const adminUser = company.users[0];
              const latestSub = company.subscriptions?.[0];

              // Effective dates resolved strictly from subscription activation (never registration createdAt)
              const effectivePurchaseDate = company.purchaseDate || latestSub?.startedAt || null;
              const effectiveRenewalDate = company.renewalDate || latestSub?.currentPeriodEnd || null;
              const effectiveEndDate = company.endDate || latestSub?.currentPeriodEnd || company.trialEndsAt || null;

              const pDate = effectivePurchaseDate
                ? new Date(effectivePurchaseDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : '—';
              const rDate = effectiveRenewalDate
                ? new Date(effectiveRenewalDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : '—';
              const eDate = effectiveEndDate
                ? new Date(effectiveEndDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : 'No Expiry';

              let remainingDays: number | null = null;
              let isExpired = company.subscriptionStatus === 'Expired' || company.subscriptionStatus === 'Terminated';

              if (effectiveEndDate) {
                const diffTime = new Date(effectiveEndDate).getTime() - Date.now();
                const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                if (days <= 0) {
                  remainingDays = 0;
                  isExpired = true;
                } else {
                  remainingDays = days;
                }
              }

              let statusLabel = company.subscriptionStatus;
              let statusStyle = styles.pillActive;

              if (company.subscriptionStatus === 'Deleted') {
                statusLabel = '🗑️ Deleted';
                statusStyle = styles.pillExpired;
              } else if (company.subscriptionStatus === 'Frozen') {
                statusLabel = '❄️ Frozen';
                statusStyle = styles.pillFrozen;
              } else if (company.subscriptionStatus === 'Terminated') {
                statusLabel = 'ⓧ Terminated';
                statusStyle = styles.pillExpired;
              } else if (company.subscriptionStatus === 'Expired' || isExpired) {
                statusLabel = 'ⓧ Expired';
                statusStyle = styles.pillExpired;
              } else if (company.subscriptionStatus === 'Payment Pending' || company.subscriptionStatus === 'Past Due') {
                statusLabel = company.subscriptionStatus;
                statusStyle = styles.pillPending;
              } else {
                statusLabel = 'Active';
                statusStyle = styles.pillActive;
              }

              const isLifetime =
                (remainingDays !== null && remainingDays > 3650) ||
                /APPSUMO|DEALMIRROR|DEALFUEL|LIFETIME/i.test(company.plan || '');

              return (
                <tr key={company.id}>
                  <td style={styles.td}>{(index + 1).toString().padStart(2, '0')}</td>
                  
                  <td style={styles.td}>
                    <div style={styles.subscriberCell}>
                      <div style={styles.avatar}>
                        {company.name.substring(0,2).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: 'white' }}>{company.name}</div>
                      </div>
                    </div>
                  </td>

                  <td style={styles.td}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#cbd5e1' }}>
                        ✉️ {adminUser?.email || 'N/A'}
                      </div>
                      {company.whatsappNumber && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>💬 {company.whatsappNumber}</span>
                          <a
                            href={`https://wa.me/${company.whatsappNumber.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              background: '#22c55e',
                              color: '#ffffff',
                              borderRadius: '4px',
                              padding: '1px 5px',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              textDecoration: 'none',
                            }}
                          >
                            Chat
                          </a>
                        </div>
                      )}
                    </div>
                  </td>

                  <td style={styles.td}>
                    <span style={styles.pillEnterprise}>{company.plan}</span>
                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px', whiteSpace: 'nowrap' }}>
                      {company.paidSeats} Seats · {isLifetime ? 'Lifetime' : 'Monthly'}
                    </div>
                  </td>

                  <td style={{ ...styles.td, whiteSpace: 'nowrap' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 500, color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
                      {pDate}
                    </span>
                  </td>

                  <td style={{ ...styles.td, whiteSpace: 'nowrap' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 500, color: rDate === '—' ? '#475569' : '#cbd5e1', fontVariantNumeric: 'tabular-nums' }}>
                      {isLifetime ? '—' : rDate}
                    </span>
                  </td>

                  <td style={{ ...styles.td, whiteSpace: 'nowrap' }}>
                    {isLifetime ? (
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#34d399' }}>
                        Never
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 500,
                          color: isExpired ? '#f87171' : remainingDays !== null && remainingDays <= 7 ? '#fbbf24' : '#cbd5e1',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {eDate}
                      </span>
                    )}
                  </td>

                  <td style={{ ...styles.td, whiteSpace: 'nowrap' }}>
                    {isLifetime ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          backgroundColor: 'rgba(16, 185, 129, 0.12)',
                          color: '#34d399',
                          border: '1px solid rgba(16, 185, 129, 0.25)',
                        }}
                      >
                        ∞ Lifetime
                      </span>
                    ) : isExpired ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          backgroundColor: 'rgba(239, 68, 68, 0.12)',
                          color: '#f87171',
                          border: '1px solid rgba(239, 68, 68, 0.25)',
                        }}
                      >
                        Expired
                      </span>
                    ) : remainingDays !== null ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          backgroundColor: remainingDays <= 7 ? 'rgba(245, 158, 11, 0.12)' : 'rgba(59, 130, 246, 0.12)',
                          color: remainingDays <= 7 ? '#fbbf24' : '#93c5fd',
                          border: remainingDays <= 7 ? '1px solid rgba(245, 158, 11, 0.28)' : '1px solid rgba(59, 130, 246, 0.25)',
                        }}
                      >
                        {remainingDays}d left
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.78rem', color: '#64748b' }}>—</span>
                    )}
                  </td>

                  <td style={styles.td}>
                    <span style={statusStyle}>
                      {statusLabel}
                    </span>
                  </td>

                  <td style={styles.td}>
                    <CompanyActionButtons
                      company={{
                        id: company.id,
                        name: company.name,
                        plan: company.plan,
                        paidSeats: company.paidSeats,
                        endDate: effectiveEndDate ? new Date(effectiveEndDate).toISOString() : null,
                        subscriptionStatus: company.subscriptionStatus,
                        adminId: adminUser?.id || null,
                        adminName: adminUser?.name || '',
                        adminEmail: adminUser?.email || '',
                        savedPassword: savedPasswordMap.get(company.id) || '',
                        monthlySeatPrice: latestSub?.unitAmount
                          ? latestSub.unitAmount / 100
                          : 1,
                      }}
                    />
                  </td>
                </tr>
              )
            })}
            
            {visibleCompanies.length === 0 && (
              <tr>
                <td colSpan={10} style={{ ...styles.td, textAlign: 'center', padding: '3rem' }}>
                  No subscriptions found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
