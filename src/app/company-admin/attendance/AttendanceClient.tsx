'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Download } from 'lucide-react';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { EmployeeAvatar } from '@/components/ui/EmployeeAvatar';
import { downloadAttendanceReportPDF } from '@/lib/pdfReportGenerator';
import type { DepartmentItem } from '@/lib/company-departments';

type Emp = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl?: string | null;
  departmentId: string | null;
  departmentName: string | null;
};

type EntryItem = {
  userId: string;
  startIso: string;
  endIso: string | null;
  duration: number;
};

type LeaveSpan = {
  userId: string;
  startDate: string;
  endDate: string;
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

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

export default function AttendanceClient({
  companyName,
  year,
  month,
  departments,
  employees,
  entries,
  approvedLeaves,
  defaultWorkStartTime,
  userShiftCutoffs,
  weekendDays = [0, 6],
  publicHolidays = [],
}: {
  companyName: string;
  year: number;
  month: number;
  departments: DepartmentItem[];
  employees: Emp[];
  entries: EntryItem[];
  approvedLeaves: LeaveSpan[];
  defaultWorkStartTime: string;
  userShiftCutoffs: Record<string, number>;
  weekendDays?: number[];
  publicHolidays?: { id: string; date: string; name: string }[];
}) {
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [search, setSearch] = useState('');
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef({ active: false, startX: 0, scrollLeft: 0 });
  const [isDraggingTable, setIsDraggingTable] = useState(false);

  const handleTableMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = tableScrollRef.current;
    if (!el) return;
    dragStateRef.current = { active: true, startX: e.pageX, scrollLeft: el.scrollLeft };
    setIsDraggingTable(true);
  };

  const handleTableMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const el = tableScrollRef.current;
    if (!el) return;
    e.preventDefault();
    const walk = (e.pageX - dragStateRef.current.startX) * 1.25;
    el.scrollLeft = dragStateRef.current.scrollLeft - walk;
  };

  const stopTableDrag = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setIsDraggingTable(false);
  };

  const navigate = (nextYear: number, nextMonth: number) => {
    window.location.href = `/company-admin/attendance?year=${nextYear}&month=${nextMonth}`;
  };

  const daysInMonth = useMemo(() => new Date(year, month, 0).getDate(), [year, month]);
  const todayYmd = useMemo(() => toLocalYmd(new Date()), []);

  const weekendSet = useMemo(() => new Set(weekendDays), [weekendDays]);
  const holidayByDate = useMemo(() => new Map(publicHolidays.map((h) => [h.date, h.name])), [publicHolidays]);

  const days = useMemo(() => {
    const arr: { dayNum: number; ymd: string; shortMonth: string; isWeekend: boolean; holidayName: string | null; isFuture: boolean; isToday: boolean }[] = [];
    const shortMonth = MONTH_NAMES[month - 1].slice(0, 3);
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month - 1, d);
      const ymd = toLocalYmd(dt);
      const dow = dt.getDay();
      arr.push({
        dayNum: d,
        ymd,
        shortMonth,
        isWeekend: weekendSet.has(dow),
        holidayName: holidayByDate.get(ymd) || null,
        isFuture: ymd > todayYmd,
        isToday: ymd === todayYmd,
      });
    }
    return arr;
  }, [year, month, daysInMonth, todayYmd, weekendSet, holidayByDate]);

  const [defH, defM] = String(defaultWorkStartTime || '09:30').split(':').map(Number);
  const defaultCutoffMins = (Number.isFinite(defH) ? defH : 9) * 60 + (Number.isFinite(defM) ? defM : 30) + 15;

  // Group entries by `${userId}:${YYYY-MM-DD}` in browser's local timezone
  // First Start = Check-In, Last End (or Live) = Check-Out
  const dayAggMap = useMemo(() => {
    const map = new Map<string, { firstInMs: number; lastOutMs: number | null; isLive: boolean; totalSec: number }>();
    const nowMs = Date.now();
    for (const e of entries) {
      const stDate = new Date(e.startIso);
      const ymd = toLocalYmd(stDate);
      const key = `${e.userId}:${ymd}`;
      const stMs = stDate.getTime();
      const endMs = e.endIso ? new Date(e.endIso).getTime() : null;
      const dur = e.duration > 0 ? e.duration : endMs ? Math.max(0, Math.round((endMs - stMs) / 1000)) : Math.max(0, Math.min(86400, Math.round((nowMs - stMs) / 1000)));

      const prev = map.get(key);
      if (!prev) {
        map.set(key, {
          firstInMs: stMs,
          lastOutMs: endMs,
          isLive: endMs === null,
          totalSec: dur,
        });
      } else {
        if (stMs < prev.firstInMs) prev.firstInMs = stMs;
        if (endMs === null) {
          prev.isLive = true;
        } else if (prev.lastOutMs === null || endMs > prev.lastOutMs) {
          prev.lastOutMs = endMs;
        }
        prev.totalSec += dur;
      }
    }
    return map;
  }, [entries]);

  const leaveSet = useMemo(() => {
    const set = new Set<string>();
    for (const lv of approvedLeaves) {
      for (const day of days) {
        if (day.ymd >= lv.startDate && day.ymd <= lv.endDate) {
          set.add(`${lv.userId}:${day.ymd}`);
        }
      }
    }
    return set;
  }, [approvedLeaves, days]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (selectedDept === 'unassigned' && e.departmentId) return false;
      if (selectedDept !== 'all' && selectedDept !== 'unassigned' && e.departmentId !== selectedDept) return false;
      if (!q) return true;
      return (
        (e.name || '').toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        (e.departmentName || '').toLowerCase().includes(q)
      );
    });
  }, [employees, selectedDept, search]);

  const matrixRows = useMemo(() => {
    return filteredEmployees.map((emp) => {
      const cutoff = userShiftCutoffs[emp.id] ?? defaultCutoffMins;
      let present = 0;
      let late = 0;
      let absent = 0;
      let onLeave = 0;
      let totalSec = 0;

      const cells = days.map((day) => {
        const key = `${emp.id}:${day.ymd}`;
        const agg = dayAggMap.get(key);

        if (agg) {
          present += 1;
          totalSec += agg.totalSec;
          const inDate = new Date(agg.firstInMs);
          const inMins = inDate.getHours() * 60 + inDate.getMinutes();
          const isLate = inMins > cutoff;
          if (isLate) late += 1;
          return {
            kind: isLate ? ('LATE' as const) : ('PRESENT' as const),
            inLabel: fmtTime12(agg.firstInMs),
            outLabel: agg.isLive ? 'Live' : agg.lastOutMs ? fmtTime12(agg.lastOutMs) : '—',
            totalSec: agg.totalSec,
          };
        }

        if (leaveSet.has(key)) {
          onLeave += 1;
          return { kind: 'LEAVE' as const };
        }
        if (day.holidayName) {
          return { kind: 'HOLIDAY' as const, holidayName: day.holidayName };
        }
        if (day.isWeekend) {
          return { kind: 'WEEKEND' as const };
        }
        if (day.isFuture) {
          return { kind: 'FUTURE' as const };
        }
        absent += 1;
        return { kind: 'ABSENT' as const };
      });

      const avgSec = present > 0 ? Math.round(totalSec / present) : 0;
      return { emp, cells, present, late, absent, onLeave, avgSec };
    });
  }, [filteredEmployees, days, dayAggMap, leaveSet, userShiftCutoffs, defaultCutoffMins]);

  const exportCsv = () => {
    const header = [
      'Employee',
      'Department',
      ...days.map((d) => `${String(d.dayNum).padStart(2, '0')} ${d.shortMonth}`),
      'Present',
      'Late',
      'Absent',
      'Leave',
      'Avg Hours',
    ];
    const lines = [
      header.join(','),
      ...matrixRows.map((r) =>
        [
          `"${(r.emp.name || r.emp.email).replace(/"/g, '""')}"`,
          `"${r.emp.departmentName || 'Unassigned'}"`,
          ...r.cells.map((c) => {
            if (c.kind === 'PRESENT') return `"${c.inLabel} - ${c.outLabel}"`;
            if (c.kind === 'LATE') return `"LATE (${c.inLabel} - ${c.outLabel})"`;
            if (c.kind === 'WEEKEND') return 'W';
            if (c.kind === 'LEAVE') return 'L';
            if (c.kind === 'ABSENT') return 'A';
            return '-';
          }),
          r.present,
          r.late,
          r.absent,
          r.onLeave,
          `"${fmtHoursShort(r.avgSec)}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${year}-${String(month).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const yearOptions = [2024, 2025, 2026, 2027, 2028].map((y) => ({ value: String(y), label: String(y) }));
  const monthOptions = MONTH_NAMES.map((name, idx) => ({ value: String(idx + 1), label: name }));

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight m-0">
            Monthly Attendance Report
          </h1>
          <p className="text-xs text-slate-500 mt-1 m-0">
            Daily first Check-In, last Check-Out (excluding mid-day breaks), Late highlights, and monthly summary for {companyName}.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href="/company-admin/workforce?tab=holidays"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 no-underline"
          >
            <CalendarDays className="w-3.5 h-3.5 text-emerald-600" /> Weekends &amp; Holidays
          </Link>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() =>
              void downloadAttendanceReportPDF({
                companyName,
                monthLabel: `${MONTH_NAMES[month - 1]} ${year}`,
                rows: matrixRows.map((r) => ({
                  name: r.emp.name || r.emp.email,
                  department: r.emp.departmentName || 'Unassigned',
                  present: r.present,
                  late: r.late,
                  absent: r.absent,
                  onLeave: r.onLeave,
                  avgHours: fmtHoursShort(r.avgSec),
                })),
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF
          </button>
        </div>
      </div>

      {/* FILTER BAR */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-end gap-3 relative z-30">
        <div className="min-w-[165px]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Select Month</div>
          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth
            searchable={false}
            value={String(month)}
            onChange={(val) => navigate(year, Number(val))}
            options={monthOptions}
          />
        </div>

        <div className="min-w-[115px]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Select Year</div>
          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth
            searchable={false}
            value={String(year)}
            onChange={(val) => navigate(Number(val), month)}
            options={yearOptions}
          />
        </div>

        <div className="min-w-[180px]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Department</div>
          <PremiumSelect
            theme="light"
            size="sm"
            fullWidth
            searchable={departments.length >= 6}
            value={selectedDept}
            onChange={setSelectedDept}
            options={[
              { value: 'all', label: 'All Departments' },
              ...departments.map((d) => ({ value: d.id, label: d.name })),
              ...(departments.length > 0 ? [{ value: 'unassigned', label: 'Unassigned' }] : []),
            ]}
          />
        </div>

        <div className="flex-1 min-w-[220px]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Search Employee</div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by employee name or email..."
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500 pt-1 flex-wrap">
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-amber-200 border border-amber-300" /> Late</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-sky-100 border border-sky-200" /> Weekend (W)</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-teal-100 border border-teal-200" /> Holiday (H)</span>
          <span className="inline-flex items-center gap-1"><span className="text-rose-600 font-extrabold">A</span> Absent</span>
          <span className="inline-flex items-center gap-1"><span className="text-violet-600 font-extrabold">L</span> Leave</span>
        </div>
      </div>

      {/* MATRIX TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div
          ref={tableScrollRef}
          onMouseDown={handleTableMouseDown}
          onMouseMove={handleTableMouseMove}
          onMouseUp={stopTableDrag}
          onMouseLeave={stopTableDrag}
          title="Click and drag left/right to scroll dates"
          className={`overflow-x-auto ${isDraggingTable ? 'cursor-grabbing select-none' : 'cursor-grab'}`}
        >
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600">
                <th className="sticky left-0 z-20 bg-slate-50 border-r border-slate-200 px-4 py-3 text-left text-xs font-extrabold min-w-[200px]">
                  Employee Details
                </th>
                {days.map((d) => (
                  <th
                    key={d.ymd}
                    className={`px-2 py-2.5 text-center border-r border-slate-100 min-w-[74px] ${
                      d.isToday ? 'bg-emerald-50/90 text-emerald-700' : d.isWeekend ? 'bg-sky-50/70 text-sky-700' : ''
                    }`}
                  >
                    <div className="text-xs font-extrabold leading-tight">{String(d.dayNum).padStart(2, '0')}</div>
                    <div className="text-[10px] font-semibold text-slate-400">{d.shortMonth}</div>
                  </th>
                ))}
                <th className="sticky right-0 z-20 bg-slate-50 border-l border-slate-200 px-3.5 py-3 text-center text-xs font-extrabold min-w-[140px]">
                  Monthly Summary
                </th>
              </tr>
            </thead>
            <tbody>
              {matrixRows.length === 0 ? (
                <tr>
                  <td colSpan={days.length + 2} className="py-12 text-center text-xs text-slate-400">
                    No matching employees found.
                  </td>
                </tr>
              ) : (
                matrixRows.map((r) => (
                  <tr key={r.emp.id} className="border-b border-slate-100 hover:bg-slate-50/40">
                    {/* Sticky Employee */}
                    <td className="sticky left-0 z-10 bg-white border-r border-slate-200 px-4 py-3 align-middle">
                      <div className="flex items-center gap-2.5">
                        <EmployeeAvatar
                          name={r.emp.name}
                          email={r.emp.email}
                          avatarUrl={r.emp.avatarUrl}
                          size={32}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 truncate max-w-[145px]">
                            {r.emp.name || r.emp.email}
                          </div>
                          <div className="text-[10px] font-medium text-slate-400 truncate max-w-[145px]">
                            {r.emp.departmentName || r.emp.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Day Cells */}
                    {r.cells.map((cell, idx) => {
                      const day = days[idx];
                      if (cell.kind === 'PRESENT' || cell.kind === 'LATE') {
                        const isLate = cell.kind === 'LATE';
                        return (
                          <td
                            key={day.ymd}
                            title={`${day.ymd} · Worked: ${fmtHoursShort(cell.totalSec)}${isLate ? ' (Late Arrival)' : ' (On-time)'}`}
                            className={`px-1.5 py-2 text-center border-r border-slate-100 align-middle ${
                              isLate ? 'bg-amber-50/90' : 'bg-white'
                            }`}
                          >
                            <div className={`text-[10px] font-bold leading-tight whitespace-nowrap ${isLate ? 'text-amber-800' : 'text-slate-800'}`}>
                              {cell.inLabel}
                            </div>
                            <div className={`text-[10px] font-semibold leading-tight whitespace-nowrap mt-0.5 ${cell.outLabel === 'Live' ? 'text-emerald-600' : 'text-slate-500'}`}>
                              {cell.outLabel}
                            </div>
                          </td>
                        );
                      }
                      if (cell.kind === 'HOLIDAY') {
                        return (
                          <td
                            key={day.ymd}
                            title={`Public Holiday: ${cell.holidayName}`}
                            className="px-1.5 py-2 text-center border-r border-slate-100 bg-teal-50/80 text-teal-700 text-[11px] font-extrabold"
                          >
                            H
                          </td>
                        );
                      }
                      if (cell.kind === 'WEEKEND') {
                        return (
                          <td key={day.ymd} className="px-1.5 py-2 text-center border-r border-slate-100 bg-sky-50/50 text-sky-600 text-[11px] font-extrabold">
                            W
                          </td>
                        );
                      }
                      if (cell.kind === 'LEAVE') {
                        return (
                          <td key={day.ymd} className="px-1.5 py-2 text-center border-r border-slate-100 bg-violet-50/70 text-violet-700 text-[11px] font-extrabold">
                            L
                          </td>
                        );
                      }
                      if (cell.kind === 'ABSENT') {
                        return (
                          <td key={day.ymd} className="px-1.5 py-2 text-center border-r border-slate-100 text-rose-600 text-[11px] font-extrabold">
                            A
                          </td>
                        );
                      }
                      return (
                        <td key={day.ymd} className="px-1.5 py-2 text-center border-r border-slate-100 text-slate-300 text-xs">
                          –
                        </td>
                      );
                    })}

                    {/* Sticky Summary */}
                    <td className="sticky right-0 z-10 bg-white border-l border-slate-200 px-3.5 py-2.5 align-middle">
                      <div className="space-y-0.5 text-[10px] font-bold">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">PRES:</span>
                          <span className="text-emerald-600">{r.present}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">LATE:</span>
                          <span className="text-amber-600">{r.late}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">ABST:</span>
                          <span className="text-rose-600">{r.absent}</span>
                        </div>
                        {r.onLeave > 0 && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-400">LEAV:</span>
                            <span className="text-violet-600">{r.onLeave}</span>
                          </div>
                        )}
                        <div className="flex justify-between gap-2 pt-0.5 border-t border-slate-100">
                          <span className="text-slate-400">AVRG:</span>
                          <span className="text-slate-800">{fmtHoursShort(r.avgSec)}</span>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
