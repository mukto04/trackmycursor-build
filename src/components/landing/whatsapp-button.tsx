import { MessageCircle } from 'lucide-react';
import { supportLinks } from './content';
import { useLandingContent } from './landing-content';

/** Fixed support shortcut. Icon-only on phones, label from `sm` up. */
export function WhatsAppButton() {
  const { whatsappButton } = useLandingContent();

  return (
    <a
      href={supportLinks.whatsapp}
      target="_blank"
      rel="noreferrer"
      aria-label={whatsappButton.label}
      className="surface-ink fixed end-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex size-12 items-center justify-center gap-2 rounded-box border border-ink bg-ink font-display text-small font-semibold text-white transition-colors duration-150 hover:bg-ink/85 sm:w-auto sm:px-4"
    >
      <MessageCircle aria-hidden className="size-5" />
      <span aria-hidden className="hidden sm:inline">
        {whatsappButton.short}
      </span>
    </a>
  );
}
