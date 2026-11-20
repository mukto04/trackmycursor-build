'use client';

import React, { useState } from 'react';
import styles from './company-dashboard-hero.module.css';

export function CompanyDashboardHero() {
  const [activeTab, setActiveTab] = useState<'console' | 'dualScreen' | 'desktop'>('console');

  return (
    <div className={styles.frame} aria-label="Company management console live preview">
      {/* Top Titlebar with Controls & Tab Switchers */}
      <div className={styles.top}>
        <div className={styles.windowControls}>
          <span className={styles.dotRed} />
          <span className={styles.dotYellow} />
          <span className={styles.dotGreen} />
        </div>

        <div className={styles.topBrandGroup}>
          <b>SigmaTracker</b>
          <span className={styles.topTitle}>/ Workspace Console</span>
        </div>

        {/* View Mode Interactive Tabs */}
        <div className={styles.viewTabs}>
          <button
            type="button"
            onClick={() => setActiveTab('console')}
            className={`${styles.viewTab} ${activeTab === 'console' ? styles.viewTabActive : ''}`}
            title="Live Team Console View"
          >
            <span>📊</span>
            <span>Console</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dualScreen')}
            className={`${styles.viewTab} ${activeTab === 'dualScreen' ? styles.viewTabActive : ''}`}
            title="Real Dual-Screen Monitor Capture"
          >
            <span>🖥️</span>
            <span>Dual Screen</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('desktop')}
            className={`${styles.viewTab} ${activeTab === 'desktop' ? styles.viewTabActive : ''}`}
            title="Native Desktop Client App"
          >
            <span>💻</span>
            <span>Desktop App</span>
          </button>
        </div>

        <span className={styles.liveBadge}>
          <i className={styles.pulseDot} /> Live Sync (18 Online)
        </span>
      </div>

      {/* VIEW 1: CONSOLE OVERVIEW (DEFAULT) */}
      {activeTab === 'console' && (
        <div className={styles.body}>
          <aside className={styles.aside}>
            <div className={styles.asideBrand}>
              <span>ST</span>
              <b>Sigma HQ</b>
            </div>
            <div className={`${styles.navItem} ${styles.navSelected}`}>Dashboard</div>
            <div className={styles.navItem} onClick={() => setActiveTab('dualScreen')}>Screenshots</div>
            <div className={styles.navItem}>Timesheets</div>
            <div className={styles.navItem}>App Usage</div>
            <div className={styles.navItem}>Employees</div>
            <div className={styles.navItem} onClick={() => setActiveTab('desktop')}>Desktop App</div>
          </aside>

          <main className={styles.mainContent}>
            <div className={styles.headingRow}>
              <div>
                <small>REAL-TIME TEAM VISIBILITY</small>
                <h3>Good morning, Engineering Team</h3>
              </div>
              <button type="button" title="Download verified work reports">
                📥 Download Report (CSV)
              </button>
            </div>

            <div className={styles.metricsGrid}>
              <article className={styles.metricCard}>
                <span className={styles.metricLabel}>ACTIVE NOW</span>
                <strong className={styles.metricValue}>18</strong>
                <span className={styles.metricNote}>● 91% attendance</span>
              </article>
              <article className={styles.metricCard}>
                <span className={styles.metricLabel}>TIME LOGGED</span>
                <strong className={styles.metricValue}>126h 42m</strong>
                <span className={styles.metricNote}>+14% vs yesterday</span>
              </article>
              <article className={styles.metricCard}>
                <span className={styles.metricLabel}>AVG. FOCUS</span>
                <strong className={styles.metricValue}>94%</strong>
                <span className={styles.metricNote}>Productive zone</span>
              </article>
              <article className={styles.metricCard}>
                <span className={styles.metricLabel}>AUTO-PAUSE</span>
                <strong className={styles.metricValue}>6m</strong>
                <span className={styles.metricNote}>Zero wasted hours</span>
              </article>
            </div>

            <div className={styles.middleSection}>
              {/* Activity Timeline Chart */}
              <section className={styles.activityCard}>
                <div className={styles.cardHeader}>
                  <b>Team Activity Timeline</b>
                  <span>Today (Hourly)</span>
                </div>
                <div className={styles.chartBars}>
                  {[45, 62, 58, 82, 74, 94, 88, 92, 70, 78].map((height, i) => (
                    <i key={i} style={{ height: `${height}%` }} title={`Hour ${i + 9}:00 - ${height}% active`} />
                  ))}
                </div>
                <div className={styles.chartLabels}>
                  <span>09:00</span>
                  <span>12:00</span>
                  <span>15:00</span>
                  <span>18:00</span>
                </div>
              </section>

              {/* REAL ASSET 1: Dual-Screen Monitor Auto-Capture */}
              <section className={styles.shotsCard}>
                <div className={styles.cardHeader}>
                  <b>Recent Dual-Screen Capture</b>
                  <span onClick={() => setActiveTab('dualScreen')} style={{ cursor: 'pointer' }}>
                    🔍 Inspect 4K →
                  </span>
                </div>

                <div
                  className={styles.realCaptureBox}
                  onClick={() => setActiveTab('dualScreen')}
                  title="Click to view full dual-screen panoramic capture"
                >
                  <img
                    src="/images/hero-dual-screen.jpg"
                    alt="Automatic Dual Monitor Workstation Capture (VS Code and Figma)"
                    className={styles.realCaptureImg}
                    loading="eager"
                  />
                  <div className={styles.realCaptureTag}>
                    <span className={styles.pulseDot} />
                    <span>Display 1 (VS Code) + Display 2 (Figma)</span>
                  </div>
                  <div className={styles.realCaptureTime}>
                    <span>10:42 AM • 98% Focus</span>
                  </div>
                </div>
              </section>
            </div>

            {/* REAL ASSETS 2, 3, 4: Live Employee Stream with Real Profile Photos */}
            <section className={styles.teamCard}>
              <div className={styles.cardHeader}>
                <b>Live Employee Stream</b>
                <span>18 Active Now</span>
              </div>
              <div className={styles.teamRows}>
                <div className={styles.teamRow}>
                  <div className={styles.teamAvatarWrapper}>
                    <img
                      src="/images/avatars/alex.jpg"
                      alt="Alex Rivera"
                      className={styles.teamAvatarImg}
                    />
                    <span className={styles.teamOnlineDot} />
                  </div>
                  <div className={styles.teamInfo}>
                    <span className={styles.teamName}>Alex Rivera</span>
                    <span className={styles.teamRole}>Senior Backend Dev • Working on API auth</span>
                  </div>
                  <span className={styles.teamHours}>6h 18m</span>
                  <span className={styles.teamScore}>94% focus</span>
                </div>

                <div className={styles.teamRow}>
                  <div className={styles.teamAvatarWrapper}>
                    <img
                      src="/images/avatars/sara.jpg"
                      alt="Sara Khan"
                      className={styles.teamAvatarImg}
                    />
                    <span className={styles.teamOnlineDot} />
                  </div>
                  <div className={styles.teamInfo}>
                    <span className={styles.teamName}>Sara Khan</span>
                    <span className={styles.teamRole}>Product Designer • Mobile design system</span>
                  </div>
                  <span className={styles.teamHours}>5h 42m</span>
                  <span className={styles.teamScore}>96% focus</span>
                </div>

                <div className={styles.teamRow}>
                  <div className={styles.teamAvatarWrapper}>
                    <img
                      src="/images/avatars/david.jpg"
                      alt="David Kim"
                      className={styles.teamAvatarImg}
                    />
                    <span className={styles.teamOnlineDot} />
                  </div>
                  <div className={styles.teamInfo}>
                    <span className={styles.teamName}>David Kim</span>
                    <span className={styles.teamRole}>Systems Engineer • Rust offline buffer</span>
                  </div>
                  <span className={styles.teamHours}>4h 56m</span>
                  <span className={styles.teamScore}>92% focus</span>
                </div>
              </div>
            </section>
          </main>
        </div>
      )}

      {/* VIEW 2: FULL DUAL-SCREEN PANORAMIC CAPTURE VIEW */}
      {activeTab === 'dualScreen' && (
        <div className={styles.fullScreenPreviewBox}>
          <div className={styles.previewToolbar}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span className={styles.pulseDot} />
              <strong style={{ color: '#f8fafc', fontSize: '0.82rem' }}>
                Real Dual-Screen Automatic Stitch (Display 1 + Display 2)
              </strong>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('console')}
              className={styles.backToConsoleBtn}
            >
              ← Back to Dashboard
            </button>
          </div>

          <div className={styles.dualScreenHeroDisplay}>
            <img
              src="/images/hero-dual-screen.jpg"
              alt="Automatic Dual-Screen Panoramic Stitch with VS Code and Figma"
              className={styles.fullDualImg}
            />
            <div className={styles.dualDisplayOverlayRow}>
              <div className={styles.dualScreenPillLeft}>
                <span>🖥️ Display 1: Visual Studio Code (TypeScript)</span>
              </div>
              <div className={styles.dualScreenPillRight}>
                <span>🖥️ Display 2: Figma UI Canvas (Design System)</span>
              </div>
            </div>
          </div>

          <div className={styles.previewTelemetryFooter}>
            <div className={styles.previewSpecItem}>
              <span>📸 Stitched Resolution:</span>
              <strong>Dual 4K Ultra-HD</strong>
            </div>
            <div className={styles.previewSpecItem}>
              <span>⚡ Capture Overhead:</span>
              <strong>0.02s Background Rust Hook</strong>
            </div>
            <div className={styles.previewSpecItem}>
              <span>🔒 Privacy Guarantee:</span>
              <strong>Zero Keylogging • Encrypted AES-256</strong>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: NATIVE DESKTOP CLIENT SPOTLIGHT */}
      {activeTab === 'desktop' && (
        <div className={styles.fullScreenPreviewBox}>
          <div className={styles.previewToolbar}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span className={styles.pulseDot} />
              <strong style={{ color: '#f8fafc', fontSize: '0.82rem' }}>
                SigmaTracker Desktop Client v2.0 • Native Engine
              </strong>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('console')}
              className={styles.backToConsoleBtn}
            >
              ← Back to Dashboard
            </button>
          </div>

          <div className={styles.desktopWidgetShowcaseGrid}>
            <div className={styles.desktopWidgetPreviewCard}>
              <img
                src="/images/hero-desktop-widget.jpg"
                alt="SigmaTracker Native Desktop Client Widget"
                className={styles.desktopWidgetImg}
              />
            </div>

            <div className={styles.desktopWidgetDetails}>
              <div className={styles.widgetBadge}>ULTRA-LIGHTWEIGHT RUST + TAURI</div>
              <h4>Built for Zero Lag &amp; Silent Background Operation</h4>
              <p>
                Unlike bloated Electron apps that consume 500MB+ RAM, SigmaTracker stays quietly in the tray, consuming less than 15MB memory.
              </p>

              <div className={styles.widgetCheckList}>
                <div>✓ <strong>13.8MB RAM footprint</strong> with 0% CPU consumption</div>
                <div>✓ <strong>100% Offline Buffer Sync:</strong> Keeps working even if WiFi drops</div>
                <div>✓ <strong>Multi-Monitor Stitch:</strong> Auto-captures 2 to 4 screens at once</div>
                <div>✓ <strong>Auto-Idle Purge:</strong> Detects away time after 5 minutes</div>
              </div>

              <div style={{ marginTop: '1rem' }}>
                <a href="/SigmaTracker-setup.exe" download className={styles.downloadWidgetBtn}>
                  ⬇ Download Native Client (.EXE)
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
