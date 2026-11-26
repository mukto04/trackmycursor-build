import { Reveal } from '@/components/blocks/scroll-motion';
import { testimonials, testimonialsArePlaceholders } from './content';
import { useLandingContent } from './landing-content';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/**
 * Testimonials as a chat thread:
 * - Start side: a big uppercase title, sticky on desktop while the thread scrolls.
 * - End side: per testimonial, the headline is a tinted "prompt" pill on the
 *   start edge; the quote answers in a bubble offset to the end edge, with a
 *   round initials avatar overlapping its corner, and name + role inside.
 * Bubbles pop in on scroll (pill first, reply just after).
 * Placeholder data renders in development only: never ship invented quotes.
 */
export function Testimonials() {
  const { testimonialsContent } = useLandingContent();
  const items = testimonials;

  if (items.length === 0 || (testimonialsArePlaceholders && process.env.NODE_ENV === 'production')) return null;

  return (
    <section aria-labelledby="testimonials-title" className="px-gutter py-section">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_1.45fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          {testimonialsArePlaceholders && (
            <p className="mb-4 inline-block rounded-box bg-ink px-3 py-1 font-display text-caption font-semibold text-white">
              Placeholder quotes (dev only)
            </p>
          )}
          <h2
            id="testimonials-title"
            className="max-w-[12ch] font-display text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance text-ink"
          >
            {testimonialsContent.title}
          </h2>
        </div>

        <ul className="flex flex-col gap-10 md:gap-12">
          {items.map((t, i) => (
            <li key={i}>
              <figure className="m-0 flex flex-col gap-3">
                {/* Prompt pill: the headline */}
                <Reveal
                  as="p"
                  className="max-w-[88%] self-start rounded-box rounded-es-box border border-primary/40 bg-mint-wash px-6 py-4 font-display text-subtitle leading-snug font-semibold text-pretty text-ink md:px-8"
                >
                  {t.headline}
                </Reveal>

                {/* Reply bubble: the quote, avatar on its end corner */}
                <Reveal delay={160} className="relative me-7 max-w-[92%] self-end md:me-9">
                  <blockquote className="m-0 rounded-box rounded-ee-box border border-line bg-card px-6 pt-5 pb-6 md:px-9 md:pt-7 md:pb-8">
                    <p className="text-body leading-relaxed text-pretty text-ink/80 md:text-subtitle">{t.quote}</p>
                    <figcaption className="mt-4 text-small">
                      <span className="font-display font-bold text-ink">{t.name}</span>
                      <span className="text-muted-foreground"> · {t.role}</span>
                    </figcaption>
                  </blockquote>
                  <span
                    aria-hidden
                    className="on-accent absolute -end-7 bottom-3 grid size-14 place-items-center rounded-box bg-primary font-display text-subtitle font-bold text-ink ring-4 ring-background md:-end-9 md:size-[4.5rem] md:text-fluid-lg"
                  >
                    {initials(t.name)}
                  </span>
                </Reveal>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
