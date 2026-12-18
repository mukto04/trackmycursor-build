import { NextResponse } from 'next/server';
import { requireAdminCompany } from '@/lib/company-admin';
import { prisma } from '@/lib/prisma';
import { getCompanyWorkforce, saveCompanyWorkforce } from '@/lib/workforce';
import { recordCompanyAuditLog } from '@/lib/audit-log';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = await requireAdminCompany('/company-admin/workforce');
    const state = await getCompanyWorkforce(admin.companyId);
    return NextResponse.json({ ok: true, state });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminCompany('/company-admin/workforce');
    const body = (await req.json().catch(() => ({}))) as Record<string, any>;
    const action = String(body.action || '');
    const state = await getCompanyWorkforce(admin.companyId);

    const actor = await prisma.user.findUnique({
      where: { id: admin.userId },
      select: { name: true, email: true },
    });
    const actorName = actor?.name || actor?.email || 'Admin';
    const actorEmail = actor?.email || 'admin';

    if (action === 'add_shift') {
      const name = String(body.name || '').trim();
      const startTime = String(body.startTime || '09:00').trim();
      const endTime = String(body.endTime || '18:00').trim();
      const graceMinutes = Math.max(0, Math.min(120, Number(body.graceMinutes ?? 15)));
      if (!name) return NextResponse.json({ error: 'Shift name required' }, { status: 400 });
      state.shifts.push({
        id: `shift-${Date.now()}`,
        name,
        startTime,
        endTime,
        graceMinutes,
      });
      await saveCompanyWorkforce(admin.companyId, state);
      await recordCompanyAuditLog(admin.companyId, {
        actorEmail,
        actorName,
        action: 'Created Shift',
        category: 'settings',
        target: name,
        details: `Created shift "${name}" (${startTime} – ${endTime}, ${graceMinutes}m grace)`,
      });
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'delete_shift') {
      const shiftId = String(body.shiftId || '');
      state.shifts = state.shifts.filter((s) => s.id !== shiftId);
      for (const [uid, sid] of Object.entries(state.shiftAssignments)) {
        if (sid === shiftId) delete state.shiftAssignments[uid];
      }
      if (body.addHourlyPayment && typeof body.addHourlyPayment === 'object') {
        const p = body.addHourlyPayment as Record<string, unknown>;
        const uid = String(p.userId || '');
        const mk = String(p.monthKey || '');
        const amt = Math.max(0, Number(p.amount) || 0);
        const dt = String(p.date || new Date().toISOString().slice(0, 10));
        const note = String(p.note || '').trim() || 'Installment payout';
        if (uid && /^\d{4}-\d{2}$/.test(mk) && amt > 0) {
          if (!Array.isArray(state.payroll.hourlyPayments)) state.payroll.hourlyPayments = [];
          state.payroll.hourlyPayments.unshift({
            id: `hp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            userId: uid,
            monthKey: mk,
            amount: amt,
            date: dt,
            note,
            recordedBy: actorName,
            createdAt: new Date().toISOString(),
          });
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Recorded Hourly Payout',
            category: 'employee',
            target: uid,
            details: `Paid ${state.payroll.currencySymbol}${amt} for ${mk} (${note})`,
          });
        }
      }
      if (body.deleteHourlyPaymentId) {
        const delId = String(body.deleteHourlyPaymentId);
        if (Array.isArray(state.payroll.hourlyPayments)) {
          state.payroll.hourlyPayments = state.payroll.hourlyPayments.filter((x) => x.id !== delId);
        }
      }
      if (body.closeMonth && /^\d{4}-\d{2}$/.test(String(body.closeMonth))) {
        const mk = String(body.closeMonth);
        if (!Array.isArray(state.payroll.closedMonths)) state.payroll.closedMonths = [];
        if (!state.payroll.closedMonths.includes(mk)) {
          state.payroll.closedMonths.push(mk);
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Closed Payroll Month',
            category: 'settings',
            target: mk,
            details: `Finalized and closed monthly payroll for ${mk}`,
          });
        }
      }
      await saveCompanyWorkforce(admin.companyId, state);
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'assign_shift') {
      const userId = String(body.userId || '');
      const shiftId = String(body.shiftId || '');
      if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });
      if (!shiftId) delete state.shiftAssignments[userId];
      else state.shiftAssignments[userId] = shiftId;
      if (body.addHourlyPayment && typeof body.addHourlyPayment === 'object') {
        const p = body.addHourlyPayment as Record<string, unknown>;
        const uid = String(p.userId || '');
        const mk = String(p.monthKey || '');
        const amt = Math.max(0, Number(p.amount) || 0);
        const dt = String(p.date || new Date().toISOString().slice(0, 10));
        const note = String(p.note || '').trim() || 'Installment payout';
        if (uid && /^\d{4}-\d{2}$/.test(mk) && amt > 0) {
          if (!Array.isArray(state.payroll.hourlyPayments)) state.payroll.hourlyPayments = [];
          state.payroll.hourlyPayments.unshift({
            id: `hp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            userId: uid,
            monthKey: mk,
            amount: amt,
            date: dt,
            note,
            recordedBy: actorName,
            createdAt: new Date().toISOString(),
          });
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Recorded Hourly Payout',
            category: 'employee',
            target: uid,
            details: `Paid ${state.payroll.currencySymbol}${amt} for ${mk} (${note})`,
          });
        }
      }
      if (body.deleteHourlyPaymentId) {
        const delId = String(body.deleteHourlyPaymentId);
        if (Array.isArray(state.payroll.hourlyPayments)) {
          state.payroll.hourlyPayments = state.payroll.hourlyPayments.filter((x) => x.id !== delId);
        }
      }
      if (body.closeMonth && /^\d{4}-\d{2}$/.test(String(body.closeMonth))) {
        const mk = String(body.closeMonth);
        if (!Array.isArray(state.payroll.closedMonths)) state.payroll.closedMonths = [];
        if (!state.payroll.closedMonths.includes(mk)) {
          state.payroll.closedMonths.push(mk);
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Closed Payroll Month',
            category: 'settings',
            target: mk,
            details: `Finalized and closed monthly payroll for ${mk}`,
          });
        }
      }
      await saveCompanyWorkforce(admin.companyId, state);
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'update_break_policy') {
      state.breakPolicy = {
        enabled: Boolean(body.enabled),
        dailyLimitMinutes: Math.max(5, Math.min(240, Number(body.dailyLimitMinutes) || 60)),
        paid: Boolean(body.paid),
      };
      await saveCompanyWorkforce(admin.companyId, state);
      await recordCompanyAuditLog(admin.companyId, {
        actorEmail,
        actorName,
        action: 'Updated Break Policy',
        category: 'settings',
        target: 'Break Management',
        details: `${state.breakPolicy.enabled ? 'Enabled' : 'Disabled'} break management (${state.breakPolicy.dailyLimitMinutes}m/day, ${state.breakPolicy.paid ? 'Paid' : 'Unpaid'})`,
      });
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'log_break') {
      const userId = String(body.userId || '');
      const employeeName = String(body.employeeName || 'Employee');
      const date = String(body.date || new Date().toISOString().slice(0, 10));
      const type = (['Lunch', 'Tea / Coffee', 'Personal'].includes(body.type) ? body.type : 'Lunch') as 'Lunch' | 'Tea / Coffee' | 'Personal';
      const durationMinutes = Math.max(1, Math.min(240, Number(body.durationMinutes) || 15));
      if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });
      state.breakLogs.unshift({
        id: `brk-${Date.now()}`,
        userId,
        employeeName,
        date,
        type,
        durationMinutes,
        createdAt: new Date().toISOString(),
      });
      if (body.addHourlyPayment && typeof body.addHourlyPayment === 'object') {
        const p = body.addHourlyPayment as Record<string, unknown>;
        const uid = String(p.userId || '');
        const mk = String(p.monthKey || '');
        const amt = Math.max(0, Number(p.amount) || 0);
        const dt = String(p.date || new Date().toISOString().slice(0, 10));
        const note = String(p.note || '').trim() || 'Installment payout';
        if (uid && /^\d{4}-\d{2}$/.test(mk) && amt > 0) {
          if (!Array.isArray(state.payroll.hourlyPayments)) state.payroll.hourlyPayments = [];
          state.payroll.hourlyPayments.unshift({
            id: `hp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            userId: uid,
            monthKey: mk,
            amount: amt,
            date: dt,
            note,
            recordedBy: actorName,
            createdAt: new Date().toISOString(),
          });
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Recorded Hourly Payout',
            category: 'employee',
            target: uid,
            details: `Paid ${state.payroll.currencySymbol}${amt} for ${mk} (${note})`,
          });
        }
      }
      if (body.deleteHourlyPaymentId) {
        const delId = String(body.deleteHourlyPaymentId);
        if (Array.isArray(state.payroll.hourlyPayments)) {
          state.payroll.hourlyPayments = state.payroll.hourlyPayments.filter((x) => x.id !== delId);
        }
      }
      if (body.closeMonth && /^\d{4}-\d{2}$/.test(String(body.closeMonth))) {
        const mk = String(body.closeMonth);
        if (!Array.isArray(state.payroll.closedMonths)) state.payroll.closedMonths = [];
        if (!state.payroll.closedMonths.includes(mk)) {
          state.payroll.closedMonths.push(mk);
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Closed Payroll Month',
            category: 'settings',
            target: mk,
            details: `Finalized and closed monthly payroll for ${mk}`,
          });
        }
      }
      await saveCompanyWorkforce(admin.companyId, state);
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'update_leave_quota') {
      state.leaveQuota = {
        casualDays: Math.max(0, Math.min(60, Number(body.casualDays ?? 10))),
        sickDays: Math.max(0, Math.min(60, Number(body.sickDays ?? 10))),
        annualDays: Math.max(0, Math.min(60, Number(body.annualDays ?? 14))),
      };
      await saveCompanyWorkforce(admin.companyId, state);
      await recordCompanyAuditLog(admin.companyId, {
        actorEmail,
        actorName,
        action: 'Updated Yearly Leave Quota',
        category: 'settings',
        target: 'Leave Policy',
        details: `Casual: ${state.leaveQuota.casualDays}d, Sick: ${state.leaveQuota.sickDays}d, Annual: ${state.leaveQuota.annualDays}d`,
      });
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'create_leave') {
      const { calcLeaveDays } = await import('@/lib/workforce');
      const userId = String(body.userId || '');
      const employeeName = String(body.employeeName || 'Employee');
      const employeeEmail = String(body.employeeEmail || '');
      const leaveType = (['Sick Leave', 'Casual Leave', 'Annual Leave', 'Unpaid Leave'].includes(body.leaveType)
        ? body.leaveType
        : 'Casual Leave') as 'Sick Leave' | 'Casual Leave' | 'Annual Leave' | 'Unpaid Leave';
      const startDate = String(body.startDate || '');
      const endDate = String(body.endDate || startDate);
      const reason = String(body.reason || '').trim() || 'Requested leave';
      if (!userId || !startDate) return NextResponse.json({ error: 'userId and startDate required' }, { status: 400 });
      state.leaves.unshift({
        id: `lv-${Date.now()}`,
        userId,
        employeeName,
        employeeEmail,
        leaveType,
        startDate,
        endDate,
        days: calcLeaveDays(startDate, endDate),
        reason,
        status: 'APPROVED',
        reviewedBy: actorName,
        reviewedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });
      await saveCompanyWorkforce(admin.companyId, state);
      await recordCompanyAuditLog(admin.companyId, {
        actorEmail,
        actorName,
        action: 'Recorded Leave',
        category: 'employee',
        target: employeeName,
        details: `${leaveType} (${startDate} to ${endDate}) for ${employeeName}`,
      });
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'review_leave') {
      const leaveId = String(body.leaveId || '');
      const status = body.status === 'APPROVED' ? 'APPROVED' : 'REJECTED';
      const target = state.leaves.find((l) => l.id === leaveId);
      if (target) {
        target.status = status;
        target.reviewedBy = actorName;
        target.reviewedAt = new Date().toISOString();
        await saveCompanyWorkforce(admin.companyId, state);
        await recordCompanyAuditLog(admin.companyId, {
          actorEmail,
          actorName,
          action: status === 'APPROVED' ? 'Approved Leave' : 'Rejected Leave',
          category: 'employee',
          target: target.employeeName,
          details: `${status} ${target.leaveType} (${target.startDate} – ${target.endDate}) for ${target.employeeName}`,
        });
      }
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'update_payroll') {
      if (body.country) state.payroll.country = String(body.country);
      if (body.currency) state.payroll.currency = String(body.currency).toUpperCase().slice(0, 6);
      if (body.currencySymbol) state.payroll.currencySymbol = String(body.currencySymbol).slice(0, 6);
      if (body.overtimeMultiplier !== undefined) {
        state.payroll.overtimeMultiplier = Math.max(1, Math.min(3, Number(body.overtimeMultiplier) || 1.5));
      }
      if (body.autoTaxEnabled !== undefined) {
        state.payroll.autoTaxEnabled = Boolean(body.autoTaxEnabled);
      }
      if (body.deductionPolicy && typeof body.deductionPolicy === 'object') {
        const prev = state.payroll.deductionPolicy || {
          overtimeBonusEnabled: true,
          shortageDeductionEnabled: false,
          shortageMultiplier: 1,
          unproductiveDeductionEnabled: false,
          unproductiveMultiplier: 1,
        };
        const dp = body.deductionPolicy as Record<string, unknown>;
        state.payroll.deductionPolicy = {
          overtimeBonusEnabled: dp.overtimeBonusEnabled !== undefined ? Boolean(dp.overtimeBonusEnabled) : prev.overtimeBonusEnabled,
          shortageDeductionEnabled: dp.shortageDeductionEnabled !== undefined ? Boolean(dp.shortageDeductionEnabled) : prev.shortageDeductionEnabled,
          shortageMultiplier: dp.shortageMultiplier !== undefined ? Math.max(0.25, Math.min(2, Number(dp.shortageMultiplier) || 1)) : prev.shortageMultiplier,
          unproductiveDeductionEnabled: dp.unproductiveDeductionEnabled !== undefined ? Boolean(dp.unproductiveDeductionEnabled) : prev.unproductiveDeductionEnabled,
          unproductiveMultiplier: dp.unproductiveMultiplier !== undefined ? Math.max(0.25, Math.min(2, Number(dp.unproductiveMultiplier) || 1)) : prev.unproductiveMultiplier,
          minActivityPercent:
            dp.minActivityPercent !== undefined
              ? Math.max(10, Math.min(95, Math.round(Number(dp.minActivityPercent) || 50)))
              : (prev.minActivityPercent ?? 50),
          exemptUserIds: Array.isArray(dp.exemptUserIds)
            ? dp.exemptUserIds.map((id) => String(id))
            : (prev.exemptUserIds ?? []),
        };
      }
      if (body.userId && body.profile) {
        if (!state.payroll.profiles) state.payroll.profiles = {};
        const uid = String(body.userId);
        const existing = state.payroll.profiles[uid] || { payType: 'MONTHLY' as const, amount: 0, customTaxPercent: null };
        const payType = body.profile.payType === 'HOURLY' ? 'HOURLY' : body.profile.payType === 'MONTHLY' ? 'MONTHLY' : existing.payType;
        const amount = body.profile.amount !== undefined ? Math.max(0, Number(body.profile.amount) || 0) : existing.amount;
        const customTaxPercent =
          body.profile.customTaxPercent === '' || body.profile.customTaxPercent === null
            ? null
            : body.profile.customTaxPercent !== undefined
              ? Math.max(0, Math.min(60, Number(body.profile.customTaxPercent) || 0))
              : existing.customTaxPercent ?? null;
        state.payroll.profiles[uid] = { payType, amount, customTaxPercent };
        if (payType === 'HOURLY') {
          state.payroll.hourlyRates[uid] = amount;
        }
      }
      if (body.userId && body.hourlyRate !== undefined) {
        state.payroll.hourlyRates[String(body.userId)] = Math.max(0, Number(body.hourlyRate) || 0);
      }
      if (body.userId && body.salaryRow) {
        const key = body.periodKey ? `${body.userId}:${body.periodKey}` : String(body.userId);
        const existingRow = state.payroll.salaries[key] || { baseSalary: 0, bonus: 0, deduction: 0, status: 'UNPAID' as const };
        state.payroll.salaries[key] = {
          baseSalary: body.salaryRow.baseSalary !== undefined ? Math.max(0, Number(body.salaryRow.baseSalary) || 0) : existingRow.baseSalary,
          bonus: body.salaryRow.bonus !== undefined ? Math.max(0, Number(body.salaryRow.bonus) || 0) : existingRow.bonus,
          deduction: body.salaryRow.deduction !== undefined ? Math.max(0, Number(body.salaryRow.deduction) || 0) : existingRow.deduction,
          status: ['UNPAID', 'PAID', 'HOLD'].includes(body.salaryRow.status) ? body.salaryRow.status : existingRow.status,
        };
      }
      if (body.addHourlyPayment && typeof body.addHourlyPayment === 'object') {
        const p = body.addHourlyPayment as Record<string, unknown>;
        const uid = String(p.userId || '');
        const mk = String(p.monthKey || '');
        const amt = Math.max(0, Number(p.amount) || 0);
        const dt = String(p.date || new Date().toISOString().slice(0, 10));
        const note = String(p.note || '').trim() || 'Installment payout';
        if (uid && /^\d{4}-\d{2}$/.test(mk) && amt > 0) {
          if (!Array.isArray(state.payroll.hourlyPayments)) state.payroll.hourlyPayments = [];
          state.payroll.hourlyPayments.unshift({
            id: `hp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            userId: uid,
            monthKey: mk,
            amount: amt,
            date: dt,
            note,
            recordedBy: actorName,
            createdAt: new Date().toISOString(),
          });
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Recorded Hourly Payout',
            category: 'employee',
            target: uid,
            details: `Paid ${state.payroll.currencySymbol}${amt} for ${mk} (${note})`,
          });
        }
      }
      if (body.deleteHourlyPaymentId) {
        const delId = String(body.deleteHourlyPaymentId);
        if (Array.isArray(state.payroll.hourlyPayments)) {
          state.payroll.hourlyPayments = state.payroll.hourlyPayments.filter((x) => x.id !== delId);
        }
      }
      if (body.closeMonth && /^\d{4}-\d{2}$/.test(String(body.closeMonth))) {
        const mk = String(body.closeMonth);
        if (!Array.isArray(state.payroll.closedMonths)) state.payroll.closedMonths = [];
        if (!state.payroll.closedMonths.includes(mk)) {
          state.payroll.closedMonths.push(mk);
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Closed Payroll Month',
            category: 'settings',
            target: mk,
            details: `Finalized and closed monthly payroll for ${mk}`,
          });
        }
      }
      await saveCompanyWorkforce(admin.companyId, state);
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'update_weekends') {
      const days = Array.isArray(body.weekendDays)
        ? body.weekendDays.map(Number).filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6)
        : [0, 6];
      state.weekendDays = Array.from(new Set(days));
      await saveCompanyWorkforce(admin.companyId, state);
      await recordCompanyAuditLog(admin.companyId, {
        actorEmail,
        actorName,
        action: 'Updated Weekly Off Days',
        category: 'settings',
        target: 'Attendance Calendar',
        details: `Updated weekly off days (${state.weekendDays.join(', ')})`,
      });
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'add_holiday') {
      const date = String(body.date || '').trim();
      const name = String(body.name || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !name) {
        return NextResponse.json({ error: 'Valid date (YYYY-MM-DD) and holiday name required' }, { status: 400 });
      }
      if (!Array.isArray(state.publicHolidays)) state.publicHolidays = [];
      state.publicHolidays = [
        ...state.publicHolidays.filter((h) => h.date !== date),
        { id: `hol-${Date.now()}`, date, name },
      ].sort((a, b) => a.date.localeCompare(b.date));
      await saveCompanyWorkforce(admin.companyId, state);
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'delete_holiday') {
      const holidayId = String(body.holidayId || '');
      state.publicHolidays = (state.publicHolidays || []).filter((h) => h.id !== holidayId);
      await saveCompanyWorkforce(admin.companyId, state);
      return NextResponse.json({ ok: true, state });
    }

    if (action === 'update_billing') {
      const projectId = String(body.projectId || '');
      if (!projectId) return NextResponse.json({ error: 'projectId required' }, { status: 400 });
      state.billing[projectId] = {
        clientName: String(body.clientName || '').trim() || 'Client',
        hourlyRate: Math.max(0, Number(body.hourlyRate) || 0),
      };
      if (body.addHourlyPayment && typeof body.addHourlyPayment === 'object') {
        const p = body.addHourlyPayment as Record<string, unknown>;
        const uid = String(p.userId || '');
        const mk = String(p.monthKey || '');
        const amt = Math.max(0, Number(p.amount) || 0);
        const dt = String(p.date || new Date().toISOString().slice(0, 10));
        const note = String(p.note || '').trim() || 'Installment payout';
        if (uid && /^\d{4}-\d{2}$/.test(mk) && amt > 0) {
          if (!Array.isArray(state.payroll.hourlyPayments)) state.payroll.hourlyPayments = [];
          state.payroll.hourlyPayments.unshift({
            id: `hp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            userId: uid,
            monthKey: mk,
            amount: amt,
            date: dt,
            note,
            recordedBy: actorName,
            createdAt: new Date().toISOString(),
          });
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Recorded Hourly Payout',
            category: 'employee',
            target: uid,
            details: `Paid ${state.payroll.currencySymbol}${amt} for ${mk} (${note})`,
          });
        }
      }
      if (body.deleteHourlyPaymentId) {
        const delId = String(body.deleteHourlyPaymentId);
        if (Array.isArray(state.payroll.hourlyPayments)) {
          state.payroll.hourlyPayments = state.payroll.hourlyPayments.filter((x) => x.id !== delId);
        }
      }
      if (body.closeMonth && /^\d{4}-\d{2}$/.test(String(body.closeMonth))) {
        const mk = String(body.closeMonth);
        if (!Array.isArray(state.payroll.closedMonths)) state.payroll.closedMonths = [];
        if (!state.payroll.closedMonths.includes(mk)) {
          state.payroll.closedMonths.push(mk);
          await recordCompanyAuditLog(admin.companyId, {
            actorEmail,
            actorName,
            action: 'Closed Payroll Month',
            category: 'settings',
            target: mk,
            details: `Finalized and closed monthly payroll for ${mk}`,
          });
        }
      }
      await saveCompanyWorkforce(admin.companyId, state);
      return NextResponse.json({ ok: true, state });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('[Workforce] POST error:', err);
    return NextResponse.json({ error: 'Failed to update workforce settings' }, { status: 500 });
  }
}
