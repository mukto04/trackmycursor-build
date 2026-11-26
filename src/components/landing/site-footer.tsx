import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { BrandLogo } from '@/components/blocks/brand-logo';
import { LanguageSwitcher } from '@/components/blocks/language-switcher';
import { ThemeToggle } from '@/components/blocks/theme-toggle';
import type { FooterLink } from './content';
import { useLandingContent } from './landing-content';
import { CursorField } from './cursor-field';

/**
 * Boxy footer: brand cell + one cell per link column, split by 1px rules,
 * then a single copyright row.
 */
export function SiteFooter() {
  const { footerColumns, footerTagline } = useLandingContent();

  return (
    <footer className="relative overflow-clip border-t border-line bg-card">
      {/* Same cursor field as the hero; the solid frame below hides it, so it shows in the side margins only. */}
      <CursorField />
      <div className="relative mx-auto max-w-7xl border-x border-line bg-card">
        <div className="grid sm:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="border-b border-line px-gutter py-10 sm:col-span-3 lg:col-span-1 lg:border-b-0">
            <BrandLogo className="h-6" />
            <p className="mt-4 max-w-[32ch] text-small leading-relaxed text-muted-foreground">
              {footerTagline}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </div>

          {footerColumns.map((column) => (
            <nav
              key={column.title}
              aria-label={column.title}
              className="border-b border-line px-gutter py-8 last:border-b-0 sm:border-b-0 sm:border-s sm:first-of-type:border-s-0 lg:py-10 lg:first-of-type:border-s"
            >
              <h2 className="font-display text-small font-semibold text-ink">{column.title}</h2>
              <ul className="mt-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <FooterAnchor link={link} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="border-t border-line px-gutter py-5 text-center text-small text-muted-foreground">
          © {new Date().getFullYear()} <span translate="no">TrackMyCursor</span>
        </div>
      </div>
    </footer>
  );
}

const linkClass =
  'inline-flex min-h-11 items-center gap-1 text-small text-muted-foreground transition-colors duration-150 hover:text-ink lg:min-h-9';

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
