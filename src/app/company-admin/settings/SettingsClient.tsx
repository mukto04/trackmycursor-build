'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { IdleTimeoutForm } from '../IdleTimeoutForm';
import { DailyTargetForm } from '../DailyTargetForm';
import { AddProjectForm } from '../Forms';
import { ImageUploadForm, ChangePasswordForm } from '@/components/SettingsForms';
import { ScreenRecordingSettingsCard } from '@/components/company-admin/ScreenRecordingSettingsCard';
import ApiWebhooksSettingsCard from '@/components/company-admin/ApiWebhooksSettingsCard';
import { editProject, deleteProject } from '../actions';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';

type SettingsData = {
  userId: string;
  adminEmail?: string;
  retentionDays?: number;
  alertSchedule?: {
    sendTime: string;
    workStartTime?: string;
    workEndTime?: string;
    tzOffsetMinutes: number;
    timeZone: string;
  };
  company: {
    id: string;
    logoUrl: string | null;
    idleTimeoutMinutes: number;
    dailyTargetHours?: number;
    targetAlertsEnabled?: boolean;
    projects: { id: string; name: string; description: string | null }[];
  };
};

const cardStyle: React.CSSProperties = {
  backgroundColor: 'white',
  borderRadius: '14px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.05)',
  padding: '1.35rem 1.5rem',
};

