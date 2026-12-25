'use client';

import React, { useEffect, useState } from 'react';
import {
  Clock,
  Coffee,
  CalendarDays,
  Palmtree,
  Wallet,
  Receipt,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type { CompanyWorkforceState } from '@/lib/workforce';
import { calculateCountryMonthlyTax } from '@/lib/payroll-tax';
import CountryCurrencyPicker from '@/components/ui/CountryCurrencyPicker';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { EmployeeAvatar } from '@/components/ui/EmployeeAvatar';

type Emp = { id: string; name: string | null; email: string; avatarUrl?: string | null };
type Proj = { id: string; name: string };
type TabKey = 'shifts' | 'breaks' | 'leaves' | 'holidays' | 'payroll' | 'billing';

function fmtHours(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export default function WorkforceClient({
  companyName,
  dailyTargetHours,
  employees,
  projects,
  userSeconds,
  projectSeconds,
  initialState,
}: {
  companyName: string;
  dailyTargetHours: number;
  employees: Emp[];
  projects: Proj[];
  userSeconds: Record<string, number>;
  projectSeconds: Record<string, number>;
  initialState: CompanyWorkforceState;
}) {
  const [tab, setTab] = useState<TabKey>('shifts');
  const [payrollSubTab, setPayrollSubTab] = useState<'sheet' | 'structure'>('structure');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const qTab = params.get('tab');
    if (qTab === 'salary-structure' || qTab === 'payroll') {
      setTab('payroll');
      setPayrollSubTab('structure');
    } else if (qTab === 'shifts' || qTab === 'breaks' || qTab === 'leaves' || qTab === 'holidays' || qTab === 'billing') {
      setTab(qTab);
    }
  }, []);
  const [state, setState] = useState<CompanyWorkforceState>(initialState);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Shift form
  const [shiftName, setShiftName] = useState('');
  const [shiftStart, setShiftStart] = useState('09:00');
  const [shiftEnd, setShiftEnd] = useState('18:00');
  const [shiftGrace, setShiftGrace] = useState('15');

  // Break form
  const [brkEmpId, setBrkEmpId] = useState(employees[0]?.id || '');
  const [brkType, setBrkType] = useState<'Lunch' | 'Tea / Coffee' | 'Personal'>('Lunch');
  const [brkMins, setBrkMins] = useState('30');

  // Leave form
  const [lvEmpId, setLvEmpId] = useState(employees[0]?.id || '');
  const [lvType, setLvType] = useState<'Sick Leave' | 'Casual Leave' | 'Annual Leave' | 'Unpaid Leave'>('Casual Leave');
  const [lvStart, setLvStart] = useState(new Date().toISOString().slice(0, 10));
  const [lvEnd, setLvEnd] = useState(new Date().toISOString().slice(0, 10));
  const [lvReason, setLvReason] = useState('');

  // Public Holiday form
  const [holDate, setHolDate] = useState(new Date().toISOString().slice(0, 10));
  const [holName, setHolName] = useState('');

  const callApi = async (payload: Record<string, any>, successMsg?: string) => {
    setSaving(true);
    setErrorNotice(null);
    try {
      const res = await fetch('/api/company-admin/workforce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.state) {
        setState(j.state);
        if (successMsg) {
          setNotice(successMsg);
          setTimeout(() => setNotice(null), 3200);
        }
      } else {
        setErrorNotice(j.error || 'Could not save changes. Please try again.');
        setTimeout(() => setErrorNotice(null), 4500);
      }
    } catch {
      setErrorNotice('Network error. Please check your connection and try again.');
      setTimeout(() => setErrorNotice(null), 4500);
    } finally {
      setSaving(false);
    }
  };

  const currentYear = String(new Date().getFullYear());
  const currentPeriodKey = new Date().toISOString().slice(0, 7);
  const currentPeriodLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const sym = state.payroll.currencySymbol || '$';

  const downloadClientInvoicePdf = async (projectName: string, clientName: string, hours: number, rate: number) => {
    const { jsPDF } = await import('jspdf');
    const autoTableMod = await import('jspdf-autotable');
    const autoTable = autoTableMod.default || autoTableMod;

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pw = doc.internal.pageSize.getWidth();
    const margin = 14;

    doc.setFillColor(16, 185, 129);
    doc.rect(0, 0, pw, 5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text(companyName, margin, 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('CLIENT BILLING INVOICE', margin, 23.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`INVOICE #INV-${Date.now().toString().slice(-6)}`, pw - margin, 18, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Period: ${currentPeriodLabel}`, pw - margin, 23.5, { align: 'right' });

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, 28, pw - margin, 28);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`Bill To: ${clientName || 'Client'}`, margin, 36);

    const totalAmount = hours * rate;
    autoTable(doc, {
      startY: 42,
      head: [['PROJECT / DESCRIPTION', 'BILLABLE HOURS', `RATE (${state.payroll.currency}/HR)`, `AMOUNT (${state.payroll.currency})`]],
      body: [[projectName, `${hours.toFixed(2)} hrs`, `${rate.toFixed(2)}`, `${totalAmount.toFixed(2)}`]],
      margin: { left: margin, right: margin },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5 },
      bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    });

    const finalY = ((doc as any).lastAutoTable?.finalY || 70) + 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(5, 150, 105);
    doc.text(`Total Due: ${state.payroll.currency} ${totalAmount.toFixed(2)}`, pw - margin, finalY, { align: 'right' });

    doc.save(`Invoice_${projectName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${currentPeriodKey}.pdf`);
  };

  // Monthly expected regular seconds (~22 workdays)
  const monthlyRegularSec = dailyTargetHours * 22 * 3600;

  const exportPayrollCsv = () => {
    const header = ['Employee', 'Email', 'Hours Logged (MTD)', 'Regular Hrs', 'Overtime Hrs', 'Hourly Rate', 'Gross Pay', 'Currency'];
    const lines = [
      header.join(','),
      ...employees.map((e) => {
        const secs = userSeconds[e.id] || 0;
        const regHrs = Math.min(secs, monthlyRegularSec) / 3600;
        const otHrs = Math.max(0, secs - monthlyRegularSec) / 3600;
        const rate = state.payroll.hourlyRates[e.id] || 0;
        const pay = regHrs * rate + otHrs * rate * state.payroll.overtimeMultiplier;
        return [
          e.name || e.email.split('@')[0],
          e.email,
          (secs / 3600).toFixed(2),
          regHrs.toFixed(2),
          otHrs.toFixed(2),
          rate.toFixed(2),
          pay.toFixed(2),
          state.payroll.currency,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',');
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TrackMyCursor_Payroll_${new Date().toISOString().slice(0, 7)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportBillingCsv = () => {
    const header = ['Project', 'Client Name', 'Billable Hours (MTD)', 'Hourly Rate', 'Total Billable', 'Currency'];
    const lines = [
      header.join(','),
      ...projects.map((p) => {
        const hrs = (projectSeconds[p.id] || 0) / 3600;
        const cfg = state.billing[p.id] || { clientName: 'Unassigned Client', hourlyRate: 0 };
        const total = hrs * cfg.hourlyRate;
        return [p.name, cfg.clientName, hrs.toFixed(2), cfg.hourlyRate.toFixed(2), total.toFixed(2), state.payroll.currency]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',');
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TrackMyCursor_Client_Billing_${new Date().toISOString().slice(0, 7)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pendingLeavesCount = state.leaves.filter((l) => l.status === 'PENDING').length;

  return (
    <div className="flex flex-col gap-5 pb-6">
      {/* Header & Modern Segmented Tab Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
        <div className="flex justify-between items-start md:items-center flex-wrap gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
                Workforce Management
              </h1>
              <p className="text-xs text-slate-500 m-0 mt-0.5">
                Shifts, Breaks, Leaves, Weekends, Salary Structure &amp; Client Billing for <strong className="text-slate-700">{companyName}</strong>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {saving && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" /> Saving...
              </span>
            )}
            {notice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" /> {notice}
              </span>
            )}
            {errorNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                <AlertCircle className="w-3.5 h-3.5" /> {errorNotice}
              </span>
            )}
          </div>
        </div>

        {/* Quick Overview Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 px-3.5 py-2.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Active Shifts</div>
            <div className="text-sm font-extrabold text-slate-900 mt-0.5 tabular-nums">{state.shifts.length} configured</div>
          </div>
          <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 px-3.5 py-2.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Break Policy</div>
            <div className={`text-sm font-extrabold mt-0.5 ${state.breakPolicy.enabled ? 'text-emerald-700' : 'text-slate-500'}`}>
              {state.breakPolicy.enabled ? `ON · ${state.breakPolicy.dailyLimitMinutes}m/day` : 'Disabled'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 px-3.5 py-2.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Leave Requests</div>
            <div className={`text-sm font-extrabold mt-0.5 tabular-nums ${pendingLeavesCount > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
              {pendingLeavesCount > 0 ? `${pendingLeavesCount} pending` : `${state.leaves.length} total`}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 px-3.5 py-2.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Currency &amp; Tax</div>
            <div className="text-sm font-extrabold text-slate-900 mt-0.5">{state.payroll.currency} ({state.payroll.country})</div>
          </div>
        </div>

        {/* 6 Tabs */}
        <div className="flex gap-1.5 flex-wrap mt-4 pt-4 border-t border-slate-100">
          {(
            [
              { id: 'shifts', label: 'Shifts', Icon: Clock },
              { id: 'breaks', label: 'Breaks', Icon: Coffee },
              { id: 'leaves', label: 'Leaves', Icon: CalendarDays, badge: pendingLeavesCount },
              { id: 'holidays', label: 'Weekends & Holidays', Icon: Palmtree },
              { id: 'payroll', label: 'Salary Structure', Icon: Wallet },
              { id: 'billing', label: 'Client Billing', Icon: Receipt },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            const Icon = t.Icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-slate-50/70 text-slate-600 border-slate-200/80 hover:bg-white hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {'badge' in t && typeof t.badge === 'number' && t.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                      active ? 'bg-white text-emerald-700' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: SHIFTS */}
      {tab === 'shifts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={cardStyle}>
            <h2 style={secTitle}>Create New Shift</h2>
            <p style={secSub}>Shifts automatically control On-time &amp; Late attendance calculation on Timesheets.</p>
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '0.8rem' }}>
              <div>
                <label style={lbl}>Shift Name</label>
                <input value={shiftName} onChange={(e) => setShiftName(e.target.value)} placeholder="e.g. Evening Shift" style={inp} />
              </div>
              <div>
                <label style={lbl}>Start Time</label>
                <input type="time" value={shiftStart} onChange={(e) => setShiftStart(e.target.value)} style={inp} />
              </div>
              <div>
                <label style={lbl}>End Time</label>
                <input type="time" value={shiftEnd} onChange={(e) => setShiftEnd(e.target.value)} style={inp} />
              </div>
              <div>
                <label style={lbl}>Grace (min)</label>
                <input type="number" min={0} max={120} value={shiftGrace} onChange={(e) => setShiftGrace(e.target.value)} style={{ ...inp, width: '90px' }} />
              </div>
              <button
                type="button"
                disabled={saving || !shiftName.trim()}
                onClick={() => {
                  void callApi({ action: 'add_shift', name: shiftName, startTime: shiftStart, endTime: shiftEnd, graceMinutes: Number(shiftGrace) }, 'Shift created!');
                  setShiftName('');
                }}
                style={btnGreen}
              >
                + Add Shift
              </button>
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '1rem' }}>
              {state.shifts.map((s) => (
                <div key={s.id} style={{ padding: '0.55rem 0.85rem', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.8rem' }}>
                  <strong>{s.name}</strong>
                  <span style={{ color: '#64748b' }}>{s.startTime} – {s.endTime} (+{s.graceMinutes}m)</span>
                  {state.shifts.length > 1 && (
                    <button type="button" onClick={() => void callApi({ action: 'delete_shift', shiftId: s.id }, 'Shift removed')} style={{ border: 'none', background: 'none', color: '#dc2626', cursor: 'pointer', fontWeight: 700 }}>
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div style={cardStyle}>
            <h2 style={secTitle}>Assign Shifts to Employees</h2>
            <p style={secSub}>Changes save automatically and apply immediately to Attendance &amp; Late detection.</p>
            <div style={{ overflowX: 'auto', marginTop: '0.85rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '520px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                    <th style={th}>Employee</th>
                    <th style={th}>Assigned Shift</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/70 transition-colors" style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <EmployeeAvatar name={e.name} email={e.email} avatarUrl={e.avatarUrl} size={34} />
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{e.name || e.email.split('@')[0]}</div>
                            <div style={{ fontSize: '0.73rem', color: '#64748b' }}>{e.email}</div>
                          </div>
                        </div>
                      </td>
                      <td style={td}>
                        <div style={{ minWidth: '210px', maxWidth: '300px' }}>
                          <PremiumSelect
                            theme="light"
                            size="sm"
                            fullWidth
                            searchable={false}
                            value={state.shiftAssignments[e.id] || ''}
                            onChange={(val) => void callApi({ action: 'assign_shift', userId: e.id, shiftId: val }, 'Shift updated!')}
                            options={[
                              { value: '', label: 'Company Default' },
                              ...state.shifts.map((s) => ({
                                value: s.id,
                                label: `${s.name} (${s.startTime} – ${s.endTime})`,
                              })),
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BREAKS */}
      {tab === 'breaks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h2 style={secTitle}>Break Management Policy</h2>
                <p style={secSub}>Enable or disable break tracking &amp; daily break limits for your company.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void callApi(
                    {
                      action: 'update_break_policy',
                      enabled: !state.breakPolicy.enabled,
                      dailyLimitMinutes: state.breakPolicy.dailyLimitMinutes,
                      paid: state.breakPolicy.paid,
                    },
                    !state.breakPolicy.enabled ? 'Break Management enabled!' : 'Break Management disabled'
                  )
                }
                style={{
                  ...btnGreen,
                  backgroundColor: state.breakPolicy.enabled ? '#10b981' : '#64748b',
                }}
              >
                {state.breakPolicy.enabled ? '● Enabled (ON)' : '○ Disabled (OFF)'}
              </button>
            </div>

            {state.breakPolicy.enabled && (
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #f1f5f9' }}>
                <div>
                  <label style={lbl}>Daily Break Limit (minutes)</label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={state.breakPolicy.dailyLimitMinutes}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        breakPolicy: { ...prev.breakPolicy, dailyLimitMinutes: Number(e.target.value) || 60 },
                      }))
                    }
                    style={{ ...inp, width: '130px' }}
                  />
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', fontWeight: 600, color: '#334155', paddingBottom: '0.5rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={state.breakPolicy.paid}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        breakPolicy: { ...prev.breakPolicy, paid: e.target.checked },
                      }))
                    }
                  />
                  Paid Breaks
                </label>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void callApi({ action: 'update_break_policy', ...state.breakPolicy }, 'Break policy saved!')}
                  style={btnGreen}
                >
                  Save Policy
                </button>
              </div>
            )}
          </div>

          {state.breakPolicy.enabled && (
            <div style={cardStyle}>
              <h2 style={secTitle}>Log &amp; Review Breaks</h2>
              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '0.75rem' }}>
                <div style={{ minWidth: '190px' }}>
                  <label style={lbl}>Employee</label>
                  <PremiumSelect
                    theme="light"
                    size="sm"
                    fullWidth
                    searchable={employees.length >= 6}
                    value={brkEmpId}
                    onChange={setBrkEmpId}
                    options={employees.map((e) => ({ value: e.id, label: e.name || e.email }))}
                  />
                </div>
                <div style={{ minWidth: '155px' }}>
                  <label style={lbl}>Break Type</label>
                  <PremiumSelect
                    theme="light"
                    size="sm"
                    fullWidth
                    searchable={false}
                    value={brkType}
                    onChange={(val) => setBrkType(val as 'Lunch' | 'Tea / Coffee' | 'Personal')}
                    options={[
                      { value: 'Lunch', label: 'Lunch' },
                      { value: 'Tea / Coffee', label: 'Tea / Coffee' },
                      { value: 'Personal', label: 'Personal' },
                    ]}
                  />
                </div>
                <div>
                  <label style={lbl}>Duration (min)</label>
                  <input type="number" min={1} max={240} value={brkMins} onChange={(e) => setBrkMins(e.target.value)} style={{ ...inp, width: '100px' }} />
                </div>
                <button
                  type="button"
                  disabled={saving || !brkEmpId}
                  onClick={() => {
                    const emp = employees.find((e) => e.id === brkEmpId);
                    void callApi(
                      { action: 'log_break', userId: brkEmpId, employeeName: emp?.name || emp?.email || 'Employee', type: brkType, durationMinutes: Number(brkMins) },
                      'Break logged!'
                    );
                  }}
                  style={btnGreen}
                >
                  + Log Break
                </button>
              </div>

              <div style={{ marginTop: '1rem', overflowX: 'auto' }}>
                {state.breakLogs.length === 0 ? (
                  <p style={{ fontSize: '0.82rem', color: '#94a3b8' }}>No breaks logged yet.</p>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '560px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                        <th style={th}>Date</th>
                        <th style={th}>Employee</th>
                        <th style={th}>Type</th>
                        <th style={th}>Duration</th>
                        <th style={th}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {state.breakLogs.slice(0, 30).map((b) => {
                        const over = b.durationMinutes > state.breakPolicy.dailyLimitMinutes;
                        return (
                          <tr key={b.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={td}>{b.date}</td>
                            <td style={{ ...td, fontWeight: 700 }}>
                              {(() => {
                                const matched = employees.find((emp) => emp.id === b.userId || emp.name === b.employeeName);
                                return (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                                    <EmployeeAvatar name={b.employeeName} email={matched?.email} avatarUrl={matched?.avatarUrl} size={28} />
                                    <span>{b.employeeName}</span>
                                  </div>
                                );
                              })()}
                            </td>
                            <td style={td}>{b.type}</td>
                            <td style={{ ...td, fontWeight: 700 }}>{b.durationMinutes}m</td>
                            <td style={td}>
                              <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', backgroundColor: over ? '#fef2f2' : '#ecfdf5', color: over ? '#dc2626' : '#059669' }}>
                                {over ? 'Over Limit' : 'Within Limit'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LEAVES */}
      {tab === 'leaves' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Yearly Leave Quota Policy */}
          <div style={cardStyle}>
            <h2 style={secTitle}>Yearly Leave Quota ({currentYear})</h2>
            <p style={secSub}>Set annual paid leave allowances. Employees can apply from their portal (/dashboard/leaves) and extra leaves are flagged automatically.</p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '0.8rem' }}>
              <div>
                <label style={lbl}>Casual Days / Year</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={state.leaveQuota.casualDays}
                  onChange={(e) => setState((p) => ({ ...p, leaveQuota: { ...p.leaveQuota, casualDays: Number(e.target.value) || 0 } }))}
                  style={{ ...inp, width: '110px' }}
                />
              </div>
              <div>
                <label style={lbl}>Sick Days / Year</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={state.leaveQuota.sickDays}
                  onChange={(e) => setState((p) => ({ ...p, leaveQuota: { ...p.leaveQuota, sickDays: Number(e.target.value) || 0 } }))}
                  style={{ ...inp, width: '110px' }}
                />
              </div>
              <div>
                <label style={lbl}>Annual Days / Year</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={state.leaveQuota.annualDays}
                  onChange={(e) => setState((p) => ({ ...p, leaveQuota: { ...p.leaveQuota, annualDays: Number(e.target.value) || 0 } }))}
                  style={{ ...inp, width: '110px' }}
                />
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void callApi({ action: 'update_leave_quota', ...state.leaveQuota }, 'Yearly quota saved!')}
                style={btnGreen}
              >
                Save Quota
              </button>
            </div>
          </div>

          {/* Employee Yearly Leave Balance Table */}
          <div style={cardStyle}>
            <h2 style={secTitle}>Employee Leave Balances ({currentYear})</h2>
            <div style={{ overflowX: 'auto', marginTop: '0.75rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '640px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                  <th style={th}>Employee</th>
                  <th style={th}>Casual</th>
                  <th style={th}>Sick</th>
                  <th style={th}>Annual</th>
                  <th style={th}>Total Used / Quota</th>
                  <th style={th}>Extra Taken</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((e) => {
                  const approved = state.leaves.filter(
                    (l) => l.userId === e.id && l.status === 'APPROVED' && l.startDate.startsWith(currentYear)
                  );
                  const cUsed = approved.filter((l) => l.leaveType === 'Casual Leave').reduce((s, l) => s + (l.days || 1), 0);
                  const sUsed = approved.filter((l) => l.leaveType === 'Sick Leave').reduce((s, l) => s + (l.days || 1), 0);
                  const aUsed = approved.filter((l) => l.leaveType === 'Annual Leave').reduce((s, l) => s + (l.days || 1), 0);
                  const uUsed = approved.filter((l) => l.leaveType === 'Unpaid Leave').reduce((s, l) => s + (l.days || 1), 0);
                  const quotaTotal = state.leaveQuota.casualDays + state.leaveQuota.sickDays + state.leaveQuota.annualDays;
                  const usedTotal = cUsed + sUsed + aUsed;
                  const extra = Math.max(0, usedTotal - quotaTotal) + uUsed;
                  return (
                    <tr key={e.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ ...td, fontWeight: 700 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <EmployeeAvatar name={e.name} email={e.email} avatarUrl={e.avatarUrl} size={30} />
                          <span>{e.name || e.email}</span>
                        </div>
                      </td>
                      <td style={td}>{cUsed} / {state.leaveQuota.casualDays}d</td>
                      <td style={td}>{sUsed} / {state.leaveQuota.sickDays}d</td>
                      <td style={td}>{aUsed} / {state.leaveQuota.annualDays}d</td>
                      <td style={{ ...td, fontWeight: 700 }}>{usedTotal} / {quotaTotal}d</td>
                      <td style={td}>
                        {extra > 0 ? (
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
                            +{extra}d Extra
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 600 }}>Within Quota</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>

          <div style={cardStyle}>
            <h2 style={secTitle}>Record / Approve Employee Leave</h2>
            <p style={secSub}>Approved leaves automatically mark employees as &quot;On Leave&quot; instead of &quot;Absent&quot; on Timesheets.</p>
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '0.8rem' }}>
              <div style={{ minWidth: '190px' }}>
                <label style={lbl}>Employee</label>
                <PremiumSelect
                  theme="light"
                  size="sm"
                  fullWidth
                  searchable={employees.length >= 6}
                  value={lvEmpId}
                  onChange={setLvEmpId}
                  options={employees.map((e) => ({ value: e.id, label: e.name || e.email }))}
                />
              </div>
              <div style={{ minWidth: '160px' }}>
                <label style={lbl}>Leave Type</label>
                <PremiumSelect
                  theme="light"
                  size="sm"
                  fullWidth
                  searchable={false}
                  value={lvType}
                  onChange={(val) => setLvType(val as 'Sick Leave' | 'Casual Leave' | 'Annual Leave' | 'Unpaid Leave')}
                  options={[
                    { value: 'Casual Leave', label: 'Casual Leave' },
                    { value: 'Sick Leave', label: 'Sick Leave' },
                    { value: 'Annual Leave', label: 'Annual Leave' },
                    { value: 'Unpaid Leave', label: 'Unpaid Leave' },
                  ]}
                />
              </div>
              <div>
                <label style={lbl}>From</label>
                <input type="date" value={lvStart} onChange={(e) => setLvStart(e.target.value)} style={inp} />
              </div>
              <div>
                <label style={lbl}>To</label>
                <input type="date" value={lvEnd} onChange={(e) => setLvEnd(e.target.value)} style={inp} />
              </div>
              <div>
                <label style={lbl}>Reason</label>
                <input value={lvReason} onChange={(e) => setLvReason(e.target.value)} placeholder="Optional note" style={inp} />
              </div>
              <button
                type="button"
                disabled={saving || !lvEmpId}
                onClick={() => {
                  const emp = employees.find((e) => e.id === lvEmpId);
                  void callApi(
                    {
                      action: 'create_leave',
                      userId: lvEmpId,
                      employeeName: emp?.name || emp?.email || 'Employee',
                      employeeEmail: emp?.email || '',
                      leaveType: lvType,
                      startDate: lvStart,
                      endDate: lvEnd,
                      reason: lvReason,
                    },
                    'Leave recorded!'
                  );
                  setLvReason('');
                }}
                style={btnGreen}
              >
                + Add Leave
              </button>
            </div>
          </div>

          <div style={cardStyle}>
            <h2 style={secTitle}>Leave Requests &amp; History ({state.leaves.length})</h2>
            {state.leaves.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: '0.75rem' }}>No leaves recorded yet.</p>
            ) : (
              <div style={{ overflowX: 'auto', marginTop: '0.75rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '580px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                    <th style={th}>Employee</th>
                    <th style={th}>Type</th>
                    <th style={th}>Dates</th>
                    <th style={th}>Status</th>
                    <th style={th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.leaves.map((l) => {
                    const matched = employees.find((emp) => emp.id === l.userId || emp.email === l.employeeEmail);
                    return (
                    <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ ...td, fontWeight: 700 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <EmployeeAvatar name={l.employeeName} email={l.employeeEmail} avatarUrl={matched?.avatarUrl} size={30} />
                          <span>{l.employeeName}</span>
                        </div>
                      </td>
                      <td style={td}>{l.leaveType}</td>
                      <td style={td}>{l.startDate} → {l.endDate}</td>
                      <td style={td}>
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            backgroundColor: l.status === 'APPROVED' ? '#dcfce7' : l.status === 'REJECTED' ? '#fee2e2' : '#fef3c7',
                            color: l.status === 'APPROVED' ? '#15803d' : l.status === 'REJECTED' ? '#b91c1c' : '#92400e',
                          }}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td style={td}>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button type="button" onClick={() => void callApi({ action: 'review_leave', leaveId: l.id, status: 'APPROVED' }, 'Leave approved')} style={{ padding: '3px 8px', borderRadius: '6px', border: '1px solid #a7f3d0', background: '#ecfdf5', color: '#047857', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>
                            Approve
                          </button>
                          <button type="button" onClick={() => void callApi({ action: 'review_leave', leaveId: l.id, status: 'REJECTED' }, 'Leave rejected')} style={{ padding: '3px 8px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>
                            Reject
                          </button>
                        </div>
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
      )}

      {/* TAB 3B: WEEKENDS & YEARLY PUBLIC HOLIDAYS */}
      {tab === 'holidays' && (() => {
        const wkDays = Array.isArray(state.weekendDays) ? state.weekendDays : [0, 6];
        const hols = Array.isArray(state.publicHolidays) ? state.publicHolidays : [];
        const dayLabels = [
          { num: 0, label: 'Sunday' },
          { num: 1, label: 'Monday' },
          { num: 2, label: 'Tuesday' },
          { num: 3, label: 'Wednesday' },
          { num: 4, label: 'Thursday' },
          { num: 5, label: 'Friday' },
          { num: 6, label: 'Saturday' },
        ];
        const toggleWk = (dNum: number) => {
          const next = wkDays.includes(dNum) ? wkDays.filter((x) => x !== dNum) : [...wkDays, dNum];
          void callApi({ action: 'update_weekends', weekendDays: next }, 'Weekly off days updated');
        };
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={cardStyle}>
              <h2 style={secTitle}>Company Weekly Off Days (Weekends)</h2>
              <p style={secSub}>Select which days of the week your office is closed. Used across Attendance (W) and Monthly Payroll working days.</p>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.85rem' }}>
                {dayLabels.map((d) => {
                  const active = wkDays.includes(d.num);
                  return (
                    <button
                      key={d.num}
                      type="button"
                      disabled={saving}
                      onClick={() => toggleWk(d.num)}
                      style={{
                        padding: '0.5rem 0.95rem',
                        borderRadius: '10px',
                        border: `1px solid ${active ? '#0284c7' : '#e2e8f0'}`,
                        backgroundColor: active ? '#e0f2fe' : '#ffffff',
                        color: active ? '#0369a1' : '#475569',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {active ? '✓ ' : ''}{d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={cardStyle}>
              <h2 style={secTitle}>Yearly Public Holidays ({hols.length})</h2>
              <p style={secSub}>Add national &amp; company holidays. These dates appear as Holiday (H) in Attendance and are never marked Absent.</p>
              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '0.85rem', marginBottom: '1rem' }}>
                <div>
                  <label style={lbl}>Date</label>
                  <input type="date" value={holDate} onChange={(e) => setHolDate(e.target.value)} style={inp} />
                </div>
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <label style={lbl}>Holiday Name</label>
                  <input
                    type="text"
                    value={holName}
                    onChange={(e) => setHolName(e.target.value)}
                    placeholder="e.g. Victory Day, Eid-ul-Fitr, Independence Day"
                    style={{ ...inp, width: '100%' }}
                  />
                </div>
                <button
                  type="button"
                  disabled={saving || !holName.trim()}
                  onClick={async () => {
                    await callApi({ action: 'add_holiday', date: holDate, name: holName }, 'Public holiday added');
                    setHolName('');
                  }}
                  style={btnGreen}
                >
                  + Add Holiday
                </button>
              </div>

              {hols.length === 0 ? (
                <div style={{ fontSize: '0.82rem', color: '#94a3b8', padding: '1rem 0' }}>No public holidays added yet.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '480px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                      <th style={th}>Date</th>
                      <th style={th}>Holiday Name</th>
                      <th style={th}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hols.map((h) => (
                      <tr key={h.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ ...td, fontWeight: 700, fontFamily: 'monospace' }}>{h.date}</td>
                        <td style={{ ...td, fontWeight: 700, color: '#0f172a' }}>{h.name}</td>
                        <td style={td}>
                          <button
                            type="button"
                            onClick={() => void callApi({ action: 'delete_holiday', holidayId: h.id }, 'Holiday removed')}
                            style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB 4: MONTHLY SALARY & PAYROLL (AUTO-GENERATED FROM SALARY STRUCTURE) */}
      {tab === 'payroll' && (() => {
        const autoTaxOn = state.payroll.autoTaxEnabled !== false;
        const profiles = state.payroll.profiles || {};
        const regularMonthlyHours = dailyTargetHours * 22;

        const computedRows = employees.map((e) => {
          const periodSal = state.payroll.salaries[`${e.id}:${currentPeriodKey}`] || state.payroll.salaries[e.id] || {
            baseSalary: 0,
            bonus: 0,
            deduction: 0,
            status: 'UNPAID' as const,
          };
          const profile = profiles[e.id] || {
            payType: (state.payroll.hourlyRates[e.id] || 0) > 0 && periodSal.baseSalary === 0 ? ('HOURLY' as const) : ('MONTHLY' as const),
            amount: periodSal.baseSalary > 0 ? periodSal.baseSalary : state.payroll.hourlyRates[e.id] || 0,
            customTaxPercent: null,
          };

          const secs = userSeconds[e.id] || 0;
          const trackedHours = secs / 3600;
          const regularHours = Math.min(trackedHours, regularMonthlyHours);
          const otHours = Math.max(0, trackedHours - regularMonthlyHours);

          const baseEarned =
            profile.payType === 'HOURLY'
              ? Math.round(regularHours * profile.amount)
              : profile.amount;

          const hourlyRateEquiv =
            profile.payType === 'HOURLY'
              ? profile.amount
              : profile.amount > 0
                ? profile.amount / regularMonthlyHours
                : 0;

          const otPay = Math.round(otHours * hourlyRateEquiv * state.payroll.overtimeMultiplier);
          const gross = baseEarned + otPay + periodSal.bonus;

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
          return { emp: e, profile, periodSal, secs, baseEarned, otPay, gross, autoTax, taxLabel, netPayable };
        });

        const totalPayable = computedRows.reduce((s, r) => s + r.netPayable, 0);
        const totalPaid = computedRows.filter((r) => r.periodSal.status === 'PAID').reduce((s, r) => s + r.netPayable, 0);
        const totalHeld = computedRows.filter((r) => r.periodSal.status === 'HOLD').reduce((s, r) => s + r.netPayable, 0);

        return (
          <div style={cardStyle}>
            {/* Header + Totals */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <h2 style={secTitle}>
                  {payrollSubTab === 'sheet' ? `Monthly Salary Sheet — ${currentPeriodLabel}` : 'Employee Salary Structure'}
                </h2>
                <p style={secSub}>
                  {payrollSubTab === 'sheet'
                    ? 'Auto-generated every month from each employee’s Monthly/Hourly salary profile with automatic country tax.'
                    : 'Configure each employee’s salary once (Monthly or Hourly). Monthly payroll sheets generate automatically from here.'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '1.1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#64748b' }}>PAYABLE</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>{sym}{totalPayable.toLocaleString()}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#059669' }}>PAID</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#059669' }}>{sym}{totalPaid.toLocaleString()}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#d97706' }}>HELD</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#d97706' }}>{sym}{totalHeld.toLocaleString()}</div>
                </div>
              </div>
            </div>

            {/* Sub-header action: link to Sidebar Payroll */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
              <div className="text-xs font-semibold text-slate-600">
                Configure Monthly or Hourly salary profiles below. Monthly payouts are managed in the sidebar <strong className="text-emerald-700">Payroll</strong> page.
              </div>
              <a
                href="/company-admin/payroll"
                style={{ ...btnGreen, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
              >
                Open Monthly Payroll →
              </a>
            </div>

            {/* Country & Currency Picker + Auto Country Tax + OT Rate */}
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '1rem', paddingBottom: '0.9rem', borderBottom: '1px solid #f1f5f9' }}>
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

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/80">
                <span className="px-2 text-[11px] font-semibold text-slate-500">OT Rate:</span>
                {[1, 1.25, 1.5, 2].map((mult) => {
                  const active = state.payroll.overtimeMultiplier === mult;
                  return (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => void callApi({ action: 'update_payroll', overtimeMultiplier: mult }, `OT multiplier set to ${mult}x`)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-white text-emerald-700 shadow-xs ring-1 ring-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mult}x
                    </button>
                  );
                })}
              </div>
            </div>

            {payrollSubTab === 'structure' ? (
              /* SALARY STRUCTURE SETUP TABLE */
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '780px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                      <th style={th}>Employee</th>
                      <th style={th}>Salary Basis</th>
                      <th style={th}>Rate / Base Amount ({sym.trim()})</th>
                      <th style={th}>Tax Rule</th>
                      <th style={th}>Est. Monthly Gross</th>
                      <th style={th}>Est. Auto Tax</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computedRows.map(({ emp, profile, gross, autoTax, taxLabel }) => (
                      <tr key={emp.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ ...td, fontWeight: 700, color: '#0f172a' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <EmployeeAvatar name={emp.name} email={emp.email} avatarUrl={emp.avatarUrl} size={34} />
                            <div>
                              <div>{emp.name || emp.email}</div>
                              <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 500 }}>{emp.email}</div>
                            </div>
                          </div>
                        </td>
                        <td style={td}>
                          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                            {(['MONTHLY', 'HOURLY'] as const).map((pt) => {
                              const active = profile.payType === pt;
                              return (
                                <button
                                  key={pt}
                                  type="button"
                                  onClick={() =>
                                    void callApi(
                                      { action: 'update_payroll', userId: emp.id, profile: { payType: pt } },
                                      `${emp.name || emp.email} set to ${pt === 'MONTHLY' ? 'Monthly' : 'Hourly'} basis`
                                    )
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                    active
                                      ? 'bg-white text-emerald-700 shadow-xs ring-1 ring-slate-200/80'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  {pt === 'MONTHLY' ? 'Monthly' : 'Hourly'}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td style={td}>
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              defaultValue={profile.amount}
                              key={`${emp.id}-${profile.payType}-${profile.amount}`}
                              onBlur={(ev) =>
                                void callApi(
                                  { action: 'update_payroll', userId: emp.id, profile: { amount: Number(ev.target.value) || 0 } },
                                  'Salary structure saved'
                                )
                              }
                              style={{ ...inp, width: '115px' }}
                            />
                            <span className="text-[11px] font-semibold text-slate-400">
                              {profile.payType === 'HOURLY' ? '/ hr' : '/ mo'}
                            </span>
                          </div>
                        </td>
                        <td style={td}>
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={60}
                              placeholder="Auto"
                              defaultValue={profile.customTaxPercent ?? ''}
                              onBlur={(ev) =>
                                void callApi(
                                  {
                                    action: 'update_payroll',
                                    userId: emp.id,
                                    profile: { customTaxPercent: ev.target.value === '' ? null : Number(ev.target.value) },
                                  },
                                  'Tax rule updated'
                                )
                              }
                              style={{ ...inp, width: '76px' }}
                            />
                            <span className="text-[11px] text-slate-400">% (blank = Auto)</span>
                          </div>
                        </td>
                        <td style={{ ...td, fontWeight: 700, color: '#0f172a' }}>{sym}{gross.toLocaleString()}</td>
                        <td style={td}>
                          <span className="font-bold text-rose-600">{sym}{autoTax.toLocaleString()}</span>
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600">
                            {taxLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              /* AUTO-GENERATED MONTHLY SALARY SHEET */
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '920px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                      <th style={th}>Employee</th>
                      <th style={th}>Basis &amp; Hours</th>
                      <th style={th}>Earned Base ({sym.trim()})</th>
                      <th style={th}>Overtime</th>
                      <th style={th}>Bonus</th>
                      <th style={th}>Auto Tax</th>
                      <th style={th}>Extra Deduct</th>
                      <th style={th}>Net Payable</th>
                      <th style={th}>Track Box</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computedRows.map(({ emp, profile, periodSal, secs, baseEarned, otPay, autoTax, taxLabel, netPayable }) => (
                      <tr
                        key={emp.id}
                        style={{
                          borderBottom: '1px solid #f1f5f9',
                          backgroundColor: periodSal.status === 'PAID' ? '#f0fdf4' : periodSal.status === 'HOLD' ? '#fffbeb' : '#ffffff',
                        }}
                      >
                        <td style={{ ...td, fontWeight: 700, color: '#0f172a' }}>{emp.name || emp.email}</td>
                        <td style={td}>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                profile.payType === 'HOURLY'
                                  ? 'bg-indigo-50 text-indigo-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {profile.payType === 'HOURLY' ? `Hourly (${sym}${profile.amount}/h)` : 'Monthly'}
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">{fmtHours(secs)}</span>
                          </div>
                        </td>
                        <td style={{ ...td, fontWeight: 700, color: '#0f172a' }}>{sym}{baseEarned.toLocaleString()}</td>
                        <td style={{ ...td, fontWeight: 700, color: '#2563eb' }}>{sym}{otPay.toLocaleString()}</td>
                        <td style={td}>
                          <input
                            type="number"
                            min={0}
                            defaultValue={periodSal.bonus}
                            onBlur={(ev) =>
                              void callApi(
                                { action: 'update_payroll', userId: emp.id, periodKey: currentPeriodKey, salaryRow: { bonus: Number(ev.target.value) || 0 } },
                                'Bonus saved'
                              )
                            }
                            style={{ ...inp, width: '82px' }}
                          />
                        </td>
                        <td style={td}>
                          <div className="font-bold text-rose-600">-{sym}{autoTax.toLocaleString()}</div>
                          <div className="text-[10px] text-slate-400 font-medium">{taxLabel}</div>
                        </td>
                        <td style={td}>
                          <input
                            type="number"
                            min={0}
                            defaultValue={periodSal.deduction}
                            onBlur={(ev) =>
                              void callApi(
                                { action: 'update_payroll', userId: emp.id, periodKey: currentPeriodKey, salaryRow: { deduction: Number(ev.target.value) || 0 } },
                                'Extra deduction saved'
                              )
                            }
                            style={{ ...inp, width: '82px', color: '#dc2626' }}
                          />
                        </td>
                        <td style={{ ...td, fontWeight: 800, color: '#1d4ed8' }}>{sym}{netPayable.toLocaleString()}</td>
                        <td style={td}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.78rem', fontWeight: 600 }}>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: '#047857' }}>
                              <input
                                type="checkbox"
                                checked={periodSal.status === 'PAID'}
                                onChange={(ev) =>
                                  void callApi({
                                    action: 'update_payroll',
                                    userId: emp.id,
                                    periodKey: currentPeriodKey,
                                    salaryRow: { status: ev.target.checked ? 'PAID' : 'UNPAID' },
                                  })
                                }
                              />
                              Paid
                            </label>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: '#b45309' }}>
                              <input
                                type="checkbox"
                                checked={periodSal.status === 'HOLD'}
                                onChange={(ev) =>
                                  void callApi({
                                    action: 'update_payroll',
                                    userId: emp.id,
                                    periodKey: currentPeriodKey,
                                    salaryRow: { status: ev.target.checked ? 'HOLD' : 'UNPAID' },
                                  })
                                }
                              />
                              Hold
                            </label>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 5: CLIENT BILLING */}
      {tab === 'billing' && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <h2 style={secTitle}>Client Billing &amp; Project Rates (Month-to-Date)</h2>
              <p style={secSub}>Assign a client name and billable hourly rate per project to generate billing exports.</p>
            </div>
            <button type="button" onClick={exportBillingCsv} style={btnGreen}>
              Export Billing CSV
            </button>
          </div>

          {projects.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: '#64748b' }}>Create a project in Settings first to set client billing rates.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '680px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                  <th style={th}>Project</th>
                  <th style={th}>Client Name</th>
                  <th style={th}>Billable Rate ({state.payroll.currency}/hr)</th>
                  <th style={th}>MTD Hours</th>
                  <th style={{ ...th, textAlign: 'right' }}>Total Billable</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => {
                  const cfg = state.billing[p.id] || { clientName: '', hourlyRate: 0 };
                  const hrs = (projectSeconds[p.id] || 0) / 3600;
                  const total = hrs * cfg.hourlyRate;
                  return (
                    <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ ...td, fontWeight: 700 }}>{p.name}</td>
                      <td style={td}>
                        <input
                          defaultValue={cfg.clientName}
                          placeholder="Client name"
                          onBlur={(ev) =>
                            void callApi({ action: 'update_billing', projectId: p.id, clientName: ev.target.value, hourlyRate: cfg.hourlyRate }, 'Client saved')
                          }
                          style={inp}
                        />
                      </td>
                      <td style={td}>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          defaultValue={cfg.hourlyRate}
                          onBlur={(ev) =>
                            void callApi({ action: 'update_billing', projectId: p.id, clientName: cfg.clientName, hourlyRate: Number(ev.target.value) || 0 }, 'Rate saved')
                          }
                          style={{ ...inp, width: '110px' }}
                        />
                      </td>
                      <td style={td}>{fmtHours(projectSeconds[p.id] || 0)}</td>
                      <td style={{ ...td, textAlign: 'right', fontWeight: 800, color: '#2563eb' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span>{sym}{total.toFixed(2)}</span>
                          <button
                            type="button"
                            onClick={() => void downloadClientInvoicePdf(p.name, cfg.clientName || 'Client', hrs, cfg.hourlyRate)}
                            style={{
                              padding: '4px 9px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              backgroundColor: '#ffffff',
                              color: '#0f172a',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Invoice PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  padding: '1.25rem 1.4rem',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
};
const secTitle: React.CSSProperties = { fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: 0 };
const secSub: React.CSSProperties = { fontSize: '0.78rem', color: '#64748b', margin: '0.2rem 0 0' };
const lbl: React.CSSProperties = { display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '4px' };
const inp: React.CSSProperties = { padding: '0.45rem 0.7rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.82rem', color: '#0f172a', backgroundColor: '#ffffff', outline: 'none' };
const btnGreen: React.CSSProperties = { padding: '0.48rem 1rem', borderRadius: '8px', border: 'none', backgroundColor: '#10b981', color: '#ffffff', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' };
const th: React.CSSProperties = { padding: '0.75rem 0.9rem', textAlign: 'left', fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' };
const td: React.CSSProperties = { padding: '0.75rem 0.9rem', fontSize: '0.82rem', color: '#334155' };
