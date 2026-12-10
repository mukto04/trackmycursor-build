'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AdminNotification } from '../api/superadmin/notifications/route';

export interface NotificationCounts {
  newUsers: number;
  trials: number;
  purchases: number;
  dealmirror: number;
  appsumo: number;
  dealfuel: number;
  total: number;
}

interface SuperadminNotificationsProps {
  onCountsUpdate?: (counts: NotificationCounts) => void;
}

export default function SuperadminNotifications({ onCountsUpdate }: SuperadminNotificationsProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [counts, setCounts] = useState<NotificationCounts>({
    newUsers: 0,
    trials: 0,
    purchases: 0,
    dealmirror: 0,
    appsumo: 0,
    dealfuel: 0,
    total: 0,
  });
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<'all' | 'user' | 'trial' | 'purchase'>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [popoverPos, setPopoverPos] = useState<React.CSSProperties>({
    top: '70px',
    left: '290px',
    width: '380px',
    maxHeight: 'calc(100vh - 100px)',
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const prevIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 900;
    if (isDesktop) {
      setPopoverPos({
        top: `${Math.max(16, Math.min(window.innerHeight - 520, rect.top))}px`,
        left: `${Math.min(window.innerWidth - 400, Math.max(285, rect.right + 12))}px`,
        width: '380px',
        maxHeight: 'calc(100vh - 40px)',
      });
    } else {
      setPopoverPos({
        top: `${rect.bottom + 8}px`,
        left: '12px',
        right: '12px',
        maxWidth: '400px',
        margin: '0 auto',
        maxHeight: 'calc(100vh - 90px)',
      });
    }
  };

  useEffect(() => {
    if (isOpen) {
      updatePosition();
      window.addEventListener('resize', updatePosition);
      window.addEventListener('scroll', updatePosition, true);
      return () => {
        window.removeEventListener('resize', updatePosition);
        window.removeEventListener('scroll', updatePosition, true);
      };
    }
  }, [isOpen]);

  // Load read notifications from localStorage and listen for cross-instance sync
  useEffect(() => {
    try {
      const stored = localStorage.getItem('superadmin_read_notifications');
      if (stored) {
        setReadIds(new Set(JSON.parse(stored)));
      }
    } catch {}

    const handleSync = (e: Event) => {
      const custom = e as CustomEvent<string[]>;
      if (Array.isArray(custom.detail)) {
        setReadIds(new Set(custom.detail));
      }
    };
    window.addEventListener('superadmin-read-sync', handleSync);
    return () => window.removeEventListener('superadmin-read-sync', handleSync);
  }, []);

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/superadmin/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok && Array.isArray(data.notifications)) {
        const notifs: AdminNotification[] = data.notifications;
        setNotifications(notifs);

        if (Array.isArray(data.readIds) && data.readIds.length > 0) {
          setReadIds((prev) => {
            const merged = new Set([...prev, ...data.readIds]);
            try {
              localStorage.setItem('superadmin_read_notifications', JSON.stringify(Array.from(merged)));
            } catch {}
            return merged;
          });
        }

        if (data.counts) {
          setCounts(data.counts);
        }

        // Check for new notifications to toast
        if (prevIdsRef.current.size > 0) {
          const fresh = notifs.filter((n) => !prevIdsRef.current.has(n.id));
          if (fresh.length > 0) {
            setToastMessage(`🔔 ${fresh[0].title}`);
            setTimeout(() => setToastMessage(null), 5000);
          }
        }
        prevIdsRef.current = new Set(notifs.map((n) => n.id));
      }
    } catch (err) {
      console.warn('Failed to fetch notifications:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 20000); // Poll every 20s
    return () => clearInterval(interval);
  }, []);

  // Close dropdown on Escape key (outside clicks are handled by the portal backdrop)
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const persistReadIds = (idsSet: Set<string>) => {
    const arr = Array.from(idsSet);
    try {
      localStorage.setItem('superadmin_read_notifications', JSON.stringify(arr));
    } catch {}
    window.dispatchEvent(new CustomEvent('superadmin-read-sync', { detail: arr }));
    fetch('/api/superadmin/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ readIds: arr }),
    }).catch(() => {});
  };

  const markAllAsRead = () => {
    const allIds = new Set([...readIds, ...notifications.map((n) => n.id)]);
    setReadIds(allIds);
    persistReadIds(allIds);
  };

  const markItemAsRead = (id: string, link: string) => {
    const updated = new Set(readIds);
    updated.add(id);
    setReadIds(updated);
    persistReadIds(updated);
    setIsOpen(false);
    router.push(link);
  };

  const unreadCounts = useMemo<NotificationCounts>(() => {
    const unread = notifications.filter((n) => !readIds.has(n.id));
    return {
      newUsers: unread.filter((n) => n.type === 'user').length,
      trials: unread.filter((n) => n.type === 'trial').length,
      purchases: unread.filter((n) => n.type === 'purchase').length,
      dealmirror: unread.filter((n) => n.type === 'dealmirror').length,
      appsumo: unread.filter((n) => n.type === 'appsumo').length,
      dealfuel: unread.filter((n) => n.type === 'dealfuel').length,
      total: unread.length,
    };
  }, [notifications, readIds]);

  useEffect(() => {
    onCountsUpdate?.(unreadCounts);
  }, [unreadCounts, onCountsUpdate]);

  const unreadCount = unreadCounts.total;

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'all') return notifications;
    return notifications.filter((n) => n.type === activeTab);
  }, [notifications, activeTab]);

  const formatTimeAgo = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'user':
        return (
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'rgba(234, 179, 8, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#facc15', flexShrink: 0 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
        );
      case 'trial':
        return (
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'rgba(56, 189, 248, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#38bdf8', flexShrink: 0 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/></svg>
          </div>
        );
      case 'purchase':
        return (
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'rgba(34, 197, 94, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4ade80', flexShrink: 0 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
          </div>
        );
      case 'dealmirror':
        return (
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'rgba(168, 85, 247, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#c084fc', flexShrink: 0 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      {/* Toast popup */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            backgroundColor: '#0f172a',
            border: '1px solid #38bdf8',
            color: '#f8fafc',
            padding: '0.75rem 1.25rem',
            borderRadius: '10px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
            zIndex: 99999,
            fontSize: '0.85rem',
            fontWeight: 600,
            animation: 'fadeIn 0.25s ease',
          }}
        >
          {toastMessage}
        </div>
      )}

      {/* Bell Button */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="View Notifications"
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '38px',
          height: '38px',
          borderRadius: '10px',
          backgroundColor: isOpen ? '#1e293b' : 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          color: unreadCount > 0 ? '#38bdf8' : '#94a3b8',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = isOpen ? '#1e293b' : 'rgba(255, 255, 255, 0.05)';
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>

        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              backgroundColor: '#ef4444',
              color: '#ffffff',
              fontSize: '0.68rem',
              fontWeight: 800,
              minWidth: '18px',
              height: '18px',
              borderRadius: '999px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 4px',
              boxShadow: '0 0 10px rgba(239, 68, 68, 0.8)',
              border: '2px solid #0f172a',
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Popover (Rendered in portal to avoid sidebar clipping) */}
      {mounted && isOpen && createPortal(
        <>
          <div
            onClick={() => setIsOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.35)',
              zIndex: 999990,
            }}
          />
          <div
            style={{
              ...popoverPos,
              position: 'fixed',
              backgroundColor: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '16px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.85)',
              zIndex: 999999,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              animation: 'fadeIn 0.2s ease',
            }}
          >
          {/* Popover Header */}
          <div
            style={{
              padding: '1rem 1.25rem',
              borderBottom: '1px solid #1e293b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#0b1120',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#f8fafc' }}>
                Notifications
              </span>
              {unreadCount > 0 && (
                <span
                  style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.15)',
                    color: '#f87171',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '999px',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                  }}
                >
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#38bdf8',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div
            style={{
              display: 'flex',
              padding: '0.5rem 0.75rem',
              gap: '0.35rem',
              borderBottom: '1px solid #1e293b',
              backgroundColor: '#0f172a',
            }}
          >
            {[
              { id: 'all', label: 'All' },
              { id: 'user', label: `Users (${counts.newUsers})` },
              { id: 'trial', label: `Trials (${counts.trials})` },
              { id: 'purchase', label: `Orders (${counts.purchases})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                style={{
                  padding: '0.3rem 0.6rem',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: activeTab === tab.id ? '#1e293b' : 'transparent',
                  color: activeTab === tab.id ? '#38bdf8' : '#94a3b8',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Notifications List */}
          <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
            {filteredNotifications.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b' }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ margin: '0 auto 0.5rem', opacity: 0.5 }}>
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94a3b8' }}>All caught up!</div>
                <div style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>No new notifications in this category.</div>
              </div>
            ) : (
              filteredNotifications.map((item) => {
                const isRead = readIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => markItemAsRead(item.id, item.link)}
                    style={{
                      padding: '0.85rem 1rem',
                      display: 'flex',
                      gap: '0.75rem',
                      alignItems: 'flex-start',
                      borderBottom: '1px solid #1e293b',
                      backgroundColor: isRead ? 'transparent' : 'rgba(56, 189, 248, 0.04)',
                      cursor: 'pointer',
                      transition: 'background-color 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#1e293b';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = isRead ? 'transparent' : 'rgba(56, 189, 248, 0.04)';
                    }}
                  >
                    {getIcon(item.type)}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.2rem' }}>
                        <span
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: isRead ? 600 : 800,
                            color: isRead ? '#cbd5e1' : '#f8fafc',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.title}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: '#64748b', flexShrink: 0 }}>
                          {formatTimeAgo(item.timestamp)}
                        </span>
                      </div>
                      <p style={{ margin: '0 0 0.35rem', fontSize: '0.75rem', color: '#94a3b8', lineHeight: 1.4 }}>
                        {item.message}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '0.1rem 0.45rem',
                            borderRadius: '4px',
                            backgroundColor: `${item.badgeColor}18`,
                            color: item.badgeColor,
                            border: `1px solid ${item.badgeColor}35`,
                          }}
                        >
                          {item.badgeText}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: 600 }}>
                          View details →
                        </span>
                      </div>
                    </div>
                    {!isRead && (
                      <span
                        style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          backgroundColor: '#38bdf8',
                          marginTop: '6px',
                          flexShrink: 0,
                          boxShadow: '0 0 6px #38bdf8',
                        }}
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#0b1120',
              borderTop: '1px solid #1e293b',
              textAlign: 'center',
              fontSize: '0.72rem',
              color: '#64748b',
            }}
          >
            Auto-refreshes every 20 seconds
          </div>
        </div>
      </>,
      document.body
    )}
  </div>
);
}