export default function SettingsClient() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [error, setError] = useState('');
  const [editingProject, setEditingProject] = useState<{ id: string; name: string; description: string } | null>(null);
  const [deletingProject, setDeletingProject] = useState<{ id: string; name: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadSettings = React.useCallback(async () => {
    try {
      const res = await fetch('/api/company-admin/settings', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load settings');
      const json = (await res.json()) as SettingsData;
      setData(json);
    } catch {
      setError('Settings could not be loaded. Please refresh.');
    }
  }, []);

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject || !data) return;
    setActionMsg(null);
    startTransition(async () => {
      const res = await editProject(data.company.id, editingProject.id, editingProject.name, editingProject.description);
      if (res.success) {
        setEditingProject(null);
        setActionMsg({ type: 'ok', text: 'Project updated successfully.' });
        loadSettings();
      } else {
        setActionMsg({ type: 'err', text: res.error || 'Failed to update project.' });
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!deletingProject || !data) return;
    setActionMsg(null);
    startTransition(async () => {
      const res = await deleteProject(data.company.id, deletingProject.id);
      if (res.success) {
        setDeletingProject(null);
        setActionMsg({ type: 'ok', text: 'Project deleted successfully.' });
        loadSettings();
      } else {
        setActionMsg({ type: 'err', text: res.error || 'Failed to delete project.' });
      }
    });
  };

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  if (error) return <div style={cardStyle}>{error}</div>;
  if (!data) return <div style={cardStyle}>Loading settings...</div>;

  const { company, userId } = data;
  const retentionDays = data.retentionDays ?? 45;

  return (
    <div>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .settings-main-grid { display: grid; grid-template-columns: 1fr; gap: 1.35rem; align-items: start; }
            .settings-sub-grid { display: grid; grid-template-columns: 1fr; gap: 1.35rem; align-items: start; }
            @media (min-width: 1100px) {
              .settings-main-grid { grid-template-columns: minmax(0, 1.25fr) minmax(340px, 1fr); }
              .settings-sub-grid { grid-template-columns: 1fr 1fr; }
            }
          `,
        }}
      />

      {/* Page Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1.35rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
              Workspace Settings
            </h1>
            <span style={{ padding: '0.2rem 0.65rem', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', fontSize: '0.75rem', fontWeight: 700 }}>
              PRO Defaults
            </span>
          </div>
          <p style={{ color: '#64748b', fontSize: '0.86rem', margin: '0.25rem 0 0' }}>
            Configure tracking rules, daily work targets, active projects, and workspace security.
          </p>
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.45rem 0.85rem', borderRadius: '8px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '0.78rem', fontWeight: 600 }}>
          <span>ℹ️</span>
          <span>{retentionDays}-Day Data Retention Active</span>
        </div>
      </div>

      {actionMsg && (
        <div
          style={{
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            marginBottom: '1.25rem',
            fontSize: '0.875rem',
            fontWeight: 600,
            backgroundColor: actionMsg.type === 'ok' ? '#f0fdf4' : '#fef2f2',
            border: `1px solid ${actionMsg.type === 'ok' ? '#bbf7d0' : '#fecaca'}`,
            color: actionMsg.type === 'ok' ? '#16a34a' : '#dc2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>{actionMsg.text}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="settings-main-grid">
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem', minWidth: 0 }}>
          {/* Tracking Rules */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.9rem' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '9px', backgroundColor: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', flexShrink: 0 }}>
                ⏱️
              </div>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>Idle Timeout &amp; Screenshot Interval</h2>
                <p style={{ color: '#64748b', fontSize: '0.8rem', margin: '0.15rem 0 0' }}>
                  Global defaults applied to all active tracking agents.
                </p>
              </div>
            </div>
            <IdleTimeoutForm companyId={company.id} initialValue={company.idleTimeoutMinutes} />
            <SilentModeToggleCard />
            <div
              style={{
                marginTop: '1rem',
                padding: '0.75rem 1rem',
                borderRadius: '9px',
                backgroundColor: '#eff6ff',
                border: '1px solid #bfdbfe',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                fontSize: '0.8rem',
                color: '#1e40af',
                lineHeight: 1.5,
              }}
            >
              <span>ℹ️</span>
              <span>
                <strong>Data Backup &amp; Retention Policy ({retentionDays} Days):</strong> Screenshots and activity logs are securely stored for up to <strong>{retentionDays} days</strong> before automatic cleanup.
              </span>
            </div>
          </div>

          {/* Daily Target */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.9rem' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '9px', backgroundColor: '#f5f3ff', color: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', flexShrink: 0 }}>
                🎯
              </div>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                  Daily Target Hours &amp; Employee Alerts
                </h2>
                <p style={{ color: '#64748b', fontSize: '0.8rem', margin: '0.15rem 0 0' }}>
                  Used across Reports, Timesheets, Desktop App, and automated morning check-ins.
                </p>
              </div>
            </div>
            <DailyTargetForm
              companyId={company.id}
              initialTargetHours={company.dailyTargetHours ?? 8.0}
              initialAlertsEnabled={company.targetAlertsEnabled ?? true}
              initialSendTime={data.alertSchedule?.sendTime || '18:00'}
              initialWorkStartTime={data.alertSchedule?.workStartTime || '09:30'}
              initialWorkEndTime={data.alertSchedule?.workEndTime || '18:30'}
              initialTimeZone={data.alertSchedule?.timeZone || ''}
            />
          </div>

          {/* Public REST API & Webhooks (Table E) */}
          <ApiWebhooksSettingsCard />
        </div>

        {/* Right Column: Projects, Screen Recording, Logo & Security */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem', minWidth: 0 }}>
          <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.9rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#fffbeb', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem', flexShrink: 0 }}>
                  📁
                </div>
                <div>
                  <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                    Projects ({company.projects.length})
                  </h2>
                  <p style={{ color: '#64748b', fontSize: '0.78rem', margin: '0.1rem 0 0' }}>
                    Active client &amp; internal work tracks
                  </p>
                </div>
              </div>
              <span style={{ padding: '0.2rem 0.6rem', borderRadius: '999px', backgroundColor: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', fontSize: '0.72rem', fontWeight: 700 }}>
                All Synced
              </span>
            </div>

            {company.projects.length === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: '0.85rem', textAlign: 'center', padding: '1.5rem 0', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
                No projects yet. Create your first project below.
              </p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {company.projects.map((project) => (
                  <li
                    key={project.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.7rem 0.85rem',
                      borderRadius: '10px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '999px', backgroundColor: '#10b981', flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {project.name}
                        </span>
                      </div>
                      {project.description && (
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem', paddingLeft: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {project.description}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          setEditingProject({
                            id: project.id,
                            name: project.name,
                            description: project.description || '',
                          })
                        }
                        title={`Edit ${project.name}`}
                        style={{
                          padding: '0.28rem 0.55rem',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          backgroundColor: '#ffffff',
                          color: '#334155',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setDeletingProject({ id: project.id, name: project.name })}
                        title={`Delete ${project.name}`}
                        style={{
                          padding: '0.28rem 0.55rem',
                          borderRadius: '6px',
                          border: '1px solid #fecaca',
                          backgroundColor: '#fef2f2',
                          color: '#dc2626',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1.1rem' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '0.9rem' }}>
              Create New Project
            </h3>
            <AddProjectForm companyId={company.id} onCreated={() => loadSettings()} />
          </div>
          </div>

          {/* Screen Recording & 3-Day Playback (Premium) */}
          <ScreenRecordingSettingsCard />

          {/* Company Logo */}
          <div style={cardStyle}>
            <h2 style={{ fontSize: '1.02rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '0.3rem' }}>Company Logo</h2>
            <p style={{ color: '#64748b', fontSize: '0.8rem', marginBottom: '1rem' }}>
              Upload a logo to display in the sidebar (max 500KB).
            </p>
            <ImageUploadForm id={company.id} type="company" currentImage={company.logoUrl} onUploaded={() => loadSettings()} />
          </div>

          {/* Admin Security */}
          <div style={cardStyle}>
            <h2 style={{ fontSize: '1.02rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '0.3rem' }}>Admin Security</h2>
            <p style={{ color: '#64748b', fontSize: '0.8rem', marginBottom: '1rem' }}>Change your admin account password.</p>
            <ChangePasswordForm userId={userId} />
          </div>
        </div>
      </div>

      {/* EDIT PROJECT MODAL */}
      {editingProject && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
              padding: '1.75rem',
              width: '100%',
              maxWidth: '440px',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#0f172a' }}>Edit Project</h3>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '1.25rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Project Name <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={editingProject.name}
                  onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    color: '#0f172a',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Description (Optional)
                </label>
                <textarea
                  rows={3}
                  value={editingProject.description}
                  onChange={(e) => setEditingProject({ ...editingProject, description: e.target.value })}
                  placeholder="Brief overview of project scope..."
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.9rem',
                    color: '#0f172a',
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setEditingProject(null)}
                  style={{
                    padding: '0.55rem 1rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#475569',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  style={{
                    padding: '0.55rem 1.25rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#10b981',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                    cursor: isPending ? 'not-allowed' : 'pointer',
                    opacity: isPending ? 0.7 : 1,
                  }}
                >
                  {isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION DIALOG */}
      <ConfirmationDialog
        open={Boolean(deletingProject)}
        title={`Delete Project "${deletingProject?.name}"?`}
        description="Are you sure you want to delete this project? Existing employee tracked time and screenshots will remain safely preserved under 'No Project'."
        confirmLabel="Delete Project"
        tone="danger"
        busy={isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingProject(null)}
      />

    </div>
  );
}

function SilentModeToggleCard() {
  const [silentMode, setSilentMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/company-admin/settings/silent-mode', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.silentMode === 'boolean') setSilentMode(d.silentMode);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleToggle = async () => {
    if (saving || loading) return;
    const next = !silentMode;
    setSilentMode(next);
    setSaving(true);
    try {
      const res = await fetch('/api/company-admin/settings/silent-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ silentMode: next }),
      });
      if (!res.ok) setSilentMode(!next);
    } catch {
      setSilentMode(!next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        marginTop: '1rem',
        padding: '0.9rem 1rem',
        borderRadius: '11px',
        backgroundColor: silentMode ? '#f0fdf4' : '#f8fafc',
        border: `1px solid ${silentMode ? '#86efac' : '#e2e8f0'}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>
          <span>🔇 Silent Background Operation</span>
          <span
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              padding: '0.12rem 0.45rem',
              borderRadius: '999px',
              backgroundColor: silentMode ? '#dcfce7' : '#e2e8f0',
              color: silentMode ? '#166534' : '#475569',
            }}
          >
            {silentMode ? 'ON' : 'OFF'}
          </span>
        </div>
        <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: '#64748b', lineHeight: 1.45 }}>
          When enabled, the desktop app automatically hides to the background right after employee login, starts tracking on computer boot, stops on shutdown, and suppresses all pop-ups &amp; notifications.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={silentMode}
        disabled={loading || saving}
        onClick={handleToggle}
        style={{
          width: '46px',
          height: '26px',
          borderRadius: '999px',
          border: 'none',
          backgroundColor: silentMode ? '#10b981' : '#cbd5e1',
          position: 'relative',
          cursor: loading || saving ? 'not-allowed' : 'pointer',
          transition: 'background-color 0.2s ease',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: '3px',
            left: silentMode ? '23px' : '3px',
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            backgroundColor: '#ffffff',
            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
            transition: 'left 0.2s ease',
          }}
        />
      </button>
    </div>
  );
}
