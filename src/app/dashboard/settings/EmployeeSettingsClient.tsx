'use client';

import React, { useState, useRef, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { updateUserAvatar, removeUserAvatar, updateUserName, changePassword } from '@/app/actions/settings';

interface EmployeeSettingsClientProps {
  user: {
    id: string;
    name: string | null;
    email: string;
    avatarUrl: string | null;
    companyName: string;
    createdAt: string;
  };
  trackingRules?: {
    idleTimeoutMinutes: number;
    isCustomIdle: boolean;
    captureIntervalMinutes: number;
    isCustomCapture: boolean;
    screenshotsEnabled: boolean;
    isUserDisabled: boolean;
  };
}

const cardStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '16px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
  padding: '1.5rem',
};

export default function EmployeeSettingsClient({ user, trackingRules }: EmployeeSettingsClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Dynamic tracking policies from company / admin
  const idleTimeout = trackingRules?.idleTimeoutMinutes ?? 10;
  const isCustomIdle = trackingRules?.isCustomIdle ?? false;
  const captureInterval = trackingRules?.captureIntervalMinutes ?? 5;
  const isCustomCapture = trackingRules?.isCustomCapture ?? false;
  const screenshotsEnabled = (trackingRules?.screenshotsEnabled ?? true) && !trackingRules?.isUserDisabled;
  const isTrackingSuspended = trackingRules?.isUserDisabled ?? false;

  let idleDisplay = `${idleTimeout} Minutes`;
  let idleSubtext = `Automatic idle deduction after ${idleTimeout}m inactivity`;
  if (idleTimeout === 0) {
    idleDisplay = 'Disabled';
    idleSubtext = 'Never auto-pause on inactivity';
  } else if (idleTimeout === 1) {
    idleDisplay = '1 Minute';
    idleSubtext = 'Automatic idle deduction after 1m inactivity';
  }

  let captureDisplay = `Every ${captureInterval} Mins`;
  let captureSubtext = 'Periodic background screen sync';
  if (!screenshotsEnabled) {
    captureDisplay = 'Disabled';
    captureSubtext = 'Screenshots turned off by administrator';
  } else if (captureInterval === 1) {
    captureDisplay = 'Every 1 Min';
  }

  let activityDisplay = 'Active While Working';
  let activityColor = '#16a34a';
  let activitySubtext = 'Stops immediately on pause / stop';
  if (isTrackingSuspended) {
    activityDisplay = 'Suspended';
    activityColor = '#ef4444';
    activitySubtext = 'Tracking disabled by administrator';
  }

  // Avatar states
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user.avatarUrl);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Name states
  const [name, setName] = useState(user.name || '');
  const [nameLoading, setNameLoading] = useState(false);
  const [nameMsg, setNameMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Password states
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPass, setShowOldPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [passMsg, setPassMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Image compressor helper: shrinks image to max 400x400 WebP/JPEG (~30KB)
  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 400;
          let w = img.width;
          let h = img.height;
          if (w > h) {
            if (w > maxDim) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            }
          } else {
            if (h > maxDim) {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(event.target?.result as string);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          resolve(dataUrl);
        };
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = event.target?.result as string;
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const handleAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarLoading(true);
    setAvatarMsg(null);

    try {
      const compressedBase64 = await compressImage(file);
      const res = await updateUserAvatar(user.id, compressedBase64);
      if (res?.error) {
        setAvatarMsg({ text: res.error, type: 'error' });
      } else {
        setAvatarPreview(compressedBase64);
        setAvatarMsg({ text: 'Profile picture updated successfully!', type: 'success' });
        router.refresh();
      }
    } catch {
      setAvatarMsg({ text: 'Unable to process image. Please try another image.', type: 'error' });
    } finally {
      setAvatarLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    if (!confirm('Are you sure you want to remove your profile picture?')) return;
    setAvatarLoading(true);
    setAvatarMsg(null);
    try {
      const res = await removeUserAvatar(user.id);
      if (res?.error) {
        setAvatarMsg({ text: res.error, type: 'error' });
      } else {
        setAvatarPreview(null);
        setAvatarMsg({ text: 'Profile picture removed.', type: 'success' });
        router.refresh();
      }
    } catch {
      setAvatarMsg({ text: 'Failed to remove avatar.', type: 'error' });
    } finally {
      setAvatarLoading(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameMsg({ text: 'Name cannot be empty', type: 'error' });
      return;
    }

    setNameLoading(true);
    setNameMsg(null);
    try {
      const res = await updateUserName(user.id, name.trim());
      if (res?.error) {
        setNameMsg({ text: res.error, type: 'error' });
      } else {
        setNameMsg({ text: 'Profile name updated successfully!', type: 'success' });
        router.refresh();
      }
    } catch {
      setNameMsg({ text: 'Failed to update name.', type: 'error' });
    } finally {
      setNameLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);

    if (newPassword.length < 8) {
      setPassMsg({ text: 'New password must be at least 8 characters long.', type: 'error' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPassMsg({ text: 'New passwords do not match. Please verify.', type: 'error' });
      return;
    }

    setPassLoading(true);
    try {
      const res = await changePassword(user.id, oldPassword, newPassword);
      if (res?.error) {
        setPassMsg({ text: res.error, type: 'error' });
      } else {
        setPassMsg({ text: 'Password changed successfully! Keep it safe.', type: 'success' });
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch {
      setPassMsg({ text: 'Failed to change password. Please try again.', type: 'error' });
    } finally {
      setPassLoading(false);
    }
  };

  const initials = (name || user.email || 'EM').substring(0, 2).toUpperCase();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem', width: '100%', paddingBottom: '3rem' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .set-btn-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          padding: 0.65rem 1.25rem;
          background-color: #14b268;
          color: #ffffff;
          border-radius: 9px;
          font-size: 0.85rem;
          font-weight: 700;
          border: none;
          cursor: pointer;
          box-shadow: 0 2px 4px rgba(37, 99, 235, 0.25);
          transition: all 0.15s ease;
        }
        .set-btn-primary:hover:not(:disabled) {
          background-color: #109858;
        }
        .set-btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .set-btn-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          padding: 0.65rem 1.15rem;
          background-color: #f8fafc;
          color: #334155;
          border: 1px solid #cbd5e1;
          border-radius: 9px;
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .set-btn-secondary:hover:not(:disabled) {
          background-color: #e2e8f0;
          color: #0f172a;
        }
        .set-input {
          width: 100%;
          padding: 0.65rem 0.85rem;
          border-radius: 9px;
          border: 1px solid #cbd5e1;
          font-size: 0.85rem;
          color: #0f172a;
          outline: none;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
          background-color: #ffffff;
        }
        .set-input:focus {
          border-color: #14b268;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
        }
        @media (max-width: 900px) {
          .set-grid-2col {
            grid-template-columns: 1fr !important;
          }
        }
      `,
        }}
      />

      {/* HEADER */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
              My Settings
            </h1>
            <p style={{ color: '#64748b', fontSize: '0.86rem', margin: '0.25rem 0 0' }}>
              Manage your personal identity, avatar image, and security credentials
            </p>
          </div>

          <Link
            href="/dashboard"
            prefetch={false}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.5rem 0.95rem',
              backgroundColor: '#f8fafc',
              color: '#334155',
              borderRadius: '9px',
              fontSize: '0.825rem',
              fontWeight: 600,
              textDecoration: 'none',
              border: '1px solid #cbd5e1',
            }}
          >
            ← Back to Dashboard
          </Link>
        </div>
      </div>

      {/* USER PROFILE HERO IDENTITY CARD */}
      <div style={{ ...cardStyle, background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            {/* Avatar Preview */}
            <div
              style={{
                width: '76px',
                height: '76px',
                borderRadius: '50%',
                backgroundColor: '#14b268',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '1.65rem',
                color: '#ffffff',
                border: '3px solid #ffffff',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
                overflow: 'hidden',
                flexShrink: 0,
                backgroundImage: avatarPreview ? `url(${avatarPreview})` : 'none',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              {!avatarPreview && initials}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  {name || user.email}
                </h2>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' }}>
                  ● Active Employee
                </span>
              </div>
              <p style={{ color: '#64748b', fontSize: '0.85rem', margin: '0.2rem 0 0' }}>
                {user.email} • Assigned to <span style={{ fontWeight: 700, color: '#1e293b' }}>{user.companyName}</span>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ padding: '0.65rem 1rem', borderRadius: '10px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', fontSize: '0.78rem' }}>
              <div style={{ color: '#64748b' }}>Member Since</div>
              <div style={{ fontWeight: 700, color: '#0f172a', marginTop: '0.15rem' }}>
                {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </div>
            </div>
            <div
              style={{
                padding: '0.65rem 1rem',
                borderRadius: '10px',
                backgroundColor: isTrackingSuspended ? '#fef2f2' : '#eff6ff',
                border: `1px solid ${isTrackingSuspended ? '#fecaca' : '#bfdbfe'}`,
                fontSize: '0.78rem',
              }}
            >
              <div style={{ color: isTrackingSuspended ? '#dc2626' : '#109858' }}>Desktop Sync</div>
              <div style={{ fontWeight: 700, color: isTrackingSuspended ? '#991b1b' : '#1e40af', marginTop: '0.15rem' }}>
                {isTrackingSuspended ? '⏸️ Access Paused' : '✓ Ready to Track'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2-COLUMN SETTINGS SECTIONS */}
      <div className="set-grid-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
        {/* COLUMN 1: PROFILE PICTURE & NAME */}
        <div style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.15rem', paddingBottom: '0.75rem', borderBottom: '1px solid #f1f5f9' }}>
            <span style={{ fontSize: '1.25rem' }}>👤</span>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Profile &amp; Display Name
              </h2>
              <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.15rem 0 0' }}>
                Customize how your name and avatar appear to your team
              </p>
            </div>
          </div>

          {/* Avatar Upload Box */}
          <div style={{ marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.75rem' }}>
              Profile Avatar
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.15rem', flexWrap: 'wrap' }}>
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  backgroundColor: '#14b268',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '1.25rem',
                  color: '#ffffff',
                  overflow: 'hidden',
                  flexShrink: 0,
                  border: '2px solid #e2e8f0',
                  backgroundImage: avatarPreview ? `url(${avatarPreview})` : 'none',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                {!avatarPreview && initials}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  onChange={handleAvatarSelect}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={avatarLoading}
                    className="set-btn-secondary"
                  >
                    <span>📷</span> {avatarLoading ? 'Uploading...' : 'Upload New Photo'}
                  </button>
                  {avatarPreview && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={avatarLoading}
                      style={{
                        padding: '0.65rem 0.85rem',
                        backgroundColor: '#fff1f2',
                        color: '#e11d48',
                        border: '1px solid #fecdd3',
                        borderRadius: '9px',
                        fontSize: '0.825rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                  Auto-compressed. Supports JPG, PNG, WebP.
                </span>
              </div>
            </div>

            {avatarMsg && (
              <div
                style={{
                  marginTop: '0.75rem',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  backgroundColor: avatarMsg.type === 'success' ? '#ecfdf5' : '#fef2f2',
                  color: avatarMsg.type === 'success' ? '#059669' : '#dc2626',
                  border: `1px solid ${avatarMsg.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
                }}
              >
                {avatarMsg.text}
              </div>
            )}
          </div>

          {/* Name & Email Form */}
          <form onSubmit={handleSaveName} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Display Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="set-input"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Email Address
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="set-input"
                  style={{ backgroundColor: '#f8fafc', color: '#64748b', cursor: 'not-allowed' }}
                />
                <span style={{ position: 'absolute', right: '0.85rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.8rem', color: '#94a3b8' }}>
                  🔒 Locked
                </span>
              </div>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '0.25rem', display: 'block' }}>
                Company workspace identity (managed by administrator)
              </span>
            </div>

            {nameMsg && (
              <div
                style={{
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  backgroundColor: nameMsg.type === 'success' ? '#ecfdf5' : '#fef2f2',
                  color: nameMsg.type === 'success' ? '#059669' : '#dc2626',
                  border: `1px solid ${nameMsg.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
                }}
              >
                {nameMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={nameLoading || name.trim() === user.name}
              className="set-btn-primary"
              style={{ alignSelf: 'flex-start' }}
            >
              {nameLoading ? 'Saving...' : 'Save Profile Name'}
            </button>
          </form>
        </div>

        {/* COLUMN 2: SECURITY & PASSWORD */}
        <div style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.15rem', paddingBottom: '0.75rem', borderBottom: '1px solid #f1f5f9' }}>
            <span style={{ fontSize: '1.25rem' }}>🔒</span>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Security &amp; Password
              </h2>
              <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.15rem 0 0' }}>
                Change your account password to keep your profile secure
              </p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Current Password */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Current Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showOldPass ? 'text' : 'password'}
                  required
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="set-input"
                  style={{ paddingRight: '2.5rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowOldPass(!showOldPass)}
                  style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', color: '#94a3b8' }}
                >
                  {showOldPass ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                New Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="set-input"
                  style={{ paddingRight: '2.5rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', color: '#94a3b8' }}
                >
                  {showNewPass ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                Confirm New Password
              </label>
              <input
                type={showNewPass ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-type new password"
                className="set-input"
              />
            </div>

            {passMsg && (
              <div
                style={{
                  padding: '0.6rem 0.85rem',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  backgroundColor: passMsg.type === 'success' ? '#ecfdf5' : '#fef2f2',
                  color: passMsg.type === 'success' ? '#059669' : '#dc2626',
                  border: `1px solid ${passMsg.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
                }}
              >
                {passMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={passLoading || !oldPassword || !newPassword}
              className="set-btn-primary"
              style={{ alignSelf: 'flex-start' }}
            >
              {passLoading ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>

      {/* TRACKER SETTINGS & WORKSPACE POLICIES INFO CARD */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #f1f5f9' }}>
          <span style={{ fontSize: '1.25rem' }}>⚙️</span>
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Tracking Rules &amp; Preferences
            </h2>
            <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0.15rem 0 0' }}>
              Your workspace tracker parameters enforced by your administrator
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
          {/* CARD 1: IDLE AUTO-PAUSE */}
          <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b' }}>Idle Auto-Pause</div>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.5rem',
                  borderRadius: '999px',
                  backgroundColor: isCustomIdle ? '#eff6ff' : '#f1f5f9',
                  color: isCustomIdle ? '#14b268' : '#64748b',
                  border: `1px solid ${isCustomIdle ? '#bfdbfe' : '#e2e8f0'}`,
                }}
              >
                {isCustomIdle ? 'Customized' : 'Company Policy'}
              </span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: idleTimeout === 0 ? '#64748b' : '#0f172a', marginTop: '0.25rem' }}>
              {idleDisplay}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
              {idleSubtext}
            </div>
          </div>

          {/* CARD 2: SCREENSHOT INTERVAL */}
          <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b' }}>Screenshot Interval</div>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.5rem',
                  borderRadius: '999px',
                  backgroundColor: !screenshotsEnabled ? '#fef2f2' : isCustomCapture ? '#eff6ff' : '#f1f5f9',
                  color: !screenshotsEnabled ? '#dc2626' : isCustomCapture ? '#14b268' : '#64748b',
                  border: `1px solid ${!screenshotsEnabled ? '#fecaca' : isCustomCapture ? '#bfdbfe' : '#e2e8f0'}`,
                }}
              >
                {!screenshotsEnabled ? 'Off' : isCustomCapture ? 'Customized' : 'Company Policy'}
              </span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: !screenshotsEnabled ? '#ef4444' : '#0f172a', marginTop: '0.25rem' }}>
              {captureDisplay}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
              {captureSubtext}
            </div>
          </div>

          {/* CARD 3: ACTIVITY MONITORING */}
          <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b' }}>Activity Monitoring</div>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  padding: '0.15rem 0.5rem',
                  borderRadius: '999px',
                  backgroundColor: isTrackingSuspended ? '#fef2f2' : '#ecfdf5',
                  color: isTrackingSuspended ? '#dc2626' : '#059669',
                  border: `1px solid ${isTrackingSuspended ? '#fecaca' : '#a7f3d0'}`,
                }}
              >
                {isTrackingSuspended ? 'Suspended' : 'Live Sync'}
              </span>
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: activityColor, marginTop: '0.25rem' }}>
              {activityDisplay}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
              {activitySubtext}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
