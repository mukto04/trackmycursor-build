'use client';

import { useEffect, useState } from 'react';
import { KeyRound, Copy, Check, RefreshCw, Webhook, Send, Terminal } from 'lucide-react';

interface ApiConfig {
  apiKey: string | null;
  apiKeyCreatedAt: string | null;
  webhookUrl: string;
  webhookEnabled: boolean;
  lastWebhookTestAt?: string | null;
  lastWebhookStatus?: string | null;
}

export default function ApiWebhooksSettingsCard() {
  const [config, setConfig] = useState<ApiConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [copied, setCopied] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEnabled, setWebhookEnabled] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/company-admin/api-keys')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setConfig(data);
        setWebhookUrl(data.webhookUrl || '');
        setWebhookEnabled(Boolean(data.webhookEnabled));
      })
      .catch(() => {
        if (active) setStatusMsg({ type: 'err', text: 'Failed to load API configuration.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRotateKey = async () => {
    setRotating(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/company-admin/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rotate_key' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rotate API key');
      setConfig(data);
      setStatusMsg({ type: 'ok', text: 'New API key generated. Update any existing integrations.' });
    } catch (e: unknown) {
      setStatusMsg({ type: 'err', text: e instanceof Error ? e.message : 'Error generating key' });
    } finally {
      setRotating(false);
    }
  };

  const handleCopyKey = () => {
    if (!config?.apiKey) return;
    navigator.clipboard.writeText(config.apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveWebhook = async () => {
    setSavingWebhook(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/company-admin/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_webhook', webhookUrl, webhookEnabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save webhook');
      setConfig(data);
      setStatusMsg({ type: 'ok', text: 'Webhook configuration saved.' });
    } catch (e: unknown) {
      setStatusMsg({ type: 'err', text: e instanceof Error ? e.message : 'Error saving webhook' });
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleTestWebhook = async () => {
    setTestingWebhook(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/company-admin/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_webhook', webhookUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Webhook test failed');
      setStatusMsg({
        type: data.delivered ? 'ok' : 'err',
        text: data.delivered
          ? `Test event delivered successfully (HTTP ${data.status}).`
          : `Webhook endpoint returned HTTP ${data.status || 'error'}.`,
      });
    } catch (e: unknown) {
      setStatusMsg({ type: 'err', text: e instanceof Error ? e.message : 'Test failed' });
    } finally {
      setTestingWebhook(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://trackmycursor.com';
  const displayKey = config?.apiKey || 'tmc_live_your_api_key';

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Public REST API &amp; Webhooks</h2>
            <p className="text-xs text-slate-500">
              Connect TrackMyCursor with Slack, Zapier, Payroll, or internal ERP systems via REST API v1.
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/60">
          API v1
        </span>
      </div>

      {statusMsg && (
        <div
          className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-rose-50 text-rose-700 border-rose-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {loading ? (
        <div className="h-24 rounded-xl bg-slate-50 animate-pulse" />
      ) : (
        <>
          {/* API Key Section */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Company Secret API Key
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={config?.apiKey || 'No API key generated yet'}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-800"
              />
              {config?.apiKey && (
                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              )}
              <button
                type="button"
                onClick={handleRotateKey}
                disabled={rotating}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
                {config?.apiKey ? 'Rotate Key' : 'Generate Key'}
              </button>
            </div>
            {config?.apiKeyCreatedAt && (
              <p className="text-[11px] text-slate-400">
                Last generated: {new Date(config.apiKeyCreatedAt).toLocaleString()}
              </p>
            )}
          </div>

          {/* Webhook / Slack Section */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Webhook className="w-4 h-4 text-slate-600" />
                <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Webhook / Slack Incoming URL
                </span>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={webhookEnabled}
                  onChange={(e) => setWebhookEnabled(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Enable Webhook
              </label>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="url"
                placeholder="https://hooks.slack.com/services/... or https://your-app.com/webhook"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleSaveWebhook}
                disabled={savingWebhook}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
              >
                {savingWebhook ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                onClick={handleTestWebhook}
                disabled={testingWebhook || !webhookUrl.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {testingWebhook ? 'Sending...' : 'Send Test'}
              </button>
            </div>
          </div>

          {/* Quick API v1 Docs */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 uppercase tracking-wider">
              <Terminal className="w-4 h-4 text-slate-600" />
              Quick Start — REST API v1 Endpoints
            </div>
            <div className="rounded-xl bg-slate-950 text-slate-200 p-4 text-[11px] font-mono space-y-2 overflow-x-auto">
              <div>
                <span className="text-slate-400"># 1. List Employees &amp; Departments</span>
                <div className="text-emerald-400">
                  curl -H &quot;Authorization: Bearer {displayKey}&quot; {origin}/api/v1/employees
                </div>
              </div>
              <div>
                <span className="text-slate-400"># 2. Export Timesheets (optional ?from=YYYY-MM-DD&amp;to=YYYY-MM-DD)</span>
                <div className="text-emerald-400">
                  curl -H &quot;Authorization: Bearer {displayKey}&quot; &quot;{origin}/api/v1/timesheets?from=2026-01-01&amp;to=2026-01-31&quot;
                </div>
              </div>
              <div>
                <span className="text-slate-400"># 3. Productivity &amp; Activity Summary Reports</span>
                <div className="text-emerald-400">
                  curl -H &quot;Authorization: Bearer {displayKey}&quot; &quot;{origin}/api/v1/reports?from=2026-01-01&amp;to=2026-01-31&quot;
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
