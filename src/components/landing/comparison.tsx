import { Check, Minus } from 'lucide-react';
import { Section } from '@/components/blocks/section';
import { SectionHeader } from '@/components/blocks/section-header';
import { useLandingContent } from './landing-content';

/**
 * Two-column comparison as an ARIA table. Desktop: topic | them | us.
 * Mobile: topic spans the row, the two answers sit side by side under it.
 * The TrackMyCursor column is tinted mint-wash top to bottom.
 */
export function Comparison() {
  const { comparisonContent, comparisonRows } = useLandingContent();
  const rowClass = 'grid grid-cols-2 md:grid-cols-[minmax(9rem,14rem)_1fr_1fr]';

  return (
    <Section id="comparison" labelledBy="comparison-title">
      <SectionHeader
        id="comparison-title"
        title={comparisonContent.title}
        description={comparisonContent.description}
      />

      <div role="table" aria-labelledby="comparison-title">
        <div role="rowgroup">
          <div role="row" className={`${rowClass} border-b border-line`}>
            <span role="columnheader" className="hidden md:block">
              <span className="sr-only">{comparisonContent.topicLabel}</span>
            </span>
            <span
              role="columnheader"
              className="px-gutter py-4 font-display text-small font-semibold text-muted-foreground md:border-s md:border-line"
            >
              {comparisonContent.themLabel}
            </span>
            <span
              role="columnheader"
              translate="no"
              className="border-s border-line bg-mint-wash px-gutter py-4 font-display text-small font-semibold text-ink"
            >
              {comparisonContent.usLabel}
            </span>
          </div>
        </div>

        <div role="rowgroup">
          {comparisonRows.map((row) => (
            <div key={row.topic} role="row" className={`${rowClass} border-b border-line last:border-b-0`}>
              <span
                role="rowheader"
                className="col-span-2 px-gutter pt-5 font-display text-small leading-relaxed font-semibold text-ink md:col-span-1 md:py-5"
              >
                {row.topic}
              </span>
              <span
                role="cell"
                className="flex gap-2.5 px-gutter pt-2 pb-5 text-small leading-relaxed text-muted-foreground md:border-s md:border-line md:py-5"
              >
                <span aria-hidden className="flex h-[1lh] shrink-0 translate-y-px items-center">
                  <Minus className="size-4" />
                </span>
                {row.them}
              </span>
              <span
                role="cell"
                className="flex gap-2.5 border-s border-line bg-mint-wash px-gutter pt-2 pb-5 text-small leading-relaxed font-medium text-ink md:py-5"
              >
                <span aria-hidden className="flex h-[1lh] shrink-0 translate-y-px items-center">
                  <Check className="size-4 text-mint-deep" strokeWidth={2.25} />
                </span>
                {row.us}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}
