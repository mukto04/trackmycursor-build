import Link from 'next/link';
import { ArrowUpRight, Check, Download } from 'lucide-react';
import { useLandingContent } from './landing-content';
import { CursorField } from './cursor-field';
import { ProductPreview } from './product-preview';

/**
 * Hero, Swiss-minimal (matches the header): no frame rules. Eyebrow, headline,
 * value prop, a solid primary + soft secondary action, checked reassurances,
 * then the tabbed product preview. Cursor field fills the side margins.
 */
export function Hero() {
  const { heroContent } = useLandingContent();

  return (
    <section aria-labelledby="hero-title" className="relative overflow-clip border-b border-line">
      <CursorField />
      <div className="relative mx-auto max-w-7xl border-x border-line bg-background">
        <div className="relative px-gutter py-14 text-center md:py-20">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-dots mask-fade-center" />
          <div className="relative">
            <p className="inline-flex items-center gap-2 font-display text-small font-semibold tracking-wide text-ink uppercase">
              <span aria-hidden className="size-1.5 bg-primary" />
              {heroContent.eyebrow}
            </p>

            <h1
              id="hero-title"
              className="mx-auto mt-5 max-w-[20ch] text-fluid-hero leading-[1.05] font-extrabold tracking-[-0.02em] text-balance text-ink"
            >
              {heroContent.title}
            </h1>
            <p className="mx-auto mt-6 max-w-[46ch] text-subtitle leading-relaxed text-pretty text-muted-foreground">
              {heroContent.description}
            </p>

            <div className="mx-auto mt-9 flex max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
              <Link
                href={heroContent.primaryCta.href}
                className="group inline-flex h-12 items-center justify-center gap-2 bg-primary px-7 font-display text-body font-semibold text-primary-foreground transition-colors duration-200 hover:bg-mint-hover active:translate-y-px"
              >
                {heroContent.primaryCta.label}
                <ArrowUpRight
                  aria-hidden
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
                />
              </Link>
              <a
                href={heroContent.secondaryCta.href}
                className="inline-flex h-12 items-center justify-center gap-2 bg-ink/[0.06] px-7 font-display text-body font-semibold text-ink transition-colors duration-200 hover:bg-ink/[0.11] active:translate-y-px"
              >
                <Download aria-hidden className="size-4" />
                {heroContent.secondaryCta.label}
              </a>
            </div>

            <ul className="mx-auto mt-7 flex max-w-2xl flex-wrap justify-center gap-x-6 gap-y-2 text-small text-muted-foreground">
              {heroContent.assurances.map((item) => (
                <li key={item} className="inline-flex items-start gap-2 leading-6">
                  <span aria-hidden className="flex h-[1lh] shrink-0 translate-y-px items-center">
                    <Check className="size-4 text-mint-deep" strokeWidth={2.5} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <ProductPreview />
      </div>
    </section>
  );
}
