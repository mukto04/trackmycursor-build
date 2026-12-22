'use client';

import React, { useState, useEffect } from 'react';

function parseVer(v: string): [number, number, number] {
  const parts = v.replace(/^v/i, '').trim().split('.').map((n) => parseInt(n, 10) || 0);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

function isVersionOlder(current: string, target: string): boolean {
  const [c1, c2, c3] = parseVer(current);
  const [t1, t2, t3] = parseVer(target);
  if (c1 !== t1) return c1 < t1;
  if (c2 !== t2) return c2 < t2;
  return c3 < t3;
}

export function TauriUpdateNotification() {
  const [availableUpdate, setAvailableUpdate] = useState<any>(null);
  const [targetVersion, setTargetVersion] = useState<string>('');
  const [currentVersion, setCurrentVersion] = useState<string>('1.0.0');
  const [status, setStatus] = useState<string>('');
  const [updating, setUpdating] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as any;
    if (!win.__TAURI__) return;

    // Safety guard: keep Tauri desktop app strictly inside /desktop
    if (window.location.pathname !== '/desktop') {
      window.location.replace('/desktop');
      return;
    }

    let mounted = true;

    async function checkForUpdates() {
      let curVer = '1.0.0';
      try {
        if (typeof win.__TAURI__?.app?.getVersion === 'function') {
          curVer = String(await win.__TAURI__.app.getVersion()).trim();
          if (mounted) setCurrentVersion(curVer);
        } else if (typeof win.__TAURI__?.core?.invoke === 'function') {
          curVer = String(await win.__TAURI__.core.invoke('plugin:app|version')).trim();
          if (mounted) setCurrentVersion(curVer);
        }
      } catch {
        // fallback to 1.0.0
      }

      try {
        const { check } = await import('@tauri-apps/plugin-updater');
        const update = await check();
        if (mounted && update) {
          if (update.currentVersion) {
            setCurrentVersion(String(update.currentVersion).trim());
          }
          setAvailableUpdate(update);
          setTargetVersion(update.version);
          setStatus(`New version ${update.version} is ready.`);
          return;
        }
      } catch (e) {
        console.warn('Native updater check fallback:', e);
      }

      // Fallback check via latest.json for older clients migrating signing keys
      try {
        const res = await fetch('/updater/latest.json', { cache: 'no-store' });
        if (!res.ok) return;
        const manifest = (await res.json()) as {
          version?: string;
          platforms?: Record<string, { url?: string }>;
        };
        const ua = (navigator.userAgent || '').toLowerCase();
        const isMac = ua.includes('mac os') || ua.includes('macintosh');
        const isLinux = ua.includes('linux') && !ua.includes('android');
        const isWin = ua.includes('windows');
        const platforms = manifest?.platforms || {};
        const hasPlatformBuild = isMac
          ? Boolean(platforms['darwin-aarch64'] || platforms['darwin-x86_64'])
          : isLinux
          ? Boolean(platforms['linux-x86_64'])
          : isWin
          ? Boolean(platforms['windows-x86_64'])
          : false;

        if (mounted && hasPlatformBuild && manifest?.version && isVersionOlder(curVer, manifest.version)) {
          setTargetVersion(manifest.version);
          setStatus(`New version ${manifest.version} is ready.`);
        }
      } catch {
        // ignore
      }
    }

    const timer = setTimeout(checkForUpdates, 2500);
    const interval = setInterval(checkForUpdates, 2 * 60 * 60 * 1000);

    return () => {
      mounted = false;
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  if ((!availableUpdate && !targetVersion) || dismissed) return null;

  const openInstallerDownload = async () => {
    const win = window as any;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const downloadUrl = /Windows/i.test(ua)
      ? 'https://trackmycursor.com/TrackMyCursor-setup.exe'
      : 'https://trackmycursor.com/download';
    try {
      if (win.__TAURI__?.core?.invoke) {
        await win.__TAURI__.core.invoke('open_browser', { url: downloadUrl });
        setStatus('Downloading installer in browser — run it to update.');
        setUpdating(false);
        return;
      }
    } catch {}
    window.open(downloadUrl, '_blank', 'noopener,noreferrer');
    setStatus('Downloading installer in browser — run it to update.');
    setUpdating(false);
  };

  const handleUpdate = async () => {
    if (updating) return;
    setUpdating(true);

    // Only fall back to browser download if native Tauri updater object is unavailable
    if (!availableUpdate) {
      setStatus('Starting installer download...');
      await openInstallerDownload();
      return;
    }

    setStatus('Downloading update...');
    try {
      await availableUpdate.downloadAndInstall((event: any) => {
        if (event.event === 'Started') setStatus('Downloading update...');
        if (event.event === 'Finished') setStatus('Restarting app...');
      });

      const win = window as any;
      if (win.__TAURI__?.core) {
        await win.__TAURI__.core.invoke('restart_app');
      } else {
        window.location.reload();
      }
    } catch (err) {
      console.warn('Native install fallback to browser download:', err);
      await openInstallerDownload();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: '10px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '7px 14px',
        background: '#064e3b',
        color: '#ecfdf5',
        border: '1px solid #10b981',
        borderRadius: '9999px',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.45)',
        fontSize: '12.5px',
        fontWeight: 600,
        fontFamily: 'var(--font-outfit), sans-serif',
        maxWidth: '92vw',
        WebkitAppRegion: 'no-drag',
      } as any}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#34d399', display: 'inline-block', flexShrink: 0 }} />
        {status || `Update v${targetVersion} available`}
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
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        {updating ? 'Updating...' : 'Update now'}
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        title="Dismiss"
        style={{
          background: 'transparent',
          border: 'none',
          color: 'rgba(236, 253, 245, 0.75)',
          fontSize: '13px',
          cursor: 'pointer',
          padding: '0 2px',
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        ✕
      </button>
    </div>
  );
}
