'use client';

import React, { useState, useEffect } from 'react';
import { AppBrandIcon } from '@/components/AppBrandIcon';
import { Button } from '@/components/ui/Button';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import styles from './desktop.module.css';
import './override.css';

type TrackingState = 'STOPPED' | 'TRACKING' | 'AUTO_PAUSED';

function initNativeBridge() {
  if (typeof window !== 'undefined') {
    const win = window as any;
    if (!win.electronAPI && win.__TAURI__) {
      const core = win.__TAURI__.core;
      const event = win.__TAURI__.event;
      win.electronAPI = {
        platform: 'win32',
        startTracking: (data: any) => core.invoke('start_tracking', {
          userId: data?.userId || '',
          screenshotIntervalSeconds: typeof data?.screenshotIntervalSeconds === 'number' ? data.screenshotIntervalSeconds : 180,
        }),
        stopTracking: () => core.invoke('stop_tracking'),
        onScreenshot: (callback: (b64: string) => void) => {
          let unlistenFn: (() => void) | null = null;
          let isDestroyed = false;
          if (event?.listen) {
            event.listen('screenshot-captured', (e: any) => {
              if (!isDestroyed) {
                callback(e.payload);
              }
            }).then((unlisten: () => void) => {
              if (isDestroyed) {
                unlisten();
              } else {
                unlistenFn = unlisten;
              }
            });
          }
          return () => {
            isDestroyed = true;
            if (unlistenFn) {
              unlistenFn();
            }
          };
        },
        getSystemIdleTime: () => core.invoke('get_system_idle_time'),
        getActivityStats: () => core.invoke('get_activity_stats'),
        showNotification: async (title: string, body: string) => {
          try {
            await core.invoke('show_notification', { title, body });
            return;
          } catch (e1) {
            try {
              let perm = await core.invoke('plugin:notification|is_permission_granted');
              if (!perm) {
                const res = await core.invoke('plugin:notification|request_permission');
                perm = res === 'granted' || res === 'prompt';
              }
              await core.invoke('plugin:notification|notify', { options: { title, body } });
              return;
            } catch (e2) {
              console.error('Tauri notification error:', e2);
            }
          }
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, { body });
          }
        }
      };
    }
  }
}
initNativeBridge();


