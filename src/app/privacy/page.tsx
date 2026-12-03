import type { Metadata } from 'next';
import Link from 'next/link';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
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
        <main className="mx-auto max-w-4xl px-gutter py-16 md:py-24">
          <p className="font-display text-caption font-semibold tracking-[0.14em] text-primary uppercase">
            Legal &amp; Privacy
          </p>
          <h1 className="mt-3 font-display text-fluid-section leading-tight font-extrabold tracking-[-0.02em]">
            Privacy Policy
          </h1>
          <p className="mt-3 text-small text-muted-foreground">
            Effective Date: December 1, 2026 &middot; Operated by <strong className="text-foreground">APPDEVS LLC</strong>
          </p>

          <div className="mt-10 space-y-8 text-body leading-relaxed text-foreground/90">
            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">1. Who We Are</h2>
              <p>
                TrackMyCursor (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;) is a workforce time-tracking and productivity platform operated by{' '}
                <strong>APPDEVS LLC</strong>, registered at 30 N Gould St, Ste R, Sheridan, WY 82801, United States. This Privacy Policy explains what data we collect when you visit{' '}
                <Link href="/" className="text-primary underline underline-offset-4">trackmycursor.com</Link>, create a workspace, or use our desktop and web applications.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">2. Information We Collect</h2>
              <ul className="list-disc space-y-2 ps-6">
                <li>
                  <strong>Account &amp; Form Data:</strong> When you sign up, request a free trial, or redeem a partner license, we collect your name, work email address, company name, optional WhatsApp/phone number, and hashed password.
                </li>
                <li>
                  <strong>Workforce Tracking Data (Configured by Your Organization):</strong> While an employee actively runs the TrackMyCursor desktop tracker, the app records work session timestamps, active vs. idle durations, high-level keyboard and mouse activity rhythm percentages, active application/window titles, and periodic screen captures (if enabled by the workspace administrator).
                </li>
                <li>
                  <strong>No Keystroke Logging:</strong> TrackMyCursor <strong>never</strong> records keystroke characters, passwords, or clipboard contents.
                </li>
                <li>
                  <strong>Billing Information:</strong> Payments are processed securely through <strong>Stripe</strong> (or authorized deal partners such as AppSumo, DealFuel, and DealMirror). We never store full credit card numbers on our servers.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">3. Cookies &amp; Analytics</h2>
              <p>
                We use <strong>strictly necessary cookies</strong> to maintain authenticated login sessions, security protections, theme preferences (<code>tmc-theme</code>), and language selection (<code>tmc-locale</code>).
              </p>
              <p>
                Optional <strong>analytics cookies</strong> (such as Google Analytics 4) are <strong>disabled by default</strong> and only load after you explicitly click &ldquo;Accept&rdquo; in our Cookie Consent banner. You can change or revoke your cookie preference at any time by clearing site storage or using the cookie preference controls.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">4. Data Retention &amp; Security</h2>
              <p>
                Automated desktop screenshots are stored in encrypted WebP format and automatically purged on a rolling <strong>45-day retention policy</strong>. Account and timesheet records are retained while your workspace remains active and deleted within 30 days of a verified workspace deletion request. All traffic between desktop apps, browsers, and our infrastructure is encrypted in transit via TLS/HTTPS.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">5. Your Privacy Rights</h2>
              <p>
                Depending on your jurisdiction (including GDPR in the EEA/UK and CCPA in California), you have the right to access, correct, export, or request deletion of your personal data, and to withdraw consent for non-essential analytics at any time. Employees can also inspect their own tracked hours and screenshots directly inside their TrackMyCursor Employee Dashboard.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">6. Contact Us</h2>
              <p>
                For privacy requests, data deletion, or questions about this policy, contact our team at{' '}
                <a href="mailto:contact@appdevs.net" className="text-primary underline underline-offset-4">contact@appdevs.net</a>{' '}
                or write to APPDEVS LLC, 30 N Gould St, Ste R, Sheridan, WY 82801, United States.
              </p>
            </section>
          </div>
        </main>
      </LandingShell>
    </>
  );
}
