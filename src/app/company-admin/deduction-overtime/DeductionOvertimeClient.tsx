'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  TrendingUp,
  TrendingDown,
  Activity,
  CheckCircle2,
} from 'lucide-react';
import type { CompanyWorkforceState, DeductionOvertimePolicy } from '@/lib/workforce';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { EmployeeAvatar } from '@/components/ui/EmployeeAvatar';

type Emp = { id: string; name: string | null; email: string; avatarUrl?: string | null };
type EmpStats = { workedSeconds: number; scores: number[]; avgActivity: number };

const DEFAULT_POLICY: DeductionOvertimePolicy = {
  overtimeBonusEnabled: true,
  shortageDeductionEnabled: false,
  shortageMultiplier: 1,
  unproductiveDeductionEnabled: false,
  unproductiveMultiplier: 1,
  minActivityPercent: 50,
  exemptUserIds: [],
};

function fmtHours(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function shiftMonthKey(monthKey: string, delta: number) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function DeductionOvertimeClient({
  companyName,
  monthKey,
  monthLabel,
  dailyTargetHours,
  employees,
  userStats,
  initialState,
}: {
  companyName: string;
  monthKey: string;
  monthLabel: string;
  dailyTargetHours: number;
  employees: Emp[];
  userStats: Record<string, EmpStats>;
  initialState: CompanyWorkforceState;
}) {
  const [state, setState] = useState<CompanyWorkforceState>(initialState);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const sym = state.payroll.currencySymbol || '$';
  const policy: DeductionOvertimePolicy = {
    ...DEFAULT_POLICY,
    ...(state.payroll.deductionPolicy || {}),
  };
  const profiles = state.payroll.profiles || {};
  const regularMonthlyHours = dailyTargetHours * 22;
  const targetMonthlySeconds = Math.round(regularMonthlyHours * 3600);

  const savePolicy = async (patch: Partial<DeductionOvertimePolicy>, extra?: Record<string, unknown>, msg?: string) => {
    setSaving(true);
    try {
      const nextPolicy = { ...policy, ...patch };
      const res = await fetch('/api/company-admin/workforce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_payroll',
          deductionPolicy: nextPolicy,
          ...(extra || {}),
        }),
      });
      const j = await res.json();
      if (res.ok && j.state) {
        setState(j.state);
        if (msg) {
          setNotice(msg);
          setTimeout(() => setNotice(null), 3000);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const goToMonth = (target: string) => {
    window.location.href = `/company-admin/deduction-overtime?month=${encodeURIComponent(target)}`;
  };

  const monthOptions = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      list.push({ value: k, label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) });
    }
    if (!list.some((m) => m.value === monthKey)) {
      list.unshift({ value: monthKey, label: monthLabel });
    }
    return list;
  }, [monthKey, monthLabel]);

  const minActivityPct = policy.minActivityPercent ?? 50;
  const exemptSet = useMemo(() => new Set(policy.exemptUserIds || []), [policy.exemptUserIds]);

  const toggleExempt = (userId: string, name: string) => {
    const next = new Set(exemptSet);
    const nowExempt = !next.has(userId);
    if (nowExempt) next.add(userId);
    else next.delete(userId);
    void savePolicy(
      { exemptUserIds: Array.from(next) },
      undefined,
      nowExempt ? `${name} exempted from deductions` : `Deduction rules re-enabled for ${name}`
    );
  };

  const rows = useMemo(() => {
    return employees.map((emp) => {
      const fallbackBase = state.payroll.salaries[emp.id]?.baseSalary || 0;
      const profile = profiles[emp.id] || {
        payType: (state.payroll.hourlyRates[emp.id] || 0) > 0 && fallbackBase === 0 ? ('HOURLY' as const) : ('MONTHLY' as const),
        amount: fallbackBase > 0 ? fallbackBase : state.payroll.hourlyRates[emp.id] || 0,
      };

      const raw = userStats[emp.id] || { workedSeconds: 0, scores: [], avgActivity: 0 };
      let unproductiveSeconds = 0;
      if (raw.workedSeconds > 0 && raw.scores.length > 0) {
        const belowCount = raw.scores.filter((sc) => sc < minActivityPct).length;
        unproductiveSeconds = Math.round(raw.workedSeconds * (belowCount / raw.scores.length));
      }
      const productiveSeconds = Math.max(0, raw.workedSeconds - unproductiveSeconds);
      const st = {
        workedSeconds: raw.workedSeconds,
        productiveSeconds,
        unproductiveSeconds,
        avgActivity: raw.avgActivity,
      };

      const isExempt = exemptSet.has(emp.id);
      const workedHrs = st.workedSeconds / 3600;
      const otHrs = Math.max(0, workedHrs - regularMonthlyHours);
      const shortageHrs = Math.max(0, regularMonthlyHours - workedHrs);
      const unprodHrs = st.unproductiveSeconds / 3600;

      const hourlyRateEquiv =
        profile.payType === 'HOURLY'
          ? profile.amount
          : profile.amount > 0
            ? profile.amount / regularMonthlyHours
            : 0;

      const overtimePay = policy.overtimeBonusEnabled
        ? Math.round(otHrs * hourlyRateEquiv * state.payroll.overtimeMultiplier)
        : 0;
      const shortageDeduct =
        !isExempt && policy.shortageDeductionEnabled && profile.payType === 'MONTHLY'
          ? Math.round(shortageHrs * hourlyRateEquiv * policy.shortageMultiplier)
          : 0;
      const unprodDeduct =
        !isExempt && policy.unproductiveDeductionEnabled
          ? Math.round(unprodHrs * hourlyRateEquiv * policy.unproductiveMultiplier)
          : 0;

      const netAdjustment = overtimePay - shortageDeduct - unprodDeduct;
      const prodPct = st.workedSeconds > 0 ? Math.round((st.productiveSeconds / st.workedSeconds) * 100) : 0;

      return {
        emp,
        profile,
        st,
        isExempt,
        otHrs,
        shortageHrs,
        overtimePay,
        shortageDeduct,
        unprodDeduct,
        netAdjustment,
        prodPct,
      };
    });
  }, [employees, profiles, state.payroll, userStats, regularMonthlyHours, policy, minActivityPct, exemptSet]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => (r.emp.name || '').toLowerCase().includes(q) || r.emp.email.toLowerCase().includes(q));
  }, [rows, search]);

  const totalOtPay = rows.reduce((s, r) => s + r.overtimePay, 0);
  const totalShortageDeduct = rows.reduce((s, r) => s + r.shortageDeduct, 0);
  const totalUnprodDeduct = rows.reduce((s, r) => s + r.unprodDeduct, 0);

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
            Deduction &amp; Overtime Rules — {monthLabel}
          </h1>
          <p className="text-xs text-slate-500 mt-1 m-0">
            Configure target shortage deductions, overtime bonuses, and unproductive-hour deductions for {companyName}. All rules flow directly into Monthly Payroll.
          </p>
        </div>

        <Link
          href={`/company-admin/payroll?month=${monthKey}`}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold no-underline transition shadow-xs"
        >
          Proceed to Payroll <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* 3 POLICY CONTROL CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Overtime Bonus Policy */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 m-0">Overtime Pay</h2>
                <p className="text-[11px] text-slate-500 m-0">Reward hours above {fmtHours(targetMonthlySeconds)} target</p>
              </div>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                disabled={saving}
                checked={policy.overtimeBonusEnabled}
                onChange={(e) =>
                  void savePolicy(
                    { overtimeBonusEnabled: e.target.checked },
                    undefined,
                    e.target.checked ? 'Overtime pay enabled for Payroll' : 'Overtime pay disabled'
                  )
                }
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-[11px] font-semibold text-slate-500">Rate Multiplier</span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              {[1, 1.25, 1.5, 2].map((mult) => {
                const active = state.payroll.overtimeMultiplier === mult;
                return (
                  <button
                    key={mult}
                    type="button"
                    disabled={saving || !policy.overtimeBonusEnabled}
                    onClick={() => void savePolicy({}, { overtimeMultiplier: mult }, `Overtime rate set to ${mult}x`)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      active ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    } disabled:opacity-50`}
                  >
                    {mult}x
                  </button>
                );
              })}
            </div>
          </div>
          <div className="text-xs font-extrabold text-blue-700">
            This Month Total: +{sym}{totalOtPay.toLocaleString()}
          </div>
        </div>

        {/* 2. Target Shortage Deduction Policy */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <TrendingDown className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 m-0">Shortage Deduction</h2>
                <p className="text-[11px] text-slate-500 m-0">Deduct salary for missed target hours</p>
              </div>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                disabled={saving}
                checked={policy.shortageDeductionEnabled}
                onChange={(e) =>
                  void savePolicy(
                    { shortageDeductionEnabled: e.target.checked },
                    undefined,
                    e.target.checked ? 'Shortage deduction enabled for Payroll' : 'Shortage deduction disabled'
                  )
                }
                className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-[11px] font-semibold text-slate-500">Deduction Rate</span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              {[0.5, 1, 1.5].map((mult) => {
                const active = policy.shortageMultiplier === mult;
                return (
                  <button
                    key={mult}
                    type="button"
                    disabled={saving || !policy.shortageDeductionEnabled}
                    onClick={() => void savePolicy({ shortageMultiplier: mult }, undefined, `Shortage rate set to ${mult}x`)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      active ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    } disabled:opacity-50`}
                  >
                    {mult}x
                  </button>
                );
              })}
            </div>
          </div>
          <div className="text-xs font-extrabold text-rose-600">
            This Month Total: -{sym}{totalShortageDeduct.toLocaleString()}
          </div>
        </div>

        {/* 3. Unproductive Hours Deduction Policy */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Activity className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 m-0">Unproductive Deduction</h2>
                <p className="text-[11px] text-slate-500 m-0">Intervals below {minActivityPct}% activity count as unproductive</p>
              </div>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                disabled={saving}
                checked={policy.unproductiveDeductionEnabled}
                onChange={(e) =>
                  void savePolicy(
                    { unproductiveDeductionEnabled: e.target.checked },
                    undefined,
                    e.target.checked ? 'Unproductive-hour deduction enabled for Payroll' : 'Unproductive-hour deduction disabled'
                  )
                }
                className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2 flex-wrap">
            <span className="text-[11px] font-semibold text-slate-500">Min Activity %</span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              {[40, 50, 60, 70].map((pct) => {
                const active = minActivityPct === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    disabled={saving}
                    onClick={() => void savePolicy({ minActivityPercent: pct }, undefined, `Min activity threshold set to ${pct}%`)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      active ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {pct}%
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] font-semibold text-slate-500">Penalty Rate</span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              {[0.5, 1].map((mult) => {
                const active = policy.unproductiveMultiplier === mult;
                return (
                  <button
                    key={mult}
                    type="button"
                    disabled={saving || !policy.unproductiveDeductionEnabled}
                    onClick={() => void savePolicy({ unproductiveMultiplier: mult }, undefined, `Unproductive penalty set to ${mult}x`)}
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      active ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    } disabled:opacity-50`}
                  >
                    {mult}x
                  </button>
                );
              })}
            </div>
          </div>
          <div className="text-xs font-extrabold text-amber-700">
            This Month Total: -{sym}{totalUnprodDeduct.toLocaleString()}
          </div>
        </div>
      </div>

      {/* EMPLOYEE BREAKDOWN TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => goToMonth(shiftMonthKey(monthKey, -1))}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <div className="min-w-[195px]">
              <PremiumSelect
                theme="light"
                size="sm"
                fullWidth
                searchable={false}
                value={monthKey}
                onChange={goToMonth}
                options={monthOptions}
              />
            </div>
            <button
              type="button"
              onClick={() => goToMonth(shiftMonthKey(monthKey, 1))}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee..."
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 w-56 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[980px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3">Employee</th>
                <th className="py-3 px-3">Target vs Worked</th>
                <th className="py-3 px-3">Productive vs Unproductive</th>
                <th className="py-3 px-3">Overtime Pay</th>
                <th className="py-3 px-3">Shortage Deduct</th>
                <th className="py-3 px-3">Unprod. Deduct</th>
                <th className="py-3 px-3">Net Payroll Impact</th>
                <th className="py-3 px-3">Rule Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.emp.id} className={`border-b border-slate-100 ${r.isExempt ? 'bg-slate-50/70' : r.shortageHrs > 0 ? 'bg-rose-50/40' : 'bg-white'}`}>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5">
                      <EmployeeAvatar name={r.emp.name} email={r.emp.email} avatarUrl={r.emp.avatarUrl} size={32} />
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 truncate">{r.emp.name || r.emp.email}</div>
                        <div className="text-[10px] font-semibold text-slate-400 truncate">
                          {r.profile.payType === 'HOURLY' ? `Hourly (${sym}${r.profile.amount}/h)` : `Monthly (${sym}${r.profile.amount.toLocaleString()})`}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <div className="text-xs font-bold text-slate-800 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {fmtHours(r.st.workedSeconds)} <span className="text-slate-400 font-normal">/ {fmtHours(targetMonthlySeconds)}</span>
                    </div>
                    <div className="mt-0.5">
                      {r.otHrs > 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold">
                          +{fmtHours(r.otHrs * 3600)} OT
                        </span>
                      ) : r.shortageHrs > 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                          -{fmtHours(r.shortageHrs * 3600)} short
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                          Exact Target
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2 text-[11px] font-bold">
                      <span className="text-emerald-700">{fmtHours(r.st.productiveSeconds)} Prod</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-rose-600">{fmtHours(r.st.unproductiveSeconds)} Unprod</span>
                    </div>
                    <div className="w-40 h-1.5 rounded-full bg-rose-100 overflow-hidden mt-1">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${r.prodPct}%` }} />
                    </div>
                  </td>

                  <td className="py-3 px-3 text-xs font-bold text-blue-600">
                    +{sym}{r.overtimePay.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-xs font-bold text-rose-600">
                    -{sym}{r.shortageDeduct.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-xs font-bold text-amber-700">
                    -{sym}{r.unprodDeduct.toLocaleString()}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                        r.netAdjustment > 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : r.netAdjustment < 0
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.netAdjustment > 0 ? `+${sym}${r.netAdjustment.toLocaleString()}` : r.netAdjustment < 0 ? `-${sym}${Math.abs(r.netAdjustment).toLocaleString()}` : `${sym}0`}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => toggleExempt(r.emp.id, r.emp.name || r.emp.email)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        r.isExempt
                          ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {r.isExempt ? 'Exempt (No Deduct)' : 'Rules Applied'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
