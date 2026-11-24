'use client'; // HMR trigger

import React, { useState, useTransition } from 'react';
import { updateSetting, updateMasterSecret, testStripeConfiguration } from './actions';

// Custom reusable inputs to match the sleek dark theme
const DarkInput = ({ label, type = 'text', value, onChange, placeholder }: any) => (
  <div style={{ flex: 1 }}>
    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8', marginBottom: '0.5rem' }}>
      {label}
    </label>
    <input 
      type={type} 
      value={value} 
      onChange={onChange}
      placeholder={placeholder}
      style={{
        width: '100%',
        backgroundColor: '#0f172a',
        border: '1px solid #1e293b',
        color: 'white',
        padding: '0.75rem',
        borderRadius: '8px',
        fontSize: '0.875rem'
      }}
    />
  </div>
);

const SaveButton = ({ label, isPending, variant = 'primary' }: any) => {
  const bg = variant === 'danger' ? '#ef4444' : variant === 'purple' ? '#a855f7' : '#ffffff';
  const color = variant === 'danger' || variant === 'purple' ? 'white' : '#0f172a';

  return (
    <button 
      type="submit" 
      disabled={isPending}
      style={{
        backgroundColor: bg,
        color: color,
        fontWeight: 700,
        padding: '0.75rem 2rem',
        borderRadius: '8px',
        border: 'none',
        cursor: isPending ? 'not-allowed' : 'pointer',
        opacity: isPending ? 0.7 : 1,
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '0.5rem'
      }}
    >
      {isPending ? 'Saving...' : label}
    </button>
  );
};

export function BrandingForm({ initialSettings }: { initialSettings: any }) {
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState(initialSettings.login_title || 'Welcome back');
  const [subtitle, setSubtitle] = useState(initialSettings.login_subtitle || "Log in to manage your team's time.");
  const [status, setStatus] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setStatus(null);
      await Promise.all([
        updateSetting('login_title', title),
        updateSetting('login_subtitle', subtitle),
      ]);
      setStatus('Branding updated successfully! Reflects instantly on login.');
    });
  };

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', gap: '1rem' }}>
        <DarkInput label="Login Page Title" value={title} onChange={(e:any) => setTitle(e.target.value)} />
        <DarkInput label="Login Page Subtitle" value={subtitle} onChange={(e:any) => setSubtitle(e.target.value)} />
      </div>
      {status && (
        <p
          role="status"
          style={{
            margin: 0,
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            background: '#052e16',
            border: '1px solid #166534',
            color: '#bbf7d0',
            fontSize: '0.875rem',
            fontWeight: 600,
          }}
        >
          {status}
        </p>
      )}
      <SaveButton label="💾 Save System Configurations" isPending={isPending} />
    </form>
  );
}

