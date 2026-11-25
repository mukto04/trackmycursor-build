'use client';

import React, { useState, useEffect } from 'react';

type OS = 'windows' | 'mac' | 'linux';

interface MultiPlatformDownloadProps {
  buttonClassName?: string;
  buttonStyle?: React.CSSProperties;
  label?: string;
  showAllPlatformsLink?: boolean;
}

export function MultiPlatformDownload({
  buttonClassName,
  buttonStyle,
  label,
  showAllPlatformsLink = true,
}: MultiPlatformDownloadProps) {
  const [detectedOS, setDetectedOS] = useState<OS>('windows');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<OS>('windows');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const ua = window.navigator.userAgent.toLowerCase();
      if (ua.includes('mac') || ua.includes('darwin')) {
        setDetectedOS('mac');
        setActiveTab('mac');
      } else if (ua.includes('linux')) {
        setDetectedOS('linux');
        setActiveTab('linux');
      } else {
        setDetectedOS('windows');
        setActiveTab('windows');
      }
    }
  }, []);

  const getPrimaryLabel = () => {
    if (label) return label;
    if (detectedOS === 'mac') return '⬇️ Download for macOS (.DMG)';
    if (detectedOS === 'linux') return '⬇️ Download for Linux (.AppImage)';
    return '⬇️ Download for Windows (.EXE)';
  };

  const getPrimaryDownloadHref = () => {
    if (detectedOS === 'windows') return '/TrackMyCursor-setup.exe';
    return null; // Will open modal with instructions / specific architecture download
  };

  const handlePrimaryClick = (e: React.MouseEvent) => {
    if (detectedOS !== 'windows') {
      e.preventDefault();
      setIsModalOpen(true);
    }
  };

  return (
    <>
      <div className="multiplatform-download-box" style={{ display: 'inline-flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'stretch' }}>
        {detectedOS === 'windows' ? (
          <a
            href="/TrackMyCursor-setup.exe"
            download="TrackMyCursor-Setup.exe"
            className={buttonClassName}
            style={buttonStyle}
          >
            {getPrimaryLabel()}
          </a>
        ) : (
          <button
            type="button"
            onClick={handlePrimaryClick}
            className={buttonClassName}
            style={{
              ...buttonStyle,
              cursor: 'pointer',
              border: 'none',
              fontFamily: 'inherit',
            }}
          >
            {getPrimaryLabel()}
          </button>
        )}

        {showAllPlatformsLink && (
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '0.78rem',
              cursor: 'pointer',
              textDecoration: 'underline',
              textAlign: 'center',
              padding: '0.2rem 0',
            }}
          >
            Looking for macOS or Linux?
          </button>
        )}
      </div>

      {/* MULTI-PLATFORM DOWNLOAD MODAL */}
      {isModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => setIsModalOpen(false)}
        >
          <div
            style={{
              backgroundColor: '#0f172a',
              borderRadius: '16px',
              border: '1px solid #334155',
              width: '100%',
              maxWidth: '560px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              color: '#f8fafc',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1.25rem 1.5rem',
                borderBottom: '1px solid #1e293b',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#f8fafc' }}>
                  Download TrackMyCursor
                </h3>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
                  Available natively for Windows, macOS, and Linux.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '1.5rem',
                  lineHeight: 1,
                  cursor: 'pointer',
                  padding: '0.25rem',
                }}
              >
                &times;
              </button>
            </div>

            {/* Platform Tabs */}
            <div
              style={{
                display: 'flex',
                borderBottom: '1px solid #1e293b',
                background: '#0b1329',
              }}
            >
              {[
                { id: 'windows', icon: '🪟', name: 'Windows' },
                { id: 'mac', icon: '🍏', name: 'macOS' },
                { id: 'linux', icon: '🐧', name: 'Linux' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as OS)}
                  style={{
                    flex: 1,
                    padding: '0.75rem 0.5rem',
                    border: 'none',
                    background: activeTab === tab.id ? '#1e293b' : 'transparent',
                    color: activeTab === tab.id ? '#38bdf8' : '#94a3b8',
                    fontWeight: activeTab === tab.id ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    borderBottom: activeTab === tab.id ? '2px solid #38bdf8' : 'none',
                  }}
                >
                  <span>{tab.icon}</span> {tab.name}
                </button>
              ))}
            </div>

            {/* Tab Body */}
            <div style={{ padding: '1.5rem' }}>
              {/* WINDOWS TAB */}
              {activeTab === 'windows' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ fontSize: '2rem' }}>🪟</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1rem' }}>TrackMyCursor for Windows</div>
                      <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                        Supports Windows 10 &amp; Windows 11 (64-bit)
                      </div>
                    </div>
                  </div>

                  <a
                    href="/TrackMyCursor-setup.exe"
                    download="TrackMyCursor-Setup.exe"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      padding: '0.85rem 1rem',
                      backgroundColor: '#14b268',
                      color: '#ffffff',
                      borderRadius: '10px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      textDecoration: 'none',
                      textAlign: 'center',
                      boxShadow: '0 4px 12px rgba(37, 99, 235, 0.4)',
                    }}
                  >
                    <span>⬇️</span> Download Windows Installer (.EXE)
                  </a>

                  <div
                    style={{
                      padding: '0.85rem 1rem',
                      borderRadius: '10px',
                      backgroundColor: 'rgba(30, 41, 59, 0.65)',
                      border: '1px solid rgba(56, 189, 248, 0.25)',
                      fontSize: '0.78rem',
                      color: '#cbd5e1',
                      lineHeight: 1.55,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800, color: '#38bdf8', marginBottom: '0.45rem' }}>
                      <span>💡</span>
                      <span>Installation &amp; Download Guide:</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <div>
                        <span style={{ color: '#ffffff', fontWeight: 700 }}>• In Google Chrome:</span> If a download warning appears, click the arrow or 3-dots (•••) next to the file and select <b>&quot;Keep&quot;</b> → <b>&quot;Keep anyway&quot;</b>.
                      </div>
                      <div>
                        <span style={{ color: '#ffffff', fontWeight: 700 }}>• On Windows SmartScreen:</span> If a blue protection screen appears, click <b>&quot;More info&quot;</b> and then click <b>&quot;Run anyway&quot;</b> to begin setup.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* MACOS TAB */}
              {activeTab === 'mac' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ fontSize: '2rem' }}>🍏</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1rem' }}>TrackMyCursor for macOS</div>
                      <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                        Compatible with macOS 10.15 Catalina and higher (including Sonoma &amp; Sequoia)
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <a
                      href="/TrackMyCursor.dmg"
                      download="TrackMyCursor.dmg"
                      style={{
                        padding: '0.75rem 0.5rem',
                        backgroundColor: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        color: '#f8fafc',
                        textDecoration: 'none',
                        textAlign: 'center',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <span style={{ fontSize: '1.2rem' }}>⚡</span>
                      <span>Apple Silicon</span>
                      <span style={{ fontSize: '0.7rem', color: '#34d399' }}>M1, M2, M3, M4 (.DMG)</span>
                    </a>

                    <a
                      href="/TrackMyCursor-Intel.dmg"
                      download="TrackMyCursor-Intel.dmg"
                      style={{
                        padding: '0.75rem 0.5rem',
                        backgroundColor: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        color: '#f8fafc',
                        textDecoration: 'none',
                        textAlign: 'center',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.25rem',
                      }}
                    >
                      <span style={{ fontSize: '1.2rem' }}>💻</span>
                      <span>Intel Mac</span>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>x64 Processors (.DMG)</span>
                    </a>
                  </div>

                  <div
                    style={{
                      padding: '0.75rem',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(51, 65, 85, 0.3)',
                      fontSize: '0.75rem',
                      color: '#94a3b8',
                      lineHeight: 1.55,
                    }}
                  >
                    🔒 <b>If macOS says &quot;TrackMyCursor is damaged&quot;:</b> Drag TrackMyCursor to <b>Applications</b>, then run this 1-line command in Terminal:
                    <div style={{ marginTop: '0.35rem', padding: '0.35rem 0.55rem', borderRadius: '6px', background: '#090e1c', color: '#34d399', fontFamily: 'monospace', fontSize: '0.72rem' }}>
                      xattr -cr /Applications/TrackMyCursor.app
                    </div>
                  </div>
                </div>
              )}

              {/* LINUX TAB */}
              {activeTab === 'linux' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ fontSize: '2rem' }}>🐧</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1rem' }}>TrackMyCursor for Linux</div>
                      <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                        Supports Ubuntu, Debian, Fedora, Arch, and all major distributions
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <a
                      href="https://github.com/mukto04/trackmycursor-build/releases/download/v1.0.0/TrackMyCursor_1.0.0_amd64.AppImage"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: '0.75rem 0.5rem',
                        backgroundColor: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        color: '#f8fafc',
                        textAlign: 'center',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.25rem',
                        textDecoration: 'none',
                      }}
                    >
                      <span style={{ fontSize: '1.2rem' }}>📦</span>
                      <span style={{ color: '#e2e8f0' }}>Universal AppImage</span>
                      <span style={{ fontSize: '0.7rem', color: '#34d399' }}>.AppImage • Ready</span>
                    </a>

                    <a
                      href="/TrackMyCursor.deb"
                      download="TrackMyCursor.deb"
                      style={{
                        padding: '0.75rem 0.5rem',
                        backgroundColor: 'rgba(16, 185, 129, 0.14)',
                        border: '1px solid rgba(16, 185, 129, 0.35)',
                        borderRadius: '10px',
                        color: '#ffffff',
                        textAlign: 'center',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.25rem',
                        textDecoration: 'none',
                      }}
                    >
                      <span style={{ fontSize: '1.2rem' }}>🐧</span>
                      <span style={{ color: '#e2e8f0' }}>Debian / Ubuntu</span>
                      <span style={{ fontSize: '0.7rem', color: '#34d399' }}>.deb • Ready</span>
                    </a>
                  </div>

                  <div
                    style={{
                      padding: '0.75rem',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(51, 65, 85, 0.3)',
                      fontSize: '0.75rem',
                      color: '#94a3b8',
                      lineHeight: 1.5,
                      fontFamily: 'monospace',
                    }}
                  >
                    sudo apt install ./TrackMyCursor.deb
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              style={{
                padding: '0.75rem 1.5rem',
                borderTop: '1px solid #1e293b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.75rem',
                color: '#64748b',
                background: '#0b1329',
              }}
            >
              <span>Single Account — Syncs across Windows, macOS &amp; Linux</span>
              <span style={{ color: '#94a3b8' }}>v1.0.0 Stable</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
