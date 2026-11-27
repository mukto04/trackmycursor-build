'use client';

import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useBrandPortalProps, useBrandPrefs } from '@/components/blocks/brand-root';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/shadcn/dropdown-menu';
import { cn } from '@/lib/utils';
import type { NavItem } from './content';
import { useLandingContent } from './landing-content';

/**
 * Scroll-spy: the in-page section currently crossing a thin band ~40% down
 * the viewport, as its `#href`, or null.
 */
export function useActiveSection(nav: NavItem[]) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const sections = nav
      .map((item) => (item.href.startsWith('#') ? document.getElementById(item.href.slice(1)) : null))
      .filter((el): el is HTMLElement => el !== null);
    if (!sections.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(`#${entry.target.id}`);
          else setActive((cur) => (cur === `#${entry.target.id}` ? null : cur));
        }
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [nav]);

  return active;
}

const noSections: NavItem[] = [];

/**
 * Nav resolved for the current page. Home: `#section` links stay in-page and the
 * section in view is active. Other pages: `#section` links point back home
 * (`/#section`) and the item matching the current route is active.
 */
export function useNavLinks(nav: NavItem[]) {
  const pathname = usePathname();
  const onHome = pathname === '/';
  const links = useMemo(
    () => (onHome ? nav : nav.map((item) => (item.href.startsWith('#') ? { ...item, href: `/${item.href}` } : item))),
    [nav, onHome],
  );
  const section = useActiveSection(onHome ? nav : noSections);
  const active = onHome ? section : (links.find((item) => item.href === pathname)?.href ?? null);
  return { links, active };
}

/** In-page `#hash` links stay plain anchors (smooth-scrolled by Lenis); routes use client navigation. */
export function NavAnchor({ href, ...props }: ComponentProps<'a'> & { href: string }) {
  return href.startsWith('#') ? <a href={href} {...props} /> : <Link href={href} {...props} />;
}

type PrimaryNavProps = {
  nav: NavItem[];
  active: string | null;
  className?: string;
};

/**
 * Wide-screen nav as one boxy segmented strip: a 1px frame, links as equal-
 * height cells split by hairlines, drawn for the ink header bar. Hover tints
 * the cell; the section in view becomes a solid mint cell.
 */
