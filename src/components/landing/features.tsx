"use client";

import { DeferredImage } from "@/components/blocks/deferred-image";
import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { Section } from "@/components/blocks/section";
import { Reveal } from "@/components/blocks/scroll-motion";
import { cn } from "@/lib/utils";
import { staticVariantLoader } from "./static-variant-loader";
import type { Feature, FeatureId } from "./content";
import { useLandingContent } from "./landing-content";

/**
 * Visual per feature. Plain screenshots (991x740, sidebar on the left 172px)
 * sit inside a framed card, top-right anchored. `photo` shots are full scenes
 * (tablet on the mint backdrop, 1800x1440 = 5:4) shown whole in a 5:4 box.
 * `cutout` = transparent device image on a grid pattern (unused now, kept for swaps).
 */
const shots: Record<FeatureId, { src: string; photo?: boolean; cutout?: boolean }> = {
  capture: { src: "/images/features/capture-tablet.webp", photo: true },
  liveView: { src: "/images/features/live-view-tablet.webp", photo: true },
  timeline: { src: "/images/features/timeline-tablet.webp", photo: true },
  activity: { src: "/images/features/activity-tablet.webp", photo: true },
  apps: { src: "/images/features/apps-tablet.webp", photo: true },
  timesheets: { src: "/images/features/timesheets-tablet.webp", photo: true },
  attendance: { src: "/images/features/attendance-tablet.webp", photo: true },
  shifts: { src: "/images/features/shifts-tablet.webp", photo: true },
  leaves: { src: "/images/features/leaves-tablet.webp", photo: true },
  salaryStructure: { src: "/images/features/salary-structure-tablet.webp", photo: true },
  deductionOvertime: { src: "/images/features/deduction-overtime-tablet.webp", photo: true },
  monthlyPayroll: { src: "/images/features/monthly-payroll-tablet.webp", photo: true },
  hourlyPayouts: { src: "/images/features/hourly-payouts-tablet.webp", photo: true },
  awards: { src: "/images/features/awards-tablet.webp", photo: true },
};

/** Panel tones, back to front: white, ink, mint wash, mint. Text on mint is ink.
 * Dark mode: the three back panels become one mint-tinted ramp (7% → 14% → 26%)
 * leading into the mint front panel, instead of black / grey / green jumps. */
const tones = [
  {
    panel: "bg-card text-ink border-line dark:bg-[color-mix(in_oklab,var(--tmc-mint)_7%,var(--tmc-bg))] dark:border-white/10",
    badge: "bg-primary text-ink",
    muted: "text-muted-foreground",
    chip: "border-line",
    check: "text-mint-deep",
  },
  {
    panel: "bg-ink text-white border-ink dark:bg-[color-mix(in_oklab,var(--tmc-mint)_14%,var(--tmc-bg))] dark:border-white/10",
    badge: "bg-primary text-ink",
    muted: "text-white/70",
    chip: "border-white/20",
    check: "text-primary",
  },
  {
    panel: "bg-mint-wash text-ink border-line dark:bg-[color-mix(in_oklab,var(--tmc-mint)_26%,var(--tmc-bg))] dark:border-white/10",
    badge: "bg-ink text-primary",
    muted: "text-ink/70",
    chip: "border-ink/15",
    check: "text-mint-deep",
  },
  {
    panel: "bg-primary text-ink border-primary",
    badge: "bg-ink text-primary",
    muted: "text-ink/75",
    chip: "border-ink/20",
    check: "text-ink",
  },
] as const;

/** How far each panel sits right of the one beneath it (the visible overlap strip). */
const STACK_OFFSET_REM = 1.4;

/** Scroll distance (svh) per panel hand-off, and the share of it spent moving. */
const SEGMENT_SVH = 80;
const MOVE_SHARE = 0.55;
/** Extra pinned scroll (svh) after the last panel lands, so it rests before the pin releases. */
const TAIL_SVH = 45;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const pad = (n: number) => String(n + 1).padStart(2, "0");

/**
 * Features: oversized title, then (desktop) a pinned, full-width stage.
 * Scrolling slides the next feature panel in from the right over the previous
 * one, each a step further right, so earlier panels stay visible as an
 * overlapping pile. Phones get a plain list of the same content.
 */
