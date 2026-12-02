'use client';

import React, { useState, useMemo, useTransition } from 'react';
import Link from 'next/link';
import {
  deleteUnverifiedLead,
  deleteRegisteredUser,
  grantManualSubscription,
} from './actions';

export interface RegisteredUserItem {
  id: string;
  name: string;
  email: string;
  whatsappNumber: string | null;
  role: string;
  createdAt: string;
  isUnverified?: boolean;
  company: {
    id: string;
    name: string;
    plan: string;
    paidSeats: number;
    subscriptionStatus: string;
    trialEndsAt: string | null;
    createdAt: string;
    teamCount: number;
    isUnverified?: boolean;
  };
}

export default function NewUsersTable({
  initialUsers,
}: {
  initialUsers: RegisteredUserItem[];
}) {
  const [users, setUsers] = useState<RegisteredUserItem[]>(initialUsers);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unverified' | 'free' | 'subscribed' | 'trial'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Manual Subscription Modal State
  const [subTarget, setSubTarget] = useState<RegisteredUserItem | null>(null);
  const [subMode, setSubMode] = useState<'active' | 'trial'>('active');
  const [subPlan, setSubPlan] = useState<string>('PRO');
  const [subSeats, setSubSeats] = useState<number>(10);
  const [subDays, setSubDays] = useState<number>(30);
  const [subAmountUsd, setSubAmountUsd] = useState<string>('0');
  const [subNote, setSubNote] = useState<string>('');

  function openSubscriptionModal(item: RegisteredUserItem) {
    setActionMessage(null);
    setSubTarget(item);
    setSubMode('active');
    setSubPlan(item.company.plan && item.company.plan !== 'FREE' ? item.company.plan : 'PRO');
    setSubSeats(item.company.paidSeats > 0 ? item.company.paidSeats : 10);
    setSubDays(30);
    setSubAmountUsd('0');
    setSubNote('');
  }

  function handleGrantSubscription(e: React.FormEvent) {
    e.preventDefault();
    if (!subTarget) return;

    startTransition(async () => {
      const res = await grantManualSubscription({
        companyId: subTarget.company.id,
        mode: subMode,
        plan: subPlan,
        seatCount: subSeats,
        durationDays: subDays,
        amountUsd: Number(subAmountUsd) || 0,
        note: subNote,
      });

      if (res.success) {
        setUsers((prev) =>
          prev.map((u) =>
            u.company.id === res.companyId
              ? {
                  ...u,
                  company: {
                    ...u.company,
                    plan: res.plan,
                    paidSeats: res.paidSeats,
                    subscriptionStatus: res.subscriptionStatus,
                    trialEndsAt: res.trialEndsAt,
                  },
                }
              : u
          )
        );
        setActionMessage({ type: 'success', text: res.message });
        setSubTarget(null);
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to update subscription.' });
      }
    });
  }

  const getUserStatus = (u: RegisteredUserItem) => {
    if (u.isUnverified || u.company?.isUnverified || u.company?.subscriptionStatus === 'Unverified') {
      return {
        key: 'unverified',
        label: 'Unverified',
        color: '#eab308',
        bg: 'rgba(234, 179, 8, 0.12)',
        border: 'rgba(234, 179, 8, 0.35)',
      };
    }
    const comp = u.company;
    const isTrial = comp.subscriptionStatus === 'Trialing' || (comp.trialEndsAt && new Date(comp.trialEndsAt) > new Date());
    if (isTrial) {
      return { key: 'trial', label: 'Trialing', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.3)' };
    }
    if (comp.subscriptionStatus === 'Active' && comp.paidSeats > 0) {
      return { key: 'subscribed', label: `Active (${comp.paidSeats} Seats)`, color: '#4ade80', bg: 'rgba(74, 222, 128, 0.12)', border: 'rgba(74, 222, 128, 0.3)' };
    }
    if (comp.subscriptionStatus === 'Cancelled' || comp.subscriptionStatus === 'Frozen') {
      return { key: 'frozen', label: comp.subscriptionStatus, color: '#f87171', bg: 'rgba(248, 113, 113, 0.12)', border: 'rgba(248, 113, 113, 0.3)' };
    }
    return { key: 'free', label: 'Free Exploration', color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.12)', border: 'rgba(167, 139, 250, 0.3)' };
  };

  const stats = useMemo(() => {
    let unverified = 0;
    let free = 0;
    let subscribed = 0;
    let trial = 0;
    let withWhatsApp = 0;

    users.forEach((u) => {
      const st = getUserStatus(u);
      if (st.key === 'unverified') unverified++;
      else if (st.key === 'free') free++;
      else if (st.key === 'subscribed') subscribed++;
      else if (st.key === 'trial') trial++;

      if (u.whatsappNumber && u.whatsappNumber.trim()) withWhatsApp++;
    });

    return { total: users.length, unverified, free, subscribed, trial, withWhatsApp };
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const st = getUserStatus(u);
      if (statusFilter !== 'all') {
        if (statusFilter === 'unverified' && st.key !== 'unverified') return false;
        if (statusFilter === 'free' && st.key !== 'free') return false;
        if (statusFilter === 'subscribed' && st.key !== 'subscribed') return false;
        if (statusFilter === 'trial' && st.key !== 'trial') return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const matchesName = (u.name || '').toLowerCase().includes(q);
        const matchesEmail = (u.email || '').toLowerCase().includes(q);
        const matchesCompany = (u.company?.name || '').toLowerCase().includes(q);
        const matchesWhatsApp = (u.whatsappNumber || '').toLowerCase().includes(q);
        return matchesName || matchesEmail || matchesCompany || matchesWhatsApp;
      }

      return true;
    });
  }, [users, statusFilter, searchTerm]);

  function cleanPhone(phone: string) {
    return phone.replace(/[^0-9]/g, '');
  }

  function handleCopy(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function handleDelete(item: RegisteredUserItem) {
    const isUnv = item.isUnverified || item.company?.isUnverified;
    const msg = isUnv
      ? `Are you sure you want to delete unverified lead "${item.email}"?`
      : `Are you sure you want to delete user "${item.name || item.email}" (${item.company?.name})?`;

    if (!confirm(msg)) return;

    startTransition(async () => {
      let res;
      if (isUnv) {
        res = await deleteUnverifiedLead(item.email);
      } else {
        res = await deleteRegisteredUser(item.id);
      }

      if (res.success) {
        setUsers((prev) => prev.filter((u) => u.id !== item.id));
      } else {
        alert(res.error || 'Failed to delete');
      }
    });
  }

  function formatDate(iso: string) {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  }

  return (
    <div style={{ width: '100%', boxSizing: 'border-box' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'rgba(59, 130, 246, 0.15)', border: '1px solid rgba(59, 130, 246, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#60a5fa' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
            </div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0, color: '#f8fafc', letterSpacing: '-0.02em' }}>
              New Users & Registrations
            </h1>
          </div>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8' }}>
            All registered company accounts, verified contacts, WhatsApp numbers, unverified attempts, and live subscription status.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link
            href="/superadmin/trials"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.625rem 1rem',
              borderRadius: '8px',
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              color: '#e2e8f0',
              textDecoration: 'none',
              fontSize: '0.85rem',
              fontWeight: 600,
            }}
          >
            Review Free Trials →
          </Link>
          <Link
            href="/superadmin/tenants"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.625rem 1rem',
              borderRadius: '8px',
              backgroundColor: '#3b82f6',
              color: 'white',
              textDecoration: 'none',
              fontSize: '0.85rem',
              fontWeight: 600,
            }}
          >
            Manage Instances →
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.75rem' }}>
        <div style={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: '#64748b', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
            Total Registered
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#f8fafc' }}>
            {stats.total}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
            All accounts in system
          </div>
        </div>

        <div style={{ backgroundColor: '#0f172a', border: '1px solid rgba(234, 179, 8, 0.25)', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: '#eab308', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
            Unverified (Pending)
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#fef08a' }}>
            {stats.unverified}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
            Entered details, OTP pending
          </div>
        </div>

        <div style={{ backgroundColor: '#0f172a', border: '1px solid rgba(167, 139, 250, 0.25)', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: '#a78bfa', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
            Free Exploration
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#c4b5fd' }}>
            {stats.free}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
            Active workspace setup leads
          </div>
        </div>

        <div style={{ backgroundColor: '#0f172a', border: '1px solid rgba(74, 222, 128, 0.25)', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: '#4ade80', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
            Active Subscribed
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#86efac' }}>
            {stats.subscribed}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
            Paid active seats
          </div>
        </div>

        <div style={{ backgroundColor: '#0f172a', border: '1px solid rgba(34, 197, 94, 0.25)', borderRadius: '12px', padding: '1.25rem' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: '#22c55e', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
            WhatsApp Ready
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#4ade80' }}>
            {stats.withWhatsApp}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
            Direct 1-click contact ready
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', gap: '1rem', flexWrap: 'wrap' }}>
        {/* Status Filter Tabs */}
        <div style={{ display: 'flex', gap: '0.35rem', backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '10px', padding: '0.25rem', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'unverified', label: `Unverified (${stats.unverified})` },
            { id: 'free', label: `Free Exploration (${stats.free})` },
            { id: 'subscribed', label: `Subscribed (${stats.subscribed})` },
            { id: 'trial', label: `Trial (${stats.trial})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id as any)}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: '8px',
                border: 'none',
                background: statusFilter === tab.id ? '#3b82f6' : 'transparent',
                color: statusFilter === tab.id ? '#ffffff' : '#94a3b8',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div style={{ position: 'relative', minWidth: '320px' }}>
          <input
            type="text"
            placeholder="Search name, company, email, WhatsApp..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '0.6rem 1rem 0.6rem 2.5rem',
              backgroundColor: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '8px',
              color: '#f8fafc',
              fontSize: '0.85rem',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          <svg
            style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
        </div>
      </div>

      {/* Feedback Banner */}
      {actionMessage && (
        <div
          role="status"
          style={{
            marginBottom: '1.25rem',
            padding: '0.8rem 1.1rem',
            borderRadius: '10px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.85rem',
            fontWeight: 600,
            backgroundColor: actionMessage.type === 'success' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
            border: `1px solid ${actionMessage.type === 'success' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
            color: actionMessage.type === 'success' ? '#6ee7b7' : '#fca5a5',
          }}
        >
          <span>{actionMessage.type === 'success' ? '✓ ' : '⚠️ '}{actionMessage.text}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '1rem' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Users Table */}
      <div style={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#131e33', borderBottom: '1px solid #1e293b', color: '#94a3b8', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <th style={{ padding: '0.85rem 1.25rem' }}>User / Admin</th>
                <th style={{ padding: '0.85rem 1rem' }}>Company</th>
                <th style={{ padding: '0.85rem 1rem' }}>Email & Verification</th>
                <th style={{ padding: '0.85rem 1rem' }}>WhatsApp Number</th>
                <th style={{ padding: '0.85rem 1rem' }}>Status</th>
                <th style={{ padding: '0.85rem 1rem' }}>Date & Time</th>
                <th style={{ padding: '0.85rem 1.25rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '3.5rem 1rem', textAlign: 'center', color: '#64748b' }}>
                    <div style={{ fontSize: '1rem', fontWeight: 600, color: '#94a3b8', marginBottom: '0.5rem' }}>
                      No users found
                    </div>
                    <div>{searchTerm ? `No users match "${searchTerm}"` : 'User registrations and unverified attempts will appear here.'}</div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((item) => {
                  const status = getUserStatus(item);
                  const isUnv = status.key === 'unverified';
                  const cleanWh = item.whatsappNumber ? cleanPhone(item.whatsappNumber) : '';
                  const initials = (item.name || item.email || 'U').substring(0, 2).toUpperCase();

                  const whatsappMessage = isUnv
                    ? `Hello ${item.name || ''}, we noticed you started creating your TrackMyCursor workspace for "${item.company?.name}". Do you need any assistance verifying your email or completing setup?`
                    : `Hello ${item.name || ''}, this is TrackMyCursor support. How can we help your team onboard?`;

                  return (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: '1px solid #1e293b',
                        transition: 'background-color 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#131c31')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      {/* Name / Avatar / Role */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '9999px',
                              backgroundColor: isUnv ? '#1e2433' : '#1e293b',
                              border: isUnv ? '1px dashed #eab308' : '1px solid #334155',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: isUnv ? '#eab308' : '#38bdf8',
                              fontWeight: 700,
                              fontSize: '0.8rem',
                              flexShrink: 0,
                            }}
                          >
                            {initials}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.9rem' }}>
                              {item.name || 'Anonymous User'}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.15rem' }}>
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  padding: '0.1rem 0.4rem',
                                  borderRadius: '4px',
                                  backgroundColor: isUnv
                                    ? 'rgba(234, 179, 8, 0.15)'
                                    : item.role === 'ADMIN'
                                    ? 'rgba(59, 130, 246, 0.15)'
                                    : 'rgba(148, 163, 184, 0.1)',
                                  color: isUnv ? '#facc15' : item.role === 'ADMIN' ? '#60a5fa' : '#94a3b8',
                                  fontWeight: 600,
                                }}
                              >
                                {isUnv ? 'Pending Signup' : item.role}
                              </span>
                              {item.company?.teamCount > 1 && (
                                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                  ({item.company.teamCount} members)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Company Name */}
                      <td style={{ padding: '1rem' }}>
                        <div style={{ fontWeight: 600, color: '#e2e8f0' }}>
                          {item.company?.name || '—'}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.15rem' }}>
                          {isUnv ? 'Registration Incomplete' : `ID: ${item.company?.id?.substring(0, 10)}...`}
                        </div>
                      </td>

                      {/* Email */}
                      <td style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ color: '#cbd5e1', fontWeight: 500 }}>{item.email}</span>
                          <button
                            onClick={() => handleCopy(item.email, `email-${item.id}`)}
                            title="Copy email"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: copiedId === `email-${item.id}` ? '#4ade80' : '#64748b',
                              cursor: 'pointer',
                              padding: '2px',
                              display: 'inline-flex',
                            }}
                          >
                            {copiedId === `email-${item.id}` ? (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                            ) : (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                            )}
                          </button>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.2rem' }}>
                          {isUnv ? (
                            <>
                              <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#eab308' }} />
                              <span style={{ fontSize: '0.7rem', color: '#facc15', fontWeight: 600 }}>Email Verification Pending</span>
                            </>
                          ) : (
                            <>
                              <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#22c55e' }} />
                              <span style={{ fontSize: '0.7rem', color: '#4ade80', fontWeight: 600 }}>OTP Verified</span>
                            </>
                          )}
                        </div>
                      </td>

                      {/* WhatsApp Number */}
                      <td style={{ padding: '1rem' }}>
                        {item.whatsappNumber ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ color: '#f8fafc', fontWeight: 600, fontFamily: 'monospace' }}>
                              {item.whatsappNumber}
                            </span>
                            <a
                              href={`https://wa.me/${cleanWh}?text=${encodeURIComponent(whatsappMessage)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Chat on WhatsApp"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: '26px',
                                height: '26px',
                                borderRadius: '6px',
                                backgroundColor: 'rgba(34, 197, 94, 0.15)',
                                color: '#22c55e',
                                textDecoration: 'none',
                                transition: 'all 0.15s ease',
                              }}
                            >
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.664-.698c.969.586 1.761.859 2.796.859 3.179 0 5.768-2.587 5.768-5.766 0-3.18-2.588-5.766-5.768-5.766zm9.969 5.766c0 5.514-4.486 10-10 10-1.802 0-3.488-.479-4.945-1.312l-5.055 1.374 1.399-4.938c-.908-1.503-1.424-3.267-1.424-5.124 0-5.514 4.486-10 10-10 5.514 0 10 4.486 10 10z"/>
                              </svg>
                            </a>
                          </div>
                        ) : (
                          <span style={{ color: '#64748b', fontSize: '0.78rem' }}>Not provided</span>
                        )}
                      </td>

                      {/* Status */}
                      <td style={{ padding: '1rem' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.25rem 0.65rem',
                            borderRadius: '9999px',
                            backgroundColor: status.bg,
                            border: `1px solid ${status.border}`,
                            color: status.color,
                            fontSize: '0.75rem',
                            fontWeight: 700,
                          }}
                        >
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: status.color }} />
                          {status.label}
                        </span>
                      </td>

                      {/* Registered Date */}
                      <td style={{ padding: '1rem', color: '#94a3b8', fontSize: '0.8rem' }}>
                        {formatDate(item.createdAt)}
                      </td>

                      {/* Direct Actions */}
                      <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          {!isUnv && status.key !== 'subscribed' && (
                            <button
                              type="button"
                              onClick={() => openSubscriptionModal(item)}
                              disabled={isPending}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                padding: '0.4rem 0.7rem',
                                borderRadius: '6px',
                                backgroundColor: 'rgba(14, 165, 233, 0.16)',
                                border: '1px solid rgba(56, 189, 248, 0.4)',
                                color: '#38bdf8',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              + Subscription
                            </button>
                          )}

                          {item.whatsappNumber && (
                            <a
                              href={`https://wa.me/${cleanWh}?text=${encodeURIComponent(whatsappMessage)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.4rem 0.75rem',
                                borderRadius: '6px',
                                backgroundColor: 'rgba(34, 197, 94, 0.15)',
                                border: '1px solid rgba(34, 197, 94, 0.3)',
                                color: '#4ade80',
                                textDecoration: 'none',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                              }}
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.664-.698c.969.586 1.761.859 2.796.859 3.179 0 5.768-2.587 5.768-5.766 0-3.18-2.588-5.766-5.768-5.766zm9.969 5.766c0 5.514-4.486 10-10 10-1.802 0-3.488-.479-4.945-1.312l-5.055 1.374 1.399-4.938c-.908-1.503-1.424-3.267-1.424-5.124 0-5.514 4.486-10 10-10 5.514 0 10 4.486 10 10z"/>
                              </svg>
                              WhatsApp
                            </a>
                          )}

                          <a
                            href={`mailto:${item.email}?subject=${encodeURIComponent(
                              isUnv ? `Complete your TrackMyCursor workspace setup` : `Welcome to TrackMyCursor`
                            )}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.4rem 0.65rem',
                              borderRadius: '6px',
                              backgroundColor: '#1e293b',
                              border: '1px solid #334155',
                              color: '#cbd5e1',
                              textDecoration: 'none',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                              <polyline points="22,6 12,13 2,6"/>
                            </svg>
                            Email
                          </a>

                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            disabled={isPending}
                            title={isUnv ? 'Delete unverified lead' : 'Delete user account'}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '28px',
                              height: '28px',
                              borderRadius: '6px',
                              backgroundColor: 'rgba(239, 68, 68, 0.1)',
                              border: '1px solid rgba(239, 68, 68, 0.25)',
                              color: '#f87171',
                              cursor: 'pointer',
                              padding: 0,
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6"/>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Subscription Grant Modal */}
      {subTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 1000,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '500px',
              backgroundColor: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '16px',
              padding: '1.5rem',
              color: '#f8fafc',
              boxShadow: '0 24px 48px rgba(0, 0, 0, 0.45)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
                  Add / Update Subscription
                </h2>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: '#94a3b8' }}>
                  {subTarget.company.name} ({subTarget.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTarget(null)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.1rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleGrantSubscription} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.4rem' }}>
                  Activation Type
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setSubMode('active');
                      if (subDays === 14) setSubDays(30);
                    }}
                    style={{
                      padding: '0.55rem',
                      borderRadius: '8px',
                      border: `1px solid ${subMode === 'active' ? '#10b981' : '#334155'}`,
                      backgroundColor: subMode === 'active' ? 'rgba(16, 185, 129, 0.16)' : '#0a0f1c',
                      color: subMode === 'active' ? '#34d399' : '#94a3b8',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    Active Subscription
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubMode('trial');
                      setSubDays(14);
                      setSubAmountUsd('0');
                    }}
                    style={{
                      padding: '0.55rem',
                      borderRadius: '8px',
                      border: `1px solid ${subMode === 'trial' ? '#38bdf8' : '#334155'}`,
                      backgroundColor: subMode === 'trial' ? 'rgba(56, 189, 248, 0.16)' : '#0a0f1c',
                      color: subMode === 'trial' ? '#38bdf8' : '#94a3b8',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    Free Trial
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.4rem' }}>
                    Plan
                  </label>
                  <select
                    value={subPlan}
                    onChange={(e) => setSubPlan(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: '#0a0f1c',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '0.85rem',
                    }}
                  >
                    <option value="PRO">PRO</option>
                    <option value="ENTERPRISE">ENTERPRISE</option>
                    <option value="DEALMIRROR_T1">DealMirror Tier 1</option>
                    <option value="DEALMIRROR_T2">DealMirror Tier 2</option>
                    <option value="DEALMIRROR_T3">DealMirror Tier 3</option>
                    <option value="APPSUMO_T1">AppSumo Tier 1</option>
                    <option value="APPSUMO_T2">AppSumo Tier 2</option>
                    <option value="APPSUMO_T3">AppSumo Tier 3</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.4rem' }}>
                    Seats
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    required
                    value={subSeats}
                    onChange={(e) => setSubSeats(Math.max(1, Number(e.target.value) || 1))}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: '#0a0f1c',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.4rem' }}>
                    Duration (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={36500}
                    required
                    value={subDays}
                    onChange={(e) => setSubDays(Math.max(1, Number(e.target.value) || 1))}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: '#0a0f1c',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                  <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                    {[
                      { label: '14d', d: 14 },
                      { label: '30d', d: 30 },
                      { label: '1y', d: 365 },
                      { label: 'Lifetime', d: 36500 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setSubDays(preset.d)}
                        style={{
                          padding: '2px 7px',
                          borderRadius: '5px',
                          border: '1px solid #334155',
                          backgroundColor: subDays === preset.d ? '#1e293b' : 'transparent',
                          color: subDays === preset.d ? '#38bdf8' : '#94a3b8',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.4rem' }}>
                    Amount Paid ($ USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={subMode === 'trial'}
                    value={subAmountUsd}
                    onChange={(e) => setSubAmountUsd(e.target.value)}
                    placeholder="0"
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: '#0a0f1c',
                      border: '1px solid #334155',
                      color: '#f8fafc',
                      fontSize: '0.85rem',
                      opacity: subMode === 'trial' ? 0.5 : 1,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.4rem' }}>
                  Note / Payment Reference (optional)
                </label>
                <input
                  type="text"
                  value={subNote}
                  onChange={(e) => setSubNote(e.target.value)}
                  placeholder="e.g. Paid via bKash / Bank / Complimentary"
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    backgroundColor: '#0a0f1c',
                    border: '1px solid #334155',
                    color: '#f8fafc',
                    fontSize: '0.85rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setSubTarget(null)}
                  style={{
                    padding: '0.6rem 1rem',
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    backgroundColor: 'transparent',
                    color: '#cbd5e1',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  style={{
                    padding: '0.6rem 1.25rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: subMode === 'trial' ? '#0ea5e9' : '#10b981',
                    color: subMode === 'trial' ? '#ffffff' : '#022c22',
                    fontWeight: 800,
                    fontSize: '0.85rem',
                    cursor: isPending ? 'wait' : 'pointer',
                  }}
                >
                  {isPending ? 'Saving...' : subMode === 'trial' ? 'Activate Trial' : 'Activate Subscription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
