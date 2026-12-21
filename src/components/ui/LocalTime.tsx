'use client';

import { useEffect, useState } from 'react';

export function LocalTime({ iso, fallback }: { iso: string; fallback?: string }) {
  const [label, setLabel] = useState<string>(fallback || '');

  useEffect(() => {
    try {
      const d = new Date(iso);
      if (!Number.isNaN(d.getTime())) {
        setLabel(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      }
    } catch {
      // keep fallback
    }
  }, [iso]);

  return <>{label}</>;
}
