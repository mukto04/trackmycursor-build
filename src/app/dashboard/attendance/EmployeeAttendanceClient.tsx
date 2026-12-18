'use client';

import React, { useMemo } from 'react';
import { CalendarDays, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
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
      stats: { present, late, absent, onLeave, avgSec: present > 0 ? Math.round(totalSec / present) : 0 },
    };
  }, [daysInMonth, year, month, dayAggMap, holidayByDate, leaveByDate, weekendSet, todayYmd, cutoffMins]);

  const yearHolidays = useMemo(
    () => publicHolidays.filter((h) => h.date.startsWith(String(year))).sort((a, b) => a.date.localeCompare(b.date)),
    [publicHolidays, year]
  );

  const monthOptions = MONTH_NAMES.map((n, i) => ({ value: String(i + 1), label: n }));
  const yearOptions = [2024, 2025, 2026, 2027, 2028].map((y) => ({ value: String(y), label: String(y) }));

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
            My Attendance &amp; Holidays — {MONTH_NAMES[month - 1]} {year}
          </h1>
          <p className="text-xs text-slate-500 mt-1 m-0">
            {employeeName} · {companyName} · Shift: <strong className="text-slate-700">{shiftLabel}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 relative z-30">
          <div className="min-w-[145px]">
            <PremiumSelect theme="light" size="sm" fullWidth searchable={false} value={String(month)} onChange={(v) => navigate(year, Number(v))} options={monthOptions} />
          </div>
          <div className="min-w-[100px]">
            <PremiumSelect theme="light" size="sm" fullWidth searchable={false} value={String(year)} onChange={(v) => navigate(Number(v), month)} options={yearOptions} />
          </div>
        </div>
      </div>

      {/* 5 KPI CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Present Days</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.present}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Late Arrivals</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{stats.late}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Absent Days</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">{stats.absent}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Approved Leaves</div>
          <div className="text-2xl font-extrabold text-violet-600 mt-1">{stats.onLeave}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Daily Avg</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{fmtHoursShort(stats.avgSec)}</div>
        </div>
      </div>

      {/* DAILY ATTENDANCE TABLE + HOLIDAYS SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 m-0">Daily Check-In / Check-Out Log</h2>
            <span className="text-[11px] font-semibold text-slate-400">
              Weekly Off: {weekendDays.map((d) => DAY_NAMES[d]).join(', ') || 'None'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-3">Check-In</th>
                  <th className="py-2.5 px-3">Check-Out</th>
                  <th className="py-2.5 px-3">Worked</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {dayRows.map((r) => (
                  <tr
                    key={r.ymd}
                    className={`border-b border-slate-100 text-xs ${
                      r.status === 'LATE'
                        ? 'bg-amber-50/70'
                        : r.status === 'HOLIDAY'
                          ? 'bg-teal-50/50'
                          : r.status === 'WEEKEND'
                            ? 'bg-sky-50/40'
                            : r.isToday
                              ? 'bg-emerald-50/40'
                              : 'bg-white'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-bold text-slate-800 whitespace-nowrap">
                      {String(r.dayNum).padStart(2, '0')} {MONTH_NAMES[month - 1].slice(0, 3)}{' '}
                      <span className="text-slate-400 font-medium">({r.dayName})</span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700">{r.inLabel}</td>
                    <td className={`py-2.5 px-3 font-semibold ${r.outLabel === 'Live' ? 'text-emerald-600' : 'text-slate-600'}`}>
                      {r.outLabel}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-800">
                      {r.workedSec > 0 ? fmtHoursShort(r.workedSec) : '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      {r.status === 'ON_TIME' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> On-time
                        </span>
                      )}
                      {r.status === 'LATE' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          <Clock className="w-3 h-3" /> Late
                        </span>
                      )}
                      {r.status === 'ABSENT' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                          <AlertCircle className="w-3 h-3" /> Absent
                        </span>
                      )}
                      {r.status === 'LEAVE' && (
                        <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 text-[10px] font-bold">
                          {r.lvType}
                        </span>
                      )}
                      {r.status === 'HOLIDAY' && (
                        <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 text-[10px] font-bold">
                          Holiday · {r.holName}
                        </span>
                      )}
                      {r.status === 'WEEKEND' && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[10px] font-bold">Weekend</span>
                      )}
                      {r.status === 'UPCOMING' && <span className="text-slate-300 text-[11px]">Upcoming</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* YEARLY PUBLIC HOLIDAYS CARD */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-teal-600" />
            <h2 className="text-sm font-extrabold text-slate-900 m-0">Public Holidays ({year})</h2>
          </div>
          {yearHolidays.length === 0 ? (
            <p className="text-xs text-slate-400 m-0">No public holidays configured by your company for {year}.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {yearHolidays.map((h) => (
                <div key={h.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800">{h.name}</span>
                  <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 font-mono text-[11px] font-bold shrink-0">
                    {h.date}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
