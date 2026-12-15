'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { PremiumSelect } from '@/components/ui/PremiumSelect';
import { updateDailyTarget } from './actions';

const PRESET_HOURS = [4, 5, 6, 7, 7.5, 8, 8.5, 9, 10];

function formatHoursReadable(h: number) {
  const wholeHours = Math.floor(h);
  const minutes = Math.round((h - wholeHours) * 60);
  if (minutes === 0) return `${wholeHours}h 00m`;
  return `${wholeHours}h ${minutes}m`;
}

export function DailyTargetForm({
  companyId,
  initialTargetHours = 8.0,
  initialAlertsEnabled = true,
  initialSendTime = '18:00',
  initialWorkStartTime = '09:30',
  initialWorkEndTime = '18:30',
  initialTimeZone = '',
}: {
  companyId: string;
  initialTargetHours?: number;
  initialAlertsEnabled?: boolean;
  initialSendTime?: string;
  initialWorkStartTime?: string;
  initialWorkEndTime?: string;
  initialTimeZone?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isInitialCustom = !PRESET_HOURS.includes(initialTargetHours);
  const [mode, setMode] = useState<'preset' | 'custom'>(isInitialCustom ? 'custom' : 'preset');
  const [targetHours, setTargetHours] = useState(initialTargetHours || 8.0);
  const [customInput, setCustomInput] = useState(String(initialTargetHours || 8.0));

  const [alertsEnabled, setAlertsEnabled] = useState(initialAlertsEnabled !== false);
  const [sendTime, setSendTime] = useState(initialSendTime || '18:00');
  const [workStartTime, setWorkStartTime] = useState(initialWorkStartTime || '09:30');
  const [workEndTime, setWorkEndTime] = useState(initialWorkEndTime || '18:30');
  const [detectedTz, setDetectedTz] = useState(initialTimeZone || 'Local Time');
  const [saveStatus, setSaveStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  React.useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) setDetectedTz(tz);
    } catch {
      // ignore
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveStatus(null);
    startTransition(async () => {
      const tzOffsetMinutes = -new Date().getTimezoneOffset();
      let tzName = detectedTz;
      try {
        tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || detectedTz;
      } catch {
        // ignore
      }
      const res = await updateDailyTarget(
        companyId,
        targetHours,
        alertsEnabled,
        sendTime,
        tzOffsetMinutes,
        tzName,
        workStartTime,
        workEndTime
      );
      if (res.success) {
        setSaveStatus({ type: 'ok', text: 'Daily target & alert schedule saved!' });
        router.refresh();
      } else {
        setSaveStatus({ type: 'err', text: res.error || 'Failed to save settings.' });
      }
      setTimeout(() => setSaveStatus(null), 4000);
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem' }}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Target Hours Selector (Presets or Custom) */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 600, color: '#334155' }}>
              Required Daily Work Target
            </label>
            <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', padding: '0.2rem', borderRadius: '8px', gap: '2px' }}>
              <button
                type="button"
                onClick={() => setMode('preset')}
                style={{
                  padding: '0.25rem 0.65rem',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '0.75rem',
                  fontWeight: mode === 'preset' ? 700 : 500,
                  backgroundColor: mode === 'preset' ? '#ffffff' : 'transparent',
                  color: mode === 'preset' ? '#10b981' : '#64748b',
                  cursor: 'pointer',
                  boxShadow: mode === 'preset' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                📋 Default Presets
              </button>
              <button
                type="button"
                onClick={() => setMode('custom')}
                style={{
                  padding: '0.25rem 0.65rem',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '0.75rem',
                  fontWeight: mode === 'custom' ? 700 : 500,
                  backgroundColor: mode === 'custom' ? '#ffffff' : 'transparent',
                  color: mode === 'custom' ? '#10b981' : '#64748b',
                  cursor: 'pointer',
                  boxShadow: mode === 'custom' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                ✏️ Custom Hours
              </button>
            </div>
          </div>

          <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0 0 0.85rem' }}>
            Employees are expected to track this duration per working day. Used across Reports, Desktop App, and Target Notifications.
          </p>

          {mode === 'preset' ? (
            <PremiumSelect
              theme="light"
              value={String(targetHours)}
              onChange={(val) => {
                if (val === 'custom') {
                  setMode('custom');
                } else {
                  const num = Number(val);
                  setTargetHours(num);
                  setCustomInput(String(num));
                }
              }}
              options={[
                { value: '4', label: '4.0 Hours', description: 'Half-day / part-time schedule' },
                { value: '5', label: '5.0 Hours', description: '5 hours per day' },
                { value: '6', label: '6.0 Hours', description: '6 hours per day' },
                { value: '7', label: '7.0 Hours', description: '7 hours standard' },
                { value: '7.5', label: '7.5 Hours', description: '7.5 hours standard' },
                { value: '8', label: '8.0 Hours', badge: 'Standard Full-Time', description: 'Default global 8-hour workday' },
                { value: '8.5', label: '8.5 Hours', description: '8.5 hours workday' },
                { value: '9', label: '9.0 Hours', description: 'Extended schedule' },
                { value: '10', label: '10.0 Hours', description: '10 hours schedule' },
                { value: 'custom', label: '✏️ Enter Custom Target...', description: 'Type any custom hours (e.g. 6.5, 7.25, 8.25)' },
              ]}
            />
          ) : (
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1.5px solid #10b981',
                borderRadius: '12px',
                padding: '1rem 1.25rem',
                boxShadow: '0 2px 4px rgba(16, 185, 129, 0.06)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a' }}>
                  Enter Custom Daily Target:
                </span>
                <span style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 700, backgroundColor: '#ecfdf5', padding: '0.15rem 0.55rem', borderRadius: '6px' }}>
                  = {formatHoursReadable(targetHours)} per day
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    min="0.5"
                    max="24"
                    step="0.25"
                    required
                    value={customInput}
                    onChange={(e) => {
                      const str = e.target.value;
                      setCustomInput(str);
                      const parsed = parseFloat(str);
                      if (!isNaN(parsed) && parsed > 0 && parsed <= 24) {
                        setTargetHours(Math.round(parsed * 100) / 100);
                      }
                    }}
                    placeholder="e.g. 7.5 or 8.25"
                    style={{
                      width: '140px',
                      padding: '0.6rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '1.05rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      outline: 'none',
                    }}
                  />
                </div>
                <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#334155' }}>
                  Hours / Day
                </span>

                <div style={{ display: 'flex', gap: '0.35rem', marginLeft: 'auto', flexWrap: 'wrap' }}>
                  {[6.5, 7.25, 7.5, 8.0, 8.5, 9.5].map((presetVal) => (
                    <button
                      key={presetVal}
                      type="button"
                      onClick={() => {
                        setTargetHours(presetVal);
                        setCustomInput(String(presetVal));
                      }}
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: targetHours === presetVal ? '#ecfdf5' : '#f8fafc',
                        color: targetHours === presetVal ? '#059669' : '#64748b',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {presetVal}h
                    </button>
                  ))}
                </div>
              </div>

              <p style={{ margin: '0.65rem 0 0', fontSize: '0.74rem', color: '#64748b', lineHeight: 1.5 }}>
                Tip: You can enter any exact decimal number (e.g., <strong>7.5</strong> for 7h 30m, <strong>8.25</strong> for 8h 15m, <strong>6.75</strong> for 6h 45m).
              </p>
            </div>
          )}
        </div>

        {/* Office Work Hours (Start Time & End Time for Attendance On-time / Late) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '0.85rem',
            padding: '0.95rem 1.1rem',
            backgroundColor: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
          }}
        >
          <div>
            <label
              htmlFor="workStartTimeInput"
              style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.35rem' }}
            >
              Office Start Time (On-time cutoff)
            </label>
            <input
              id="workStartTimeInput"
              type="time"
              value={workStartTime}
              onChange={(e) => setWorkStartTime(e.target.value)}
              style={{
                width: '100%',
                padding: '0.48rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                fontSize: '0.86rem',
                fontWeight: 700,
                color: '#0f172a',
                outline: 'none',
              }}
            />
          </div>
          <div>
            <label
              htmlFor="workEndTimeInput"
              style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.35rem' }}
            >
              Office End Time
            </label>
            <input
              id="workEndTimeInput"
              type="time"
              value={workEndTime}
              onChange={(e) => setWorkEndTime(e.target.value)}
              style={{
                width: '100%',
                padding: '0.48rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                fontSize: '0.86rem',
                fontWeight: 700,
                color: '#0f172a',
                outline: 'none',
              }}
            />
          </div>
        </div>

        {/* Target Missed Alert On/Off Toggle + Scheduled Send Time */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem',
            padding: '1rem 1.15rem',
            backgroundColor: alertsEnabled ? '#f0fdf4' : '#f8fafc',
            border: `1px solid ${alertsEnabled ? '#bbf7d0' : '#e2e8f0'}`,
            borderRadius: '12px',
            transition: 'all 0.2s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>
                Automated Missed-Target Alert Emails
              </div>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px', lineHeight: 1.45 }}>
                Automatically email employees who do not complete their daily {targetHours}h target at your scheduled time.
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={alertsEnabled}
              onClick={() => setAlertsEnabled((v) => !v)}
              style={{
                position: 'relative',
                width: '48px',
                height: '26px',
                borderRadius: '999px',
                border: 'none',
                backgroundColor: alertsEnabled ? '#10b981' : '#cbd5e1',
                cursor: 'pointer',
                flexShrink: 0,
                transition: 'background-color 0.2s ease',
                padding: 0,
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: '3px',
                  left: alertsEnabled ? '25px' : '3px',
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.2)',
                  transition: 'left 0.2s ease',
                }}
              />
            </button>
          </div>

          {alertsEnabled && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
                paddingTop: '0.8rem',
                borderTop: '1px solid #dcfce7',
              }}
            >
              <div>
                <label
                  htmlFor="alertSendTimeInput"
                  style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#0f172a' }}
                >
                  Daily Alert Send Time
                </label>
                <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                  Sent automatically in your company timezone ({detectedTz})
                </span>
              </div>

              <input
                id="alertSendTimeInput"
                type="time"
                value={sendTime}
                onChange={(e) => setSendTime(e.target.value)}
                style={{
                  padding: '0.48rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  color: '#0f172a',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              />
            </div>
          )}
        </div>

        {/* Save button and feedback */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <button
            type="submit"
            disabled={isPending}
            style={{
              backgroundColor: '#14b268',
              color: 'white',
              padding: '0.65rem 1.4rem',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.875rem',
              border: 'none',
              cursor: isPending ? 'not-allowed' : 'pointer',
              opacity: isPending ? 0.7 : 1,
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
            }}
          >
            {isPending ? 'Saving...' : 'Save Target Settings'}
          </button>

          {saveStatus && (
            <span
              style={{
                fontSize: '0.825rem',
                fontWeight: 600,
                color: saveStatus.type === 'ok' ? '#059669' : '#dc2626',
              }}
            >
              {saveStatus.text}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
