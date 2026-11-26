import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type BrandLogoProps = {
  href?: string;
  variant?: 'dark' | 'light';
  className?: string;
  priority?: boolean;
};

const sources = {
  dark: '/images/trackmycursor-logo.png',
  light: '/images/trackmycursor-logo-light.png',
} as const;

/**
 * Wordmark logo. Height is controlled via className (e.g. `h-7 sm:h-8`).
 * The default (`dark` ink wordmark) swaps to the light wordmark in dark mode.
 */
export function BrandLogo({ href = '/', variant = 'dark', className, priority }: BrandLogoProps) {
  const image = (src: string, extra?: string) => (
    <Image
      src={src}
      alt="TrackMyCursor"
      width={955}
      height={148}
      priority={priority}
      className={cn('h-7 w-auto', className, extra)}
    />
  );

  return (
    <Link href={href} aria-label="TrackMyCursor home" className="inline-flex shrink-0 items-center">
      {variant === 'dark' ? (
        <>
          {image(sources.dark, 'dark:hidden')}
          {image(sources.light, 'hidden dark:block')}
        </>
      ) : (
        image(sources.light)
      )}
    </Link>
  );
}
