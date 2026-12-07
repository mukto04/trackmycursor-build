'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

interface BackupItem {
  id: string;
  imageUrl: string;
  createdAt: string;
  userName: string;
  userEmail: string;
}

const DB_NAME = 'tmc-local-backup-db';
const DB_VERSION = 1;
const HANDLE_STORE = 'handles';
const SYNCED_STORE = 'synced';
const ROOT_FOLDER_NAME = 'TrackMyCursor Screenshots';
const AUTO_SYNC_INTERVAL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Zero-dependency ZIP (STORE method) builder for browsers without File System Access API (Brave/Firefox/Safari)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBlob(files: Array<{ path: string; data: Uint8Array }>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.path);
    const data = file.data;
    const crc = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const parts: BlobPart[] = [
    ...localParts.map((p) => p as BlobPart),
    ...centralParts.map((p) => p as BlobPart),
    endRecord as BlobPart,
  ];
  return new Blob(parts, { type: 'application/zip' });
}

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (options?: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
};

type PermissionCapableHandle = FileSystemDirectoryHandle & {
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
};

function sanitizeSegment(raw: string, fallback: string) {
  const cleaned = (raw || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '');
  return cleaned || fallback;
}

function openBackupDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE)) db.createObjectStore(HANDLE_STORE);
      if (!db.objectStoreNames.contains(SYNCED_STORE)) db.createObjectStore(SYNCED_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openBackupDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(storeName: string, key: string, value: unknown): Promise<void> {
  const db = await openBackupDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openBackupDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function formatDateAndTimeParts(iso: string) {
  const d = new Date(iso);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return {
    dateFolder: `${yyyy}-${mm}-${dd}`,
    timePrefix: `${hh}-${min}-${ss}`,
  };
}

function guessExtension(imageUrl: string, contentType: string | null) {
  if (contentType?.includes('webp')) return 'webp';
  if (contentType?.includes('png')) return 'png';
  if (contentType?.includes('jpeg') || contentType?.includes('jpg')) return 'jpg';
  const cleanUrl = imageUrl.split('?')[0].toLowerCase();
  if (cleanUrl.endsWith('.png')) return 'png';
  if (cleanUrl.endsWith('.jpg') || cleanUrl.endsWith('.jpeg')) return 'jpg';
  return 'webp';
}

export function LocalStorageBackupButton({ companyId }: { companyId: string }) {
  const handleKey = `dir_${companyId}`;
  const syncedKey = `synced_${companyId}`;

  const [isConnected, setIsConnected] = useState(false);
  const [folderName, setFolderName] = useState<string>('');
  const [syncing, setSyncing] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string>('');
  const [syncedCount, setSyncedCount] = useState<number>(0);
  const [lastSyncAt, setLastSyncAt] = useState<string>('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [browserKind, setBrowserKind] = useState<'brave' | 'firefox' | 'safari' | 'other'>('other');
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dirHandleRef = useRef<PermissionCapableHandle | null>(null);
  const syncingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const markDisconnected = useCallback(async (reason?: string) => {
    dirHandleRef.current = null;
    setIsConnected(false);
    setFolderName('');
    if (reason) setErrorMsg(reason);
    try {
      await idbDelete(HANDLE_STORE, handleKey);
    } catch {}
  }, [handleKey]);

  const verifyHandleAccess = useCallback(async (handle: PermissionCapableHandle | null): Promise<boolean> => {
    if (!handle) return false;
    try {
      if (handle.queryPermission) {
        const perm = await handle.queryPermission({ mode: 'readwrite' });
        if (perm !== 'granted') return false;
      }
      // Verify the folder still exists & is writable by ensuring our subfolder exists
      await handle.getDirectoryHandle(ROOT_FOLDER_NAME, { create: true });
      return true;
    } catch {
      return false;
    }
  }, []);

  const syncScreenshots = useCallback(async () => {
    if (syncingRef.current || !dirHandleRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    setErrorMsg(null);

    try {
      const ok = await verifyHandleAccess(dirHandleRef.current);
      if (!ok) {
        await markDisconnected('Folder access disconnected. Please reconnect your backup folder.');
        return;
      }

      const rootDir = await dirHandleRef.current.getDirectoryHandle(ROOT_FOLDER_NAME, { create: true });
      const syncedList = (await idbGet<string[]>(SYNCED_STORE, syncedKey)) || [];
      const syncedSet = new Set(syncedList);
      setSyncedCount(syncedSet.size);

      const res = await fetch('/api/company-admin/screenshots/backup-list', { cache: 'no-store' });
      if (!res.ok) throw new Error('Unable to fetch screenshots list');
      const data = (await res.json()) as { screenshots?: BackupItem[] };
      const allItems = data.screenshots || [];

      const pending = allItems.filter((item) => !syncedSet.has(item.id));
      if (pending.length === 0) {
        setLastSyncAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        return;
      }

      for (let i = 0; i < pending.length; i += 1) {
        const item = pending[i];
        setProgressLabel(`Syncing ${i + 1}/${pending.length}`);

        const empFolderName = sanitizeSegment(item.userName || item.userEmail, 'Employee');
        const { dateFolder, timePrefix } = formatDateAndTimeParts(item.createdAt);

        let empDir: FileSystemDirectoryHandle;
        let dateDir: FileSystemDirectoryHandle;
        try {
          empDir = await rootDir.getDirectoryHandle(empFolderName, { create: true });
          dateDir = await empDir.getDirectoryHandle(dateFolder, { create: true });
        } catch {
          await markDisconnected('Backup folder became unavailable. Auto-Backup turned OFF.');
          return;
        }

        const imgRes = await fetch(item.imageUrl);
        if (!imgRes.ok) continue;
        const blob = await imgRes.blob();
        const ext = guessExtension(item.imageUrl, imgRes.headers.get('content-type'));
        const fileName = `${timePrefix}_${item.id.slice(-6)}.${ext}`;

        try {
          const fileHandle = await dateDir.getFileHandle(fileName, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(blob);
          await writable.close();
        } catch {
          await markDisconnected('Could not write to backup folder. Auto-Backup turned OFF.');
          return;
        }

        syncedSet.add(item.id);
        if (syncedSet.size % 10 === 0 || i === pending.length - 1) {
          const trimmed = Array.from(syncedSet).slice(-5000);
          await idbSet(SYNCED_STORE, syncedKey, trimmed);
          setSyncedCount(syncedSet.size);
        }
      }

      const now = Date.now();
      try {
        localStorage.setItem(`tmc-last-backup-sync:${companyId}`, String(now));
      } catch {
        // ignore storage quota errors
      }
      setLastSyncAt(new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('Local screenshot backup error:', err);
      setErrorMsg('Sync paused — will retry automatically.');
    } finally {
      setProgressLabel('');
      setSyncing(false);
      syncingRef.current = false;
    }
  }, [companyId, markDisconnected, syncedKey, verifyHandleAccess]);

  const isAutoSyncDue = useCallback(() => {
    try {
      const raw = localStorage.getItem(`tmc-last-backup-sync:${companyId}`);
      if (!raw) return true;
      const lastTs = Number(raw);
      if (!Number.isFinite(lastTs)) return true;
      return Date.now() - lastTs >= AUTO_SYNC_INTERVAL_MS;
    } catch {
      return true;
    }
  }, [companyId]);

  // Restore saved folder handle on mount + check permission state
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedSynced = (await idbGet<string[]>(SYNCED_STORE, syncedKey)) || [];
        if (active) setSyncedCount(savedSynced.length);

        try {
          const rawLast = localStorage.getItem(`tmc-last-backup-sync:${companyId}`);
          if (rawLast && active) {
            const ts = Number(rawLast);
            if (Number.isFinite(ts)) {
              setLastSyncAt(new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
            }
          }
        } catch {
          // ignore
        }

        const savedHandle = await idbGet<PermissionCapableHandle>(HANDLE_STORE, handleKey);
        if (!savedHandle) return;

        const ok = await verifyHandleAccess(savedHandle);
        if (!active) return;

        if (ok) {
          dirHandleRef.current = savedHandle;
          setFolderName(savedHandle.name || 'Selected Folder');
          setIsConnected(true);
          if (isAutoSyncDue()) {
            void syncScreenshots();
          }
        } else {
          // Folder disconnected or browser requires fresh permission -> show OFF
          setIsConnected(false);
          setFolderName('');
        }
      } catch {
        if (active) setIsConnected(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [companyId, handleKey, isAutoSyncDue, syncedKey, syncScreenshots, verifyHandleAccess]);

  // Background auto-sync every 12 hours (and on tab focus only if 12h elapsed)
  useEffect(() => {
    if (!isConnected) return;
    const interval = setInterval(() => {
      if (isAutoSyncDue()) {
        void syncScreenshots();
      }
    }, AUTO_SYNC_INTERVAL_MS);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && isAutoSyncDue()) {
        void syncScreenshots();
      }
    };
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [isAutoSyncDue, isConnected, syncScreenshots]);

  // Close popover on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  const handleSelectFolder = async () => {
    setErrorMsg(null);
    const picker = (window as DirectoryPickerWindow).showDirectoryPicker;
    if (!picker) {
      const nav = navigator as Navigator & { brave?: { isBrave?: () => Promise<boolean> } };
      const ua = navigator.userAgent || '';
      if (nav.brave?.isBrave && (await nav.brave.isBrave().catch(() => false))) {
        setBrowserKind('brave');
      } else if (/Firefox\//i.test(ua)) {
        setBrowserKind('firefox');
      } else if (/Safari\//i.test(ua) && !/Chrome|Chromium|Edg\//i.test(ua)) {
        setBrowserKind('safari');
      } else {
        setBrowserKind('other');
      }
      setMenuOpen(true);
      return;
    }

    try {
      const handle = (await picker({ id: 'trackmycursor-screenshots-backup', mode: 'readwrite' })) as PermissionCapableHandle;
      if (handle.requestPermission) {
        const perm = await handle.requestPermission({ mode: 'readwrite' });
        if (perm !== 'granted') {
          await markDisconnected('Folder write permission was not granted.');
          return;
        }
      }

      // Create "TrackMyCursor Screenshots" folder immediately upon selection
      await handle.getDirectoryHandle(ROOT_FOLDER_NAME, { create: true });
      await idbSet(HANDLE_STORE, handleKey, handle);
      dirHandleRef.current = handle;
      setFolderName(handle.name || 'Selected Folder');
      setIsConnected(true);
      setMenuOpen(false);
      void syncScreenshots();
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      await markDisconnected('Could not connect to the selected folder.');
    }
  };

  const handleDisconnect = async () => {
    setMenuOpen(false);
    await markDisconnected();
  };

  const handleDownloadZip = async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/company-admin/screenshots/backup-list', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load screenshots');
      const data = (await res.json()) as { screenshots?: BackupItem[] };
      const items = data.screenshots || [];
      if (items.length === 0) {
        setErrorMsg('No screenshots available to back up yet.');
        return;
      }

      const files: Array<{ path: string; data: Uint8Array }> = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        setProgressLabel(`Packing ${i + 1}/${items.length}...`);
        const imgRes = await fetch(item.imageUrl);
        if (!imgRes.ok) continue;
        const buf = new Uint8Array(await imgRes.arrayBuffer());
        const empFolder = sanitizeSegment(item.userName || item.userEmail, 'Employee');
        const dt = new Date(item.createdAt);
        const pad = (n: number) => String(n).padStart(2, '0');
        const dateFolder = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
        const timePrefix = `${pad(dt.getHours())}-${pad(dt.getMinutes())}-${pad(dt.getSeconds())}`;
        const ext = guessExtension(item.imageUrl, imgRes.headers.get('content-type'));
        const fileName = `${timePrefix}_${item.id.slice(-6)}.${ext}`;
        files.push({
          path: `${ROOT_FOLDER_NAME}/${empFolder}/${dateFolder}/${fileName}`,
          data: buf,
        });
      }

      if (files.length === 0) {
        setErrorMsg('Could not download screenshot files.');
        return;
      }

      const zipBlob = buildZipBlob(files);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TrackMyCursor-Screenshots-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMenuOpen(false);
    } catch (err) {
      console.error('ZIP backup error:', err);
      setErrorMsg('Could not build ZIP backup. Please try again.');
    } finally {
      setProgressLabel('');
      setSyncing(false);
      syncingRef.current = false;
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        onClick={() => {
          if (isConnected) {
            setMenuOpen((prev) => !prev);
          } else {
            void handleSelectFolder();
          }
        }}
        title={
          isConnected
            ? `Auto-saving screenshots to ${folderName}/${ROOT_FOLDER_NAME}`
            : 'Connect a local or cloud-synced folder (Google Drive / OneDrive / PC) to auto-backup screenshots by employee & date'
        }
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.45rem',
          padding: '0.48rem 0.85rem',
          borderRadius: '10px',
          backgroundColor: isConnected ? '#ecfdf5' : '#f8fafc',
          border: isConnected ? '1px solid #86efac' : '1px solid #cbd5e1',
          color: isConnected ? '#047857' : '#475569',
          fontSize: '0.78rem',
          fontWeight: 700,
          cursor: 'pointer',
          transition: 'all 0.15s ease',
        }}
      >
        <span
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '999px',
            backgroundColor: isConnected ? '#10b981' : '#94a3b8',
            boxShadow: isConnected ? '0 0 0 3px rgba(16, 185, 129, 0.2)' : 'none',
          }}
        />
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
        </svg>
        <span>
          {progressLabel
            ? `Auto-Backup: ${progressLabel}`
            : `Storage Auto-Backup: ${isConnected ? 'ON' : 'OFF'}`}
        </span>
      </button>

      {menuOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: '300px',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '14px',
            boxShadow: '0 14px 35px rgba(15, 23, 42, 0.14)',
            padding: '0.9rem',
            zIndex: 50,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          {isConnected ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#059669' }}>
                  ● Connected &amp; Auto-Syncing
                </span>
                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                  {syncedCount} backed up
                </span>
              </div>
              <div
                style={{
                  fontSize: '0.75rem',
                  color: '#334155',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '0.5rem 0.65rem',
                  wordBreak: 'break-word',
                }}
              >
                <div><strong>Folder:</strong> {folderName}/{ROOT_FOLDER_NAME}</div>
                <div style={{ color: '#64748b', marginTop: '2px' }}>
                  Structure: Employee Name / YYYY-MM-DD / Time
                </div>
                <div style={{ color: '#64748b', marginTop: '2px' }}>
                  Schedule: Auto-syncs every 12 hours
                </div>
                {lastSyncAt && (
                  <div style={{ color: '#64748b', marginTop: '2px' }}>Last checked: {lastSyncAt}</div>
                )}
              </div>
              {errorMsg && (
                <div style={{ fontSize: '0.74rem', color: '#dc2626' }}>{errorMsg}</div>
              )}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void syncScreenshots()}
                  style={{
                    flex: 1,
                    padding: '0.45rem 0.6rem',
                    borderRadius: '8px',
                    border: '1px solid #bbf7d0',
                    backgroundColor: '#ecfdf5',
                    color: '#047857',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: syncing ? 'wait' : 'pointer',
                  }}
                >
                  {syncing ? 'Syncing...' : 'Sync Now'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSelectFolder()}
                  style={{
                    flex: 1,
                    padding: '0.45rem 0.6rem',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Change Folder
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleDisconnect()}
                style={{
                  width: '100%',
                  padding: '0.45rem 0.6rem',
                  borderRadius: '8px',
                  border: '1px solid #fecaca',
                  backgroundColor: '#fef2f2',
                  color: '#dc2626',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Disconnect (Turn OFF)
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {errorMsg ? (
                <div style={{ fontSize: '0.76rem', color: '#dc2626', lineHeight: 1.45 }}>{errorMsg}</div>
              ) : browserKind === 'brave' ? (
                <div
                  style={{
                    fontSize: '0.75rem',
                    color: '#334155',
                    backgroundColor: '#fffbeb',
                    border: '1px solid #fde68a',
                    borderRadius: '8px',
                    padding: '0.6rem 0.65rem',
                    lineHeight: 1.5,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#92400e', marginBottom: '4px' }}>
                    Brave Browser Note
                  </div>
                  Brave disables direct folder access by default. To enable Auto-Backup:
                  <ol style={{ margin: '4px 0 6px 16px', padding: 0 }}>
                    <li>Open a new tab and paste:</li>
                  </ol>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '6px',
                      padding: '4px 6px',
                      marginBottom: '6px',
                    }}
                  >
                    <code style={{ fontSize: '0.68rem', color: '#0f172a', wordBreak: 'break-all', flex: 1 }}>
                      brave://flags/#file-system-access-api
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText('brave://flags/#file-system-access-api');
                        setCopiedFlag(true);
                        setTimeout(() => setCopiedFlag(false), 2000);
                      }}
                      style={{
                        padding: '2px 6px',
                        borderRadius: '4px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: '#f8fafc',
                        color: '#0f172a',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      {copiedFlag ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div>2. Set it to <strong>Enabled</strong> and relaunch Brave.</div>
                  <div style={{ color: '#64748b', marginTop: '4px' }}>
                    Or use <strong>Chrome / Edge</strong>, or download a ZIP backup below:
                  </div>
                </div>
              ) : browserKind === 'firefox' || browserKind === 'safari' ? (
                <div
                  style={{
                    fontSize: '0.75rem',
                    color: '#334155',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '0.6rem 0.65rem',
                    lineHeight: 1.5,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                    {browserKind === 'firefox' ? 'Firefox' : 'Safari'} Browser Note
                  </div>
                  {browserKind === 'firefox' ? 'Firefox' : 'Safari'} does not support direct local folder auto-sync.
                  Use <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong> for automatic 12-hour folder
                  backup, or download a structured ZIP backup below:
                </div>
              ) : (
                <div style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.45 }}>
                  Direct folder auto-sync requires <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>.
                  You can download a structured ZIP backup below:
                </div>
              )}
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleDownloadZip()}
                style={{
                  width: '100%',
                  padding: '0.5rem 0.7rem',
                  borderRadius: '8px',
                  border: '1px solid #86efac',
                  backgroundColor: '#ecfdf5',
                  color: '#047857',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: syncing ? 'wait' : 'pointer',
                }}
              >
                {syncing ? progressLabel || 'Preparing ZIP...' : 'Download Backup (.zip)'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
