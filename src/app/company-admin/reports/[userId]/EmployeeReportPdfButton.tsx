'use client';

import React, { useState } from 'react';
import { downloadSingleEmployeeAdminPDF, SingleEmployeeAdminReportData } from '@/lib/pdfReportGenerator';

export function EmployeeReportPdfButton({ data }: { data: SingleEmployeeAdminReportData }) {
  const [generating, setGenerating] = useState(false);

  const handleDownload = async () => {
    try {
      setGenerating(true);
      await downloadSingleEmployeeAdminPDF(data);
    } catch (err) {
      console.error('Failed to download PDF:', err);
      alert('Could not generate PDF. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={generating}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.45rem',
        padding: '0.5rem 0.95rem',
        borderRadius: '10px',
        border: '1px solid #cbd5e1',
        backgroundColor: '#ffffff',
        color: '#1e293b',
        fontSize: '0.8rem',
        fontWeight: 700,
        cursor: generating ? 'wait' : 'pointer',
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
        transition: 'all 0.15s ease',
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
      {generating ? 'Generating PDF...' : 'Download PDF Report'}
    </button>
  );
}
