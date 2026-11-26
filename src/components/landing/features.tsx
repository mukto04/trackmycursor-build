import { Check } from 'lucide-react';
import { Section } from '@/components/blocks/section';
import { SectionHeader } from '@/components/blocks/section-header';
import { cn } from '@/lib/utils';
import type { FeatureId } from './content';
import { useLandingContent } from './landing-content';
import { FeatureArt } from './feature-art';

/** Bento spans on the 5-column desktop grid: wide/narrow, then narrow/wide. */
const spans: Record<FeatureId, string> = {
  capture: 'lg:col-span-3',
  activity: 'lg:col-span-2',
  apps: 'lg:col-span-2',
  timesheets: 'lg:col-span-3',
};

/**
 * Features as a clean bento grid: separate square cards on a gap, each with
 * a flush illustration panel (soft dot pattern, split by one rule) above the
 * title, copy and two short facts.
 */
export function Features() {
  const { features, featuresContent } = useLandingContent();

  return (
    <Section id="features" labelledBy="features-title">
      <SectionHeader
        id="features-title"
        title={featuresContent.title}
        description={featuresContent.description}
        ruled={false}
      />

      <ul className="grid gap-4 px-gutter pb-section md:grid-cols-2 lg:grid-cols-5">
        {features.map((feature) => (
          <li
            key={feature.id}
            className={cn(
              'flex flex-col border border-line bg-card transition-colors duration-200 hover:border-ink/25',
              spans[feature.id],
            )}
          >
            <div
              aria-hidden
              className="relative grid h-56 place-items-center overflow-hidden border-b border-line bg-background px-6 select-none"
            >
              <div className="pointer-events-none absolute inset-0 bg-dots opacity-70" />
              <div className="relative flex w-full justify-center">
                <FeatureArt id={feature.id} />
              </div>
            </div>

            <div className="flex flex-1 flex-col px-6 pt-6 pb-6">
              <h3 className="text-subtitle leading-tight font-bold text-ink">{feature.title}</h3>
              <p className="mt-2 max-w-[48ch] text-body leading-relaxed text-pretty text-muted-foreground">
                {feature.description}
              </p>
              <ul className="mt-auto flex flex-wrap gap-x-6 gap-y-2 pt-5">
                {feature.facts.map((fact) => (
                  <li key={fact} className="inline-flex items-start gap-2 text-small font-medium text-ink">
                    <span aria-hidden className="flex h-[1lh] shrink-0 translate-y-px items-center">
                      <Check className="size-4 text-mint-deep" strokeWidth={2.5} />
                    </span>
                    {fact}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
