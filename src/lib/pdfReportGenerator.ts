import type { jsPDF } from 'jspdf';

export interface CompanyReportData {
  companyName: string;
  dateRange: string;
  summary: {
    totalTime: string;
    activeTime: string;
    idleTime: string;
    avgActivity: number;
    teamHealth: string;
    activeEmployees: number;
    totalScreenshots: number;
  };
  rows: Array<{
    name: string;
    email: string;
    totalTime: string;
    activeTime: string;
    idleTime: string;
    avgActivity: number;
    healthStatus: string;
    screenshots: number;
  }>;
}

export interface EmployeeReportData {
  employeeName: string;
  employeeEmail: string;
  companyName?: string;
  dateRange: string;
  summary: {
    totalTime: string;
    activeDays: number;
    avgDailyTime: string;
    avgActivity: number;
    healthStatus: string;
    totalScreenshots: number;
  };
  dailyRows: Array<{
    date: string;
    clockIn: string;
    clockOut: string;
    duration: string;
    activityScore: number;
    healthStatus: string;
    screenshots: number;
    projects: string;
  }>;
}

export interface SingleEmployeeAdminReportData {
  employeeName: string;
  employeeEmail: string;
  companyName: string;
  dateRange: string;
  summary: {
    totalTime: string;
    activeTime: string;
    idleTime: string;
    avgActivity: number;
    healthStatus: string;
    totalScreenshots: number;
  };
  topApps?: Array<{
    name: string;
    duration: string;
    percentage: number;
  }>;
  recentSessions?: Array<{
    project: string;
    startTimeIso?: string;
    endTimeIso?: string | null;
    startTime: string;
    endTime: string;
    duration: string;
  }>;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean, 16);
  return [(bigint >> 16) & 255, (bigint >> 8) & 255, bigint & 255];
}

function getHealthRgb(health: string): [number, number, number] {
  const lower = health.toLowerCase();
  if (lower.includes('healthy')) return [5, 150, 105]; // #059669
  if (lower.includes('moderate')) return [217, 119, 6]; // #d97706
  if (lower.includes('low')) return [220, 38, 38]; // #dc2626
  return [148, 163, 184]; // #94a3b8
}

/**
 * Generates an executive-styled PDF report for Company Admin.
 */
