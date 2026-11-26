'use client';

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import type { MessageKey } from '@/i18n/messages';
import type { Theme } from '@/i18n/theme';
import { cn } from '@/lib/utils';
import { useBrandPrefs, useT } from './brand-root';

const options: { value: Theme; icon: LucideIcon; label: MessageKey }[] = [
  { value: 'light', icon: Sun, label: 'preferences.themeLight' },
  { value: 'dark', icon: Moon, label: 'preferences.themeDark' },
  { value: 'system', icon: Monitor, label: 'preferences.themeSystem' },
];

/** Three-cell segmented control: Light / Dark / System. */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useT();
  const { theme, setTheme } = useBrandPrefs();

  return (
    <div
      role="group"
      aria-label={t('preferences.theme')}
      className={cn('inline-flex rounded-box border border-line bg-card', className)}
    >
      {options.map(({ value, icon: Icon, label }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            title={t(label)}
            onClick={() => setTheme(value)}
            className={cn(
              'grid size-11 place-items-center border-line transition-colors duration-150 not-first:border-s',
              active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon aria-hidden className="size-4" />
            <span className="sr-only">{t(label)}</span>
          </button>
        );
      })}
    </div>
  );
}
