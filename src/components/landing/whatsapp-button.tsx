'use client';

import { MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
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

  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([entry]) => setHidden(entry.isIntersecting));
    io.observe(footer);
    return () => io.disconnect();
  }, []);

  return (
    <a
      href={supportLinks.whatsapp}
      target="_blank"
      rel="noreferrer"
      aria-label={whatsappButton.label}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className={cn(
        'surface-ink fixed end-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex size-12 items-center justify-center gap-2 rounded-box border border-ink bg-ink font-display text-small font-semibold text-white transition-[background-color,opacity,translate] duration-300 hover:bg-ink/85 sm:w-auto sm:px-4 motion-reduce:transition-none',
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
