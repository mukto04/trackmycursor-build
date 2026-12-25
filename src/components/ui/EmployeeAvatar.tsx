'use client';

import React, { useState } from 'react';

function computeInitials(name?: string | null, email?: string | null) {
  const base = (name || (email ? email.split('@')[0] : '') || 'U').trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

export interface EmployeeAvatarProps {
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  size?: number;
  rounded?: 'full' | 'xl' | 'lg';
  isLive?: boolean;
  showOfflineDot?: boolean;
}

export function EmployeeAvatar({
  name,
  email,
  avatarUrl,
  size = 34,
  rounded = 'full',
  isLive,
  showOfflineDot = false,
}: EmployeeAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const hasPhoto = Boolean(avatarUrl && !imgFailed);
  const radius = rounded === 'full' ? '50%' : rounded === 'xl' ? '12px' : '10px';
  const fontSize = Math.max(10, Math.round(size * 0.34));
  const dotSize = Math.max(8, Math.round(size * 0.27));

  return (
    <div style={{ position: 'relative', flexShrink: 0, width: `${size}px`, height: `${size}px` }}>
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: radius,
          backgroundColor: '#ecfdf5',
          color: '#059669',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          fontSize: `${fontSize}px`,
          overflow: 'hidden',
          border: hasPhoto ? '1px solid #cbd5e1' : '1px solid #d1fae5',
          boxSizing: 'border-box',
        }}
      >
        {hasPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl!}
            alt={name || email || 'Employee'}
            onError={() => setImgFailed(true)}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          computeInitials(name, email)
        )}
      </div>
      {(isLive || showOfflineDot) && (
        <span
          title={isLive ? 'Tracking live right now' : 'Offline'}
          style={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: `${dotSize}px`,
            height: `${dotSize}px`,
            borderRadius: '50%',
            backgroundColor: isLive ? '#10b981' : '#cbd5e1',
            border: '2px solid #ffffff',
            boxSizing: 'border-box',
          }}
        />
      )}
    </div>
  );
}
