'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MultiPlatformDownload } from '@/components/MultiPlatformDownloadModal';
import { PricingForm } from './PricingForm';
import { CompanyDashboardHero } from './CompanyDashboardHero';
import styles from './premium-landing.module.css';

export default function PremiumLanding({ seatPrice = 1 }: { seatPrice?: number }) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isPrivacyBlurred, setIsPrivacyBlurred] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [howItWorksStep, setHowItWorksStep] = useState<number>(1);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const faqs = [
    {
      q: 'Does SigmaTracker record sensitive passwords or keystrokes?',
      a: 'No, absolutely not. SigmaTracker strictly measures the frequency and rhythm of activity (number of mouse clicks and key events per minute) to compute a focus score. It never logs actual keystrokes, clipboard text, or passwords.',
      category: 'PRIVACY & SECURITY',
      icon: '🔒',
      filter: 'privacy'
    },
    {
      q: 'Does the desktop app capture multiple monitors (dual screens)?',
      a: 'Yes, 100%! The native desktop client automatically detects all connected monitors (Screen 1, Screen 2, etc.) and stitches them into a high-res panoramic capture without any awkward screen-share prompts.',
      category: 'SCREEN CAPTURE',
      icon: '📸',
      filter: 'screen'
    },
    {
      q: 'Can employees see their own tracked hours and screenshots?',
      a: 'Yes! We believe in transparent, trust-first monitoring. Every employee has their own dedicated dashboard where they can see their logged hours, timesheets, and captured screenshots.',
      category: 'TRANSPARENCY',
      icon: '👥',
      filter: 'privacy'
    },
    {
      q: `How does the $${seatPrice} per seat monthly pricing work?`,
      a: `It is simple and completely transparent. You only pay $${seatPrice} per team member each month. There are no setup fees, no tiers, and no annual contracts. You can add or remove seats at any time.`,
      category: 'PRICING & SEATS',
      icon: '💎',
      filter: 'pricing'
    },
    {
      q: 'Will the desktop app auto-update when new features arrive?',
      a: 'Yes! Running desktop apps receive seamless in-app update notifications with 1-click upgrade. Your login sessions, tracked history, and settings are 100% preserved.',
      category: 'DESKTOP APP',
      icon: '⚡',
      filter: 'app'
    },
    {
      q: 'Does the desktop app track offline when internet drops?',
      a: 'Yes. If a team member temporarily loses internet connection, the native desktop client securely buffers their time and activity locally and automatically synchronizes when connection is restored.',
      category: 'OFFLINE SYNC',
      icon: '📶',
      filter: 'app'
    }
  ];

  const categories = [
    { id: 'all', label: 'All Questions' },
    { id: 'privacy', label: '🔒 Privacy & Security' },
    { id: 'screen', label: '📸 Multi-Screen' },
    { id: 'pricing', label: '💎 Pricing & Seats' },
    { id: 'app', label: '⚡ Desktop App' },
  ];

  const filteredFaqs = selectedCategory === 'all'
    ? faqs
    : faqs.filter(f => f.filter === selectedCategory);

  return (
    <main className={styles.page}>
      {/* ---------------- NAVIGATION HEADER ---------------- */}
      <header className={styles.header}>
        <Link href="/" onClick={() => setIsMobileMenuOpen(false)}>
          <Image src="/images/logo.png" alt="SigmaTracker" width={162} height={40} priority style={{ objectFit: 'contain', width: 'auto', height: '40px' }} />
        </Link>
        <nav className={styles.nav}>
          <a href="#features">Features</a>
          <a href="#comparison">Why Us</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#desktop-app">Desktop App</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className={styles.headerActions}>
          <Link href="/login" className={styles.headerLoginLink}>Log in</Link>
          <a className={`${styles.button} ${styles.headerTrialBtn}`} href="#pricing">
            Get Started
          </a>
          <button
            type="button"
            className={styles.mobileMenuToggle}
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* ---------------- MOBILE DRAWER NAVIGATION ---------------- */}
      {isMobileMenuOpen && (
        <div className={styles.mobileNavOverlay} onClick={() => setIsMobileMenuOpen(false)}>
          <div className={styles.mobileNavDrawer} onClick={(e) => e.stopPropagation()}>
            <div className={styles.mobileNavHeader}>
              <span className={styles.mobileNavTitle}>Navigation</span>
              <button
                type="button"
                className={styles.mobileNavCloseBtn}
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close navigation"
              >
                ✕
              </button>
            </div>
            <div className={styles.mobileNavLinks}>
              <a href="#features" onClick={() => setIsMobileMenuOpen(false)}>
                <span>✨</span> Features
              </a>
              <a href="#comparison" onClick={() => setIsMobileMenuOpen(false)}>
                <span>⚖️</span> Why Us
              </a>
              <a href="#how-it-works" onClick={() => setIsMobileMenuOpen(false)}>
                <span>🔄</span> How It Works
              </a>
              <a href="#desktop-app" onClick={() => setIsMobileMenuOpen(false)}>
                <span>💻</span> Desktop App
              </a>
              <a href="#pricing" onClick={() => setIsMobileMenuOpen(false)}>
                <span>💎</span> Pricing &amp; Plans
              </a>
              <a href="#faq" onClick={() => setIsMobileMenuOpen(false)}>
                <span>❓</span> FAQ &amp; Support
              </a>
            </div>
            <div className={styles.mobileNavActions}>
              <Link href="/login" className={styles.mobileNavLogin} onClick={() => setIsMobileMenuOpen(false)}>
                Log In to Workspace
              </Link>
              <a href="#pricing" className={styles.mobileNavTrial} onClick={() => setIsMobileMenuOpen(false)}>
                Choose Plan &amp; Get Started →
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- HERO SECTION ---------------- */}
      <div className={styles.heroWrapper}>
        <div className={styles.heroBackgroundGlow} />
        <div className={styles.heroGridPattern} />
        
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <div className={styles.kickerPill}>
              <span className={styles.pulseDot} />
              <span>Next-Gen Workforce Operating System • v2.0</span>
            </div>
            <h1>
              Make every working hour{' '}
              <span className={styles.gradientText}>visible, honest &amp; productive.</span>
            </h1>
            <p className={styles.heroSubtitle}>
              The modern productivity operating system for remote &amp; hybrid teams. Automated dual-screen captures, native activity intelligence, and 1-click timesheet reports — at just ${seatPrice}/seat/month.
            </p>
            <div className={styles.heroActions}>
              <a className={styles.button} href="#pricing">
                Choose Plan &amp; Get Started →
              </a>
              <MultiPlatformDownload buttonClassName={styles.buttonSecondary} showAllPlatformsLink={false} />
            </div>

            <div className={styles.socialProof}>
              <div className={styles.avatarStack}>
                <img src="/images/avatars/alex.jpg" alt="Alex Rivera" className={styles.avatarImg} />
                <img src="/images/avatars/sara.jpg" alt="Sara Khan" className={styles.avatarImg} />
                <img src="/images/avatars/david.jpg" alt="David Kim" className={styles.avatarImg} />
                <span className={styles.avatarMore}>+150</span>
              </div>
              <div className={styles.proofText}>
                <div className={styles.stars}>★★★★★</div>
                Trusted by 150+ teams across 20+ countries • 99.8% Reliability
              </div>
            </div>
          </div>

          <div className={styles.heroConsoleContainer}>
            {/* Floating Top Telemetry Badge */}
            <div className={styles.floatingTelemetryBadge1}>
              <span className={styles.pulseDot} />
              <span>📸 Dual-Screen Capture • 2 Displays Live</span>
            </div>

            {/* The Main Interactive Hero Console with 4-5 real visual assets */}
            <CompanyDashboardHero />

            {/* Floating Bottom Overlap: Real Desktop App Widget Window */}
            <div className={styles.floatingDesktopWidgetWindow}>
              <div className={styles.floatingDesktopHeader}>
                <div className={styles.floatingWindowDots}>
                  <span style={{ background: '#ef4444' }} />
                  <span style={{ background: '#f59e0b' }} />
                  <span style={{ background: '#10b981' }} />
                </div>
                <span className={styles.floatingDesktopTitle}>SigmaTracker Desktop v2.0</span>
                <span className={styles.floatingDesktopLive}>● Live</span>
              </div>
              <div className={styles.floatingDesktopBody}>
                <img
                  src="/images/hero-desktop-widget.jpg"
                  alt="SigmaTracker Native Desktop Tracker Widget"
                  className={styles.floatingDesktopImg}
                />
              </div>
              <div className={styles.floatingDesktopFooter}>
                <span style={{ color: '#38bdf8' }}>⚡ Rust Engine (&lt;15MB RAM)</span>
                <span style={{ color: '#34d399' }}>03:45:18</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ---------------- CONTINUOUS MARQUEE BAND ---------------- */}
      <section className={styles.marqueeContainer}>
        <div className={styles.marqueeTrack}>
          <div className={styles.marqueeItem}>
            <span>⚡</span> <strong>100% Rust &amp; Tauri Native Engine</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>📸</span> <strong>Dual &amp; Multi-Screen Auto-Stitch</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>🔒</span> <strong>Zero-Keylogging Privacy Shield</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>📊</span> <strong>1-Click Verified Work Reports (CSV)</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>📶</span> <strong>Offline Workspace Buffering</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>💻</span> <strong>Cross-Platform: Windows, macOS &amp; Linux</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>⏱️</span> <strong>Smart Auto-Idle Detection</strong>
          </div>

          {/* Repeat for seamless infinite loop */}
          <div className={styles.marqueeItem}>
            <span>⚡</span> <strong>100% Rust &amp; Tauri Native Engine</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>📸</span> <strong>Dual &amp; Multi-Screen Auto-Stitch</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>🔒</span> <strong>Zero-Keylogging Privacy Shield</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>📊</span> <strong>1-Click Verified Work Reports (CSV)</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>📶</span> <strong>Offline Workspace Buffering</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>💻</span> <strong>Cross-Platform: Windows, macOS &amp; Linux</strong>
          </div>
          <div className={styles.marqueeItem}>
            <span>⏱️</span> <strong>Smart Auto-Idle Detection</strong>
          </div>
        </div>
      </section>

      {/* ---------------- BENTO GRID PLATFORM FEATURES ---------------- */}
      <section id="features" className={styles.sectionContainer}>
        <div className={styles.sectionHeader}>
          <span className={styles.kicker}>FLAGSHIP CAPABILITIES</span>
          <h2>Stop guessing how work moves forward.</h2>
          <p>
            SigmaTracker delivers actionable clarity for founders, project managers, and remote teams without invasive micromanagement.
          </p>
        </div>

        <div className={styles.bentoGrid}>
          {/* Bento Card 1: Dual-Screen Smart Capture (Span 7) */}
          <article className={`${styles.bentoCard} ${styles.bentoCardCol7}`}>
            <div className={styles.bentoHeader}>
              <div className={styles.bentoIcon}>📸</div>
              <div className={styles.bentoTitle}>
                <h3>Dual &amp; Multi-Monitor Smart Capture</h3>
                <p>
                  Silently records high-res proof of work across all connected displays simultaneously. Automatically stitches multiple monitors into one panoramic preview with optional privacy blur.
                </p>
              </div>
            </div>

            <div className={styles.dualMonitorMock}>
              <div className={styles.dualTopBar}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className={styles.pulseDot} />
                  <span>2 Active Displays (3840 × 1080)</span>
                </div>
                <span>Captured: Today, 2:32 PM</span>
              </div>

              <div className={styles.dualScreenWrapper}>
                {/* Screen 1 */}
                <div className={`${styles.screenMock} ${isPrivacyBlurred ? styles.blurredContent : ''}`}>
                  <div className={styles.screenMockHeader}>
                    <span>Display 1 • VS Code</span>
                    <span style={{ color: '#10b981' }}>● In Focus</span>
                  </div>
                  <div className={styles.screenContentSim}>
                    <div className={styles.codeLine} style={{ width: '85%' }} />
                    <div className={styles.codeLine} style={{ width: '60%' }} />
                    <div className={styles.codeLine} style={{ width: '75%', background: '#3b82f6' }} />
                    <div className={styles.codeLine} style={{ width: '45%' }} />
                  </div>
                </div>

                {/* Screen 2 */}
                <div className={`${styles.screenMock} ${isPrivacyBlurred ? styles.blurredContent : ''}`}>
                  <div className={styles.screenMockHeader}>
                    <span>Display 2 • Team Dashboard</span>
                    <span style={{ color: '#60a5fa' }}>● Chrome</span>
                  </div>
                  <div className={styles.screenContentSim}>
                    <div className={styles.codeLine} style={{ width: '90%' }} />
                    <div className={styles.codeLine} style={{ width: '40%', background: '#10b981' }} />
                    <div className={styles.codeLine} style={{ width: '70%' }} />
                  </div>
                  {isPrivacyBlurred && <span className={styles.privacyBlurTag}>🔒 Privacy Shield Active</span>}
                </div>
              </div>

              <div className={styles.dualControlRow}>
                <span style={{ color: '#94a3b8' }}>
                  Status: {isPrivacyBlurred ? 'Confidential client data blurred' : 'Crisp high-resolution capture'}
                </span>
                <button
                  type="button"
                  className={styles.privacyToggleBtn}
                  onClick={() => setIsPrivacyBlurred(!isPrivacyBlurred)}
                >
                  {isPrivacyBlurred ? '👁️ Disable Blur' : '🔒 Preview Privacy Blur'}
                </button>
              </div>
            </div>
          </article>

          {/* Bento Card 2: Activity Rhythm Wave (Span 5) */}
          <article className={`${styles.bentoCard} ${styles.bentoCardCol5}`}>
            <div className={styles.bentoHeader}>
              <div className={styles.bentoIcon}>⚡</div>
              <div className={styles.bentoTitle}>
                <h3>Focus Velocity &amp; Rhythm</h3>
                <p>
                  Zero keylogging. Analyzes input momentum to detect authentic productive flow vs idle time with 0% CPU impact.
                </p>
              </div>
            </div>

            <div className={styles.activityWaveMock}>
              <div className={styles.waveScoreHeader}>
                <div>
                  <small style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Focus Score</small>
                  <strong>94% Velocity</strong>
                </div>
                <span>● Productive Zone</span>
              </div>

              <div className={styles.waveBarsContainer}>
                {[35, 55, 75, 90, 85, 94, 78, 88, 92, 80, 85, 95].map((val, i) => (
                  <div key={i} className={styles.waveBar} style={{ height: `${val}%`, animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>

              <div className={styles.waveStatsRow}>
                <div>
                  <b>84 keys/min</b>
                  <span>Typing Rhythm</span>
                </div>
                <div>
                  <b>36 clicks/min</b>
                  <span>Mouse Precision</span>
                </div>
              </div>
            </div>
          </article>

          {/* Bento Card 3: App & URL Intelligence (Span 5) */}
          <article className={`${styles.bentoCard} ${styles.bentoCardCol5}`}>
            <div className={styles.bentoHeader}>
              <div className={styles.bentoIcon}>💻</div>
              <div className={styles.bentoTitle}>
                <h3>Workspace App Intelligence</h3>
                <p>
                  Automatically classifies time spent across code editors, design tools, communications, and research.
                </p>
              </div>
            </div>

            <div className={styles.appBreakdownMock}>
              <div className={styles.appItemCard}>
                <div className={styles.appItemIcon} style={{ background: '#eff6ff', color: '#2563eb' }}>💻</div>
                <div className={styles.appItemDetails}>
                  <div className={styles.appItemHeader}>
                    <span>VS Code</span>
                    <span style={{ color: '#2563eb' }}>4h 18m (82%)</span>
                  </div>
                  <div className={styles.appMeterBg}>
                    <div className={styles.appMeterFill} style={{ width: '82%', background: '#2563eb' }} />
                  </div>
                </div>
              </div>

              <div className={styles.appItemCard}>
                <div className={styles.appItemIcon} style={{ background: '#f5f3ff', color: '#7c3aed' }}>🎨</div>
                <div className={styles.appItemDetails}>
                  <div className={styles.appItemHeader}>
                    <span>Figma UI</span>
                    <span style={{ color: '#7c3aed' }}>2h 30m (58%)</span>
                  </div>
                  <div className={styles.appMeterBg}>
                    <div className={styles.appMeterFill} style={{ width: '58%', background: '#7c3aed' }} />
                  </div>
                </div>
              </div>

              <div className={styles.appItemCard}>
                <div className={styles.appItemIcon} style={{ background: '#ecfdf5', color: '#059669' }}>🌐</div>
                <div className={styles.appItemDetails}>
                  <div className={styles.appItemHeader}>
                    <span>Chrome Browser</span>
                    <span style={{ color: '#059669' }}>1h 12m (28%)</span>
                  </div>
                  <div className={styles.appMeterBg}>
                    <div className={styles.appMeterFill} style={{ width: '28%', background: '#10b981' }} />
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* Bento Card 4: Verified Timesheets Table (Span 7) */}
          <article className={`${styles.bentoCard} ${styles.bentoCardCol7}`}>
            <div className={styles.bentoHeader}>
              <div className={styles.bentoIcon}>📊</div>
              <div className={styles.bentoTitle}>
                <h3>1-Click Verified Timesheets &amp; Work Reports</h3>
                <p>
                  Zero manual logs. Computes exact start, end, active duration, and attendance accuracy for every employee ready for 1-click CSV export.
                </p>
              </div>
            </div>

            <div className={styles.timesheetTableMock}>
              <div className={styles.timesheetRow} style={{ background: '#f8fafc', fontWeight: 800, color: '#475569', fontSize: '0.74rem' }}>
                <span>EMPLOYEE</span>
                <span>LOGGED</span>
                <span>FOCUS</span>
                <span>STATUS</span>
              </div>

              <div className={styles.timesheetRow}>
                <div className={styles.timesheetUser}>
                  <div className={styles.timesheetAvatar}>AM</div>
                  <span>Alex Morgan</span>
                </div>
                <span style={{ fontWeight: 700 }}>8h 15m</span>
                <span style={{ color: '#10b981', fontWeight: 700 }}>96%</span>
                <span className={styles.verifiedChip}>✓ Verified</span>
              </div>

              <div className={styles.timesheetRow}>
                <div className={styles.timesheetUser}>
                  <div className={styles.timesheetAvatar} style={{ background: '#fdf2f8', color: '#db2777' }}>RW</div>
                  <span>Riley Wong</span>
                </div>
                <span style={{ fontWeight: 700 }}>7h 45m</span>
                <span style={{ color: '#10b981', fontWeight: 700 }}>92%</span>
                <span className={styles.verifiedChip}>✓ Verified</span>
              </div>

              <div className={styles.timesheetRow}>
                <div className={styles.timesheetUser}>
                  <div className={styles.timesheetAvatar} style={{ background: '#f0fdf4', color: '#16a34a' }}>JS</div>
                  <span>Jordan Smith</span>
                </div>
                <span style={{ fontWeight: 700 }}>6h 50m</span>
                <span style={{ color: '#10b981', fontWeight: 700 }}>94%</span>
                <span className={styles.verifiedChip}>✓ Verified</span>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* ---------------- HIGH-CONTRAST COMPARISON MATRIX ---------------- */}
      <section id="comparison" className={styles.comparisonSection}>
        <div className={styles.comparisonGlow} />
        <div className={styles.comparisonWrapper}>
          <div className={styles.sectionHeader}>
            <span className={styles.kicker} style={{ color: '#60a5fa' }}>THE FAIR ALTERNATIVE</span>
            <h2 style={{ color: '#ffffff' }}>Why modern teams switch to SigmaTracker.</h2>
            <p style={{ color: '#94a3b8' }}>
              Old-school trackers feel like invasive surveillance that ruins team trust. SigmaTracker replaces bloated spyware with lightweight intelligence and team transparency.
            </p>
          </div>

          <div className={styles.comparisonGrid}>
            {/* Legacy Trackers */}
            <div className={styles.comparisonBad}>
              <div className={styles.comparisonBadHeader}>
                <div className={styles.compareIconBad}>✕</div>
                <div>
                  <h3>Legacy Spyware Trackers</h3>
                  <p>Hubstaff, Time Doctor, Teramind, etc.</p>
                </div>
              </div>

              <div className={styles.comparisonRowsList}>
                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconBad}>✕</div>
                  <div className={`${styles.rowText} ${styles.rowTextBad}`}>
                    <span className={styles.rowCategory}>PRICING &amp; MARKUP</span>
                    <div className={styles.rowTitle}>$7 to $15 per user / month</div>
                    <span className={styles.rowDesc}>High seat markups, hidden addon tiers, and steep price hikes.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconBad}>✕</div>
                  <div className={`${styles.rowText} ${styles.rowTextBad}`}>
                    <span className={styles.rowCategory}>PRIVACY &amp; SECURITY</span>
                    <div className={styles.rowTitle}>Invasive Keylogging</div>
                    <span className={styles.rowDesc}>Records sensitive employee passwords, private messages, and clipboard text.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconBad}>✕</div>
                  <div className={`${styles.rowText} ${styles.rowTextBad}`}>
                    <span className={styles.rowCategory}>SYSTEM IMPACT</span>
                    <div className={styles.rowTitle}>500MB+ RAM Consumption</div>
                    <span className={styles.rowDesc}>Bloated Electron wrapper that overheats laptops and drains battery life.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconBad}>✕</div>
                  <div className={`${styles.rowText} ${styles.rowTextBad}`}>
                    <span className={styles.rowCategory}>MULTI-MONITOR SUPPORT</span>
                    <div className={styles.rowTitle}>Single Screen Only</div>
                    <span className={styles.rowDesc}>Fails to capture dual monitors or requires awkward browser screen-sharing.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconBad}>✕</div>
                  <div className={`${styles.rowText} ${styles.rowTextBad}`}>
                    <span className={styles.rowCategory}>TEAM CULTURE</span>
                    <div className={styles.rowTitle}>Stealth Surveillance</div>
                    <span className={styles.rowDesc}>Secret spying breeds deep resentment, micromanagement, and high turnover.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconBad}>✕</div>
                  <div className={`${styles.rowText} ${styles.rowTextBad}`}>
                    <span className={styles.rowCategory}>FLEXIBILITY</span>
                    <div className={styles.rowTitle}>Locked Annual Contracts</div>
                    <span className={styles.rowDesc}>Complex sales cycles, cancellation penalties, and rigid billing lock-ins.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* SigmaTracker Standard */}
            <div className={styles.comparisonGood}>
              <span className={styles.comparisonGoodBadge}>✨ THE MODERN STANDARD</span>
              <div className={styles.comparisonGoodHeader}>
                <div className={styles.compareIconGood}>⚡</div>
                <div>
                  <h3>SigmaTracker Experience</h3>
                  <p>Engineered for high-trust, high-performance teams</p>
                </div>
              </div>

              <div className={styles.comparisonRowsList}>
                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconGood}>✓</div>
                  <div className={`${styles.rowText} ${styles.rowTextGood}`}>
                    <span className={styles.rowCategory}>PRICING &amp; VALUE</span>
                    <div className={styles.rowTitle}>
                      <span>Just ${seatPrice} / seat / month</span>
                      <span className={styles.saveBadge}>Save 85%</span>
                    </div>
                    <span className={styles.rowDesc}>Flat, honest pricing with zero tiers, zero hidden setup fees, and zero addons.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconGood}>✓</div>
                  <div className={`${styles.rowText} ${styles.rowTextGood}`}>
                    <span className={styles.rowCategory}>PRIVACY &amp; COMPLIANCE</span>
                    <div className={styles.rowTitle}>
                      <span>Focus Velocity &amp; Rhythm</span>
                      <span className={styles.highlightPill}>Zero Keylogging</span>
                    </div>
                    <span className={styles.rowDesc}>Measures input rhythm and focus velocity without capturing actual keys or text.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconGood}>✓</div>
                  <div className={`${styles.rowText} ${styles.rowTextGood}`}>
                    <span className={styles.rowCategory}>NATIVE PERFORMANCE</span>
                    <div className={styles.rowTitle}>
                      <span>&lt; 15MB RAM • 0% CPU Overhead</span>
                      <span className={styles.highlightPill}>Rust Native</span>
                    </div>
                    <span className={styles.rowDesc}>Built with Rust &amp; Tauri. Runs silent in the background with zero laptop lag.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconGood}>✓</div>
                  <div className={`${styles.rowText} ${styles.rowTextGood}`}>
                    <span className={styles.rowCategory}>DISPLAY INTELLIGENCE</span>
                    <div className={styles.rowTitle}>
                      <span>Automatic Dual &amp; Multi-Screen</span>
                      <span className={styles.highlightPill}>Panoramic</span>
                    </div>
                    <span className={styles.rowDesc}>Detects all active monitors and auto-stitches them into high-res captures.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconGood}>✓</div>
                  <div className={`${styles.rowText} ${styles.rowTextGood}`}>
                    <span className={styles.rowCategory}>TRANSPARENCY &amp; TRUST</span>
                    <div className={styles.rowTitle}>
                      <span>Dedicated Employee Portal</span>
                      <span className={styles.highlightPill}>Trust First</span>
                    </div>
                    <span className={styles.rowDesc}>Employees see their own logged hours, activity scores, and screenshot archives.</span>
                  </div>
                </div>

                <div className={styles.comparisonRowItem}>
                  <div className={styles.rowIconGood}>✓</div>
                  <div className={`${styles.rowText} ${styles.rowTextGood}`}>
                    <span className={styles.rowCategory}>FLEXIBILITY &amp; GUARANTEE</span>
                    <div className={styles.rowTitle}>
                      <span>Transparent Flat Pricing • Cancel Anytime</span>
                    </div>
                    <span className={styles.rowDesc}>Add or remove team members anytime with 1 click. Zero long-term contracts.</span>
                  </div>
                </div>
              </div>

              <div className={styles.compareCtaBox}>
                <a className={styles.compareCtaBtn} href="#pricing">
                  Choose Plan &amp; Get Started →
                </a>
                <span className={styles.compareCtaSubtext}>
                  Instant setup in under 3 minutes • Flat $1/seat/month
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Telemetry Proof Bar */}
          <div className={styles.compareTelemetryBar}>
            <div className={styles.telemetryCard}>
              <span className={styles.telemetryStat}>85%</span>
              <span className={styles.telemetryLabel}>Average Cost Reduction</span>
              <span className={styles.telemetrySub}>Save thousands annually compared to $15/seat legacy tools</span>
            </div>
            <div className={styles.telemetryCard}>
              <span className={styles.telemetryStat}>&lt; 15MB</span>
              <span className={styles.telemetryLabel}>Lightweight Native Memory</span>
              <span className={styles.telemetrySub}>97% less RAM usage than heavy Electron competitors</span>
            </div>
            <div className={styles.telemetryCard}>
              <span className={styles.telemetryStat}>100%</span>
              <span className={styles.telemetryLabel}>Privacy-Shield Compliant</span>
              <span className={styles.telemetrySub}>Zero keystroke recording, transparent employee portal</span>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- 4-STEP INTERACTIVE WORKFLOW LIFECYCLE (SENIOR LEVEL) ---------------- */}
      <section id="how-it-works" className={styles.howItWorksSection}>
        <div className={styles.howItWorksGlow} />
        <div className={styles.sectionHeader} style={{ position: 'relative', zIndex: 2 }}>
          <span className={styles.kicker}>COMPLETE WORKFORCE LIFECYCLE • 4 EASY STEPS</span>
          <h2>How SigmaTracker Works: From Purchase to Live Reports</h2>
          <p>
            Zero complicated enterprise IT setup. Experience how effortlessly a company purchases a plan, invites team members, begins native tracking, and accesses live verified work reports.
          </p>
        </div>

        {/* Interactive Step Switcher Tabs */}
        <div className={styles.howItWorksNavWrapper}>
          <div className={styles.howItWorksNav}>
            {[
              { id: 1, step: '01', icon: '🏢', label: 'Company Setup', sub: 'Purchase & Activate' },
              { id: 2, step: '02', icon: '👥', label: 'Invite Team', sub: 'Employee Access' },
              { id: 3, step: '03', icon: '💻', label: '1-Click Track', sub: 'Desktop App Launch' },
              { id: 4, step: '04', icon: '📊', label: 'Live Dashboard', sub: 'Reports & Analytics' },
            ].map((item) => {
              const isActive = howItWorksStep === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setHowItWorksStep(item.id)}
                  className={`${styles.howItWorksTab} ${isActive ? styles.howItWorksTabActive : ''}`}
                >
                  <div className={styles.howItWorksTabBadge}>{item.step}</div>
                  <div className={styles.howItWorksTabInfo}>
                    <div className={styles.howItWorksTabLabel}>
                      <span>{item.icon}</span> {item.label}
                    </div>
                    <div className={styles.howItWorksTabSub}>{item.sub}</div>
                  </div>
                  {isActive && <div className={styles.howItWorksTabIndicator} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Main Stage (2 Columns on Desktop) */}
        <div className={styles.howItWorksStage}>
          {/* LEFT COLUMN: Narrative & Action Highlights */}
          <div className={styles.howItWorksStory}>
            {howItWorksStep === 1 && (
              <div className={styles.stepFadeIn}>
                <div className={styles.stepStoryTag}>
                  <span className={styles.pulseDot} />
                  <span>STEP 01 OF 04 • WORKSPACE PURCHASE &amp; SETUP</span>
                </div>
                <h3 className={styles.stepStoryTitle}>
                  1. Company Purchases Plan &amp; Activates Workspace
                </h3>
                <p className={styles.stepStoryDesc}>
                  The company admin enters their organization name, selects active team seats, and completes the purchase to immediately launch a fully isolated workspace with dedicated database storage.
                </p>

                <div className={styles.stepStoryList}>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Instant Workspace Activation:</strong> Just ${seatPrice}/seat/month flat with immediate access to your private company console.
                    </div>
                  </div>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Dedicated Cloud Database:</strong> Company data, activity logs, and screenshots remain encrypted and private.
                    </div>
                  </div>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Flexible Seat Scaling:</strong> Pay only for active employees with the ability to add or adjust seats at any time.
                    </div>
                  </div>
                </div>

                <div className={styles.stepStoryFooter}>
                  <button
                    type="button"
                    onClick={() => setHowItWorksStep(2)}
                    className={styles.stepStoryNextBtn}
                  >
                    <span>Next: Invite Team Members</span>
                    <span>→</span>
                  </button>
                  <a href="#pricing" className={styles.stepStoryCtaLink}>
                    View Pricing &amp; Plans
                  </a>
                </div>
              </div>
            )}

            {howItWorksStep === 2 && (
              <div className={styles.stepFadeIn}>
                <div className={styles.stepStoryTag}>
                  <span className={styles.pulseDot} />
                  <span>STEP 02 OF 04 • TEAM ACCESS &amp; ONBOARDING</span>
                </div>
                <h3 className={styles.stepStoryTitle}>
                  2. Admin Invites Employees with 1 Click
                </h3>
                <p className={styles.stepStoryDesc}>
                  From the management console, the admin enters employee emails. Secure employee credentials, portal access, and desktop app download links are dispatched automatically.
                </p>

                <div className={styles.stepStoryList}>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Dedicated Employee Portal:</strong> Every team member has their own transparent dashboard to view logged hours.
                    </div>
                  </div>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Custom Tracking Policies:</strong> Configure dual-screen capture intervals (e.g. every 5m or 10m) and idle time detection.
                    </div>
                  </div>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Instant Project Assignment:</strong> Assign team members to specific client projects with budget tracking.
                    </div>
                  </div>
                </div>

                <div className={styles.stepStoryFooter}>
                  <button
                    type="button"
                    onClick={() => setHowItWorksStep(3)}
                    className={styles.stepStoryNextBtn}
                  >
                    <span>Next: Employee Tracker Launch</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHowItWorksStep(1)}
                    className={styles.stepStoryBackBtn}
                  >
                    ← Previous Step
                  </button>
                </div>
              </div>
            )}

            {howItWorksStep === 3 && (
              <div className={styles.stepFadeIn}>
                <div className={styles.stepStoryTag}>
                  <span className={styles.pulseDot} />
                  <span>STEP 03 OF 04 • NATIVE DESKTOP CLIENT</span>
                </div>
                <h3 className={styles.stepStoryTitle}>
                  3. Employee Downloads App &amp; Clicks &quot;Start&quot;
                </h3>
                <p className={styles.stepStoryDesc}>
                  Employees download the ultra-compact desktop client (&lt;15MB) for Windows, Mac, or Linux. With one click, the tracker records attendance, dual monitors, and keyboard/mouse focus rhythm.
                </p>

                <div className={styles.stepStoryList}>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Automatic Dual-Screen Detection:</strong> Detects multiple monitors (Screen 1 &amp; Screen 2) and stitches high-res captures.
                    </div>
                  </div>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Rust Native Engine (&lt;15MB RAM):</strong> Zero lag or PC slowdown. Stays quietly minimized in the system tray.
                    </div>
                  </div>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>100% Offline Buffer Sync:</strong> Keeps tracking even if internet disconnects, syncing securely when reconnected.
                    </div>
                  </div>
                </div>

                <div className={styles.stepStoryFooter}>
                  <button
                    type="button"
                    onClick={() => setHowItWorksStep(4)}
                    className={styles.stepStoryNextBtn}
                  >
                    <span>Next: Live Dashboard &amp; Reports</span>
                    <span>→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHowItWorksStep(2)}
                    className={styles.stepStoryBackBtn}
                  >
                    ← Previous Step
                  </button>
                </div>
              </div>
            )}

            {howItWorksStep === 4 && (
              <div className={styles.stepFadeIn}>
                <div className={styles.stepStoryTag}>
                  <span className={styles.pulseDot} />
                  <span>STEP 04 OF 04 • REAL-TIME ADMIN DASHBOARD</span>
                </div>
                <h3 className={styles.stepStoryTitle}>
                  4. Live Data Streams to Company Dashboard
                </h3>
                <p className={styles.stepStoryDesc}>
                  Tracked hours, active applications, dual-screen screenshots, and productivity scores stream live directly to the Company Admin Console. Verified work reports and timesheets can be downloaded in 1 click anytime.
                </p>

                <div className={styles.stepStoryList}>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Live Activity Stream:</strong> See who is active now, current project task, and daily worked time.
                    </div>
                  </div>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>Visual Proof of Work:</strong> Browse dual-screen panoramic screenshots with high-res zoom and activity telemetry.
                    </div>
                  </div>
                  <div className={styles.stepStoryItem}>
                    <span className={styles.stepStoryCheck}>✓</span>
                    <div>
                      <strong>1-Click Work Report Export:</strong> Download verified CSV/Excel timesheets and attendance reports anytime for company records.
                    </div>
                  </div>
                </div>

                <div className={styles.stepStoryFooter}>
                  <a href="#pricing" className={styles.button}>
                    Choose Plan &amp; Get Started →
                  </a>
                  <button
                    type="button"
                    onClick={() => setHowItWorksStep(1)}
                    className={styles.stepStoryBackBtn}
                  >
                    ↺ Restart Walkthrough
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: 3D High-Tech Window Mockup */}
          <div className={styles.howItWorksConsoleWrapper}>
            <div className={styles.howItWorksWindow}>
              {/* Window Titlebar */}
              <div className={styles.howItWorksTitlebar}>
                <div className={styles.windowControls}>
                  <span className={styles.dotRed} />
                  <span className={styles.dotYellow} />
                  <span className={styles.dotGreen} />
                </div>
                <div className={styles.howItWorksWindowTitle}>
                  {howItWorksStep === 1 && 'SigmaTracker Cloud • Workspace Creation'}
                  {howItWorksStep === 2 && 'Management Console • Employee Dispatch'}
                  {howItWorksStep === 3 && 'SigmaTracker Desktop v2.0 • Native Client'}
                  {howItWorksStep === 4 && 'Company Admin • Live Workforce Telemetry & Reports'}
                </div>
                <div className={styles.howItWorksLiveTag}>
                  <span className={styles.pulseDot} />
                  <span>Interactive Preview</span>
                </div>
              </div>

              {/* Window Body Container */}
              <div className={styles.howItWorksWindowBody}>
                {/* STAGE 1 VISUAL: Company Setup */}
                {howItWorksStep === 1 && (
                  <div className={styles.mockContentBox}>
                    <div className={styles.mockHeaderRow}>
                      <div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc' }}>
                          🏢 Acme Global Studio Inc.
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                          Primary Workspace Admin • admin@acmestudio.com
                        </div>
                      </div>
                      <span className={styles.mockBadgeSuccess}>
                        💎 Workspace Active &amp; Paid
                      </span>
                    </div>

                    <div className={styles.mockGridTwo}>
                      <div className={styles.mockStatCard}>
                        <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#94a3b8' }}>SEATS PURCHASED</div>
                        <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#38bdf8' }}>15 Seats</div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Flat ${seatPrice}/seat/month</div>
                      </div>
                      <div className={styles.mockStatCard}>
                        <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#94a3b8' }}>MONTHLY SUBSCRIPTION</div>
                        <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#34d399' }}>${15 * seatPrice}.00 / mo</div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Instant Stripe activation</div>
                      </div>
                    </div>

                    <div className={styles.mockListCard}>
                      <div className={styles.mockListItem}>
                        <span>⚡ Isolated PostgreSQL Database:</span>
                        <span style={{ color: '#34d399', fontWeight: 700 }}>Provisioned (us-east)</span>
                      </div>
                      <div className={styles.mockListItem}>
                        <span>🛡️ Enterprise Security &amp; Encryption:</span>
                        <span style={{ color: '#38bdf8', fontWeight: 700 }}>AES-256 Enabled</span>
                      </div>
                      <div className={styles.mockListItem}>
                        <span>⏱️ Onboarding Execution Time:</span>
                        <span style={{ color: '#f59e0b', fontWeight: 700 }}>24 Seconds</span>
                      </div>
                    </div>

                    <div className={styles.mockNoticeChip}>
                      <span>🚀</span>
                      <span>Workspace activated. Ready to invite team members and configure tracking rules.</span>
                    </div>
                  </div>
                )}

                {/* STAGE 2 VISUAL: Team Dispatch */}
                {howItWorksStep === 2 && (
                  <div className={styles.mockContentBox}>
                    <div className={styles.mockHeaderRow}>
                      <div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc' }}>
                          👥 Team Members &amp; Roles
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                          Dispatching invitations &amp; desktop client links
                        </div>
                      </div>
                      <button type="button" className={styles.mockBtnPrimary}>
                        + Add Employee
                      </button>
                    </div>

                    {/* Employee Table Mock */}
                    <div className={styles.mockTableCard}>
                      <div className={styles.mockTableRow}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#2563eb', display: 'grid', placeItems: 'center', fontSize: '0.75rem', fontWeight: 800 }}>AR</span>
                          <div>
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f8fafc' }}>Alex Rivera</div>
                            <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>alex@acmestudio.com</div>
                          </div>
                        </div>
                        <span className={styles.mockPillGreen}>Invite Sent ✉️</span>
                      </div>

                      <div className={styles.mockTableRow}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#7c3aed', display: 'grid', placeItems: 'center', fontSize: '0.75rem', fontWeight: 800 }}>SK</span>
                          <div>
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f8fafc' }}>Sara Khan</div>
                            <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>sara@acmestudio.com</div>
                          </div>
                        </div>
                        <span className={styles.mockPillGreen}>Active 🟢</span>
                      </div>
                    </div>

                    {/* Policy toggles */}
                    <div className={styles.mockTogglesRow}>
                      <div className={styles.mockToggleItem}>
                        <span>📸 Dual-Screen Capture</span>
                        <span style={{ color: '#34d399', fontWeight: 800 }}>Enabled (10m)</span>
                      </div>
                      <div className={styles.mockToggleItem}>
                        <span>⏱️ Idle Timeout Auto-Purge</span>
                        <span style={{ color: '#38bdf8', fontWeight: 800 }}>5 Minutes</span>
                      </div>
                    </div>

                    <div className={styles.mockNoticeChip}>
                      <span>⚡</span>
                      <span>Zero IT complexity. Employees receive automated email with login credentials.</span>
                    </div>
                  </div>
                )}

                {/* STAGE 3 VISUAL: Native Desktop App */}
                {howItWorksStep === 3 && (
                  <div className={styles.mockContentBox}>
                    {/* Tracker Timer Box */}
                    <div className={styles.mockTimerHero}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
                          SESSION IN PROGRESS
                        </span>
                        <span className={styles.mockPillLive}>
                          <span className={styles.pulseDot} />
                          <span>Tracking Active</span>
                        </span>
                      </div>
                      <div className={styles.mockTimerNumber}>03:45:18</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span>📁 Project:</span>
                        <strong style={{ color: '#38bdf8' }}>Mobile App Redesign</strong>
                        <span>•</span>
                        <span style={{ color: '#34d399', fontWeight: 800 }}>96% Focus Velocity</span>
                      </div>
                    </div>

                    {/* Dual-Screen Capture Preview Miniature */}
                    <div className={styles.mockDualScreenRow}>
                      <div className={styles.mockScreenBox}>
                        <div className={styles.mockScreenBar}>🖥️ Display 1 • Primary (Figma UI)</div>
                        <div className={styles.mockScreenThumb}>
                          <div style={{ width: '40%', height: '8px', background: '#3b82f6', borderRadius: '2px', marginBottom: '4px' }} />
                          <div style={{ width: '80%', height: '4px', background: '#334155', borderRadius: '2px', marginBottom: '3px' }} />
                          <div style={{ width: '60%', height: '4px', background: '#334155', borderRadius: '2px' }} />
                        </div>
                      </div>

                      <div className={styles.mockScreenBox}>
                        <div className={styles.mockScreenBar}>🖥️ Display 2 • Secondary (VS Code)</div>
                        <div className={styles.mockScreenThumb}>
                          <div style={{ width: '50%', height: '8px', background: '#10b981', borderRadius: '2px', marginBottom: '4px' }} />
                          <div style={{ width: '70%', height: '4px', background: '#334155', borderRadius: '2px', marginBottom: '3px' }} />
                          <div style={{ width: '90%', height: '4px', background: '#334155', borderRadius: '2px' }} />
                        </div>
                      </div>
                    </div>

                    <div className={styles.mockTelemetryStrip}>
                      <span>⚡ Rust Native Engine</span>
                      <span>•</span>
                      <span>13.8MB RAM Overhead</span>
                      <span>•</span>
                      <span>100% Offline Buffer Ready</span>
                    </div>
                  </div>
                )}

                {/* STAGE 4 VISUAL: Admin Dashboard Stream & Reports */}
                {howItWorksStep === 4 && (
                  <div className={styles.mockContentBox}>
                    <div className={styles.mockHeaderRow}>
                      <div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc' }}>
                          📊 Real-Time Company Monitoring
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                          Live attendance, productivity, and verified timesheets
                        </div>
                      </div>
                      <span className={styles.mockPillLive}>
                        <span className={styles.pulseDot} />
                        <span>Live Stream</span>
                      </span>
                    </div>

                    {/* Employee Stream Row */}
                    <div className={styles.mockStreamCard}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <span style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'linear-gradient(135deg, #2563eb, #3b82f6)', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontSize: '0.8rem' }}>AR</span>
                          <div>
                            <div style={{ fontSize: '0.84rem', fontWeight: 750, color: '#f8fafc' }}>Alex Rivera</div>
                            <div style={{ fontSize: '0.68rem', color: '#34d399', fontWeight: 700 }}>● Active Now (7h 32m today)</div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#38bdf8' }}>94% Score</div>
                          <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Dual 4K Live</div>
                        </div>
                      </div>

                      {/* Panoramic thumbnail bar */}
                      <div className={styles.mockPanoramaRow}>
                        <div className={styles.mockPanoramaThumb}>Display 1: Figma</div>
                        <div className={styles.mockPanoramaThumb}>Display 2: VS Code</div>
                        <span className={styles.mockThumbTime}>10:42 AM</span>
                      </div>
                    </div>

                    {/* Export Action Card */}
                    <div className={styles.mockExportRow}>
                      <div>
                        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f8fafc' }}>
                          Weekly Team Timesheet Ready
                        </div>
                        <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                          145.4 tracked work hours verified across 15 team members
                        </div>
                      </div>
                      <button type="button" className={styles.mockBtnSuccess}>
                        <span>📥</span> Download Report (CSV)
                      </button>
                    </div>

                    <div className={styles.mockNoticeChip}>
                      <span>💎</span>
                      <span>Zero manual timesheet chasing. 100% transparent activity tracking and instant report export.</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- FLAGSHIP DESKTOP CLIENT SHOWCASE ---------------- */}
      <section id="desktop-app" className={styles.desktopShowcaseSection}>
        <div className={styles.desktopShowcaseWrapper}>
          <div className={styles.desktopShowcaseContent}>
            <span style={{ color: '#60a5fa', fontSize: '0.78rem', fontWeight: 850, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              HIGH-PERFORMANCE DESKTOP CLIENT
            </span>
            <h2>Designed to stay quiet, fast &amp; reliable.</h2>
            <p>
              Unlike bulky web wrappers, the SigmaTracker desktop app is built with native code. It consumes less than 15MB of RAM, supports full offline time buffering, and seamlessly updates in the background.
            </p>

            <div className={styles.specsList}>
              <div className={styles.specRow}>
                <span className={styles.specRowCheck}>✓</span>
                <span>Automatic multi-monitor dual screen capture</span>
              </div>
              <div className={styles.specRow}>
                <span className={styles.specRowCheck}>✓</span>
                <span>100% offline tracking &amp; automatic server sync</span>
              </div>
              <div className={styles.specRow}>
                <span className={styles.specRowCheck}>✓</span>
                <span>Silent background auto-updates — zero data loss</span>
              </div>
              <div className={styles.specRow}>
                <span className={styles.specRowCheck}>✓</span>
                <span>Smart auto-idle detection &amp; inactive time purge</span>
              </div>
            </div>

            {/* Direct Platform Download Buttons */}
            <div style={{ marginTop: '1.5rem' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#94a3b8', marginBottom: '0.75rem' }}>
                DIRECT PLATFORM DOWNLOADS:
              </div>
              <div className={styles.platformButtonsRow}>
                <a href="/SigmaTracker-setup.exe" download className={styles.platformBtn}>
                  <span>🪟</span>
                  Windows
                  <small>.EXE (21MB)</small>
                </a>
                <a href="/SigmaTracker-setup.exe" download className={styles.platformBtn}>
                  <span>🍏</span>
                  macOS
                  <small>.DMG (Apple/Intel)</small>
                </a>
                <a href="/SigmaTracker-setup.exe" download className={styles.platformBtn}>
                  <span>🐧</span>
                  Linux
                  <small>.AppImage</small>
                </a>
              </div>

              {/* Download & Installation Safe Notice */}
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1rem 1.15rem',
                  borderRadius: '12px',
                  background: 'rgba(15, 23, 42, 0.75)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
                  fontSize: '0.8rem',
                  lineHeight: 1.6,
                  color: '#cbd5e1',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 800, color: '#38bdf8', marginBottom: '0.5rem', fontSize: '0.84rem' }}>
                  <span>💡</span>
                  <span>Installation &amp; Download Guide:</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div>
                    <span style={{ color: '#ffffff', fontWeight: 700 }}>• In Google Chrome:</span> If a download warning appears, click the arrow or 3-dots (•••) next to the file and choose <b>&quot;Keep&quot;</b> → <b>&quot;Keep anyway&quot;</b>.
                  </div>
                  <div>
                    <span style={{ color: '#ffffff', fontWeight: 700 }}>• On Windows SmartScreen:</span> If a blue protection screen appears, click <b>&quot;More info&quot;</b> and then click <b>&quot;Run anyway&quot;</b> to begin setup.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Native Window Mock */}
          <div className={styles.nativeWindowPreview}>
            <div className={styles.nativeTitlebar}>
              <div className={styles.nativeControls}>
                <span className={styles.nativeDot} style={{ background: '#ef4444' }} />
                <span className={styles.nativeDot} style={{ background: '#f59e0b' }} />
                <span className={styles.nativeDot} style={{ background: '#10b981' }} />
              </div>
              <span style={{ fontSize: '0.78rem', fontWeight: 750, color: '#94a3b8' }}>
                SigmaTracker v2.0 • Native Client
              </span>
              <span style={{ fontSize: '0.7rem', color: '#10b981', fontWeight: 700 }}>● Online</span>
            </div>

            <div className={styles.nativeAppBody}>
              <div className={styles.timerDisplayBox}>
                <span className={styles.timerClock}>00:53:57</span>
                <span className={styles.timerStatusPill}>
                  <span className={styles.pulseDot} />
                  <span>Tracking Active • 2 Displays Detected</span>
                </span>
              </div>

              <div className={styles.projectSelectorMock}>
                <div>
                  <small style={{ display: 'block', fontSize: '0.68rem', color: '#94a3b8', textTransform: 'uppercase' }}>Active Assigned Project</small>
                  <strong style={{ fontSize: '0.95rem' }}>📁 Client Dashboard v2</strong>
                </div>
                <span style={{ background: 'rgba(37, 99, 235, 0.3)', color: '#60a5fa', padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                  00:51:50
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.6rem 0.8rem', borderRadius: '8px' }}>
                  <span>RAM Usage:</span> <b style={{ color: '#fff' }}>12.4 MB</b>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.6rem 0.8rem', borderRadius: '8px' }}>
                  <span>Today Logged:</span> <b style={{ color: '#fff' }}>0h 54m</b>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- PRICING CALCULATOR SECTION ---------------- */}
      <section id="pricing" className={styles.sectionContainer}>
        <PricingForm />
      </section>

      {/* ---------------- FAQ SECTION (SENIOR SPLIT LAYOUT) ---------------- */}
      <section id="faq" className={styles.faqSection}>
        <div className={styles.faqWrapper}>
          {/* Left Sticky Sidebar */}
          <div className={styles.faqSidebar}>
            <div>
              <span className={styles.kicker}>GOT QUESTIONS? WE&apos;VE GOT ANSWERS.</span>
              <h2>Frequently Asked Questions</h2>
              <p>
                Everything you need to know about employee privacy, dual-screen capture, and transparent per-seat billing.
              </p>
            </div>

            {/* Category Filter Pills */}
            <div className={styles.faqFilterTabs}>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setOpenFaq(0);
                  }}
                  className={`${styles.faqTabBtn} ${selectedCategory === cat.id ? styles.faqTabBtnActive : ''}`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* 24/7 Expert Live Chat Card */}
            <div className={styles.faqSupportBox}>
              <h4>Still have questions?</h4>
              <p>Our engineering &amp; product team is online 24/7. Chat directly on WhatsApp.</p>
              <div className={styles.faqSupportStatus}>
                <span className={styles.pulseDot} />
                <span>Support Online (Avg. reply: 3 mins)</span>
              </div>
              <a
                href="https://wa.me/447882760266"
                target="_blank"
                rel="noreferrer"
                className={styles.faqSupportBtn}
              >
                💬 Chat with an Expert
              </a>
            </div>
          </div>

          {/* Right Accordion Cards */}
          <div className={styles.faqList}>
            {filteredFaqs.map((faq, index) => (
              <div
                key={index}
                className={`${styles.faqCardItem} ${openFaq === index ? styles.faqCardItemOpen : ''}`}
              >
                <button
                  type="button"
                  className={styles.faqCardTrigger}
                  onClick={() => toggleFaq(index)}
                  aria-expanded={openFaq === index}
                >
                  <div className={styles.faqTriggerContent}>
                    <div className={styles.faqIconCircle}>{faq.icon}</div>
                    <div className={styles.faqMetaInfo}>
                      <span className={styles.faqCategoryPill}>{faq.category}</span>
                      <span className={styles.faqQuestionText}>{faq.q}</span>
                    </div>
                  </div>
                  <span className={`${styles.faqChevron} ${openFaq === index ? styles.faqChevronOpen : ''}`}>
                    ▼
                  </span>
                </button>
                {openFaq === index && (
                  <div className={styles.faqCardBody}>
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- FLOATING WHATSAPP HELP BUTTON ---------------- */}
      <a
        className={styles.floatingWhatsApp}
        href="https://wa.me/447882760266"
        target="_blank"
        rel="noreferrer"
        title="Chat with SigmaTracker support on WhatsApp"
      >
        <span className={styles.waPulse} />
        <span>Chat on WhatsApp</span>
      </a>

      {/* ---------------- ENTERPRISE FOOTER (SENIOR GRADE) ---------------- */}
      <footer className={styles.footer}>
        <div className={styles.footerGlowOrb} />

        {/* Pre-Footer Hero CTA Card */}
        <div className={styles.footerCtaCard}>
          <div className={styles.footerCtaBadge}>
            <span className={styles.pulseDot} />
            <span>Flat ${seatPrice}/Seat/Month • Instant 30-Second Setup</span>
          </div>
          <h2 className={styles.footerCtaTitle}>
            Ready to bring clarity &amp; honesty to your remote workforce?
          </h2>
          <p className={styles.footerCtaSubtitle}>
            Join 150+ high-growth software teams, creative agencies, and global enterprises. Flat ${seatPrice}/seat/month with zero setup fees.
          </p>
          <div className={styles.footerCtaActions}>
            <a href="#pricing" className={styles.footerCtaBtnPrimary}>
              Choose Plan &amp; Get Started →
            </a>
            <a href="/SigmaTracker-setup.exe" download className={styles.footerCtaBtnSecondary}>
              <span>⬇</span> Download Desktop Client (.EXE)
            </a>
          </div>
          <div className={styles.footerCtaTrustRow}>
            <div className={styles.footerCtaTrustItem}>
              <span className={styles.footerCtaCheck}>✓</span>
              <span>Zero Keystroke / Password Logging</span>
            </div>
            <div className={styles.footerCtaTrustItem}>
              <span className={styles.footerCtaCheck}>✓</span>
              <span>Automatic Dual-Screen Panorama</span>
            </div>
            <div className={styles.footerCtaTrustItem}>
              <span className={styles.footerCtaCheck}>✓</span>
              <span>Cancel or Adjust Seats Anytime</span>
            </div>
          </div>
        </div>

        {/* Main 5-Column Grid */}
        <div className={styles.footerContainer}>
          <div className={styles.footerMainGrid}>
            {/* Col 1: Brand & Direct Client Downloads */}
            <div className={styles.footerColBrand}>
              <Link href="/">
                <Image
                  src="/images/logo.png"
                  alt="SigmaTracker"
                  width={155}
                  height={38}
                  style={{ filter: 'brightness(0) invert(1)', objectFit: 'contain', width: 'auto', height: '36px' }}
                />
              </Link>
              <p className={styles.footerBrandTagline}>
                The high-performance, privacy-first workforce operating system. Native Rust desktop client with dual-screen telemetrics, smart auto-idle detection &amp; 1-click verified timesheets.
              </p>

              {/* Direct Desktop Client Download Badges */}
              <div className={styles.footerPlatformBox}>
                <div className={styles.footerPlatformTitle}>Direct Native Downloads</div>
                <div className={styles.footerPlatformPills}>
                  <a href="/SigmaTracker-setup.exe" download className={styles.footerPlatformPill}>
                    <span>🪟</span> Win x64 (.EXE)
                  </a>
                  <a href="/SigmaTracker-setup.exe" download className={styles.footerPlatformPill}>
                    <span>🍏</span> macOS (.DMG)
                  </a>
                  <a href="/SigmaTracker-setup.exe" download className={styles.footerPlatformPill}>
                    <span>🐧</span> Linux (.AppImage)
                  </a>
                </div>
              </div>

              {/* Enterprise Security Badges */}
              <div className={styles.footerSecurityBadges}>
                <span className={styles.footerSecurityBadge}>🛡️ SOC2 Ready</span>
                <span className={styles.footerSecurityBadge}>🔒 256-Bit TLS</span>
                <span className={styles.footerSecurityBadge}>⚖️ GDPR Compliant</span>
              </div>
            </div>

            {/* Col 2: Product */}
            <div>
              <div className={styles.footerColHeader}>Product</div>
              <ul className={styles.footerColLinks}>
                <li><a href="#features">Multi-Screen Capture <span className={styles.footerBadgeNew}>NEW</span></a></li>
                <li><a href="#features">Focus Velocity Analytics</a></li>
                <li><a href="#desktop-app">Native Desktop Client</a></li>
                <li><a href="#features">100% Offline Tracking</a></li>
                <li><a href="#features">Smart Auto-Idle Purge</a></li>
                <li><a href="#comparison">Why Us vs Invasive Trackers</a></li>
                <li><a href="#pricing">Seat Pricing Calculator</a></li>
              </ul>
            </div>

            {/* Col 3: Solutions */}
            <div>
              <div className={styles.footerColHeader}>Solutions</div>
              <ul className={styles.footerColLinks}>
                <li><a href="#features">Remote Engineering Teams</a></li>
                <li><a href="#features">Digital &amp; Creative Agencies</a></li>
                <li><a href="#features">Freelancers &amp; Contractors</a></li>
                <li><a href="#features">Offshore Operations</a></li>
                <li><a href="#features">Transparent Client Invoicing</a></li>
                <li><a href="#faq">Dual-Monitor Workstations</a></li>
              </ul>
            </div>

            {/* Col 4: Resources */}
            <div>
              <div className={styles.footerColHeader}>Resources</div>
              <ul className={styles.footerColLinks}>
                <li><a href="#faq">Frequently Asked Questions</a></li>
                <li><a href="#how-it-works">3-Minute Setup Guide</a></li>
                <li><a href="#desktop-app">Auto-Update Architecture</a></li>
                <li><a href="#faq">Privacy &amp; Anti-Spyware Policy</a></li>
                <li><a href="/api/pricing" target="_blank">Pricing REST API</a></li>
                <li><a href="#status">System Status (99.98% SLA)</a></li>
              </ul>
            </div>

            {/* Col 5: Company & Direct Help Desk */}
            <div>
              <div className={styles.footerColHeader}>Portal &amp; Support</div>
              <ul className={styles.footerColLinks}>
                <li><Link href="/login">Team Member Login</Link></li>
                <li><Link href="/login">Workspace Admin Console</Link></li>
                <li><a href="#pricing">Pricing &amp; Plans</a></li>
              </ul>

              <div className={styles.footerSupportCard}>
                <div className={styles.footerSupportCardTitle}>24/7 Human Support</div>
                <p className={styles.footerSupportCardText}>
                  Need setup help or custom seat billing? Chat directly with an engineer.
                </p>
                <a
                  href="https://wa.me/447882760266"
                  target="_blank"
                  rel="noreferrer"
                  className={styles.footerSupportBtn}
                >
                  💬 WhatsApp Support
                </a>
              </div>
            </div>
          </div>

          {/* Sub-Footer Bottom Bar */}
          <div className={styles.footerBottomBar}>
            <div className={styles.footerBottomLeft}>
              <div>© {new Date().getFullYear()} SigmaTracker Inc. All rights reserved.</div>
              <div style={{ fontSize: '0.75rem', color: '#475569' }}>
                Crafted for deep trust, transparent team productivity &amp; developer happiness.
              </div>
            </div>

            <div className={styles.footerBottomRight}>
              <div className={styles.statusIndicator}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                <span>All Systems Operational • 99.98% Uptime</span>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#64748b' }}>
                <span>🌐</span> Global Cloud (USD $)
              </div>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
