"use client";

import { getClientAttributionPayload, trackMetaBrowserEvent } from '@/lib/meta-client';
import React, { useState, useEffect } from "react";
import { ArrowUpRight, Check, MessageCircle, Minus, Plus } from "lucide-react";
import { useBrandPrefs } from "@/components/blocks/brand-root";
import { supportLinks } from "@/components/landing/content";
import { useLandingContent } from "@/components/landing/landing-content";
import { format, plural } from "@/i18n/messages";
import { interpolate } from "@/i18n/interpolate";
import { cn } from "@/lib/utils";

const fieldClass =
  "h-12 w-full rounded-box border border-line bg-card px-4 text-body text-ink placeholder:text-muted-foreground/80 transition-colors duration-150 hover:border-ink/40 focus-visible:border-ink";
const labelClass = "font-display text-small font-semibold text-ink";

export function PricingForm() {
  const { locale } = useBrandPrefs();
  const { pricing: t, formatPrice, common } = useLandingContent();
  const [employees, setEmployees] = useState(10);
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [pricePerSeat, setPricePerSeat] = useState(1);
  const [checkoutMode, setCheckoutMode] = useState<"trial" | "direct">("trial");
  const [trialSubmitted, setTrialSubmitted] = useState<{
    companyName: string;
    email: string;
    whatsappNumber: string;
    seats: number;
    message: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/pricing")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.seatPriceDollars) {
          setPricePerSeat(data.seatPriceDollars);
        }
      })
      .catch(() => {});

    if (typeof window !== "undefined") {
      const hash = window.location.hash.toLowerCase();
      const search = window.location.search.toLowerCase();
      if (hash.includes("direct") || search.includes("mode=direct")) {
        setCheckoutMode("direct");
      } else if (hash.includes("trial") || search.includes("mode=trial")) {
        setCheckoutMode("trial");
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (checkoutMode === "trial") {
        const response = await fetch("/api/trials/request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            companyName,
            adminEmail: email,
            whatsappNumber,
            seatCount: employees,
          }),
        });
        const data = (await response.json()) as {
          success?: boolean;
          message?: string;
          error?: string;
        };

        if (response.ok && data.success) {
          setTrialSubmitted({
            companyName,
            email,
            whatsappNumber,
            seats: employees,
            message: data.message || "Trial request submitted successfully!",
          });
        } else {
          alert(data.error || t.errorTrial);
        }
        setIsLoading(false);
      } else {
        const response = await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employees,
            companyName,
            email,
            whatsappNumber,
            isTrial: false,
            attribution: getClientAttributionPayload(),
          }),
        });
        const data = (await response.json()) as {
          url?: string;
          error?: string;
          meta?: { eventId: string; value: number; currency: string; numItems: number } | null;
        };

        if (response.ok && data.url) {
          if (data.meta) {
            trackMetaBrowserEvent('InitiateCheckout', {
              value: data.meta.value,
              currency: data.meta.currency,
              num_items: data.meta.numItems,
              content_type: 'product',
            }, data.meta.eventId);
          }
          window.location.href = data.url; // Redirect to Stripe Checkout
        } else {
          alert(data.error || t.errorCheckout);
          setIsLoading(false);
        }
      }
    } catch {
      alert(t.errorNetwork);
      setIsLoading(false);
    }
  };

  const calculatedTotal = Math.max(1, employees) * pricePerSeat;
  const totalPriceFormatted = formatPrice(calculatedTotal);
  const seatsLabel = (count: number) => plural(locale, t.seats, count);

  const modes = [
    {
      id: "trial" as const,
      title: t.trialTitle,
      subtitle: t.trialSubtitle,
    },
    { id: "direct" as const, title: t.directTitle, subtitle: t.directSubtitle },
  ];

  return (
    <div>
      <header className="mx-auto flex max-w-4xl flex-col items-center px-gutter pt-section text-center">
        <h2
          id="pricing-title"
          className="font-display text-fluid-section leading-[1.08] font-bold tracking-[-0.02em] text-balance text-ink"
        >
          {/* First word ink, the rest deep mint (same treatment as the sections above). */}
          {t.title.split(" ")[0]}{" "}
          <span className="text-mint-deep">{t.title.split(" ").slice(1).join(" ")}</span>
        </h2>
        <p className="mt-6 max-w-[48ch] text-subtitle leading-relaxed text-pretty text-muted-foreground">
          {t.description}{" "}
          <span className="font-semibold text-ink">
            {format(t.descriptionPrice, { price: formatPrice(pricePerSeat) })}
          </span>
        </p>
      </header>

      <div className="mx-auto mt-12 grid max-w-6xl gap-4 px-2 pb-section sm:px-gutter md:mt-16 md:grid-cols-[minmax(0,1.2fr)_minmax(0,19rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        {/* Configurator + form */}
        <div className="rounded-box border border-line bg-card p-6 sm:p-10 md:max-lg:p-7">
          <div
            role="group"
            aria-label={t.planType}
            className="grid grid-cols-2 gap-1 rounded-box bg-mint-wash p-1.5"
          >
            {modes.map((mode) => {
              const active = checkoutMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCheckoutMode(mode.id)}
                  className={cn(
                    "flex min-h-16 flex-col items-start justify-center rounded-box px-5 py-3 text-start transition-colors duration-200 max-sm:px-3 max-sm:py-2.5 md:max-lg:px-3.5 md:max-lg:py-2.5",
                    active
                      ? "bg-primary text-ink shadow-sm"
                      : "text-ink hover:bg-card/60",
                  )}
                >
                  <span className="font-display text-lg leading-tight font-bold tracking-[-0.01em] max-sm:text-body md:max-lg:text-body">
                    {mode.title}
                  </span>
                  <span
                    className={cn(
                      "text-base max-sm:text-caption md:max-lg:text-caption",
                      active ? "text-ink/80" : "text-muted-foreground",
                    )}
                  >
                    {mode.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Team size */}
          <div className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <label htmlFor="pricing-seats" className={labelClass}>
                {t.teamSize}
              </label>
              <div className="flex h-11 items-stretch overflow-hidden rounded-box border border-line">
                <button
                  type="button"
                  onClick={() => setEmployees(Math.max(1, employees - 1))}
                  aria-label={t.removeSeat}
                  className="flex w-11 items-center justify-center text-ink transition-colors duration-150 hover:bg-muted"
                >
                  <Minus aria-hidden className="size-4" />
                </button>
                <input
                  id="pricing-seats"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="1000"
                  value={employees}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setEmployees(
                      isNaN(val) ? 1 : Math.max(1, Math.min(1000, val)),
                    );
                  }}
                  className="w-16 border-x border-line bg-card text-center font-display text-body font-semibold text-ink tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  onClick={() => setEmployees(Math.min(1000, employees + 1))}
                  aria-label={t.addSeat}
                  className="flex w-11 items-center justify-center text-ink transition-colors duration-150 hover:bg-muted"
                >
                  <Plus aria-hidden className="size-4" />
                </button>
              </div>
            </div>

            <input
              type="range"
              min="1"
              max="250"
              value={employees}
              onChange={(e) => setEmployees(parseInt(e.target.value, 10))}
              aria-label={t.teamSize}
              className="mt-5 h-6 w-full cursor-pointer accent-mint-deep"
            />

            <div className="mt-3 flex flex-wrap gap-2 md:max-lg:grid md:max-lg:grid-cols-3">
              {[5, 10, 25, 50, 100, 250].map((count) => {
                const active = employees === count;
                return (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEmployees(count)}
                    className={cn(
                      "h-11 min-w-14 flex-1 rounded-box border font-display text-small font-semibold tabular-nums transition-colors duration-150 sm:min-w-16 md:max-lg:min-w-0",
                      active
                        ? "border-primary bg-primary text-ink"
                        : "border-line bg-card text-muted-foreground hover:border-ink/30 hover:text-ink",
                    )}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Form or success state */}
          <div aria-live="polite">
            {trialSubmitted ? (
              <div
                role="status"
                className="mt-8 rounded-box bg-mint-wash p-6"
              >
                <span className="flex size-10 items-center justify-center rounded-box bg-primary text-ink">
                  <Check aria-hidden className="size-5" strokeWidth={2.25} />
                </span>
                <h3 className="mt-4 text-subtitle font-bold text-ink">
                  {t.receivedTitle}
                </h3>
                <p className="mt-2 text-small leading-relaxed text-muted-foreground">
                  {interpolate(t.receivedBody, {
                    company: (
                      <strong className="text-ink">
                        {trialSubmitted.companyName}
                      </strong>
                    ),
                    seats: seatsLabel(trialSubmitted.seats),
                  })}
                </p>

                <dl className="mt-5 grid gap-2 pt-4 text-small">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{t.email}</dt>
                    <dd className="min-w-0 truncate font-medium text-ink">
                      {trialSubmitted.email}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{t.whatsapp}</dt>
                    <dd className="min-w-0 truncate font-medium text-ink">
                      {trialSubmitted.whatsappNumber}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
                  <a
                    href={`https://wa.me/447882760266?text=${encodeURIComponent(
                      `Hi TrackMyCursor Support! I just submitted a 14-day free trial request for "${trialSubmitted.companyName}". My email is ${trialSubmitted.email}. Please approve my workspace.`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-12 items-center justify-center gap-2 rounded-box bg-primary px-6 font-display text-body font-bold text-ink transition-colors duration-150 hover:bg-mint-hover"
                  >
                    {t.speedUp}
                    <ArrowUpRight aria-hidden className="size-4 rtl:-scale-x-100" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setTrialSubmitted(null);
                      setCompanyName("");
                      setEmail("");
                      setWhatsappNumber("");
                    }}
                    className="min-h-11 text-small font-medium text-muted-foreground underline underline-offset-4 transition-colors duration-150 hover:text-ink"
                  >
                    {t.submitAnother}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-8 grid gap-5">
                <div className="grid gap-2">
                  <label htmlFor="pricing-company" className={labelClass}>
                    {t.companyLabel}
                  </label>
                  <input
                    id="pricing-company"
                    name="company"
                    type="text"
                    autoComplete="organization"
                    placeholder={t.companyPlaceholder}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                    className={fieldClass}
                  />
                </div>

                <div className="grid gap-2">
                  <label htmlFor="pricing-email" className={labelClass}>
                    {t.emailLabel}
                  </label>
                  <input
                    id="pricing-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    placeholder="you@company.com"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className={fieldClass}
                  />
                </div>

                <div className="grid gap-2">
                  <label htmlFor="pricing-whatsapp" className={labelClass}>
                    {t.whatsappLabel}
                  </label>
                  <input
                    id="pricing-whatsapp"
                    name="whatsapp"
                    type="tel"
                    autoComplete="tel"
                    aria-describedby="pricing-whatsapp-hint"
                    placeholder="+44 7700 900123"
                    dir="ltr"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    required
                    className={fieldClass}
                  />
                  <p
                    id="pricing-whatsapp-hint"
                    className="text-small text-muted-foreground"
                  >
                    {t.whatsappHint}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="group mt-1 flex h-14 items-center justify-center gap-2 rounded-box bg-primary px-6 font-display text-body font-bold text-ink transition-colors duration-150 hover:bg-mint-hover active:translate-y-px disabled:cursor-wait disabled:opacity-70"
                >
                  {isLoading
                    ? checkoutMode === "trial"
                      ? t.submitting
                      : t.redirecting
                    : checkoutMode === "trial"
                      ? t.requestTrial
                      : format(t.subscribeFor, { price: totalPriceFormatted })}
                  {!isLoading && (
                    <ArrowUpRight
                      aria-hidden
                      className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
                    />
                  )}
                </button>

                <p className="text-center text-small text-muted-foreground">
                  {checkoutMode === "trial"
                    ? t.trialNote
                    : t.directNote}
                </p>
              </form>
            )}
          </div>
        </div>

        {/* Summary */}
        <aside
          aria-label={t.summaryLabel}
          className="flex flex-col gap-4 sm:max-md:grid sm:max-md:grid-cols-2 sm:max-md:items-stretch md:sticky md:top-24 md:self-start"
        >
          <div className="on-accent relative rounded-box bg-primary p-8 text-ink sm:p-10 md:max-lg:p-7">
            <p className="relative inline-block -rotate-2 rounded-box bg-ink px-3 py-1 font-display text-small font-bold text-primary tabular-nums">
              {seatsLabel(employees)}
            </p>
            <p className="relative mt-3 flex items-baseline gap-2">
              <span className="font-display text-fluid-number leading-none font-extrabold tracking-[-0.04em] tabular-nums">
                {checkoutMode === "trial" ? formatPrice(0) : totalPriceFormatted}
              </span>
              <span className="text-small text-ink/85">
                {checkoutMode === "trial" ? t.today : t.perMonth}
              </span>
            </p>
            <p className="relative mt-3 text-small leading-relaxed text-ink/85">
              {checkoutMode === "trial" ? (
                interpolate(t.trialThen, {
                  total: (
                    <span className="font-medium text-ink tabular-nums">
                      {format(t.totalPerMonth, { price: totalPriceFormatted })}
                    </span>
                  ),
                  seats: seatsLabel(employees),
                })
              ) : (
                format(t.perSeatPerMonth, { price: formatPrice(pricePerSeat) })
              )}
            </p>
          </div>

          <div className="flex flex-1 flex-col rounded-box bg-mint-wash p-8 sm:p-10 md:max-lg:p-7">
            <h3 className="font-display text-subtitle font-semibold text-ink">
              {t.includedTitle}
            </h3>
            <ul className="mt-4 grid gap-3">
              {t.included.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-small text-ink"
                >
                  <span
                    aria-hidden
                    className="flex h-[1lh] shrink-0 translate-y-px items-center"
                  >
                    <Check
                      className="size-4 text-mint-deep"
                      strokeWidth={2.5}
                    />
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <div className="mt-auto pt-8">
              <div className="surface-ink flex items-center gap-4 rounded-box bg-ink p-4 text-white">
                <span
                  aria-hidden
                  className="grid size-11 shrink-0 place-items-center rounded-box bg-primary text-ink"
                >
                  <MessageCircle className="size-5" strokeWidth={2} />
                </span>
                <p className="text-small leading-relaxed text-white/80">
                  {t.customSetup}{" "}
                  <a
                    href={supportLinks.whatsapp}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-primary underline decoration-primary/40 underline-offset-4 transition-colors duration-150 hover:decoration-primary"
                  >
                    {common.askWhatsApp}
                    <ArrowUpRight aria-hidden className="size-3.5 rtl:-scale-x-100" />
                    <span className="sr-only">{common.opensNewTab}</span>
                  </a>
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
