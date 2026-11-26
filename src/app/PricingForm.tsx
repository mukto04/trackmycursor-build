"use client";

import React, { useState, useEffect } from "react";
import { ArrowUpRight, Check, MessageCircle, Minus, Plus } from "lucide-react";
import { SectionHeader } from "@/components/blocks/section-header";
import { useBrandPrefs } from "@/components/blocks/brand-root";
import { supportLinks } from "@/components/landing/content";
import { useLandingContent } from "@/components/landing/landing-content";
import { format, plural } from "@/i18n/messages";
import { interpolate } from "@/i18n/interpolate";
import { cn } from "@/lib/utils";

const fieldClass =
  "h-12 w-full rounded-box border border-line bg-card px-3.5 text-body text-ink placeholder:text-muted-foreground/80 transition-colors duration-150 hover:border-ink/40 focus-visible:border-ink";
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
          }),
        });
        const data = (await response.json()) as {
          url?: string;
          error?: string;
        };

        if (data.url) {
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
      <SectionHeader
        id="pricing-title"
        title={t.title}
        description={
          <>
            {t.description}{" "}
            <span className="text-ink">
              {format(t.descriptionPrice, { price: formatPrice(pricePerSeat) })}
            </span>
          </>
        }
      />

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        {/* Configurator + form */}
        <div className="px-gutter py-10 md:py-12 lg:border-e lg:border-line">
          <div
            role="group"
            aria-label={t.planType}
            className="grid grid-cols-2 border border-line"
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
                    "flex min-h-16 flex-col items-start justify-center px-4 py-3 text-start transition-colors duration-150 last:border-s last:border-line",
                    active
                      ? "surface-ink bg-ink text-white"
                      : "bg-card text-ink hover:bg-muted",
                  )}
                >
                  <span className="font-display text-lg leading-tight font-bold tracking-[-0.01em]">
                    {mode.title}
                  </span>
                  <span
                    className={cn(
                      "text-base",
                      active ? "text-white/70" : "text-muted-foreground",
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
              <div className="flex h-11 items-stretch border border-line">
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

            <div className="mt-3 grid grid-cols-3 border border-line sm:grid-cols-6">
              {[5, 10, 25, 50, 100, 250].map((count) => {
                const active = employees === count;
                return (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEmployees(count)}
                    className={cn(
                      "h-11 border-line font-display text-small font-medium tabular-nums transition-colors duration-150 [&:not(:nth-child(3n+1))]:border-s [&:nth-child(n+4)]:border-t sm:[&:nth-child(n+4)]:border-t-0 sm:[&:nth-child(4)]:border-s",
                      active
                        ? "bg-mint-wash text-ink"
                        : "bg-card text-muted-foreground hover:bg-muted hover:text-ink",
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
                className="mt-8 border border-line bg-card p-6"
              >
                <span className="flex size-10 items-center justify-center rounded-box bg-mint-wash text-mint-deep">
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

                <dl className="mt-5 grid gap-2 border-t border-line pt-4 text-small">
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
                    className="flex h-12 items-center justify-center gap-2 bg-primary px-6 font-display text-body font-semibold text-primary-foreground transition-colors duration-150 hover:bg-mint-hover"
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
                  className="group mt-1 flex h-12 items-center justify-center gap-2 bg-primary px-6 font-display text-body font-semibold text-primary-foreground transition-colors duration-150 hover:bg-mint-hover active:translate-y-px disabled:cursor-wait disabled:opacity-70"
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

                <p className="text-center text-small italic text-muted-foreground">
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
          className="flex flex-col border-t border-line bg-muted/50 lg:border-t-0"
        >
          <div className="on-accent relative border-b border-line bg-primary px-gutter py-10 text-ink md:py-12">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-dots-ink"
            />
            <p className="relative font-display text-small font-semibold tabular-nums">
              {seatsLabel(employees)}
            </p>
            <p className="relative mt-3 flex items-baseline gap-2">
              <span className="font-display text-fluid-stat leading-none font-extrabold tracking-[-0.02em] tabular-nums">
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

          <div className="flex flex-1 flex-col px-gutter py-10 md:py-12">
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
              <div className="on-accent flex items-center gap-4 bg-primary p-4">
                <span
                  aria-hidden
                  className="grid size-11 shrink-0 place-items-center rounded-box bg-ink text-white"
                >
                  <MessageCircle className="size-5" strokeWidth={2} />
                </span>
                <p className="text-small leading-relaxed text-ink/85">
                  {t.customSetup}{" "}
                  <a
                    href={supportLinks.whatsapp}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-medium text-ink underline decoration-ink/40 underline-offset-4 transition-colors duration-150 hover:decoration-ink"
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
