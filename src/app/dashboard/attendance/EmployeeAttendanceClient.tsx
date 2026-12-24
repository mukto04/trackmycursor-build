'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  Clock,
  AlertCircle,
  Timer,
  Building2,
  Sparkles,
} from 'lucide-react';
import { PremiumSelect } from '@/components/ui/PremiumSelect';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fmtTime12(ms: number) {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

function fmtHoursShort(sec: number) {
  if (!sec || sec <= 0) return '0h 00m';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function toLocalYmd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function EmployeeAttendanceClient({
  employeeName,
  companyName,
  year,
  month,
  shiftLabel,
  cutoffMins,
  weekendDays,
  publicHolidays,
  approvedLeaves,
  entries,
}: {
  employeeName: string;
  companyName: string;
  year: number;
  month: number;
  shiftLabel: string;
  cutoffMins: number;
  weekendDays: number[];
  publicHolidays: { id: string; date: string; name: string }[];
  approvedLeaves: { startDate: string; endDate: string; leaveType: string }[];
  entries: { startIso: string; endIso: string | null; duration: number }[];
}) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PRESENT' | 'LATE' | 'ABSENT' | 'OFF'>('ALL');

  const navigate = (nextYear: number, nextMonth: number) => {
    window.location.href = `/dashboard/attendance?year=${nextYear}&month=${nextMonth}`;
  };

  const daysInMonth = useMemo(() => new Date(year, month, 0).getDate(), [year, month]);
  const todayYmd = useMemo(() => toLocalYmd(new Date()), []);
  const weekendSet = useMemo(() => new Set(weekendDays), [weekendDays]);
  const holidayByDate = useMemo(() => new Map(publicHolidays.map((h) => [h.date, h.name])), [publicHolidays]);

  const dayAggMap = useMemo(() => {
    const map = new Map<string, { firstInMs: number; lastOutMs: number | null; isLive: boolean; totalSec: number }>();
    const nowMs = Date.now();
    for (const e of entries) {
      const stDate = new Date(e.startIso);
      const ymd = toLocalYmd(stDate);
      const stMs = stDate.getTime();
      const endMs = e.endIso ? new Date(e.endIso).getTime() : null;
      const dur = e.duration > 0 ? e.duration : endMs ? Math.max(0, Math.round((endMs - stMs) / 1000)) : Math.max(0, Math.min(86400, Math.round((nowMs - stMs) / 1000)));
      const prev = map.get(ymd);
      if (!prev) {
        map.set(ymd, { firstInMs: stMs, lastOutMs: endMs, isLive: endMs === null, totalSec: dur });
      } else {
        if (stMs < prev.firstInMs) prev.firstInMs = stMs;
        if (endMs === null) prev.isLive = true;
        else if (prev.lastOutMs === null || endMs > prev.lastOutMs) prev.lastOutMs = endMs;
        prev.totalSec += dur;
      }
    }
    return map;
  }, [entries]);

  const leaveByDate = useMemo(() => {
    const map = new Map<string, string>();
    for (const lv of approvedLeaves) {
      for (let d = 1; d <= daysInMonth; d++) {
        const ymd = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (ymd >= lv.startDate && ymd <= lv.endDate) map.set(ymd, lv.leaveType);
      }
    }
    return map;
  }, [approvedLeaves, year, month, daysInMonth]);

  const { dayRows, stats } = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let onLeave = 0;
    let totalSec = 0;

    const list = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month - 1, d);
      const ymd = toLocalYmd(dt);
      const dow = dt.getDay();
      const agg = dayAggMap.get(ymd);
      const holName = holidayByDate.get(ymd) || null;
      const lvType = leaveByDate.get(ymd) || null;
      const isWeekend = weekendSet.has(dow);
      const isFuture = ymd > todayYmd;

      let status: 'ON_TIME' | 'LATE' | 'LEAVE' | 'HOLIDAY' | 'WEEKEND' | 'ABSENT' | 'UPCOMING' = 'UPCOMING';
      let inLabel = '—';
      let outLabel = '—';
      let workedSec = 0;

      if (agg) {
        present += 1;
        totalSec += agg.totalSec;
        workedSec = agg.totalSec;
        const inDate = new Date(agg.firstInMs);
        const isLate = inDate.getHours() * 60 + inDate.getMinutes() > cutoffMins;
        if (isLate) late += 1;
        status = isLate ? 'LATE' : 'ON_TIME';
        inLabel = fmtTime12(agg.firstInMs);
        outLabel = agg.isLive ? 'Live' : agg.lastOutMs ? fmtTime12(agg.lastOutMs) : '—';
      } else if (lvType) {
        onLeave += 1;
        status = 'LEAVE';
      } else if (holName) {
        status = 'HOLIDAY';
      } else if (isWeekend) {
        status = 'WEEKEND';
      } else if (!isFuture) {
        absent += 1;
        status = 'ABSENT';
      }

      list.push({
        dayNum: d,
        dayName: DAY_NAMES[dow],
        ymd,
        status,
        inLabel,
        outLabel,
        workedSec,
        holName,
        lvType,
        isToday: ymd === todayYmd,
      });
    }

    return {
      dayRows: list,
      stats: {
        present,
        late,
        absent,
        onLeave,
        totalSec,
        avgSec: present > 0 ? Math.round(totalSec / present) : 0,
        attendanceRate: present + absent > 0 ? Math.round((present / (present + absent)) * 100) : 100,
      },
    };
  }, [daysInMonth, year, month, dayAggMap, holidayByDate, leaveByDate, weekendSet, todayYmd, cutoffMins]);

  const yearHolidays = useMemo(
    () => publicHolidays.filter((h) => h.date.startsWith(String(year))).sort((a, b) => a.date.localeCompare(b.date)),
    [publicHolidays, year]
  );

  const monthOptions = MONTH_NAMES.map((n, i) => ({ value: String(i + 1), label: n }));
  const yearOptions = [2024, 2025, 2026, 2027, 2028].map((y) => ({ value: String(y), label: String(y) }));

  const filteredRows = useMemo(() => {
    if (statusFilter === 'ALL') return dayRows;
    if (statusFilter === 'PRESENT') return dayRows.filter((r) => r.status === 'ON_TIME' || r.status === 'LATE');
    if (statusFilter === 'LATE') return dayRows.filter((r) => r.status === 'LATE');
    if (statusFilter === 'ABSENT') return dayRows.filter((r) => r.status === 'ABSENT');
    return dayRows.filter((r) => r.status === 'WEEKEND' || r.status === 'HOLIDAY' || r.status === 'LEAVE');
  }, [dayRows, statusFilter]);

  return (
    <div className="space-y-5 max-w-full">
      {/* HEADER CARD */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight m-0 truncate">
              My Attendance &amp; Holidays
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">{MONTH_NAMES[month - 1]} {year}</span>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                {companyName}
              </span>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200/70">
                <Clock className="w-3 h-3" />
                {shiftLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 relative z-30 shrink-0">
          <div className="w-[140px]">
            <PremiumSelect theme="light" size="sm" fullWidth searchable={false} value={String(month)} onChange={(v) => navigate(year, Number(v))} options={monthOptions} />
          </div>
          <div className="w-[96px]">
            <PremiumSelect theme="light" size="sm" fullWidth searchable={false} value={String(year)} onChange={(v) => navigate(Number(v), month)} options={yearOptions} />
          </div>
        </div>
      </div>

      {/* 5 KPI CARDS — ALWAYS EVENLY ALIGNED */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '14px',
        }}
      >
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Present Days</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1.5 leading-none">{stats.present}</div>
            <div className="text-[11px] text-slate-400 mt-1.5 font-medium">{stats.attendanceRate}% attendance</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Late Arrivals</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1.5 leading-none">{stats.late}</div>
            <div className="text-[11px] text-slate-400 mt-1.5 font-medium">After shift cutoff</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Absent Days</div>
            <div className="text-2xl font-extrabold text-rose-600 mt-1.5 leading-none">{stats.absent}</div>
            <div className="text-[11px] text-slate-400 mt-1.5 font-medium">Missed workdays</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertCircle className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Approved Leaves</div>
            <div className="text-2xl font-extrabold text-violet-600 mt-1.5 leading-none">{stats.onLeave}</div>
            <div className="text-[11px] text-slate-400 mt-1.5 font-medium">Paid / approved off</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <CalendarOff className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Daily Avg</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1.5 leading-none">{fmtHoursShort(stats.avgSec)}</div>
            <div className="text-[11px] text-slate-400 mt-1.5 font-medium">Total {fmtHoursShort(stats.totalSec)}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Timer className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* DAILY ATTENDANCE TABLE + HOLIDAYS SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-white to-slate-50/60">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 m-0">Daily Check-In / Check-Out Log</h2>
                <p className="text-[11px] text-slate-400 m-0 mt-0.5">
                  Showing {filteredRows.length} of {dayRows.length} days · {MONTH_NAMES[month - 1]} {year}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'PRESENT', label: 'Present' },
                  { id: 'LATE', label: 'Late' },
                  { id: 'ABSENT', label: 'Absent' },
                  { id: 'OFF', label: 'Off / Holiday' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border-0 ${
                    statusFilter === f.id
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[560px]">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-left text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-3">Check-In</th>
                  <th className="py-3 px-3">Check-Out</th>
                  <th className="py-3 px-3">Worked Hours</th>
                  <th className="py-3 px-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-xs text-slate-400 font-medium">
                      No days match this filter for {MONTH_NAMES[month - 1]} {year}.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r) => {
                    const workedPct = Math.min(100, Math.round((r.workedSec / (8 * 3600)) * 100));
                    const dateBadgeTone =
                      r.isToday
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : r.status === 'ON_TIME'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                          : r.status === 'LATE'
                            ? 'bg-amber-50 text-amber-800 border-amber-200/80'
                            : r.status === 'ABSENT'
                              ? 'bg-rose-50 text-rose-700 border-rose-200/70'
                              : r.status === 'WEEKEND'
                                ? 'bg-sky-50 text-sky-700 border-sky-200/70'
                                : r.status === 'HOLIDAY'
                                  ? 'bg-teal-50 text-teal-700 border-teal-200/70'
                                  : 'bg-slate-50 text-slate-500 border-slate-200/70';
                    return (
                      <tr
                        key={r.ymd}
                        className={`text-xs transition-colors hover:bg-slate-50/90 ${
                          r.isToday
                            ? 'bg-emerald-50/35'
                            : r.status === 'LATE'
                              ? 'bg-amber-50/35'
                              : r.status === 'HOLIDAY'
                                ? 'bg-teal-50/30'
                                : r.status === 'WEEKEND'
                                  ? 'bg-slate-50/40'
                                  : 'bg-white'
                        }`}
                      >
                        <td className="py-2.5 px-5 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-xl border flex flex-col items-center justify-center leading-none shrink-0 ${dateBadgeTone}`}
                            >
                              <span className="text-[12px] font-extrabold">{String(r.dayNum).padStart(2, '0')}</span>
                              <span className="text-[9px] font-bold uppercase opacity-80 mt-0.5">{r.dayName}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-800">
                                {MONTH_NAMES[month - 1].slice(0, 3)} {r.dayNum}
                              </span>
                              {r.isToday && (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[9px] font-extrabold uppercase tracking-wide">
                                  Today
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {r.inLabel !== '—' ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100/90 text-slate-800 font-mono text-[11px] font-bold border border-slate-200/60">
                              {r.inLabel}
                            </span>
                          ) : (
                            <span className="text-slate-300 font-medium">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {r.outLabel === 'Live' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-[11px] border border-emerald-200/80">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                              Live
                            </span>
                          ) : r.outLabel !== '—' ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100/90 text-slate-700 font-mono text-[11px] font-bold border border-slate-200/60">
                              {r.outLabel}
                            </span>
                          ) : (
                            <span className="text-slate-300 font-medium">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {r.workedSec > 0 ? (
                            <div className="flex items-center gap-2.5 min-w-[115px]">
                              <span className="font-extrabold text-slate-800 tabular-nums">{fmtHoursShort(r.workedSec)}</span>
                              <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden max-w-[64px]">
                                <div
                                  className={`h-full rounded-full ${r.status === 'LATE' ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                  style={{ width: `${workedPct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-300 font-normal">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-5 text-right whitespace-nowrap">
                          {r.status === 'ON_TIME' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3" /> On-time
                            </span>
                          )}
                          {r.status === 'LATE' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-bold">
                              <Clock className="w-3 h-3" /> Late
                            </span>
                          )}
                          {r.status === 'ABSENT' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200/80 text-[10px] font-bold">
                              <AlertCircle className="w-3 h-3" /> Absent
                            </span>
                          )}
                          {r.status === 'LEAVE' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200/80 text-[10px] font-bold">
                              {r.lvType}
                            </span>
                          )}
                          {r.status === 'HOLIDAY' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200/80 text-[10px] font-bold">
                              Holiday · {r.holName}
                            </span>
                          )}
                          {r.status === 'WEEKEND' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200/80 text-[10px] font-bold">
                              Weekend
                            </span>
                          )}
                          {r.status === 'UPCOMING' && <span className="text-slate-300 text-[11px] font-medium">Upcoming</span>}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT SIDEBAR: MONTHLY CALENDAR + SCHEDULE + PUBLIC HOLIDAYS */}
        <div className="space-y-4">
          {/* MONTHLY CALENDAR HEATMAP */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CalendarCheck2 className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-extrabold text-slate-900 m-0">
                  {MONTH_NAMES[month - 1]} Overview
                </h2>
              </div>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/70">
                {stats.attendanceRate}%
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '5px', textAlign: 'center' }}>
              {DAY_NAMES.map((dn) => (
                <div key={dn} className="text-[10px] font-bold uppercase text-slate-400 pb-1">
                  {dn.slice(0, 2)}
                </div>
              ))}
              {Array.from({ length: new Date(year, month - 1, 1).getDay() }).map((_, i) => (
                <div key={`pad-${i}`} />
              ))}
              {dayRows.map((r) => {
                const bg =
                  r.status === 'ON_TIME'
                    ? 'bg-emerald-500 text-white'
                    : r.status === 'LATE'
                      ? 'bg-amber-400 text-slate-900'
                      : r.status === 'ABSENT'
                        ? 'bg-rose-100 text-rose-700'
                        : r.status === 'LEAVE'
                          ? 'bg-violet-100 text-violet-700'
                          : r.status === 'HOLIDAY'
                            ? 'bg-teal-100 text-teal-700'
                            : r.status === 'WEEKEND'
                              ? 'bg-sky-50 text-sky-600'
                              : 'bg-slate-50 text-slate-300';
                return (
                  <div
                    key={r.ymd}
                    title={`${r.ymd}: ${r.status}${r.workedSec > 0 ? ` (${fmtHoursShort(r.workedSec)})` : ''}`}
                    className={`h-7 rounded-lg flex items-center justify-center text-[11px] font-bold ${bg} ${
                      r.isToday ? 'ring-2 ring-emerald-600 ring-offset-1' : ''
                    }`}
                  >
                    {r.dayNum}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-slate-100 text-[10px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> On-time</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Late</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-300" /> Absent</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-200" /> Weekend</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-extrabold text-slate-900 m-0">My Shift &amp; Weekly Off</h2>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-medium">Assigned Shift</span>
                <span className="font-bold text-slate-800">{shiftLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-medium">Weekly Off</span>
                <div className="flex items-center gap-1">
                  {weekendDays.length > 0 ? (
                    weekendDays.map((d) => (
                      <span key={d} className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200/70 text-[10px] font-bold">
                        {DAY_NAMES[d]}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-400 font-medium">None</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                  <CalendarDays className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-extrabold text-slate-900 m-0">Public Holidays ({year})</h2>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                {yearHolidays.length}
              </span>
            </div>
            {yearHolidays.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50/80 border border-dashed border-slate-200 text-center space-y-1">
                <Sparkles className="w-5 h-5 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-500 m-0">No holidays configured</p>
                <p className="text-[11px] text-slate-400 m-0">Company public holidays for {year} will appear here.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {yearHolidays.map((h) => (
                  <div key={h.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800">{h.name}</span>
                    <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200/70 font-mono text-[11px] font-bold shrink-0">
                      {h.date}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