export async function downloadCompanyReportPDF(data: CompanyReportData, filename?: string) {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default || autoTableModule;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // 1. Top Decorative Brand Banner
  doc.setFillColor(16, 185, 129); // #10b981
  doc.rect(0, 0, pageWidth, 5, 'F');

  // 2. Company / Header Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42); // #0f172a
  doc.text('TrackMyCursor', margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139); // #64748b
  doc.text('PRODUCTIVITY & TIME TRACKING AUDIT', margin, 22);

  // Right side: Company name & Generated Date
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(data.companyName || 'Company Report', pageWidth - margin, 17, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const nowStr = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Generated: ${nowStr}`, pageWidth - margin, 22, { align: 'right' });

  // Divider line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, 26, pageWidth - margin, 26);

  // 3. Report Title & Date Range Badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('Executive Productivity Report', margin, 34);

  // Date range pill
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const rangeText = `Range: ${data.dateRange}`;
  const rangeWidth = doc.getTextWidth(rangeText) + 8;
  doc.setFillColor(241, 245, 249); // #f1f5f9
  doc.roundedRect(pageWidth - margin - rangeWidth, 29, rangeWidth, 7, 2, 2, 'F');
  doc.setTextColor(51, 65, 85);
  doc.text(rangeText, pageWidth - margin - 4, 33.8, { align: 'right' });

  // 4. Executive KPI Summary Cards (4 Cards across the width)
  const cardY = 40;
  const cardHeight = 19;
  const numCards = 4;
  const gap = 3.5;
  const totalGaps = gap * (numCards - 1);
  const cardWidth = (pageWidth - margin * 2 - totalGaps) / numCards;

  const kpis = [
    {
      label: 'TOTAL TIME LOGGED',
      value: data.summary.totalTime,
      sub: `Act: ${data.summary.activeTime} | Idle: ${data.summary.idleTime}`,
      accent: [16, 185, 129] as [number, number, number],
    },
    {
      label: 'AVG ACTIVITY SCORE',
      value: `${data.summary.avgActivity}%`,
      sub: `Status: ${data.summary.teamHealth}`,
      accent: getHealthRgb(data.summary.teamHealth),
    },
    {
      label: 'SCREENSHOTS',
      value: `${data.summary.totalScreenshots}`,
      sub: 'Visual captures',
      accent: [59, 130, 246] as [number, number, number],
    },
    {
      label: 'ACTIVE TEAM',
      value: `${data.summary.activeEmployees}`,
      sub: 'Members tracked',
      accent: [139, 92, 246] as [number, number, number],
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardWidth + gap);

    // Background card
    doc.setFillColor(248, 250, 252); // #f8fafc
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 2.5, 2.5, 'FD');

    // Accent top strip
    doc.setFillColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.rect(x + 2, cardY, cardWidth - 4, 1.2, 'F');

    // Label
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 3, cardY + 5.5);

    // Value
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, x + 3, cardY + 11.5);

    // Subtitle
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.sub, x + 3, cardY + 16);
  });

  // 5. Table of Employees
  const tableData = data.rows.map((r, i) => [
    `${i + 1}`,
    `${r.name}\n${r.email}`,
    r.totalTime,
    r.activeTime,
    r.idleTime,
    `${r.avgActivity}%`,
    r.healthStatus,
    `${r.screenshots}`,
  ]);

  autoTable(doc, {
    startY: cardY + cardHeight + 6,
    head: [
      ['#', 'EMPLOYEE', 'TOTAL TIME', 'ACTIVE TIME', 'IDLE TIME', 'AVG ACT.', 'HEALTH', 'SHOTS'],
    ],
    body: tableData,
    margin: { left: margin, right: margin, bottom: 18 },
    theme: 'plain',
    headStyles: {
      fillColor: [15, 23, 42], // #0f172a
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: { top: 3, bottom: 3, left: 2.5, right: 2.5 },
    },
    bodyStyles: {
      fontSize: 7.8,
      textColor: [30, 41, 59],
      cellPadding: { top: 3.5, bottom: 3.5, left: 2.5, right: 2.5 },
      lineColor: [241, 245, 249],
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 7, halign: 'center' },
      1: { cellWidth: 'auto', fontStyle: 'bold' },
      2: { cellWidth: 22, halign: 'center' },
      3: { cellWidth: 22, halign: 'center' },
      4: { cellWidth: 20, halign: 'center' },
      5: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
      6: { cellWidth: 24, halign: 'center' },
      7: { cellWidth: 16, halign: 'center' },
    },
    didParseCell: (hookData) => {
      // Highlight health status cell text color
      if (hookData.section === 'body' && hookData.column.index === 6) {
        const text = String(hookData.cell.raw || '');
        const rgb = getHealthRgb(text);
        hookData.cell.styles.textColor = rgb;
        hookData.cell.styles.fontStyle = 'bold';
      }
      if (hookData.section === 'body' && hookData.column.index === 5) {
        hookData.cell.styles.textColor = [16, 185, 129];
      }
    },
    didDrawPage: (hookData) => {
      // Footer on every page
      const current = hookData.pageNumber;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);

      // Left
      doc.text('TrackMyCursor • Enterprise Productivity Audit • Confidential', margin, pageHeight - 8);

      // Right: Page X
      doc.text(`Page ${current}`, pageWidth - margin, pageHeight - 8, { align: 'right' });

      // Footer divider
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.3);
      doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    },
  });

  const saveName = filename || `TrackMyCursor_Report_${data.dateRange.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  doc.save(saveName);
}

/**
 * Generates a personal productivity PDF report for Employee Portal.
 */
export async function downloadEmployeeReportPDF(data: EmployeeReportData, filename?: string) {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default || autoTableModule;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // 1. Top Decorative Brand Banner
  doc.setFillColor(16, 185, 129); // #10b981
  doc.rect(0, 0, pageWidth, 5, 'F');

  // 2. Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('TrackMyCursor', margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('PERSONAL PRODUCTIVITY & ATTENDANCE AUDIT', margin, 22);

  // Right side: Employee Name & Generated Date
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(data.employeeName, pageWidth - margin, 17, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(data.employeeEmail, pageWidth - margin, 22, { align: 'right' });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, 26, pageWidth - margin, 26);

  // 3. Report Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text('Employee Shift & Performance Report', margin, 34);

  // Date range badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const rangeText = `Range: ${data.dateRange}`;
  const rangeWidth = doc.getTextWidth(rangeText) + 8;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(pageWidth - margin - rangeWidth, 29, rangeWidth, 7, 2, 2, 'F');
  doc.setTextColor(51, 65, 85);
  doc.text(rangeText, pageWidth - margin - 4, 33.8, { align: 'right' });

  // 4. KPI Cards (4 cards)
  const cardY = 40;
  const cardHeight = 19;
  const numCards = 4;
  const gap = 3.5;
  const totalGaps = gap * (numCards - 1);
  const cardWidth = (pageWidth - margin * 2 - totalGaps) / numCards;

  const kpis = [
    {
      label: 'TOTAL TIME LOGGED',
      value: data.summary.totalTime,
      sub: `${data.summary.activeDays} active day(s)`,
      accent: [16, 185, 129] as [number, number, number],
    },
    {
      label: 'DAILY AVERAGE',
      value: data.summary.avgDailyTime,
      sub: 'Per working day',
      accent: [59, 130, 246] as [number, number, number],
    },
    {
      label: 'AVERAGE FOCUS SCORE',
      value: `${data.summary.avgActivity}%`,
      sub: `Health: ${data.summary.healthStatus}`,
      accent: getHealthRgb(data.summary.healthStatus),
    },
    {
      label: 'SCREENSHOTS',
      value: `${data.summary.totalScreenshots}`,
      sub: 'Automated captures',
      accent: [139, 92, 246] as [number, number, number],
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardWidth + gap);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 2.5, 2.5, 'FD');

    doc.setFillColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.rect(x + 2, cardY, cardWidth - 4, 1.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 3, cardY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, x + 3, cardY + 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.sub, x + 3, cardY + 16);
  });

  // 5. Daily Breakdown Table
  const tableData = data.dailyRows.map((r) => [
    r.date,
    r.clockIn,
    r.clockOut,
    r.duration,
    `${r.activityScore}%`,
    r.healthStatus,
    `${r.screenshots}`,
    r.projects || 'General Task',
  ]);

  autoTable(doc, {
    startY: cardY + cardHeight + 6,
    head: [
      ['DATE', 'CLOCK IN', 'CLOCK OUT', 'DURATION', 'FOCUS', 'HEALTH', 'SHOTS', 'PROJECTS / TASKS'],
    ],
    body: tableData,
    margin: { left: margin, right: margin, bottom: 18 },
    theme: 'plain',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: { top: 3, bottom: 3, left: 2.5, right: 2.5 },
    },
    bodyStyles: {
      fontSize: 7.8,
      textColor: [30, 41, 59],
      cellPadding: { top: 3.5, bottom: 3.5, left: 2.5, right: 2.5 },
      lineColor: [241, 245, 249],
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 24, fontStyle: 'bold' },
      1: { cellWidth: 20, halign: 'center' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 22, halign: 'center' },
      6: { cellWidth: 16, halign: 'center' },
      7: { cellWidth: 'auto' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 5) {
        const text = String(hookData.cell.raw || '');
        hookData.cell.styles.textColor = getHealthRgb(text);
        hookData.cell.styles.fontStyle = 'bold';
      }
      if (hookData.section === 'body' && hookData.column.index === 4) {
        hookData.cell.styles.textColor = [16, 185, 129];
      }
    },
    didDrawPage: (hookData) => {
      const current = hookData.pageNumber;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);

      doc.text(`Employee: ${data.employeeName} (${data.employeeEmail}) • Confidential`, margin, pageHeight - 8);
      doc.text(`Page ${current}`, pageWidth - margin, pageHeight - 8, { align: 'right' });

      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.3);
      doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    },
  });

  const saveName = filename || `TrackMyCursor_${data.employeeName.replace(/[^a-zA-Z0-9_-]/g, '_')}_Report.pdf`;
  doc.save(saveName);
}

