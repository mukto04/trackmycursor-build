'use client';

import Link from 'next/link';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { BrandLogo } from '@/components/blocks/brand-logo';
import { Button } from '@/components/shadcn/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/shadcn/sheet';
import type { NavItem } from './content';
import { useBrandPortalProps } from '@/components/blocks/brand-root';
import { useLandingContent } from './landing-content';
import { PrimaryNav } from './primary-nav';
import { cn } from '@/lib/utils';

type SiteHeaderProps = {
  nav?: NavItem[];
};

/**
 * Landing header, Swiss-minimal: one hairline under the bar, no cell rules.
 * Logo left, text nav centered, Log in link + compact square mint CTA right.
 */
export function SiteHeader({ nav: navProp }: SiteHeaderProps) {
  const { landingNav, authLinks } = useLandingContent();
  const nav = navProp ?? landingNav;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-background/85 backdrop-blur-md">
      {/* Wide screens: no inner padding, so the logo and CTA sit on the section frame lines (max-w-7xl border-x). Narrower: gutter keeps them off the viewport edge. */}
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-gutter min-[84rem]:px-0">
        <BrandLogo priority className="h-6 shrink-0 sm:h-7" />

        <PrimaryNav nav={nav} className="mx-auto hidden lg:flex" />

        <div className="ms-auto flex items-center gap-2 lg:ms-0">
          <Link
            href={authLinks.login.href}
            className="relative hidden min-h-11 items-center px-3 font-display text-body font-semibold whitespace-nowrap text-ink after:absolute after:inset-x-3 after:bottom-2 after:h-0.5 after:origin-left after:scale-x-0 rtl:after:origin-right after:bg-ink after:transition-transform after:duration-200 hover:after:scale-x-100 motion-reduce:after:transition-none sm:inline-flex"
          >
            {authLinks.login.label}
          </Link>

          <Link
            href={authLinks.signup.href}
            className="group hidden h-11 items-center gap-2 bg-primary px-5 font-display text-body font-semibold whitespace-nowrap text-primary-foreground transition-colors duration-200 hover:bg-mint-hover active:translate-y-px sm:inline-flex"
          >
            {authLinks.signup.label}
            <ArrowUpRight
              aria-hidden
              className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
            />
          </Link>

          <MobileNav nav={nav} />
        </div>
      </div>
    </header>
  );
}

function MobileNav({ nav }: { nav: NavItem[] }) {
  // Sheet renders in a portal outside the page root: carry theme, language and fonts over.
  const portal = useBrandPortalProps();
  const { authLinks, nav: labels } = useLandingContent();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={labels.openMenu}
          className="-me-2 flex size-11 items-center justify-center text-ink transition-colors duration-200 hover:bg-muted lg:hidden"
        >
          <Menu aria-hidden className="size-5" />
        </button>
      </SheetTrigger>

      <SheetContent
        side={portal.dir === 'rtl' ? 'left' : 'right'}
        showCloseButton={false}
        lang={portal.lang}
        dir={portal.dir}
        data-theme={portal['data-theme']}
        className={cn(portal.className, 'w-full gap-0 border-s border-line p-0 sm:max-w-sm')}
      >
        <SheetHeader className="flex h-16 flex-row items-stretch gap-0 border-b border-line p-0">
          <SheetTitle className="sr-only">{labels.menu}</SheetTitle>
          <SheetDescription className="sr-only">{labels.siteNavigation}</SheetDescription>
          <div className="flex flex-1 items-center px-5">
            <BrandLogo className="h-6" />
          </div>
          <SheetClose
            aria-label={labels.closeMenu}
            className="flex w-16 items-center justify-center border-s border-line text-ink transition-colors duration-150 hover:bg-muted"
          >
            <X aria-hidden className="size-5" />
          </SheetClose>
        </SheetHeader>

        <nav aria-label={labels.mobileLabel} className="flex flex-col">
          {nav.map((item, i) => (
            <SheetClose asChild key={item.href}>
              <a
                href={item.href}
                className="flex min-h-14 items-center gap-4 border-b border-line px-5 font-display text-body font-semibold text-ink transition-colors duration-150 hover:bg-muted"
              >
                <span className="font-display text-small font-medium tabular-nums text-mint-deep">{String(i + 1).padStart(2, '0')}</span>
                {item.label}
              </a>
            </SheetClose>
          ))}
        </nav>

        <div className="mt-auto grid grid-cols-2 border-t border-line">
          <Button
            asChild
            variant="ghost"
            className="h-14 rounded-none border-e border-line font-display text-body font-semibold text-ink hover:bg-muted"
          >
            <Link href={authLinks.login.href}>{authLinks.login.label}</Link>
          </Button>
          <Button asChild className="h-14 rounded-none font-display text-body font-semibold hover:bg-mint-hover">
            <Link href={authLinks.signup.href}>
              {authLinks.signup.label}
              <ArrowUpRight aria-hidden className="rtl:-scale-x-100" />
            </Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
