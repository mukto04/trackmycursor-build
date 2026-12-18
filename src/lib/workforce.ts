import { prisma } from '@/lib/prisma';

export type ShiftItem = {
  id: string;
  name: string;
  startTime: string; // HH:MM (24h)
  endTime: string;   // HH:MM (24h)
  graceMinutes: number;
};

export type BreakPolicy = {
  enabled: boolean;
  dailyLimitMinutes: number;
  paid: boolean;
};

export type BreakLogItem = {
  id: string;
  userId: string;
  employeeName: string;
  date: string; // YYYY-MM-DD
  type: 'Lunch' | 'Tea / Coffee' | 'Personal';
  durationMinutes: number;
  createdAt: string;
};

export type LeaveQuotaConfig = {
  casualDays: number;
  sickDays: number;
  annualDays: number;
};

export type LeaveRequestItem = {
  id: string;
  userId: string;
  employeeName: string;
  employeeEmail: string;
  leaveType: 'Sick Leave' | 'Casual Leave' | 'Annual Leave' | 'Unpaid Leave';
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  days: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
};

export type EmployeeSalaryProfile = {
  payType: 'MONTHLY' | 'HOURLY';
  amount: number;
  customTaxPercent?: number | null;
};

export type EmployeeSalaryRow = {
  baseSalary: number;
  bonus: number;
  deduction: number;
  status: 'UNPAID' | 'PAID' | 'HOLD';
};

export type DeductionOvertimePolicy = {
  overtimeBonusEnabled: boolean;
  shortageDeductionEnabled: boolean;
  shortageMultiplier: number; // e.g. 1.0 = pro-rata hourly deduction
  unproductiveDeductionEnabled: boolean;
  unproductiveMultiplier: number; // e.g. 0.5 or 1.0
  /** Working activity % threshold (default 50%): intervals below this % count as Unproductive */
  minActivityPercent?: number;
  /** User IDs exempted from automatic shortage & unproductive deductions */
  exemptUserIds?: string[];
};

export type HourlyPaymentEntry = {
  id: string;
  userId: string;
  monthKey: string; // YYYY-MM
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
  recordedBy: string;
  createdAt: string;
};

export type PayrollConfig = {
  country: string;
  currency: string;
  currencySymbol: string;
  overtimeMultiplier: number;
  autoTaxEnabled?: boolean;
  deductionPolicy?: DeductionOvertimePolicy;
  hourlyRates: Record<string, number>;
  /** Reusable salary structure per employee (`userId`) */
  profiles?: Record<string, EmployeeSalaryProfile>;
  /** Monthly salary rows keyed by `${userId}:${YYYY-MM}` or fallback `${userId}` */
  salaries: Record<string, EmployeeSalaryRow>;
  /** Partial / installment payout ledger for hourly & part-time employees */
  hourlyPayments?: HourlyPaymentEntry[];
  /** Closed payroll months in `YYYY-MM` format */
  closedMonths?: string[];
};

export type BillingProjectRate = {
  clientName: string;
  hourlyRate: number;
};

export type PublicHolidayItem = {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
};

export type CompanyWorkforceState = {
  shifts: ShiftItem[];
  shiftAssignments: Record<string, string>;
  breakPolicy: BreakPolicy;
  breakLogs: BreakLogItem[];
  leaveQuota: LeaveQuotaConfig;
  leaves: LeaveRequestItem[];
  /** JS day numbers (0=Sun, 1=Mon, ..., 5=Fri, 6=Sat) */
  weekendDays?: number[];
  /** Yearly company public holidays */
  publicHolidays?: PublicHolidayItem[];
  payroll: PayrollConfig;
  billing: Record<string, BillingProjectRate>;
};

