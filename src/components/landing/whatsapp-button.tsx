'use client';

import { MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { supportLinks } from './content';
import { useLandingContent } from './landing-content';

/**
 * Fixed support shortcut. Icon-only on phones, label from `sm` up.
 * Hides (fade + slide down) while the page footer is on screen, where it would
 * cover footer links; the footer carries its own WhatsApp link.
 */
export function WhatsAppButton() {
  const { whatsappButton } = useLandingContent();
  const [hidden, setHidden] = useState(false);
  // True while a dark (ink) section sits behind the button: then it turns mint to stay visible.
  const [onDark, setOnDark] = useState(false);
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    // Scroll-driven check (works with Lenis, which drives native window scroll).
    // The footer is re-queried each time so a remount (language/theme switch)
    // never leaves us watching a detached node.
    let frame = 0;
    const check = () => {
      frame = 0;
      setOnDark(isDarkBehind(ref.current));
      const footer = document.querySelector<HTMLElement>('[data-site-footer]');
      if (!footer) return setHidden(false);
      // Hide once the footer's ink slab reaches the button's row (bottom ~5rem).
      const slabTop = (footer.firstElementChild ?? footer).getBoundingClientRect().top;
      setHidden(slabTop < window.innerHeight - 80);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <a
      ref={ref}
      href={supportLinks.whatsapp}
      target="_blank"
      rel="noreferrer"
      aria-label={whatsappButton.label}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className={cn(
        'fixed end-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex size-12 items-center justify-center gap-2 rounded-box border font-display text-small font-semibold transition-[background-color,border-color,color,opacity,translate] duration-300 sm:w-auto sm:px-4 motion-reduce:transition-none',
        onDark
          ? 'on-accent border-primary bg-primary text-ink hover:bg-mint-hover'
          : 'surface-ink border-ink bg-ink text-white hover:bg-ink/85',
        hidden && 'pointer-events-none translate-y-4 opacity-0',
      )}
    >
      <MessageCircle aria-hidden className="size-5" />
      <span aria-hidden className="hidden sm:inline">
        {whatsappButton.short}
      </span>
    </a>
  );
}

let probe: CanvasRenderingContext2D | null = null;

/** Any CSS colour (rgb, oklab, color(), color-mix result) → [r, g, b, a] in 0-255. */
function toRgba(color: string): [number, number, number, number] {
  probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', {
    willReadFrequently: true,
  });
  if (!probe) return [255, 255, 255, 0];
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a];
}

/** Is the first painted background under the button's centre dark? (Button itself is skipped.) */
function isDarkBehind(button: HTMLElement | null) {
  if (!button) return false;
  const rect = button.getBoundingClientRect();
  const stack = document.elementsFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  for (const el of stack) {
    if (button.contains(el)) continue;
    for (let node: Element | null = el; node; node = node.parentElement) {
      const [r, g, b, a] = toRgba(getComputedStyle(node).backgroundColor);
      if (a < 128) continue; // transparent / faint glass: look further down
      // Relative luminance (sRGB approx.): ink sections sit far below 0.25.
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.25;
    }
    return false;
  }
  return false;
}