export function PrimaryNav({ nav, active, className }: PrimaryNavProps) {
  const { nav: labels } = useLandingContent();

  return (
    <nav aria-label={labels.primaryLabel} className={className}>
      {/* No frame or dividers: plain links; hover/current fill marks the cell. */}
      <ul className="flex gap-1">
        {nav.map((item) => {
          const isActive = active === item.href;
          return (
            <li key={item.href}>
              <NavAnchor
                href={item.href}
                aria-current={isActive ? (item.href.startsWith('/') && !item.href.startsWith('/#') ? 'page' : 'true') : undefined}
                className={cn(
                  'relative inline-flex h-10 items-center rounded-box px-3 font-display text-small font-semibold whitespace-nowrap transition-colors duration-150 min-[1440px]:px-5',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
                  // On the ink bar: current section = solid mint cell; others light text, white tint on hover.
                  isActive ? 'on-accent bg-primary text-ink' : 'text-white/70 hover:bg-white/10 hover:text-white',
                )}
              >
                {item.label}
              </NavAnchor>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

type NavMenuProps = {
  nav: NavItem[];
  active: string | null;
  className?: string;
};

/**
 * Collapsed nav: a framed "Menu" button (three hairlines that fold into an
 * X while open) opening a small clean panel: padded rows with a soft hover
 * fill; the hovered row's label nudges over and a mint arrow tile slides in
 * (arrow turns → to ↗). Current section shows a mint dot. Log in on phones.
 */
export function NavMenu({ nav, active, className }: NavMenuProps) {
  const { nav: labels, authLinks } = useLandingContent();
  const { dir } = useBrandPrefs();
  // Menu renders in a portal outside the page root: carry theme, language and fonts over.
  const portal = useBrandPortalProps();

  return (
    <DropdownMenu dir={dir} modal={false}>
      <DropdownMenuTrigger
        aria-label={labels.openMenu}
        className={cn(
          'group flex h-9 w-9 cursor-pointer items-center justify-center rounded-box border border-white/20 font-display text-small font-semibold text-white transition-colors duration-150 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:border-primary data-[state=open]:bg-primary data-[state=open]:text-[var(--tmc-on-accent)] sm:h-10 sm:w-auto sm:gap-2.5 sm:ps-3 sm:pe-3.5',
          className,
        )}
      >
        {/* 16x14 icon on whole pixels: three 2px bars at y = 0 / 6 / 12, same width.
            Open: outer bars move 6px to the middle and rotate into an X, middle fades. */}
        <span aria-hidden className="relative block h-[14px] w-4 shrink-0">
          <span className="absolute top-0 left-0 h-0.5 w-4 bg-current transition-transform duration-200 ease-out group-data-[state=open]:translate-y-[6px] group-data-[state=open]:rotate-45 motion-reduce:transition-none" />
          <span className="absolute top-[6px] left-0 h-0.5 w-4 bg-current transition-opacity duration-150 group-data-[state=open]:opacity-0" />
          <span className="absolute top-[12px] left-0 h-0.5 w-4 bg-current transition-transform duration-200 ease-out group-data-[state=open]:-translate-y-[6px] group-data-[state=open]:-rotate-45 motion-reduce:transition-none" />
        </span>
        <span aria-hidden className="hidden sm:inline">{labels.menu}</span>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        aria-label={labels.siteNavigation}
        align="end"
        sideOffset={8}
        lang={portal.lang}
        data-theme={portal['data-theme']}
        className={cn(
          portal.className,
          'w-[min(17rem,calc(100vw-1rem))] rounded-box border border-line bg-card p-1.5 text-ink shadow-lg shadow-ink/10',
        )}
      >
        {nav.map((item) => {
          const isActive = active === item.href;
          return (
            <DropdownMenuItem
              key={item.href}
              asChild
              className={cn(
                'group/item min-h-11 cursor-pointer gap-3 rounded-box px-3 font-display text-body focus:bg-muted focus:text-ink',
                isActive ? 'font-semibold text-ink' : 'font-medium text-ink/70',
              )}
            >
              <NavAnchor
                href={item.href}
                aria-current={isActive ? (item.href.startsWith('/') && !item.href.startsWith('/#') ? 'page' : 'true') : undefined}
              >
                {/* Label nudges toward the tile on hover/focus. */}
                <span className="transition-transform duration-200 ease-out group-focus/item:translate-x-1 rtl:group-focus/item:-translate-x-1 motion-reduce:transition-none">
                  {item.label}
                </span>
                {/* Trailing slot: mint dot on the current section; on hover/focus a mint tile
                    slides in and its arrow turns from → to ↗ ("go there"). */}
                <span aria-hidden className="relative ms-auto grid size-7 place-items-center">
                  {isActive && (
                    <span className="size-1.5 bg-primary transition-[opacity,scale] duration-150 group-focus/item:scale-0 group-focus/item:opacity-0 motion-reduce:transition-none" />
                  )}
                  <span className="on-accent absolute inset-0 grid translate-x-2 place-items-center rounded-box bg-primary text-ink opacity-0 transition-[opacity,translate] duration-200 ease-out group-focus/item:translate-x-0 group-focus/item:opacity-100 rtl:-translate-x-2 motion-reduce:transition-none">
                    <ArrowRight className="size-4 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-focus/item:-rotate-45 rtl:-scale-x-100 rtl:group-focus/item:rotate-45 motion-reduce:transition-none" strokeWidth={2.25} />
                  </span>
                </span>
              </NavAnchor>
            </DropdownMenuItem>
          );
        })}

        {/* Phones: the bar hides Log in, so it lives here. */}
        <DropdownMenuSeparator className="mx-1.5 my-1.5 bg-line sm:hidden" />
        <DropdownMenuItem
          asChild
          className="min-h-11 cursor-pointer gap-3 rounded-box px-3 font-display text-body font-medium text-ink/70 focus:bg-muted focus:text-ink sm:hidden"
        >
          <Link href={authLinks.login.href}>
            {authLinks.login.label}
            <ArrowUpRight aria-hidden className="ms-auto size-4 text-ink/40 rtl:-scale-x-100" />
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
