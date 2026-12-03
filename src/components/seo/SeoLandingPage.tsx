import Link from 'next/link';
import { ArrowUpRight, Check, Download, Play } from 'lucide-react';
import { LandingShell } from '@/components/landing/landing-shell';
import { PageHero } from '@/components/landing/page-hero';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBrandPrefs } from '@/i18n/server';
import { getSeatPrice } from '@/app/seat-price';
import { buildSeoClusterJsonLd, SEO_PAGE_LIST, SEO_PAGES, type SeoPageSlug } from '@/lib/seo-pages';

export async function SeoLandingPage({ slug }: { slug: SeoPageSlug }) {
  const page = SEO_PAGES[slug];
  const [seatPrice, prefs] = await Promise.all([getSeatPrice(), getBrandPrefs()]);
  const relatedPages = SEO_PAGE_LIST.filter((item) => item.slug !== slug);

  return (
    <>
      <JsonLd data={buildSeoClusterJsonLd(slug, seatPrice)} />
      <LandingShell seatPrice={seatPrice} prefs={prefs}>
        <PageHero eyebrow={page.eyebrow} title={page.heroTitle} description={page.heroDescription}>
          <Link
            href="/signup"
            className="on-accent inline-flex h-12 items-center justify-center gap-2 rounded-box bg-primary px-6 font-display text-body font-semibold text-ink transition-colors duration-150 hover:bg-mint-hover"
          >
            Start 14-Day Free Trial
            <ArrowUpRight aria-hidden className="size-4.5" />
          </Link>
          <Link
            href="/demo"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-box border border-white/20 bg-white/10 px-6 font-display text-body font-semibold text-white transition-colors duration-150 hover:bg-white/15"
          >
            <Play aria-hidden className="size-4 text-primary" />
            Try Live Demo
          </Link>
        </PageHero>

        <main className="mx-auto max-w-6xl space-y-16 px-gutter py-section">
          {/* Core highlights */}
          <section aria-labelledby="highlights-heading">
            <h2 id="highlights-heading" className="font-display text-subtitle font-bold text-ink">
              What You Get With TrackMyCursor
            </h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {page.highlights.map((item) => (
                <div key={item.title} className="rounded-box border border-line bg-surface p-6">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-box bg-primary/15 text-primary">
                      <Check aria-hidden className="size-4" strokeWidth={2.5} />
                    </span>
                    <div>
                      <h3 className="font-display text-body font-bold text-ink">{item.title}</h3>
                      <p className="mt-1.5 text-small leading-relaxed text-ink/75">{item.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Comparison Table */}
          <section aria-labelledby="comparison-heading">
            <h2 id="comparison-heading" className="font-display text-subtitle font-bold text-ink">
              {page.comparisonTitle}
            </h2>
            <p className="mt-2 text-body text-ink/70">{page.comparisonSubtitle}</p>
            <div className="mt-6 overflow-x-auto rounded-box border border-line bg-surface">
              <table className="w-full min-w-[540px] border-collapse text-start">
                <thead>
                  <tr className="border-b border-line bg-ink/[0.03] dark:bg-white/[0.03]">
                    <th className="px-5 py-4 text-start font-display text-small font-bold text-ink">Feature</th>
                    <th className="px-5 py-4 text-start font-display text-small font-bold text-primary">TrackMyCursor</th>
                    <th className="px-5 py-4 text-start font-display text-small font-bold text-ink/70">
                      {page.competitorLabel}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {page.comparisonRows.map((row) => (
                    <tr key={row.feature} className="border-b border-line last:border-b-0">
                      <td className="px-5 py-4 text-small font-semibold text-ink">{row.feature}</td>
                      <td className="px-5 py-4 text-small font-medium text-ink">{row.trackMyCursor}</td>
                      <td className="px-5 py-4 text-small text-ink/65">{row.other}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* FAQs */}
          <section aria-labelledby="seo-faq-heading">
            <h2 id="seo-faq-heading" className="font-display text-subtitle font-bold text-ink">
              Frequently Asked Questions
            </h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {page.faqs.map((faq) => (
                <div key={faq.q} className="rounded-box border border-line bg-surface p-6">
                  <h3 className="font-display text-body font-bold text-ink">{faq.q}</h3>
                  <p className="mt-2 text-small leading-relaxed text-ink/75">{faq.a}</p>
                </div>
              ))}
            </div>
          </section>

          {/* CTA Band */}
          <section className="surface-ink rounded-box bg-ink px-6 py-10 text-center text-white md:px-10 md:py-12">
            <h2 className="font-display text-fluid-lg font-extrabold tracking-[-0.02em]">
              Ready to track team hours for ${seatPrice}/seat/month?
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-body text-white/75">
              Start your 14-day free trial with full Pro features or download the native Windows, macOS, and Linux app today.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="on-accent inline-flex h-12 items-center justify-center gap-2 rounded-box bg-primary px-6 font-display text-body font-semibold text-ink transition-colors hover:bg-mint-hover"
              >
                Start Free Trial
                <ArrowUpRight aria-hidden className="size-4.5" />
              </Link>
              <Link
                href="/download"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-box border border-white/20 bg-white/10 px-6 font-display text-body font-semibold text-white transition-colors hover:bg-white/15"
              >
                <Download aria-hidden className="size-4 text-primary" />
                Download Desktop App
              </Link>
            </div>
          </section>

          {/* Internal SEO Cluster Cross-Links */}
          <section aria-labelledby="related-guides-heading" className="border-t border-line pt-10">
            <h2 id="related-guides-heading" className="font-display text-body font-bold text-ink">
              Explore More Time Tracking Solutions
            </h2>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                href="/best-time-tracker"
                className="rounded-box border border-line bg-surface px-4 py-2 text-small font-medium text-ink transition-colors hover:border-primary/60 hover:text-primary"
              >
                Best Time Tracker Guide
              </Link>
              {relatedPages.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/${rel.slug}`}
                  className="rounded-box border border-line bg-surface px-4 py-2 text-small font-medium text-ink transition-colors hover:border-primary/60 hover:text-primary"
                >
                  {rel.navLabel}
                </Link>
              ))}
              <Link
                href="/pricing"
                className="rounded-box border border-line bg-surface px-4 py-2 text-small font-medium text-ink transition-colors hover:border-primary/60 hover:text-primary"
              >
                Pricing ($1/Seat)
              </Link>
            </div>
          </section>
        </main>
      </LandingShell>
    </>
  );
}
