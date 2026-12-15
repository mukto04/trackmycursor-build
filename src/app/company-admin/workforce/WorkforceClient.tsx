'use client';

import React, { useState } from 'react';
import type { CompanyWorkforceState } from '@/lib/workforce';

const COUNTRY_CURRENCIES = [
  { country: 'United States', currency: 'USD', symbol: '$' },
  { country: 'Bangladesh', currency: 'BDT', symbol: '৳' },
  { country: 'India', currency: 'INR', symbol: '₹' },
  { country: 'United Kingdom', currency: 'GBP', symbol: '£' },
  { country: 'European Union', currency: 'EUR', symbol: '€' },
  { country: 'United Arab Emirates', currency: 'AED', symbol: 'AED ' },
  { country: 'Saudi Arabia', currency: 'SAR', symbol: 'SAR ' },
  { country: 'Canada', currency: 'CAD', symbol: 'C$' },
  { country: 'Australia', currency: 'AUD', symbol: 'A$' },
  { country: 'Singapore', currency: 'SGD', symbol: 'S$' },
  { country: 'Malaysia', currency: 'MYR', symbol: 'RM ' },
  { country: 'Pakistan', currency: 'PKR', symbol: 'Rs ' },
  { country: 'Philippines', currency: 'PHP', symbol: '₱' },
  { country: 'Japan', currency: 'JPY', symbol: '¥' },
];

