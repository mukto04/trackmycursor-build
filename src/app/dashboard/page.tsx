import { getSession } from '@/lib/auth';
import React from 'react';
import { Card } from '@/components/ui/Card';
import styles from './dashboard.module.css';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import { activityMetrics, totalTrackedSeconds } from '@/lib/tracker-metrics';


export default async function DashboardPage() {
  const session = await getSession();
  
  if (!session?.user?.id) {
    redirect('/login');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { company: true }
  });

  if (!user) {
    redirect('/login');
  }

  const { checkCompanyAccess } = await import('@/lib/subscription-status');
  const access = await checkCompanyAccess(user.companyId);
  if (access.isFrozen) {
    return (
      <div style={{ maxWidth: '600px', margin: '80px auto', padding: '2.5rem', background: '#ffffff', borderRadius: '16px', border: '1px solid #fee2e2', textAlign: 'center', boxShadow: '0 10px 25px rgba(0,0,0,0.05)', fontFamily: 'inherit' }}>
        <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🔒</div>
        <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#991b1b', margin: '0 0 0.75rem' }}>
          Workspace Access Paused
        </h2>
        <p style={{ color: '#475569', fontSize: '0.95rem', lineHeight: 1.6, margin: '0 0 1.5rem' }}>
          {access.reason === 'trial_expired'
            ? `Your company (${user.company?.name || 'Workspace'})'s 14-day free trial has ended. Time tracking and reports are currently paused.`
            : `Your company (${user.company?.name || 'Workspace'})'s account is temporarily frozen due to a pending subscription payment.`}
        </p>
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '0.85rem 1rem', color: '#b91c1c', fontSize: '0.85rem', fontWeight: 600 }}>
          Please contact your company administrator to renew the workspace billing.
        </div>
      </div>
    );
  }

  const timeEntries = await prisma.timeEntry.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 10,
    include: {
      user: true
    }
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayEntries = await prisma.timeEntry.findMany({
    where: { 
      userId: user.id,
      startTime: { gte: today }
    }
  });

  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);
  const totalSecondsToday = totalTrackedSeconds(todayEntries, today, todayEnd);
  const hours = Math.floor(totalSecondsToday / 3600);
  const minutes = Math.floor((totalSecondsToday % 3600) / 60);

  const activityLogs = await prisma.activityLog.findMany({
    where: { userId: user.id, createdAt: { gte: today, lte: todayEnd } },
    select: { createdAt: true, productivityScore: true, activeApps: true },
    take: 1000,
  });
  const avgActivity = activityMetrics(activityLogs, totalSecondsToday).averageScore;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Welcome back{user.name ? `, ${user.name}` : ''}</h2>
          <p className={styles.subtitle}>Here is your activity overview for today.</p>
        </div>
      </div>

      <div className={styles.statsGrid}>
        <Card className={styles.statCard}>
          <div className={styles.statTitle}>Total Time Logged Today</div>
          <div className={styles.statValue}>{hours}h {minutes}m {totalSecondsToday % 60}s</div>
          <div className={styles.statChange}>
            <span className={styles.positive}>Real-time data</span> from tracker
          </div>
        </Card>
        
        <Card className={styles.statCard}>
          <div className={styles.statTitle}>Average Activity Level (Today)</div>
          <div className={styles.statValue}>{avgActivity}%</div>
          <div className={styles.statChange}>
            <span className={styles.positive}>Based on activity logs</span>
          </div>
        </Card>

        <Card className={styles.statCard}>
          <div className={styles.statTitle}>Company</div>
          <div className={styles.statValue}>{user.company?.name || 'N/A'}</div>
          <div className={styles.statChange}>
            <span className={styles.neutral}>Your Workspace</span>
          </div>
        </Card>
      </div>

      <div className={styles.mainGrid}>
        <Card className={styles.listCard} padding="lg">
          <h3 className={styles.cardTitle}>Recent Time Logs</h3>
          <div className={styles.screenshotList}>
            {timeEntries.map((entry) => (
              <div key={entry.id} className={styles.screenshotItem}>
                <div className={styles.imagePlaceholder} style={{ background: 'var(--brand-light)', color: 'var(--brand-default)' }}>
                  LOG
                </div>
                <div className={styles.screenshotInfo}>
                  <div className={styles.screenshotUser}>{entry.user.name || entry.user.email}</div>
                  <div className={styles.screenshotTime}>
                    {entry.endTime 
                      ? `${Math.floor((entry.duration || 0) / 60)}m ${(entry.duration || 0) % 60}s logged` 
                      : 'Currently Tracking...'}
                  </div>
                </div>
              </div>
            ))}
            {timeEntries.length === 0 && (
              <p style={{ color: 'var(--text-secondary)' }}>No time entries found. Open the Desktop App and click Start Tracking!</p>
            )}
          </div>
        </Card>

        <Card className={styles.chartCard} padding="lg">
          <h3 className={styles.cardTitle}>Desktop App</h3>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '2rem 1rem', height: '100%', gap: '1rem' }}>
            <div style={{ fontSize: '3rem', color: 'var(--brand-default)', marginBottom: '0.5rem' }}>
              💻
            </div>
            <h4 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
              Track Time & Activity
            </h4>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', maxWidth: '250px', margin: 0 }}>
              Download our desktop application to start logging your time, activity, and screenshots automatically.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%', maxWidth: '260px', marginTop: '0.75rem' }}>
              <a href="/SigmaTracker-setup.exe" download="SigmaTracker.exe" style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                backgroundColor: 'var(--brand-default)',
                color: 'white',
                padding: '0.65rem 1rem',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.875rem',
                textDecoration: 'none',
                boxShadow: '0 4px 6px -1px rgba(37, 99, 235, 0.1)',
                transition: 'background-color 0.2s ease'
              }}>
                Download Windows Client (.EXE)
              </a>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