export function SecurityForm() {
  const [isPending, startTransition] = useTransition();
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      setStatus({ tone: 'error', text: "Passwords don't match!" });
      return;
    }
    
    startTransition(async () => {
      setStatus(null);
      const res = await updateMasterSecret(newPass, currentPass);
      if (res.success) {
        setCurrentPass('');
        setNewPass('');
        setConfirmPass('');
        setStatus({ tone: 'success', text: 'Master secret password updated successfully!' });
      } else {
        setStatus({ tone: 'error', text: res.error || 'Failed to update password.' });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <DarkInput label="Current Password" type="password" value={currentPass} onChange={(e:any) => setCurrentPass(e.target.value)} placeholder="••••••••" />
      <div style={{ display: 'flex', gap: '1rem' }}>
        <DarkInput label="New Password" type="password" value={newPass} onChange={(e:any) => setNewPass(e.target.value)} placeholder="At least 8 characters" />
        <DarkInput label="Confirm New" type="password" value={confirmPass} onChange={(e:any) => setConfirmPass(e.target.value)} placeholder="Confirm new password" />
      </div>
      {status && (
        <p
          role="status"
          style={{
            margin: 0,
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            background: status.tone === 'success' ? '#052e16' : '#450a0a',
            border: `1px solid ${status.tone === 'success' ? '#166534' : '#b91c1c'}`,
            color: status.tone === 'success' ? '#bbf7d0' : '#fecaca',
            fontSize: '0.875rem',
          }}
        >
          {status.text}
        </p>
      )}
      <SaveButton label="🛡️ Update Master Secret" variant="danger" isPending={isPending} />
    </form>
  );
}

export function StripeForm({ initialSettings }: { initialSettings: any }) {
  const [isPending, startTransition] = useTransition();
  const [pub, setPub] = useState(initialSettings.stripe_public_key || '');
  const [sec, setSec] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [secretConfigured, setSecretConfigured] = useState(Boolean(initialSettings.stripe_secret_key_configured));
  const webhookConfigured = Boolean(initialSettings.stripe_webhook_secret_configured);
  const [status, setStatus] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setStatus(null);
      const results = await Promise.all([
        updateSetting('stripe_public_key', pub),
        sec.trim() ? updateSetting('stripe_secret_key', sec) : Promise.resolve({ success: true }),
        webhookSecret.trim() ? updateSetting('stripe_webhook_secret', webhookSecret) : Promise.resolve({ success: true }),
      ]);
      if (results.every((result) => result.success)) {
        if (sec.trim()) setSecretConfigured(true);
        setSec('');
        setWebhookSecret('');
        setStatus({ tone: 'success', text: 'Stripe configuration saved. Secret values remain hidden for security.' });
      } else {
        setStatus({ tone: 'error', text: 'Unable to save Stripe configuration.' });
      }
    });
  };

  const handleTestConnection = () => {
    startTransition(async () => {
      setStatus(null);
      const result = await testStripeConfiguration();
      if (!result.success) {
        setStatus({ tone: 'error', text: result.error || 'Stripe connection test failed.' });
        return;
      }
      const readiness = result.chargesEnabled ? 'Charges are enabled.' : 'Stripe is connected, but charges are not enabled on this account yet.';
      setStatus({ tone: 'success', text: `Stripe ${result.mode} mode verified. ${readiness}` });
    });
  };

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <DarkInput label="Publishable Key" value={pub} onChange={(e:any) => setPub(e.target.value)} />
      <DarkInput label={secretConfigured ? "Secret Key (configured)" : "Secret Key"} type="password" value={sec} onChange={(e:any) => setSec(e.target.value)} placeholder={secretConfigured ? "Leave blank to keep current key" : "sk_live_..."} />
      <DarkInput label={webhookConfigured ? "Webhook Secret (configured)" : "Webhook Secret"} type="password" value={webhookSecret} onChange={(e:any) => setWebhookSecret(e.target.value)} placeholder={webhookConfigured ? "Leave blank to keep current secret" : "whsec_..."} />
      {status && <p role="status" style={{ margin: 0, padding: '0.75rem 1rem', borderRadius: '8px', background: status.tone === 'success' ? '#052e16' : '#450a0a', border: `1px solid ${status.tone === 'success' ? '#166534' : '#b91c1c'}`, color: status.tone === 'success' ? '#bbf7d0' : '#fecaca', fontSize: '0.875rem' }}>{status.text}</p>}
      <div style={{ display: 'flex', gap: '1rem' }}>
        <SaveButton label="💾 Save Stripe Configuration" variant="purple" isPending={isPending} />
        <button type="button" onClick={handleTestConnection} disabled={isPending || !secretConfigured} style={{ minWidth: '190px', borderRadius: '8px', border: '1px solid #475569', background: '#0f172a', color: '#e2e8f0', fontWeight: 700, cursor: isPending || !secretConfigured ? 'not-allowed' : 'pointer', opacity: isPending || !secretConfigured ? 0.55 : 1 }}>Test Stripe Connection</button>
      </div>
    </form>
  );
}

export function EmailGatewayForm({ initialSettings }: { initialSettings: any }) {
  const [isPending, startTransition] = useTransition();
  const [host, setHost] = useState(initialSettings.smtp_host || '');
  const [port, setPort] = useState(initialSettings.smtp_port || '587');
  const [user, setUser] = useState(initialSettings.smtp_user || '');
  const [pass, setPass] = useState('');
  const [fromName, setFromName] = useState(initialSettings.smtp_from_name || '');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const results = await Promise.all([
        updateSetting('smtp_host', host.trim()),
        updateSetting('smtp_port', String(port).trim()),
        updateSetting('smtp_user', user.trim()),
        updateSetting('smtp_from_name', fromName.trim()),
        pass.trim() ? updateSetting('smtp_pass', pass) : Promise.resolve({ success: true }),
      ]);
      if (results.every((result) => result.success)) {
        setPass('');
        setMessage('SMTP settings saved.');
      } else {
        setMessage('Unable to save email gateway settings.');
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', gap: '1rem' }}>
        <DarkInput label="SMTP Host" value={host} onChange={(e:any) => setHost(e.target.value)} placeholder="smtp.yourdomain.com" />
        <DarkInput label="SMTP Port" value={port} onChange={(e:any) => setPort(e.target.value)} placeholder="587" />
      </div>
      <div style={{ display: 'flex', gap: '1rem' }}>
        <DarkInput label="SMTP User / Email" value={user} onChange={(e:any) => setUser(e.target.value)} placeholder="hello@sigma.com" />
        <DarkInput label="SMTP Password" type="password" value={pass} onChange={(e:any) => setPass(e.target.value)} placeholder="••••••••" />
      </div>
      <DarkInput label="From Name (e.g. TrackMyCursor Support)" value={fromName} onChange={(e:any) => setFromName(e.target.value)} placeholder="TrackMyCursor Support" />
      {message && (
        <p
          role="status"
          style={{
            margin: 0,
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            fontSize: '0.875rem',
            fontWeight: 600,
            color: message === 'SMTP settings saved.' ? '#bbf7d0' : '#fecaca',
            background: message === 'SMTP settings saved.' ? '#052e16' : '#450a0a',
            border: `1px solid ${message === 'SMTP settings saved.' ? '#166534' : '#b91c1c'}`,
          }}
        >
          {message}
        </p>
      )}
      <SaveButton label="📧 Save Email Settings" isPending={isPending} />
    </form>
  );
}
