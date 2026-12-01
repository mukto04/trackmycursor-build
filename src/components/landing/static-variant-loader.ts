import type { ImageLoader } from 'next/image';

/** Widths pre-generated next to each source file as `<name>-<w>.webp`; the source itself is 1800px. */
const VARIANTS = [640, 1080] as const;

/**
 * `next/image` loader for pre-sized static WebPs. Gives the browser a real
 * `srcset` without the image optimizer (not available on the Cloudflare/vinext
 * build): for each requested width it returns the smallest variant that covers
 * it, falling back to the full-size original.
 *
 * To add an image: export `<name>.webp` at 1800px plus `<name>-640.webp` and
 * `<name>-1080.webp` (same aspect ratio).
 */
export const staticVariantLoader: ImageLoader = ({ src, width }) => {
  const fit = VARIANTS.find((w) => w >= width);
  return fit ? src.replace(/\.webp$/, `-${fit}.webp`) : src;
};
