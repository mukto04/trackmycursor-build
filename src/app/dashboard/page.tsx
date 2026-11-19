import React from 'react';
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
      company: {
        select: {
          id: true,
          name: true,
          plan: true,
          paidSeats: true,
          logoUrl: true,
        },
      },
    },
  });

  if (!user) {
    redirect('/login');
  }

  // Redirect admin/superadmin to their respective dashboards
  if (user.role === 'ADMIN') redirect('/company-admin');
  if (user.role === 'SUPERADMIN') redirect('/superadmin');

  // Verify company workspace subscription status
  const { checkCompanyAccess } = await import('@/lib/subscription-status');
  const access = await checkCompanyAccess(user.companyId);
  if (access.isFrozen) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white rounded-2xl border border-rose-200 text-center shadow-lg shadow-rose-100/50">
        <div className="text-5xl mb-4">🔒</div>
        <h2 className="text-2xl font-bold text-rose-900 mb-2">Workspace Access Paused</h2>
        <p className="text-slate-600 text-sm leading-relaxed mb-6">
          {access.reason === 'trial_expired'
            ? `Your company (${user.company?.name || 'Workspace'})'s 14-day free trial has ended. Time tracking and reports are currently paused.`
            : `Your company (${user.company?.name || 'Workspace'})'s account is temporarily frozen due to a pending subscription payment.`}
        </p>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-rose-700 text-xs font-semibold">
          Please contact your company administrator to reactivate your workspace.
        </div>
      </div>
    );
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const sevenDaysAgo = new Date(todayStart);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  // Parallel data fetching for instant response
  const [
    todayEntries,
    sevenDaysEntries,
    recentEntries,
    activeSession,
    todayActivities,
    todayScreenshotsCount,
    recentScreenshots,
    projects,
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
      take: 1000,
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
    prisma.project.findMany({
      where: {
        companyId: user.companyId,
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: 'asc' },
    }),
  ]);

  // Aggregate today's metrics
  const totalSecondsToday = totalTrackedSeconds(todayEntries, todayStart, todayEnd);
  const totalHoursToday = Math.floor(totalSecondsToday / 3600);
  const totalMinutesToday = Math.floor((totalSecondsToday % 3600) / 60);

  const focusMetrics = activityMetrics(todayActivities, totalSecondsToday);
  const avgActivity = focusMetrics.averageScore;

  // Aggregate 7 days total metrics
  const totalSecondsSevenDays = totalTrackedSeconds(sevenDaysEntries, sevenDaysAgo, todayEnd);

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

  const maxDailySeconds = Math.max(28800, ...dailyBreakdown.map((d) => d.seconds)); // Minimum 8 hours benchmark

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
  const companyName = user.company?.name || 'Workspace';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Executive Welcome Hero Header */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Welcome back, {employeeName} 👋
            </h1>
            {activeSession ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm animate-pulse">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Tracking Active • {activeSession.project?.name || 'General Task'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                Timer Idle • Ready to Track
              </span>
            )}
          </div>
          <p className="text-slate-500 text-sm">
            Here is your personal attendance, tracking, and productivity overview for{' '}
            <span className="font-semibold text-slate-700">
              {now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
            .
          </p>
        </div>

        {/* Quick Action Navigation Buttons */}
        <div className="flex items-center gap-3 flex-wrap">
          <Link
            href="/dashboard/timesheets"
            prefetch={false}
            className="px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5"
          >
            <span>⏱️</span> My Timesheets
          </Link>
          <Link
            href="/dashboard/screenshots"
            prefetch={false}
            className="px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5"
          >
            <span>📸</span> My Screenshots
          </Link>
          <a
            href="/desktop"
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-sm shadow-blue-500/20 transition-all flex items-center gap-1.5"
          >
            <span>🚀</span> Launch Web Tracker ↗
          </a>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Time Logged Today */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Time Logged Today</span>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {totalHoursToday}h {totalMinutesToday}m{' '}
              <span className="text-sm font-medium text-slate-400">
                {totalSecondsToday % 60}s
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                {formatDuration(totalSecondsSevenDays)} this week
              </span>
              <span className="text-xs text-slate-400">7-day total</span>
            </div>
          </div>
        </div>

        {/* Card 2: Average Activity & Focus */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Activity Score (Today)</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <div className="text-3xl font-extrabold text-slate-900 tracking-tight">{avgActivity}%</div>
              {totalSecondsToday === 0 ? (
                <span className="text-xs font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                  No sessions
                </span>
              ) : avgActivity >= 75 ? (
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  Optimal Focus
                </span>
              ) : avgActivity >= 50 ? (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                  Moderate
                </span>
              ) : (
                <span className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                  Needs Attention
                </span>
              )}
            </div>
            <div className="w-full bg-slate-100 rounded-full h-1.5 mt-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  avgActivity >= 75 ? 'bg-emerald-500' : avgActivity >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                }`}
                style={{ width: `${Math.min(100, avgActivity)}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Card 3: Assigned Workspace & Projects */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Workspace & Project</span>
            <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center font-bold text-lg">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900 tracking-tight truncate" title={companyName}>
              {companyName}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-100">
                {projects.length} Workspace Projects
              </span>
              <span className="text-xs text-slate-400">{user.company?.plan || 'PRO'} Plan</span>
            </div>
          </div>
        </div>

        {/* Card 4: Screenshots & Retention */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Screenshots Today</span>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold text-lg">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {todayScreenshotsCount}{' '}
              <span className="text-sm font-medium text-slate-400">captures</span>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
              <span className="text-sky-600 font-semibold">🔒 45-Day Retention</span>
              <span>• Auto-backup</span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: 7-Day Activity Chart + Desktop App Quick Launch Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 7-Day Personal Productivity Bar Chart (2 columns on lg) */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Personal Productivity (Last 7 Days)</h2>
              <p className="text-xs text-slate-500 mt-0.5">Daily tracked work hours across the week</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                Weekly Total: {formatDuration(totalSecondsSevenDays)}
              </span>
            </div>
          </div>

          {/* Bar Chart Container */}
          <div className="pt-4 pb-2">
            <div className="h-48 flex items-end justify-between gap-2 sm:gap-4 px-2">
              {dailyBreakdown.map((day) => {
                const heightPercent = maxDailySeconds > 0 ? Math.round((day.seconds / maxDailySeconds) * 100) : 0;
                const safeHeight = day.seconds > 0 ? Math.max(8, heightPercent) : 4;

                return (
                  <div key={day.dateStr} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                    {/* Tooltip / Duration label */}
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded shadow-xs mb-1 whitespace-nowrap">
                      {day.formatted}
                    </div>

                    {/* Bar */}
                    <div
                      className={`w-full max-w-[42px] rounded-t-lg transition-all duration-300 relative ${
                        day.isToday
                          ? 'bg-gradient-to-t from-blue-600 to-indigo-500 shadow-md shadow-blue-500/20'
                          : day.seconds > 0
                          ? 'bg-slate-300 hover:bg-slate-400'
                          : 'bg-slate-100'
                      }`}
                      style={{ height: `${safeHeight}%` }}
                    >
                      {day.isToday && (
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                          Today
                        </div>
                      )}
                    </div>

                    {/* Day label */}
                    <div className="text-center mt-1">
                      <div className={`text-xs font-bold ${day.isToday ? 'text-blue-600' : 'text-slate-700'}`}>
                        {day.dayName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-medium">
                        {day.dayNumber}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
              <span>Today&apos;s Hours</span>
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 ml-2"></span>
              <span>Past Workdays</span>
            </div>
            <Link
              href="/dashboard/timesheets"
              prefetch={false}
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              Open Complete Timesheets →
            </Link>
          </div>
        </div>

        {/* Desktop Tracker Quick Launch Card */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-6 text-white shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-xl">
                💻
              </div>
              <span className="text-[11px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                v0.1.5 Client
              </span>
            </div>

            <h3 className="text-lg font-bold text-white mb-1.5">SigmaTracker Desktop Agent</h3>
            <p className="text-slate-300 text-xs leading-relaxed mb-4">
              Download the official tracker app for Windows. Automatically captures active application windows, user input activity, and periodic screenshots.
            </p>

            <div className="space-y-2 text-xs text-slate-300 mb-6 bg-white/5 p-3.5 rounded-xl border border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>Automatic 1-minute idle deduction</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>Lightweight background capture (WebP)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>Live project switching & real-time sync</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <a
              href="/SigmaTracker-setup.exe"
              download="SigmaTracker.exe"
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-bold text-center block shadow-lg shadow-blue-600/30 transition-all"
            >
              ⬇️ Download Windows Client (.EXE)
            </a>
            <a
              href="/desktop"
              target="_blank"
              rel="noreferrer"
              className="w-full py-2 px-4 bg-white/10 hover:bg-white/15 text-slate-200 rounded-xl text-xs font-semibold text-center block transition-all"
            >
              Or Track via Web Tracker in Browser ↗
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Operational Row: Recent Sessions + Top Active Apps Today */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Recent Work Sessions (2 columns) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Tracking Sessions</h2>
              <p className="text-xs text-slate-500 mt-0.5">Your latest logged work intervals and timers</p>
            </div>
            <Link
              href="/dashboard/timesheets"
              prefetch={false}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View All Timesheets →
            </Link>
          </div>

          {recentEntries.length === 0 ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center text-xl mx-auto mb-3">
                ⏱️
              </div>
              <div className="text-sm font-bold text-slate-700">No Tracking Sessions Yet</div>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Launch the desktop tracker or click &quot;Launch Web Tracker&quot; above to record your first session.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 text-[11px] font-bold uppercase tracking-wider">
                    <th className="pb-3 font-semibold">Time Interval</th>
                    <th className="pb-3 font-semibold">Project</th>
                    <th className="pb-3 font-semibold">Duration</th>
                    <th className="pb-3 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentEntries.map((entry) => {
                    const isTrackingNow = !entry.endTime;
                    const durationSecs = entry.duration || 0;

                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-slate-800 text-xs sm:text-sm">
                            {formatClockTime(entry.startTime)}
                            {entry.endTime ? ` – ${formatClockTime(entry.endTime)}` : ' – Now'}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(entry.startTime).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          {entry.project ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                              📁 {entry.project.name}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium text-slate-500 bg-slate-100">
                              General Work
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-4">
                          <span className="font-mono font-semibold text-slate-800 text-xs sm:text-sm">
                            {isTrackingNow ? 'Tracking...' : formatDuration(durationSecs)}
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          {isTrackingNow ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                              Active Now
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold text-slate-500 bg-slate-100">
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

        {/* Right: Top Applications & Recent Screenshots Preview */}
        <div className="space-y-6">
          {/* Top Applications Today */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Active Applications</h2>
                <p className="text-xs text-slate-500 mt-0.5">Software used today</p>
              </div>
              <span className="text-xs font-semibold text-slate-400">{topApps.length} detected</span>
            </div>

            {topApps.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                <div className="text-2xl mb-1">💻</div>
                No application activity logged for today yet. Active apps will appear here once you track time.
              </div>
            ) : (
              <div className="space-y-3.5">
                {topApps.map((app) => (
                  <div key={app.name}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center gap-1.5 truncate max-w-[170px]" title={app.name}>
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: app.color }}
                        ></span>
                        <span className="font-semibold text-slate-800 truncate">{app.name}</span>
                        {app.isUnproductive && (
                          <span className="text-[10px] px-1.5 py-0.2 bg-rose-50 text-rose-600 border border-rose-200 rounded font-medium">
                            Unproductive
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-slate-500 font-medium">
                        {app.formatted} ({app.percent}%)
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${app.percent}%`,
                          backgroundColor: app.isUnproductive ? '#f43f5e' : app.color,
                        }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Screenshots Preview */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Recent Captures</h2>
                <p className="text-xs text-slate-500 mt-0.5">Latest screen records</p>
              </div>
              <Link
                href="/dashboard/screenshots"
                prefetch={false}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                Gallery →
              </Link>
            </div>

            {recentScreenshots.length === 0 ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                <div className="text-2xl mb-1">📸</div>
                No screenshots captured yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {recentScreenshots.map((shot) => (
                  <Link
                    key={shot.id}
                    href="/dashboard/screenshots"
                    prefetch={false}
                    className="group relative block aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-100 hover:border-blue-400 transition-all"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={shot.imageUrl}
                      alt="Screenshot"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      loading="lazy"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/80 to-transparent p-1.5 text-[10px] text-white font-medium">
                      {formatClockTime(shot.createdAt)}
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