export default function DesktopTracker() {
  const [trackingState, setTrackingState] = useState<TrackingState>('STOPPED');
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [timeEntryId, setTimeEntryId] = useState<string | null>(null);
  const [idleLimit, setIdleLimit] = useState(0);
  const [realUserId, setRealUserId] = useState<string>('');
  const [userProfile, setUserProfile] = useState<{ name?: string | null; email?: string | null } | null>(null);
  const [authStatus, setAuthStatus] = useState<'checking' | 'logged_in' | 'logged_out'>('checking');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const realUserIdRef = React.useRef(realUserId);
  useEffect(() => {
    realUserIdRef.current = realUserId;
  }, [realUserId]);

  const loadSession = async () => {
    // 1. Try to restore cached user from localStorage immediately
    try {
      const cached = JSON.parse(localStorage.getItem('tracker_cached_user') || '{}');
      if (cached?.id) {
        setRealUserId(cached.id);
        realUserIdRef.current = cached.id;
        setUserProfile({ name: cached.name, email: cached.email });
        setAuthStatus('logged_in');
      }
    } catch (e) {}

    // 2. Fetch fresh session from server
    try {
      const res = await fetch('/api/auth/session');
      if (res.ok) {
        const session = await res.json() as any;
        if (session?.user?.id) {
          setRealUserId(session.user.id);
          realUserIdRef.current = session.user.id;
          setUserProfile({ name: session.user.name, email: session.user.email });
          setAuthStatus('logged_in');
          try {
            localStorage.setItem('tracker_cached_user', JSON.stringify({
              id: session.user.id,
              name: session.user.name,
              email: session.user.email,
            }));
          } catch (e) {}
        } else {
          // No valid session — check if we have cached user
          localStorage.removeItem('tracker_cached_user');
          setRealUserId('');
          realUserIdRef.current = '';
          setUserProfile(null);
          setAuthStatus('logged_out');
        }
      } else {
        localStorage.removeItem('tracker_cached_user');
        setRealUserId('');
        realUserIdRef.current = '';
        setUserProfile(null);
        setAuthStatus('logged_out');
      }
    } catch (e) {
      // Offline - use cache if available
      try {
        const cached = JSON.parse(localStorage.getItem('tracker_cached_user') || '{}');
        setAuthStatus(cached?.id ? 'logged_in' : 'logged_out');
      } catch (e2) {
        setAuthStatus('logged_out');
      }
    }
  };

  const handleLogin = async () => {
    setLoginLoading(true);
    setLoginError('');
    try {
      const cleanEmail = loginEmail.trim().toLowerCase();
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: loginPassword }),
      });
      const data = await res.json() as any;
      if (res.ok && (data.success || data.ok)) {
        if (!['EMPLOYEE', 'ADMIN'].includes(data.user?.role)) {
          setLoginError('Desktop tracker is only available for workspace admin or employee accounts.');
          return;
        }
        await loadSession();
      } else {
        setLoginError(data.error || 'Email or password is incorrect.');
      }
    } catch (e) {
      setLoginError('Cannot connect to server.');
    }
    setLoginLoading(false);
  };

  useEffect(() => {
    initNativeBridge();
    loadSession();
  }, []);

  // Format seconds to HH:MM:SS
  const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // Format to H:MM (Trackabi standard for summary & days)
  const formatHourMin = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return `${hours}:${minutes.toString().padStart(2, '0')}`;
  };

  // Format to MM:SS
  const formatMinSec = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const [activitySeconds, setActivitySeconds] = useState(0);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [activeTab, setActiveTab] = useState('summary');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarOffset, setCalendarOffset] = useState(0);
  const [screenshots, setScreenshots] = useState<any[]>([]);
  const [screenshotImages, setScreenshotImages] = useState<Record<string, string>>({});
  const [timesheets, setTimesheets] = useState<any[]>([]);
  const [summaryData, setSummaryData] = useState<any>(null);
  const [liveAppUsage, setLiveAppUsage] = useState<Record<string, number>>({});
  const [liveFocusedApp, setLiveFocusedApp] = useState<{ name: string; title: string }>({ name: '', title: '' });
  const [recentInputs, setRecentInputs] = useState<{ keys: number; clicks: number }>({ keys: 0, clicks: 0 });
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [hoveredChart, setHoveredChart] = useState<'logged' | 'productivity' | 'apps' | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<any | null>(null);
  const [updateMessage, setUpdateMessage] = useState('');
  const [updating, setUpdating] = useState(false);
  const lastSummaryRefreshRef = React.useRef(0);

  // --- Offline Sync & Project Engine ---
  const [isOffline, setIsOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [queuedCount, setQueuedCount] = useState<number>(0);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('tracker_selected_project_id') || null;
      } catch {
        return null;
      }
    }
    return null;
  });
  const selectedProjectIdRef = React.useRef<string | null>(null);
  const [projectSecondsMap, setProjectSecondsMap] = useState<Record<string, number>>({});
  const [isProjectDropdownOpen, setIsProjectDropdownOpen] = useState(false);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const projectDropdownRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isProjectDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (projectDropdownRef.current && !projectDropdownRef.current.contains(e.target as Node)) {
        setIsProjectDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isProjectDropdownOpen]);
  const [screenshotsEnabled, setScreenshotsEnabled] = useState<boolean>(true);
  const screenshotsEnabledRef = React.useRef(screenshotsEnabled);
  const [captureIntervalMinutes, setCaptureIntervalMinutes] = useState<number>(5);
  const captureIntervalMinutesRef = React.useRef<number>(captureIntervalMinutes);

  // --- Task Memo & Modals & Audio Chime ---
  const [currentTaskMemo, setCurrentTaskMemo] = useState('');
  const idleStartedAtRef = React.useRef<number | null>(null);
  const lastBrowserActivityRef = React.useRef<number>(Date.now());
  const lastScreenshotNotifyRef = React.useRef<number>(0);
  const secondsElapsedRef = React.useRef(0);
  const activitySecondsRef = React.useRef(0);
  const latestActivityScoreRef = React.useRef(0);
  const recentIntervalScoresRef = React.useRef<number[]>([]);
  const recentScreenPayloadsRef = React.useRef<{ snippet: string; time: number }[]>([]);
  const saveScreenshotToDbRef = React.useRef<((base64: string) => Promise<void>) | null>(null);

  useEffect(() => {
    const handleActivity = () => {
      lastBrowserActivityRef.current = Date.now();
    };
    window.addEventListener('mousemove', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('mousedown', handleActivity, { passive: true });
    window.addEventListener('scroll', handleActivity, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('scroll', handleActivity);
    };
  }, []);

  // --- Native Desktop Engine ---
  const [isNativeApp, setIsNativeApp] = useState(false);
  const [isCheckingNative, setIsCheckingNative] = useState(true);
  const [fullScreenImageObj, setFullScreenImageObj] = useState<{ id: string; url: string; activityScore?: number | null; createdAt?: string } | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  const [zoomOffset, setZoomOffset] = useState({ x: 0, y: 0 });
  const [isDraggingZoom, setIsDraggingZoom] = useState(false);
  const [dragStartPos, setDragStartPos] = useState({ x: 0, y: 0 });

  const handleWheelZoom = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoomScale((prev) => {
      const next = Math.max(0.5, Math.min(5, Number((prev + delta).toFixed(2))));
      if (next <= 1) {
        setZoomOffset({ x: 0, y: 0 });
      }
      return next;
    });
  };

  const handleZoomMouseDown = (e: React.MouseEvent) => {
    if (zoomScale <= 1) return;
    setIsDraggingZoom(true);
    setDragStartPos({ x: e.clientX - zoomOffset.x, y: e.clientY - zoomOffset.y });
  };

  const handleZoomMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingZoom || zoomScale <= 1) return;
    setZoomOffset({ x: e.clientX - dragStartPos.x, y: e.clientY - dragStartPos.y });
  };

  const handleZoomMouseUp = () => {
    setIsDraggingZoom(false);
  };

  const handleZoomDoubleClick = () => {
    if (zoomScale > 1) {
      setZoomScale(1);
      setZoomOffset({ x: 0, y: 0 });
    } else {
      setZoomScale(2);
    }
  };

  const playChime = (type: 'pause' | 'resume') => {
    try {
      if (typeof window === 'undefined') return;
      if (silentModeRef.current) return;
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;
      if (type === 'pause') {
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(310, now + 0.28);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else {
        osc.frequency.setValueAtTime(310, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.22);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      }
    } catch {}
  };

  const activeTabRef = React.useRef(activeTab);
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  // Detect whether running inside native Tauri desktop app or regular browser
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isNative = Boolean((window as any).electronAPI || (window as any).__TAURI__);
      setIsNativeApp(isNative);
      setIsCheckingNative(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];

    const loadImages = async () => {
      const entries = await Promise.all(
        screenshots
          .filter((s) => s.id && s.imageUrl)
          .map(async (s) => {
            try {
              const res = await fetch(s.imageUrl, { credentials: 'include', cache: 'no-store' });
              if (!res.ok) return [s.id, s.imageUrl] as const;
              const blob = await res.blob();
              if (!blob.type.startsWith('image/')) return [s.id, s.imageUrl] as const;
              const objectUrl = URL.createObjectURL(blob);
              objectUrls.push(objectUrl);
              return [s.id, objectUrl] as const;
            } catch {
              return [s.id, s.imageUrl] as const;
            }
          })
      );

      if (!cancelled) {
        setScreenshotImages(Object.fromEntries(entries));
      }
    };

    if (screenshots.length > 0) {
      loadImages();
    } else {
      setScreenshotImages({});
    }

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [screenshots]);

  // Updater UI is handled globally by TauriUpdateNotification

  useEffect(() => {
    if (authStatus === 'logged_in') {
      try {
        const cachedProjects = JSON.parse(localStorage.getItem('tracker_cached_projects') || 'null');
        if (Array.isArray(cachedProjects) && cachedProjects.length > 0) {
          setProjects(cachedProjects);
        }
      } catch {}
      fetch('/api/tracker/projects')
        .then((res) => res.json())
        .then((data) => {
          if (data?.success && Array.isArray(data.projects)) {
            setProjects(data.projects);
            try {
              localStorage.setItem('tracker_cached_projects', JSON.stringify(data.projects));
            } catch {}
          }
        })
        .catch(() => undefined);
    }
  }, [authStatus]);

  useEffect(() => {
    const updateQueuedCount = () => {
      try {
        const q = JSON.parse(localStorage.getItem('tracker_offline_queue') || '[]');
        setQueuedCount(Array.isArray(q) ? q.length : 0);
      } catch {
        setQueuedCount(0);
      }
    };
    updateQueuedCount();

    const handleOnline = () => { setIsOffline(false); syncOfflineQueue(); };
    const handleOffline = () => { setIsOffline(true); };
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setIsOffline(!navigator.onLine);
    
    if (navigator.onLine) syncOfflineQueue();

    // Occasional retry
    const syncInterval = setInterval(() => {
      updateQueuedCount();
      if (navigator.onLine) syncOfflineQueue();
    }, 15000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(syncInterval);
    };
  }, []);

  const syncOfflineQueue = async () => {
    if (syncing || !navigator.onLine) return;
    const queueStr = localStorage.getItem('tracker_offline_queue');
    if (!queueStr) {
      setQueuedCount(0);
      return;
    }
    
    let queue: any[] = [];
    try { queue = JSON.parse(queueStr); } catch (e) {}
    if (queue.length === 0) {
      setQueuedCount(0);
      return;
    }

    setSyncing(true);
    let remainingQueue = [...queue];

    for (const item of queue) {
      try {
        const response = await fetch(item.url, {
          method: item.method,
          headers: item.headers,
          credentials: 'include',
          body: JSON.stringify(item.body),
        });
        if (!response.ok) {
          // If permanent client error (e.g. 400 bad request, 404 not found, 401 unauth),
          // remove the poisoned item from queue so it doesn't block future syncs forever.
          if (response.status >= 400 && response.status < 500 && response.status !== 429) {
            console.warn(`Offline sync item rejected (${response.status}), dropping poisoned item:`, item.url);
            remainingQueue = remainingQueue.filter(q => q.id !== item.id);
            localStorage.setItem('tracker_offline_queue', JSON.stringify(remainingQueue));
            continue;
          }
          throw new Error(`API Error during sync: ${response.status}`);
        }
        
        remainingQueue = remainingQueue.filter(q => q.id !== item.id);
        localStorage.setItem('tracker_offline_queue', JSON.stringify(remainingQueue));
        setQueuedCount(remainingQueue.length);
      } catch (error) {
        console.error('Offline Sync failed for item, stopping sync batch.', error);
        break;
      }
    }
    setSyncing(false);
    setQueuedCount(remainingQueue.length);
  };

  const enqueueRequest = (url: string, method: string, body: any) => {
    let queue: any[] = [];
    try { queue = JSON.parse(localStorage.getItem('tracker_offline_queue') || '[]'); } catch(e) {}
    
    // If it's a screenshot, limit offline queued screenshots to latest 8 to preserve localStorage quota
    if (url.includes('/screenshot')) {
      const screenshotItems = queue.filter(q => q.url.includes('/screenshot'));
      if (screenshotItems.length >= 8) {
        const oldestScreenshotId = screenshotItems[0].id;
        queue = queue.filter(q => q.id !== oldestScreenshotId);
      }
    }

    queue.push({
      id: Date.now() + '_' + Math.random().toString(36).substring(2),
      url,
      method,
      headers: { 'Content-Type': 'application/json' },
      body,
    });

    try {
      localStorage.setItem('tracker_offline_queue', JSON.stringify(queue));
      setQueuedCount(queue.length);
    } catch (quotaError) {
      console.warn('LocalStorage quota reached, pruning older screenshots to save critical timer data...', quotaError);
      // Strip all screenshots from queue and keep timer and activity events
      queue = queue.filter(q => !q.url.includes('/screenshot'));
      try {
        localStorage.setItem('tracker_offline_queue', JSON.stringify(queue));
        setQueuedCount(queue.length);
      } catch (e) {
        console.error('Failed to write offline queue even after pruning', e);
      }
    }
  };

  const fetchWithOfflineQueue = async (url: string, method: string, body: any): Promise<any> => {
    if (navigator.onLine) {
      try {
        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(body),
        });
        if (!response.ok) {
          let errorMessage = 'API Error';
          try {
            const errorData = await response.json() as any;
            errorMessage = errorData?.error || errorMessage;
          } catch {}

          if (response.status >= 400 && response.status < 500 && response.status !== 429) {
            return { success: false, status: response.status, error: errorMessage };
          }

          throw new Error(errorMessage);
        }
        return await response.json() as any;
      } catch (error) {
        enqueueRequest(url, method, body);
        return { success: false, queued: true, error: error instanceof Error ? error.message : 'Network error' };
      }
    } else {
      enqueueRequest(url, method, body);
      return { success: false, queued: true };
    }
  };
  // ---------------------------

  const compressScreenshot = async (base64Image: string) => {
    if (!base64Image.startsWith('data:image')) return base64Image;

    return await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        // 1280px width keeps text, code & tabs crisp while reducing storage by ~65%
        const maxWidth = 1280;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(base64Image);
          return;
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Modern WebP format at 0.80 quality provides razor-sharp text
        // while reducing file size by 60-70% compared to JPEG (average ~40-55 KB)
        try {
          const webpData = canvas.toDataURL('image/webp', 0.70);
          if (webpData.startsWith('data:image/webp')) {
            resolve(webpData);
            return;
          }
        } catch {}

        // Fallback to optimized JPEG if canvas WebP export is not supported
        resolve(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.onerror = () => resolve(base64Image);
      img.src = base64Image;
    });
  };

  const hasRehydratedActiveEntryRef = React.useRef(false);
  const autoPauseNotifiedRef = React.useRef(false);
  const hasAutoStartedOnBootRef = React.useRef(false);
  const silentModeRef = React.useRef<boolean>(
    typeof window !== 'undefined' && localStorage.getItem('tracker_silent_mode') === 'true'
  );
  const timeEntryIdRef = React.useRef<string | null>(null);
  useEffect(() => {
    timeEntryIdRef.current = timeEntryId;
  }, [timeEntryId]);

  const applySummaryData = (data: any, options?: { isFromCache?: boolean }) => {
    if (!data) return;
    setSummaryData(data);
    if (!options?.isFromCache) {
      const isViewingToday = !selectedDate || selectedDate === getLocalDateStr(new Date());
      if (isViewingToday) {
        try {
          localStorage.setItem(
            'tracker_cached_summary',
            JSON.stringify({
              userId: realUserIdRef.current || null,
              date: getLocalDateStr(new Date()),
              tzOffset: new Date().getTimezoneOffset(),
              data: { ...data, activeTimeEntry: null },
            })
          );
        } catch {}
      }
    }
    if (typeof data.screenshotsEnabled === 'boolean') {
      setScreenshotsEnabled(data.screenshotsEnabled);
    }
    if (typeof data.captureIntervalMinutes === 'number') {
      setCaptureIntervalMinutes(data.captureIntervalMinutes);
    }
    if (typeof data.idleTimeoutMinutes === 'number') {
      setIdleLimit(data.idleTimeoutMinutes);
    }
    if (typeof data.silentMode === 'boolean') {
      silentModeRef.current = data.silentMode;
      try {
        localStorage.setItem('tracker_silent_mode', data.silentMode ? 'true' : 'false');
      } catch {}
      if (data.silentMode && typeof window !== 'undefined' && (window as any).__TAURI__?.core?.invoke) {
        (window as any).__TAURI__.core.invoke('hide_main_window').catch(() => {});
      }
    }

    // Rehydrate active time entry ONCE on initial load (never flip AUTO_PAUSED or manual STOPPED back to TRACKING)
    if (data.activeTimeEntry && !hasRehydratedActiveEntryRef.current && trackingStateRef.current !== 'AUTO_PAUSED') {
      hasRehydratedActiveEntryRef.current = true;
      const active = data.activeTimeEntry;
      setTimeEntryId(active.id);
      setTrackingState('TRACKING');
      trackingStateRef.current = 'TRACKING';

      const activeProj = active.projectId || data.activeProjectId;
      if (activeProj) {
        setSelectedProjectId(activeProj);
        selectedProjectIdRef.current = activeProj;
        try {
          localStorage.setItem('tracker_selected_project_id', activeProj);
        } catch {}
      }

      if (active.description) {
        setCurrentTaskMemo(active.description);
      }

      // If running in native desktop client, ensure background hooks are active
      if (typeof window !== 'undefined' && (window as any).electronAPI?.startTracking) {
        const isCapturing = data.screenshotsEnabled !== false;
        const dynamicInterval = data.captureIntervalMinutes || 5;
        (window as any).electronAPI.startTracking({
          userId: realUserIdRef.current,
          screenshotIntervalSeconds: isCapturing ? dynamicInterval * 60 : 0,
        });
      }
    }

    // Synchronize timer seconds without jumping backwards
    const isToday = !selectedDate || selectedDate === getLocalDateStr(new Date());
    if (isToday) {
      if (data.activeTimeEntry) {
        setSecondsElapsed((prev) => Math.max(prev, data.totalSecondsToday || 0));
        setActivitySeconds((prev) => Math.max(prev, Math.min(data.totalSecondsToday || 0, data.totalActivitySecondsToday || 0)));
        setIdleSeconds((prev) => Math.max(prev, data.totalIdleSecondsToday || 0));
      } else if (trackingStateRef.current === 'STOPPED') {
        setSecondsElapsed((prev) => prev === 0 ? (data.totalSecondsToday || 0) : prev);
        setActivitySeconds((prev) => prev === 0 ? Math.min(data.totalSecondsToday || 0, data.totalActivitySecondsToday || 0) : prev);
        setIdleSeconds((prev) => prev === 0 ? (data.totalIdleSecondsToday || 0) : prev);
      }
    }
  };

  // Fetch data when switching tabs or changing date
  useEffect(() => {
    const query = getTrackerQuery();
    if (activeTab === 'screenshots') {
      fetch(`/api/tracker/screenshots${query}&limit=300`, { cache: 'no-store' }).then(res => res.json()).then((data: any) => {
        if (data.screenshots) setScreenshots(data.screenshots);
      });
    } else if (activeTab === 'timesheet') {
      fetch(`/api/tracker/timesheets${query}`).then(res => res.json()).then((data: any) => {
        if (data.timeEntries) setTimesheets(data.timeEntries);
      });
    } else if (activeTab === 'summary') {
      fetch(`/api/tracker/summary${query}`, { cache: 'no-store' }).then(res => res.json()).then((data: any) => {
        if (data.success) {
          applySummaryData(data.data);
        }
      });
    }
  }, [activeTab, selectedDate]);

  // Initial load — hydrate cached summary immediately for instant startup (<50ms)
  // only if it matches today's local date, current timezone offset, and cached user
  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('tracker_cached_summary') || 'null');
      const cachedUser = JSON.parse(localStorage.getItem('tracker_cached_user') || 'null');
      const todayStr = getLocalDateStr(new Date());
      const currentTz = new Date().getTimezoneOffset();
      if (
        raw?.data &&
        raw.date === todayStr &&
        raw.tzOffset === currentTz &&
        (!cachedUser?.id || !raw.userId || raw.userId === cachedUser.id)
      ) {
        applySummaryData(raw.data, { isFromCache: true });
      }
    } catch {}
  }, []);

  const lastTickTime = React.useRef<number>(0);
  const trackingDayRef = React.useRef<number>(new Date().getDate());
  const rolloverInProgressRef = React.useRef(false);
  const isCurrentlyIdleRef = React.useRef(false);

  // Timer interval — runs during TRACKING (active) and AUTO_PAUSED (idle keep-alive).
  // Keeping the timer alive during AUTO_PAUSED ensures the local clock matches the
  // server-side wall-time of the open time entry, preventing a timer lag on resume.
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (trackingState === 'TRACKING' || trackingState === 'AUTO_PAUSED') {
      // Always reset the tick clock when the effect re-runs (state changed),
      // so diffSecs never spikes after a TRACKING ↔ AUTO_PAUSED transition.
      lastTickTime.current = Date.now();
      isCurrentlyIdleRef.current = false;
      if (trackingState === 'TRACKING') {
        trackingDayRef.current = new Date().getDate();
      }
      
      interval = setInterval(() => {
        const now = Date.now();
        
        // --- Midnight Auto-Rollover Logic ---
        if (new Date(now).getDate() !== trackingDayRef.current && !rolloverInProgressRef.current) {
          rolloverInProgressRef.current = true;
          void (async () => {
            try {
              await stopTrackingLogic(false);
              setSecondsElapsed(0);
              setActivitySeconds(0);
              setIdleSeconds(0);
              setLiveAppUsage({});
              setSummaryData(null);
              setSelectedDate(null);
              trackingDayRef.current = new Date().getDate();
              await startTrackingLogic(false);
              refreshData();
            } finally {
              rolloverInProgressRef.current = false;
            }
          })();
          return;
        }
        // ------------------------------------

        // Refresh live OS idle state each tick so active seconds increment green
        // Activity time immediately, and yellow Idle time only increments when truly idle (>=15s).
        if (trackingState === 'TRACKING') {
          if (typeof window !== 'undefined' && (window as any).electronAPI?.getSystemIdleTime) {
            (window as any).electronAPI.getSystemIdleTime()
              .then((secs: number) => {
                if (Number.isFinite(secs)) {
                  isCurrentlyIdleRef.current = secs >= 15;
                }
              })
              .catch(() => {});
          } else {
            const browserIdleSecs = Math.floor((now - lastBrowserActivityRef.current) / 1000);
            isCurrentlyIdleRef.current = browserIdleSecs >= 15;
          }
        }

        const diffSecs = Math.floor((now - lastTickTime.current) / 1000);
        if (diffSecs >= 1) {
          if (trackingState === 'TRACKING') {
            setSecondsElapsed((prev) => prev + diffSecs);
            if (isCurrentlyIdleRef.current) {
              setIdleSeconds((prev) => prev + diffSecs);
            } else {
              setActivitySeconds((prev) => prev + diffSecs);
            }
            const projKey = selectedProjectIdRef.current || '__none__';
            setProjectSecondsMap((prev) => ({
              ...prev,
              [projKey]: (prev[projKey] || 0) + diffSecs,
            }));
          }
          lastTickTime.current = lastTickTime.current + (diffSecs * 1000);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [trackingState]);



  // Activity Polling (approx every 30 seconds, using true time diff)
  useEffect(() => {
    let activityInterval: NodeJS.Timeout;
    if (trackingState === 'TRACKING') {
      let lastActivitySync = Date.now();
      activityInterval = setInterval(async () => {
        const now = Date.now();
        const diffSecs = Math.max(1, Math.round((now - lastActivitySync) / 1000));
        lastActivitySync = now;

        let keyCount = 0;
        let mouseCount = 0;
        let nativeApps: any[] = [];
        let systemIdleTimeSecs = diffSecs;

        if (typeof window !== 'undefined' && (window as any).electronAPI?.getActivityStats) {
          const stats = await (window as any).electronAPI.getActivityStats();
          keyCount = Number(stats.keystrokes) || 0;
          mouseCount = Number(stats.mouseClicks) || 0;
          if (stats?.currentApp) {
            setLiveFocusedApp({
              name: String(stats.currentApp),
              title: String(stats.currentTitle || ''),
            });
          }
          nativeApps = Array.isArray(stats.activeApps) ? stats.activeApps : [];
        }

        if (typeof window !== 'undefined' && (window as any).electronAPI?.getSystemIdleTime) {
          try {
            systemIdleTimeSecs = await (window as any).electronAPI.getSystemIdleTime();
          } catch {}
        } else {
          systemIdleTimeSecs = Math.floor((Date.now() - lastBrowserActivityRef.current) / 1000);
        }

        const hadKeyboard = keyCount > 0;
        const hadMouse = mouseCount >= 1;
        // System-wide OS idle < interval means the user moved/scrolled the mouse
        // or used keyboard on ANY monitor during this interval (not just clicks).
        const hadSystemInput = systemIdleTimeSecs < diffSecs;

        // Realistic activity % scoring for backend ActivityLog:
        // - Zero input (no keys, no clicks, no OS movement) => 0%
        // - Mouse movement/scroll only => 20%
        // - Active clicking/browsing/typing => 40% to 100% smoothly
        const hasAnyInput = hadKeyboard || hadMouse || hadSystemInput;
        let intervalScore = 0;
        if (hasAnyInput) {
          const normScale = 30 / Math.max(10, diffSecs);
          const normKeys = keyCount * normScale;
          const normClicks = mouseCount * normScale;
          const totalActions = normKeys + normClicks * 1.5;
          if (totalActions <= 0) {
            intervalScore = 20;
          } else {
            intervalScore = Math.min(100, Math.max(40, Math.round(35 + Math.min(65, totalActions * 1.3))));
          }
        }

        if (intervalScore > 0) {
          latestActivityScoreRef.current = intervalScore;
        }
        recentIntervalScoresRef.current.push(intervalScore);
        if (recentIntervalScoresRef.current.length > 30) {
          recentIntervalScoresRef.current.shift();
        }

        setRecentInputs({
          keys: keyCount,
          clicks: mouseCount,
        });

        if (nativeApps.length > 0) {
          setLiveAppUsage((previous) => {
            const next = { ...previous };
            nativeApps.forEach((app: { name?: string; duration?: number }) => {
              if (!app?.name || !Number.isFinite(app.duration)) return;
              next[app.name] = (next[app.name] || 0) + Math.max(0, Number(app.duration));
            });
            return next;
          });
        }
        
        // Send to DB every 10s for higher accuracy (less data lost on crash)
        if (realUserId) {
          await fetchWithOfflineQueue('/api/tracker/activity', 'POST', {
            userId: realUserId,
            productivityScore: intervalScore,
            activeApps: JSON.stringify(nativeApps),
            offlineCreatedAt: new Date().toISOString()
          });
          // Local counters update immediately. A full-day summary is much
          // heavier than an activity write, so refresh it at most once a minute.
          if (now - lastSummaryRefreshRef.current >= 60_000) {
            lastSummaryRefreshRef.current = now;
            fetch(`/api/tracker/summary${getTrackerQuery()}`, { cache: 'no-store' }).then(res => res.json()).then((data: any) => {
              if (data.success && data.data) {
                applySummaryData(data.data);
              }
            }).catch(() => undefined);
          }
        }
      }, 30000);
    }
    return () => clearInterval(activityInterval);
  }, [trackingState]);

  const trackingStateRef = React.useRef(trackingState);
  useEffect(() => {
    trackingStateRef.current = trackingState;
  }, [trackingState]);

  useEffect(() => {
    screenshotsEnabledRef.current = screenshotsEnabled;
  }, [screenshotsEnabled]);

  useEffect(() => {
    captureIntervalMinutesRef.current = captureIntervalMinutes;
  }, [captureIntervalMinutes]);

  useEffect(() => {
    secondsElapsedRef.current = secondsElapsed;
    activitySecondsRef.current = activitySeconds;
    const rawActive = Math.max(activitySeconds, summaryData?.totalActivitySecondsToday || 0);
    const displayActive = Math.min(secondsElapsed, rawActive);
    const activePct = secondsElapsed > 0 ? Math.min(100, Math.round((displayActive / secondsElapsed) * 100)) : 0;
    if (activePct > 0) {
      latestActivityScoreRef.current = activePct;
    }
  }, [secondsElapsed, activitySeconds, summaryData]);

  // Centralized screenshot persistence (used by both native Tauri and web browser capture)
  const saveScreenshotToDb = async (base64Image: string) => {
    try {
      if (trackingStateRef.current !== 'TRACKING') {
        console.log('Ignored screenshot because tracker is not active.');
        return;
      }

      // Check if company admin disabled screenshots for this account
      if (!screenshotsEnabledRef.current) {
        console.log('Ignored screenshot: screen capture disabled by company admin.');
        return;
      }

      // Idle / Away Time Duplicate Screenshot Skip (Storage Killer Prevention):
      if (typeof window !== 'undefined' && (window as any).electronAPI?.getSystemIdleTime) {
        try {
          const idleSecs = await (window as any).electronAPI.getSystemIdleTime();
          if (idleSecs >= 60) {
            console.log(`Skipped duplicate screenshot: user is away/idle (${idleSecs}s >= 60s). Saving disk storage.`);
            return;
          }
        } catch {}
      }
      
      let targetUid = realUserIdRef.current;
      if (!targetUid) {
        await loadSession();
        targetUid = realUserIdRef.current;
      }
      if (!targetUid) {
        try {
          const cached = JSON.parse(localStorage.getItem('tracker_cached_user') || '{}');
          if (cached?.id) targetUid = cached.id;
        } catch (e) {}
      }
      if (!targetUid) return;

      // Duplicate screen capture protection (drop identical payloads received within 4 seconds)
      const now = Date.now();
      recentScreenPayloadsRef.current = recentScreenPayloadsRef.current.filter((item) => now - item.time < 4000);
      const snippet = `${base64Image.length}_${base64Image.slice(0, 48)}_${base64Image.slice(-48)}`;
      if (recentScreenPayloadsRef.current.some((item) => item.snippet === snippet)) {
        console.warn('Duplicate screenshot rejected (already processed within last 4s).');
        return;
      }
      recentScreenPayloadsRef.current.push({ snippet, time: now });

      const imageUrl = await compressScreenshot(base64Image);
      
      // Calculate interval-specific activity score (averaging the 10s intervals since last capture)
      let currentScore = 0;
      if (recentIntervalScoresRef.current.length > 0) {
        const sum = recentIntervalScoresRef.current.reduce((a, b) => a + b, 0);
        currentScore = Math.round(sum / recentIntervalScoresRef.current.length);
      }
      if (currentScore <= 0 && latestActivityScoreRef.current > 0) {
        currentScore = latestActivityScoreRef.current;
      }
      // If still 0 (e.g. captured immediately upon tracking start), assign active baseline
      if (currentScore <= 0 && trackingStateRef.current === 'TRACKING') {
        currentScore = 70;
      }
      // Reset rolling window for next screenshot capture interval
      recentIntervalScoresRef.current = [];

      let saved = await fetchWithOfflineQueue('/api/tracker/screenshot', 'POST', {
        userId: targetUid,
        imageUrl,
        activityScore: currentScore,
        offlineCreatedAt: new Date().toISOString()
      });

      // Self-heal if server rejected because open timeEntry closed/desynced while tracker is still TRACKING
      if (!saved?.success && !saved?.queued && (saved?.rejected || saved?.status === 400) && trackingStateRef.current === 'TRACKING') {
        try {
          const ensureStart = await fetch('/api/tracker/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              userId: targetUid,
              projectId: selectedProjectIdRef.current || null,
            }),
          });
          const startJson = await ensureStart.json().catch(() => null);
          if (startJson?.timeEntry?.id) {
            setTimeEntryId(startJson.timeEntry.id);
          }
          saved = await fetchWithOfflineQueue('/api/tracker/screenshot', 'POST', {
            userId: targetUid,
            imageUrl,
            activityScore: currentScore,
            offlineCreatedAt: new Date().toISOString()
          });
        } catch (healErr) {
          console.warn('Auto-heal active session before screenshot retry failed:', healErr);
        }
      }

      if (saved?.success && saved.screenshot) {
        setScreenshots((prev) => {
          if (prev.some((item) => item.id === saved.screenshot.id)) return prev;
          return [saved.screenshot, ...prev].slice(0, 100);
        });
      } else if (saved?.queued) {
        setScreenshots((prev) => [
          {
            id: `local-${Date.now()}`,
            imageUrl,
            activityScore: currentScore,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ].slice(0, 100));
      } else {
        console.warn('Screenshot was not saved:', saved?.error || saved?.message || 'Rejected');
        return;
      }

      console.log('Screenshot saved to DB.');
      if (activeTabRef.current === 'screenshots') {
        refreshData();
      }
      if (Date.now() - lastScreenshotNotifyRef.current > 4000) {
        lastScreenshotNotifyRef.current = Date.now();
        notify('Screenshot Taken', 'A periodic screenshot has been captured.');
      }
    } catch (error) {
      console.error('Failed to save screenshot:', error);
    }
  };

  useEffect(() => {
    saveScreenshotToDbRef.current = saveScreenshotToDb;
  });

  // Screenshot listener for native Tauri with unlisten cleanup
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    if (typeof window !== 'undefined' && (window as any).electronAPI?.onScreenshot) {
      unlisten = (window as any).electronAPI.onScreenshot((base64Image: string) => {
        if (trackingStateRef.current !== 'TRACKING') return;
        saveScreenshotToDbRef.current?.(base64Image);
      });
    }
    return () => {
      if (typeof unlisten === 'function') {
        unlisten();
      }
    };
  }, []);

  // On-demand Live View streaming: only captures lightweight frames when a company admin is actively watching
  useEffect(() => {
    if (trackingState !== 'TRACKING') return;
    const uid = realUserIdRef.current || realUserId;
    if (!uid) return;

    let cancelled = false;
    let streaming = false;
    let inFlight = false;

    const getAuthHeaders = (): Record<string, string> => {
      const token =
        typeof window !== 'undefined'
          ? localStorage.getItem('tmc_desktop_auth_token') || ''
          : '';
      return token ? { Authorization: `Bearer ${token}` } : {};
    };

    const tick = async () => {
      if (cancelled || inFlight || trackingStateRef.current !== 'TRACKING') return;
      inFlight = true;
      try {
        if (!streaming) {
          const res = await fetch(`/api/tracker/live-frame?userId=${encodeURIComponent(uid)}`, {
            headers: getAuthHeaders(),
            credentials: 'include',
            cache: 'no-store',
          });
          if (!res.ok) return;
          const data = (await res.json()) as { active?: boolean };
          if (!data.active) return;
          streaming = true;
        }

        const tauriCore = (window as any).__TAURI__?.core;
        if (!tauriCore?.invoke) return;

        const frameBase64 = (await tauriCore.invoke('capture_live_frame')) as string | null;
        if (!frameBase64 || cancelled) return;

        const uploadRes = await fetch('/api/tracker/live-frame', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
          },
          credentials: 'include',
          body: JSON.stringify({
            userId: uid,
            imageBase64: frameBase64,
          }),
        });
        if (uploadRes.ok) {
          const uploadJson = (await uploadRes.json()) as { active?: boolean };
          if (uploadJson.active === false) {
            streaming = false;
          }
        }
      } catch {
        // Older desktop binary without capture_live_frame or transient network error
      } finally {
        inFlight = false;
      }
    };

    let timerId: ReturnType<typeof setTimeout> | null = null;
    const scheduleNext = () => {
      if (cancelled) return;
      timerId = setTimeout(async () => {
        await tick();
        scheduleNext();
      }, streaming ? 750 : 3500);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [trackingState, realUserId]);

  // Continuous 5-second dual-monitor screen recording loop (only when company has Screen Recording enabled)
  useEffect(() => {
    if (trackingState !== 'TRACKING') return;
    const uid = realUserIdRef.current;
    if (!uid) return;

    let cancelled = false;
    let enabled = false;
    let lastCheck = 0;
    let inFlight = false;

    const tick = async () => {
      if (cancelled || inFlight) return;
      const uid = realUserIdRef.current;
      if (!uid) return;
      inFlight = true;
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('tracker_auth_token') : null;
        const authHdrs: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
        const now = Date.now();
        if (now - lastCheck > 60_000) {
          lastCheck = now;
          const cfgRes = await fetch(`/api/tracker/recording-frame?userId=${encodeURIComponent(uid)}`, {
            headers: authHdrs,
            credentials: 'include',
            cache: 'no-store',
          });
          if (cfgRes.ok) {
            const cfg = (await cfgRes.json()) as { enabled?: boolean };
            enabled = Boolean(cfg.enabled);
          }
        }
        if (!enabled || cancelled) return;

        const tauriCore = (window as any).__TAURI__?.core;
        if (!tauriCore?.invoke) return;

        const frameBase64 = (await tauriCore.invoke('capture_live_frame')) as string | null;
        if (!frameBase64 || cancelled) return;

        await fetch('/api/tracker/recording-frame', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHdrs,
          },
          credentials: 'include',
          body: JSON.stringify({ userId: uid, frameBase64 }),
        });
      } catch {
        // ignore transient network errors
      } finally {
        inFlight = false;
      }
    };

    const intervalId = setInterval(() => {
      void tick();
    }, 1000);
    void tick();

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [trackingState, realUserId]);

  const notify = async (title: string, body: string) => {
    if (typeof window === 'undefined') return;
    if (silentModeRef.current) return;
    const win = window as any;
    if (win.electronAPI?.showNotification) {
      win.electronAPI.showNotification(title, body);
      return;
    }
    if (win.__TAURI__?.core) {
      try {
        await win.__TAURI__.core.invoke('show_notification', { title, body });
        return;
      } catch (e) {
        try {
          await win.__TAURI__.core.invoke('plugin:notification|notify', { options: { title, body } });
          return;
        } catch (e2) {}
      }
    }
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  };

  // Remind the user every 10 minutes if they started tracking today and then paused
  const hasTrackedTodayRef = React.useRef(false);
  useEffect(() => {
    if (trackingState === 'TRACKING') {
      hasTrackedTodayRef.current = true;
    }
  }, [trackingState]);

  useEffect(() => {
    if (!realUserId || trackingState === 'TRACKING' || !hasTrackedTodayRef.current) return;

    const REMINDER_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
    const timerId = setInterval(() => {
      if (trackingStateRef.current !== 'TRACKING' && hasTrackedTodayRef.current) {
        void notify(
          '⏸️ Tracker is Paused',
          'Your TrackMyCursor timer is currently paused. Click Resume in the app when you are back at work!'
        );
      }
    }, REMINDER_INTERVAL_MS);

    return () => clearInterval(timerId);
  }, [trackingState, realUserId]);

  // Feature 1 (All users): Auto-start tracking automatically on desktop app launch / computer startup
  useEffect(() => {
    // If already logged in with Silent Mode cached from previous session, hide immediately on boot to avoid window flash
    if (typeof window !== 'undefined') {
      const win = window as any;
      if (
        win?.__TAURI__?.core?.invoke &&
        localStorage.getItem('tracker_silent_mode') === 'true' &&
        localStorage.getItem('tracker_cached_user')
      ) {
        win.__TAURI__.core.invoke('hide_main_window').catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    if (authStatus !== 'logged_in' || !realUserId || hasAutoStartedOnBootRef.current) return;
    const win = typeof window !== 'undefined' ? (window as any) : null;
    if (!win?.__TAURI__ && !win?.electronAPI) return;

    const timer = setTimeout(() => {
      if (hasAutoStartedOnBootRef.current) return;
      hasAutoStartedOnBootRef.current = true;
      if (trackingStateRef.current === 'STOPPED' && !isStartingRef.current) {
        void startTrackingLogic(false);
      }
      if (silentModeRef.current && win?.__TAURI__?.core?.invoke) {
        win.__TAURI__.core.invoke('hide_main_window').catch(() => {});
      }
    }, 1800);

    return () => clearTimeout(timer);
  }, [authStatus, realUserId]);

  // Feature 1 (All users): Stop tracking cleanly when computer shuts down or app exits
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleShutdown = () => {
      if (trackingStateRef.current === 'TRACKING' && timeEntryIdRef.current) {
        const payload = JSON.stringify({
          timeEntryId: timeEntryIdRef.current,
          offlineEndTime: new Date().toISOString(),
        });
        try {
          const token = localStorage.getItem('tracker_auth_token');
          fetch('/api/tracker/stop', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            credentials: 'include',
            body: payload,
            keepalive: true,
          }).catch(() => {});
        } catch {}
      }
    };
    window.addEventListener('beforeunload', handleShutdown);
    window.addEventListener('pagehide', handleShutdown);
    return () => {
      window.removeEventListener('beforeunload', handleShutdown);
      window.removeEventListener('pagehide', handleShutdown);
    };
  }, []);

  // Sync live timer to macOS Menu Bar title & Windows/Linux System Tray tooltip
  useEffect(() => {
    const tauriCore = (window as any).__TAURI__?.core;
    if (!tauriCore?.invoke) return;
    const isTrackingNow = trackingState === 'TRACKING';
    const timerText = silentModeRef.current ? '' : formatTime(secondsElapsed);
    tauriCore.invoke('update_tray_timer', { isTracking: isTrackingNow, timerText }).catch(() => {});
  }, [trackingState, secondsElapsed]);

  const getLocalDateStr = (date = new Date()) => {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  };

  const getTrackerQuery = () => {
    const params = new URLSearchParams({
      date: selectedDate || getLocalDateStr(),
      tzOffset: String(new Date().getTimezoneOffset()),
    });
    return `?${params.toString()}`;
  };

  // Keep ref in sync with selectedProjectId and hydrate per-project seconds from summaryData
  useEffect(() => {
    selectedProjectIdRef.current = selectedProjectId;
  }, [selectedProjectId]);

  useEffect(() => {
    if (summaryData?.projectSeconds) {
      setProjectSecondsMap((prev) => {
        const isViewingToday = !selectedDate || selectedDate === getLocalDateStr(new Date());
        if (!isViewingToday || trackingStateRef.current !== 'TRACKING') {
          return { ...summaryData.projectSeconds };
        }
        // While tracking today, keep whichever is higher so live ticks never jump backwards
        const merged: Record<string, number> = { ...summaryData.projectSeconds };
        const activeKey = selectedProjectIdRef.current || '__none__';
        if ((prev[activeKey] || 0) > (merged[activeKey] || 0)) {
          merged[activeKey] = prev[activeKey];
        }
        return merged;
      });
    }
    if (summaryData?.activeProjectId && !selectedProjectIdRef.current) {
      selectedProjectIdRef.current = summaryData.activeProjectId;
      setSelectedProjectId(summaryData.activeProjectId);
    }
  }, [summaryData, selectedDate]);

  const refreshData = () => {
    const query = getTrackerQuery();
    fetch('/api/tracker/projects', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: any) => {
        if (data?.success && Array.isArray(data.projects)) {
          setProjects(data.projects);
        }
      })
      .catch(() => undefined);
    fetch(`/api/tracker/screenshots${query}&limit=100`, { cache: 'no-store' }).then(res => res.json()).then((data: any) => {
      if (data.screenshots) setScreenshots(data.screenshots);
    });
    fetch(`/api/tracker/timesheets${query}`).then(res => res.json()).then((data: any) => {
      if (data.timeEntries) setTimesheets(data.timeEntries);
    });
    fetch(`/api/tracker/summary${query}`, { cache: 'no-store' }).then(res => res.json()).then((data: any) => {
      if (data.success) {
        applySummaryData(data.data);
      }
    });
  };

  const handleUpdateTaskMemo = async (newMemo: string) => {
    if (!timeEntryId) return;
    try {
      await fetchWithOfflineQueue('/api/tracker/entry/update', 'POST', {
        timeEntryId,
        description: newMemo?.trim() || '',
      });
    } catch (e) {
      console.error('Failed to update memo:', e);
    }
  };

  const handleProjectSwitch = async (newProj: string | null, autoStart = false) => {
    const prevProj = selectedProjectIdRef.current;
    selectedProjectIdRef.current = newProj;
    setSelectedProjectId(newProj);
    try {
      if (newProj) {
        localStorage.setItem('tracker_selected_project_id', newProj);
      } else {
        localStorage.removeItem('tracker_selected_project_id');
      }
    } catch {}

    if (trackingStateRef.current === 'TRACKING') {
      if (prevProj !== newProj) {
        await stopTrackingLogic(false);
        setTimeout(() => startTrackingLogic(false, newProj), 200);
      }
    } else if (autoStart) {
      await startTrackingLogic(false, newProj);
    }
  };



  const isStartingRef = React.useRef(false);

  const startTrackingLogic = async (isResume = false, overrideProjectId?: string | null) => {
    if (!realUserId) return; // Prevent starting without user
    hasRehydratedActiveEntryRef.current = true;
    autoPauseNotifiedRef.current = false;

    const targetProjectId =
      overrideProjectId !== undefined ? overrideProjectId : selectedProjectIdRef.current;

    // Auto-resume: reuse the same open time entry instead of creating a new one.
    // This prevents gaps in the timesheet from short idle breaks.
    if (isResume && timeEntryId) {
      setTrackingState('TRACKING');
      trackingStateRef.current = 'TRACKING';
      if (typeof window !== 'undefined' && (window as any).electronAPI) {
        const isCapturing = screenshotsEnabledRef.current;
        const freqSecs = (captureIntervalMinutesRef.current || 5) * 60;
        (window as any).electronAPI.startTracking({
          userId: realUserId,
          screenshotIntervalSeconds: isCapturing ? freqSecs : 0,
        });
      }
      notify('Time Tracker Resumed', 'Activity detected. Continuing your session.');
      return;
    }

    if (isStartingRef.current) return;
    isStartingRef.current = true;

    const generatedTimeEntryId = 'c' + Date.now().toString(36) + Math.random().toString(36).substring(2);
    const prevCaptureInterval = captureIntervalMinutesRef.current || 5;
    const prevScreenshotsEnabled = screenshotsEnabledRef.current;

    // Optimistic instant start — update UI and native hooks immediately with 0ms lag
    setTimeEntryId(generatedTimeEntryId);
    setTrackingState('TRACKING');
    trackingStateRef.current = 'TRACKING';
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
      const freqSecs = prevCaptureInterval * 60;
      (window as any).electronAPI.startTracking({
        userId: realUserId,
        screenshotIntervalSeconds: prevScreenshotsEnabled ? freqSecs : 0,
      });
    }
    notify(
      navigator.onLine ? 'Time Tracker Started' : 'Time Tracker Started Offline',
      navigator.onLine
        ? (isResume ? 'Welcome back! Resuming timer.' : 'Timer has been started manually.')
        : 'Time will sync when the server connection is back.'
    );

    try {
      const data = await fetchWithOfflineQueue('/api/tracker/start', 'POST', {
        userId: realUserIdRef.current || realUserId, 
        projectId: targetProjectId || null,
        description: currentTaskMemo?.trim() || null,
        timeEntryId: generatedTimeEntryId,
        offlineStartTime: new Date().toISOString()
      });

      // If the user already clicked Stop while /api/tracker/start was in flight,
      // immediately close the newly created server session so no orphan remains.
      if (trackingStateRef.current !== 'TRACKING') {
        if (data?.success) {
          fetchWithOfflineQueue('/api/tracker/stop', 'POST', {
            timeEntryId: generatedTimeEntryId,
            offlineEndTime: new Date().toISOString(),
          }).catch(() => undefined);
        }
        return;
      }
      
      if (data?.status === 401 || data?.status === 403) {
        setTrackingState('STOPPED');
        trackingStateRef.current = 'STOPPED';
        setTimeEntryId(null);
        if (typeof window !== 'undefined' && (window as any).electronAPI) {
          (window as any).electronAPI.stopTracking();
        }
        setAuthStatus('logged_out');
        setLoginError(
          data?.error
            ? `${data.error} (${data.status})`
            : `Please sign in again before starting the tracker. (${data.status})`
        );
        try {
          localStorage.removeItem('tracker_cached_user');
        } catch {}
        notify('Tracker Not Started', data?.error || 'Please sign in again so time can sync to the server.');
        return;
      }

      if (data && (data.success || data.queued)) {
        const nextScreenshotsEnabled =
          typeof data.screenshotsEnabled === 'boolean' ? data.screenshotsEnabled : prevScreenshotsEnabled;
        const nextInterval =
          typeof data.captureIntervalMinutes === 'number' ? data.captureIntervalMinutes : prevCaptureInterval;

        if (typeof data.screenshotsEnabled === 'boolean') {
          setScreenshotsEnabled(data.screenshotsEnabled);
        }
        if (typeof data.captureIntervalMinutes === 'number') {
          setCaptureIntervalMinutes(data.captureIntervalMinutes);
        }
        if (
          typeof window !== 'undefined' &&
          (window as any).electronAPI &&
          (nextScreenshotsEnabled !== prevScreenshotsEnabled || nextInterval !== prevCaptureInterval)
        ) {
          const isCapturing = data.screenshotsEnabled !== false && (data as any).enableScreenshots !== false && (data as any).screenshotFrequency !== 0;
          const dynamicInterval = data.captureIntervalMinutes || (data as any).screenshotFrequency || prevCaptureInterval;
          (window as any).electronAPI.startTracking({
            userId: realUserId,
            screenshotIntervalSeconds: isCapturing ? dynamicInterval * 60 : 0,
          });
        }

        if (typeof data.idleTimeoutMinutes === 'number') {
          setIdleLimit(data.idleTimeoutMinutes);
        }
        refreshData();
      } else {
        setTrackingState('STOPPED');
        trackingStateRef.current = 'STOPPED';
        setTimeEntryId(null);
        if (typeof window !== 'undefined' && (window as any).electronAPI) {
          (window as any).electronAPI.stopTracking();
        }
        notify('Tracker Not Started', data?.error || 'Could not start server time entry.');
      }
    } catch (error) {
      console.error('Failed to start tracking API:', error);
      if (trackingStateRef.current === 'TRACKING') {
        setTrackingState('STOPPED');
        trackingStateRef.current = 'STOPPED';
        setTimeEntryId(null);
        if (typeof window !== 'undefined' && (window as any).electronAPI) {
          (window as any).electronAPI.stopTracking();
        }
        notify('Tracker Not Started', 'Could not start server time entry.');
      }
    } finally {
      isStartingRef.current = false;
    }
  };

  const stopTrackingLogic = async (isAutoPause = false, idleSecondsToDeduct = 0) => {
    // Prevent duplicate auto-pause executions or duplicate notifications while hidden/throttled
    if (isAutoPause && (trackingStateRef.current !== 'TRACKING' || autoPauseNotifiedRef.current)) {
      return;
    }
    if (!isAutoPause && trackingStateRef.current === 'STOPPED') {
      return;
    }
    if (isAutoPause) {
      autoPauseNotifiedRef.current = true;
    }
    hasRehydratedActiveEntryRef.current = true;
    const nextState = isAutoPause ? 'AUTO_PAUSED' : 'STOPPED';
    setTrackingState(nextState);
    trackingStateRef.current = nextState;
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
      (window as any).electronAPI.stopTracking();
    }

    if (!isAutoPause) {
      setLiveFocusedApp({ name: '', title: '' });
      setRecentInputs({ keys: 0, clicks: 0 });
    }

    // Retrospective idle deduction: deduct the unworked idle seconds from live counters!
    if (isAutoPause && idleSecondsToDeduct > 0) {
      setSecondsElapsed((prev) => Math.max(0, prev - idleSecondsToDeduct));
      setIdleSeconds((prev) => Math.max(0, prev - idleSecondsToDeduct));

      const currentProjKey = selectedProjectIdRef.current || '__none__';
      setProjectSecondsMap((prev) => ({
        ...prev,
        [currentProjKey]: Math.max(0, (prev[currentProjKey] || 0) - idleSecondsToDeduct),
      }));

      // Remove any screenshots taken during the inactive idle absence window
      const cutoffTime = Date.now() - (idleSecondsToDeduct * 1000);
      setScreenshots((prev) => prev.filter((s) => new Date(s.createdAt).getTime() <= cutoffTime));
    }

    notify(
      isAutoPause ? 'Time Tracker Auto-Paused' : 'Time Tracker Stopped',
      isAutoPause
        ? `Inactivity detected (${Math.round(idleSecondsToDeduct / 60)}m idle time was deducted).`
        : 'Timer has been stopped manually.'
    );

    // For auto-pause, keep the server entry OPEN so the session continues
    // seamlessly when the user returns — no gap in the timesheet.
    if (!isAutoPause && timeEntryId) {
      try {
        await fetchWithOfflineQueue('/api/tracker/stop', 'POST', { 
          timeEntryId,
          offlineEndTime: new Date().toISOString()
        });
        setTimeEntryId(null);
        refreshData();
      } catch (error) {
        console.error('Failed to stop tracking API:', error);
      }
    }
  };

  const toggleManualTracking = async () => {
    if (trackingState === 'STOPPED' || trackingState === 'AUTO_PAUSED') {
      await startTrackingLogic(false);
    } else {
      await stopTrackingLogic(false);
    }
  };

  // Idle check & Automatic Auto-Pause / Auto-Resume logic
  useEffect(() => {
    let checkingIdle = false;

    const idleCheckInterval = setInterval(async () => {
      if (checkingIdle) return;
      checkingIdle = true;
      try {
        let systemIdleTimeSecs = 0;
        if (typeof window !== 'undefined' && (window as any).electronAPI?.getSystemIdleTime) {
          try {
            systemIdleTimeSecs = await (window as any).electronAPI.getSystemIdleTime();
          } catch {
            systemIdleTimeSecs = Math.floor((Date.now() - lastBrowserActivityRef.current) / 1000);
          }
        } else {
          systemIdleTimeSecs = Math.floor((Date.now() - lastBrowserActivityRef.current) / 1000);
        }

        // AUTO PAUSE: Inactivity reached company idleLimit (check live ref so hidden windows never loop!)
        if (trackingStateRef.current === 'TRACKING' && idleLimit > 0 && !autoPauseNotifiedRef.current) {
          if (systemIdleTimeSecs >= (idleLimit * 60)) {
            console.log(`Idle limit reached (${idleLimit}m). Auto-pausing tracker and deducting idle time.`);
            const idleStartTimeMs = Date.now() - (idleLimit * 60 * 1000);
            idleStartedAtRef.current = idleStartTimeMs;
            playChime('pause');
            await stopTrackingLogic(true, idleLimit * 60);

            // Proactively prune idle screenshots and truncate session on server
            if (realUserIdRef.current) {
              const purgedEntryId = timeEntryId;
              setTimeEntryId(null);
              fetchWithOfflineQueue('/api/tracker/idle-purge', 'POST', {
                userId: realUserIdRef.current,
                timeEntryId: purgedEntryId,
                idleStartedAt: new Date(idleStartTimeMs).toISOString(),
              }).catch((e) => console.error('Error auto-purging idle time:', e));
            }
          }
        } else if (trackingStateRef.current === 'AUTO_PAUSED') {
          // AUTO RESUME: Activity detected on laptop! Automatically resume without any prompt!
          if (systemIdleTimeSecs < 2 && !isStartingRef.current) {
            console.log('Activity detected on laptop! Auto-resuming tracking immediately.');
            playChime('resume');
            await startTrackingLogic(true);
          }
        }
      } finally {
        checkingIdle = false;
      }
    }, 1500); // Check every 1.5 seconds for instant responsiveness

    return () => clearInterval(idleCheckInterval);
  }, [trackingState, idleLimit, timeEntryId]);



  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftState, setScrollLeftState] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const onMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setStartX(e.pageX - (scrollRef.current?.offsetLeft || 0));
    setScrollLeftState(scrollRef.current?.scrollLeft || 0);
  };

  const onMouseLeave = () => setIsDragging(false);
  const onMouseUp = () => setIsDragging(false);
  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    e.preventDefault();
    const x = e.pageX - (scrollRef.current?.offsetLeft || 0);
    const walk = (x - startX) * 1.5;
    if (scrollRef.current) scrollRef.current.scrollLeft = scrollLeftState - walk;
  };

  // Center the active date on load and when summaryData arrives
  useEffect(() => {
    if (scrollRef.current) {
      // Use setTimeout to ensure the DOM has updated with the new items
      setTimeout(() => {
        if (!scrollRef.current) return;
        const activeElement = scrollRef.current.querySelector(`.${styles.dayCardActive}`) as HTMLElement;
        if (activeElement) {
          const containerCenter = scrollRef.current.clientWidth / 2;
          const itemCenter = activeElement.offsetLeft + activeElement.clientWidth / 2;
          scrollRef.current.scrollLeft = itemCenter - containerCenter;
        }
      }, 50);
    }
  }, [summaryData]);

  // Close menu if clicked outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (isMenuOpen && !(e.target as Element).closest('.menu-container')) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMenuOpen]);

  const isTodaySelected = !selectedDate || selectedDate === getLocalDateStr(new Date());
  const displayTotalSeconds = isTodaySelected ? secondsElapsed : (summaryData?.totalSecondsToday || 0);
  const displayActivitySeconds = isTodaySelected ? activitySeconds : (summaryData?.totalActivitySecondsToday || 0);
  const displayIdleSeconds = isTodaySelected ? idleSeconds : (summaryData?.totalIdleSecondsToday || 0);
  const liveAppTotal = Object.values(liveAppUsage).reduce((total, seconds) => total + seconds, 0);
  const liveTopApps = Object.entries(liveAppUsage)
    .map(([fullName, seconds], index) => {
      const colors = ['#3b82f6', '#22c55e', '#eab308', '#a855f7', '#ec4899'];
      const color = colors[index % colors.length];
      return {
        name: fullName.substring(0, 2).toUpperCase(),
        fullName,
        color: `${color}33`,
        textColor: color,
        percent: liveAppTotal > 0 ? Math.round((seconds / liveAppTotal) * 100) : 0,
      };
    })
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 5);
  const displayTopApps = summaryData?.topApps?.length ? summaryData.topApps : liveTopApps;
  const isMacClient = typeof window !== 'undefined' && (window as any).electronAPI?.platform === 'darwin';

  // Checking native environment
  if (isCheckingNative) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: '#0a0a0a' }}>
        <div style={{ color: '#64748b', fontSize: '14px' }}>Loading TrackMyCursor...</div>
      </div>
    );
  }

  // BROWSER ACCESS BLOCKED: Tracking is exclusively available via the Desktop App
  if (!isNativeApp) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#0a0d14',
        color: '#f8fafc',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}>
        <div style={{
          maxWidth: '540px',
          width: '100%',
          backgroundColor: '#0f172a',
          border: '1px solid #1e293b',
          borderRadius: '20px',
          padding: '2.5rem 2rem',
          textAlign: 'center',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        }}>
          <div style={{
            width: '68px',
            height: '68px',
            margin: '0 auto 1.5rem',
            borderRadius: '16px',
            backgroundColor: 'rgba(37, 99, 235, 0.15)',
            border: '1px solid rgba(37, 99, 235, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '34px'
          }}>
            💻
          </div>

          <h1 style={{ fontSize: '1.45rem', fontWeight: 800, margin: '0 0 0.5rem', color: '#ffffff' }}>
            Desktop Application Required
          </h1>
          <p style={{ fontSize: '0.88rem', color: '#94a3b8', lineHeight: 1.6, margin: '0 0 2rem' }}>
            To guarantee multi-monitor capture, stealth background screenshots, and active software tracking, browser-based tracking has been disabled.
            <br /><br />
            Please download and run the official <strong>TrackMyCursor Desktop App</strong> on your computer.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '2rem' }}>
            <a
              href="/TrackMyCursor-setup.exe"
              download="TrackMyCursor-setup.exe"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.6rem',
                padding: '0.95rem 1.25rem',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                borderRadius: '12px',
                fontWeight: 700,
                fontSize: '0.95rem',
                textDecoration: 'none',
                boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)',
                transition: 'all 0.15s ease'
              }}
            >
              <span>🪟</span> Download for Windows (.EXE)
            </a>

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <a
                href="/TrackMyCursor.dmg"
                download="TrackMyCursor.dmg"
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.15rem',
                  padding: '0.65rem 0.75rem',
                  backgroundColor: '#1e293b',
                  color: '#f8fafc',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  textDecoration: 'none',
                  border: '1px solid #334155',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span>🍏</span> macOS (.DMG)
                </div>
                <span style={{ fontSize: '0.66rem', color: '#34d399' }}>Apple Silicon • Ready</span>
              </a>
              <div
                title="Linux native .AppImage installer is coming soon"
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.15rem',
                  padding: '0.65rem 0.75rem',
                  backgroundColor: '#1e293b',
                  color: '#94a3b8',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  border: '1px solid #334155',
                  opacity: 0.85,
                  cursor: 'not-allowed',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#cbd5e1' }}>
                  <span>🐧</span> Linux (.AppImage)
                </div>
                <span style={{ fontSize: '0.66rem', color: '#64748b' }}>Coming Soon</span>
              </div>
            </div>
          </div>

          <div style={{ borderTop: '1px solid #1e293b', paddingTop: '1.25rem' }}>
            <a
              href="/dashboard"
              style={{
                color: '#60a5fa',
                fontSize: '0.85rem',
                fontWeight: 600,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              ← Back to Employee Dashboard
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Show loading screen while checking session
  if (authStatus === 'checking') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: '#0a0a0a' }}>
        <div style={{ color: '#64748b', fontSize: '14px' }}>Loading...</div>
      </div>
    );
  }

  // Show login screen if not logged in
  if (authStatus === 'logged_out') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: '#0a0a0a', fontFamily: 'var(--font-outfit), Outfit, system-ui, sans-serif' }}>
        <div style={{ backgroundColor: '#171717', borderRadius: '16px', padding: '1.75rem 2rem', width: '340px', maxWidth: '90vw', border: '1px solid #262626', boxShadow: '0 12px 32px rgba(0,0,0,0.5)' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
            <img src="/images/trackmycursor-logo-light.png" alt="TrackMyCursor" style={{ height: '32px', width: 'auto', maxWidth: '200px', objectFit: 'contain', margin: '0 auto 0.5rem', display: 'block' }} />
            <h2 style={{ color: '#fff', fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>Welcome back</h2>
            <p style={{ color: '#888', fontSize: '0.8rem', marginTop: '0.2rem' }}>Sign in to start tracking</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <input
              type="email"
              placeholder="Email address"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              style={{ padding: '0.65rem 0.875rem', backgroundColor: '#222', border: '1px solid #333', borderRadius: '8px', color: '#fff', fontSize: '0.875rem', outline: 'none' }}
            />
            <input
              type="password"
              placeholder="Password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              style={{ padding: '0.65rem 0.875rem', backgroundColor: '#222', border: '1px solid #333', borderRadius: '8px', color: '#fff', fontSize: '0.875rem', outline: 'none' }}
            />
            {loginError && <div style={{ color: '#ef4444', fontSize: '0.8rem', textAlign: 'center' }}>{loginError}</div>}
            <button
              onClick={handleLogin}
              disabled={loginLoading}
              style={{ padding: '0.75rem', backgroundColor: '#14b268', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '0.875rem', cursor: loginLoading ? 'not-allowed' : 'pointer', opacity: loginLoading ? 0.7 : 1, transition: 'background-color 0.2s' }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#109858'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#14b268'}
            >
              {loginLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.appContainer}>
      {/* TOP HEADER (Drag Region) */}
      <div className={styles.dragRegion}>
        {/* Left: Avatar + Timer + Start/Stop */}
        <div className={styles.headerLeft}>
          <div className="menu-container" style={{ position: 'relative', flexShrink: 0 }}>
            <div 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              style={{ 
                width: '30px', height: '30px', borderRadius: '50%', backgroundColor: '#14b268', color: '#fff', 
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700,
                cursor: 'pointer', WebkitAppRegion: 'no-drag', transition: 'background-color 0.2s', overflow: 'hidden'
              } as any}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#109858'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#14b268'}
            >
              {summaryData?.avatarUrl ? (
                <img src={summaryData.avatarUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                (userProfile?.name || userProfile?.email || 'A').substring(0, 1).toUpperCase()
              )}
            </div>
            
            {isMenuOpen && (
              <div style={{
                position: 'absolute', top: '100%', left: '0', marginTop: '8px', 
                backgroundColor: '#171717', border: '1px solid #333', borderRadius: '10px',
                boxShadow: '0 12px 28px rgba(0, 0, 0, 0.75)', width: '220px',
                display: 'flex', flexDirection: 'column', overflow: 'hidden',
                WebkitAppRegion: 'no-drag', zIndex: 99999
              } as any}>
                {/* User Profile Header */}
                <div style={{
                  padding: '12px 14px',
                  borderBottom: '1px solid #2a2a2a',
                  backgroundColor: '#1f1f1f',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px'
                }}>
                  {summaryData?.avatarUrl ? (
                    <img src={summaryData.avatarUrl} alt="Avatar" style={{ width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                  ) : (
                    <div style={{
                      width: '34px', height: '34px', borderRadius: '50%',
                      backgroundColor: '#14b268', color: '#ffffff',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, fontSize: '14px', flexShrink: 0
                    }}>
                      {(userProfile?.name || userProfile?.email || 'A').substring(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{
                      color: '#ffffff',
                      fontSize: '13px',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden'
                    }}>
                      {userProfile?.name || 'User'}
                    </div>
                    <div style={{
                      color: '#a3a3a3',
                      fontSize: '11px',
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden'
                    }}>
                      {userProfile?.email || ''}
                    </div>
                  </div>
                </div>

                <a href="/dashboard" style={{
                  padding: '10px 14px', color: '#e5e5e5', fontSize: '13px', textDecoration: 'none',
                  borderBottom: '1px solid #262626', transition: 'background-color 0.15s', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '8px'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#262626'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                onClick={async (event) => {
                  event.preventDefault();
                  setIsMenuOpen(false);
                  const dashboardUrl = new URL('/dashboard', window.location.origin).toString();
                  const w = window as unknown as {
                    __TAURI_INTERNALS__?: { invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown> };
                    __TAURI__?: { core?: { invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown> } };
                  };
                  const tauriInvoke = w.__TAURI_INTERNALS__?.invoke || w.__TAURI__?.core?.invoke;
                  if (tauriInvoke) {
                    try {
                      await tauriInvoke('open_browser', { url: dashboardUrl });
                      return;
                    } catch {
                      // fallback below
                    }
                  }
                  window.open(dashboardUrl, '_blank', 'noopener,noreferrer');
                }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#14b268" strokeWidth="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
                  Go to dashboard
                </a>
                
                <button
                  onClick={async () => {
                    await fetch('/api/auth/logout', { method: 'POST' });
                    try { localStorage.removeItem('tracker_cached_user'); } catch {}
                    window.location.href = '/desktop';
                  }}
                  style={{
                    padding: '10px 14px', color: '#ef4444', fontSize: '13px', textDecoration: 'none',
                    background: 'transparent', border: 'none', width: '100%',
                    transition: 'background-color 0.15s', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: '8px'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#262626'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Center: Timer & Controls */}
        <div className={styles.timerCenter}>
          <div className={styles.timeValue}>{formatTime(secondsElapsed)}</div>
          <div className={styles.timerControls}>
            <button className={styles.controlBtn} onClick={toggleManualTracking} title={trackingState === 'TRACKING' ? 'Pause' : 'Start'}>
              {trackingState === 'TRACKING' ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
              )}
            </button>
            <button className={`${styles.controlBtn} ${styles.controlBtnStop}`} onClick={() => trackingState === 'TRACKING' && toggleManualTracking()} title="Stop">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12"></rect></svg>
            </button>
          </div>
        </div>
      </div>

      {/* DEMO ACCOUNT NOTICE BANNER */}
      {['trackmycursor@gmail.com', 'empoylee@trackmycursor.com'].includes(
        (userProfile?.email || '').trim().toLowerCase()
      ) && (
        <div
          style={{
            background: 'linear-gradient(90deg, #064e3b 0%, #065f46 100%)',
            borderBottom: '1px solid rgba(16, 185, 129, 0.35)',
            padding: '7px 1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '11.5px',
            color: '#d1fae5',
            lineHeight: 1.4,
          }}
        >
          <span
            style={{
              display: 'inline-block',
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: '#34d399',
              flexShrink: 0,
            }}
          />
          <span>
            <strong style={{ color: '#ffffff' }}>Demo Account:</strong> Your tracked time &amp; screenshots sync live to the Company &amp; Employee panels and reset automatically every day. Real accounts keep all data permanently.
          </span>
        </div>
      )}

      {/* AUTO-PAUSED ALERT BANNER */}
      {trackingState === 'AUTO_PAUSED' && (
        <div style={{
          backgroundColor: '#451a03',
          borderBottom: '1px solid #78350f',
          padding: '8px 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: '#fef3c7',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b', boxShadow: '0 0 6px #f59e0b' }}></span>
            <span>
              <strong>Auto-Paused:</strong> Inactive for {idleLimit || 5}+ minutes. Move mouse or press any key to resume tracking.
            </span>
          </div>
          <button
            onClick={() => startTrackingLogic(true)}
            style={{
              backgroundColor: '#f59e0b',
              color: '#000',
              border: 'none',
              borderRadius: '4px',
              padding: '3px 10px',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Resume
          </button>
        </div>
      )}

      {/* SUBHEADER: DATE, TIME LOGGED & LIVE FOCUSED APP */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 1.5rem', fontSize: '12px', color: '#a3a3a3', borderBottom: '1px solid #1a1a1a' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div>
            {(() => {
              const d = selectedDate ? new Date(selectedDate) : new Date();
              return d.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });
            })()}
            <span style={{ margin: '0 8px', color: '#525252' }}>|</span>
            <span style={{ color: '#fff', fontWeight: 600 }}>{formatTime(displayTotalSeconds)}</span>
          </div>

          {/* Live Focused App & Input Activity Badge */}
          {trackingState === 'TRACKING' && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: '#052e16',
              border: '1px solid #14532d',
              borderRadius: '999px',
              padding: '2px 8px',
              color: '#86efac',
              fontSize: '11px',
              maxWidth: '320px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
            title={liveFocusedApp.title ? `${liveFocusedApp.name}: ${liveFocusedApp.title}` : (liveFocusedApp.name || 'Tracking active')}
            >
              <span style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#22c55e',
                boxShadow: '0 0 6px #22c55e',
                flexShrink: 0
              }}></span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {liveFocusedApp.name ? (
                  <><strong>{liveFocusedApp.name}</strong>{liveFocusedApp.title ? ` — ${liveFocusedApp.title.substring(0, 25)}` : ''}</>
                ) : (
                  'Active'
                )}
              </span>
              {(recentInputs.keys > 0 || recentInputs.clicks > 0) && (
                <span style={{ color: '#4ade80', opacity: 0.85, borderLeft: '1px solid #166534', paddingLeft: '6px', flexShrink: 0 }}>
                  ⌨ {recentInputs.keys} 🖱 {recentInputs.clicks}
                </span>
              )}
            </div>
          )}
        </div>
        <div 
          style={{ color: '#14b268', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}
          onClick={() => { setSelectedDate(null); setCalendarOffset(0); }}
        >
          Today <span>&gt;</span>
        </div>
      </div>

      {/* CALENDAR STRIP (7 DAYS WITH PREV / NEXT ARROWS & SCROLL) */}
      <div 
        className={styles.calendarStrip}
        ref={scrollRef}
        onWheel={(e) => {
          if (e.deltaY < 0 || e.deltaX < 0) {
            setCalendarOffset(prev => prev - 1);
          } else if (e.deltaY > 0 || e.deltaX > 0) {
            setCalendarOffset(prev => prev + 1);
          }
        }}
      >
        <button
          type="button"
          className={styles.calendarNavBtn}
          onClick={() => setCalendarOffset(prev => prev - 1)}
          title="Previous day"
          aria-label="Previous day"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>

        {[-3, -2, -1, 0, 1, 2, 3].map((baseOffset) => {
          const offset = baseOffset + calendarOffset;
          const now = new Date();
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
          const dateStr = getLocalDateStr(d);
          const isToday = getLocalDateStr(now) === dateStr;
          const isSelected = selectedDate ? selectedDate === dateStr : isToday;

          const shortWeekday = d.toLocaleDateString('en-US', { weekday: 'short' });
          const shortDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

          const dayData = summaryData?.weeklyTotals?.find((w: any) => w.date === dateStr);
          const daySeconds = isToday && trackingState === 'TRACKING' ? secondsElapsed : (dayData?.seconds || 0);

          const actPct = isToday && trackingState === 'TRACKING'
            ? (activitySeconds > 0 && secondsElapsed > 0 ? Math.round((activitySeconds / secondsElapsed) * 100) : 0)
            : (dayData?.activityPercent || 0);
          const barColor = actPct >= 70 ? '#22c55e' : actPct >= 40 ? '#eab308' : actPct > 0 ? '#ef4444' : '#333';

          return (
            <div 
              key={dateStr} 
              className={`${styles.dayCard} ${isSelected ? styles.dayCardActive : ''}`}
              onClick={() => setSelectedDate(isToday ? null : dateStr)}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', lineHeight: 1 }}>
                <span className={styles.dayName} style={{ color: isSelected ? '#fff' : '#a3a3a3', fontWeight: isSelected ? 700 : 600 }}>
                  {shortWeekday}
                </span>
                <span style={{ fontSize: '10px', color: isSelected ? '#86efac' : '#737373', whiteSpace: 'nowrap' }}>
                  {shortDate}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', width: '100%', marginTop: '4px', lineHeight: 1 }}>
                <span style={{ fontSize: '9.5px', color: isToday ? '#22c55e' : 'transparent', fontWeight: 700 }}>
                  {isToday ? 'Today' : ''}
                </span>
                <span className={styles.dayTime} style={{ color: isSelected ? '#22c55e' : '#e5e5e5', fontWeight: isSelected ? 700 : 500, fontVariantNumeric: 'tabular-nums' }}>
                  {formatHourMin(daySeconds)}
                </span>
              </div>
              {daySeconds > 0 && (
                <div style={{ width: '100%', height: '2px', background: '#2a2a2a', marginTop: '3px', borderRadius: '1px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${actPct}%`, background: barColor, borderRadius: '1px' }} />
                </div>
              )}
            </div>
          );
        })}

        <button
          type="button"
          className={styles.calendarNavBtn}
          onClick={() => setCalendarOffset(prev => prev + 1)}
          title="Next day"
          aria-label="Next day"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>

      {/* TABS BAR (TRACKABI STYLE) */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 1.5rem', borderBottom: '1px solid #262626' }}>
        <div className={styles.tabs} style={{ borderBottom: 'none' }}>
          <div 
            className={`${styles.tabItem} ${activeTab === 'summary' ? styles.tabItemActive : ''}`}
            onClick={() => setActiveTab('summary')}
          >
            Summary
          </div>
          <div 
            className={`${styles.tabItem} ${activeTab === 'timesheet' ? styles.tabItemActive : ''}`}
            onClick={() => setActiveTab('timesheet')}
          >
            Timesheet
          </div>
          <div 
            className={`${styles.tabItem} ${activeTab === 'screenshots' ? styles.tabItemActive : ''}`}
            onClick={() => setActiveTab('screenshots')}
          >
            Screenshots
          </div>
        </div>

        <button 
          onClick={refreshData} 
          style={{ position: 'absolute', right: '1.25rem', background: 'transparent', border: 'none', color: '#737373', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
          title="Refresh"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 4v6h-6"></path><path d="M1 20v-6h6"></path><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
        </button>
      </div>

      {/* MAIN CONTENT AREA */}
      <div className={styles.contentWrapper}>
        <div className={styles.content}>
          {activeTab === 'summary' && (
            <div style={{ display: 'flex', padding: '0.85rem 1rem', height: '100%', overflowY: 'auto' }}>
              {/* LEFT COLUMN */}
              <div style={{ width: '34%', paddingRight: '1rem', borderRight: '1px solid #262626', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {(() => {
                  const targetHours = Number(summaryData?.dailyTargetHours) || 8;
                  const targetSeconds = targetHours * 3600;
                  const targetPct = targetSeconds > 0 ? Math.min(100, Math.round((displayTotalSeconds / targetSeconds) * 100)) : 0;
                  return (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <div style={{ color: '#a3a3a3', fontSize: '13px' }}>Time logged (h)</div>
                        <div style={{ color: '#737373', fontSize: '11px' }}>
                          Target: {targetHours}h ({targetPct}%)
                        </div>
                      </div>
                      <div style={{ color: '#fff', fontSize: '28px', fontWeight: 300 }}>{formatTime(displayTotalSeconds)}</div>
                      <div style={{ height: '4px', background: '#262626', marginTop: '8px', borderRadius: '2px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${targetPct}%`, background: targetPct >= 100 ? '#22c55e' : '#14b268', borderRadius: '2px', transition: 'width 0.3s ease' }}></div>
                      </div>
                    </div>
                  );
                })()}
                
                <div>
                  <div style={{ color: '#a3a3a3', fontSize: '13px', marginBottom: '4px' }}>Activity time (h)</div>
                  {(() => {
                    const displayActive = Math.min(displayTotalSeconds, Math.max(0, displayActivitySeconds));
                    const displayIdle = Math.max(0, displayTotalSeconds - displayActive);
                    const activePct = displayTotalSeconds > 0 ? Math.min(100, Math.round((displayActive / displayTotalSeconds) * 100)) : 0;
                    const idlePct = displayTotalSeconds > 0 ? Math.max(0, 100 - activePct) : 0;
                    return (
                      <>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                          <div style={{ color: '#fff', fontSize: '28px', fontWeight: 300 }}>
                            {formatTime(displayActive)}
                          </div>
                          <div style={{ color: '#a3a3a3', fontSize: '14px' }}>
                            {activePct}%
                          </div>
                        </div>
                        <div style={{ height: '4px', background: '#333', marginTop: '8px', borderRadius: '2px', display: 'flex', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${activePct}%`, background: '#22c55e' }}></div>
                          {idlePct > 0 && <div style={{ height: '100%', width: `${idlePct}%`, background: '#eab308' }}></div>}
                        </div>
                        <div style={{ display: 'flex', gap: '14px', marginTop: '8px', fontSize: '11px', color: '#e5e5e5' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <div style={{ width: '8px', height: '8px', background: '#22c55e', borderRadius: '1px' }}></div> 
                            <span>{formatTime(displayActive)}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <div style={{ width: '8px', height: '8px', background: '#eab308', borderRadius: '1px' }}></div> 
                            <span>{formatTime(displayIdle)}</span>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* COMPACT PROJECT DROPDOWN SELECTOR */}
                {projects.length > 0 && (() => {
                  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;
                  const currentProjectSecs = selectedProjectId
                    ? (projectSecondsMap[selectedProjectId] || 0)
                    : (projectSecondsMap['__none__'] || 0);
                  const isRunningActive = trackingState === 'TRACKING';
                  const filteredProjects = projects.filter(
                    (p) => !projectSearchQuery || p.name.toLowerCase().includes(projectSearchQuery.toLowerCase())
                  );

                  return (
                    <div ref={projectDropdownRef} style={{ position: 'relative', marginBottom: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <div style={{ color: '#a3a3a3', fontSize: '12px', fontWeight: 600 }}>Project</div>
                        <div style={{ color: '#737373', fontSize: '10px' }}>
                          {isProjectDropdownOpen ? 'Click project to select' : `${projects.length} available`}
                        </div>
                      </div>

                      {/* TRIGGER CARD */}
                      <div
                        onClick={() => setIsProjectDropdownOpen((prev) => !prev)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          padding: '7px 10px',
                          borderRadius: '8px',
                          backgroundColor: isRunningActive ? 'rgba(16, 185, 129, 0.12)' : '#1a1a1a',
                          border: `1px solid ${
                            isRunningActive
                              ? 'rgba(16, 185, 129, 0.5)'
                              : isProjectDropdownOpen
                              ? '#10b981'
                              : '#2a2a2a'
                          }`,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          boxShadow: isRunningActive ? '0 0 10px rgba(16, 185, 129, 0.15)' : 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                          <span
                            style={{
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              backgroundColor: isRunningActive ? '#10b981' : selectedProjectId ? '#34d399' : '#6b7280',
                              boxShadow: isRunningActive ? '0 0 8px #10b981' : 'none',
                              flexShrink: 0,
                            }}
                          />
                          <span
                            style={{
                              color: '#ffffff',
                              fontSize: '12px',
                              fontWeight: 600,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                            title={selectedProject ? selectedProject.name : 'No Project'}
                          >
                            {selectedProject ? selectedProject.name : 'No Project'}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                          <span
                            style={{
                              fontFamily: 'monospace',
                              fontSize: '11px',
                              fontWeight: 600,
                              color: isRunningActive ? '#34d399' : currentProjectSecs > 0 ? '#e5e5e5' : '#737373',
                            }}
                          >
                            {formatTime(currentProjectSecs)}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isRunningActive) {
                                stopTrackingLogic(false);
                              } else {
                                startTrackingLogic(false, selectedProjectId);
                              }
                            }}
                            title={isRunningActive ? 'Stop tracking' : 'Start tracking'}
                            style={{
                              width: '22px',
                              height: '22px',
                              borderRadius: '5px',
                              border: 'none',
                              backgroundColor: isRunningActive ? 'rgba(239, 68, 68, 0.22)' : 'rgba(16, 185, 129, 0.22)',
                              color: isRunningActive ? '#f87171' : '#34d399',
                              fontSize: '10px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                            }}
                          >
                            {isRunningActive ? '■' : '▶'}
                          </button>

                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#9ca3af"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{
                              transform: isProjectDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                              transition: 'transform 0.18s ease',
                              marginLeft: '2px',
                            }}
                          >
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        </div>
                      </div>

                      {/* DROPDOWN MENU */}
                      {isProjectDropdownOpen && (
                        <div
                          style={{
                            position: 'absolute',
                            top: 'calc(100% + 4px)',
                            left: 0,
                            right: 0,
                            backgroundColor: '#161616',
                            border: '1px solid #333333',
                            borderRadius: '8px',
                            boxShadow: '0 12px 28px rgba(0, 0, 0, 0.85)',
                            zIndex: 100,
                            padding: '6px',
                          }}
                        >
                          {projects.length > 4 && (
                            <div style={{ marginBottom: '5px', padding: '2px' }}>
                              <input
                                type="text"
                                placeholder="🔍 Search projects..."
                                value={projectSearchQuery}
                                onChange={(e) => setProjectSearchQuery(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  width: '100%',
                                  padding: '5px 8px',
                                  borderRadius: '5px',
                                  border: '1px solid #2e2e2e',
                                  backgroundColor: '#0c0c0c',
                                  color: '#ffffff',
                                  fontSize: '11px',
                                  outline: 'none',
                                  boxSizing: 'border-box',
                                }}
                              />
                            </div>
                          )}

                          <div
                            style={{
                              maxHeight: '175px',
                              overflowY: 'auto',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '3px',
                            }}
                          >
                            {filteredProjects.map((proj) => {
                              const isSelected = selectedProjectId === proj.id;
                              const isRunningThis = isSelected && isRunningActive;
                              const projSecs = projectSecondsMap[proj.id] || 0;
                              return (
                                <div
                                  key={proj.id}
                                  onClick={() => {
                                    handleProjectSwitch(proj.id, false);
                                    setIsProjectDropdownOpen(false);
                                  }}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '6px 8px',
                                    borderRadius: '6px',
                                    backgroundColor: isRunningThis
                                      ? 'rgba(16, 185, 129, 0.16)'
                                      : isSelected
                                      ? '#252525'
                                      : 'transparent',
                                    border: `1px solid ${
                                      isRunningThis
                                        ? 'rgba(16, 185, 129, 0.45)'
                                        : isSelected
                                        ? '#10b981'
                                        : 'transparent'
                                    }`,
                                    cursor: 'pointer',
                                    transition: 'background 0.1s ease',
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                                    <span
                                      style={{
                                        width: '6px',
                                        height: '6px',
                                        borderRadius: '50%',
                                        backgroundColor: isRunningThis ? '#10b981' : isSelected ? '#34d399' : '#525252',
                                        boxShadow: isRunningThis ? '0 0 6px #10b981' : 'none',
                                        flexShrink: 0,
                                      }}
                                    />
                                    <span
                                      style={{
                                        color: isSelected ? '#ffffff' : '#d4d4d4',
                                        fontSize: '11.5px',
                                        fontWeight: isSelected ? 600 : 400,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                      }}
                                      title={proj.name}
                                    >
                                      {proj.name}
                                    </span>
                                  </div>

                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                    <span
                                      style={{
                                        fontFamily: 'monospace',
                                        fontSize: '11px',
                                        color: isRunningThis ? '#34d399' : projSecs > 0 ? '#d4d4d4' : '#666666',
                                      }}
                                    >
                                      {formatTime(projSecs)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (isRunningThis) {
                                          stopTrackingLogic(false);
                                        } else {
                                          handleProjectSwitch(proj.id, true);
                                        }
                                        setIsProjectDropdownOpen(false);
                                      }}
                                      title={isRunningThis ? 'Stop tracking' : 'Start tracking this project'}
                                      style={{
                                        width: '18px',
                                        height: '18px',
                                        borderRadius: '4px',
                                        border: 'none',
                                        backgroundColor: isRunningThis
                                          ? 'rgba(239, 68, 68, 0.22)'
                                          : 'rgba(16, 185, 129, 0.22)',
                                        color: isRunningThis ? '#f87171' : '#34d399',
                                        fontSize: '9px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {isRunningThis ? '■' : '▶'}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}

                            {/* Option: No Project */}
                            <div
                              onClick={() => {
                                handleProjectSwitch(null, false);
                                setIsProjectDropdownOpen(false);
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                backgroundColor: !selectedProjectId ? '#252525' : 'transparent',
                                border: `1px solid ${!selectedProjectId ? '#525252' : 'transparent'}`,
                                cursor: 'pointer',
                                borderTop: '1px solid #282828',
                                marginTop: '2px',
                              }}
                            >
                              <span style={{ color: '#a3a3a3', fontSize: '11px' }}>— No Project</span>
                              <span
                                style={{
                                  fontFamily: 'monospace',
                                  fontSize: '11px',
                                  color: !selectedProjectId && isRunningActive ? '#34d399' : '#737373',
                                }}
                              >
                                {formatTime(projectSecondsMap['__none__'] || 0)}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div>
                  <div style={{ color: '#a3a3a3', fontSize: '13px', marginBottom: '8px' }}>Top active apps</div>
                  {displayTopApps.length > 0 ? (
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      {displayTopApps.map((app: any, i: number) => (
                        <div key={i} style={{ textAlign: 'center', position: 'relative' }}
                          onMouseEnter={(e) => {
                            const tip = e.currentTarget.querySelector('.app-tooltip') as HTMLElement;
                            if (tip) tip.style.display = 'block';
                          }}
                          onMouseLeave={(e) => {
                            const tip = e.currentTarget.querySelector('.app-tooltip') as HTMLElement;
                            if (tip) tip.style.display = 'none';
                          }}
                        >
                          <AppBrandIcon
                            appName={app.fullName || app.name}
                            fallbackText={app.name}
                            fallbackBg={app.color}
                            fallbackColor={app.textColor}
                          />
                          <div style={{ color: '#a3a3a3', fontSize: '10px' }}>{app.percent}%</div>
                          <div className="app-tooltip" style={{
                            display: 'none', position: 'absolute', bottom: '110%', left: '50%', transform: 'translateX(-50%)',
                            backgroundColor: '#1e1e1e', border: '1px solid #444', borderRadius: '6px',
                            padding: '4px 8px', fontSize: '11px', color: '#fff', whiteSpace: 'nowrap',
                            zIndex: 99999, boxShadow: '0 4px 12px rgba(0,0,0,0.6)', pointerEvents: 'none'
                          }}>
                            {app.fullName || app.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: '11px', color: '#737373', fontStyle: 'italic', padding: '6px 0', lineHeight: 1.5 }}>
                      {isNativeApp
                        ? 'Monitoring foreground windows. Active apps will appear here shortly.'
                        : 'Web Tracker Mode: Active in browser tab. In Desktop App, system windows (VS Code, Excel, Chrome) are tracked automatically.'}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN */}
              <div style={{ width: '66%', paddingLeft: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem', position: 'relative' }}>
                {(() => {
                  // The API already returns arrays indexed by the user's local
                  // hour. Shifting them again moves every bar to the wrong slot.
                  const localTimeLogged = summaryData?.hourlyTimeLogged;
                  const localHourlyDetails = summaryData?.hourlyDetails;
                  const localHourlyApps = summaryData?.hourlyApps;
                  
                  // Find which LOCAL hours have activity
                  const activeHours = (localTimeLogged || []).map((v: number, i: number) => v > 0 ? i : -1).filter((i: number) => i >= 0);
                  // Default to 9:00 AM if no data, otherwise start at the earliest logged local hour
                  let minHour = activeHours.length > 0 ? Math.min(...activeHours) : 9;
                  
                  // Ensure we can fit 14 hours without going past 23
                  minHour = Math.max(0, Math.min(minHour, 24 - 14));

                  const displayHours: number[] = [];
                  for (let i = 0; i < 14; i++) {
                    displayHours.push(minHour + i);
                  }
                  
                  return (
                    <>
                      {/* TIME LOGGED BY HOUR */}
                      <div style={{ position: 'relative', zIndex: hoveredChart === 'logged' ? 10 : 1 }}>
                        <div style={{ color: '#a3a3a3', fontSize: '13px', marginBottom: '6px' }}>Time logged by hour</div>
                        <div style={{ display: 'flex', width: '100%', marginBottom: '6px', borderBottom: '1px solid #262626' }}>
                          {displayHours.map((h, idx) => (
                            <div key={idx} style={{ flex: 1, textAlign: 'center', fontSize: '10px', color: '#737373', borderLeft: idx > 0 ? '1px solid #262626' : 'none', padding: '2px 0' }}>
                              {idx % 2 === 0 ? `${String(h).padStart(2, '0')}:00` : ''}
                            </div>
                          ))}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'flex-end', height: '55px', gap: '4px', borderBottom: '1px solid #333', position: 'relative' }}>
                          {displayHours.map((h, idx) => {
                            const isLiveHour = isTodaySelected && trackingState === 'TRACKING' && h === new Date().getHours();
                            const rawSecs = localHourlyDetails?.[h]?.loggedSeconds || 0;
                            const currentHourLiveSecs = isLiveHour ? Math.max(rawSecs, displayTotalSeconds) : rawSecs;
                            const timePercent = isLiveHour && (localTimeLogged?.[h] || 0) === 0
                              ? Math.min(100, Math.floor((currentHourLiveSecs / 3600) * 100))
                              : (localTimeLogged?.[h] || 0);
                            return (
                              <div 
                                key={idx} 
                                style={{
                                  flex: 1,
                                  background: hoveredHour === h && hoveredChart === 'logged'
                                    ? '#3b82f6'
                                    : isLiveHour
                                    ? '#3b82f6'
                                    : '#525252',
                                  height: `${Math.max(timePercent, isLiveHour && currentHourLiveSecs > 0 ? 8 : 0)}%`,
                                  transition: 'background-color 0.15s, height 0.2s',
                                  cursor: 'pointer',
                                  borderRadius: '2px 2px 0 0',
                                }}
                                onMouseEnter={() => { setHoveredHour(h); setHoveredChart('logged'); }}
                                onMouseLeave={() => { setHoveredHour(null); setHoveredChart(null); }}
                              ></div>
                            );
                          })}
                        </div>

                        {/* TOOLTIP POPUP FOR LOGGED TIME */}
                        {hoveredChart === 'logged' && hoveredHour !== null && (
                          <div style={{
                            position: 'absolute',
                            top: '100%',
                            marginTop: '6px',
                            left: `${Math.min(80, Math.max(20, ((displayHours.indexOf(hoveredHour) + 0.5) / displayHours.length) * 100))}%`,
                            transform: 'translate(-50%, 0)',
                            backgroundColor: '#121212',
                            border: '1px solid #333',
                            borderRadius: '8px',
                            padding: '10px 14px',
                            boxShadow: '0 10px 25px rgba(0,0,0,0.8)',
                            zIndex: 9999,
                            minWidth: '170px',
                            pointerEvents: 'none'
                          }}>
                            {(() => {
                              const detail = localHourlyDetails?.[hoveredHour];
                              return (
                                <>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#3b82f6', fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', borderBottom: '1px solid #262626', paddingBottom: '4px' }}>
                                    <span>⏱ {formatTime(detail?.loggedSeconds || 0)}</span>
                                    <span style={{ color: '#a3a3a3' }}>🕒 {detail?.hourLabel || `${String(hoveredHour).padStart(2,'0')}:00`}</span>
                                  </div>
                                  <div style={{ color: '#e5e5e5', fontSize: '12px' }}>
                                    Logged Time: <strong style={{ color: '#fff' }}>{formatTime(detail?.loggedSeconds || 0)}</strong>
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                      
                      {/* PRODUCTIVE VS UNPRODUCTIVE ACTIVITY BY HOUR (STACKED BAR) */}
                      <div style={{ position: 'relative', zIndex: hoveredChart === 'productivity' ? 10 : 1 }}>
                        <div style={{ color: '#a3a3a3', fontSize: '13px', marginBottom: '6px' }}>Active vs. idle input by hour</div>
                        <div style={{ display: 'flex', width: '100%', marginBottom: '6px', borderBottom: '1px solid #262626' }}>
                          {displayHours.map((h, idx) => (
                            <div key={idx} style={{ flex: 1, textAlign: 'center', fontSize: '10px', color: '#737373', borderLeft: idx > 0 ? '1px solid #262626' : 'none', padding: '2px 0' }}>
                              {idx % 2 === 0 ? `${String(h).padStart(2, '0')}:00` : ''}
                            </div>
                          ))}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'flex-end', height: '55px', gap: '4px', borderBottom: '1px solid #333', position: 'relative' }}>
                          {displayHours.map((h, idx) => {
                            const d = localHourlyDetails?.[h];
                            const isLiveHour = isTodaySelected && trackingState === 'TRACKING' && h === new Date().getHours();
                            const activeSecs = isLiveHour
                              ? Math.max(d?.activeSeconds || 0, displayActivitySeconds)
                              : (d?.activeSeconds || 0);
                            const idleSecs = isLiveHour
                              ? Math.max(d?.idleSeconds || 0, displayIdleSeconds)
                              : (d?.idleSeconds || 0);
                            const activeH = Math.min(100, Math.floor((activeSecs / 3600) * 100));
                            const idleH = Math.min(100, Math.floor((idleSecs / 3600) * 100));
                            return (
                              <div 
                                key={idx} 
                                style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column-reverse', justifyContent: 'flex-start', cursor: 'pointer', opacity: hoveredHour === h && hoveredChart === 'productivity' ? 0.85 : 1 }}
                                onMouseEnter={() => { setHoveredHour(h); setHoveredChart('productivity'); }}
                                onMouseLeave={() => { setHoveredHour(null); setHoveredChart(null); }}
                              >
                                {/* Active input (green) and idle input (yellow). */}
                                <div style={{ background: '#22c55e', height: `${activeH}%`, width: '100%', transition: 'height 0.2s', borderRadius: idleH === 0 ? '2px 2px 0 0' : '0' }}></div>
                                {/* Unproductive (Idle) Yellow Bar on Top */}
                                <div style={{ background: '#eab308', height: `${idleH}%`, width: '100%', transition: 'height 0.2s', borderRadius: '2px 2px 0 0' }}></div>
                              </div>
                            );
                          })}
                        </div>

                        {/* TOOLTIP POPUP FOR PRODUCTIVE VS UNPRODUCTIVE */}
                        {hoveredChart === 'productivity' && hoveredHour !== null && (
                          <div style={{
                            position: 'absolute',
                            bottom: '100%',
                            marginBottom: '6px',
                            left: `${Math.min(80, Math.max(20, ((displayHours.indexOf(hoveredHour) + 0.5) / displayHours.length) * 100))}%`,
                            transform: 'translate(-50%, 0)',
                            backgroundColor: '#121212',
                            border: '1px solid #333',
                            borderRadius: '8px',
                            padding: '10px 14px',
                            boxShadow: '0 10px 25px rgba(0,0,0,0.8)',
                            zIndex: 9999,
                            minWidth: '180px',
                            pointerEvents: 'none'
                          }}>
                            {(() => {
                              const detail = localHourlyDetails?.[hoveredHour];
                              return (
                                <>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#3b82f6', fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', borderBottom: '1px solid #262626', paddingBottom: '4px' }}>
                                    <span>⏱ {formatTime(detail?.loggedSeconds || 0)}</span>
                                    <span style={{ color: '#a3a3a3' }}>🕒 {detail?.hourLabel || `${String(hoveredHour).padStart(2,'0')}:00`}</span>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff', fontSize: '12px', marginBottom: '4px' }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <span style={{ width: '10px', height: '10px', background: '#22c55e', borderRadius: '2px', display: 'inline-block' }}></span>
                                      Active input
                                    </span>
                                    <span style={{ color: '#a3a3a3' }}>{formatTime(detail?.activeSeconds || 0)}</span>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff', fontSize: '12px' }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <span style={{ width: '10px', height: '10px', background: '#eab308', borderRadius: '2px', display: 'inline-block' }}></span>
                                      Idle input
                                    </span>
                                    <span style={{ color: '#a3a3a3' }}>{formatTime(detail?.idleSeconds || 0)}</span>
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>

                      {/* ACTIVE APPS BY HOUR */}
                      <div style={{ position: 'relative', zIndex: hoveredChart === 'apps' ? 10 : 1 }}>
                        <div style={{ color: '#a3a3a3', fontSize: '13px', marginBottom: '6px' }}>Active apps</div>
                        <div style={{ display: 'flex', width: '100%', marginBottom: '6px', borderBottom: '1px solid #262626' }}>
                          {displayHours.map((h, idx) => (
                            <div key={idx} style={{ flex: 1, textAlign: 'center', fontSize: '10px', color: '#737373', borderLeft: idx > 0 ? '1px solid #262626' : 'none', padding: '2px 0' }}>
                              {idx % 2 === 0 ? `${String(h).padStart(2, '0')}:00` : ''}
                            </div>
                          ))}
                        </div>
                        {displayHours.some((h) => (localHourlyApps?.[h] || []).length > 0) ? (
                          <div style={{ display: 'flex', alignItems: 'flex-end', height: '55px', gap: '4px', borderBottom: '1px solid #333', position: 'relative' }}>
                            {displayHours.map((h, idx) => {
                              const apps = localHourlyApps?.[h] || [];
                              return (
                                <div 
                                  key={idx} 
                                  style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column-reverse', justifyContent: 'flex-start', cursor: 'pointer', opacity: hoveredHour === h && hoveredChart === 'apps' ? 0.85 : 1 }}
                                  onMouseEnter={() => { setHoveredHour(h); setHoveredChart('apps'); }}
                                  onMouseLeave={() => { setHoveredHour(null); setHoveredChart(null); }}
                                >
                                  {apps.map((app: any, j: number) => (
                                     <div key={j} style={{ background: app.color, height: `${app.p}%`, width: '100%' }}></div>
                                  ))}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div style={{ height: '55px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderBottom: '1px solid #333', color: '#525252', fontSize: '11px', fontStyle: 'italic' }}>
                            {isNativeApp ? 'No foreground app activity logged yet today' : 'Desktop app automatically categorizes apps (Chrome, VS Code, Excel, etc.)'}
                          </div>
                        )}

                        {/* TOOLTIP POPUP FOR ACTIVE APPS */}
                        {hoveredChart === 'apps' && hoveredHour !== null && (
                          <div style={{
                            position: 'absolute',
                            bottom: '100%',
                            marginBottom: '6px',
                            left: `${Math.min(80, Math.max(20, ((displayHours.indexOf(hoveredHour) + 0.5) / displayHours.length) * 100))}%`,
                            transform: 'translate(-50%, 0)',
                            backgroundColor: '#121212',
                            border: '1px solid #333',
                            borderRadius: '8px',
                            padding: '10px 14px',
                            boxShadow: '0 10px 25px rgba(0,0,0,0.8)',
                            zIndex: 9999,
                            minWidth: '190px',
                            pointerEvents: 'none'
                          }}>
                            {(() => {
                              const detail = localHourlyDetails?.[hoveredHour];
                              const totalAppTime = detail?.apps?.reduce((acc: number, item: any) => acc + item.duration, 0) || 0;
                              return (
                                <>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#3b82f6', fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', borderBottom: '1px solid #262626', paddingBottom: '4px' }}>
                                    <span>⏱ {formatTime(totalAppTime)}</span>
                                    <span style={{ color: '#a3a3a3' }}>🕒 {detail?.hourLabel || `${String(hoveredHour).padStart(2,'0')}:00`}</span>
                                  </div>
                                  {(!detail?.apps || detail.apps.length === 0) ? (
                                    <div style={{ color: '#737373', fontSize: '11px' }}>No active app logs</div>
                                  ) : (
                                    detail.apps.slice(0, 7).map((app: any, idx: number) => (
                                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff', fontSize: '11px', marginBottom: '3px' }}>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '120px' }}>
                                          <span style={{ width: '8px', height: '8px', background: app.color, borderRadius: '50%', display: 'inline-block', flexShrink: 0 }}></span>
                                          {app.name}
                                        </span>
                                        <span style={{ color: '#a3a3a3', marginLeft: '8px' }}>{formatTime(app.duration)}</span>
                                      </div>
                                    ))
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {activeTab === 'timesheet' && (
            <div style={{ padding: '1.5rem', overflowY: 'auto', height: '100%' }}>
              {timesheets.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#a3a3a3', marginTop: '2rem' }}>No time logs today.</div>
              ) : (
                timesheets.map(t => {
                  const isRunning = !t.endTime && t.id === timeEntryId;
                  const isAutoPausedEntry = !t.endTime && t.id === timeEntryId && trackingState === 'AUTO_PAUSED';
                  return (
                    <div key={t.id} style={{ padding: '12px', backgroundColor: '#1a1a1a', marginBottom: '8px', borderRadius: '6px', borderLeft: `3px solid ${isRunning ? '#22c55e' : '#333'}` }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        {/* Start → End time */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                          <span style={{ color: '#e5e5e5' }}>{new Date(t.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                          <span style={{ color: '#525252' }}>→</span>
                          <span style={{ color: isRunning ? '#22c55e' : '#a3a3a3', fontWeight: isRunning ? 600 : 400 }}>
                            {isRunning
                              ? (isAutoPausedEntry ? 'Paused' : 'Running')
                              : new Date(t.endTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          </span>
                        </div>
                        {/* Duration */}
                        <div style={{ color: '#3b82f6', fontSize: '14px', fontWeight: 600 }}>
                          {isRunning ? formatTime(secondsElapsed) : formatTime(t.duration || 0)}
                        </div>
                      </div>

                      {/* Project & Task Memo Badges */}
                      {(t.project?.name || t.description) && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', marginTop: '4px' }}>
                          {t.project?.name && (
                            <span style={{ backgroundColor: '#1e293b', color: '#60a5fa', padding: '1px 6px', borderRadius: '4px', fontWeight: 500 }}>
                              📁 {t.project.name}
                            </span>
                          )}
                          {t.description && (
                            <span style={{ color: '#d4d4d8', fontStyle: 'italic' }}>
                              ✏️ {t.description}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'screenshots' && (
            <div style={{ padding: '1rem', overflowY: 'auto', height: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', alignContent: 'start' }}>
              {!screenshotsEnabled && (
                <div style={{
                  gridColumn: '1 / -1',
                  padding: '1.25rem',
                  backgroundColor: '#18181b',
                  border: '1px solid #27272a',
                  borderRadius: '8px',
                  textAlign: 'center',
                  color: '#a1a1aa',
                  marginBottom: '8px',
                }}>
                  <div style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>🔒</div>
                  <div style={{ color: '#fff', fontWeight: 600, fontSize: '13px' }}>
                    Screenshots Disabled by Company
                  </div>
                  <div style={{ fontSize: '11px', color: '#71717a', marginTop: '3px' }}>
                    Your company administrator has turned off screenshot tracking for your account. Time and activity are still logged normally.
                  </div>
                </div>
              )}
              <div style={{
                gridColumn: '1 / -1',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '6px 12px',
                backgroundColor: '#171717',
                border: '1px solid #2a2a2a',
                borderRadius: '6px',
                fontSize: '11px',
                color: '#a3a3a3',
                marginBottom: '4px',
              }}>
                <span>📸 Today&apos;s captures: <strong style={{ color: '#fff' }}>{screenshots.length} screenshots</strong></span>
                <span style={{ color: '#737373' }}>
                  {screenshotsEnabled ? `⏱ Periodic: ~${captureIntervalMinutes} mins interval` : '🚫 Status: Disabled'}
                </span>
              </div>
              {screenshots.length === 0 ? (
                <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#a3a3a3', marginTop: '2rem' }}>No screenshots today.</div>
              ) : (
                screenshots.map(s => {
                  const displayImage = screenshotImages[s.id] || s.imageUrl;
                  return (
                  <div
                    key={s.id}
                    onClick={() => {
                      setZoomScale(1);
                      setZoomOffset({ x: 0, y: 0 });
                      setFullScreenImageObj({ id: s.id, url: displayImage, activityScore: s.activityScore, createdAt: s.createdAt });
                    }}
                    style={{ cursor: 'pointer', position: 'relative', borderRadius: '6px', overflow: 'hidden', border: '1px solid #2a2a2a', backgroundColor: '#111', height: '110px' }}
                  >
                    {displayImage ? (
                      <img
                        loading="lazy"
                        src={displayImage} 
                        alt="Screenshot" 
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        onError={(e) => {
                          const img = e.target as HTMLImageElement;
                          if (!img.dataset.retried && img.src && !img.src.startsWith('data:')) {
                            img.dataset.retried = '1';
                            const sep = img.src.includes('?') ? '&' : '?';
                            setTimeout(() => {
                              img.src = `${img.src}${sep}_r=${Date.now()}`;
                            }, 1200);
                            return;
                          }
                          img.style.display = 'none';
                          const fallback = img.nextElementSibling as HTMLElement | null;
                          if (fallback) fallback.style.display = 'flex';
                        }}
                      />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#444', fontSize: '11px' }}>No image</div>
                    )}
                    <div style={{ display: 'none', position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', color: '#737373', fontSize: '11px' }}>Image unavailable</div>
                    
                    {/* Top-left activity score badge */}
                    {typeof s.activityScore === 'number' && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '4px',
                          left: '4px',
                          backgroundColor: 'rgba(0, 0, 0, 0.78)',
                          color: s.activityScore >= 70 ? '#34d399' : s.activityScore >= 40 ? '#fbbf24' : '#f87171',
                          padding: '1px 5px',
                          borderRadius: '3px',
                          fontSize: '9px',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '3px',
                          zIndex: 2,
                        }}
                      >
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '50%',
                            backgroundColor: s.activityScore >= 70 ? '#10b981' : s.activityScore >= 40 ? '#f59e0b' : '#ef4444',
                          }}
                        />
                        {s.activityScore}%
                      </span>
                    )}

                    <div style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', padding: '4px 8px', background: 'linear-gradient(transparent, rgba(0,0,0,0.88))', color: '#fff', fontSize: '10px', display: 'flex', justifyContent: 'space-between', boxSizing: 'border-box', zIndex: 2 }}>
                      <span>{new Date(s.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                      <span style={{ color: (s.activityScore ?? 0) >= 70 ? '#34d399' : (s.activityScore ?? 0) >= 40 ? '#fbbf24' : '#f87171', fontWeight: 600 }}>
                        {typeof s.activityScore === 'number' ? `${s.activityScore}% Active` : ''}
                      </span>
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* FULLSCREEN IMAGE MODAL WITH ZOOM & PAN CONTROLS (NO DELETE BUTTON) */}
      {(fullScreenImage || fullScreenImageObj) && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.94)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            WebkitAppRegion: 'no-drag',
            userSelect: 'none',
          } as any}
        >
          {/* TOP LEFT INFO PILL */}
          <div
            style={{
              position: 'absolute',
              top: '20px',
              left: '20px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              zIndex: 10001,
            }}
          >
            {fullScreenImageObj?.createdAt && (
              <span style={{ fontSize: '11px', color: '#94a3b8', background: 'rgba(0,0,0,0.6)', padding: '2px 8px', borderRadius: '4px' }}>
                {new Date(fullScreenImageObj.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            {typeof fullScreenImageObj?.activityScore === 'number' && (
              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 700,
                  backgroundColor: fullScreenImageObj.activityScore >= 70 ? 'rgba(16, 185, 129, 0.2)' : fullScreenImageObj.activityScore >= 40 ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                  color: fullScreenImageObj.activityScore >= 70 ? '#34d399' : fullScreenImageObj.activityScore >= 40 ? '#fbbf24' : '#f87171',
                  border: `1px solid ${fullScreenImageObj.activityScore >= 70 ? '#10b98150' : fullScreenImageObj.activityScore >= 40 ? '#f59e0b50' : '#ef444450'}`,
                }}
              >
                ● {fullScreenImageObj.activityScore}% Activity
              </span>
            )}
          </div>

          {/* TOP CONTROLS TOOLBAR */}
          <div
            style={{
              position: 'absolute',
              top: '16px',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'rgba(18, 18, 18, 0.92)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: '30px',
              padding: '6px 14px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
              zIndex: 10001,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setZoomScale((prev) => {
                  const next = Math.max(0.5, Number((prev - 0.25).toFixed(2)));
                  if (next <= 1) setZoomOffset({ x: 0, y: 0 });
                  return next;
                });
              }}
              disabled={zoomScale <= 0.5}
              title="Zoom Out (−)"
              style={{
                background: zoomScale <= 0.5 ? '#1c1c1c' : '#27272a',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: zoomScale <= 0.5 ? '#52525b' : '#fff',
                borderRadius: '50%',
                width: '30px',
                height: '30px',
                cursor: zoomScale <= 0.5 ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
                fontWeight: 700,
                lineHeight: 1,
              }}
            >
              −
            </button>

            <span
              style={{
                color: '#10b981',
                fontSize: '13px',
                fontWeight: 800,
                minWidth: '54px',
                textAlign: 'center',
                fontFamily: 'monospace',
                letterSpacing: '0.04em',
              }}
            >
              {Math.round(zoomScale * 100)}%
            </span>

            <button
              type="button"
              onClick={() => {
                setZoomScale((prev) => Math.min(5, Number((prev + 0.25).toFixed(2))));
              }}
              disabled={zoomScale >= 5}
              title="Zoom In (+)"
              style={{
                background: zoomScale >= 5 ? '#1c1c1c' : '#27272a',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: zoomScale >= 5 ? '#52525b' : '#fff',
                borderRadius: '50%',
                width: '30px',
                height: '30px',
                cursor: zoomScale >= 5 ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
                fontWeight: 700,
                lineHeight: 1,
              }}
            >
              +
            </button>

            <div style={{ width: '1px', height: '18px', background: 'rgba(255, 255, 255, 0.15)', margin: '0 4px' }} />

            <button
              type="button"
              onClick={() => {
                setZoomScale(1);
                setZoomOffset({ x: 0, y: 0 });
              }}
              title="Reset Zoom to 100%"
              style={{
                background: zoomScale === 1 ? 'rgba(16, 185, 129, 0.15)' : '#27272a',
                border: `1px solid ${zoomScale === 1 ? '#10b981' : 'rgba(255, 255, 255, 0.15)'}`,
                color: zoomScale === 1 ? '#34d399' : '#e4e4e7',
                borderRadius: '16px',
                padding: '4px 10px',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              100% Fit
            </button>
          </div>

          {/* TOP RIGHT CLOSE BUTTON */}
          <button
            type="button"
            onClick={() => {
              setFullScreenImage(null);
              setFullScreenImageObj(null);
              setZoomScale(1);
              setZoomOffset({ x: 0, y: 0 });
            }}
            title="Close Preview (Esc)"
            style={{
              position: 'absolute',
              top: '16px',
              right: '20px',
              background: 'rgba(39, 39, 42, 0.8)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#fff',
              cursor: 'pointer',
              padding: '8px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10001,
              transition: 'background 0.15s',
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>

          {/* ZOOMABLE & PAN-DRAGGABLE CONTAINER */}
          <div
            onWheel={handleWheelZoom}
            onMouseDown={handleZoomMouseDown}
            onMouseMove={handleZoomMouseMove}
            onMouseUp={handleZoomMouseUp}
            onMouseLeave={handleZoomMouseUp}
            onDoubleClick={handleZoomDoubleClick}
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              cursor: zoomScale > 1 ? (isDraggingZoom ? 'grabbing' : 'grab') : 'zoom-in',
            }}
          >
            <img
              src={fullScreenImageObj?.url || fullScreenImage || ''}
              alt="Fullscreen Screenshot"
              draggable={false}
              style={{
                maxWidth: '92%',
                maxHeight: '84%',
                objectFit: 'contain',
                borderRadius: '8px',
                boxShadow: '0 25px 60px rgba(0, 0, 0, 0.8)',
                transform: `translate(${zoomOffset.x}px, ${zoomOffset.y}px) scale(${zoomScale})`,
                transformOrigin: 'center center',
                transition: isDraggingZoom ? 'none' : 'transform 0.18s cubic-bezier(0.2, 0, 0, 1)',
                pointerEvents: 'none',
              }}
            />
          </div>

          {/* HELPER HINT */}
          <div
            style={{
              position: 'absolute',
              bottom: '16px',
              color: '#71717a',
              fontSize: '11px',
              fontWeight: 500,
              letterSpacing: '0.02em',
              pointerEvents: 'none',
              zIndex: 10001,
            }}
          >
            Scroll mouse wheel to Zoom • Drag to pan when zoomed • Double click to toggle 200%
          </div>
        </div>
      )}
    </div>
  );
}
