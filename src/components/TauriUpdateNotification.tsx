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
  const [releaseNotes, setReleaseNotes] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [progressPct, setProgressPct] = useState<number>(0);
  const [updating, setUpdating] = useState(false);
  const [minimized, setMinimized] = useState(false);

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
          if (update.body) {
            setReleaseNotes(String(update.body).trim());
          }
          setStatus('');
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
          notes?: string;
          platforms?: Record<string, { url?: string }>;
        };
        const ua = (navigator.userAgent || '').toLowerCase();
        const plat = (navigator.platform || '').toLowerCase();
        const isMac = ua.includes('mac os') || ua.includes('macintosh') || plat.includes('mac');
        const isLinux = (ua.includes('linux') || plat.includes('linux')) && !ua.includes('android');
        const isWin = ua.includes('windows') || plat.includes('win');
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
          if (manifest.notes) setReleaseNotes(manifest.notes);
          setStatus('');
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

  if (!availableUpdate && !targetVersion) return null;
  if (typeof window !== 'undefined' && localStorage.getItem('tracker_silent_mode') === 'true') return null;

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
    setProgressPct(8);

    // Only fall back to browser download if native Tauri updater object is unavailable
    if (!availableUpdate) {
      setStatus('Starting installer download...');
      await openInstallerDownload();
      return;
    }

    setStatus('Downloading update...');
    let downloadedBytes = 0;
    let totalBytes = 0;

    try {
      await availableUpdate.downloadAndInstall((event: any) => {
        if (event.event === 'Started') {
          totalBytes = Number(event.data?.contentLength) || 0;
          setStatus('Downloading update...');
          setProgressPct(12);
        } else if (event.event === 'Progress') {
          downloadedBytes += Number(event.data?.chunkLength) || 0;
          if (totalBytes > 0) {
            const pct = Math.min(95, Math.max(12, Math.round((downloadedBytes / totalBytes) * 100)));
            setProgressPct(pct);
            setStatus(`Downloading update... ${pct}%`);
          }
        } else if (event.event === 'Finished') {
          setProgressPct(100);
          setStatus('Installing & restarting...');
        }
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

  // Non-blocking compact badge in bottom-right corner if user clicked "Later"
  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        title={`Update v${targetVersion} ready — click to open`}
        style={{
          position: 'fixed',
          bottom: '12px',
          right: '14px',
          zIndex: 999998,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '5px 11px',
          background: 'rgba(6, 78, 59, 0.92)',
          color: '#ecfdf5',
          border: '1px solid rgba(16, 185, 129, 0.65)',
          borderRadius: '9999px',
          boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
          fontSize: '11.5px',
          fontWeight: 700,
          fontFamily: 'var(--font-outfit), sans-serif',
          cursor: 'pointer',
          WebkitAppRegion: 'no-drag',
        } as any}
      >
        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#34d399', display: 'inline-block' }} />
        Update v{targetVersion}
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tmc-update-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        background: 'rgba(2, 10, 8, 0.72)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        fontFamily: 'var(--font-outfit), -apple-system, BlinkMacSystemFont, sans-serif',
        WebkitAppRegion: 'no-drag',
      } as any}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '370px',
          background: 'linear-gradient(180deg, #0d1b17 0%, #091210 100%)',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          borderRadius: '18px',
          padding: '22px 22px 18px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(52, 211, 153, 0.08) inset',
          color: '#f8fafc',
          position: 'relative',
        }}
      >
        {/* Top Header Badge & Close */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '4px 10px',
              borderRadius: '9999px',
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#34d399',
              fontSize: '11.5px',
              fontWeight: 700,
              letterSpacing: '0.02em',
            }}
          >
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#34d399' }} />
            NEW UPDATE AVAILABLE
          </div>
          {!updating && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Minimize update prompt"
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#94a3b8',
                width: '26px',
                height: '26px',
                borderRadius: '8px',
                fontSize: '13px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ✕
            </button>
          )}
        </div>

        {/* Title & Version Pill */}
        <h3
          id="tmc-update-modal-title"
          style={{
            margin: '0 0 6px',
            fontSize: '18px',
            fontWeight: 700,
            color: '#ffffff',
            letterSpacing: '-0.01em',
          }}
        >
          TrackMyCursor v{targetVersion} is Ready
        </h3>
        <p style={{ margin: '0 0 14px', fontSize: '12.5px', color: '#94a3b8', lineHeight: 1.5 }}>
          You are currently on <strong style={{ color: '#cbd5e1' }}>v{currentVersion}</strong>. Update seamlessly in one click — your tracked hours stay safe.
        </p>

        {/* Release Notes Box */}
        {releaseNotes && (
          <div
            style={{
              background: 'rgba(15, 28, 24, 0.85)',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: '11px',
              padding: '10px 12px',
              marginBottom: '16px',
              fontSize: '12px',
              color: '#cbd5e1',
              lineHeight: 1.5,
              maxHeight: '88px',
              overflowY: 'auto',
            }}
          >
            {releaseNotes}
          </div>
        )}

        {/* Live Progress Bar while updating */}
        {updating && (
          <div style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#6ee7b7', fontWeight: 600, marginBottom: '6px' }}>
              <span>{status || 'Downloading update...'}</span>
              <span>{progressPct}%</span>
            </div>
            <div style={{ width: '100%', height: '6px', borderRadius: '999px', background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${progressPct}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #10b981, #34d399)',
                  borderRadius: '999px',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>
          </div>
        )}

        {!updating && status && (
          <div style={{ marginBottom: '12px', fontSize: '12px', color: '#fbbf24', fontWeight: 500 }}>
            {status}
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
          {!updating && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              style={{
                flex: 1,
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#cbd5e1',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Later
            </button>
          )}
          <button
            type="button"
            onClick={handleUpdate}
            disabled={updating}
            style={{
              flex: updating ? 1 : 1.5,
              padding: '10px 14px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              border: 'none',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: updating ? 'not-allowed' : 'pointer',
              opacity: updating ? 0.85 : 1,
              boxShadow: '0 6px 16px rgba(16, 185, 129, 0.3)',
            }}
          >
            {updating ? 'Updating...' : 'Update & Restart'}
          </button>
        </div>
      </div>
    </div>
  );
}
