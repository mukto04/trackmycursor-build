import { ArrowUpRight, Plus } from 'lucide-react';
import { Section } from '@/components/blocks/section';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/shadcn/accordion';
import { supportLinks } from './content';
import { useLandingContent } from './landing-content';

/**
 * Sidebar title + shadcn Accordion (Radix). Items open independently and
 * animate height open/close; reduced-motion users get an instant toggle.
 */
export function Faq() {
  const { faqContent, faqs, common } = useLandingContent();

  return (
    <Section id="faq" labelledBy="faq-title">
      <div className="grid lg:grid-cols-[minmax(0,24rem)_1fr]">
        <div className="border-b border-line bg-muted/50 lg:border-e lg:border-b-0">
          <div className="px-gutter pt-section pb-10 lg:sticky lg:top-16 lg:pb-section">
            <h2 id="faq-title" className="text-fluid-xl leading-[1.1] font-extrabold text-balance text-ink">
              {faqContent.title}
            </h2>
            <p className="mt-4 text-subtitle leading-relaxed text-muted-foreground">{faqContent.description}</p>
            <a
              href={supportLinks.whatsapp}
              target="_blank"
              rel="noreferrer"
              className="on-accent group/cta mt-6 inline-flex min-h-11 items-center gap-2 rounded-box bg-primary px-4 font-display text-body font-semibold text-ink transition-colors duration-150 hover:bg-mint-hover"
            >
              {faqContent.supportLabel}
              <ArrowUpRight
                aria-hidden
                className="size-4 transition-transform duration-150 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover/cta:-translate-x-0.5"
              />
              <span className="sr-only">{common.opensNewTab}</span>
            </a>
          </div>
        </div>

        <Accordion type="multiple" defaultValue={['faq-0']}>
          {faqs.map((faq, i) => (
            <AccordionItem
              key={i}
              value={`faq-${i}`}
              className="group relative border-b border-line transition-colors duration-200 last:border-b-0 data-[state=open]:bg-muted/40 lg:last:border-b motion-reduce:transition-none"
            >
              <span
                aria-hidden
                className="absolute inset-y-0 start-0 w-0.5 bg-transparent transition-colors duration-200 group-data-[state=open]:bg-primary"
              />
              <AccordionTrigger className="min-h-14 cursor-pointer text-start items-center gap-4 rounded-none px-gutter py-5 font-display text-subtitle font-semibold text-ink transition-colors duration-150 hover:bg-muted hover:no-underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&>svg.lucide-chevron-down]:hidden">
                <span
                  aria-hidden
                  className="w-6 shrink-0 text-small font-medium text-muted-foreground tabular-nums transition-colors duration-200 group-data-[state=open]:text-mint-deep"
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flex-1">{faq.q}</span>
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-box border border-line bg-card text-ink transition-colors duration-200 group-data-[state=open]:border-primary group-data-[state=open]:bg-primary group-data-[state=open]:text-primary-foreground"
                >
                  <Plus className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-45 motion-reduce:transition-none" />
                </span>
              </AccordionTrigger>
              <AccordionContent className="max-w-[65ch] pe-gutter pb-6 ps-[calc(var(--spacing-gutter)+2.5rem)] text-body leading-relaxed text-pretty text-muted-foreground">
                {faq.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </Section>
  );
}
