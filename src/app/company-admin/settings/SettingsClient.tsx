'use client';

import React, { useEffect, useState } from 'react';
import { IdleTimeoutForm } from '../IdleTimeoutForm';
import { AddProjectForm } from '../Forms';
import { ImageUploadForm, ChangePasswordForm } from '@/components/SettingsForms';

type SettingsData = {
  userId: string;
  retentionDays?: number;
  company: {
    id: string;
    logoUrl: string | null;
    idleTimeoutMinutes: number;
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

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(280px, 380px)', gap: '1.5rem', alignItems: 'start' }}>
        <div style={cardStyle}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: '1rem' }}>Projects ({company.projects.length})</h2>
          {company.projects.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: '0.875rem', textAlign: 'center', padding: '2rem 0' }}>No projects yet. Create your first project.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {company.projects.map((project) => (
                <li key={project.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '0.875rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{project.name}</div>
                    {project.description && <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>{project.description}</div>}
                  </div>
                  <div style={{ padding: '0.25rem 0.75rem', backgroundColor: '#f0fdf4', color: '#16a34a', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 600 }}>Active</div>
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

    </div>
  );
}