export function Features() {
  const { features, featuresContent } = useLandingContent();
  // Title: first two words ink, the rest deep mint.
  const titleWords = featuresContent.title.split(/\s+/);
  const titleLead = titleWords.slice(0, 2).join(" ");
  const titleTail = titleWords.slice(2).join(" ");

  return (
    <Section
      id="features"
      labelledBy="features-title"
      // Soft top edge: page white fades into the band over ~10rem, no hard line.
      className="bg-[linear-gradient(to_bottom,var(--tmc-bg),var(--tmc-band)_10rem)]"
      frameClassName="max-w-none"
    >
      <header className="mx-auto flex max-w-4xl flex-col items-center px-gutter pt-section pb-12 text-center md:pb-16">
        <Reveal
          as="p"
          className="max-w-[44ch] font-display text-subtitle leading-snug font-semibold text-pretty text-ink/70"
        >
          {featuresContent.description}
        </Reveal>
        <h2
          id="features-title"
          className="mt-3 font-display text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance text-ink"
        >
          {titleLead} <span className="text-mint-deep">{titleTail}</span>
        </h2>
      </header>

      <FeatureStack features={features} />

      {/* Mobile & >1200px (<1440px): horizontal scroll cards; Tablet: one card per row, full navbar width (bigger screenshots); 1024-1200px: 2x2 grid. */}
      <ul className="flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto px-gutter pb-section [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:max-[1201px]:mx-auto sm:max-[1201px]:grid lg:max-[1201px]:max-w-6xl lg:max-[1201px]:grid-cols-2 sm:max-[1201px]:gap-5 sm:max-[1201px]:overflow-visible min-[1440px]:hidden">
        {features.map((feature, i) => (
          <li
            key={feature.id}
            className={cn(
              "w-[90vw] max-w-[28rem] shrink-0 snap-start overflow-hidden rounded-box border sm:max-[1201px]:w-auto sm:max-[1201px]:max-w-none md:max-[1201px]:w-auto min-[1201px]:w-[30rem] min-[1201px]:max-w-none",
              tones[i % tones.length].panel,
            )}
          >
            <PanelBody feature={feature} index={i} compact />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function FeatureStack({ features }: { features: Feature[] }) {
  const count = features.length;
  const trackRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const desktopMq = window.matchMedia("(min-width: 1440px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cleanup: (() => void) | undefined;

    const sync = () => {
      cleanup?.();
      cleanup = undefined;
      if (!desktopMq.matches) return;

      const geo = { top: 0, trackY: 0, range: 1 };
      let frame = 0;

      const measure = () => {
        const track = trackRef.current;
        const sticky = stickyRef.current;
        if (!track || !sticky) return;
        geo.top = parseFloat(getComputedStyle(sticky).top) || 0;
        geo.trackY = track.getBoundingClientRect().top + window.scrollY;
        const tail = (TAIL_SVH / 100) * window.innerHeight;
        geo.range = Math.max(1, track.offsetHeight - sticky.offsetHeight - tail);
      };

      const render = () => {
        frame = 0;
        const t =
          clamp01((window.scrollY + geo.top - geo.trackY) / geo.range) *
          (count - 1);
        const hold = (1 - MOVE_SHARE) / 2;
        panelRefs.current.forEach((el, i) => {
          if (!el || i === 0) return;
          const local = t - (i - 1);
          const move = reduce.matches
            ? local >= 0.5
              ? 1
              : 0
            : smoothstep(clamp01((local - hold) / MOVE_SHARE));
          el.style.transform = `translate3d(${((1 - move) * 100).toFixed(3)}%, 0, 0)`;
        });
      };

      const kick = () => {
        if (!frame) frame = requestAnimationFrame(render);
      };
      const onResize = () => {
        measure();
        render();
      };

      onResize();
      const ro = new ResizeObserver(onResize);
      if (trackRef.current) ro.observe(trackRef.current);
      window.addEventListener("scroll", kick, { passive: true });
      window.addEventListener("resize", onResize);
      cleanup = () => {
        cancelAnimationFrame(frame);
        ro.disconnect();
        window.removeEventListener("scroll", kick);
        window.removeEventListener("resize", onResize);
      };
    };

    sync();
    desktopMq.addEventListener("change", sync);
    return () => {
      cleanup?.();
      desktopMq.removeEventListener("change", sync);
    };
  }, [count]);

  return (
    // No padding on the track itself: padding would shrink the sticky's room and
    // release the pin before the last panel lands. Spacing goes on the wrapper.
    <div className="hidden pb-section min-[1440px]:block">
      <div
        ref={trackRef}
        style={{
          height: `calc(${count - 1} * ${SEGMENT_SVH}svh + ${TAIL_SVH}svh + 100svh)`,
        }}
      >
        <div
          ref={stickyRef}
          className="sticky top-[5.5rem] h-[min(calc(100svh-7rem),46rem)] px-gutter"
        >
          {/* Full-width stage. Clipping lives here, inside the gutter, so panels
              waiting off to the right never peek through the side padding. */}
          <div className="relative size-full overflow-hidden">
            {features.map((feature, i) => {
              const tone = tones[i % tones.length];
              return (
                <div
                  key={feature.id}
                  ref={(el) => {
                    panelRefs.current[i] = el;
                  }}
                  className={cn(
                    "absolute inset-y-0 right-0 overflow-hidden rounded-box border will-change-transform",
                    tone.panel,
                  )}
                  style={{
                    // Each panel starts a step further right, so the ones behind
                    // stay visible as an overlapping pile on the left.
                    left: `${i * STACK_OFFSET_REM}rem`,
                    zIndex: i + 1,
                    transform: i === 0 ? undefined : "translate3d(100%, 0, 0)",
                  }}
                >
                  <PanelBody feature={feature} index={i} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Pattern behind a transparent device cut-out: 1px ink grid (32px cells),
 * a few solid ink-tint cells for rhythm, faded out toward the edges.
 */
function CutoutBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_80%)]"
    >
      <div className="absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_oklab,var(--tmc-ink)_14%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--tmc-ink)_14%,transparent)_1px,transparent_1px)] bg-[size:32px_32px] bg-[position:-1px_-1px]" />
      {[
        [3, 2],
        [14, 3],
        [5, 9],
        [16, 10],
        [10, 1],
      ].map(([col, row]) => (
        <span
          key={`${col}-${row}`}
          className="absolute size-8 bg-ink/10"
          style={{ left: col * 32 - 1, top: row * 32 - 1 }}
        />
      ))}
    </div>
  );
}

/** Panel content: product shot + title, description and facts. */
function PanelBody({ feature, index, compact = false }: { feature: Feature; index: number; compact?: boolean }) {
  const tone = tones[index % tones.length];
  const shot = shots[feature.id];
  const shotPosition = shot.photo ? "object-center" : "object-[100%_0]";
  if (compact) {
    return (
      <article className="flex h-full flex-col">
        <div
          className={cn(
            "relative aspect-[5/4] w-full shrink-0 overflow-hidden",
            !shot.cutout && "border-b border-ink/10 bg-card",
          )}
        >
          {shot.cutout ? (
            <>
              <CutoutBackdrop />
              <div className="absolute inset-[8%]">
                <DeferredImage
                  src={shot.src}
                  alt=""
                  fill
                  loader={staticVariantLoader}
                  sizes="(min-width: 1024px) 480px, 90vw"
                  className="object-contain drop-shadow-[0_16px_16px_rgb(23_40_31/0.25)]"
                />
              </div>
            </>
          ) : (
            <DeferredImage
              src={shot.src}
              alt=""
              fill
              loader={staticVariantLoader}
              sizes="(min-width: 1024px) 480px, 90vw"
              className={cn("object-cover", shotPosition)}
            />
          )}
        </div>

        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <span
            className={cn(
              "self-start rounded-box px-3 py-1 font-display text-small font-bold tabular-nums",
              tone.badge,
            )}
          >
            {pad(index)}
          </span>
          <h3 className="mt-4 font-display text-fluid-card leading-[1.08] font-extrabold tracking-[-0.02em]">
            {feature.title}
          </h3>
          <p className={cn("mt-3 text-body leading-relaxed text-pretty", tone.muted)}>
            {feature.description}
          </p>
          <ul className="mt-auto flex flex-wrap gap-2 pt-5">
            {feature.facts.map((fact) => (
              <li
                key={fact}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-box border px-3 py-1 text-caption font-semibold",
                  tone.chip,
                )}
              >
                <Check aria-hidden className={cn("size-4", tone.check)} strokeWidth={2.5} />
                {fact}
              </li>
            ))}
          </ul>
        </div>
      </article>
    );
  }
  return (
    <article
      className={cn(
        "grid h-full items-center",
        // Photo: two equal columns, image flush to the panel edges, padding only on the text side.
        shot.photo
          ? "lg:grid-cols-2"
          : "gap-8 p-6 md:p-10 lg:grid-cols-[1.2fr_1fr] lg:gap-14 lg:py-10 lg:pe-14",
      )}
    >
      {shot.photo ? (
        // Inset photo. Left padding (4rem) is wider than the stack offset (3.5rem),
        // so the strip of this panel left visible under the next one shows only
        // the panel tone, never a sliver of the photo.
        <div className="p-6 md:p-10 lg:py-10 lg:ps-16 lg:pe-0">
          <div
            className={cn(
              "relative aspect-[5/4] w-full overflow-hidden rounded-box border",
              shot.cutout ? "border-ink/15" : "border-ink/10 bg-card",
            )}
          >
            {shot.cutout ? (
              <>
                <CutoutBackdrop />
                <div className="absolute inset-[8%]">
                  <DeferredImage
                    src={shot.src}
                    alt=""
                    fill
                    loader={staticVariantLoader}
                    sizes="(min-width: 1024px) 40vw, 90vw"
                    className="object-contain drop-shadow-[0_24px_24px_rgb(23_40_31/0.25)]"
                  />
                </div>
              </>
            ) : (
              <DeferredImage
                src={shot.src}
                alt=""
                fill
                loader={staticVariantLoader}
                sizes="(min-width: 1024px) 45vw, 100vw"
                className={cn("object-cover", shotPosition)}
              />
            )}
          </div>
        </div>
      ) : (
        // Shot sits inside a soft frame so every panel tone reads the same.
        <div className="relative aspect-[4/3] overflow-hidden rounded-box bg-ink/[0.06] p-3 lg:aspect-auto lg:h-full lg:max-h-[32rem] lg:p-4">
          <div className="relative size-full overflow-hidden rounded-box border border-ink/10 bg-card">
            <DeferredImage
              src={shot.src}
              alt=""
              fill
              loader={staticVariantLoader}
              sizes="(min-width: 1024px) 40vw, 100vw"
              className={cn("object-cover", shotPosition)}
            />
          </div>
        </div>
      )}

      <div className={cn(shot.photo && "p-6 md:p-10 lg:px-14")}>
        <span
          className={cn(
            "inline-block -rotate-3 rounded-box px-3 py-1 font-display text-small font-bold tabular-nums min-[1440px]:px-3.5 min-[1440px]:py-1.5 min-[1440px]:text-subtitle",
            tone.badge,
          )}
        >
          {pad(index)}
        </span>
        <h3 className="mt-5 max-w-[14ch] font-display text-fluid-card leading-[1.04] font-extrabold tracking-[-0.02em] min-[1440px]:text-fluid-xl">
          {feature.title}
        </h3>
        <p
          className={cn(
            "mt-4 max-w-[44ch] text-subtitle leading-relaxed text-pretty min-[1440px]:text-[1.25rem]",
            tone.muted,
          )}
        >
          {feature.description}
        </p>
        <ul className="mt-6 flex flex-wrap gap-2 min-[1440px]:gap-2.5">
          {feature.facts.map((fact) => (
            <li
              key={fact}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-box border px-3.5 py-1.5 text-small font-semibold min-[1440px]:gap-2 min-[1440px]:px-4 min-[1440px]:py-2 min-[1440px]:text-subtitle",
                tone.chip,
              )}
            >
              <Check
                aria-hidden
                className={cn("size-4 min-[1440px]:size-4.5", tone.check)}
                strokeWidth={2.5}
              />
              {fact}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
