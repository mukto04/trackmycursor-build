'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { IdleTimeoutForm } from '../IdleTimeoutForm';
import { DailyTargetForm } from '../DailyTargetForm';
import { AddProjectForm } from '../Forms';
import { ImageUploadForm, ChangePasswordForm } from '@/components/SettingsForms';
import { editProject, deleteProject } from '../actions';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';

type SettingsData = {
  userId: string;
  adminEmail?: string;
  retentionDays?: number;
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
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.08)',
  padding: '1.5rem',
  marginBottom: '1.5rem',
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
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.5rem' }}>Settings</h1>

      <div style={cardStyle}>
        <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '0.5rem' }}>Idle Timeout & Screenshot Interval</h2>
        <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
          Configure auto-pause inactivity limits and periodic screenshot intervals for all tracking agents.
        </p>
        <IdleTimeoutForm companyId={company.id} initialValue={company.idleTimeoutMinutes} />
      </div>

      <div style={cardStyle}>
        <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '0.5rem' }}>
          🎯 Daily Target Hours &amp; Employee Alerts
        </h2>
        <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
          Set the required daily working hours for your team. If an employee logs less than this target, the system can automatically send an encouraging notification email the next morning.
        </p>
        <DailyTargetForm
          companyId={company.id}
          initialTargetHours={company.dailyTargetHours ?? 8.0}
          initialAlertsEnabled={company.targetAlertsEnabled ?? true}
          adminEmail={data.adminEmail || ''}
        />
      </div>

      {/* Read-only Platform Backup & Retention Policy Notice */}
      <div
        style={{
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: '12px',
          padding: '1rem 1.25rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.85rem',
        }}
      >
        <span style={{ fontSize: '1.2rem', lineHeight: 1.2 }}>ℹ️</span>
        <div>
          <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#1e3a8a', marginBottom: '0.2rem' }}>
            Data Backup &amp; Retention Policy ({retentionDays} Days)
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: '#1e40af', lineHeight: 1.55 }}>
            Screenshots and detailed activity logs are securely stored for up to <strong>{retentionDays} days</strong>. Records older than {retentionDays} days are automatically deleted to keep platform performance fast. Please export reports or download important screenshots if you need long-term archives.
          </p>
        </div>
      </div>

      <div className="dashboard-columns">
        <style
          dangerouslySetInnerHTML={{
            __html: `
          .dashboard-columns { display: grid; grid-template-columns: 1fr; gap: 1.5rem; align-items: start; }
          @media (min-width: 1024px) { .dashboard-columns { grid-template-columns: 1fr 1fr; } }
        `,
          }}
        />

        <div style={cardStyle}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '0.5rem' }}>Company Logo</h2>
          <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
            Upload a logo to display in the sidebar. Maximum 500KB.
          </p>
          <ImageUploadForm id={company.id} type="company" currentImage={company.logoUrl} onUploaded={() => loadSettings()} />
        </div>

        <div style={cardStyle}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '0.5rem' }}>Security</h2>
          <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '1.25rem' }}>Change your admin account password.</p>
          <ChangePasswordForm userId={userId} />
        </div>
      </div>

      {actionMsg && (
        <div
          style={{
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            marginBottom: '1.5rem',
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

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(280px, 380px)', gap: '1.5rem', alignItems: 'start' }}>
        <div style={cardStyle}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '1rem' }}>
            Projects ({company.projects.length})
          </h2>
          {company.projects.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: '0.875rem', textAlign: 'center', padding: '2rem 0' }}>
              No projects yet. Create your first project.
            </p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {company.projects.map((project) => (
                <li
                  key={project.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    padding: '0.875rem 0',
                    borderBottom: '1px solid #f1f5f9',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>📁</span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {project.name}
                      </span>
                    </div>
                    {project.description && (
                      <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem', paddingLeft: '1.4rem' }}>
                        {project.description}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                    <span
                      style={{
                        padding: '0.25rem 0.65rem',
                        backgroundColor: '#ecfdf5',
                        color: '#059669',
                        borderRadius: '99px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                      }}
                    >
                      Active
                    </span>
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
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '0.3rem 0.65rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: '#ffffff',
                        color: '#334155',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setDeletingProject({ id: project.id, name: project.name })}
                      title={`Delete ${project.name}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '0.3rem 0.65rem',
                        borderRadius: '6px',
                        border: '1px solid #fecaca',
                        backgroundColor: '#fef2f2',
                        color: '#dc2626',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div style={cardStyle}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '1.25rem' }}>Create Project</h2>
          <AddProjectForm companyId={company.id} onCreated={() => loadSettings()} />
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