/**
 * Generates an executive detailed PDF report for an individual employee when viewed by Company Admin.
 */
export async function downloadSingleEmployeeAdminPDF(data: SingleEmployeeAdminReportData, filename?: string) {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default || autoTableModule;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // 1. Top Decorative Brand Banner
  doc.setFillColor(16, 185, 129); // #10b981
  doc.rect(0, 0, pageWidth, 5, 'F');

  // 2. Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('TrackMyCursor', margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('DETAILED EMPLOYEE PERFORMANCE AUDIT', margin, 22);

  // Right side: Company name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(data.companyName || 'Company Report', pageWidth - margin, 17, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(data.employeeName + ' (' + data.employeeEmail + ')', pageWidth - margin, 22, { align: 'right' });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, 26, pageWidth - margin, 26);

  // Detect viewer's local timezone so all session timestamps match the client's local clock
  const localTzName = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time';
    } catch {
      return 'Local Time';
    }
  })();
  const tzOffsetMin = -new Date().getTimezoneOffset();
  const tzSign = tzOffsetMin >= 0 ? '+' : '-';
  const tzAbsH = String(Math.floor(Math.abs(tzOffsetMin) / 60)).padStart(2, '0');
  const tzAbsM = String(Math.abs(tzOffsetMin) % 60).padStart(2, '0');
  const tzBadgeLabel = `${localTzName} (UTC${tzSign}${tzAbsH}:${tzAbsM})`;

  // 3. Report Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(`Employee Audit: ${data.employeeName}`, margin, 33.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Timezone: ${tzBadgeLabel}`, margin, 38);

  // Date range badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const rangeText = `Range: ${data.dateRange}`;
  const rangeWidth = doc.getTextWidth(rangeText) + 8;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(pageWidth - margin - rangeWidth, 29, rangeWidth, 7, 2, 2, 'F');
  doc.setTextColor(51, 65, 85);
  doc.text(rangeText, pageWidth - margin - 4, 33.8, { align: 'right' });

  // 4. KPI Cards (4 cards)
  const cardY = 40;
  const cardHeight = 19;
  const numCards = 4;
  const gap = 3.5;
  const totalGaps = gap * (numCards - 1);
  const cardWidth = (pageWidth - margin * 2 - totalGaps) / numCards;

  const kpis = [
    {
      label: 'TOTAL TIME LOGGED',
      value: data.summary.totalTime,
      sub: `Act: ${data.summary.activeTime} | Idle: ${data.summary.idleTime}`,
      accent: [16, 185, 129] as [number, number, number],
    },
    {
      label: 'AVG ACTIVITY SCORE',
      value: `${data.summary.avgActivity}%`,
      sub: `Status: ${data.summary.healthStatus}`,
      accent: getHealthRgb(data.summary.healthStatus),
    },
    {
      label: 'SCREENSHOTS',
      value: `${data.summary.totalScreenshots}`,
      sub: 'Visual captures',
      accent: [59, 130, 246] as [number, number, number],
    },
    {
      label: 'HEALTH RATING',
      value: data.summary.healthStatus,
      sub: data.summary.avgActivity >= 70 ? 'Optimal focus' : 'Review needed',
      accent: getHealthRgb(data.summary.healthStatus),
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardWidth + gap);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 2.5, 2.5, 'FD');

    doc.setFillColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.rect(x + 2, cardY, cardWidth - 4, 1.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 3, cardY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, x + 3, cardY + 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.sub, x + 3, cardY + 16);
  });

  let currentY = cardY + cardHeight + 8;

  // 5. Top Application Usage Table (if available)
  if (data.topApps && data.topApps.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Application Usage Breakdown', margin, currentY);

    const appTableData = data.topApps.map((a, i) => [
      `${i + 1}`,
      a.name,
      a.duration,
      `${a.percentage}%`,
    ]);

    autoTable(doc, {
      startY: currentY + 3,
      head: [['#', 'APPLICATION / WINDOW', 'DURATION LOGGED', '% OF TOTAL ACTIVE TIME']],
      body: appTableData,
      margin: { left: margin, right: margin },
      theme: 'plain',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [30, 41, 59],
        lineColor: [241, 245, 249],
        lineWidth: 0.2,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 'auto', fontStyle: 'bold' },
        2: { cellWidth: 35, halign: 'center' },
        3: { cellWidth: 40, halign: 'center', fontStyle: 'bold' },
      },
    });

    // @ts-expect-error lastAutoTable injected by jspdf-autotable
    currentY = (doc.lastAutoTable?.finalY || currentY + 30) + 8;
  }

  // 6. Recent Work Sessions Table (if available)
  if (data.recentSessions && data.recentSessions.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Tracked Work Sessions', margin, currentY);

    const formatLocalDate = (iso?: string) => {
      if (!iso) return '—';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '—';
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };
    const formatLocalTime = (iso?: string | null, fallback?: string) => {
      if (iso === null) return 'Ongoing';
      if (!iso) return fallback || '—';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return fallback || '—';
      return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    };

    const sessionTableData = data.recentSessions.map((s, i) => [
      `${i + 1}`,
      formatLocalDate(s.startTimeIso),
      s.project || 'General Task',
      formatLocalTime(s.startTimeIso, s.startTime),
      formatLocalTime(s.endTimeIso, s.endTime),
      s.duration,
    ]);

    autoTable(doc, {
      startY: currentY + 3,
      head: [['#', 'DATE', 'PROJECT / TASK', 'START TIME', 'END TIME', 'DURATION']],
      body: sessionTableData,
      margin: { left: margin, right: margin, bottom: 18 },
      theme: 'plain',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [30, 41, 59],
        lineColor: [241, 245, 249],
        lineWidth: 0.2,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 28, halign: 'center' },
        2: { cellWidth: 'auto', fontStyle: 'bold' },
        3: { cellWidth: 26, halign: 'center' },
        4: { cellWidth: 26, halign: 'center' },
        5: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
      },
      didDrawPage: (hookData) => {
        const current = hookData.pageNumber;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);

        doc.text(`TrackMyCursor • Employee: ${data.employeeName} • Confidential`, margin, pageHeight - 8);
        doc.text(`Page ${current}`, pageWidth - margin, pageHeight - 8, { align: 'right' });

        doc.setDrawColor(241, 245, 249);
        doc.setLineWidth(0.3);
        doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
      },
    });
  }

  const saveName = filename || `TrackMyCursor_${data.employeeName.replace(/[^a-zA-Z0-9_-]/g, '_')}_Audit.pdf`;
  doc.save(saveName);
}

