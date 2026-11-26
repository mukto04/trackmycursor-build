import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge only knows Tailwind's default font sizes. Register our
 * custom `--text-*` tokens (src/app/brand.css) so `text-small` etc. are
 * treated as font sizes: they then override shadcn defaults like `text-sm`
 * instead of being mistaken for text colors.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        { text: ['subtitle', 'body', 'small', 'caption', 'fluid-xl', 'fluid-ribbon', 'fluid-stat', 'fluid-hero'] },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