export const COUNTRY_CURRENCIES = [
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

const DEFAULT_STATE: CompanyWorkforceState = {
  shifts: [
    { id: 'shift-morning', name: 'Morning Shift', startTime: '09:00', endTime: '18:00', graceMinutes: 15 },
  ],
  shiftAssignments: {},
  breakPolicy: {
    enabled: false,
    dailyLimitMinutes: 60,
    paid: false,
  },
  breakLogs: [],
  leaveQuota: {
    casualDays: 10,
    sickDays: 10,
    annualDays: 14,
  },
  leaves: [],
  payroll: {
    country: 'United States',
    currency: 'USD',
    currencySymbol: '$',
    overtimeMultiplier: 1.5,
    hourlyRates: {},
    salaries: {},
  },
  billing: {},
};

function workforceKey(companyId: string) {
  return `company_workforce_v1_${companyId}`;
}

export function calcLeaveDays(startDate: string, endDate: string): number {
  const s = new Date(startDate);
  const e = new Date(endDate || startDate);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  const diff = Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1;
  return Math.max(1, Math.min(365, diff));
}

export async function getCompanyWorkforce(companyId: string): Promise<CompanyWorkforceState> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: workforceKey(companyId) } });
    if (!row?.value) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(row.value) as Partial<CompanyWorkforceState>;
    const curCode = parsed.payroll?.currency || 'USD';
    const match = COUNTRY_CURRENCIES.find((c) => c.currency === curCode) || COUNTRY_CURRENCIES[0];

    return {
      shifts: Array.isArray(parsed.shifts) && parsed.shifts.length > 0 ? parsed.shifts : DEFAULT_STATE.shifts,
      shiftAssignments: parsed.shiftAssignments && typeof parsed.shiftAssignments === 'object' ? parsed.shiftAssignments : {},
      breakPolicy: {
        enabled: Boolean(parsed.breakPolicy?.enabled),
        dailyLimitMinutes: Number(parsed.breakPolicy?.dailyLimitMinutes) || 60,
        paid: Boolean(parsed.breakPolicy?.paid),
      },
      breakLogs: Array.isArray(parsed.breakLogs) ? parsed.breakLogs.slice(0, 300) : [],
      leaveQuota: {
        casualDays: Number(parsed.leaveQuota?.casualDays ?? 10),
        sickDays: Number(parsed.leaveQuota?.sickDays ?? 10),
        annualDays: Number(parsed.leaveQuota?.annualDays ?? 14),
      },
      leaves: Array.isArray(parsed.leaves)
        ? parsed.leaves.slice(0, 300).map((l) => ({
            ...l,
            days: typeof l.days === 'number' && l.days > 0 ? l.days : calcLeaveDays(l.startDate, l.endDate),
          }))
        : [],
      weekendDays: Array.isArray(parsed.weekendDays)
        ? parsed.weekendDays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        : [0, 6],
      publicHolidays: Array.isArray(parsed.publicHolidays) ? parsed.publicHolidays.slice(0, 200) : [],
      payroll: {
        country: parsed.payroll?.country || match.country,
        currency: curCode,
        currencySymbol: parsed.payroll?.currencySymbol || match.symbol,
        overtimeMultiplier: Number(parsed.payroll?.overtimeMultiplier) || 1.5,
        autoTaxEnabled: parsed.payroll?.autoTaxEnabled !== undefined ? Boolean(parsed.payroll.autoTaxEnabled) : true,
        deductionPolicy:
          parsed.payroll?.deductionPolicy && typeof parsed.payroll.deductionPolicy === 'object'
            ? {
                overtimeBonusEnabled: Boolean(parsed.payroll.deductionPolicy.overtimeBonusEnabled),
                shortageDeductionEnabled: Boolean(parsed.payroll.deductionPolicy.shortageDeductionEnabled),
                shortageMultiplier: Number(parsed.payroll.deductionPolicy.shortageMultiplier) || 1,
                unproductiveDeductionEnabled: Boolean(parsed.payroll.deductionPolicy.unproductiveDeductionEnabled),
                unproductiveMultiplier: Number(parsed.payroll.deductionPolicy.unproductiveMultiplier) || 1,
                minActivityPercent: Number(parsed.payroll.deductionPolicy.minActivityPercent) || 50,
                exemptUserIds: Array.isArray(parsed.payroll.deductionPolicy.exemptUserIds)
                  ? parsed.payroll.deductionPolicy.exemptUserIds.map((id) => String(id))
                  : [],
              }
            : {
                overtimeBonusEnabled: true,
                shortageDeductionEnabled: false,
                shortageMultiplier: 1,
                unproductiveDeductionEnabled: false,
                unproductiveMultiplier: 1,
                minActivityPercent: 50,
                exemptUserIds: [],
              },
        hourlyRates: parsed.payroll?.hourlyRates && typeof parsed.payroll.hourlyRates === 'object' ? parsed.payroll.hourlyRates : {},
        profiles: parsed.payroll?.profiles && typeof parsed.payroll.profiles === 'object' ? parsed.payroll.profiles : {},
        salaries: parsed.payroll?.salaries && typeof parsed.payroll.salaries === 'object' ? parsed.payroll.salaries : {},
        hourlyPayments: Array.isArray(parsed.payroll?.hourlyPayments) ? parsed.payroll.hourlyPayments.slice(0, 1000) : [],
        closedMonths: Array.isArray(parsed.payroll?.closedMonths) ? parsed.payroll.closedMonths.map((m) => String(m)) : [],
      },
      billing: parsed.billing && typeof parsed.billing === 'object' ? parsed.billing : {},
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export async function saveCompanyWorkforce(
  companyId: string,
  state: CompanyWorkforceState
): Promise<CompanyWorkforceState> {
  const trimmed: CompanyWorkforceState = {
    ...state,
    breakLogs: state.breakLogs.slice(0, 300),
    leaves: state.leaves.slice(0, 300),
  };
  await prisma.setting.upsert({
    where: { key: workforceKey(companyId) },
    create: { key: workforceKey(companyId), value: JSON.stringify(trimmed) },
    update: { value: JSON.stringify(trimmed) },
  });
  return trimmed;
}