type Emp = { id: string; name: string | null; email: string };
type Proj = { id: string; name: string };
type TabKey = 'shifts' | 'breaks' | 'leaves' | 'payroll' | 'billing';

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
  const [state, setState] = useState<CompanyWorkforceState>(initialState);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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

  const callApi = async (payload: Record<string, any>, successMsg?: string) => {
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
          setNotice(successMsg);
          setTimeout(() => setNotice(null), 3000);
        }
      }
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Header */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Workforce Management
            </h1>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0' }}>
              Shifts, Breaks, Leaves, Payroll &amp; Client Billing for {companyName}.
            </p>
          </div>
          {notice && (
            <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '0.35rem 0.8rem', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
              ✓ {notice}
            </span>
          )}
        </div>

        {/* 5 Tabs */}
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '1rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.85rem' }}>
          {(
            [
              { id: 'shifts', label: '🕒 Shifts' },
              { id: 'breaks', label: '☕ Breaks' },
              { id: 'leaves', label: '📅 Leaves' },
              { id: 'payroll', label: '💵 Payroll' },
              { id: 'billing', label: '🧾 Client Billing' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                style={{
                  padding: '0.48rem 0.95rem',
                  borderRadius: '9px',
                  border: `1px solid ${active ? '#10b981' : '#e2e8f0'}`,
                  backgroundColor: active ? '#ecfdf5' : '#ffffff',
                  color: active ? '#047857' : '#475569',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {t.label}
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
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '0.75rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                  <th style={th}>Employee</th>
                  <th style={th}>Assigned Shift</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((e) => (
                  <tr key={e.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={td}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{e.name || e.email.split('@')[0]}</div>
                      <div style={{ fontSize: '0.73rem', color: '#64748b' }}>{e.email}</div>
                    </td>
                    <td style={td}>
                      <select
                        value={state.shiftAssignments[e.id] || ''}
                        onChange={(ev) => void callApi({ action: 'assign_shift', userId: e.id, shiftId: ev.target.value }, 'Shift updated!')}
                        style={inp}
                      >
                        <option value="">Company Default</option>
                        {state.shifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.startTime} – {s.endTime})
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                <div>
                  <label style={lbl}>Employee</label>
                  <select value={brkEmpId} onChange={(e) => setBrkEmpId(e.target.value)} style={inp}>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>{e.name || e.email}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={lbl}>Break Type</label>
                  <select value={brkType} onChange={(e) => setBrkType(e.target.value as any)} style={inp}>
                    <option value="Lunch">Lunch</option>
                    <option value="Tea / Coffee">Tea / Coffee</option>
                    <option value="Personal">Personal</option>
                  </select>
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

              <div style={{ marginTop: '1rem' }}>
                {state.breakLogs.length === 0 ? (
                  <p style={{ fontSize: '0.82rem', color: '#94a3b8' }}>No breaks logged yet.</p>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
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
                            <td style={{ ...td, fontWeight: 700 }}>{b.employeeName}</td>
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
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '0.75rem' }}>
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
                      <td style={{ ...td, fontWeight: 700 }}>{e.name || e.email}</td>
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

          <div style={cardStyle}>
            <h2 style={secTitle}>Record / Approve Employee Leave</h2>
            <p style={secSub}>Approved leaves automatically mark employees as &quot;On Leave&quot; instead of &quot;Absent&quot; on Timesheets.</p>
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '0.8rem' }}>
              <div>
                <label style={lbl}>Employee</label>
                <select value={lvEmpId} onChange={(e) => setLvEmpId(e.target.value)} style={inp}>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.name || e.email}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={lbl}>Leave Type</label>
                <select value={lvType} onChange={(e) => setLvType(e.target.value as any)} style={inp}>
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Annual Leave">Annual Leave</option>
                  <option value="Unpaid Leave">Unpaid Leave</option>
                </select>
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
              <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '0.75rem' }}>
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
                  {state.leaves.map((l) => (
                    <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ ...td, fontWeight: 700 }}>{l.employeeName}</td>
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
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MONTHLY SALARY & PAYROLL (ENTERPRISE TABLE) */}
      {tab === 'payroll' && (() => {
        const computedRows = employees.map((e) => {
          const periodSal = state.payroll.salaries[`${e.id}:${currentPeriodKey}`] || state.payroll.salaries[e.id] || {
            baseSalary: 0,
            bonus: 0,
            deduction: 0,
            status: 'UNPAID' as const,
          };
          const secs = userSeconds[e.id] || 0;
          const otHrs = Math.max(0, secs - monthlyRegularSec) / 3600;
          const hourlyApprox = periodSal.baseSalary > 0 ? periodSal.baseSalary / (dailyTargetHours * 22) : state.payroll.hourlyRates[e.id] || 0;
          const otPay = Math.round(otHrs * hourlyApprox * state.payroll.overtimeMultiplier);
          const netPayable = Math.max(0, periodSal.baseSalary + otPay + periodSal.bonus - periodSal.deduction);
          return { emp: e, periodSal, secs, otPay, netPayable };
        });

        const totalPayable = computedRows.reduce((s, r) => s + r.netPayable, 0);
        const totalPaid = computedRows.filter((r) => r.periodSal.status === 'PAID').reduce((s, r) => s + r.netPayable, 0);
        const totalHeld = computedRows.filter((r) => r.periodSal.status === 'HOLD').reduce((s, r) => s + r.netPayable, 0);

        return (
          <div style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <h2 style={secTitle}>Monthly Salary — {currentPeriodLabel}</h2>
                <p style={secSub}>Monthly payout records with base salary, overtime, bonus, deductions, and Paid/Hold tracking.</p>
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

            {/* Country & Currency Selector */}
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '1rem', paddingBottom: '0.85rem', borderBottom: '1px solid #f1f5f9' }}>
              <select
                value={state.payroll.currency}
                onChange={(e) => {
                  const found = COUNTRY_CURRENCIES.find((c) => c.currency === e.target.value) || COUNTRY_CURRENCIES[0];
                  void callApi(
                    { action: 'update_payroll', country: found.country, currency: found.currency, currencySymbol: found.symbol },
                    `Currency set to ${found.country} (${found.currency})`
                  );
                }}
                style={inp}
              >
                {COUNTRY_CURRENCIES.map((c) => (
                  <option key={c.currency} value={c.currency}>
                    {c.country} — {c.currency} ({c.symbol.trim()})
                  </option>
                ))}
              </select>
              <select
                value={String(state.payroll.overtimeMultiplier)}
                onChange={(e) => void callApi({ action: 'update_payroll', overtimeMultiplier: Number(e.target.value) }, 'OT multiplier saved')}
                style={inp}
              >
                <option value="1">1.0x Overtime</option>
                <option value="1.25">1.25x Overtime</option>
                <option value="1.5">1.5x Overtime</option>
                <option value="2">2.0x Overtime</option>
              </select>
              <button type="button" onClick={exportPayrollCsv} style={{ ...btnGreen, marginLeft: 'auto' }}>
                Export Payroll CSV
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '820px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                    <th style={th}>Employee</th>
                    <th style={th}>Period</th>
                    <th style={th}>Base Salary ({sym.trim()})</th>
                    <th style={th}>Overtime Pay</th>
                    <th style={th}>Bonus</th>
                    <th style={th}>Tax / Deduction</th>
                    <th style={th}>Net Payable</th>
                    <th style={th}>Track Box</th>
                  </tr>
                </thead>
                <tbody>
                  {computedRows.map(({ emp, periodSal, otPay, netPayable }) => (
                    <tr
                      key={emp.id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        backgroundColor: periodSal.status === 'PAID' ? '#f0fdf4' : periodSal.status === 'HOLD' ? '#fffbeb' : '#ffffff',
                      }}
                    >
                      <td style={{ ...td, fontWeight: 700, color: '#0f172a' }}>{emp.name || emp.email}</td>
                      <td style={{ ...td, color: '#64748b', fontSize: '0.78rem' }}>{currentPeriodLabel}</td>
                      <td style={td}>
                        <input
                          type="number"
                          min={0}
                          defaultValue={periodSal.baseSalary}
                          onBlur={(ev) =>
                            void callApi(
                              { action: 'update_payroll', userId: emp.id, periodKey: currentPeriodKey, salaryRow: { baseSalary: Number(ev.target.value) || 0 } },
                              'Base salary saved'
                            )
                          }
                          style={{ ...inp, width: '105px' }}
                        />
                      </td>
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
                          style={{ ...inp, width: '90px' }}
                        />
                      </td>
                      <td style={td}>
                        <input
                          type="number"
                          min={0}
                          defaultValue={periodSal.deduction}
                          onBlur={(ev) =>
                            void callApi(
                              { action: 'update_payroll', userId: emp.id, periodKey: currentPeriodKey, salaryRow: { deduction: Number(ev.target.value) || 0 } },
                              'Deduction saved'
                            )
                          }
                          style={{ ...inp, width: '90px', color: '#dc2626' }}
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
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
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
