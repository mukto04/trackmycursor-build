import type { Metadata } from 'next';
import Link from 'next/link';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { PageHero } from '@/components/landing/page-hero';
import { Section } from '@/components/blocks/section';
import { getSeatPrice } from '../seat-price';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  BEST_TRACKER_GUIDE_FAQS,
  buildBestTrackerGuideJsonLd,
  buildPageMetadata,
} from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Best Laptop & Desktop Time Tracker App for Remote Teams (2026)',
  description:
    'Looking for the best laptop time tracker or remote team time tracking app? Compare TrackMyCursor: lightweight Rust desktop app for Windows, macOS & Linux, multi-monitor screenshots, zero keylogging, and $1/seat/month pricing.',
  path: '/best-time-tracker',
  keywords: [
    'best laptop tracker',
    'best laptop time tracker app',
    'best time tracker app',
    'best employee time tracker',
    'best remote team time tracker',
    'time tracker without keylogging',
    'multi monitor screenshot time tracker',
  ],
});

const COMPARISON_ROWS = [
  {
    feature: 'Desktop architecture',
    tmc: 'Native Rust + Tauri (~3–8 MB installer, low battery & CPU)',
    legacy: 'Heavy Electron / Chromium wrappers (high RAM & battery drain)',
  },
  {
    feature: 'Pricing model',
    tmc: '$1 / seat / month — every feature included, 14-day free trial',
    legacy: '$7–$25 / seat / month across tiered plans & paid add-ons',
  },
  {
    feature: 'Keystroke privacy',
    tmc: 'Zero keylogging — activity rhythm % only, never records typed keys',
    legacy: 'Often logs exact keystrokes, clipboard, or intrusive URL history',
  },
  {
    feature: 'Multi-monitor capture',
    tmc: 'Captures every connected display automatically + optional blur',
    legacy: 'Frequently restricted to main monitor or higher pricing tiers',
  },
  {
    feature: 'Employee transparency',
    tmc: 'Personal dashboard for every team member to view their own logs',
    legacy: 'Often restricted to manager/admin consoles only',
  },
  {
    feature: 'Offline laptop tracking',
    tmc: 'Local offline queue syncs time, activity & screenshots automatically',
    legacy: 'Frequently drops intervals or pauses tracking when offline',
  },
] as const;

export default async function BestTimeTrackerPage() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  const priceLabel = Number.isInteger(seatPrice) ? `$${seatPrice}` : `$${seatPrice.toFixed(2)}`;

  return (
    <>
      <JsonLd data={buildBestTrackerGuideJsonLd(seatPrice)} />
      <LandingShell seatPrice={seatPrice} prefs={prefs}>
        <PageHero
          eyebrow="2026 Buyer Guide"
          title="Best Laptop & Desktop Time Tracker App"
          description={`Honest time tracking for remote teams on Windows, macOS, and Linux — multi-monitor screenshots, activity without keylogging, and automated timesheets for ${priceLabel} per seat.`}
        >
          <Link
            href="/pricing"
            className="on-accent inline-flex h-12 items-center justify-center rounded-box bg-primary px-6 font-display text-body font-bold text-ink transition-colors duration-150 hover:bg-mint-hover"
          >
            Start 14-day free trial
          </Link>
          <Link
            href="/download"
            className="inline-flex h-12 items-center justify-center rounded-box border border-white/25 px-6 font-display text-body font-semibold text-white transition-colors duration-150 hover:bg-white/10"
          >
            Download laptop app
          </Link>
        </PageHero>

        <Section id="summary" labelledBy="summary-heading">
          <div className="mx-auto max-w-4xl px-gutter py-section">
            <div className="rounded-box border border-line bg-mint-wash p-6 sm:p-8">
              <p className="font-display text-caption font-bold tracking-wider text-mint-deep uppercase">
                Quick Summary
              </p>
              <h2
                id="summary-heading"
                className="mt-2 font-display text-fluid-lg font-extrabold tracking-[-0.02em] text-ink"
              >
                Why TrackMyCursor is built for modern laptops and remote teams
              </h2>
              <p className="mt-3 text-body leading-relaxed text-ink/85">
                TrackMyCursor is a native Rust + Tauri laptop and desktop time tracking app for{' '}
                <strong>Windows, macOS (Apple Silicon &amp; Intel), and Linux</strong>. Unlike bulky browser-based trackers or invasive spyware, it runs quietly from the system tray, captures every connected monitor with optional privacy blur, measures cursor and keyboard cadence without keylogging, keeps working offline, and costs a flat{' '}
                <strong>{priceLabel} per seat, per month</strong> with a 14-day free trial.
              </p>
              <ul className="mt-5 grid gap-2.5 text-small font-medium text-ink sm:grid-cols-2">
                <li>✓ Native Windows (.exe), macOS (.dmg) &amp; Linux (.deb) apps</li>
                <li>✓ Multi-monitor screenshots + confidential blur option</li>
                <li>✓ Zero keylogging &amp; zero password recording</li>
                <li>✓ Automated timesheets + one-click CSV &amp; PDF export</li>
                <li>✓ Offline tracking with automatic background sync</li>
                <li>✓ Live interactive demo available with no signup</li>
              </ul>
            </div>

            <h2 className="mt-14 font-display text-fluid-section leading-tight font-bold tracking-[-0.02em] text-ink">
              TrackMyCursor vs. typical time trackers
            </h2>
            <p className="mt-3 text-subtitle text-muted-foreground">
              Side-by-side breakdown across pricing, laptop performance, multi-monitor support, and employee trust.
            </p>

            <div className="mt-8 overflow-x-auto rounded-box border border-line bg-card">
              <table className="w-full border-collapse text-start text-small">
                <thead>
                  <tr className="border-b border-line bg-mint-wash/60 text-ink">
                    <th className="p-4 font-display font-bold">Capability</th>
                    <th className="p-4 font-display font-bold text-mint-deep">TrackMyCursor</th>
                    <th className="p-4 font-display font-bold text-muted-foreground">Typical legacy trackers</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="border-b border-line last:border-b-0">
                      <td className="p-4 font-display font-semibold text-ink">{row.feature}</td>
                      <td className="p-4 font-medium text-ink">{row.tmc}</td>
                      <td className="p-4 text-muted-foreground">{row.legacy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h2 className="mt-14 font-display text-fluid-section leading-tight font-bold tracking-[-0.02em] text-ink">
              Frequently asked questions about laptop time tracking
            </h2>
            <dl className="mt-6 grid gap-4">
              {BEST_TRACKER_GUIDE_FAQS.map((item) => (
                <div key={item.q} className="rounded-box border border-line bg-card p-6">
                  <dt className="font-display text-subtitle font-bold text-ink">{item.q}</dt>
                  <dd className="mt-2 text-body leading-relaxed text-muted-foreground">{item.a}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-box bg-ink p-7 text-white">
              <div>
                <h3 className="font-display text-fluid-card font-bold">
                  Try the live demo or test the laptop app right now
                </h3>
                <p className="mt-1 text-small text-white/75">
                  Sign in instantly to the live Company Admin &amp; Employee demo workspace — no credit card required.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/demo"
                  className="on-accent inline-flex h-11 items-center rounded-box bg-primary px-5 font-display text-small font-bold text-ink transition-colors hover:bg-mint-hover"
                >
                  Open live demo
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex h-11 items-center rounded-box border border-white/25 px-5 font-display text-small font-semibold text-white transition-colors hover:bg-white/10"
                >
                  View pricing
                </Link>
              </div>
            </div>
          </div>
        </Section>
      </LandingShell>
    </>
  );
}
