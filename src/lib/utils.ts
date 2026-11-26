import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge only knows Tailwind's default font sizes. Register our
 * custom `--text-*` tokens (src/app/brand.css) so `text-small` etc. are
 * treated as font sizes: they then override shadcn defaults like `text-sm`
 * instead of being mistaken for text colors. Keep this list in sync with
 * every `--text-*` size token in brand.css: a missing one gets silently
 * dropped whenever `cn()` also sees a text color (e.g. `text-primary`).
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'subtitle',
            'body',
            'small',
            'caption',
            'fluid-xl',
            'fluid-lg',
            'fluid-ribbon',
            'fluid-stat',
            'fluid-hero',
            'fluid-display',
            'fluid-h1',
            'fluid-section',
            'fluid-card',
            'fluid-number',
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
