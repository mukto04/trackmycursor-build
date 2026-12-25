import React from 'react';
import { LocalTime } from '@/components/ui/LocalTime';
import { getCompanyPerformanceAwards } from '@/lib/awards';
import { PerformanceAwardsCard } from '@/components/ui/PerformanceAwardsCard';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { requireAdminCompany } from '@/lib/company-admin';
import { cleanupStaleCompanySessions } from '@/lib/tracker-api';
import { getSubscriptionStatusMeta } from '@/lib/subscription-status';
import {
  activityMetrics,
  aggregateAppUsage,
  isUnproductiveAppName,
  totalTrackedSeconds,
} from '@/lib/tracker-metrics';
import { getCompanyDepartments } from '@/lib/company-departments';
import { DashboardDepartmentFilter } from '@/components/company-admin/DashboardDepartmentFilter';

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

export default async function CompanyAdminDashboard({
  searchParams,
}: {
  searchParams?: Promise<{ department?: string }>;
}) {
  const query = searchParams ? await searchParams : {};
  const requestedDept = query.department || '';
  const companyContext = await requireAdminCompany('/company-admin');
  await cleanupStaleCompanySessions(companyContext.companyId);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const sevenDaysAgo = new Date(todayStart);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const userScope = { companyId: companyContext.companyId, role: { in: ['EMPLOYEE', 'ADMIN'] } };

  const [loadedCompany, rawWeekEntries, rawActivitiesToday, rawScreenshotsToday, deptState, todayActGroups] = await Promise.all([
    prisma.company.findUnique({
      where: { id: companyContext.companyId },
      select: {
        name: true,
        plan: true,
        paidSeats: true,
        subscriptionStatus: true,
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            status: true,
            plan: true,
          },
        },
        users: {
          where: { role: { in: ['EMPLOYEE', 'ADMIN'] } },
          select: { id: true, name: true, email: true, avatarUrl: true },
          orderBy: { name: 'asc' },
          take: 200,
        },
        projects: {
          select: { id: true, name: true },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
      },
    }),
    prisma.timeEntry.findMany({
      where: {
        user: userScope,
        startTime: { gte: sevenDaysAgo },
      },
      select: {
        id: true,
        userId: true,
        startTime: true,
        endTime: true,
        duration: true,
        description: true,
        user: { select: { name: true, email: true, avatarUrl: true } },
        project: { select: { name: true } },
      },
      orderBy: { startTime: 'desc' },
      take: 1500,
    }),
    prisma.activityLog.findMany({
      where: {
        user: userScope,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
      select: { activeApps: true, userId: true, createdAt: true, productivityScore: true },
      orderBy: { createdAt: 'desc' },
      take: 2000,
    }),
    prisma.screenshot.findMany({
      where: {
        user: userScope,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
      select: {
        id: true,
        userId: true,
        imageUrl: true,
        createdAt: true,
        user: { select: { name: true, email: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    }),
    getCompanyDepartments(companyContext.companyId),
    prisma.activityLog.groupBy({
      by: ['userId'],
      where: {
        user: userScope,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
      _avg: { productivityScore: true },
      _count: { _all: true },
    }),
  ]);

  const validDeptId =
    requestedDept === 'unassigned' || deptState.departments.some((d) => d.id === requestedDept)
      ? requestedDept
      : '';

  const allEmployees = loadedCompany?.users || [];
  const employees = validDeptId
    ? allEmployees.filter((u) => {
        const uDept = deptState.assignments[u.id] || '';
        return validDeptId === 'unassigned' ? !uDept : uDept === validDeptId;
      })
    : allEmployees;
  const allowedIds = validDeptId ? new Set(employees.map((u) => u.id)) : null;

  const weekEntries = allowedIds ? rawWeekEntries.filter((e) => allowedIds.has(e.userId)) : rawWeekEntries;
  const activitiesToday = allowedIds
    ? rawActivitiesToday.filter((a) => allowedIds.has(a.userId))
    : rawActivitiesToday;
  const screenshotsToday = (
    allowedIds ? rawScreenshotsToday.filter((s) => allowedIds.has(s.userId)) : rawScreenshotsToday
  ).slice(0, 6);

  const latestSub = loadedCompany?.subscriptions?.[0];
  const subStatus = latestSub?.status || loadedCompany?.subscriptionStatus || 'Active';
  const statusMeta = getSubscriptionStatusMeta(subStatus);

  const companyName = loadedCompany?.name || companyContext.companyName;
  const paidSeats = loadedCompany?.paidSeats || 0;
  const projects = loadedCompany?.projects || [];

  // Split today's entries vs 7-day chart buckets
  const timeEntriesToday = weekEntries.filter(
    (e) => e.startTime >= todayStart || e.endTime === null || (e.endTime && e.endTime >= todayStart)
  );
  const totalSecondsToday = totalTrackedSeconds(timeEntriesToday, todayStart, todayEnd);

  // Per-employee time-weighted active seconds (never mix multiple employees' timestamps in one stream!)
  const todayActByUser = new Map<string, { avg: number; count: number }>();
  for (const g of todayActGroups) {
    if (allowedIds && !allowedIds.has(g.userId)) continue;
    if (typeof g._avg.productivityScore === 'number' && g._count._all > 0) {
      todayActByUser.set(g.userId, {
        avg: Math.max(0, Math.min(100, g._avg.productivityScore)),
        count: g._count._all,
      });
    }
  }
  let totalActiveSecondsToday = 0;
  for (const emp of employees) {
    const empEntries = timeEntriesToday.filter((e) => e.userId === emp.id);
    const empSec = totalTrackedSeconds(empEntries, todayStart, todayEnd);
    if (empSec <= 0) continue;
    const st = todayActByUser.get(emp.id);
    if (st) {
      const sampled = Math.min(empSec, st.count * 30);
      totalActiveSecondsToday += Math.round(Math.min(empSec, sampled * (st.avg / 100)));
    }
  }
  const avgActivity =
    totalSecondsToday > 0
      ? Math.min(100, Math.max(0, Math.round((totalActiveSecondsToday / totalSecondsToday) * 100)))
      : 0;

  // 7-day bar chart buckets
  const dayBuckets: { dateStr: string; dayLabel: string; seconds: number; isToday: boolean }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayStart);
    d.setDate(d.getDate() - i);
    dayBuckets.push({
      dateStr: getLocalDateStr(d),
      dayLabel: d.toLocaleDateString('en-US', { weekday: 'short' }),
      seconds: 0,
      isToday: i === 0,
    });
  }
  const bucketMap = new Map(dayBuckets.map((b) => [b.dateStr, b]));
  for (const entry of weekEntries) {
    const b = bucketMap.get(getLocalDateStr(new Date(entry.startTime)));
    if (!b) continue;
    const secs =
      entry.duration != null
        ? entry.duration
        : entry.endTime
        ? Math.max(0, Math.floor((new Date(entry.endTime).getTime() - new Date(entry.startTime).getTime()) / 1000))
        : Math.max(0, Math.floor((now.getTime() - new Date(entry.startTime).getTime()) / 1000));
    b.seconds += Math.min(secs, 24 * 3600);
  }

  const totalWeekSeconds = dayBuckets.reduce((sum, b) => sum + b.seconds, 0);
  const maxDaySeconds = Math.max(...dayBuckets.map((b) => b.seconds), 3600);

  // Per-employee stats today
  const employeeStats = employees
    .map((emp) => {
      const empEntries = timeEntriesToday.filter((e) => e.userId === emp.id);
      const secs = totalTrackedSeconds(empEntries, todayStart, todayEnd);
      const isOnline = empEntries.some((e) => e.endTime === null);
      const activeProject = empEntries.find((e) => e.endTime === null)?.project?.name || null;
      return { ...emp, secondsToday: secs, isOnline, activeProject };
    })
    .sort((a, b) => Number(b.isOnline) - Number(a.isOnline) || b.secondsToday - a.secondsToday);

  const onlineCount = employeeStats.filter((e) => e.isOnline).length;
  const seatPct = paidSeats > 0 ? Math.min(100, Math.round((employees.length / paidSeats) * 100)) : 0;

  // Top apps today
  const globalAppTimes = aggregateAppUsage(activitiesToday);
  const totalAppSeconds = Object.values(globalAppTimes).reduce((a, b) => a + b, 0);
  const colorPalette = ['#10b981', '#0ea5e9', '#3b82f6', '#f59e0b', '#8b5cf6'];
  const topApps = Object.entries(globalAppTimes)
    .map(([name, seconds], idx) => ({
      name,
      code: name.substring(0, 2).toUpperCase(),
      color: colorPalette[idx % colorPalette.length],
      seconds,
      percent: totalAppSeconds > 0 ? Math.round((seconds / totalAppSeconds) * 100) : 0,
      isUnproductive: isUnproductiveAppName(name),
    }))
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, 5);

  const normalizedScreenshots = screenshotsToday.map((s) => {
    let url = s.imageUrl;
    if (url && url.includes('pub-your-r2-dev-url.r2.dev')) {
      const parts = url.split('/');
      url = `/api/tracker/screenshots/image?file=${parts.slice(parts.length - 3).join('/')}`;
    }
    return { ...s, imageUrl: url };
  });

  const todayDateStr = getLocalDateStr(now);
  const actColor =
    totalSecondsToday === 0
      ? '#94a3b8'
      : avgActivity >= 70
      ? '#059669'
      : avgActivity >= 40
      ? '#d97706'
      : '#dc2626';
  const actLabel =
    totalSecondsToday === 0
      ? 'No activity yet'
      : avgActivity >= 70
      ? 'High Focus'
      : avgActivity >= 40
      ? 'Moderate'
      : 'Low Activity';

  const awards = await getCompanyPerformanceAwards(companyContext.companyId, companyName);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* PERFORMANCE AWARDS & SOCIAL SHARE */}
      <PerformanceAwardsCard awards={awards} />

      {/* HERO HEADER */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.55rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
              {companyName} Overview
            </h1>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
                fontSize: '0.73rem',
                fontWeight: 700,
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                backgroundColor: onlineCount > 0 ? '#ecfdf5' : '#f1f5f9',
                color: onlineCount > 0 ? '#059669' : '#64748b',
                border: `1px solid ${onlineCount > 0 ? '#a7f3d0' : '#e2e8f0'}`,
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: onlineCount > 0 ? '#10b981' : '#94a3b8',
                }}
              />
              {onlineCount > 0 ? `${onlineCount} Tracking Live` : 'No Active Timers'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', margin: '0.35rem 0 0', flexWrap: 'wrap' }}>
            <span style={{ color: '#64748b', fontSize: '0.86rem' }}>
              {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} • Real-time workforce pulse
            </span>
            <span style={{ color: '#cbd5e1' }}>•</span>
            <Link
              href="/company-admin/subscriptions"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.18rem 0.65rem',
                backgroundColor: statusMeta.bg,
                color: statusMeta.color,
                border: `1px solid ${statusMeta.border}`,
                borderRadius: '99px',
                fontSize: '0.72rem',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: statusMeta.dot, display: 'inline-block' }} />
              Subscription: {statusMeta.label}
            </Link>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <DashboardDepartmentFilter
            departments={deptState.departments}
            selectedDepartmentId={validDeptId}
          />
          <Link href="/company-admin/timesheets" style={secondaryActionBtn}>
            Timesheets
          </Link>
          <Link href="/company-admin/reports" style={secondaryActionBtn}>
            Reports
          </Link>
          <Link href="/company-admin/employees" style={primaryActionBtn}>
            + Manage Team
          </Link>
        </div>
      </div>

      {/* FREE EXPLORATION BANNER */}
      {paidSeats <= 0 && (
        <div
          style={{
            backgroundColor: '#052e16',
            border: '1px solid #166534',
            borderRadius: '14px',
            padding: '1.25rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            boxShadow: '0 4px 14px rgba(16, 185, 129, 0.1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                backgroundColor: 'rgba(16, 185, 129, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.35rem',
                flexShrink: 0,
              }}
            >
              🚀
            </div>
            <div>
              <div style={{ fontSize: '0.96rem', fontWeight: 800, color: '#f8fafc' }}>
                Welcome to your workspace! You are in Free Exploration Mode
              </div>
              <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                Feel free to set up projects, customize work hour targets, and test reports. When you are ready to invite your employees and monitor tracking, activate your subscription.
              </div>
            </div>
          </div>
          <Link
            href="/company-admin/subscriptions"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.62rem 1.35rem',
              borderRadius: '9px',
              backgroundColor: '#10b981',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.85rem',
              textDecoration: 'none',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
            }}
          >
            Choose Subscription Plan →
          </Link>
        </div>
      )}

      {/* 4 EXECUTIVE KPI CARDS */}
      <div className="admin-kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))', gap: '1rem' }}>
        {/* Team & Seats */}
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>TEAM &amp; SEATS</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#10b981' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem' }}>
            <span style={kpiVal}>{employees.length}</span>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#64748b' }}>
              / {paidSeats} seats
            </span>
          </div>
          <div style={{ height: '5px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', marginTop: '0.15rem' }}>
            <div style={{ width: `${seatPct}%`, height: '100%', backgroundColor: '#10b981', borderRadius: '999px' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.45rem', fontSize: '0.74rem' }}>
            <span style={{ color: '#64748b' }}>Plan: <strong style={{ color: '#0f172a' }}>{loadedCompany?.plan || 'PRO'}</strong></span>
            <Link href="/company-admin/subscriptions" style={{ color: statusMeta.color, fontWeight: 700, textDecoration: 'none' }}>
              ● {statusMeta.label}
            </Link>
          </div>
        </div>

        {/* Time Logged Today */}
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>TIME LOGGED TODAY</span>
            <span style={{ ...kpiIcon, backgroundColor: '#eff6ff', color: '#14b268' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{formatDuration(totalSecondsToday)}</div>
          <div style={kpiSub}>
            Last 7 days: <strong style={{ color: '#0f172a' }}>{formatDuration(totalWeekSeconds)}</strong>
          </div>
        </div>

        {/* Average Activity */}
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>AVERAGE ACTIVITY</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#059669' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <span style={{ ...kpiVal, color: actColor }}>{avgActivity}%</span>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '0.15rem 0.52rem',
                borderRadius: '999px',
                backgroundColor: totalSecondsToday === 0 ? '#f1f5f9' : avgActivity >= 70 ? '#ecfdf5' : avgActivity >= 40 ? '#fef3c7' : '#fef2f2',
                color: actColor,
              }}
            >
              {actLabel}
            </span>
          </div>
          <div style={{ height: '5px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', marginTop: '0.15rem' }}>
            <div style={{ width: `${avgActivity}%`, height: '100%', backgroundColor: actColor, borderRadius: '999px' }} />
          </div>
        </div>

        {/* Projects & Captures */}
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>PROJECTS &amp; CAPTURES</span>
            <span style={{ ...kpiIcon, backgroundColor: '#f5f3ff', color: '#7c3aed' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{projects.length}</div>
          <div style={kpiSub}>
            {normalizedScreenshots.length} screenshot{normalizedScreenshots.length === 1 ? '' : 's'} captured today
          </div>
        </div>
      </div>

      {/* MIDDLE ANALYTICS GRID: 7-DAY HOURS CHART + TEAM PRESENCE */}
      <div className="dash-analytics-grid">
        <style
          dangerouslySetInnerHTML={{
            __html: `
              .admin-kpi-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(215px, 1fr));
                gap: 1rem;
              }
              @media (max-width: 640px) {
                .admin-kpi-grid {
                  grid-template-columns: 1fr 1fr !important;
                  gap: 0.75rem !important;
                }
              }
              @media (max-width: 380px) {
                .admin-kpi-grid {
                  grid-template-columns: 1fr !important;
                }
              }
              .dash-analytics-grid {
                display: grid;
                grid-template-columns: 1fr;
                gap: 1.25rem;
                align-items: start;
              }
              @media (min-width: 1024px) {
                .dash-analytics-grid {
                  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
                }
              }
            `,
          }}
        />

        {/* 7-Day Team Hours Bar Chart */}
        <div style={panelCard}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Team Hours — Last 7 Days</h2>
              <p style={panelSub}>Daily aggregated work duration across all employees</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#94a3b8', letterSpacing: '0.05em' }}>
                7-DAY TOTAL
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#059669' }}>
                {formatDuration(totalWeekSeconds)}
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '1.4rem 1.35rem 1.15rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: '0.65rem',
              alignItems: 'end',
              height: '205px',
            }}
          >
            {dayBuckets.map((day) => {
              const barPct = day.seconds > 0 ? Math.max(10, Math.round((day.seconds / maxDaySeconds) * 100)) : 6;
              return (
                <div
                  key={day.dateStr}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    height: '100%',
                    gap: '0.45rem',
                  }}
                >
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: day.isToday ? '#059669' : day.seconds > 0 ? '#475569' : '#cbd5e1' }}>
                    {day.seconds > 0 ? formatDuration(day.seconds) : '0m'}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '40px',
                      height: `${barPct}%`,
                      borderRadius: '8px 8px 4px 4px',
                      background: day.isToday
                        ? 'linear-gradient(180deg, #34d399 0%, #059669 100%)'
                        : day.seconds > 0
                        ? 'linear-gradient(180deg, #86efac 0%, #10b981 100%)'
                        : '#f1f5f9',
                      border: day.isToday ? '1px solid #059669' : day.seconds > 0 ? '1px solid #10b981' : '1px solid #e2e8f0',
                    }}
                  />
                  <span style={{ fontSize: '0.73rem', fontWeight: day.isToday ? 700 : 500, color: day.isToday ? '#0f172a' : '#64748b' }}>
                    {day.isToday ? 'Today' : day.dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Team Presence */}
        <div style={panelCard}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Team Presence ({employees.length})</h2>
              <p style={panelSub}>{onlineCount} online • {employees.length - onlineCount} offline</p>
            </div>
            <Link href="/company-admin/employees" style={linkAction}>
              Manage →
            </Link>
          </div>

          <div style={{ padding: '0.65rem 1.25rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '240px', overflowY: 'auto' }}>
            {employeeStats.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 0.5rem', color: '#94a3b8', fontSize: '0.84rem' }}>
                No employees added yet.
              </div>
            ) : (
              employeeStats.slice(0, 8).map((emp) => (
                <Link
                  key={emp.id}
                  href={`/company-admin/reports/${emp.id}?from=${todayDateStr}&to=${todayDateStr}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.65rem 0.8rem',
                    borderRadius: '10px',
                    backgroundColor: emp.isOnline ? '#f0fdf4' : '#f8fafc',
                    border: `1px solid ${emp.isOnline ? '#bbf7d0' : '#f1f5f9'}`,
                    textDecoration: 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <div
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '50%',
                          backgroundColor: '#ecfdf5',
                          color: '#059669',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.76rem',
                          overflow: 'hidden',
                          border: emp.avatarUrl ? '1px solid #cbd5e1' : 'none',
                        }}
                      >
                        {emp.avatarUrl ? (
                          <img
                            src={emp.avatarUrl}
                            alt={emp.name || emp.email}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          (emp.name || emp.email).substring(0, 2).toUpperCase()
                        )}
                      </div>
                      <span
                        style={{
                          position: 'absolute',
                          right: 0,
                          bottom: 0,
                          width: '9px',
                          height: '9px',
                          borderRadius: '50%',
                          backgroundColor: emp.isOnline ? '#10b981' : '#cbd5e1',
                          border: '2px solid #ffffff',
                        }}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {emp.name || 'Unnamed'}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {emp.activeProject ? `Working on ${emp.activeProject}` : emp.email}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: emp.secondsToday > 0 ? '#0f172a' : '#94a3b8' }}>
                      {formatDuration(emp.secondsToday)}
                    </div>
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: emp.isOnline ? '#059669' : '#94a3b8' }}>
                      {emp.isOnline ? 'Online' : 'Offline'}
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM GRID: RECENT TIME ENTRIES + APPS & SCREENSHOTS */}
      <div className="dash-analytics-grid">
        {/* Recent Time Entries Today */}
        <div style={panelCard}>
          <div style={panelHeader}>
            <div>
              <h2 style={panelTitle}>Recent Time Entries (Today)</h2>
              <p style={panelSub}>Latest tracked work sessions across your team</p>
            </div>
            <Link href="/company-admin/reports" style={linkAction}>
              View Reports →
            </Link>
          </div>

          {timeEntriesToday.length === 0 ? (
            <div style={emptyStateBox}>
              <div style={emptyIconBox}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#334155' }}>No sessions logged today yet</div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Live employee sessions will stream here automatically once tracking starts.
              </div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '520px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={thStyle}>Employee</th>
                    <th style={thStyle}>Project</th>
                    <th style={thStyle}>Time Span</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {timeEntriesToday.slice(0, 8).map((entry) => {
                    const isRunning = entry.endTime === null;
                    const secs =
                      entry.duration != null
                        ? entry.duration
                        : Math.max(0, Math.floor((now.getTime() - new Date(entry.startTime).getTime()) / 1000));
                    return (
                      <tr key={entry.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={tdStyle}>
                          <Link
                            href={`/company-admin/reports/${entry.userId}?from=${todayDateStr}&to=${todayDateStr}`}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', fontWeight: 600, fontSize: '0.84rem', color: '#0f172a', textDecoration: 'none' }}
                          >
                            <span
                              style={{
                                width: '26px',
                                height: '26px',
                                borderRadius: '50%',
                                backgroundColor: '#ecfdf5',
                                color: '#059669',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                overflow: 'hidden',
                                flexShrink: 0,
                                border: entry.user?.avatarUrl ? '1px solid #cbd5e1' : '1px solid #d1fae5',
                              }}
                            >
                              {entry.user?.avatarUrl ? (
                                <img
                                  src={entry.user.avatarUrl}
                                  alt={entry.user?.name || entry.user?.email || 'Employee'}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                              ) : (
                                (entry.user?.name || entry.user?.email || 'U').substring(0, 2).toUpperCase()
                              )}
                            </span>
                            <span>{entry.user?.name || entry.user?.email}</span>
                          </Link>
                        </td>
                        <td style={tdStyle}>
                          <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#475569', backgroundColor: '#f1f5f9', padding: '0.18rem 0.55rem', borderRadius: '6px' }}>
                            {entry.project?.name || 'No Project'}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.8rem', color: '#64748b' }}>
                          <LocalTime iso={new Date(entry.startTime).toISOString()} fallback={formatClockTime(entry.startTime)} /> —{' '}
                          {isRunning ? (
                            <span style={{ color: '#059669', fontWeight: 700 }}>Active</span>
                          ) : (
                            <LocalTime iso={new Date(entry.endTime!).toISOString()} fallback={formatClockTime(entry.endTime!)} />
                          )}
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, fontSize: '0.84rem', color: '#0f172a' }}>
                          {formatDuration(secs)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Stack: Top Apps + Recent Screenshots */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Top Active Apps Today */}
          <div style={panelCard}>
            <div style={panelHeader}>
              <div>
                <h2 style={panelTitle}>Top Applications Today</h2>
                <p style={panelSub}>Most used software across team</p>
              </div>
              <Link href="/company-admin/apps" style={linkAction}>
                View All →
              </Link>
            </div>

            {topApps.length === 0 ? (
              <div style={{ ...emptyStateBox, padding: '1.75rem 1.25rem' }}>
                <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>No application usage logged today yet.</div>
              </div>
            ) : (
              <div style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                {topApps.map((app) => (
                  <div key={app.name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', marginBottom: '0.3rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{app.name}</span>
                        {app.isUnproductive && (
                          <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#dc2626', backgroundColor: '#fef2f2', padding: '0.08rem 0.4rem', borderRadius: '999px' }}>
                            Unproductive
                          </span>
                        )}
                      </div>
                      <span style={{ color: '#64748b', fontWeight: 600 }}>
                        {formatDuration(app.seconds)} ({app.percent}%)
                      </span>
                    </div>
                    <div style={{ height: '6px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.max(4, app.percent)}%`,
                          height: '100%',
                          backgroundColor: app.isUnproductive ? '#f43f5e' : app.color,
                          borderRadius: '999px',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Screenshots Today */}
          <div style={panelCard}>
            <div style={panelHeader}>
              <div>
                <h2 style={panelTitle}>Recent Screenshots</h2>
                <p style={panelSub}>Latest desktop captures today</p>
              </div>
              <Link href="/company-admin/screenshots" style={linkAction}>
                Open Feed →
              </Link>
            </div>

            {normalizedScreenshots.length === 0 ? (
              <div style={{ ...emptyStateBox, padding: '1.75rem 1.25rem' }}>
                <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>No screenshots captured today yet.</div>
              </div>
            ) : (
              <div style={{ padding: '1rem 1.25rem', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.7rem' }}>
                {normalizedScreenshots.slice(0, 4).map((shot) => (
                  <Link
                    key={shot.id}
                    href="/company-admin/screenshots"
                    style={{
                      display: 'block',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#f8fafc',
                      textDecoration: 'none',
                    }}
                  >
                    <img
                      src={shot.imageUrl}
                      alt="Screenshot"
                      style={{ width: '100%', height: '82px', objectFit: 'cover', display: 'block' }}
                    />
                    <div style={{ padding: '0.35rem 0.55rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                      <span style={{ fontWeight: 600, color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {shot.user?.name || shot.user?.email}
                      </span>
                      <span style={{ flexShrink: 0 }}>
                        <LocalTime iso={new Date(shot.createdAt).toISOString()} fallback={formatClockTime(shot.createdAt)} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const primaryActionBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.4rem',
  padding: '0.55rem 1.05rem',
  borderRadius: '10px',
  backgroundColor: '#10b981',
  color: '#ffffff',
  fontSize: '0.83rem',
  fontWeight: 700,
  textDecoration: 'none',
  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
};

const secondaryActionBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '0.52rem 0.92rem',
  borderRadius: '10px',
  border: '1px solid #e2e8f0',
  backgroundColor: '#ffffff',
  color: '#334155',
  fontSize: '0.82rem',
  fontWeight: 600,
  textDecoration: 'none',
};

const kpiCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  padding: '1.15rem 1.25rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.42rem',
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
};

const kpiTop: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
};

const kpiLabel: React.CSSProperties = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: '#64748b',
  letterSpacing: '0.05em',
};

const kpiIcon: React.CSSProperties = {
  width: '32px',
  height: '32px',
  borderRadius: '9px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const kpiVal: React.CSSProperties = {
  fontSize: '1.65rem',
  fontWeight: 800,
  color: '#0f172a',
  letterSpacing: '-0.02em',
  lineHeight: 1.15,
};

const kpiSub: React.CSSProperties = {
  fontSize: '0.75rem',
  color: '#64748b',
};

const panelCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
  overflow: 'hidden',
};

const panelHeader: React.CSSProperties = {
  padding: '1rem 1.25rem',
  borderBottom: '1px solid #f1f5f9',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '0.75rem',
};

const panelTitle: React.CSSProperties = {
  margin: 0,
  fontSize: '0.98rem',
  fontWeight: 700,
  color: '#0f172a',
};

const panelSub: React.CSSProperties = {
  margin: '0.15rem 0 0',
  fontSize: '0.76rem',
  color: '#64748b',
};

const linkAction: React.CSSProperties = {
  fontSize: '0.78rem',
  fontWeight: 700,
  color: '#059669',
  textDecoration: 'none',
  whiteSpace: 'nowrap',
};

const emptyStateBox: React.CSSProperties = {
  padding: '2.5rem 1.25rem',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  gap: '0.4rem',
};

const emptyIconBox: React.CSSProperties = {
  width: '42px',
  height: '42px',
  borderRadius: '12px',
  backgroundColor: '#f1f5f9',
  color: '#94a3b8',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: '0.15rem',
};

const thStyle: React.CSSProperties = {
  padding: '0.8rem 1.2rem',
  textAlign: 'left',
  fontSize: '0.7rem',
  fontWeight: 700,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
};

const tdStyle: React.CSSProperties = {
  padding: '0.85rem 1.2rem',
  verticalAlign: 'middle',
};
