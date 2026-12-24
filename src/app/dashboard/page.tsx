import React from 'react';
import { LocalDate, LocalTime } from '@/components/ui/LocalTime';
import { getCompanyPerformanceAwards } from '@/lib/awards';
import { PerformanceAwardsCard } from '@/components/ui/PerformanceAwardsCard';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import {
  activityMetrics,
  aggregateAppUsage,
  isUnproductiveAppName,
  totalTrackedSeconds,
} from '@/lib/tracker-metrics';

export const dynamic = 'force-dynamic';

function formatDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '0m';
  if (seconds < 60) return `${seconds}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatClockTime(date: Date) {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getLocalDateStr(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const cardStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '16px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
  padding: '1.4rem',
};

const kpiCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '16px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
  padding: '1.25rem 1.4rem',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  gap: '0.75rem',
  minHeight: '140px',
};

const kpiTop: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const kpiLabel: React.CSSProperties = {
  fontSize: '0.72rem',
  fontWeight: 800,
  letterSpacing: '0.05em',
  color: '#64748b',
  textTransform: 'uppercase',
};

const kpiVal: React.CSSProperties = {
  fontSize: '1.65rem',
  fontWeight: 800,
  color: '#0f172a',
  letterSpacing: '-0.02em',
  lineHeight: 1.15,
};

const kpiIcon: React.CSSProperties = {
  width: '36px',
  height: '36px',
  borderRadius: '10px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontWeight: 700,
};

export default async function EmployeeDashboardPage() {
  const session = await getSession();

  if (!session?.user?.id) {
    redirect('/login?callbackUrl=/dashboard');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      companyId: true,
      screenshotsEnabled: true,
      company: {
        select: {
          id: true,
          name: true,
          logoUrl: true,
        },
      },
    },
  });

  if (!user) {
    redirect('/login');
  }

  if (user.role === 'ADMIN') redirect('/company-admin');
  if (user.role === 'SUPERADMIN') redirect('/superadmin');

  // Verify company workspace subscription status
  const { checkCompanyAccess } = await import('@/lib/subscription-status');
  const access = await checkCompanyAccess(user.companyId);
  if (access.isFrozen) {
    return (
      <div style={{ maxWidth: '580px', margin: '4rem auto', padding: '2.5rem', backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #fecaca', textAlign: 'center', boxShadow: '0 10px 25px rgba(239, 68, 68, 0.08)' }}>
        <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🔒</div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#991b1b', margin: '0 0 0.75rem' }}>
          Workspace Access Paused
        </h2>
        <p style={{ color: '#475569', fontSize: '0.9rem', lineHeight: 1.6, margin: '0 0 1.5rem' }}>
          {access.reason === 'trial_expired'
            ? `Your workspace free trial has ended. Time tracking is currently paused.`
            : `Your workspace is temporarily paused due to a pending account renewal.`}
        </p>
        <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '0.85rem 1rem', color: '#b91c1c', fontSize: '0.85rem', fontWeight: 600 }}>
          Please contact your company administrator to reactivate the workspace.
        </div>
      </div>
    );
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const sevenDaysAgo = new Date(todayStart);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

  // Parallel data fetching
  const [
    todayEntries,
    sevenDaysEntries,
    monthEntries,
    recentEntries,
    activeSession,
    todayActivities,
    todayScreenshotsCount,
    recentScreenshots,
  ] = await Promise.all([
    prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        startTime: { gte: todayStart },
      },
      include: {
        project: { select: { id: true, name: true } },
      },
      orderBy: { startTime: 'desc' },
    }),
    prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        startTime: { gte: sevenDaysAgo },
      },
      select: {
        startTime: true,
        endTime: true,
        duration: true,
      },
    }),
    prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        startTime: { gte: monthStart },
      },
      select: {
        startTime: true,
        endTime: true,
        duration: true,
      },
    }),
    prisma.timeEntry.findMany({
      where: {
        userId: user.id,
      },
      include: {
        project: { select: { id: true, name: true } },
      },
      orderBy: { startTime: 'desc' },
      take: 6,
    }),
    prisma.timeEntry.findFirst({
      where: {
        userId: user.id,
        endTime: null,
      },
      include: {
        project: { select: { id: true, name: true } },
      },
      orderBy: { startTime: 'desc' },
    }),
    prisma.activityLog.findMany({
      where: {
        userId: user.id,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
      select: {
        activeApps: true,
        productivityScore: true,
        createdAt: true,
      },
      take: 10000,
    }),
    prisma.screenshot.count({
      where: {
        userId: user.id,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    prisma.screenshot.findMany({
      where: {
        userId: user.id,
      },
      select: {
        id: true,
        imageUrl: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 4,
    }),
  ]);

  const normalizedScreenshots = recentScreenshots.map((shot) => {
    let imageUrl = shot.imageUrl;
    if (imageUrl && imageUrl.includes('pub-your-r2-dev-url.r2.dev')) {
      const parts = imageUrl.split('/');
      const filename = parts.slice(parts.length - 3).join('/');
      imageUrl = `/api/tracker/screenshots/image?file=${filename}`;
    }
    return { ...shot, imageUrl };
  });

  // Aggregate today's metrics
  const totalSecondsToday = totalTrackedSeconds(todayEntries, todayStart, todayEnd);
  const totalHoursToday = Math.floor(totalSecondsToday / 3600);
  const totalMinutesToday = Math.floor((totalSecondsToday % 3600) / 60);

  const focusMetrics = activityMetrics(todayActivities, totalSecondsToday);
  const avgActivity = focusMetrics.averageScore;

  // Aggregate 7 days & Month metrics
  const totalSecondsSevenDays = totalTrackedSeconds(sevenDaysEntries, sevenDaysAgo, todayEnd);
  const totalSecondsMonth = totalTrackedSeconds(monthEntries, monthStart, todayEnd);

  const monthName = now.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  // 7-day daily breakdown for bar chart
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dailyBreakdown = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(sevenDaysAgo);
    d.setDate(d.getDate() + i);
    const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
    const dEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
    const secs = totalTrackedSeconds(sevenDaysEntries, dStart, dEnd);
    const isToday = getLocalDateStr(d) === getLocalDateStr(now);

    return {
      dateStr: getLocalDateStr(d),
      dayName: dayNames[d.getDay()],
      dayNumber: d.getDate(),
      seconds: secs,
      formatted: formatDuration(secs),
      isToday,
    };
  });

  const maxDailySeconds = Math.max(28800, ...dailyBreakdown.map((d) => d.seconds)); // 8h scale minimum

  // Aggregate Top Apps
  const appUsageMap = aggregateAppUsage(todayActivities);
  const totalAppSeconds = Object.values(appUsageMap).reduce((a, b) => a + b, 0);
  const palette = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];
  const topApps = Object.keys(appUsageMap)
    .map((name, idx) => ({
      name,
      seconds: appUsageMap[name],
      formatted: formatDuration(appUsageMap[name]),
      percent: totalAppSeconds > 0 ? Math.round((appUsageMap[name] / totalAppSeconds) * 100) : 0,
      color: palette[idx % palette.length],
      isUnproductive: isUnproductiveAppName(name),
    }))
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, 5);

  const employeeName = user.name || user.email.split('@')[0];

  const awards = user.companyId
    ? await getCompanyPerformanceAwards(user.companyId, user.company?.name || 'Company')
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem', width: '100%', paddingBottom: '3rem' }}>
      {awards && <PerformanceAwardsCard awards={awards} currentUserId={user.id} />}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .emp-btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.55rem 0.95rem;
          background-color: #f8fafc;
          color: #334155;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-size: 0.825rem;
          font-weight: 600;
          text-decoration: none;
          transition: all 0.15s ease;
        }
        .emp-btn-secondary:hover {
          background-color: #e2e8f0;
          color: #0f172a;
        }
        .emp-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.55rem 1.05rem;
          background-color: #14b268;
          color: #ffffff;
          border-radius: 10px;
          font-size: 0.825rem;
          font-weight: 600;
          text-decoration: none;
          box-shadow: 0 2px 4px rgba(37, 99, 235, 0.25);
          transition: all 0.15s ease;
        }
        .emp-btn-primary:hover {
          background-color: #109858;
        }
        .emp-bar-item:hover .emp-bar-tooltip {
          opacity: 1 !important;
          transform: translateY(0) !important;
        }
        .emp-table-row {
          transition: background-color 0.15s ease;
        }
        .emp-table-row:hover {
          background-color: #f8fafc;
        }
        @media (max-width: 1080px) {
          .emp-bento-grid {
            grid-template-columns: 1fr !important;
          }
        }
        .emp-shot-card img {
          transition: transform 0.25s ease;
        }
        .emp-shot-card:hover img {
          transform: scale(1.04);
        }
        .emp-dl-btn {
          transition: transform 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
        }
        .emp-dl-btn:hover {
          transform: translateY(-1px);
        }
        @media (max-width: 640px) {
          .emp-kpi-grid {
            grid-template-columns: 1fr 1fr !important;
            gap: 0.75rem !important;
          }
        }
        @media (max-width: 380px) {
          .emp-kpi-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `,
        }}
      />

      {/* EXECUTIVE WELCOME HERO HEADER */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
              <h1 style={{ fontSize: 'clamp(1.25rem, 5vw, 1.65rem)', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
                Welcome back, {employeeName} 👋
              </h1>
              {activeSession ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    backgroundColor: '#ecfdf5',
                    color: '#059669',
                    border: '1px solid #a7f3d0',
                  }}
                >
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                  Tracking Active • {activeSession.project?.name || 'General Task'}
                </span>
              ) : (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    backgroundColor: '#f1f5f9',
                    color: '#64748b',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#94a3b8' }} />
                  Timer Idle • Ready to Track
                </span>
              )}
            </div>
            <p style={{ color: '#64748b', margin: 0, fontSize: '0.875rem' }}>
              Here is your personal attendance, work hours, and productivity overview for{' '}
              <span style={{ fontWeight: 600, color: '#334155' }}>
                {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </span>
              .
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <Link href="/dashboard/timesheets" prefetch={false} className="emp-btn-secondary">
              <span>⏱️</span> My Timesheets
            </Link>
            <Link href="/dashboard/screenshots" prefetch={false} className="emp-btn-secondary">
              <span>📸</span> My Screenshots
            </Link>
          </div>
        </div>
      </div>

      {/* 4 EMPLOYEE-CENTRIC KPI CARDS */}
      <div className="emp-kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '1rem' }}>
        {/* Card 1: Time Logged Today */}
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>Today&apos;s Work Time</span>
            <div style={{ ...kpiIcon, backgroundColor: '#eff6ff', color: '#14b268' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
          </div>
          <div>
            <div style={kpiVal}>
              {totalHoursToday}h {totalMinutesToday}m{' '}
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#94a3b8' }}>
                {totalSecondsToday % 60}s
              </span>
            </div>
            <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span style={{ display: 'inline-flex', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#eff6ff', color: '#109858', border: '1px solid #bfdbfe' }}>
                {formatDuration(totalSecondsSevenDays)}
              </span>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>logged this week</span>
            </div>
          </div>
        </div>

        {/* Card 2: This Month's Work Time */}
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>Monthly Work ({monthName})</span>
            <div style={{ ...kpiIcon, backgroundColor: '#f5f3ff', color: '#7c3aed' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
          </div>
          <div>
            <div style={kpiVal}>
              {formatDuration(totalSecondsMonth)}
            </div>
            <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span style={{ display: 'inline-flex', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#f5f3ff', color: '#6d28d9', border: '1px solid #ddd6fe' }}>
                Month-to-Date
              </span>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>total attendance</span>
            </div>
          </div>
        </div>

        {/* Card 3: Today's Focus & Activity */}
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>Focus &amp; Activity (Today)</span>
            <div style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#059669' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem' }}>
              <div style={kpiVal}>{avgActivity}%</div>
              {totalSecondsToday === 0 ? (
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b', backgroundColor: '#f1f5f9', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                  No sessions yet
                </span>
              ) : avgActivity >= 75 ? (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#059669', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                  Optimal Focus
                </span>
              ) : avgActivity >= 50 ? (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#d97706', backgroundColor: '#fffbeb', border: '1px solid #fde68a', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                  Moderate Focus
                </span>
              ) : (
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#e11d48', backgroundColor: '#fff1f2', border: '1px solid #fecdd3', padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                  Needs Attention
                </span>
              )}
            </div>
            <div style={{ width: '100%', backgroundColor: '#f1f5f9', borderRadius: '999px', height: '6px', marginTop: '0.65rem', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  borderRadius: '999px',
                  width: `${Math.min(100, avgActivity)}%`,
                  backgroundColor: avgActivity >= 75 ? '#10b981' : avgActivity >= 50 ? '#f59e0b' : '#f43f5e',
                  transition: 'width 0.4s ease',
                }}
              />
            </div>
          </div>
        </div>

        {/* Card 4: Screenshots Today */}
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>Screenshots (Today)</span>
            <div style={{ ...kpiIcon, backgroundColor: '#f0f9ff', color: '#0284c7' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </div>
          </div>
          <div>
            {user.screenshotsEnabled === false ? (
              <>
                <div style={{ ...kpiVal, color: '#ef4444', fontSize: '1.35rem' }}>
                  Disabled
                </div>
                <div style={{ marginTop: '0.45rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                  Screenshots turned off by administrator
                </div>
              </>
            ) : (
              <>
                <div style={kpiVal}>
                  {todayScreenshotsCount}{' '}
                  <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#94a3b8' }}>captures</span>
                </div>
                <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: '#64748b' }}>
                  <span style={{ color: '#0284c7', fontWeight: 600 }}>Recorded during active work hours</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* BALANCED 2-COLUMN BENTO GRID (align-items: start eliminates dead vertical gaps) */}
      <div
        className="emp-bento-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.85fr) minmax(320px, 1fr)',
          gap: '1.25rem',
          alignItems: 'start',
        }}
      >
        {/* LEFT COLUMN: 7-Day Productivity Chart + Recent Tracking Sessions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0 }}>
          {/* 7-Day Personal Productivity Bar Chart */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Personal Productivity — Last 7 Days
                </h2>
                <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.25rem 0 0' }}>
                  Daily tracked work hours across the past week
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, padding: '0.28rem 0.7rem', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' }}>
                  Avg {formatDuration(Math.round(totalSecondsSevenDays / 7))}/day
                </span>
                <span style={{ fontSize: '0.74rem', fontWeight: 800, padding: '0.28rem 0.75rem', borderRadius: '999px', backgroundColor: '#f8fafc', color: '#0f172a', border: '1px solid #e2e8f0' }}>
                  7-Day Total: {formatDuration(totalSecondsSevenDays)}
                </span>
              </div>
            </div>

            {/* Vertical Track-Bars Container */}
            <div
              style={{
                height: '220px',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: '0.85rem',
                padding: '1.5rem 0.5rem 0.25rem',
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              {dailyBreakdown.map((day) => {
                const heightPercent = maxDailySeconds > 0 ? Math.round((day.seconds / maxDailySeconds) * 100) : 0;
                const safeHeight = day.seconds > 0 ? Math.max(10, heightPercent) : 4;

                return (
                  <div
                    key={day.dateStr}
                    className="emp-bar-item"
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      height: '100%',
                      justifyContent: 'flex-end',
                      position: 'relative',
                    }}
                  >
                    {/* Always-visible hours label above bar */}
                    <div
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        color: day.isToday ? '#059669' : day.seconds > 0 ? '#475569' : '#cbd5e1',
                        marginBottom: '0.4rem',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {day.seconds > 0 ? day.formatted : '0h'}
                    </div>

                    {/* Track Pill */}
                    <div
                      style={{
                        width: '100%',
                        maxWidth: '42px',
                        flex: 1,
                        backgroundColor: '#f1f5f9',
                        borderRadius: '10px',
                        display: 'flex',
                        alignItems: 'flex-end',
                        overflow: 'hidden',
                        padding: '2px',
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: `${safeHeight}%`,
                          borderRadius: '8px',
                          background: day.isToday
                            ? 'linear-gradient(180deg, #10b981 0%, #059669 100%)'
                            : day.seconds > 0
                            ? 'linear-gradient(180deg, #34d399 0%, #10b981 100%)'
                            : '#e2e8f0',
                          boxShadow: day.isToday ? '0 4px 12px rgba(16, 185, 129, 0.35)' : undefined,
                          transition: 'height 0.35s ease',
                        }}
                      />
                    </div>

                    {/* Date label */}
                    <div style={{ marginTop: '0.55rem', textAlign: 'center' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: day.isToday ? '#059669' : '#334155' }}>
                        {day.isToday ? 'Today' : day.dayName}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>
                        {day.dayNumber}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: '0.9rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: '#64748b', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#059669' }} /> Today
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#34d399' }} /> Logged Workdays
                </span>
              </div>
              <Link href="/dashboard/timesheets" prefetch={false} style={{ color: '#059669', fontWeight: 700, textDecoration: 'none' }}>
                Open Complete Timesheets →
              </Link>
            </div>
          </div>

          {/* My Recent Tracking Sessions */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  My Recent Tracking Sessions
                </h2>
                <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.2rem 0 0' }}>
                  Your personal logged work intervals and active timers
                </p>
              </div>
              <Link href="/dashboard/timesheets" prefetch={false} style={{ fontSize: '0.78rem', fontWeight: 700, color: '#059669', textDecoration: 'none' }}>
                View My Timesheets →
              </Link>
            </div>

            {recentEntries.length === 0 ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#f1f5f9', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', margin: '0 auto 0.75rem' }}>
                  ⏱️
                </div>
                <div style={{ fontSize: '0.925rem', fontWeight: 700, color: '#334155' }}>No Tracking Sessions Recorded Yet</div>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.35rem', maxWidth: '340px', margin: '0.35rem auto 0' }}>
                  Launch the desktop tracker to record your work hours for today.
                </p>
              </div>
            ) : (
              <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                <table style={{ width: '100%', minWidth: '480px', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      <th style={{ paddingBottom: '0.75rem' }}>Time Interval</th>
                      <th style={{ paddingBottom: '0.75rem' }}>Project</th>
                      <th style={{ paddingBottom: '0.75rem' }}>Duration</th>
                      <th style={{ paddingBottom: '0.75rem', textAlign: 'right' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentEntries.map((entry) => {
                      const isTrackingNow = !entry.endTime;
                      const durationSecs = entry.duration || 0;

                      return (
                        <tr key={entry.id} className="emp-table-row" style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '0.85rem 0.5rem 0.85rem 0' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>
                              <LocalTime iso={new Date(entry.startTime).toISOString()} fallback={formatClockTime(entry.startTime)} />
                              {entry.endTime ? (
                                <>
                                  {' – '}
                                  <LocalTime iso={new Date(entry.endTime).toISOString()} fallback={formatClockTime(entry.endTime)} />
                                </>
                              ) : (
                                ' – Now'
                              )}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '0.15rem' }}>
                              <LocalDate
                                iso={new Date(entry.startTime).toISOString()}
                                fallback={new Date(entry.startTime).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              />
                            </div>
                          </td>
                          <td style={{ padding: '0.85rem 0.5rem' }}>
                            {entry.project ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.22rem 0.65rem', borderRadius: '7px', fontSize: '0.75rem', fontWeight: 700, backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #e2e8f0' }}>
                                {entry.project.name}
                              </span>
                            ) : (
                              <span style={{ display: 'inline-flex', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, backgroundColor: '#f8fafc', color: '#64748b' }}>
                                General Task
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '0.85rem 0.5rem', fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>
                            {isTrackingNow ? (
                              <span style={{ color: '#059669', fontWeight: 800 }}>Tracking...</span>
                            ) : (
                              formatDuration(durationSecs)
                            )}
                          </td>
                          <td style={{ padding: '0.85rem 0 0.85rem 0.5rem', textAlign: 'right' }}>
                            {isTrackingNow ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.2rem 0.65rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' }}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981' }} />
                                Active Now
                              </span>
                            ) : (
                              <span style={{ display: 'inline-flex', padding: '0.15rem 0.55rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, backgroundColor: '#f1f5f9', color: '#64748b' }}>
                                ✓ Completed
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Active Applications + Recent Captures + Desktop App */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0 }}>
          {/* Active Applications */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Active Applications
                </h2>
                <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.2rem 0 0' }}>Software used today</p>
              </div>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', backgroundColor: '#f1f5f9', padding: '0.2rem 0.6rem', borderRadius: '999px' }}>
                {topApps.length} detected
              </span>
            </div>

            {topApps.length === 0 ? (
              <div style={{ padding: '1.75rem 0.5rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.78rem' }}>
                No software activity logged today yet. Active apps will appear here once you track work.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                {topApps.map((app) => (
                  <div key={app.name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', marginBottom: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '175px' }} title={app.name}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0, backgroundColor: app.color }} />
                        <span style={{ fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {app.name}
                        </span>
                        {app.isUnproductive && (
                          <span style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem', backgroundColor: '#fff1f2', color: '#e11d48', border: '1px solid #fecdd3', borderRadius: '4px', fontWeight: 600 }}>
                            Unproductive
                          </span>
                        )}
                      </div>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700, color: '#475569', fontSize: '0.78rem' }}>
                        {app.formatted} ({app.percent}%)
                      </div>
                    </div>
                    <div style={{ width: '100%', backgroundColor: '#f1f5f9', borderRadius: '999px', height: '7px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          borderRadius: '999px',
                          width: `${app.percent}%`,
                          backgroundColor: app.isUnproductive ? '#f43f5e' : app.color,
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Screenshots Preview */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Recent Captures
                </h2>
                <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.2rem 0 0' }}>Latest screen records</p>
              </div>
              <Link href="/dashboard/screenshots" prefetch={false} style={{ fontSize: '0.78rem', fontWeight: 700, color: '#059669', textDecoration: 'none' }}>
                Gallery →
              </Link>
            </div>

            {user.screenshotsEnabled === false ? (
              <div style={{ padding: '1.5rem 0.5rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.78rem' }}>
                Screenshots turned off by administrator.
              </div>
            ) : normalizedScreenshots.length === 0 ? (
              <div style={{ padding: '1.5rem 0.5rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.78rem' }}>
                No screenshots captured yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                {normalizedScreenshots.map((shot) => (
                  <Link
                    key={shot.id}
                    href="/dashboard/screenshots"
                    prefetch={false}
                    className="emp-shot-card"
                    style={{
                      position: 'relative',
                      display: 'block',
                      aspectRatio: '16/10',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#f1f5f9',
                      textDecoration: 'none',
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={shot.imageUrl}
                      alt="Screenshot"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      loading="lazy"
                    />
                    <div
                      style={{
                        position: 'absolute',
                        inset: 'auto 0 0 0',
                        background: 'linear-gradient(180deg, transparent 0%, rgba(15,23,42,0.85) 100%)',
                        padding: '0.35rem 0.5rem',
                        fontSize: '0.68rem',
                        color: '#ffffff',
                        fontWeight: 600,
                      }}
                    >
                      <LocalTime iso={new Date(shot.createdAt).toISOString()} fallback={formatClockTime(shot.createdAt)} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* TrackMyCursor Desktop Client Card */}
          <div
            style={{
              background: 'linear-gradient(145deg, #0b1220 0%, #111c2e 100%)',
              borderRadius: '16px',
              padding: '1.4rem',
              color: '#ffffff',
              border: '1px solid rgba(16, 185, 129, 0.2)',
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.14)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.95rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: 'rgba(16, 185, 129, 0.16)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                  </svg>
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#ffffff', margin: 0 }}>
                    TrackMyCursor Desktop App
                  </h3>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Official native tracker</div>
                </div>
              </div>
              <span style={{ fontSize: '0.66rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', padding: '0.2rem 0.55rem', borderRadius: '999px', backgroundColor: 'rgba(16, 185, 129, 0.16)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                v1.0
              </span>
            </div>

            <p style={{ fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.5, margin: 0 }}>
              Track work hours with one click, switch assigned projects, and sync attendance automatically across all platforms.
            </p>

            {/* Download Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              <a
                href="/TrackMyCursor-setup.exe"
                download="TrackMyCursor-setup.exe"
                className="emp-dl-btn"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.7rem 0.95rem',
                  backgroundColor: '#10b981',
                  color: '#ffffff',
                  borderRadius: '10px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.28)',
                }}
              >
                <div>
                  <div style={{ lineHeight: 1.2 }}>Download for Windows</div>
                  <div style={{ fontSize: '0.67rem', color: '#d1fae5', fontWeight: 500 }}>Windows 10 / 11 (64-bit .EXE)</div>
                </div>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </a>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
                <a
                  href="/TrackMyCursor.dmg"
                  download="TrackMyCursor.dmg"
                  className="emp-dl-btn"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '0.55rem 0.5rem',
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    color: '#f8fafc',
                    borderRadius: '9px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                  }}
                >
                  <span>macOS (M1–M4)</span>
                  <span style={{ fontSize: '0.63rem', color: '#34d399', fontWeight: 500 }}>Apple Silicon • .DMG</span>
                </a>

                <a
                  href="/TrackMyCursor-Intel.dmg"
                  download="TrackMyCursor-Intel.dmg"
                  className="emp-dl-btn"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '0.55rem 0.5rem',
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    color: '#f8fafc',
                    borderRadius: '9px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                  }}
                >
                  <span>macOS (Intel)</span>
                  <span style={{ fontSize: '0.63rem', color: '#34d399', fontWeight: 500 }}>x64 • .DMG</span>
                </a>

                <a
                  href="/TrackMyCursor.deb"
                  download="TrackMyCursor.deb"
                  className="emp-dl-btn"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '0.55rem 0.5rem',
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    color: '#ffffff',
                    borderRadius: '9px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    textDecoration: 'none',
                  }}
                >
                  <span>Linux (.DEB)</span>
                  <span style={{ fontSize: '0.63rem', color: '#6ee7b7', fontWeight: 500 }}>Ubuntu / Debian</span>
                </a>

                <a
                  href="https://github.com/mukto04/trackmycursor-build/releases/download/v1.0.0/TrackMyCursor_1.0.0_amd64.AppImage"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="emp-dl-btn"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '0.55rem 0.5rem',
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    color: '#ffffff',
                    borderRadius: '9px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    textDecoration: 'none',
                  }}
                >
                  <span>Linux (AppImage)</span>
                  <span style={{ fontSize: '0.63rem', color: '#6ee7b7', fontWeight: 500 }}>Universal Linux</span>
                </a>
              </div>
            </div>

            {/* Clean English Quick Install Guide */}
            <div
              style={{
                padding: '0.75rem 0.85rem',
                borderRadius: '10px',
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                fontSize: '0.72rem',
                lineHeight: 1.55,
                color: '#cbd5e1',
              }}
            >
              <div style={{ color: '#38bdf8', fontWeight: 700, marginBottom: '0.3rem' }}>
                Quick Installation Guide
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <div>
                  <strong style={{ color: '#f1f5f9' }}>Windows:</strong> In Chrome click <strong>&quot;Keep&quot; → &quot;Keep anyway&quot;</strong>, then in SmartScreen click <strong>&quot;More info&quot; → &quot;Run anyway&quot;</strong>.
                </div>
                <div>
                  <strong style={{ color: '#f1f5f9' }}>macOS:</strong> Move to <strong>Applications</strong>, then open <strong>System Settings → Privacy &amp; Security → &quot;Open Anyway&quot;</strong>.
                </div>
                <div>
                  <strong style={{ color: '#f1f5f9' }}>Linux:</strong> Double-click the <strong>.DEB</strong> package to install (or for <strong>.AppImage</strong>, enable <em>Executable</em> in File Properties).
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
