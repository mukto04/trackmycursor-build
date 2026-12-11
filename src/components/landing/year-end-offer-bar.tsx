'use client';

import React from 'react';

const WHATSAPP_CLAIM_URL =
  "https://wa.me/447882760266?text=Hi!%20I'd%20like%20to%20claim%20the%20TrackMyCursor%20Year-End%20Offer%20(10-Year%20Subscription%20for%20%24299).";

export function YearEndOfferBar() {
  return (
    <div
      role="region"
      aria-label="Year-End Offer"
      className="relative z-30 w-full border-y border-white/10 bg-[#071510]/95 px-3 py-2 text-white backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-center text-xs sm:text-[13px]">
        {/* Badge */}
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-amber-300 uppercase">
          <span aria-hidden>🔥</span>
          <span>YEAR-END OFFER</span>
        </span>

        {/* Offer Copy */}
        <span className="font-medium text-white/90">
          Get <strong className="font-bold text-white">10-Year Subscription</strong> for just{' '}
          <strong className="font-extrabold text-amber-300">$299</strong>
        </span>

        {/* Scarcity Pill */}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
          <span className="relative flex size-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
          </span>
          <span>2/12 Claimed — Only 10 Spots Left!</span>
        </span>

        {/* WhatsApp CTA */}
        <a
          href={WHATSAPP_CLAIM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-full bg-[#22c55e] px-3.5 py-1 text-[12px] font-extrabold text-[#052e16] shadow-sm transition-colors duration-150 hover:bg-[#4ade80]"
        >
          <span>Claim on WhatsApp</span>
          <span aria-hidden>→</span>
        </a>
      </div>
    </div>
  );
}