export interface TimesheetsReportData {
  companyName: string;
  dateRange: string;
  summary: {
    totalTime: string;
    activeEmployees: string;
    dailyAverage: string;
    totalSessions: number;
  };
  memberRows: Array<{
    name: string;
    email: string;
    sessions: number;
    totalTime: string;
    status: string;
  }>;
  entries?: Array<{
    employeeName: string;
    date: string;
    startTime: string;
    endTime: string;
    duration: string;
    project: string;
  }>;
}

export async function downloadTimesheetsReportPDF(data: TimesheetsReportData, filename?: string) {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default || autoTableModule;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // Top Decorative Brand Banner
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, pageWidth, 5, 'F');

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('TrackMyCursor', margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('TEAM TIMESHEETS & ATTENDANCE REPORT', margin, 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(data.companyName, pageWidth - margin, 16, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Period: ${data.dateRange}`, pageWidth - margin, 21.5, { align: 'right' });
  doc.text(`Generated: ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, pageWidth - margin, 26, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, 31, pageWidth - margin, 31);

  // KPI Cards
  const cardY = 36;
  const cardGap = 4;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 3) / 4;
  const cardHeight = 20;

  const kpis = [
    { label: 'TOTAL HOURS', value: data.summary.totalTime, color: [15, 23, 42] as [number, number, number] },
    { label: 'ACTIVE MEMBERS', value: data.summary.activeEmployees, color: [5, 150, 105] as [number, number, number] },
    { label: 'DAILY AVERAGE', value: data.summary.dailyAverage, color: [37, 99, 235] as [number, number, number] },
    { label: 'WORK SESSIONS', value: `${data.summary.totalSessions}`, color: [15, 23, 42] as [number, number, number] },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 4, cardY + 6);

    doc.setFontSize(12);
    doc.setTextColor(...kpi.color);
    doc.text(kpi.value, x + 4, cardY + 14.5);
  });

  // Member Summary Table
  let currentY = cardY + cardHeight + 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Member Timesheet Summary', margin, currentY);

  autoTable(doc, {
    startY: currentY + 3,
    head: [['#', 'MEMBER', 'EMAIL', 'SESSIONS', 'TOTAL TIME', 'STATUS']],
    body: data.memberRows.map((r, i) => [
      `${i + 1}`,
      r.name,
      r.email,
      `${r.sessions}`,
      r.totalTime,
      r.status,
    ]),
    margin: { left: margin, right: margin, bottom: 18 },
    theme: 'plain',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59],
      cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
      lineColor: [241, 245, 249],
      lineWidth: 0.25,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 38, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 24, halign: 'center' },
    },
    didDrawPage: (hookData) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`TrackMyCursor • ${data.companyName} • Timesheets Report`, margin, pageHeight - 8);
      doc.text(`Page ${hookData.pageNumber}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.3);
      doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    },
  });

  currentY = ((doc as any).lastAutoTable?.finalY || currentY + 30) + 10;

  if (data.entries && data.entries.length > 0) {
    if (currentY + 35 > pageHeight - 20) {
      doc.addPage();
      currentY = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Detailed Session Logs', margin, currentY);

    autoTable(doc, {
      startY: currentY + 3,
      head: [['MEMBER', 'DATE', 'START', 'END', 'DURATION', 'PROJECT']],
      body: data.entries.slice(0, 150).map((e) => [
        e.employeeName,
        e.date,
        e.startTime,
        e.endTime,
        e.duration,
        e.project || 'General Task',
      ]),
      margin: { left: margin, right: margin, bottom: 18 },
      theme: 'plain',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
        cellPadding: { top: 2.8, right: 2.8, bottom: 2.8, left: 2.8 },
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [30, 41, 59],
        cellPadding: { top: 2.5, right: 2.8, bottom: 2.5, left: 2.8 },
        lineColor: [241, 245, 249],
        lineWidth: 0.2,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 34, fontStyle: 'bold' },
        1: { cellWidth: 24, halign: 'center' },
        2: { cellWidth: 22, halign: 'center' },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 'auto' },
      },
      didDrawPage: (hookData) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(`TrackMyCursor • ${data.companyName} • Timesheets Report`, margin, pageHeight - 8);
        doc.text(`Page ${hookData.pageNumber}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
        doc.setDrawColor(241, 245, 249);
        doc.setLineWidth(0.3);
        doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
      },
    });
  }

  const saveName = filename || `TrackMyCursor_Timesheets_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(saveName);
}

export interface AppUsageReportData {
  dateRange: string;
  summary: {
    uniqueApps: number;
    mostUsedApp: string;
    totalScreenTime: string;
    productivePct: number;
  };
  rows: Array<{
    name: string;
    category: 'Productive' | 'Unproductive';
    duration: string;
    sharePct: string;
    users: string;
  }>;
}

export async function downloadAppUsageReportPDF(data: AppUsageReportData, filename?: string) {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default || autoTableModule;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // Top Decorative Brand Banner
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, pageWidth, 5, 'F');

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('TrackMyCursor', margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('APPLICATION & URL USAGE REPORT', margin, 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`Period: ${data.dateRange}`, pageWidth - margin, 17, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, pageWidth - margin, 22, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, 28, pageWidth - margin, 28);

  // KPI Cards
  const cardY = 33;
  const cardGap = 4;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 3) / 4;
  const cardHeight = 20;

  const kpis = [
    { label: 'UNIQUE APPS', value: `${data.summary.uniqueApps}`, color: [15, 23, 42] as [number, number, number] },
    { label: 'MOST USED APP', value: data.summary.mostUsedApp.slice(0, 14), color: [37, 99, 235] as [number, number, number] },
    { label: 'TOTAL SCREEN TIME', value: data.summary.totalScreenTime, color: [15, 23, 42] as [number, number, number] },
    { label: 'PRODUCTIVE SHARE', value: `${data.summary.productivePct}%`, color: [5, 150, 105] as [number, number, number] },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 4, cardY + 6);

    doc.setFontSize(11);
    doc.setTextColor(...kpi.color);
    doc.text(kpi.value || '—', x + 4, cardY + 14.5);
  });

  const tableStartY = cardY + cardHeight + 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Tracked Applications & URLs', margin, tableStartY);

  autoTable(doc, {
    startY: tableStartY + 3,
    head: [['#', 'APPLICATION / URL', 'CATEGORY', 'DURATION', 'SHARE', 'USERS']],
    body: data.rows.map((r, i) => [
      `${i + 1}`,
      r.name,
      r.category,
      r.duration,
      `${r.sharePct}%`,
      r.users || '—',
    ]),
    margin: { left: margin, right: margin, bottom: 18 },
    theme: 'plain',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59],
      cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
      lineColor: [241, 245, 249],
      lineWidth: 0.25,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 48, fontStyle: 'bold' },
      2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 16, halign: 'center' },
      5: { cellWidth: 'auto' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.column.index === 2) {
        const val = String(hookData.cell.raw || '');
        hookData.cell.styles.textColor = val === 'Unproductive' ? [220, 38, 38] : [5, 150, 105];
      }
    },
    didDrawPage: (hookData) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`TrackMyCursor • Application & URL Usage Report • ${data.dateRange}`, margin, pageHeight - 8);
      doc.text(`Page ${hookData.pageNumber}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.3);
      doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    },
  });

  const saveName = filename || `TrackMyCursor_App_Usage_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(saveName);
}

export interface AttendanceReportPDFData {
  companyName: string;
  monthLabel: string;
  rows: Array<{
    name: string;
    department: string;
    present: number;
    late: number;
    absent: number;
    onLeave: number;
    avgHours: string;
  }>;
}

export async function downloadAttendanceReportPDF(data: AttendanceReportPDFData, filename?: string) {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default || autoTableModule;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, pageWidth, 5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('TrackMyCursor', margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('MONTHLY ATTENDANCE & PUNCTUALITY REPORT', margin, 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(data.companyName || 'Company Report', pageWidth - margin, 17, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Period: ${data.monthLabel}`, pageWidth - margin, 22, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, 26, pageWidth - margin, 26);

  autoTable(doc, {
    startY: 32,
    margin: { left: margin, right: margin },
    head: [['Employee', 'Department', 'Present', 'Late', 'Absent', 'Leave', 'Daily Avg']],
    body: data.rows.map((r) => [
      r.name,
      r.department || 'Unassigned',
      String(r.present),
      String(r.late),
      String(r.absent),
      String(r.onLeave),
      r.avgHours,
    ]),
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didDrawPage: (hookData) => {
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(`TrackMyCursor | ${data.companyName} | ${data.monthLabel}`, margin, pageHeight - 8);
      doc.text(`Page ${hookData.pageNumber}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
    },
  });

  doc.save(filename || `TrackMyCursor_Attendance_${data.monthLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export interface PayslipPDFData {
  companyName: string;
  employeeName: string;
  employeeEmail: string;
  monthLabel: string;
  payType: 'MONTHLY' | 'HOURLY';
  currencyCode: string;
  status: string;
  workedHours: string;
  targetHours: string;
  productiveHours: string;
  unproductiveHours: string;
  baseEarned: number;
  overtimePay: number;
  bonus: number;
  shortageDeduct: number;
  unprodDeduct: number;
  leaveDeduct: number;
  excessLeaveDays: number;
  taxAmount: number;
  taxLabel: string;
  otherDeduct: number;
  netPayable: number;
  companyLogoUrl?: string | null;
}

export async function downloadPayslipPDF(data: PayslipPDFData, filename?: string) {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default || autoTableModule;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const cur = data.currencyCode || 'USD';

  // Dark executive header banner (ensures white/light company logos look crisp & readable)
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, pageWidth, 3.5, 'F');

  let textStartX = margin;
  if (data.companyLogoUrl) {
    try {
      const resp = await fetch(data.companyLogoUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ''));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (dataUrl) {
          const fmt = dataUrl.includes('image/jpeg') || dataUrl.includes('image/jpg') ? 'JPEG' : 'PNG';
          doc.addImage(dataUrl, fmt, margin, 9, 26, 16, undefined, 'FAST');
          textStartX = margin + 30;
        }
      }
    } catch {
      // Fallback gracefully to company name text
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text(data.companyName || 'TrackMyCursor', textStartX, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`OFFICIAL EMPLOYEE PAYSLIP  |  ${data.monthLabel.toUpperCase()}`, textStartX, 23);

  // Status badge on top-right of dark header
  const statusUpper = String(data.status || 'UNPAID').toUpperCase();
  const statusBg: [number, number, number] =
    statusUpper === 'PAID' ? [16, 185, 129] : statusUpper === 'HOLD' ? [245, 158, 11] : [71, 85, 105];
  doc.setFillColor(statusBg[0], statusBg[1], statusBg[2]);
  doc.roundedRect(pageWidth - margin - 26, 10, 26, 7, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(statusUpper, pageWidth - margin - 13, 14.8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(`Issued: ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, pageWidth - margin, 24, { align: 'right' });

  // Employee & Productivity Info Card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, 41, pageWidth - margin * 2, 22, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(data.employeeName || 'Employee', margin + 4, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`${data.employeeEmail}  ·  Pay Basis: ${data.payType}`, margin + 4, 53.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Worked: ${data.workedHours} / Target: ${data.targetHours}   |   Productive: ${data.productiveHours}   |   Unproductive: ${data.unproductiveHours}`,
    margin + 4,
    59.5
  );

  const grossEarnings = data.baseEarned + data.overtimePay + data.bonus;
  const totalDeductions = data.shortageDeduct + data.unprodDeduct + data.leaveDeduct + data.taxAmount + data.otherDeduct;

  autoTable(doc, {
    startY: 69,
    margin: { left: margin, right: margin },
    head: [['Description', 'Category', `Amount (${cur})`]],
    body: [
      [`Base Earned (${data.payType})`, 'Earning', `${cur} ${data.baseEarned.toLocaleString()}`],
      ['Overtime Pay', 'Earning', `+${cur} ${data.overtimePay.toLocaleString()}`],
      ['Bonus', 'Earning', `+${cur} ${data.bonus.toLocaleString()}`],
      ['Total Gross Earnings', 'Subtotal', `${cur} ${grossEarnings.toLocaleString()}`],
      ['Target Shortage Deduction', 'Deduction', `-${cur} ${data.shortageDeduct.toLocaleString()}`],
      ['Unproductive Hours Deduction', 'Deduction', `-${cur} ${data.unprodDeduct.toLocaleString()}`],
      [`Extra / Unpaid Leave (${data.excessLeaveDays}d)`, 'Deduction', `-${cur} ${data.leaveDeduct.toLocaleString()}`],
      [`Income Tax (${data.taxLabel})`, 'Tax', `-${cur} ${data.taxAmount.toLocaleString()}`],
      ...(data.otherDeduct > 0 ? [['Other Deduction', 'Deduction', `-${cur} ${data.otherDeduct.toLocaleString()}`]] : []),
      ['Total Deductions & Tax', 'Subtotal', `-${cur} ${totalDeductions.toLocaleString()}`],
    ],
    styles: { fontSize: 9, cellPadding: 3.5, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      2: { halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell: (hookData: any) => {
      if (hookData.section === 'body') {
        const cat = hookData.row.raw?.[1];
        if (cat === 'Subtotal') {
          hookData.cell.styles.fillColor = [241, 245, 249];
          hookData.cell.styles.fontStyle = 'bold';
        }
        if (hookData.column.index === 2) {
          if (cat === 'Earning') hookData.cell.styles.textColor = [5, 150, 105];
          if (cat === 'Deduction' || cat === 'Tax') hookData.cell.styles.textColor = [225, 29, 72];
        }
      }
    },
  });

  // Highlighted Final Net Payable Banner
  const finalY = ((doc as any).lastAutoTable?.finalY || 150) + 8;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, finalY, pageWidth - margin * 2, 15, 2.5, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`FINAL NET PAYABLE (${data.monthLabel.toUpperCase()})`, margin + 5, finalY + 9.2);

  doc.setFontSize(13);
  doc.setTextColor(52, 211, 153);
  doc.text(`${cur} ${data.netPayable.toLocaleString()}`, pageWidth - margin - 5, finalY + 9.5, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated by TrackMyCursor  ·  ${data.companyName}  ·  Confidential Employee Payslip`, margin, pageHeight - 8);
  doc.text('System-generated document — no signature required', pageWidth - margin, pageHeight - 8, { align: 'right' });

  doc.save(filename || `Payslip_${data.employeeName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${data.monthLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

