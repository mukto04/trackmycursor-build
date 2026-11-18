'use client';

import React, { useState, useTransition } from 'react';
import {
  softDeleteCompany,
  restoreCompany,
  editCompany,
  recordManualPayment,
  extendTrial,
  toggleFreezeCompany,
  generateAdminResetLink,
} from './actions';
import { Button } from '@/components/ui/Button';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { PremiumSelect } from '@/components/ui/PremiumSelect';

export type CompanyActionModel = {
  id: string;
  name: string;
  plan?: string;
  paidSeats: number;
  endDate: Date | string | null;
  subscriptionStatus: string;
  adminId?: string | null;
  adminName?: string;
  adminEmail?: string;
  monthlySeatPrice?: number;
};

export default function CompanyActionButtons({ company }: { company: CompanyActionModel }) {
  const [isPending, startTransition] = useTransition();
  const [isEditModalOpen, setEditModalOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<'delete' | 'payment' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedState, setCopiedState] = useState<'password' | 'link' | null>(null);
  const [resetLinkNotice, setResetLinkNotice] = useState<string | null>(null);
  const [generatingLink, setGeneratingLink] = useState(false);

  const computeRemainingDays = () => {
    if (!company.endDate) return 30;
    const diffTime = new Date(company.endDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  };

  const [editForm, setEditForm] = useState({
    companyName: company.name,
    adminName: company.adminName || '',
    adminEmail: company.adminEmail || '',
    adminPassword: '',
    employeeCount: String(company.paidSeats),
    validityDays: String(computeRemainingDays()),
    plan: company.plan || 'PRO',
    monthlySeatPrice: String(company.monthlySeatPrice ?? 1),
  });

  const openEditModal = () => {
    setFormError(null);
    setShowPassword(false);
    setCopiedState(null);
    setResetLinkNotice(null);
    setEditForm({
      companyName: company.name,
      adminName: company.adminName || '',
      adminEmail: company.adminEmail || '',
      adminPassword: '',
      employeeCount: String(company.paidSeats),
      validityDays: String(computeRemainingDays()),
      plan: company.plan || 'PRO',
      monthlySeatPrice: String(company.monthlySeatPrice ?? 1),
    });
    setEditModalOpen(true);
  };

  const handleGeneratePassword = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const nums = '23456789';
    const syms = '@#$%&*';
    const all = upper + lower + nums + syms;
    const picks = [
      upper[Math.floor(Math.random() * upper.length)],
      lower[Math.floor(Math.random() * lower.length)],
      nums[Math.floor(Math.random() * nums.length)],
      syms[Math.floor(Math.random() * syms.length)],
    ];
    for (let i = 0; i < 8; i++) {
      picks.push(all[Math.floor(Math.random() * all.length)]);
    }
    const generated = picks.sort(() => Math.random() - 0.5).join('');
    setEditForm((prev) => ({ ...prev, adminPassword: generated }));
    setShowPassword(true);
    setCopiedState(null);
  };

  const handleCopyPassword = async () => {
    if (!editForm.adminPassword) return;
    try {
      await navigator.clipboard.writeText(editForm.adminPassword);
      setCopiedState('password');
      setTimeout(() => setCopiedState(null), 2200);
    } catch {
      setFormError('Unable to copy to clipboard. Please copy manually.');
    }
  };

  const handleGenerateResetLink = async () => {
    if (!company.adminId) return;
    setFormError(null);
    setGeneratingLink(true);
    try {
      const res = await generateAdminResetLink(company.adminId, window.location.origin);
      if (res.success && 'resetUrl' in res && res.resetUrl) {
        try {
          await navigator.clipboard.writeText(res.resetUrl);
          setCopiedState('link');
          setTimeout(() => setCopiedState(null), 2600);
        } catch {
          // Clipboard may be blocked; link is still displayed below
        }
        setResetLinkNotice(res.resetUrl);
      } else {
        setFormError(res.error || 'Failed to generate reset link.');
      }
    } finally {
      setGeneratingLink(false);
    }
  };

  const isDeleted = company.subscriptionStatus === 'Deleted';
  const hasPendingPayment = company.subscriptionStatus === 'Payment Pending';

  const confirmDelete = () => {
    setConfirmation(null);
    startTransition(async () => {
      await softDeleteCompany(company.id);
    });
  };

  const handleRestore = () => {
    startTransition(async () => {
      await restoreCompany(company.id);
    });
  };

  const confirmManualPayment = () => {
    setConfirmation(null);
    startTransition(async () => {
      const result = await recordManualPayment(company.id);
      if (!result.success) alert(result.error || 'Unable to record manual payment.');
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const employeeCount = Number(editForm.employeeCount);
    const validityDays = Number(editForm.validityDays);
    const monthlySeatPrice = Number(editForm.monthlySeatPrice);

    if (
      !editForm.companyName.trim() ||
      !Number.isInteger(employeeCount) ||
      employeeCount < 1 ||
      !Number.isInteger(validityDays) ||
      validityDays < 0 ||
      !Number.isFinite(monthlySeatPrice) ||
      monthlySeatPrice < 0
    ) {
      setFormError('Please enter valid company name, seats, validity days, and monthly price.');
      return;
    }

    if (editForm.adminPassword && editForm.adminPassword.length < 6) {
      setFormError('New password must be at least 6 characters.');
      return;
    }

    startTransition(async () => {
      const res = await editCompany(company.id, {
        companyName: editForm.companyName,
        adminId: company.adminId,
        adminName: editForm.adminName,
        adminEmail: editForm.adminEmail,
        adminPassword: editForm.adminPassword,
        employeeCount,
        validityDays,
        plan: editForm.plan,
        monthlySeatPrice,
      });

      if (res.success) {
        setEditModalOpen(false);
      } else {
        setFormError(res.error || 'Failed to update client subscription.');
      }
    });
  };

  const actionBtnStyle: React.CSSProperties = {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '1.15rem',
    opacity: isPending ? 0.5 : 0.85,
    transition: 'opacity 0.2s',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.72rem 0.9rem',
    borderRadius: '10px',
    border: '1px solid #334155',
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    fontSize: '0.88rem',
    outline: 'none',
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#94a3b8',
    marginBottom: '0.45rem',
  };

  return (
    <>
      {isDeleted ? (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button
            type="button"
            style={{
              ...actionBtnStyle,
              fontSize: '0.82rem',
              fontWeight: 700,
              background: '#3b82f6',
              color: 'white',
              padding: '0.35rem 0.7rem',
              borderRadius: '6px',
            }}
            onClick={handleRestore}
            disabled={isPending}
            title="Restore"
          >
            ↺ Restore
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          {company.subscriptionStatus === 'Frozen' && (
            <button
              type="button"
              style={{
                ...actionBtnStyle,
                fontSize: '0.75rem',
                background: '#ef4444',
                color: 'white',
                padding: '0.35rem 0.55rem',
                borderRadius: '6px',
                fontWeight: 700,
              }}
              onClick={() => startTransition(async () => { await toggleFreezeCompany(company.id, false); })}
              disabled={isPending}
              title="Unfreeze this workspace"
            >
              Unfreeze
            </button>
          )}
          {company.subscriptionStatus === 'Trialing' && (
            <button
              type="button"
              style={{
                ...actionBtnStyle,
                fontSize: '0.75rem',
                background: '#3b82f6',
                color: 'white',
                padding: '0.35rem 0.55rem',
                borderRadius: '6px',
                fontWeight: 700,
              }}
              onClick={() => startTransition(async () => { await extendTrial(company.id, 7); })}
              disabled={isPending}
              title="Extend free trial by 7 days"
            >
              +7d Trial
            </button>
          )}
          {hasPendingPayment && (
            <button
              type="button"
              style={{
                ...actionBtnStyle,
                fontSize: '0.78rem',
                background: '#16a34a',
                color: 'white',
                padding: '0.4rem 0.55rem',
                borderRadius: '6px',
                fontWeight: 700,
              }}
              onClick={() => setConfirmation('payment')}
              disabled={isPending}
              title="Record manual payment"
            >
              Record Payment
            </button>
          )}
          <button type="button" style={actionBtnStyle} onClick={openEditModal} disabled={isPending} title="Edit Client & Subscription">
            ✏️
          </button>
          <button type="button" style={actionBtnStyle} onClick={() => setConfirmation('delete')} disabled={isPending} title="Move to Trash Bin">
            🗑️
          </button>
        </div>
      )}

      {/* Full Subscription & Client Edit Modal */}
      {isEditModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#0f172a',
              padding: '1.75rem 2rem',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '640px',
              maxHeight: '92vh',
              overflowY: 'auto',
              border: '1px solid #334155',
              color: 'white',
              boxShadow: '0 24px 55px rgba(0, 0, 0, 0.65)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.35rem' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#60a5fa', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Manage Subscription
                </div>
                <h3 style={{ margin: '0.2rem 0 0', fontSize: '1.3rem', fontWeight: 800 }}>
                  Edit Client &amp; Plan Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {formError && (
              <div
                style={{
                  marginBottom: '1rem',
                  padding: '0.7rem 0.95rem',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(239, 68, 68, 0.14)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  color: '#fca5a5',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Company Name</label>
                <input
                  type="text"
                  value={editForm.companyName}
                  onChange={(e) => setEditForm({ ...editForm, companyName: e.target.value })}
                  required
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Admin Name</label>
                <input
                  type="text"
                  value={editForm.adminName}
                  onChange={(e) => setEditForm({ ...editForm, adminName: e.target.value })}
                  placeholder="Admin full name"
                  disabled={!company.adminId}
                  style={{ ...inputStyle, opacity: company.adminId ? 1 : 0.5 }}
                />
              </div>

              <div>
                <label style={labelStyle}>Admin Email</label>
                <input
                  type="email"
                  value={editForm.adminEmail}
                  onChange={(e) => setEditForm({ ...editForm, adminEmail: e.target.value })}
                  placeholder="admin@company.com"
                  disabled={!company.adminId}
                  style={{ ...inputStyle, opacity: company.adminId ? 1 : 0.5 }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <label style={{ ...labelStyle, marginBottom: 0 }}>New Password (Optional)</label>
                  {company.adminId && (
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        type="button"
                        onClick={handleGeneratePassword}
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: '#60a5fa',
                          backgroundColor: 'rgba(59, 130, 246, 0.14)',
                          border: '1px solid rgba(59, 130, 246, 0.3)',
                          borderRadius: '6px',
                          padding: '0.15rem 0.48rem',
                          cursor: 'pointer',
                        }}
                      >
                        ⚡ Generate
                      </button>
                      {editForm.adminPassword && (
                        <button
                          type="button"
                          onClick={handleCopyPassword}
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: copiedState === 'password' ? '#34d399' : '#cbd5e1',
                            backgroundColor: 'rgba(148, 163, 184, 0.12)',
                            border: '1px solid #334155',
                            borderRadius: '6px',
                            padding: '0.15rem 0.48rem',
                            cursor: 'pointer',
                          }}
                        >
                          {copiedState === 'password' ? '✓ Copied' : '📋 Copy'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={editForm.adminPassword}
                    onChange={(e) => setEditForm({ ...editForm, adminPassword: e.target.value })}
                    placeholder="Leave blank to keep current"
                    disabled={!company.adminId}
                    style={{ ...inputStyle, paddingRight: '2.5rem', opacity: company.adminId ? 1 : 0.5 }}
                  />
                  {company.adminId && (
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute',
                        right: '0.6rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: '#94a3b8',
                        cursor: 'pointer',
                        fontSize: '0.95rem',
                        padding: '0.15rem',
                      }}
                    >
                      {showPassword ? '🙈' : '👁'}
                    </button>
                  )}
                </div>
              </div>

              {company.adminId && (
                <div
                  style={{
                    gridColumn: '1 / -1',
                    padding: '0.75rem 0.95rem',
                    borderRadius: '10px',
                    backgroundColor: '#111a2e',
                    border: '1px solid #1e293b',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#e2e8f0' }}>
                        Forgot Password Recovery
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        Passwords are encrypted with one-way bcrypt. Generate a 30-min reset link to share with the client.
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={generatingLink}
                      onClick={handleGenerateResetLink}
                      style={{
                        padding: '0.42rem 0.85rem',
                        borderRadius: '8px',
                        border: '1px solid rgba(59, 130, 246, 0.35)',
                        backgroundColor: 'rgba(59, 130, 246, 0.14)',
                        color: copiedState === 'link' ? '#34d399' : '#60a5fa',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: generatingLink ? 'wait' : 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {generatingLink
                        ? 'Generating...'
                        : copiedState === 'link'
                        ? '✓ Reset Link Copied'
                        : '🔗 Copy Reset Link'}
                    </button>
                  </div>
                  {resetLinkNotice && (
                    <div
                      style={{
                        fontSize: '0.72rem',
                        fontFamily: 'monospace',
                        color: '#93c5fd',
                        backgroundColor: '#0a0f1c',
                        border: '1px solid #1e293b',
                        borderRadius: '6px',
                        padding: '0.45rem 0.65rem',
                        wordBreak: 'break-all',
                      }}
                    >
                      {resetLinkNotice}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label style={labelStyle}>Employee Count (Seats)</label>
                <input
                  type="number"
                  min="1"
                  value={editForm.employeeCount}
                  onChange={(e) => setEditForm({ ...editForm, employeeCount: e.target.value })}
                  required
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Validity (Days)</label>
                <input
                  type="number"
                  min="0"
                  value={editForm.validityDays}
                  onChange={(e) => setEditForm({ ...editForm, validityDays: e.target.value })}
                  required
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Plan</label>
                <PremiumSelect
                  theme="dark"
                  value={editForm.plan}
                  onChange={(val) => setEditForm({ ...editForm, plan: val })}
                  options={[
                    { value: 'PRO', label: 'Pro', badge: 'Standard', description: 'Full team tracking & screenshots' },
                    { value: 'ENTERPRISE', label: 'Enterprise', badge: 'Scale', description: 'Priority support & large teams' },
                    { value: 'FREE', label: 'Free', description: 'Trial / limited workspace' },
                  ]}
                />
              </div>

              <div>
                <label style={labelStyle}>Monthly Price Per Seat (USD)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editForm.monthlySeatPrice}
                  onChange={(e) => setEditForm({ ...editForm, monthlySeatPrice: e.target.value })}
                  required
                  style={inputStyle}
                />
              </div>

              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', paddingTop: '1rem', borderTop: '1px solid #1e293b' }}>
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  style={{
                    background: 'transparent',
                    border: '1px solid #334155',
                    color: '#e2e8f0',
                    padding: '0.6rem 1.2rem',
                    borderRadius: '8px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <Button type="submit" disabled={isPending} style={{ backgroundColor: '#3b82f6', padding: '0.6rem 1.5rem' }}>
                  {isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={confirmation === 'delete'}
        title="Move company to Trash Bin?"
        description={`${company.name} will be removed from the active company list. You can restore it later from the Trash Bin.`}
        confirmLabel="Move to Trash Bin"
        tone="danger"
        busy={isPending}
        onCancel={() => setConfirmation(null)}
        onConfirm={confirmDelete}
      />
      <ConfirmationDialog
        open={confirmation === 'payment'}
        title="Record manual payment?"
        description={`This confirms payment for ${company.name}, activates its subscription, and records the payment in the billing history.`}
        confirmLabel="Confirm Payment"
        tone="success"
        busy={isPending}
        onCancel={() => setConfirmation(null)}
        onConfirm={confirmManualPayment}
      />
    </>
  );
}
