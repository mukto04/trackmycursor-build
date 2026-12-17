'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Calendar, CheckCircle2, ChevronLeft, ChevronRight, Download, Lock, AlertTriangle, Settings2 } from 'lucide-react';
import type { CompanyWorkforceState } from '@/lib/workforce';
import { calculateCountryMonthlyTax } from '@/lib/payroll-tax';
import CountryCurrencyPicker from '@/components/ui/CountryCurrencyPicker';
import { PremiumSelect } from '@/components/ui/PremiumSelect';

type Emp = { id: string; name: string | null; email: string };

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

export default function PayrollClient({
  companyName,
  monthKey,
  monthLabel,
  dailyTargetHours,
  employees,
  userSeconds,
  userUnproductiveSeconds = {},
  initialState,
}: {
  companyName: string;
  monthKey: string;
  monthLabel: string;
  dailyTargetHours: number;
  employees: Emp[];
  userSeconds: Record<string, number>;
  userUnproductiveSeconds?: Record<string, number>;
  initialState: CompanyWorkforceState;
}) {
  const router = useRouter();
  const [state, setState] = useState<CompanyWorkforceState>(initialState);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);
  const [search, setSearch] = useState('');

  const sym = state.payroll.currencySymbol || '$';
  const autoTaxOn = state.payroll.autoTaxEnabled !== false;
  const profiles = state.payroll.profiles || {};
  const closedMonths = state.payroll.closedMonths || [];
  const isMonthClosed = closedMonths.includes(monthKey);

  const regularMonthlyHours = dailyTargetHours * 22;
  const targetMonthlySeconds = Math.round(regularMonthlyHours * 3600);

  const callApi = async (payload: Record<string, unknown>, successMsg?: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/company-admin/workforce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (res.ok && j.state) {
        setState(j.state);
        if (successMsg) {
          setNotice({ type: 'ok', text: successMsg });
          setTimeout(() => setNotice(null), 3500);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const computedRows = useMemo(() => {
    return employees.map((e) => {
      const periodSal = state.payroll.salaries[`${e.id}:${monthKey}`] || {
        baseSalary: 0,
        bonus: 0,
        deduction: 0,
        status: 'UNPAID' as const,
      };
      const fallbackBase = state.payroll.salaries[e.id]?.baseSalary || 0;
      const profile = profiles[e.id] || {
        payType: (state.payroll.hourlyRates[e.id] || 0) > 0 && fallbackBase === 0 ? ('HOURLY' as const) : ('MONTHLY' as const),
        amount: fallbackBase > 0 ? fallbackBase : state.payroll.hourlyRates[e.id] || 0,
        customTaxPercent: null,
      };

      const workedSec = userSeconds[e.id] || 0;
      const trackedHours = workedSec / 3600;
      const regularHours = Math.min(trackedHours, regularMonthlyHours);
      const otHours = Math.max(0, trackedHours - regularMonthlyHours);
      const shortageSec = Math.max(0, targetMonthlySeconds - workedSec);
      const isShortTarget = workedSec < targetMonthlySeconds;

      const baseEarned =
        profile.payType === 'HOURLY' ? Math.round(regularHours * profile.amount) : profile.amount;

      const hourlyRateEquiv =
        profile.payType === 'HOURLY'
          ? profile.amount
          : profile.amount > 0
            ? profile.amount / regularMonthlyHours
            : 0;

      const policy = {
        overtimeBonusEnabled: state.payroll.deductionPolicy?.overtimeBonusEnabled ?? true,
        shortageDeductionEnabled: state.payroll.deductionPolicy?.shortageDeductionEnabled ?? false,
        shortageMultiplier: state.payroll.deductionPolicy?.shortageMultiplier ?? 1,
        unproductiveDeductionEnabled: state.payroll.deductionPolicy?.unproductiveDeductionEnabled ?? false,
        unproductiveMultiplier: state.payroll.deductionPolicy?.unproductiveMultiplier ?? 1,
      };

      const exemptIds = state.payroll.deductionPolicy?.exemptUserIds || [];
      const isExempt = exemptIds.includes(e.id);
      const otPay = policy.overtimeBonusEnabled
        ? Math.round(otHours * hourlyRateEquiv * state.payroll.overtimeMultiplier)
        : 0;
      const shortageDeduct =
        !isExempt && policy.shortageDeductionEnabled && profile.payType === 'MONTHLY'
          ? Math.round((shortageSec / 3600) * hourlyRateEquiv * policy.shortageMultiplier)
          : 0;
      const unprodSec = userUnproductiveSeconds[e.id] || 0;
      const unprodDeduct =
        !isExempt && policy.unproductiveDeductionEnabled
          ? Math.round((unprodSec / 3600) * hourlyRateEquiv * policy.unproductiveMultiplier)
          : 0;
      const policyDeduct = shortageDeduct + unprodDeduct;

      const gross = Math.max(0, baseEarned + otPay + periodSal.bonus - policyDeduct);

      let autoTax = 0;
      let taxLabel = 'Tax Off';
      if (profile.customTaxPercent !== null && profile.customTaxPercent !== undefined) {
        autoTax = Math.round(gross * (profile.customTaxPercent / 100));
        taxLabel = `${profile.customTaxPercent}% Custom`;
      } else if (autoTaxOn) {
        const calc = calculateCountryMonthlyTax(state.payroll.country, gross);
        autoTax = calc.tax;
        taxLabel = calc.label;
      }

      const netPayable = Math.max(0, gross - autoTax - periodSal.deduction);
      return {
        emp: e,
        profile,
        periodSal,
        workedSec,
        shortageSec,
        isShortTarget,
        baseEarned,
        otPay,
        policyDeduct,
        shortageDeduct,
        unprodDeduct,
        gross,
        autoTax,
        taxLabel,
        netPayable,
      };
    });
  }, [employees, state.payroll, monthKey, profiles, userSeconds, userUnproductiveSeconds, regularMonthlyHours, targetMonthlySeconds, autoTaxOn]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return computedRows;
    return computedRows.filter(
      (r) =>
        (r.emp.name || '').toLowerCase().includes(q) ||
        r.emp.email.toLowerCase().includes(q)
    );
  }, [computedRows, search]);

  const unpaidCount = computedRows.filter((r) => r.periodSal.status === 'UNPAID').length;
  const shortTargetCount = computedRows.filter((r) => r.isShortTarget).length;
  const totalPayable = computedRows.reduce((s, r) => s + r.netPayable, 0);
  const totalPaid = computedRows.filter((r) => r.periodSal.status === 'PAID').reduce((s, r) => s + r.netPayable, 0);
  const totalHeld = computedRows.filter((r) => r.periodSal.status === 'HOLD').reduce((s, r) => s + r.netPayable, 0);

  const goToMonth = (targetMonthKey: string) => {
    window.location.href = `/company-admin/payroll?month=${encodeURIComponent(targetMonthKey)}`;
  };

  const handleNextMonth = () => {
    if (!isMonthClosed) {
      setNotice({
        type: 'warn',
        text:
          unpaidCount > 0
            ? `Cannot move to next month: ${unpaidCount} employee(s) are still UNPAID. Mark everyone as Paid or Hold and click "Close Month" first.`
            : `Please click "Close Month" to finalize ${monthLabel} before moving to the next month.`,
      });
      return;
    }
    goToMonth(shiftMonthKey(monthKey, 1));
  };

  const handleCloseMonth = () => {
    if (unpaidCount > 0) {
      setNotice({
        type: 'warn',
        text: `Cannot close ${monthLabel}: ${unpaidCount} employee(s) are still UNPAID. Mark every employee as Paid or Hold first.`,
      });
      return;
    }
    void callApi({ action: 'update_payroll', closeMonth: monthKey }, `${monthLabel} closed successfully! You can now proceed to the next month.`);
  };

  const exportCsv = () => {
    const header = [
      'Employee',
      'Email',
      'Month',
      'Basis',
      'Target Hours',
      'Worked Hours',
      `Earned Base (${state.payroll.currency})`,
      'Overtime Pay',
      'Bonus',
      'Auto Tax',
      'Extra Deduction',
      'Net Payable',
      'Status',
    ];
    const lines = [
      header.join(','),
      ...computedRows.map((r) =>
        [
          `"${(r.emp.name || r.emp.email).replace(/"/g, '""')}"`,
          `"${r.emp.email}"`,
          `"${monthLabel}"`,
          r.profile.payType,
          `"${fmtHours(targetMonthlySeconds)}"`,
          `"${fmtHours(r.workedSec)}"`,
          r.baseEarned,
          r.otPay,
          r.periodSal.bonus,
          r.autoTax,
          r.periodSal.deduction,
          r.netPayable,
          r.periodSal.status,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payroll-${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Build last 12 months history list for quick jump
  const monthOptions = useMemo(() => {
    const list: { key: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      list.push({
        key: k,
        label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      });
    }
    if (!list.some((m) => m.key === monthKey)) {
      list.unshift({ key: monthKey, label: monthLabel });
    }
    return list;
  }, [monthKey, monthLabel]);

  return (
    <div className="space-y-5">
      {/* HEADER CARD */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
              Monthly Payroll — {monthLabel}
            </h1>
            {isMonthClosed ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" /> Month Closed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                Open · {unpaidCount} Unpaid
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 m-0">
            Auto-generated monthly salary payout sheet for {companyName}. Rows highlighted in red indicate employees below their monthly target ({fmtHours(targetMonthlySeconds)}).
          </p>
        </div>

        <div className="flex items-center gap-5 flex-wrap">
          <div className="text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">PAYABLE</div>
            <div className="text-lg font-extrabold text-slate-900">{sym}{totalPayable.toLocaleString()}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">PAID</div>
            <div className="text-lg font-extrabold text-emerald-600">{sym}{totalPaid.toLocaleString()}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">HELD</div>
            <div className="text-lg font-extrabold text-amber-600">{sym}{totalHeld.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* NOTICE BANNER */}
      {notice && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {notice.type === 'warn' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="font-bold cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* MAIN TOOLBAR + TABLE CARD */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
        {/* Row 1: Month History Navigation + Close Month + Salary Structure Link */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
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
                onChange={(target) => {
                  if (target > monthKey && !isMonthClosed) {
                    handleNextMonth();
                    return;
                  }
                  goToMonth(target);
                }}
                options={monthOptions.map((m) => ({
                  value: m.key,
                  label: m.label,
                  badge: closedMonths.includes(m.key) ? 'Closed' : undefined,
                }))}
              />
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                isMonthClosed
                  ? 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  : 'border-slate-200 bg-slate-100 text-slate-400'
              }`}
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>

            {shortTargetCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700">
                <AlertTriangle className="w-3.5 h-3.5" /> {shortTargetCount} Below Target
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/company-admin/workforce?tab=salary-structure"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 no-underline"
            >
              <Settings2 className="w-3.5 h-3.5" /> Edit Salary Structure
            </Link>

            {!isMonthClosed && (
              <button
                type="button"
                disabled={saving}
                onClick={handleCloseMonth}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  unpaidCount === 0
                    ? 'bg-slate-900 hover:bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
              >
                <Lock className="w-3.5 h-3.5" /> Close Month
              </button>
            )}

            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        </div>

        {/* Row 2: Search + Country/Currency + Auto Tax + OT Rate */}
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee..."
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 w-52 focus:outline-none focus:border-emerald-500"
          />

          <CountryCurrencyPicker
            selectedCountry={state.payroll.country}
            selectedCurrency={state.payroll.currency}
            onSelect={(found) => {
              void callApi(
                { action: 'update_payroll', country: found.country, currency: found.currency, currencySymbol: found.symbol },
                `Currency & tax rules set to ${found.country} (${found.currency})`
              );
            }}
          />

          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoTaxOn}
              disabled={isMonthClosed}
              onChange={(e) =>
                void callApi(
                  { action: 'update_payroll', autoTaxEnabled: e.target.checked },
                  e.target.checked ? `Auto Country Tax enabled (${state.payroll.country})` : 'Auto Country Tax disabled'
                )
              }
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Auto Tax ({state.payroll.country})</span>
          </label>
        </div>

        {/* TABLE */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[1040px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3">Employee</th>
                <th className="py-3 px-3">Target vs Worked</th>
                <th className="py-3 px-3">Earned Base ({sym.trim()})</th>
                <th className="py-3 px-3">Overtime</th>
                <th className="py-3 px-3">Policy Deduct</th>
                <th className="py-3 px-3">Bonus</th>
                <th className="py-3 px-3">Auto Tax</th>
                <th className="py-3 px-3">Extra Deduct</th>
                <th className="py-3 px-3">Net Payable</th>
                <th className="py-3 px-3">Track Box</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => {
                const rowBg =
                  r.periodSal.status === 'PAID'
                    ? 'bg-emerald-50/70'
                    : r.periodSal.status === 'HOLD'
                      ? 'bg-amber-50/80'
                      : r.isShortTarget
                        ? 'bg-rose-50/75'
                        : 'bg-white';

                return (
                  <tr key={r.emp.id} className={`border-b border-slate-100 transition ${rowBg}`}>
                    <td className="py-3 px-3">
                      <div className="font-bold text-xs text-slate-900">{r.emp.name || r.emp.email}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            r.profile.payType === 'HOURLY'
                              ? 'bg-indigo-100/80 text-indigo-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {r.profile.payType === 'HOURLY' ? `Hourly (${sym}${r.profile.amount}/h)` : 'Monthly'}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="text-xs font-bold text-slate-800">
                        {fmtHours(r.workedSec)} <span className="text-slate-400 font-medium">/ {fmtHours(targetMonthlySeconds)}</span>
                      </div>
                      {r.isShortTarget ? (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                          -{fmtHours(r.shortageSec)} short
                        </span>
                      ) : (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                          Target Met
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-xs font-bold text-slate-900">{sym}{r.baseEarned.toLocaleString()}</td>
                    <td className="py-3 px-3 text-xs font-bold text-blue-600">{sym}{r.otPay.toLocaleString()}</td>
                    <td className="py-3 px-3">
                      <div className="text-xs font-bold text-rose-600">-{sym}{r.policyDeduct.toLocaleString()}</div>
                      {r.policyDeduct > 0 && (
                        <div className="text-[10px] text-slate-400 font-medium">
                          {r.shortageDeduct > 0 ? `Short: ${sym}${r.shortageDeduct}` : ''}
                          {r.shortageDeduct > 0 && r.unprodDeduct > 0 ? ' · ' : ''}
                          {r.unprodDeduct > 0 ? `Unprod: ${sym}${r.unprodDeduct}` : ''}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min={0}
                        disabled={isMonthClosed}
                        defaultValue={r.periodSal.bonus}
                        key={`${r.emp.id}-${monthKey}-bonus-${r.periodSal.bonus}`}
                        onBlur={(ev) =>
                          void callApi(
                            { action: 'update_payroll', userId: r.emp.id, periodKey: monthKey, salaryRow: { bonus: Number(ev.target.value) || 0 } },
                            'Bonus saved'
                          )
                        }
                        className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 disabled:opacity-60"
                      />
                    </td>

                    <td className="py-3 px-3">
                      <div className="text-xs font-bold text-rose-600">-{sym}{r.autoTax.toLocaleString()}</div>
                      <div className="text-[10px] text-slate-400 font-medium">{r.taxLabel}</div>
                    </td>

                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min={0}
                        disabled={isMonthClosed}
                        defaultValue={r.periodSal.deduction}
                        key={`${r.emp.id}-${monthKey}-ded-${r.periodSal.deduction}`}
                        onBlur={(ev) =>
                          void callApi(
                            { action: 'update_payroll', userId: r.emp.id, periodKey: monthKey, salaryRow: { deduction: Number(ev.target.value) || 0 } },
                            'Deduction saved'
                          )
                        }
                        className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-rose-600 disabled:opacity-60"
                      />
                    </td>

                    <td className="py-3 px-3 text-xs font-extrabold text-blue-700">{sym}{r.netPayable.toLocaleString()}</td>

                    <td className="py-3 px-3">
                      <div className="inline-flex items-center gap-3 text-xs font-semibold">
                        <label className="inline-flex items-center gap-1 cursor-pointer text-emerald-700">
                          <input
                            type="checkbox"
                            disabled={isMonthClosed}
                            checked={r.periodSal.status === 'PAID'}
                            onChange={(ev) =>
                              void callApi({
                                action: 'update_payroll',
                                userId: r.emp.id,
                                periodKey: monthKey,
                                salaryRow: { status: ev.target.checked ? 'PAID' : 'UNPAID' },
                              })
                            }
                          />
                          Paid
                        </label>
                        <label className="inline-flex items-center gap-1 cursor-pointer text-amber-700">
                          <input
                            type="checkbox"
                            disabled={isMonthClosed}
                            checked={r.periodSal.status === 'HOLD'}
                            onChange={(ev) =>
                              void callApi({
                                action: 'update_payroll',
                                userId: r.emp.id,
                                periodKey: monthKey,
                                salaryRow: { status: ev.target.checked ? 'HOLD' : 'UNPAID' },
                              })
                            }
                          />
                          Hold
                        </label>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
