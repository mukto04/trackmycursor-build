import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, MessageCircle } from 'lucide-react';
import { LanguageSwitcher } from '@/components/blocks/language-switcher';
import { ScrollProgress } from '@/components/blocks/scroll-motion';
import { ThemeToggle } from '@/components/blocks/theme-toggle';
import { supportLinks, type FooterLink } from './content';
import { useLandingContent } from './landing-content';
import { NavAnchor, useNavLinks } from './primary-nav';

/** Sections promoted to the big top row; the rest of the nav drops to the small row. */
const BIG_HREFS = ['#features', '/pricing', '/demo'];

/**
 * Poster footer on one flat ink slab (navbar colour):
 * 1. Three big section links spread edge to edge.
 * 2. A framed strip of small links (other sections, account, support).
 * 3. Tagline + copyright on the start side; Chat (outlined) + Start free (mint CTA) on the end side.
 * 4. A giant edge-to-edge wordmark, two-tone like the logo, rising in on scroll.
 * 5. A thin closing row with language + theme controls.
 */
export function SiteFooter() {
  const { landingNav, footerColumns, footerTagline, footerCta, whatsappButton, nav: navLabels } = useLandingContent();
  const onHome = usePathname() === '/';
  // Off the home page, `#section` links point back to `/#section`.
  const { links: nav } = useNavLinks(landingNav);
  const year = new Date().getFullYear();

  const isBig = (href: string) => BIG_HREFS.includes(href.replace(/^\/#/, '#'));
  const big = BIG_HREFS.flatMap((href) => nav.filter((l) => l.href.replace(/^\/#/, '#') === href));
  const small: FooterLink[] = [
    ...nav.filter((l) => !isBig(l.href)),
    ...footerColumns
      .slice(1)
      .flatMap((c) => c.links.filter((l) => l.href !== footerCta.href && l.href !== supportLinks.whatsapp)),
    // Extra chip for the sm+ row (WhatsApp stays out: the Chat button already covers it).
    { label: navLabels.faq, href: onHome ? '#faq' : '/#faq' },
    { label: 'Laptop Tracker Guide', href: '/best-time-tracker' },
    { label: 'Employee Time Tracker', href: '/employee-time-tracking-software' },
    { label: 'Employee Monitoring', href: '/employee-monitoring-software' },
    { label: 'Hubstaff Alternative', href: '/hubstaff-alternative' },
    { label: 'Time Doctor Alternative', href: '/time-doctor-alternative' },
    { label: 'Remote Team Tracker', href: '/remote-team-time-tracker' },
    { label: 'Desktop Time Tracker', href: '/desktop-time-tracker' },
    { label: 'Support', href: '/support' },
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms & Conditions', href: '/terms' },
  ];

  return (
    <footer data-site-footer className="px-2 pt-section pb-2 sm:px-3 sm:pb-3">
      <div className="surface-ink overflow-hidden rounded-box bg-ink px-gutter py-8 text-white md:py-10">
        <div className="mx-auto flex max-w-[96rem] flex-col">
          {/* 1 + 2. Big links, then small links (sm+). */}
          <nav aria-label={footerColumns[0]?.title} className="max-sm:hidden">
            <ul className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
              {big.map((link) => (
                <li key={link.href}>
                  <NavAnchor
                    href={link.href}
                    className="font-display text-[clamp(1.75rem,1rem+2.6vw,3.25rem)] leading-none font-bold tracking-[-0.02em] transition-colors duration-150 hover:text-primary"
                  >
                    {link.label}
                  </NavAnchor>
                </li>
              ))}
            </ul>

            {/* Secondary links: separate glass link chips. */}
            <ul className="mt-8 flex flex-wrap gap-2.5">
              {small.map((link) => (
                <li key={link.href}>
                  <FooterAnchor link={link} />
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('tmc:open-cookie-prefs'))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-caption font-medium text-white/80 transition-colors duration-150 hover:border-primary/50 hover:bg-white/10 hover:text-white"
                >
                  Cookie Preferences
                </button>
              </li>
            </ul>
          </nav>

          {/* Phones: just the three main sections, one row of boxy cells (header menu has the rest). */}
          <nav aria-label={footerColumns[0]?.title} className="mt-8 sm:hidden">
            <ul className="grid grid-cols-3 border border-white/10">
              {big.map((link) => (
                <li key={link.href} className="border-white/10 not-first:border-s">
                  <NavAnchor
                    href={link.href}
                    className="flex min-h-12 items-center justify-center px-2 font-display text-small font-semibold text-white/85 transition-colors duration-150 hover:bg-white/5 hover:text-primary"
                  >
                    {link.label}
                  </NavAnchor>
                </li>
              ))}
            </ul>
          </nav>

          {/* 3. Tagline + copyright · CTA (phones: first, CTAs full width). */}
          <div className="mt-12 flex flex-wrap items-end justify-between gap-6 max-sm:order-first max-sm:mt-0 md:mt-16">
            <div>
              <p className="font-display text-subtitle font-bold max-sm:text-fluid-lg max-sm:leading-tight">{footerTagline}</p>
              <p className="mt-1 text-caption text-white/55 max-sm:hidden">
                © {year} <span translate="no">TrackMyCursor</span>
              </p>
            </div>
            {/* Actions: outlined Chat + solid mint Start free (same CTA as the header). */}
            <div className="flex flex-wrap items-center gap-3 max-sm:grid max-sm:w-full max-sm:grid-cols-[auto_1fr]">
              <a
                href={supportLinks.whatsapp}
                target="_blank"
                rel="noreferrer"
                aria-label={whatsappButton.label}
                className="inline-flex h-12 items-center gap-2.5 rounded-box border border-white/20 px-5 font-display text-body font-semibold text-white transition-colors duration-150 hover:bg-white/10"
              >
                <MessageCircle aria-hidden className="size-5 text-primary" strokeWidth={2.25} />
                {whatsappButton.short}
              </a>
              <Link
                href={footerCta.href}
                className="on-accent group inline-flex h-12 items-center justify-center gap-2 rounded-box bg-primary px-6 font-display text-body font-semibold text-ink transition-colors duration-150 hover:bg-mint-hover"
              >
                {footerCta.label}
                <ArrowUpRight
                  aria-hidden
                  className="size-4.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5 motion-reduce:transition-none"
                />
              </Link>
            </div>
          </div>

          {/* 4. Wordmark: fills the width exactly (SVG textLength), fully visible.
              Decorative; the brand name is in the copyright line. */}
          <ScrollProgress start={1.05} end={0.55} className="mt-8 overflow-hidden md:mt-10">
            <svg
              aria-hidden
              // Brand name is always Latin LTR: in RTL pages the inherited direction
              // would draw the text leftward from x=0, i.e. outside the viewBox.
              direction="ltr"
              viewBox="0 0 1000 166"
              className="block w-full"
              style={{ translate: '0 calc((1 - var(--progress, 1)) * 40%)' }}
            >
              <text
                x="0"
                y="128"
                textLength="1000"
                lengthAdjust="spacingAndGlyphs"
                direction="ltr"
                textAnchor="start"
                className="font-display"
                style={{ fontSize: 176, fontWeight: 800, letterSpacing: '-0.03em' }}
              >
                <tspan className="fill-white">TrackMy</tspan>
                <tspan className="fill-primary">Cursor</tspan>
              </text>
            </svg>
          </ScrollProgress>

          {/* 5. Preferences (+ copyright on phones). */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
            <LanguageSwitcher className="max-[374px]:[&>span]:sr-only" />
            <ThemeToggle />
            <p className="w-full pt-2 text-center text-caption text-white/55 sm:hidden">
              © {year} <span translate="no">TrackMyCursor</span> &middot;{' '}
              <Link href="/support" className="underline underline-offset-2 hover:text-white">Support</Link> &middot;{' '}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-white">Privacy</Link> &middot;{' '}
              <Link href="/terms" className="underline underline-offset-2 hover:text-white">Terms</Link>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

const linkClass =
  'inline-flex h-10 items-center gap-1.5 rounded-box border border-white/15 bg-white/[0.04] px-4 font-display text-small font-semibold whitespace-nowrap text-white/85 transition-colors duration-150 hover:border-white/25 hover:bg-white/10 hover:text-white';

function FooterAnchor({ link }: { link: FooterLink }) {
  const { common } = useLandingContent();
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noreferrer" className={linkClass}>
        {link.label}
        <ArrowUpRight aria-hidden className="size-3.5 rtl:-scale-x-100" />
        <span className="sr-only">{common.opensNewTab}</span>
      </a>
    );
  }
  if (link.href.startsWith('#')) {
    return (
      <a href={link.href} className={linkClass}>
        {link.label}
      </a>
    );
  }
  return (
    <Link href={link.href} className={linkClass}>
      {link.label}
    </Link>
  );
}
