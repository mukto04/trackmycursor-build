'use client';

import React, { useState, useEffect } from 'react';

export function TauriUpdateNotification() {
  const [availableUpdate, setAvailableUpdate] = useState<any>(null);
  const [status, setStatus] = useState<string>('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as any;
    if (!win.__TAURI__) return;

    // Safety guard: keep Tauri desktop app strictly inside /desktop (never render web dashboards or landing pages)
    if (window.location.pathname !== '/desktop') {
      window.location.replace('/desktop');
      return;
    }

    let mounted = true;

    async function checkForUpdates() {
      try {
        const { check } = await import('@tauri-apps/plugin-updater');
        const update = await check();
        if (mounted && update) {
          setAvailableUpdate(update);
          setStatus(`New version ${update.version} is ready.`);
        }
      } catch (e) {
        console.warn('Update check skipped:', e);
      }
    }

    // Check after 3 seconds on startup
    const timer = setTimeout(checkForUpdates, 3000);
    // And every 2 hours
    const interval = setInterval(checkForUpdates, 2 * 60 * 60 * 1000);

    return () => {
      mounted = false;
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  if (!availableUpdate) return null;

  const handleUpdate = async () => {
    if (!availableUpdate || updating) return;
    setUpdating(true);
    setStatus('Downloading update...');

    try {
      await availableUpdate.downloadAndInstall((event: any) => {
        if (event.event === 'Started') setStatus('Downloading update...');
        if (event.event === 'Progress') {
          const pct = event.data?.chunkLength ? '' : '';
          setStatus('Downloading update...');
        }
        if (event.event === 'Finished') setStatus('Restarting app...');
      });

      // Restart app using Tauri native command
      const win = window as any;
      if (win.__TAURI__?.core) {
        await win.__TAURI__.core.invoke('restart_app');
      } else {
        window.location.reload();
      }
    } catch (err: any) {
      console.error('Update install failed:', err);
      setStatus('Update failed. Please retry.');
      setUpdating(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: '12px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 16px',
        background: '#064e3b',
        color: '#ecfdf5',
        border: '1px solid #10b981',
        borderRadius: '9999px',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.4), 0 8px 10px -6px rgba(0, 0, 0, 0.3)',
        fontSize: '13px',
        fontWeight: 600,
        fontFamily: 'var(--font-outfit), sans-serif',
        WebkitAppRegion: 'no-drag',
      } as any}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#34d399', display: 'inline-block' }} />
        {status || `Update v${availableUpdate.version} available`}
      </span>
      <button
        onClick={handleUpdate}
        disabled={updating}
        style={{
          padding: '4px 12px',
          borderRadius: '9999px',
          background: '#10b981',
          color: '#ffffff',
          border: 'none',
          fontSize: '12px',
          fontWeight: 700,
          cursor: updating ? 'not-allowed' : 'pointer',
          opacity: updating ? 0.7 : 1,
          transition: 'background-color 0.15s',
        }}
        onMouseEnter={(e) => !updating && (e.currentTarget.style.backgroundColor = '#059669')}
        onMouseLeave={(e) => !updating && (e.currentTarget.style.backgroundColor = '#10b981')}
      >
        {updating ? 'Updating...' : 'Update now'}
      </button>
    </div>
  );
}
