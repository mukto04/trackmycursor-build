'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { PricingForm } from './PricingForm';
import { CompanyDashboardHero } from './CompanyDashboardHero';
import styles from './premium-landing.module.css';

export default function PremiumLanding() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const faqs = [
    {
      q: 'Does SigmaTracker record sensitive keystrokes or passwords?',
      a: 'No, absolutely not. SigmaTracker strictly measures the frequency and rhythm of activity (number of mouse clicks and key events per minute) to compute a focus score. It never logs actual keystrokes, clipboard text, or passwords.'
    },
    {
      q: 'Can employees see their own tracked hours and screenshots?',
      a: 'Yes! We believe in transparent, trust-first monitoring. Every employee has their own dedicated dashboard where they can see their logged hours, timesheets, and captured screenshots.'
    },
    {
      q: 'How does the $1 per seat monthly pricing work?',
      a: 'It is simple and completely transparent. You only pay $1 per team member each month. There are no setup fees, no tiers, and no annual contracts. You can add or remove seats at any time.'
    },
    {
      q: 'Does the desktop app track offline when internet drops?',
      a: 'Yes. If a team member temporarily loses internet connection, the native desktop client securely buffers their time and activity locally and automatically synchronizes when connection is restored.'
    },
    {
      q: 'How long does it take to onboard our team?',
      a: 'Less than 3 minutes. Once you subscribe, you can invite your team members by email from your admin console. They download the small Windows app (under 25MB), sign in, and click Start.'
    }
  ];

  return (
    <main className={styles.page}>
      {/* ---------------- NAVIGATION HEADER ---------------- */}
      <header className={styles.header}>
        <Link href="/">
          <Image src="/logo.png" alt="SigmaTracker" width={175} height={40} priority />
        </Link>
        <nav className={styles.nav}>
          <a href="#features">Features</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#comparison">Why Us</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className={styles.headerActions}>
          <Link href="/login">Log in</Link>
          <a className={styles.button} href="#pricing">
            Start Free Trial
          </a>
        </div>
      </header>

      {/* ---------------- HERO SECTION ---------------- */}
      <div className={styles.heroWrapper}>
        <div className={styles.heroBackgroundGlow} />
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <div className={styles.kickerPill}>
              ✨ Next-Gen Workforce Intelligence • v2.0
            </div>
            <h1>
              Make every working hour{' '}
              <span className={styles.gradientText}>visible, honest & productive.</span>
            </h1>
            <p className={styles.heroSubtitle}>
              The modern productivity operating system for remote & hybrid teams. Automated smart screenshots, native activity intelligence, and 1-click timesheet reports — at just $1/seat/month.
            </p>
            <div className={styles.heroActions}>
              <a className={styles.button} href="#pricing">
                Start 14-Day Free Trial →
              </a>
              <a className={styles.buttonSecondary} href="/SigmaTracker-setup.exe" download="SigmaTracker.exe">
                Download Windows App 💻
              </a>
            </div>

            <div className={styles.socialProof}>
              <div className={styles.avatarStack}>
                <span style={{ background: '#2563eb' }}>JD</span>
                <span style={{ background: '#7c3aed' }}>MR</span>
                <span style={{ background: '#059669' }}>AK</span>
                <span style={{ background: '#db2777' }}>SL</span>
              </div>
              <div className={styles.proofText}>
                <div className={styles.stars}>★★★★★</div>
                Trusted by 150+ teams across 20+ countries
              </div>
            </div>
          </div>

          <CompanyDashboardHero />
        </section>
      </div>

      {/* ---------------- CAPABILITIES TICKER BAND ---------------- */}
      <section className={styles.tickerBand}>
        <div className={styles.tickerItem}>⚡ LIGHTWEIGHT C++ DESKTOP ENGINE</div>
        <div className={styles.tickerItem}>🔒 PRIVACY-FIRST ARCHITECTURE</div>
        <div className={styles.tickerItem}>📸 RANDOMIZED SMART SCREENSHOTS</div>
        <div className={styles.tickerItem}>⌨️ MOUSE & KEYSTROKE ACTIVITY</div>
        <div className={styles.tickerItem}>📊 1-CLICK TIMESHEET EXPORTS</div>
        <div className={styles.tickerItem}>🕒 SMART AUTO-IDLE DETECTION</div>
      </section>

      {/* ---------------- PLATFORM FEATURES SECTION ---------------- */}
      <section id="features" className={styles.sectionContainer}>
        <div className={styles.sectionHeader}>
          <span className={styles.kicker}>ONE COMPLETE OPERATING SYSTEM</span>
          <h2>Stop guessing how work moves forward.</h2>
          <p>
            SigmaTracker delivers actionable clarity for founders, project managers, and remote workers without invasive micromanagement.
          </p>
        </div>

        <div className={styles.featuresGrid}>
          {/* Feature 1 */}
          <article className={styles.featureCard}>
            <div className={styles.cardIcon}>📸</div>
            <h3>Smart Randomized Screenshots</h3>
            <p>
              Capture authentic proof of work at configurable intervals. Optional privacy blur keeps confidential customer data and passwords safe while proving progress.
            </p>
            <div className={styles.cardPreviewBox}>
              <div className={styles.screenshotMock}>
                <div className={styles.screenshotBar}>
                  <span>Captured 10:42 AM</span>
                  <span style={{ color: '#10b981' }}>● Status: In Focus</span>
                </div>
                <div className={styles.screenshotImage}>
                  <span>[ Active Workspace: VS Code ]</span>
                  <div className={styles.privacyBadge}>🔒 Privacy Shield Active</div>
                </div>
              </div>
            </div>
          </article>

          {/* Feature 2 */}
          <article className={styles.featureCard}>
            <div className={styles.cardIcon}>⌨️</div>
            <h3>Native Focus & Activity Metrics</h3>
            <p>
              A lightweight C++ background worker measures real-time mouse movement and keyboard interaction to detect focused work vs idle browsing with zero battery drain.
            </p>
            <div className={styles.cardPreviewBox}>
              <div className={styles.activityMeterMock}>
                <div className={styles.meterRow}>
                  <span>Overall Team Focus Today</span>
                  <span style={{ color: '#10b981' }}>94% Active</span>
                </div>
                <div className={styles.meterBarBg}>
                  <div className={styles.meterBarFill} style={{ width: '94%' }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                  <span>0% (Idle)</span>
                  <span>50% (Normal)</span>
                  <span>100% (High Focus)</span>
                </div>
              </div>
            </div>
          </article>

          {/* Feature 3 */}
          <article className={styles.featureCard}>
            <div className={styles.cardIcon}>💻</div>
            <h3>Application & URL Intelligence</h3>
            <p>
              Understand exactly how your team spends their working hours across coding editors, design software, communication tools, and web browsers.
            </p>
            <div className={styles.cardPreviewBox}>
              <div className={styles.appUsageMock}>
                <div className={styles.appRow}>
                  <span className={styles.appName}>VS Code</span>
                  <div className={styles.appBar}><div className={styles.appBarFill} style={{ width: '85%' }} /></div>
                  <span className={styles.appTime}>4h 12m</span>
                </div>
                <div className={styles.appRow}>
                  <span className={styles.appName}>Figma</span>
                  <div className={styles.appBar}><div className={styles.appBarFill} style={{ width: '60%', background: '#8b5cf6' }} /></div>
                  <span className={styles.appTime}>2h 45m</span>
                </div>
                <div className={styles.appRow}>
                  <span className={styles.appName}>Chrome</span>
                  <div className={styles.appBar}><div className={styles.appBarFill} style={{ width: '35%', background: '#10b981' }} /></div>
                  <span className={styles.appTime}>1h 15m</span>
                </div>
              </div>
            </div>
          </article>

          {/* Feature 4 */}
          <article className={styles.featureCard}>
            <div className={styles.cardIcon}>📊</div>
            <h3>1-Click Verified Timesheet Reports</h3>
            <p>
              Track exact start times, end times, and total active duration for every employee. Export verified weekly timesheets to CSV in one click to monitor team attendance and real work hours.
            </p>
            <div className={styles.cardPreviewBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div>
                  <b style={{ display: 'block', fontSize: '0.8rem', color: '#0f172a' }}>Timesheet_Report_Week1.csv</b>
                  <small style={{ color: '#64748b', fontSize: '0.7rem' }}>22 Employees • 100% Verified Work Hours</small>
                </div>
                <span style={{ padding: '0.3rem 0.65rem', borderRadius: '4px', background: '#eff6ff', color: '#2563eb', fontSize: '0.75rem', fontWeight: 700 }}>
                  ✓ Download Ready
                </span>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* ---------------- COMPARISON SECTION ---------------- */}
      <section id="comparison" className={styles.comparisonSection}>
        <div className={styles.comparisonWrapper}>
          <div className={styles.sectionHeader}>
            <span className={styles.kicker}>THE FAIR ALTERNATIVE</span>
            <h2>Why modern teams switch to SigmaTracker.</h2>
            <p>
              Old-school trackers feel like invasive surveillance that ruins team trust. SigmaTracker is built for transparency, privacy, and high performance.
            </p>
          </div>

          <div className={styles.comparisonGrid}>
            <div className={styles.comparisonBad}>
              <h3>❌ Legacy Spyware Trackers</h3>
              <ul className={styles.comparisonList}>
                <li>✖ Expensive: $7 to $15 per user every month</li>
                <li>✖ Invasive keylogging that captures passwords & private chats</li>
                <li>✖ Clunky, heavy Electron apps that slow down computers</li>
                <li>✖ Secret tracking that damages employee morale & trust</li>
                <li>✖ Complicated enterprise tiers and hidden renewal contracts</li>
              </ul>
            </div>

            <div className={styles.comparisonGood}>
              <h3>✅ SigmaTracker Experience</h3>
              <ul className={styles.comparisonList}>
                <li>✔ Just $1 per user per month (100% flat and honest)</li>
                <li>✔ Transparent: Employees see their own logged data and timers</li>
                <li>✔ Ultra-lightweight native client (&lt; 1% CPU and RAM usage)</li>
                <li>✔ Configurable privacy blur to protect sensitive client information</li>
                <li>✔ Zero contracts: Add or remove seats anytime with 1 click</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- HOW IT WORKS SECTION ---------------- */}
      <section id="how-it-works" className={styles.sectionContainer}>
        <div className={styles.sectionHeader}>
          <span className={styles.kicker}>EFFORTLESS SETUP</span>
          <h2>Live in less than 3 minutes.</h2>
          <p>Zero complicated onboarding. Here is how simple it is to get your entire remote team tracking.</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2rem' }}>
          <div style={{ background: '#ffffff', padding: '2rem', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#2563eb', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, marginBottom: '1.25rem' }}>
              1
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem' }}>Provision Workspace</h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.6, margin: 0 }}>
              Pick your team size on the calculator and create your company portal via Stripe in 30 seconds.
            </p>
          </div>

          <div style={{ background: '#ffffff', padding: '2rem', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#2563eb', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, marginBottom: '1.25rem' }}>
              2
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem' }}>Invite Employees</h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.6, margin: 0 }}>
              Add employee emails from your admin dashboard. They receive instant login credentials and app links.
            </p>
          </div>

          <div style={{ background: '#ffffff', padding: '2rem', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#2563eb', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, marginBottom: '1.25rem' }}>
              3
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem' }}>Track & Export</h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.6, margin: 0 }}>
              Employees click &quot;Start&quot; on the desktop app. Timesheets and focus analytics stream live to your admin dashboard.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- DESKTOP CLIENT SHOWCASE ---------------- */}
      <section className={styles.desktopSection}>
        <div className={styles.desktopWrapper}>
          <div className={styles.desktopCopy}>
            <span style={{ color: '#60a5fa', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              NATIVE HIGH-PERFORMANCE APP
            </span>
            <h2>Designed to stay quiet & reliable.</h2>
            <p>
              Unlike bulky web wrappers, the SigmaTracker desktop app is built with native code. It consumes less than 15MB of RAM, supports full offline tracking, and auto-detects idle breaks.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'flex-start' }}>
              <a className={styles.button} href="/SigmaTracker-setup.exe" download="SigmaTracker.exe">
                ⬇ Download Windows Client (.EXE)
              </a>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.8rem', color: '#94a3b8' }}>
                <span style={{ color: '#10b981', fontWeight: 700 }}>● Auto-Update Enabled</span>
                <span>• Windows 10 &amp; 11 (64-bit)</span>
              </div>
            </div>
          </div>

          <div className={styles.desktopCard}>
            <Image src="/app-icon.png" alt="SigmaTracker Icon" width={72} height={72} />
            <div className={styles.desktopCardInfo}>
              <b>SigmaTracker Desktop</b>
              <span>Compatible with Windows 10 & 11 (64-bit)</span>
              <em>✓ v2.1.0 Verified Release</em>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- PRICING CALCULATOR SECTION ---------------- */}
      <section id="pricing" className={styles.sectionContainer}>
        <PricingForm />
      </section>

      {/* ---------------- FAQ SECTION ---------------- */}
      <section id="faq" className={styles.faqSection}>
        <div className={styles.sectionHeader}>
          <span className={styles.kicker}>GOT QUESTIONS?</span>
          <h2>Frequently Asked Questions</h2>
          <p>Everything you need to know about SigmaTracker for your team.</p>
        </div>

        <div className={styles.faqList}>
          {faqs.map((faq, index) => (
            <div key={index} className={styles.faqItem}>
              <button
                type="button"
                className={styles.faqQuestion}
                onClick={() => toggleFaq(index)}
              >
                <span>{faq.q}</span>
                <span style={{ color: '#2563eb', fontSize: '1.25rem' }}>
                  {openFaq === index ? '−' : '+'}
                </span>
              </button>
              {openFaq === index && (
                <div className={styles.faqAnswer}>
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- FLOATING WHATSAPP HELP BUTTON ---------------- */}
      <a
        className={styles.floatingWhatsApp}
        href="https://wa.me/447882760266"
        target="_blank"
        rel="noreferrer"
        title="Chat with SigmaTracker support"
      >
        <span className={styles.waPulse} />
        <span>Chat on WhatsApp</span>
      </a>

      {/* ---------------- FOOTER ---------------- */}
      <footer className={styles.footer}>
        <div className={styles.footerContent}>
          <div>
            <Image src="/logo.png" alt="SigmaTracker" width={160} height={36} style={{ filter: 'brightness(0) invert(1)' }} />
            <p style={{ margin: '0.75rem 0 0', color: '#64748b', fontSize: '0.85rem' }}>
              The modern, privacy-first productivity operating system for remote teams.
            </p>
          </div>
          <div className={styles.footerLinks}>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#comparison">Why Us</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
            <Link href="/login">Login</Link>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <div>
            © {new Date().getFullYear()} SigmaTracker Inc. All rights reserved.
          </div>
          <div className={styles.statusIndicator}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
            All Systems Operational
          </div>
        </div>
      </footer>
    </main>
  );
}
