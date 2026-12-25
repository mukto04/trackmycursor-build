import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { ScreenshotGrid } from '@/components/ScreenshotGrid';
import { clampDateRange, requireAdminCompany } from '@/lib/company-admin';
import { getGlobalRetentionDays } from '@/lib/tracker-api';
import { RangeQuickNav } from '../../RangeQuickNav';

export const dynamic = 'force-dynamic';

function getLocalDateStr(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateReadable(iso: string) {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return iso;
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function parseRange(fromStr: string, toStr: string) {
  const [fy, fm, fd] = fromStr.split('-').map(Number);
  const [ty, tm, td] = toStr.split('-').map(Number);
  const fromDate = new Date(fy, fm - 1, fd, 0, 0, 0, 0);
  const toDate = new Date(ty, tm - 1, td, 23, 59, 59, 999);
  return clampDateRange(fromDate, toDate);
}

export default async function EmployeeScreenshotsPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ from?: string; to?: string; page?: string }>;
}) {
  const { userId } = await params;
  const query = await searchParams;
  const todayStr = getLocalDateStr(new Date());
  const fromStr = query.from || todayStr;
  const toStr = query.to || todayStr;
  const PAGE_SIZE = 60;
  const parsedPage = Number.parseInt(query.page || '1', 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const { fromDate, toDate } = parseRange(fromStr, toStr);
  const [company, retentionDays] = await Promise.all([
    requireAdminCompany(`/company-admin/reports/${userId}/screenshots`),
    getGlobalRetentionDays(),
  ]);

  const user = await prisma.user.findFirst({
    where: { id: userId, companyId: company.companyId },
    select: { id: true, name: true, email: true },
  });

  if (!user) {
    return (
      <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '3rem', textAlign: 'center' }}>
        <p style={{ color: '#64748b', marginBottom: '1rem' }}>Employee not found.</p>
        <Link href="/company-admin/reports" style={{ color: '#10b981', fontWeight: 700, textDecoration: 'none' }}>
          ← Back to Reports
        </Link>
      </div>
    );
  }

  const whereClause = { userId: user.id, createdAt: { gte: fromDate, lte: toDate } };
  const totalCount = await prisma.screenshot.count({ where: whereClause });
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);

  const screenshots = await prisma.screenshot.findMany({
    where: whereClause,
    select: { id: true, imageUrl: true, createdAt: true, userId: true, activityScore: true },
    orderBy: { createdAt: 'desc' },
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const normalizedScreenshots = screenshots.map((screenshot) => {
    if (screenshot.imageUrl && screenshot.imageUrl.includes('pub-your-r2-dev-url.r2.dev')) {
      const parts = screenshot.imageUrl.split('/');
      const filename = parts.slice(parts.length - 3).join('/');
      return { ...screenshot, imageUrl: `/api/tracker/screenshots/image?file=${filename}` };
    }
    return screenshot;
  });

  const rangeLabel =
    fromStr === toStr
      ? formatDateReadable(fromStr)
      : `${formatDateReadable(fromStr)} — ${formatDateReadable(toStr)}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* BREADCRUMB */}
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.82rem', flexWrap: 'wrap' }}>
        <Link href={`/company-admin/reports?from=${fromStr}&to=${toStr}`} style={{ color: '#64748b', fontWeight: 600, textDecoration: 'none' }}>
          ← Reports Overview
        </Link>
        <span style={{ color: '#cbd5e1' }}>/</span>
        <Link href={`/company-admin/reports/${user.id}?from=${fromStr}&to=${toStr}`} style={{ color: '#10b981', fontWeight: 600, textDecoration: 'none' }}>
          {user.name || user.email} Details
        </Link>
        <span style={{ color: '#cbd5e1' }}>/</span>
        <span style={{ color: '#0f172a', fontWeight: 700 }}>Screenshots</span>
      </div>

      {/* GALLERY HEADER CARD */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '1.35rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              backgroundColor: '#f5f3ff',
              color: '#7c3aed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
                {user.name || user.email} — Screenshots
              </h1>
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  padding: '0.18rem 0.65rem',
                  borderRadius: '999px',
                  backgroundColor: normalizedScreenshots.length > 0 ? '#ecfdf5' : '#f1f5f9',
                  color: normalizedScreenshots.length > 0 ? '#059669' : '#64748b',
                }}
              >
                {totalCount.toLocaleString()} captured
              </span>
            </div>
            <p style={{ color: '#64748b', margin: '0.25rem 0 0', fontSize: '0.82rem' }}>
              {rangeLabel} • Retained for up to {retentionDays} days
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexWrap: 'wrap' }}>
          <RangeQuickNav basePath={`/company-admin/reports/${user.id}/screenshots`} fromStr={fromStr} toStr={toStr} />
          <Link
            href={`/company-admin/reports/${user.id}?from=${fromStr}&to=${toStr}`}
            style={{
              padding: '0.48rem 0.9rem',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              color: '#334155',
              fontSize: '0.8rem',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            ← View Report
          </Link>
        </div>
      </div>

      {/* GALLERY CONTENT */}
      {normalizedScreenshots.length === 0 ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '4rem 1.5rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: '0.55rem',
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '16px',
              backgroundColor: '#f1f5f9',
              color: '#94a3b8',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.25rem',
            }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </div>
          <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>
            No screenshots captured for {rangeLabel}
          </div>
          <div style={{ fontSize: '0.84rem', color: '#64748b', maxWidth: '420px' }}>
            Switch the date filter above to <strong>Last 7 Days</strong> or <strong>Last 30 Days</strong> to browse earlier captures.
          </div>
        </div>
      ) : (
        <>
          <ScreenshotGrid screenshots={normalizedScreenshots} />
          {totalCount > PAGE_SIZE && (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                padding: '0.85rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>
                Showing <strong style={{ color: '#0f172a' }}>{(currentPage - 1) * PAGE_SIZE + 1}</strong>–
                <strong style={{ color: '#0f172a' }}>{Math.min(currentPage * PAGE_SIZE, totalCount)}</strong> of{' '}
                <strong style={{ color: '#0f172a' }}>{totalCount.toLocaleString()}</strong> captures
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {currentPage > 1 ? (
                  <Link
                    href={`/company-admin/reports/${user.id}/screenshots?from=${fromStr}&to=${toStr}&page=${currentPage - 1}`}
                    style={{
                      padding: '0.45rem 0.9rem',
                      borderRadius: '9px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    ← Previous
                  </Link>
                ) : (
                  <span
                    style={{
                      padding: '0.45rem 0.9rem',
                      borderRadius: '9px',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#f8fafc',
                      color: '#94a3b8',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                    }}
                  >
                    ← Previous
                  </span>
                )}
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', padding: '0 0.4rem' }}>
                  Page {currentPage} of {totalPages}
                </span>
                {currentPage < totalPages ? (
                  <Link
                    href={`/company-admin/reports/${user.id}/screenshots?from=${fromStr}&to=${toStr}&page=${currentPage + 1}`}
                    style={{
                      padding: '0.45rem 0.9rem',
                      borderRadius: '9px',
                      border: '1px solid #10b981',
                      backgroundColor: '#10b981',
                      color: '#ffffff',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    Next →
                  </Link>
                ) : (
                  <span
                    style={{
                      padding: '0.45rem 0.9rem',
                      borderRadius: '9px',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#f8fafc',
                      color: '#94a3b8',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                    }}
                  >
                    Next →
                  </span>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
