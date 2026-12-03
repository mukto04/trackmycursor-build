import type { Metadata } from 'next';
import Link from 'next/link';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { PageHero } from '@/components/landing/page-hero';
import { getSeatPrice } from '../seat-price';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildBreadcrumbNode, buildOrganizationAndWebsiteNodes, buildPageMetadata, SITE_URL } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy Policy — How TrackMyCursor Protects Team & User Data',
  description:
    'Read the TrackMyCursor Privacy Policy operated by APPDEVS LLC. Learn how we handle account data, desktop time tracking, encrypted screenshots, cookies, and optional analytics.',
  path: '/privacy',
});

export default async function PrivacyPolicyPage() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ...buildOrganizationAndWebsiteNodes(),
      {
        '@type': 'WebPage',
        url: `${SITE_URL}/privacy`,
        name: 'Privacy Policy — TrackMyCursor',
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
      buildBreadcrumbNode([
        { name: 'Home', url: SITE_URL },
        { name: 'Privacy Policy', url: `${SITE_URL}/privacy` },
      ]),
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <LandingShell seatPrice={seatPrice} prefs={prefs}>
        <PageHero
          eyebrow="Legal & Privacy"
          title="TrackMyCursor Privacy Policy"
          description="Effective Date: December 1, 2026 — Operated by APPDEVS LLC. Transparent, privacy-first data practices for remote teams."
        />

        <main className="mx-auto max-w-4xl px-gutter py-section">
          <div className="space-y-6">
            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">1. Who We Are</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                TrackMyCursor (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;) is a workforce time-tracking and productivity platform operated by{' '}
                <strong className="text-ink">APPDEVS LLC</strong>, registered at 30 N Gould St, Ste R, Sheridan, WY 82801, United States. This Privacy Policy explains how we collect, use, and protect data when you visit{' '}
                <Link href="/" className="font-semibold text-primary underline underline-offset-4">trackmycursor.com</Link>, create a company workspace, or use our web and desktop applications.
              </p>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">2. Information We Collect</h2>
              <ul className="mt-3 list-disc space-y-2.5 ps-6 text-body leading-relaxed text-ink/80">
                <li>
                  <strong className="text-ink">Account &amp; Form Data:</strong> When you sign up, request a free trial, or redeem a partner license, we collect your name, work email address, company name, optional phone/WhatsApp number, and securely hashed password.
                </li>
                <li>
                  <strong className="text-ink">Workforce Tracking Data (Configured by Your Organization):</strong> While an employee actively runs the TrackMyCursor desktop tracker, the app records session timestamps, active vs. idle durations, high-level keyboard and mouse activity rhythm percentages, active application titles, and periodic screen captures (if enabled by your workspace admin).
                </li>
                <li>
                  <strong className="text-ink">Zero Keystroke Logging:</strong> TrackMyCursor <strong className="text-ink">never</strong> records typed keystrokes, passwords, or clipboard contents.
                </li>
                <li>
                  <strong className="text-ink">Billing Information:</strong> Payments are processed securely through <strong className="text-ink">Stripe</strong> or authorized deal partners (such as AppSumo, DealFuel, and DealMirror). We never store full payment card numbers on our servers.
                </li>
              </ul>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">3. Cookies &amp; Optional Analytics</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                We use <strong className="text-ink">strictly necessary cookies</strong> for authenticated login sessions, security protections, theme preferences (<code>tmc-theme</code>), and language selection (<code>tmc-locale</code>).
              </p>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                Optional <strong className="text-ink">analytics cookies</strong> (such as Google Analytics 4) remain disabled by default and only load after you explicitly accept them in our Cookie Consent banner. You may reject or update your preference at any time.
              </p>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">4. Data Retention &amp; Security</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                Desktop screenshots are stored in encrypted WebP format and automatically purged on a rolling <strong className="text-ink">45-day auto-backup policy</strong>. Account and timesheet records are retained while your workspace remains active and permanently deleted within 30 days of a verified workspace deletion request. All data in transit is encrypted over TLS/HTTPS.
              </p>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">5. Your Privacy Rights</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                Under applicable privacy laws (including GDPR in the EEA/UK and CCPA in California), you have the right to access, correct, export, or request deletion of your personal data, and to withdraw consent for non-essential analytics. Employees can also view their own tracked hours and screenshots directly inside their personal TrackMyCursor dashboard.
              </p>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">6. Contact Us</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                For privacy inquiries or data deletion requests, contact us at{' '}
                <a href="mailto:trackmycursor@gmail.com" className="font-semibold text-primary underline underline-offset-4">trackmycursor@gmail.com</a>{' '}
                (or <a href="mailto:contact@appdevs.net" className="font-semibold text-primary underline underline-offset-4">contact@appdevs.net</a>), WhatsApp{' '}
                <a href="https://wa.me/447882760266" target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-4">+44 7882 760266</a>,
                or visit our <Link href="/support" className="font-semibold text-primary underline underline-offset-4">Support Page</Link>.
              </p>
            </section>
          </div>
        </main>
      </LandingShell>
    </>
  );
}
