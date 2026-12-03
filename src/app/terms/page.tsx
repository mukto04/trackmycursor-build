import type { Metadata } from 'next';
import Link from 'next/link';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { getSeatPrice } from '../seat-price';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildBreadcrumbNode, buildOrganizationAndWebsiteNodes, buildPageMetadata, SITE_URL } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Terms & Conditions — TrackMyCursor Service Agreement',
  description:
    'Review the TrackMyCursor Terms and Conditions operated by APPDEVS LLC, covering workspace licensing, subscriptions, lifetime deal redemptions, and acceptable use.',
  path: '/terms',
});

export default async function TermsAndConditionsPage() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ...buildOrganizationAndWebsiteNodes(),
      {
        '@type': 'WebPage',
        url: `${SITE_URL}/terms`,
        name: 'Terms & Conditions — TrackMyCursor',
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
      buildBreadcrumbNode([
        { name: 'Home', url: SITE_URL },
        { name: 'Terms & Conditions', url: `${SITE_URL}/terms` },
      ]),
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <LandingShell seatPrice={seatPrice} prefs={prefs}>
        <main className="mx-auto max-w-4xl px-gutter py-16 md:py-24">
          <p className="font-display text-caption font-semibold tracking-[0.14em] text-primary uppercase">
            Legal &amp; Terms
          </p>
          <h1 className="mt-3 font-display text-fluid-section leading-tight font-extrabold tracking-[-0.02em]">
            Terms &amp; Conditions
          </h1>
          <p className="mt-3 text-small text-muted-foreground">
            Effective Date: December 1, 2026 &middot; Operated by <strong className="text-foreground">APPDEVS LLC</strong>
          </p>

          <div className="mt-10 space-y-8 text-body leading-relaxed text-foreground/90">
            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">1. Acceptance of Terms</h2>
              <p>
                By accessing or using TrackMyCursor (the web application, APIs, and desktop apps for Windows, macOS, and Linux) operated by{' '}
                <strong>APPDEVS LLC</strong>, you agree to be bound by these Terms &amp; Conditions and our{' '}
                <Link href="/privacy" className="text-primary underline underline-offset-4">Privacy Policy</Link>. If you are creating a workspace on behalf of a company, you confirm you have authority to bind that organization.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">2. Accounts &amp; Seat Licensing</h2>
              <p>
                Each TrackMyCursor company workspace includes a defined number of employee seats according to your active subscription or lifetime tier. You are responsible for maintaining the confidentiality of administrator and employee credentials and for all activity under your workspace.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">3. Subscriptions, Free Trials &amp; Lifetime Deals</h2>
              <ul className="list-disc space-y-2 ps-6">
                <li>
                  <strong>Monthly Subscriptions:</strong> Standard direct plans are billed monthly per active seat through Stripe and may be adjusted or cancelled at any time from your Company Admin Billing Console.
                </li>
                <li>
                  <strong>14-Day Free Trial:</strong> Eligible new workspaces may evaluate TrackMyCursor free of charge for 14 days before paid billing begins.
                </li>
                <li>
                  <strong>Partner Lifetime Deals:</strong> Licenses purchased through authorized partners (such as AppSumo, DealFuel, or DealMirror) grant lifetime access to the purchased seat tier and are subject to the partner marketplace&rsquo;s refund policy during the initial refund window.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">4. Acceptable Use &amp; Workplace Transparency</h2>
              <p>
                You agree to use TrackMyCursor solely for lawful workforce management and to inform your employees and contractors before enabling time tracking or screenshot capture, in compliance with all applicable local labor and privacy laws. You may not attempt to reverse engineer, abuse rate limits, or disrupt the platform.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">5. Intellectual Property &amp; Data Ownership</h2>
              <p>
                APPDEVS LLC retains all rights to the TrackMyCursor software, branding, and platform code. You retain full ownership of all timesheet, activity, and screenshot data recorded inside your organization&rsquo;s workspace.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">6. Limitation of Liability &amp; Governing Law</h2>
              <p>
                TrackMyCursor is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. To the maximum extent permitted by law, APPDEVS LLC shall not be liable for any indirect, incidental, or consequential damages arising from your use of the service. These Terms are governed by the laws of the State of Wyoming, United States.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-subtitle font-bold text-foreground">7. Contact</h2>
              <p>
                Questions regarding these Terms may be sent to{' '}
                <a href="mailto:contact@appdevs.net" className="text-primary underline underline-offset-4">contact@appdevs.net</a>{' '}
                (APPDEVS LLC, 30 N Gould St, Ste R, Sheridan, WY 82801, United States).
              </p>
            </section>
          </div>
        </main>
      </LandingShell>
    </>
  );
}
