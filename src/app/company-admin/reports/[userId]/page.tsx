import React from 'react';
import { LocalTime } from '@/components/ui/LocalTime';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { clampDateRange, requireAdminCompany } from '@/lib/company-admin';
import { cleanupStaleUserSessions } from '@/lib/tracker-api';
import { activityMetrics, aggregateAppUsage, totalTrackedSeconds } from '@/lib/tracker-metrics';
import { RangeQuickNav } from '../RangeQuickNav';
import { EmployeeReportPdfButton } from './EmployeeReportPdfButton';

export const dynamic = 'force-dynamic';

function formatDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '0m';
  if (seconds < 60) return `${seconds}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

function getLocalDateStr(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateReadable(iso: string) {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return iso;
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function parseRange(fromStr: string, toStr: string) {
  const [fy, fm, fd] = fromStr.split('-').map(Number);
  const [ty, tm, td] = toStr.split('-').map(Number);
  const fromDateOrig = new Date(fy, fm - 1, fd, 0, 0, 0, 0);
  const toDateOrig = new Date(ty, tm - 1, td, 23, 59, 59, 999);
  return clampDateRange(fromDateOrig, toDateOrig);
}

export default async function EmployeeReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { userId } = await params;
  const query = await searchParams;
  const todayStr = getLocalDateStr(new Date());
  const fromStr = query.from || todayStr;
  const toStr = query.to || todayStr;
  const { fromDate, toDate } = parseRange(fromStr, toStr);
  const company = await requireAdminCompany(`/company-admin/reports/${userId}`);
  await cleanupStaleUserSessions(userId);

  const [user, companyRecord] = await Promise.all([
    prisma.user.findFirst({
      where: { id: userId, companyId: company.companyId },
      select: { id: true, name: true, email: true, avatarUrl: true },
    }),
    prisma.company.findUnique({
      where: { id: company.companyId },
      select: { dailyTargetHours: true },
    }),
  ]);
  const dailyTargetHours = companyRecord?.dailyTargetHours ?? 8.0;
  const daysInRange = Math.max(1, Math.round((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)));
  const expectedSeconds = Math.round(daysInRange * dailyTargetHours * 3600);

  if (!user) {
    return (
      <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '3rem', textAlign: 'center' }}>
        <p style={{ color: '#64748b', marginBottom: '1rem' }}>Employee not found.</p>
        <Link href="/company-admin/reports" style={{ color: '#10b981', fontWeight: 700, textDecoration: 'none' }}>
          ← Back to Reports
        </Link>
      </div>
    );
  }

  const [timeEntries, activities, screenshots] = await Promise.all([
    prisma.timeEntry.findMany({
      where: {
        userId: user.id,
        startTime: { lte: toDate },
        OR: [{ endTime: null }, { endTime: { gte: fromDate } }],
      },
      select: {
        id: true,
        startTime: true,
        endTime: true,
        duration: true,
        description: true,
        project: { select: { name: true } },
      },
      orderBy: { startTime: 'desc' },
      take: 500,
    }),
    prisma.activityLog.findMany({
      where: { userId: user.id, createdAt: { gte: fromDate, lte: toDate } },
      select: { id: true, createdAt: true, productivityScore: true, activeApps: true },
      orderBy: { createdAt: 'desc' },
      take: 30000,
    }),
    prisma.screenshot.findMany({
      where: { userId: user.id, createdAt: { gte: fromDate, lte: toDate } },
      select: { id: true, imageUrl: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
  ]);

  const validActivities = activities.filter((activity) => {
    const logTime = new Date(activity.createdAt).getTime();
    return timeEntries.some((entry) => {
      if (entry.duration === 0) return false;
      const entryStart = new Date(entry.startTime).getTime();
      const entryEnd = entry.endTime ? new Date(entry.endTime).getTime() : Date.now();
      return logTime >= entryStart - 10000 && logTime <= entryEnd + 10000;
    });
  });

  const totalSeconds = totalTrackedSeconds(timeEntries, fromDate, toDate);
  const metrics = activityMetrics(validActivities, totalSeconds);
  const isLiveNow = timeEntries.some((e) => e.endTime === null);

  const appMap = aggregateAppUsage(validActivities);
  const topApps = Object.entries(appMap)
    .map(([name, seconds]) => ({ name, seconds }))
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, 6);
  const totalAppSeconds = topApps.reduce((sum, a) => sum + a.seconds, 0) || 1;

  const rangeLabel =
    fromStr === toStr
      ? formatDateReadable(fromStr)
      : `${formatDateReadable(fromStr)} — ${formatDateReadable(toStr)}`;

  const actColor =
    totalSeconds === 0
      ? '#94a3b8'
      : metrics.averageScore >= 70
      ? '#059669'
      : metrics.averageScore >= 40
      ? '#d97706'
      : '#dc2626';

  const actBg =
    totalSeconds === 0
      ? '#f1f5f9'
      : metrics.averageScore >= 70
      ? '#ecfdf5'
      : metrics.averageScore >= 40
      ? '#fef3c7'
      : '#fef2f2';

  const healthText =
    totalSeconds === 0
      ? 'No Activity'
      : metrics.averageScore >= 70
      ? 'Healthy'
      : metrics.averageScore >= 40
      ? 'Moderate'
      : 'Low Health';

  const pdfPayload = {
    employeeName: user.name || user.email,
    employeeEmail: user.email,
    companyName: company.companyName,
    dateRange: rangeLabel,
    summary: {
      totalTime: formatDuration(totalSeconds),
      activeTime: formatDuration(metrics.activeSeconds),
      idleTime: formatDuration(metrics.idleSeconds),
      avgActivity: metrics.averageScore,
      healthStatus: healthText,
      totalScreenshots: screenshots.length,
    },
    topApps: topApps.map((a) => ({
      name: a.name,
      duration: formatDuration(a.seconds),
      percentage: Math.round((a.seconds / totalAppSeconds) * 100),
    })),
    recentSessions: timeEntries.slice(0, 100).map((e) => ({
      project: e.project?.name || 'General Task',
      startTimeIso: new Date(e.startTime).toISOString(),
      endTimeIso: e.endTime ? new Date(e.endTime).toISOString() : null,
      startTime: new Date(e.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      endTime: e.endTime ? new Date(e.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Ongoing',
      duration: formatDuration(e.duration || 0),
    })),
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* BREADCRUMB */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem' }}>
        <Link
          href={`/company-admin/reports?from=${fromStr}&to=${toStr}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            color: '#64748b',
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          ← Reports Overview
        </Link>
        <span style={{ color: '#cbd5e1' }}>/</span>
        <span style={{ color: '#0f172a', fontWeight: 700 }}>{user.name || user.email}</span>
      </div>

      {/* PROFILE HERO HEADER */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '1.35rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div
            style={{
              width: '50px',
              height: '50px',
              borderRadius: '14px',
              backgroundColor: '#ecfdf5',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '1rem',
              flexShrink: 0,
              overflow: 'hidden',
              border: user.avatarUrl ? '1px solid #cbd5e1' : '1px solid #d1fae5',
            }}
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name || user.email}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              (user.name || user.email).substring(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
                {user.name || user.email}
              </h1>
              {isLiveNow && (
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    color: '#059669',
                    backgroundColor: '#ecfdf5',
                    border: '1px solid #a7f3d0',
                    padding: '0.15rem 0.55rem',
                    borderRadius: '999px',
                  }}
                >
                  ● Live Now
                </span>
              )}
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  padding: '0.18rem 0.65rem',
                  borderRadius: '999px',
                  backgroundColor: '#f1f5f9',
                  color: '#475569',
                }}
              >
                {rangeLabel}
              </span>
            </div>
            <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.2rem' }}>{user.email}</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <RangeQuickNav basePath={`/company-admin/reports/${user.id}`} fromStr={fromStr} toStr={toStr} />
          <EmployeeReportPdfButton data={pdfPayload} />
          <Link
            href={`/company-admin/reports/${user.id}/screenshots?from=${fromStr}&to=${toStr}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.5rem 0.95rem',
              borderRadius: '10px',
              backgroundColor: '#10b981',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            Open Gallery ({screenshots.length}) →
          </Link>
        </div>
      </div>

      {/* 4 KPI CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>TIME LOGGED</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#10b981' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{formatDuration(totalSeconds)}</div>
          <div style={kpiSub}>
            Active {formatDuration(metrics.activeSeconds)} • Idle {formatDuration(metrics.idleSeconds)}
          </div>
          <div style={{ marginTop: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
              Target: {dailyTargetHours}h/day ({formatDuration(expectedSeconds)})
            </span>
            {totalSeconds >= expectedSeconds ? (
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#059669', backgroundColor: '#ecfdf5', padding: '0.1rem 0.4rem', borderRadius: '6px' }}>
                ✓ Target Met (+{formatDuration(totalSeconds - expectedSeconds)})
              </span>
            ) : (
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#dc2626', backgroundColor: '#fef2f2', padding: '0.1rem 0.4rem', borderRadius: '6px' }}>
                Shortfall (-{formatDuration(expectedSeconds - totalSeconds)})
              </span>
            )}
          </div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>AVERAGE ACTIVITY</span>
            <span style={{ ...kpiIcon, backgroundColor: '#ecfdf5', color: '#059669' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
            <div style={{ ...kpiVal, color: actColor }}>{metrics.averageScore}%</div>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: actColor,
                backgroundColor: actBg,
                padding: '0.12rem 0.55rem',
                borderRadius: '999px',
                border: `1px solid ${actColor}25`,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
              }}
            >
              <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: actColor }} />
              Health: {healthText}
            </span>
          </div>
          <div style={{ height: '5px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', marginTop: '0.2rem' }}>
            <div style={{ width: `${metrics.averageScore}%`, height: '100%', backgroundColor: actColor, borderRadius: '999px' }} />
          </div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>WORK SESSIONS</span>
            <span style={{ ...kpiIcon, backgroundColor: '#eff6ff', color: '#14b268' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{timeEntries.length}</div>
          <div style={kpiSub}>{activities.length} activity heartbeats recorded</div>
        </div>

        <div style={kpiCard}>
          <div style={kpiTop}>
            <span style={kpiLabel}>SCREENSHOTS</span>
            <span style={{ ...kpiIcon, backgroundColor: '#f5f3ff', color: '#7c3aed' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
          </div>
          <div style={kpiVal}>{screenshots.length}</div>
          <div style={kpiSub}>Captured in selected date range</div>
        </div>
      </div>

      {/* TIME ENTRIES TABLE */}
      <div style={sectionCard}>
        <div style={sectionHead}>
          <div>
            <h2 style={sectionTitle}>Time Entries ({timeEntries.length})</h2>
            <p style={sectionSub}>Tracked sessions with project assignment and duration</p>
          </div>
        </div>

        {timeEntries.length === 0 ? (
          <div style={emptyBox}>
            <div style={emptyIcon}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div style={{ fontWeight: 700, color: '#334155', fontSize: '0.9rem' }}>No time entries logged</div>
            <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              No sessions were recorded for {rangeLabel}. Try selecting Last 7 Days or Last 30 Days above.
            </div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '620px', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={thStyle}>Project / Task</th>
                  <th style={thStyle}>Start Time</th>
                  <th style={thStyle}>End Time</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Duration</th>
                </tr>
              </thead>
              <tbody>
                {timeEntries.map((entry) => {
                  const isRunning = entry.endTime === null;
                  const secs =
                    entry.duration != null
                      ? entry.duration
                      : Math.max(0, Math.floor((Date.now() - new Date(entry.startTime).getTime()) / 1000));
                  return (
                    <tr key={entry.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.86rem' }}>
                          {entry.project?.name || 'No Project'}
                        </div>
                        {entry.description && (
                          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>
                            {entry.description}
                          </div>
                        )}
                      </td>
                      <td style={{ ...tdStyle, color: '#334155', fontSize: '0.84rem' }}>
                        {new Date(entry.startTime).toLocaleString()}
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.84rem' }}>
                        {isRunning ? (
                          <span style={{ color: '#059669', backgroundColor: '#ecfdf5', padding: '0.2rem 0.6rem', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 700 }}>
                            ● Active Now
                          </span>
                        ) : (
                          <span style={{ color: '#64748b' }}>{new Date(entry.endTime!).toLocaleString()}</span>
                        )}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>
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

      {/* 2-COLUMN: TOP APPS + ACTIVITY LOGS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
        {/* Top Apps */}
        <div style={sectionCard}>
          <div style={sectionHead}>
            <div>
              <h2 style={sectionTitle}>Top Applications ({topApps.length})</h2>
              <p style={sectionSub}>Most focused desktop tools during this period</p>
            </div>
          </div>
          {topApps.length === 0 ? (
            <div style={emptyBox}>
              <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>No application usage recorded in this range.</div>
            </div>
          ) : (
            <div style={{ padding: '1.15rem 1.35rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              {topApps.map((app) => {
                const pct = Math.max(4, Math.round((app.seconds / totalAppSeconds) * 100));
                return (
                  <div key={app.name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: '0.35rem' }}>
                      <span style={{ fontWeight: 600, color: '#0f172a' }}>{app.name}</span>
                      <span style={{ color: '#64748b', fontWeight: 600 }}>
                        {formatDuration(app.seconds)} ({pct}%)
                      </span>
                    </div>
                    <div style={{ height: '7px', backgroundColor: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', backgroundColor: '#10b981', borderRadius: '999px' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Activity Logs */}
        <div style={sectionCard}>
          <div style={sectionHead}>
            <div>
              <h2 style={sectionTitle}>Activity Logs ({activities.length})</h2>
              <p style={sectionSub}>Recent productivity score snapshots</p>
            </div>
          </div>
          {activities.length === 0 ? (
            <div style={emptyBox}>
              <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>No activity data in this range.</div>
            </div>
          ) : (
            <div style={{ maxHeight: '290px', overflowY: 'auto', padding: '0.5rem 1.35rem' }}>
              {activities.slice(0, 40).map((activity) => {
                const score = activity.productivityScore;
                const badgeColor = score >= 70 ? '#059669' : score >= 40 ? '#d97706' : '#dc2626';
                const badgeBg = score >= 70 ? '#ecfdf5' : score >= 40 ? '#fef3c7' : '#fef2f2';
                return (
                  <div
                    key={activity.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.6rem 0',
                      borderBottom: '1px solid #f1f5f9',
                      fontSize: '0.82rem',
                    }}
                  >
                    <span style={{ color: '#475569' }}>{new Date(activity.createdAt).toLocaleString()}</span>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        color: badgeColor,
                        backgroundColor: badgeBg,
                        padding: '0.16rem 0.55rem',
                        borderRadius: '999px',
                      }}
                    >
                      {score}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* SCREENSHOTS PREVIEW */}
      <div style={sectionCard}>
        <div style={sectionHead}>
          <div>
            <h2 style={sectionTitle}>Screenshots ({screenshots.length})</h2>
            <p style={sectionSub}>Latest visual captures from this range</p>
          </div>
          <Link
            href={`/company-admin/reports/${user.id}/screenshots?from=${fromStr}&to=${toStr}`}
            style={{
              padding: '0.42rem 0.85rem',
              borderRadius: '8px',
              backgroundColor: '#ecfdf5',
              color: '#059669',
              border: '1px solid #c7d2fe',
              fontSize: '0.78rem',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            Open Full Gallery →
          </Link>
        </div>

        {screenshots.length === 0 ? (
          <div style={emptyBox}>
            <div style={emptyIcon}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </div>
            <div style={{ fontWeight: 700, color: '#334155', fontSize: '0.9rem' }}>No screenshots found</div>
            <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              No screen captures were taken for {rangeLabel}.
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: '1.25rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
              gap: '0.85rem',
            }}
          >
            {screenshots.slice(0, 12).map((screenshot) => (
              <Link
                key={screenshot.id}
                href={`/company-admin/reports/${user.id}/screenshots?from=${fromStr}&to=${toStr}`}
                style={{
                  textDecoration: 'none',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc',
                  display: 'block',
                }}
              >
                <img
                  src={screenshot.imageUrl}
                  alt="Screenshot"
                  style={{ width: '100%', height: '105px', objectFit: 'cover', display: 'block' }}
                />
                <div style={{ padding: '0.4rem 0.6rem', fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
                  <LocalTime
                    iso={new Date(screenshot.createdAt).toISOString()}
                    fallback={new Date(screenshot.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const kpiCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  padding: '1.15rem 1.25rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.4rem',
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
  width: '30px',
  height: '30px',
  borderRadius: '8px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const kpiVal: React.CSSProperties = {
  fontSize: '1.6rem',
  fontWeight: 800,
  color: '#0f172a',
  letterSpacing: '-0.02em',
};

const kpiSub: React.CSSProperties = {
  fontSize: '0.75rem',
  color: '#64748b',
};

const sectionCard: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
  overflow: 'hidden',
};

const sectionHead: React.CSSProperties = {
  padding: '1.05rem 1.35rem',
  borderBottom: '1px solid #f1f5f9',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '1rem',
  flexWrap: 'wrap',
};

const sectionTitle: React.CSSProperties = {
  margin: 0,
  fontSize: '1rem',
  fontWeight: 700,
  color: '#0f172a',
};

const sectionSub: React.CSSProperties = {
  margin: '0.18rem 0 0',
  fontSize: '0.78rem',
  color: '#64748b',
};

const emptyBox: React.CSSProperties = {
  padding: '2.5rem 1.5rem',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.45rem',
  textAlign: 'center',
};

const emptyIcon: React.CSSProperties = {
  width: '44px',
  height: '44px',
  borderRadius: '12px',
  backgroundColor: '#f1f5f9',
  color: '#94a3b8',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: '0.2rem',
};

const thStyle: React.CSSProperties = {
  padding: '0.85rem 1.35rem',
  textAlign: 'left',
  fontSize: '0.72rem',
  fontWeight: 700,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
};

const tdStyle: React.CSSProperties = {
  padding: '0.9rem 1.35rem',
  verticalAlign: 'middle',
};
