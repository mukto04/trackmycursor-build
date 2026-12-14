'use client';

import React, { useTransition } from 'react';
import { useRouter } from 'next/navigation';

function getLocalDateStr(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function RangeQuickNav({
  basePath,
  fromStr,
  toStr,
}: {
  basePath: string;
  fromStr: string;
  toStr: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const today = new Date();
  const todayStr = getLocalDateStr(today);
  const yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  const yestStr = getLocalDateStr(yest);
  const d7 = new Date(today);
  d7.setDate(d7.getDate() - 6);
  const d7Str = getLocalDateStr(d7);
  const d30 = new Date(today);
  d30.setDate(d30.getDate() - 29);
  const d30Str = getLocalDateStr(d30);

  // Current Quarter (Q1: Jan-Mar, Q2: Apr-Jun, Q3: Jul-Sep, Q4: Oct-Dec)
  const curQuarterIdx = Math.floor(today.getMonth() / 3);
  const curQStart = new Date(today.getFullYear(), curQuarterIdx * 3, 1);
  const curQEnd = new Date(today.getFullYear(), curQuarterIdx * 3 + 3, 0);
  const curQLabel = `This Quarter (Q${curQuarterIdx + 1})`;

  // Previous Quarter
  const prevQuarterIdx = curQuarterIdx === 0 ? 3 : curQuarterIdx - 1;
  const prevQuarterYear = curQuarterIdx === 0 ? today.getFullYear() - 1 : today.getFullYear();
  const prevQStart = new Date(prevQuarterYear, prevQuarterIdx * 3, 1);
  const prevQEnd = new Date(prevQuarterYear, prevQuarterIdx * 3 + 3, 0);
  const prevQLabel = `Last Quarter (Q${prevQuarterIdx + 1})`;

  const presets = [
    { id: 'today', label: 'Today', from: todayStr, to: todayStr },
    { id: 'yesterday', label: 'Yesterday', from: yestStr, to: yestStr },
    { id: '7d', label: 'Last 7 Days', from: d7Str, to: todayStr },
    { id: '30d', label: 'Last 30 Days', from: d30Str, to: todayStr },
    { id: 'this-quarter', label: curQLabel, from: getLocalDateStr(curQStart), to: getLocalDateStr(curQEnd) },
    { id: 'last-quarter', label: prevQLabel, from: getLocalDateStr(prevQStart), to: getLocalDateStr(prevQEnd) },
  ];

  const navigate = (from: string, to: string) => {
    startTransition(() => {
      router.push(`${basePath}?from=${from}&to=${to}`);
    });
  };

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        backgroundColor: '#f1f5f9',
        padding: '0.25rem',
        borderRadius: '10px',
        gap: '0.2rem',
        flexWrap: 'wrap',
        opacity: isPending ? 0.7 : 1,
      }}
    >
      {presets.map((p) => {
        const active = fromStr === p.from && toStr === p.to;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => navigate(p.from, p.to)}
            style={{
              padding: '0.38rem 0.78rem',
              borderRadius: '7px',
              border: 'none',
              backgroundColor: active ? '#ffffff' : 'transparent',
              color: active ? '#10b981' : '#64748b',
              fontSize: '0.78rem',
              fontWeight: active ? 700 : 600,
              cursor: 'pointer',
              boxShadow: active ? '0 1px 3px rgba(15, 23, 42, 0.08)' : 'none',
              transition: 'all 0.15s ease',
            }}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
