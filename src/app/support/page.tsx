import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, Clock, Download, KeyRound, Mail, MessageCircle, Play, ShieldCheck } from 'lucide-react';
import { getBrandPrefs } from '@/i18n/server';
import { LandingShell } from '@/components/landing/landing-shell';
import { PageHero } from '@/components/landing/page-hero';
import { getSeatPrice } from '../seat-price';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildBreadcrumbNode, buildOrganizationAndWebsiteNodes, buildPageMetadata, SITE_URL } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Support & Help Center — Contact TrackMyCursor Team',
  description:
    'Get fast help with TrackMyCursor desktop apps (Windows, macOS, Linux), license redemption, team seats, and billing. Reach us via email at trackmycursor@gmail.com or WhatsApp.',
  path: '/support',
  keywords: [
    'TrackMyCursor support',
    'time tracker help center',
    'TrackMyCursor contact',
    'redeem lifetime license help',
  ],
});

const SUPPORT_FAQS = [
  {
    q: 'How do I activate my DealFuel, AppSumo, or DealMirror lifetime license?',
    a: 'Visit trackmycursor.com/redeem, enter your unique license code along with your company name and email, and your Lifetime Pro workspace activates immediately.',
  },
  {
    q: 'Which operating systems does the desktop tracker support?',
    a: 'TrackMyCursor runs natively on Windows 10/11 (64-bit .exe), macOS (Apple Silicon M1–M4 & Intel .dmg), and Linux (.deb). You can download installers anytime from our Download page.',
  },
  {
    q: 'Does TrackMyCursor record keystrokes or passwords?',
    a: 'Never. TrackMyCursor measures high-level keyboard and mouse activity rhythm only — it never logs typed characters, passwords, or clipboard contents.',
  },
  {
    q: 'How fast does the TrackMyCursor support team respond?',
    a: 'We respond to all email and WhatsApp support requests within 24 hours on business days. Lifetime Pro and subscription customers receive free ongoing support.',
  },
];

