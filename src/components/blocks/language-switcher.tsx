'use client';

import { ChevronDown, Languages } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/shadcn/dropdown-menu';
import { isLocale, localeNames, locales } from '@/i18n/config';
import { cn } from '@/lib/utils';
import { useBrandPortalProps, useBrandPrefs, useT } from './brand-root';

type LanguageSwitcherProps = {
  className?: string;
  /** Which side of the trigger the menu opens on; flips automatically if there is no room. */
  side?: 'top' | 'bottom';
};

/**
 * Language menu (Radix DropdownMenu, radio semantics). Boxy: square corners,
 * 1px rules between rows, mint-wash fill on the current language. Each option
 * is written in its own language and script, with `lang` set for screen readers.
 */
export function LanguageSwitcher({ className, side = 'top' }: LanguageSwitcherProps) {
  const t = useT();
  const { locale, dir, setLocale } = useBrandPrefs();
  // Menu renders in a portal outside the page root: carry theme, language and fonts over.
  const portal = useBrandPortalProps();

  return (
    <DropdownMenu dir={dir} modal={false}>
      <DropdownMenuTrigger
        aria-label={`${t('preferences.language')}: ${localeNames[locale]}`}
        className={cn(
          'group inline-flex h-11 cursor-pointer items-center gap-2 rounded-box border border-line bg-card ps-3 pe-2.5 text-small text-foreground transition-colors duration-150 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-muted',
          className,
        )}
      >
        <Languages aria-hidden className="size-4 text-muted-foreground" />
        <span lang={locale}>{localeNames[locale]}</span>
        <ChevronDown
          aria-hidden
          className="size-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side={side}
        align="start"
        sideOffset={6}
        lang={portal.lang}
        data-theme={portal['data-theme']}
        className={cn(
          portal.className,
          'min-w-(--radix-dropdown-menu-trigger-width) w-56 rounded-box border-line bg-card p-0 text-foreground shadow-lg shadow-ink/10',
        )}
      >
        <DropdownMenuLabel className="border-b border-line px-3 py-2.5 font-display text-caption font-semibold tracking-wide text-muted-foreground uppercase">
          {t('preferences.language')}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={locale} onValueChange={(value) => isLocale(value) && setLocale(value)}>
          {locales.map((code) => (
            <DropdownMenuRadioItem
              key={code}
              value={code}
              lang={code}
              className={cn(
                'min-h-11 cursor-pointer gap-3 rounded-none border-b border-line pe-3 text-body text-ink last:border-b-0',
                'transition-colors duration-150 focus:bg-muted focus:text-ink',
                'data-[state=checked]:bg-mint-wash data-[state=checked]:font-semibold',
                '[&_svg]:fill-mint-deep [&_svg]:text-mint-deep',
              )}
            >
              <span className="flex-1">{localeNames[code]}</span>
              <span
                aria-hidden
                className="font-display text-caption font-medium text-muted-foreground uppercase tabular-nums"
              >
                {code}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
