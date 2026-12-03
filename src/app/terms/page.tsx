import type { Metadata } from 'next';
import Link from 'next/link';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { PageHero } from '@/components/landing/page-hero';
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
        <PageHero
          eyebrow="Legal & Terms"
          title="Terms and Conditions"
          description="Effective Date: December 1, 2026 — Operated by APPDEVS LLC. Clear terms for direct subscriptions and lifetime deal workspaces."
        />

        <main className="mx-auto max-w-4xl px-gutter py-section">
          <div className="space-y-6">
            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">1. Acceptance of Terms</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                By accessing or using TrackMyCursor (including our web console, APIs, and native desktop applications for Windows, macOS, and Linux) operated by{' '}
                <strong className="text-ink">APPDEVS LLC</strong>, you agree to these Terms &amp; Conditions and our{' '}
                <Link href="/privacy" className="font-semibold text-primary underline underline-offset-4">Privacy Policy</Link>. If you register on behalf of a company, you represent that you have authority to bind that organization.
              </p>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">2. Accounts &amp; Seat Licensing</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                Each TrackMyCursor workspace includes a specific number of employee seats based on your active subscription or lifetime tier. You are responsible for safeguarding administrator and employee login credentials and for all activity conducted within your workspace.
              </p>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">3. Subscriptions, Free Trials &amp; Lifetime Deals</h2>
              <ul className="mt-3 list-disc space-y-2.5 ps-6 text-body leading-relaxed text-ink/80">
                <li>
                  <strong className="text-ink">Monthly Subscriptions:</strong> Direct plans are billed monthly per active seat via Stripe and can be upgraded, adjusted, or cancelled anytime from your Company Admin Billing Console.
                </li>
                <li>
                  <strong className="text-ink">14-Day Free Trial:</strong> Eligible new workspaces may test TrackMyCursor free for 14 days with full Pro features before paid billing begins.
                </li>
                <li>
                  <strong className="text-ink">Partner Lifetime Deals:</strong> Licenses purchased through authorized partners (including AppSumo, DealFuel, and DealMirror) grant lifetime access to the purchased seat tier, including free lifetime Pro updates and support, subject to the partner marketplace&rsquo;s refund policy during the initial refund period.
                </li>
              </ul>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">4. Acceptable Use &amp; Workplace Transparency</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                You agree to use TrackMyCursor exclusively for lawful workforce time tracking and to notify employees and contractors before enabling tracking or screen captures, in full compliance with local labor and privacy laws. You must not attempt to reverse engineer, bypass rate limits, or disrupt service availability.
              </p>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">5. Intellectual Property &amp; Data Ownership</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                APPDEVS LLC retains all intellectual property rights in the TrackMyCursor software, branding, and code. Your organization retains 100% ownership of all timesheet, activity, and screenshot data recorded in your workspace.
              </p>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">6. Limitation of Liability &amp; Governing Law</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                TrackMyCursor is provided &ldquo;as is&rdquo; and &ldquo;as available.&rdquo; To the fullest extent permitted by law, APPDEVS LLC shall not be liable for indirect, incidental, or consequential damages arising from use of the service. These Terms are governed by the laws of the State of Wyoming, United States.
              </p>
            </section>

            <section className="rounded-box border border-line bg-surface p-6 md:p-8">
              <h2 className="font-display text-subtitle font-bold text-ink">7. Contact &amp; Support</h2>
              <p className="mt-3 text-body leading-relaxed text-ink/80">
                For questions regarding these Terms, contact{' '}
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