export default async function SupportPage() {
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ...buildOrganizationAndWebsiteNodes(),
      {
        '@type': 'ContactPage',
        url: `${SITE_URL}/support`,
        name: 'TrackMyCursor Support & Help Center',
        description:
          'Direct email and WhatsApp support for TrackMyCursor workspaces, desktop trackers, and partner lifetime licenses.',
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
      {
        '@type': 'FAQPage',
        mainEntity: SUPPORT_FAQS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
      buildBreadcrumbNode([
        { name: 'Home', url: SITE_URL },
        { name: 'Support', url: `${SITE_URL}/support` },
      ]),
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <LandingShell seatPrice={seatPrice} prefs={prefs}>
        <PageHero
          eyebrow="Support & Help Center"
          title="We are here to help you"
          description="Need help setting up your team workspace, installing the desktop tracker, or activating a lifetime license? Reach our engineering and support team directly."
        >
          <a
            href="mailto:trackmycursor@gmail.com"
            className="on-accent inline-flex h-12 items-center justify-center gap-2 rounded-box bg-primary px-6 font-display text-body font-semibold text-ink transition-colors duration-150 hover:bg-mint-hover"
          >
            <Mail aria-hidden className="size-4.5" />
            trackmycursor@gmail.com
          </a>
          <a
            href="https://wa.me/447882760266"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-box border border-white/20 bg-white/10 px-6 font-display text-body font-semibold text-white transition-colors duration-150 hover:bg-white/15"
          >
            <MessageCircle aria-hidden className="size-4.5 text-primary" />
            WhatsApp: +44 7882 760266
          </a>
        </PageHero>

        <main className="mx-auto max-w-6xl space-y-14 px-gutter py-section">
          {/* Direct contact channels */}
          <section aria-labelledby="contact-channels-heading">
            <h2 id="contact-channels-heading" className="font-display text-subtitle font-bold text-ink">
              Direct Support Channels
            </h2>
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              <div className="rounded-box border border-line bg-surface p-6">
                <span className="grid size-11 place-items-center rounded-box bg-primary/15 text-primary">
                  <Mail aria-hidden className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-body font-bold text-ink">Email Support</h3>
                <p className="mt-2 text-small leading-relaxed text-ink/70">
                  Best for workspace onboarding, billing questions, bug reports, and lifetime license assistance.
                </p>
                <a
                  href="mailto:trackmycursor@gmail.com"
                  className="mt-4 inline-flex items-center gap-1.5 font-display text-small font-semibold text-primary hover:underline"
                >
                  trackmycursor@gmail.com
                  <ArrowUpRight aria-hidden className="size-4" />
                </a>
              </div>

              <div className="rounded-box border border-line bg-surface p-6">
                <span className="grid size-11 place-items-center rounded-box bg-primary/15 text-primary">
                  <MessageCircle aria-hidden className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-body font-bold text-ink">WhatsApp Direct</h3>
                <p className="mt-2 text-small leading-relaxed text-ink/70">
                  Chat directly with our team for fast setup guidance, desktop installation help, or team seat inquiries.
                </p>
                <a
                  href="https://wa.me/447882760266"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 font-display text-small font-semibold text-primary hover:underline"
                >
                  +44 7882 760266
                  <ArrowUpRight aria-hidden className="size-4" />
                </a>
              </div>

              <div className="rounded-box border border-line bg-surface p-6">
                <span className="grid size-11 place-items-center rounded-box bg-primary/15 text-primary">
                  <Clock aria-hidden className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-body font-bold text-ink">Response Time &amp; Coverage</h3>
                <p className="mt-2 text-small leading-relaxed text-ink/70">
                  Typical reply within <strong>24 hours</strong> (Mon&ndash;Sat, UTC). Free lifetime support is included with every Pro and partner lifetime plan.
                </p>
                <p className="mt-4 text-caption text-ink/60">
                  Operated by <strong>APPDEVS LLC</strong> &middot; Sheridan, WY, USA
                </p>
              </div>
            </div>
          </section>

          {/* Self-service quick links */}
          <section aria-labelledby="quick-resources-heading">
            <h2 id="quick-resources-heading" className="font-display text-subtitle font-bold text-ink">
              Quick Self-Service Resources
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                href="/download"
                className="group flex flex-col justify-between rounded-box border border-line bg-surface p-5 transition-colors hover:border-primary/50"
              >
                <div>
                  <Download aria-hidden className="size-5 text-primary" />
                  <h3 className="mt-3 font-display text-body font-bold text-ink">Download Desktop App</h3>
                  <p className="mt-1 text-small text-ink/70">Installers for Windows, macOS (M1&ndash;M4 &amp; Intel), and Linux.</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-small font-semibold text-primary">
                  Go to Downloads <ArrowUpRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </Link>

              <Link
                href="/redeem"
                className="group flex flex-col justify-between rounded-box border border-line bg-surface p-5 transition-colors hover:border-primary/50"
              >
                <div>
                  <KeyRound aria-hidden className="size-5 text-primary" />
                  <h3 className="mt-3 font-display text-body font-bold text-ink">Redeem License Code</h3>
                  <p className="mt-1 text-small text-ink/70">Activate AppSumo, DealFuel, or DealMirror lifetime keys.</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-small font-semibold text-primary">
                  Redeem Now <ArrowUpRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </Link>

              <Link
                href="/demo"
                className="group flex flex-col justify-between rounded-box border border-line bg-surface p-5 transition-colors hover:border-primary/50"
              >
                <div>
                  <Play aria-hidden className="size-5 text-primary" />
                  <h3 className="mt-3 font-display text-body font-bold text-ink">Live Interactive Demo</h3>
                  <p className="mt-1 text-small text-ink/70">Explore the Admin Console and Employee Portal with no sign-up.</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-small font-semibold text-primary">
                  Open Demo <ArrowUpRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </Link>

              <Link
                href="/privacy"
                className="group flex flex-col justify-between rounded-box border border-line bg-surface p-5 transition-colors hover:border-primary/50"
              >
                <div>
                  <ShieldCheck aria-hidden className="size-5 text-primary" />
                  <h3 className="mt-3 font-display text-body font-bold text-ink">Privacy &amp; Terms</h3>
                  <p className="mt-1 text-small text-ink/70">Review our no-keylogging policy, data security, and service terms.</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-small font-semibold text-primary">
                  Read Policies <ArrowUpRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </Link>
            </div>
          </section>

          {/* Common Support Questions */}
          <section aria-labelledby="support-faq-heading">
            <h2 id="support-faq-heading" className="font-display text-subtitle font-bold text-ink">
              Frequently Asked Support Questions
            </h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {SUPPORT_FAQS.map((item) => (
                <div key={item.q} className="rounded-box border border-line bg-surface p-6">
                  <h3 className="font-display text-body font-bold text-ink">{item.q}</h3>
                  <p className="mt-2 text-small leading-relaxed text-ink/75">{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        </main>
      </LandingShell>
    </>
  );
}
