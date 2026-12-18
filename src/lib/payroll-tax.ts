/**
 * Pure client/server-safe country-aware monthly income tax estimator.
 * Calculates estimated monthly withholding tax based on country slabs.
 */
export function calculateCountryMonthlyTax(
  country: string,
  monthlyGross: number
): { tax: number; label: string } {
  const gross = Math.max(0, Number(monthlyGross) || 0);
  if (gross <= 0) return { tax: 0, label: '0%' };

  const c = (country || '').toLowerCase();

  // 0% personal income tax jurisdictions
  if (
    c.includes('united arab emirates') ||
    c.includes('saudi arabia') ||
    c.includes('qatar') ||
    c.includes('kuwait') ||
    c.includes('bahrain') ||
    c.includes('oman') ||
    c.includes('brunei') ||
    c.includes('maldives')
  ) {
    return { tax: 0, label: '0% Tax-Free' };
  }

  // Bangladesh (NBR monthly progressive slabs in BDT)
  if (c.includes('bangladesh')) {
    const tax = progressiveMonthly(gross, [
      { limit: 29167, rate: 0 },
      { limit: 37500, rate: 0.05 },
      { limit: 70833, rate: 0.1 },
      { limit: 112500, rate: 0.15 },
      { limit: 154167, rate: 0.2 },
      { limit: Infinity, rate: 0.25 },
    ]);
    return { tax, label: 'BD NBR Auto' };
  }

  // India (New Regime monthly progressive slabs in INR)
  if (c.includes('india')) {
    const tax = progressiveMonthly(gross, [
      { limit: 58333, rate: 0 },
      { limit: 83333, rate: 0.05 },
      { limit: 108333, rate: 0.1 },
      { limit: 125000, rate: 0.15 },
      { limit: 150000, rate: 0.2 },
      { limit: Infinity, rate: 0.3 },
    ]);
    return { tax, label: 'IN Slab Auto' };
  }

  // United States (Est. Federal monthly brackets in USD)
  if (c.includes('united states')) {
    const tax = progressiveMonthly(gross, [
      { limit: 1216, rate: 0 },
      { limit: 2183, rate: 0.1 },
      { limit: 5145, rate: 0.12 },
      { limit: 9593, rate: 0.22 },
      { limit: Infinity, rate: 0.24 },
    ]);
    return { tax, label: 'US Fed Auto' };
  }

  // United Kingdom (Est. PAYE monthly in GBP)
  if (c.includes('united kingdom')) {
    const tax = progressiveMonthly(gross, [
      { limit: 1048, rate: 0 },
      { limit: 4189, rate: 0.2 },
      { limit: Infinity, rate: 0.4 },
    ]);
    return { tax, label: 'UK PAYE Auto' };
  }

  // Pakistan (Monthly slabs in PKR)
  if (c.includes('pakistan')) {
    const tax = progressiveMonthly(gross, [
      { limit: 50000, rate: 0 },
      { limit: 100000, rate: 0.05 },
      { limit: 183333, rate: 0.15 },
      { limit: 266667, rate: 0.25 },
      { limit: Infinity, rate: 0.3 },
    ]);
    return { tax, label: 'PK FBR Auto' };
  }

  // Philippines (TRAIN monthly in PHP)
  if (c.includes('philippines')) {
    const tax = progressiveMonthly(gross, [
      { limit: 20833, rate: 0 },
      { limit: 33333, rate: 0.15 },
      { limit: 66667, rate: 0.2 },
      { limit: 166667, rate: 0.25 },
      { limit: Infinity, rate: 0.3 },
    ]);
    return { tax, label: 'PH TRAIN Auto' };
  }

  // Singapore (Est. IRAS monthly in SGD)
  if (c.includes('singapore')) {
    const tax = progressiveMonthly(gross, [
      { limit: 1667, rate: 0 },
      { limit: 3333, rate: 0.035 },
      { limit: 6667, rate: 0.07 },
      { limit: 10000, rate: 0.115 },
      { limit: Infinity, rate: 0.15 },
    ]);
    return { tax, label: 'SG IRAS Auto' };
  }

  // Canada / Australia / European Union
  if (
    c.includes('canada') ||
    c.includes('australia') ||
    c.includes('european union') ||
    c.includes('germany') ||
    c.includes('france') ||
    c.includes('netherlands') ||
    c.includes('spain') ||
    c.includes('italy')
  ) {
    return { tax: Math.round(gross * 0.18), label: '18% Std Auto' };
  }

  // Default global standard withholding estimate
  return { tax: Math.round(gross * 0.1), label: '10% Std Auto' };
}

function progressiveMonthly(
  gross: number,
  brackets: { limit: number; rate: number }[]
): number {
  let prev = 0;
  let total = 0;
  for (const b of brackets) {
    if (gross <= prev) break;
    const taxable = Math.min(gross, b.limit) - prev;
    total += taxable * b.rate;
    prev = b.limit;
  }
  return Math.round(total);
}

/**
 * Counts working days in a given YYYY-MM excluding company weekendDays and publicHolidays.
 */
export function countWorkingDaysInMonth(
  monthKey: string,
  weekendDays: number[] = [0, 6],
  publicHolidays: Array<{ date: string }> = []
): number {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return 22;
  const daysInMonth = new Date(y, m, 0).getDate();
  const wkSet = new Set(weekendDays);
  const holSet = new Set(publicHolidays.map((h) => h.date));
  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(y, m - 1, d);
    const ymd = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (!wkSet.has(dt.getDay()) && !holSet.has(ymd)) {
      count += 1;
    }
  }
  return Math.max(1, count);
}

/**
 * Computes unpaid/excess leave days for an employee in a specific month (`YYYY-MM`).
 * - Any APPROVED 'Unpaid Leave' days in that month are counted as unpaid.
 * - Paid leave types (Casual/Sick/Annual) are accumulated chronologically across the year;
 *   any days exceeding the yearly total quota that fall in `monthKey` are counted as excess/unpaid.
 */
export function computeMonthExcessLeaveDays(
  leaves: Array<{ userId: string; leaveType: string; startDate: string; endDate: string; status: string }>,
  quota: { casualDays: number; sickDays: number; annualDays: number },
  userId: string,
  monthKey: string
): number {
  const yearPrefix = monthKey.slice(0, 4);
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return 0;
  const monthStart = `${monthKey}-01`;
  const monthEnd = `${monthKey}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
  const totalQuota = Math.max(0, (quota?.casualDays || 0) + (quota?.sickDays || 0) + (quota?.annualDays || 0));

  const userApproved = leaves
    .filter((l) => l.userId === userId && l.status === 'APPROVED' && l.startDate.startsWith(yearPrefix))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  let paidUsedSoFar = 0;
  let unpaidInMonth = 0;

  for (const lv of userApproved) {
    // Expand dates of this leave
    const s = new Date(`${lv.startDate}T00:00:00Z`);
    const e = new Date(`${lv.endDate || lv.startDate}T00:00:00Z`);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) continue;
    for (let cur = new Date(s); cur <= e; cur.setUTCDate(cur.getUTCDate() + 1)) {
      const ymd = cur.toISOString().slice(0, 10);
      const inTargetMonth = ymd >= monthStart && ymd <= monthEnd;
      if (lv.leaveType === 'Unpaid Leave') {
        if (inTargetMonth) unpaidInMonth += 1;
      } else {
        paidUsedSoFar += 1;
        if (paidUsedSoFar > totalQuota && inTargetMonth) {
          unpaidInMonth += 1;
        }
      }
    }
  }
  return unpaidInMonth;
}
