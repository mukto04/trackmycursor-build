'use client';

import React, { useMemo } from 'react';
import { CheckCircle2, Clock, Download, ReceiptText } from 'lucide-react';
import type { CompanyWorkforceState } from '@/lib/workforce';
import {
  calculateCountryMonthlyTax,
  countWorkingDaysInMonth,
  computeMonthExcessLeaveDays,
} from '@/lib/payroll-tax';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { downloadPayslipPDF } from '@/lib/pdfReportGenerator';

function fmtHours(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export default function EmployeePayslipClient({
  userId,
  employeeName,
  employeeEmail,
  companyName,
  dailyTargetHours,
  monthKey,
  monthLabel,
  workedSeconds,
  productiveSeconds,
  unproductiveSeconds,
  workforce,
}: {
  userId: string;
  employeeName: string;
  employeeEmail: string;
  companyName: string;
  dailyTargetHours: number;
  monthKey: string;
  monthLabel: string;
  workedSeconds: number;
  productiveSeconds: number;
  unproductiveSeconds: number;
  workforce: CompanyWorkforceState;
}) {
  const sym = workforce.payroll.currencySymbol || '$';
  const workingDays = countWorkingDaysInMonth(monthKey, workforce.weekendDays || [0, 6], workforce.publicHolidays || []);
  const regularMonthlyHours = dailyTargetHours * workingDays;
  const targetSeconds = Math.round(regularMonthlyHours * 3600);

  const periodSal = workforce.payroll.salaries[`${userId}:${monthKey}`] || {
    baseSalary: 0,
    bonus: 0,
    deduction: 0,
    status: 'UNPAID' as const,
  };
  const fallbackBase = workforce.payroll.salaries[userId]?.baseSalary || 0;
  const profile = workforce.payroll.profiles?.[userId] || {
    payType: (workforce.payroll.hourlyRates[userId] || 0) > 0 && fallbackBase === 0 ? ('HOURLY' as const) : ('MONTHLY' as const),
    amount: fallbackBase > 0 ? fallbackBase : workforce.payroll.hourlyRates[userId] || 0,
    customTaxPercent: null,
  };

  const policy = {
    overtimeBonusEnabled: workforce.payroll.deductionPolicy?.overtimeBonusEnabled ?? true,
    shortageDeductionEnabled: workforce.payroll.deductionPolicy?.shortageDeductionEnabled ?? false,
    shortageMultiplier: workforce.payroll.deductionPolicy?.shortageMultiplier ?? 1,
    unproductiveDeductionEnabled: workforce.payroll.deductionPolicy?.unproductiveDeductionEnabled ?? false,
    unproductiveMultiplier: workforce.payroll.deductionPolicy?.unproductiveMultiplier ?? 1,
    minActivityPercent: workforce.payroll.deductionPolicy?.minActivityPercent ?? 50,
    exemptUserIds: workforce.payroll.deductionPolicy?.exemptUserIds || [],
  };

  const isExempt = policy.exemptUserIds.includes(userId);
  const trackedHrs = workedSeconds / 3600;
  const regularHrs = Math.min(trackedHrs, regularMonthlyHours);
  const otHrs = Math.max(0, trackedHrs - regularMonthlyHours);
  const shortageSec = Math.max(0, targetSeconds - workedSeconds);

  const baseEarned = profile.payType === 'HOURLY' ? Math.round(regularHrs * profile.amount) : profile.amount;
  const hourlyRateEquiv = profile.payType === 'HOURLY' ? profile.amount : profile.amount > 0 ? profile.amount / regularMonthlyHours : 0;

  const otPay = policy.overtimeBonusEnabled ? Math.round(otHrs * hourlyRateEquiv * workforce.payroll.overtimeMultiplier) : 0;
  const shortageDeduct =
    !isExempt && policy.shortageDeductionEnabled && profile.payType === 'MONTHLY'
      ? Math.round((shortageSec / 3600) * hourlyRateEquiv * policy.shortageMultiplier)
      : 0;
  const unprodDeduct =
    !isExempt && policy.unproductiveDeductionEnabled
      ? Math.round((unproductiveSeconds / 3600) * hourlyRateEquiv * policy.unproductiveMultiplier)
      : 0;

  const excessLeaveDays = computeMonthExcessLeaveDays(
    workforce.leaves || [],
    workforce.leaveQuota || { casualDays: 10, sickDays: 10, annualDays: 14 },
    userId,
    monthKey
  );
  const leaveDeduct =
    profile.payType === 'MONTHLY' && excessLeaveDays > 0 && profile.amount > 0
      ? Math.round((profile.amount / workingDays) * excessLeaveDays)
      : 0;

  const gross = Math.max(0, baseEarned + otPay + periodSal.bonus - shortageDeduct - unprodDeduct - leaveDeduct);
  const autoTaxOn = workforce.payroll.autoTaxEnabled !== false;
  let autoTax = 0;
  let taxLabel = 'Tax Off';
  if (profile.customTaxPercent !== null && profile.customTaxPercent !== undefined) {
    autoTax = Math.round(gross * (profile.customTaxPercent / 100));
    taxLabel = `${profile.customTaxPercent}% Custom`;
  } else if (autoTaxOn) {
    const calc = calculateCountryMonthlyTax(workforce.payroll.country, gross);
    autoTax = calc.tax;
    taxLabel = calc.label;
  }

  const netPayable = Math.max(0, gross - autoTax - periodSal.deduction);

  const myHourlyPayments = useMemo(
    () => (workforce.payroll.hourlyPayments || []).filter((p) => p.userId === userId && p.monthKey === monthKey),
    [workforce.payroll.hourlyPayments, userId, monthKey]
  );
  const paidSoFar = myHourlyPayments.reduce((s, p) => s + p.amount, 0);
  const remainingDue = Math.max(0, netPayable - paidSoFar);
  const prodPct = workedSeconds > 0 ? Math.round((productiveSeconds / workedSeconds) * 100) : 0;

  const monthOptions = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      list.push({ value: k, label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) });
    }
    if (!list.some((m) => m.value === monthKey)) list.unshift({ value: monthKey, label: monthLabel });
    return list;
  }, [monthKey, monthLabel]);

  const grossEarnings = baseEarned + otPay + periodSal.bonus;
  const totalDeductions = shortageDeduct + unprodDeduct + leaveDeduct + autoTax + periodSal.deduction;

  return (
    <div className="space-y-5 max-w-full">
      {/* HEADER CARD */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <ReceiptText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight m-0 truncate">
              My Payslip &amp; Productivity
            </h1>
            <p className="text-xs text-slate-500 mt-1 m-0 truncate">
              <strong className="text-slate-700">{monthLabel}</strong> · {employeeName} ({employeeEmail}) · {companyName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 relative z-30 shrink-0">
          <div className="w-[175px]">
            <PremiumSelect
              theme="light"
              size="sm"
              fullWidth
              searchable={false}
              value={monthKey}
              onChange={(v) => {
                window.location.href = `/dashboard/payslip?month=${encodeURIComponent(v)}`;
              }}
              options={monthOptions}
            />
          </div>
          <button
            type="button"
            onClick={() =>
              void downloadPayslipPDF({
                companyName,
                employeeName,
                employeeEmail,
                monthLabel,
                payType: profile.payType,
                currencyCode: workforce.payroll.currency || 'USD',
                status: periodSal.status,
                workedHours: fmtHours(workedSeconds),
                targetHours: fmtHours(targetSeconds),
                productiveHours: fmtHours(productiveSeconds),
                unproductiveHours: fmtHours(unproductiveSeconds),
                baseEarned,
                overtimePay: otPay,
                bonus: periodSal.bonus,
                shortageDeduct,
                unprodDeduct,
                leaveDeduct,
                excessLeaveDays,
                taxAmount: autoTax,
                taxLabel,
                otherDeduct: periodSal.deduction,
                netPayable,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF
          </button>
        </div>
      </div>

      {/* 4 KPI SUMMARY CARDS */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
          gap: '14px',
        }}
      >
        <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-xs p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Net Payable</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5 leading-none">
            {sym}{netPayable.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5 font-medium">
            {profile.payType === 'HOURLY' ? `Hourly (${sym}${profile.amount}/hr)` : `Status: ${periodSal.status}`}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Gross Earnings</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1.5 leading-none">
            {sym}{grossEarnings.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5 font-medium">Base + Overtime + Bonus</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Deductions &amp; Tax</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1.5 leading-none">
            -{sym}{totalDeductions.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5 font-medium">Tax ({taxLabel}) &amp; adjustments</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Hours Logged</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5 leading-none">{fmtHours(workedSeconds)}</div>
          <div className="text-[11px] text-slate-400 mt-1.5 font-medium">Target: {fmtHours(targetSeconds)} ({workingDays}d)</div>
        </div>
      </div>

      {/* PRODUCTIVITY SUMMARY BAR */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-slate-800 inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-600" />
            Work &amp; Productivity Summary (Threshold: {policy.minActivityPercent}% Activity)
          </div>
          <div className="text-xs font-bold text-slate-600">
            Worked: <span className="text-slate-900">{fmtHours(workedSeconds)}</span> / Target: {fmtHours(targetSeconds)} ({workingDays} working days)
          </div>
        </div>

        <div className="w-full h-2.5 rounded-full bg-rose-100 overflow-hidden">
          <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${prodPct}%` }} />
        </div>
        <div className="flex flex-wrap justify-between text-xs font-bold">
          <span className="text-emerald-700">Productive: {fmtHours(productiveSeconds)} ({prodPct}%)</span>
          <span className="text-rose-600">Unproductive: {fmtHours(unproductiveSeconds)} ({100 - prodPct}%)</span>
        </div>
      </div>

      {/* PAYSLIP CARD */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {profile.payType === 'HOURLY' ? `Hourly Statement (${sym}${profile.amount}/hr)` : 'Monthly Salary Slip'}
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-0.5">{sym}{netPayable.toLocaleString()}</div>
          </div>

          {profile.payType === 'MONTHLY' ? (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                periodSal.status === 'PAID'
                  ? 'bg-emerald-100 text-emerald-700'
                  : periodSal.status === 'HOLD'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {periodSal.status === 'PAID' && <CheckCircle2 className="w-3.5 h-3.5" />}
              {periodSal.status}
            </span>
          ) : (
            <div className="text-right">
              <div className="text-xs font-bold text-emerald-600">Paid: {sym}{paidSoFar.toLocaleString()}</div>
              <div className="text-xs font-bold text-rose-600">Remaining Due: {sym}{remainingDue.toLocaleString()}</div>
            </div>
          )}
        </div>

        {/* EARNINGS vs DEDUCTIONS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 m-0">Earnings</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Base Earned ({profile.payType === 'HOURLY' ? fmtHours(workedSeconds) : 'Monthly'})</span>
                <span className="font-bold text-slate-900">{sym}{baseEarned.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Overtime Pay</span>
                <span className="font-bold text-blue-600">+{sym}{otPay.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Bonus</span>
                <span className="font-bold text-emerald-600">+{sym}{periodSal.bonus.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 mt-1 rounded-lg bg-emerald-50/70 px-2.5 font-extrabold text-emerald-800">
                <span>Total Earnings</span>
                <span>{sym}{grossEarnings.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-600 m-0">Deductions &amp; Tax</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Target Shortage Deduction</span>
                <span className="font-bold text-rose-600">-{sym}{shortageDeduct.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Unproductive Hours Deduction</span>
                <span className="font-bold text-rose-600">-{sym}{unprodDeduct.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Extra / Unpaid Leave ({excessLeaveDays}d)</span>
                <span className="font-bold text-rose-600">-{sym}{leaveDeduct.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Income Tax ({taxLabel})</span>
                <span className="font-bold text-rose-600">-{sym}{autoTax.toLocaleString()}</span>
              </div>
              {periodSal.deduction > 0 && (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Other Deduction</span>
                  <span className="font-bold text-rose-600">-{sym}{periodSal.deduction.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between py-2 mt-1 rounded-lg bg-rose-50/70 px-2.5 font-extrabold text-rose-700">
                <span>Total Deductions</span>
                <span>-{sym}{totalDeductions.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* NET PAYABLE FOOTER BAR */}
        <div className="rounded-xl bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Final Net Payable ({monthLabel})</div>
            <div className="text-xs text-slate-300 mt-0.5">Gross Earnings minus all deductions &amp; withholding tax</div>
          </div>
          <div className="text-2xl font-extrabold text-emerald-400">
            {sym}{netPayable.toLocaleString()}
          </div>
        </div>

        {/* HOURLY INSTALLMENT STATEMENT HISTORY */}
        {profile.payType === 'HOURLY' && (
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="text-xs font-extrabold text-slate-800 inline-flex items-center gap-1.5">
              <ReceiptText className="w-4 h-4 text-indigo-600" />
              Installment Payout History ({myHourlyPayments.length})
            </div>
            {myHourlyPayments.length === 0 ? (
              <p className="text-xs text-slate-400 m-0">No installment payments recorded yet for {monthLabel}.</p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 px-3.5">
                {myHourlyPayments.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px] font-bold text-slate-600">{p.date}</span>
                      <span className="font-semibold text-slate-800">{p.note}</span>
                    </div>
                    <span className="font-extrabold text-emerald-600">+{sym}{p.amount.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
