"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { Section } from "@/components/blocks/section";
import { Reveal } from "@/components/blocks/scroll-motion";
import { cn } from "@/lib/utils";
import type { Feature, FeatureId } from "./content";
import { useLandingContent } from "./landing-content";

/** Product screenshots (991x740, sidebar on the left 172px) per feature. */
const shots: Record<FeatureId, string> = {
  capture: "/images/features/capture.png",
  activity: "/images/features/activity.png",
  apps: "/images/features/apps.png",
  timesheets: "/images/features/timesheets.png",
};

/** Panel tones, back to front: white, ink, mint wash, mint. Text on mint is ink. */
const tones = [
  {
    panel: "bg-card text-ink border-line",
    badge: "bg-primary text-ink",
    muted: "text-muted-foreground",
    chip: "border-line",
    check: "text-mint-deep",
  },
  {
    panel: "bg-ink text-white border-ink",
    badge: "bg-primary text-ink",
    muted: "text-white/70",
    chip: "border-white/20",
    check: "text-primary",
  },
  {
    panel: "bg-mint-wash text-ink border-line",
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
const STACK_OFFSET_REM = 3.5;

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
      className="bg-[linear-gradient(to_bottom,var(--color-background),var(--color-band)_10rem)]"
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

      {/* Phones / tablets: the same panels as a plain list. */}
      <ul className="grid gap-3 px-gutter pb-section lg:hidden">
        {features.map((feature, i) => (
          <li
            key={feature.id}
            className={cn(
              "overflow-hidden rounded-box border",
              tones[i % tones.length].panel,
            )}
          >
            <PanelBody feature={feature} index={i} />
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
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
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
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", onResize);
    };
  }, [count]);

  return (
    // No padding on the track itself: padding would shrink the sticky's room and
    // release the pin before the last panel lands. Spacing goes on the wrapper.
    <div className="hidden pb-section lg:block">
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

/** Panel content: product shot + title, description and facts. */
function PanelBody({ feature, index }: { feature: Feature; index: number }) {
  const tone = tones[index % tones.length];
  return (
    <article className="grid h-full items-center gap-8 p-6 md:p-10 lg:grid-cols-[1.2fr_1fr] lg:gap-14 lg:py-10 lg:pe-14">
      {/* Shot sits inside a soft frame so every panel tone reads the same. */}
      <div className="relative aspect-[4/3] overflow-hidden rounded-box bg-ink/[0.06] p-3 lg:aspect-auto lg:h-full lg:max-h-[32rem] lg:p-4">
        <div className="relative size-full overflow-hidden rounded-box border border-ink/10 bg-card">
        <Image
          src={shots[feature.id]}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 1024px) 40vw, 100vw"
          className="object-cover object-[100%_0]"
        />
        </div>
      </div>

      <div>
        <span
          className={cn(
            "inline-block -rotate-3 rounded-box px-3 py-1 font-display text-small font-bold tabular-nums",
            tone.badge,
          )}
        >
          {pad(index)}
        </span>
        <h3 className="mt-5 max-w-[14ch] font-display text-fluid-card leading-[1.02] font-extrabold tracking-[-0.02em]">
          {feature.title}
        </h3>
        <p
          className={cn(
            "mt-4 max-w-[44ch] text-subtitle leading-relaxed text-pretty",
            tone.muted,
          )}
        >
          {feature.description}
        </p>
        <ul className="mt-6 flex flex-wrap gap-2">
          {feature.facts.map((fact) => (
            <li
              key={fact}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-box border px-3.5 py-1.5 text-small font-semibold",
                tone.chip,
              )}
            >
              <Check
                aria-hidden
                className={cn("size-4", tone.check)}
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
