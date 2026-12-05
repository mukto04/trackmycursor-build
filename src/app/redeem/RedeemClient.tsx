'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { authField, authInput, authLabel, authSubmit } from '@/components/auth/field-styles';
import { supportLinks } from '@/components/landing/content';
import { cn } from '@/lib/utils';

interface VerifiedCodeInfo {
  code: string;
  tier: number;
  planName: string;
  priceUsd: number;
  seatCount: number;
  durationDays: number;
  durationYears: number;
  source?: string;
  isLifetime?: boolean;
}

interface RedemptionSuccessData {
  companyName: string;
  tier: number;
  planName: string;
  seats: number;
  durationYears: number;
  source?: string;
  isLifetime?: boolean;
  endDate: string;
  email: string;
  loginUrl: string;
}

export function RedeemClient() {
  const [code, setCode] = useState('');
  const [partnerHint, setPartnerHint] = useState<'appsumo' | 'dealmirror' | 'dealfuel' | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [verifiedInfo, setVerifiedInfo] = useState<VerifiedCodeInfo | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<RedemptionSuccessData | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlCode = params.get('code');
      const partner = (params.get('partner') || '').toLowerCase();
      if (partner === 'appsumo') setPartnerHint('appsumo');
      else if (partner === 'dealmirror') setPartnerHint('dealmirror');
      else if (partner === 'dealfuel') setPartnerHint('dealfuel');
      if (urlCode) {
        setCode(urlCode.toUpperCase().trim());
      }
    }
  }, []);

  const isAppSumoMode =
    verifiedInfo?.source === 'AppSumo' ||
    successData?.source === 'AppSumo' ||
    code.trim().toUpperCase().startsWith('AS') ||
    partnerHint === 'appsumo';

  const isDealFuelMode =
    verifiedInfo?.source === 'DealFuel' ||
    successData?.source === 'DealFuel' ||
    code.trim().toUpperCase().startsWith('DF') ||
    partnerHint === 'dealfuel';

  const partnerLabel = isAppSumoMode
    ? 'AppSumo'
    : isDealFuelMode
    ? 'DealFuel'
    : partnerHint === 'dealmirror' || code.trim().toUpperCase().startsWith('DM')
    ? 'DealMirror'
    : 'Partner';

  const badgeLabel =
    partnerLabel === 'Partner' ? 'Official Partner Redemption' : `Official ${partnerLabel} Partner`;

  useEffect(() => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 8) {
      setVerifiedInfo(null);
      setCodeError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsVerifyingCode(true);
      setCodeError(null);
      try {
        const res = await fetch(`/api/redeem?code=${encodeURIComponent(clean)}`);
        const data = await res.json();
        if (res.ok && data.valid) {
          setVerifiedInfo(data);
          setCodeError(null);
        } else {
          setVerifiedInfo(null);
          setCodeError(data.error || 'Invalid purchase code');
        }
      } catch {
        setCodeError('Could not verify code. Please check your network.');
      } finally {
        setIsVerifyingCode(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [code]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          companyName: companyName.trim(),
          email: email.trim().toLowerCase(),
          whatsappNumber: whatsappNumber.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessData(data);
      } else {
        setSubmitError(data.error || 'Failed to redeem license code. Please try again.');
      }
    } catch {
      setSubmitError('Network error while redeeming code. Please check your connection and retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="px-2 pt-8 pb-section sm:px-gutter sm:pt-12">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-8">
          {/* LEFT BRAND PANEL (matches AuthShell & DemoPage ink card) */}
          <aside className="surface-ink relative isolate flex flex-col justify-between overflow-hidden rounded-box bg-ink p-6 text-white sm:p-8 lg:sticky lg:top-24 lg:p-10">
            <div aria-hidden className="bg-hero-glow pointer-events-none absolute inset-0 -z-10 opacity-80" />

            <div>
              <div className="inline-flex items-center gap-2 rounded-box border border-primary/30 bg-primary/15 px-3 py-1.5 font-display text-caption font-bold tracking-wide text-primary uppercase">
                <Sparkles className="size-3.5" aria-hidden />
                <span>{badgeLabel}</span>
              </div>

              <h1 className="mt-5 font-display text-fluid-section leading-[1.08] font-extrabold tracking-[-0.02em] text-balance text-white">
                Redeem Your <span className="text-primary">{partnerLabel}</span> License
              </h1>

              <p className="mt-4 text-body leading-relaxed text-pretty text-white/75">
                Enter your unique single-use license code to instantly provision your dedicated company workspace, allot your team seats, and unlock real-time workforce tracking.
              </p>

              <ul className="mt-7 grid gap-3">
                {[
                  'Instant workspace activation with your full seat allocation',
                  'Native desktop tracker for Windows, macOS & Linux',
                  'Single-use atomic verification & 256-bit SSL security',
                ].map((point) => (
                  <li
                    key={point}
                    className="flex items-center gap-3 rounded-box border border-white/12 bg-white/[0.04] px-3.5 py-3"
                  >
                    <span
                      aria-hidden
                      className="on-accent grid size-7 shrink-0 place-items-center rounded-box bg-primary text-ink"
                    >
                      <Check className="size-4" strokeWidth={2.75} />
                    </span>
                    <span className="text-small leading-snug text-white/90">{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Support Box */}
            <div className="mt-8 rounded-box border border-white/15 bg-white/[0.05] p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="font-display text-small font-bold text-white">
                    Need help with your license?
                  </div>
                  <p className="mt-1 text-caption leading-relaxed text-white/70">
                    Code issue or onboarding question? Our team is available 24/7.
                  </p>
                </div>
                <a
                  href={supportLinks.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="on-accent inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-box bg-primary px-4 font-display text-small font-bold text-ink transition-colors duration-150 hover:bg-mint-hover"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </aside>

          {/* RIGHT FORM / SUCCESS PANEL */}
          <div className="rounded-box border border-line bg-card p-6 shadow-sm sm:p-8 lg:p-10">
            {successData ? (
              <div className="flex flex-col items-center text-center">
                <div className="on-accent grid size-14 place-items-center rounded-full bg-primary text-ink">
                  <Check className="size-7" strokeWidth={3} />
                </div>

                <h2 className="mt-5 font-display text-fluid-xl font-extrabold tracking-[-0.01em] text-ink">
                  Workspace Activated!
                </h2>
                <p className="mt-2 max-w-md text-body text-muted-foreground">
                  Your {successData.source || partnerLabel} license has been verified and your workspace is ready to use.
                </p>

                <dl className="mt-6 w-full divide-y divide-line rounded-box border border-line bg-background/60 text-left">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-small">
                    <dt className="font-medium text-muted-foreground">Company Workspace</dt>
                    <dd className="font-display font-bold text-ink">{successData.companyName}</dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-small">
                    <dt className="font-medium text-muted-foreground">Activated Plan</dt>
                    <dd className="font-display font-bold text-ink">
                      Tier {successData.tier} ({successData.planName})
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-small">
                    <dt className="font-medium text-muted-foreground">Allotted Seats</dt>
                    <dd className="font-display font-bold text-mint-deep">
                      {successData.seats} Employee Seats
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-small">
                    <dt className="font-medium text-muted-foreground">License Validity</dt>
                    <dd className="font-display font-bold text-mint-deep">
                      {successData.isLifetime
                        ? 'Lifetime Access (Never expires)'
                        : `${successData.durationYears} Year${successData.durationYears === 1 ? '' : 's'} (Until ${successData.endDate})`}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-small">
                    <dt className="font-medium text-muted-foreground">Admin Email</dt>
                    <dd className="font-mono text-small font-semibold text-ink">{successData.email}</dd>
                  </div>
                </dl>

                <p className="mt-5 text-small text-muted-foreground">
                  A confirmation email with your workspace details has been sent to{' '}
                  <strong className="text-ink">{successData.email}</strong>.
                </p>

                <Link href={successData.loginUrl} className={cn(authSubmit, 'mt-6')}>
                  <span>Sign In to Your Workspace</span>
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </div>
            ) : (
              <div>
                <div className="mb-6 flex items-center gap-3 border-b border-line pb-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-box bg-primary/15 text-mint-deep">
                    <KeyRound className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-ink">
                      Activate Workspace
                    </h2>
                    <p className="text-small text-muted-foreground">
                      Complete the fields below to set up your admin account.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="grid gap-5">
                  {/* Purchase Code */}
                  <div className={authField}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="redeem-code" className={authLabel}>
                        {isAppSumoMode ? 'AppSumo License Code' : isDealFuelMode ? 'DealFuel License Code' : 'Partner License Code'}
                      </label>
                      <span className="font-mono text-caption text-muted-foreground">
                        {isAppSumoMode ? 'AS1-XXXX-XXXX-XXXX' : isDealFuelMode ? 'DF1-XXXX-XXXX-XXXX' : 'XXXX-XXXX-XXXX'}
                      </span>
                    </div>
                    <div className="relative">
                      <Ticket
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <input
                        id="redeem-code"
                        type="text"
                        required
                        placeholder={
                          isAppSumoMode
                            ? 'Enter your AppSumo license code'
                            : isDealFuelMode
                            ? 'Enter your DealFuel license code'
                            : 'Enter your partner license code'
                        }
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        className={cn(authInput, 'pl-10 font-mono tracking-wider uppercase')}
                      />
                    </div>

                    {isVerifyingCode && (
                      <div className="flex items-center gap-2 rounded-box border border-line bg-background px-3.5 py-2.5 text-small text-muted-foreground">
                        <Loader2 className="size-4 animate-spin text-mint-deep" aria-hidden />
                        <span>Verifying license code...</span>
                      </div>
                    )}

                    {verifiedInfo && (
                      <div className="flex items-start gap-2.5 rounded-box border border-primary/40 bg-primary/10 px-3.5 py-2.5 text-small text-ink">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mint-deep" aria-hidden />
                        <span>
                          Verified ({verifiedInfo.source || 'Partner'}):{' '}
                          <strong>Tier {verifiedInfo.tier}</strong> — {verifiedInfo.seatCount} Seats •{' '}
                          {verifiedInfo.isLifetime
                            ? 'Lifetime Access'
                            : `${verifiedInfo.durationYears} Year(s) License`}{' '}
                          (${verifiedInfo.priceUsd} Value)
                        </span>
                      </div>
                    )}

                    {codeError && (
                      <div className="flex items-start gap-2.5 rounded-box border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-small text-destructive">
                        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <span>{codeError}</span>
                      </div>
                    )}
                  </div>

                  {/* Company Name */}
                  <div className={authField}>
                    <label htmlFor="redeem-company" className={authLabel}>
                      Company or Team Workspace Name
                    </label>
                    <div className="relative">
                      <Building2
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <input
                        id="redeem-company"
                        type="text"
                        required
                        placeholder="e.g. Acme Studio or Global Dev Team"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className={cn(authInput, 'pl-10')}
                      />
                    </div>
                  </div>

                  {/* Admin Email & WhatsApp (2-col on sm+) */}
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className={authField}>
                      <label htmlFor="redeem-email" className={authLabel}>
                        Administrator Work Email
                      </label>
                      <div className="relative">
                        <Mail
                          aria-hidden
                          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                        />
                        <input
                          id="redeem-email"
                          type="email"
                          required
                          placeholder="admin@yourcompany.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className={cn(authInput, 'pl-10')}
                        />
                      </div>
                    </div>

                    <div className={authField}>
                      <label htmlFor="redeem-whatsapp" className={authLabel}>
                        WhatsApp Number
                      </label>
                      <div className="relative">
                        <Phone
                          aria-hidden
                          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                        />
                        <input
                          id="redeem-whatsapp"
                          type="tel"
                          required
                          placeholder="+1 555 123 4567"
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value)}
                          className={cn(authInput, 'pl-10')}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Password */}
                  <div className={authField}>
                    <label htmlFor="redeem-password" className={authLabel}>
                      Create Administrator Password
                    </label>
                    <div className="relative">
                      <Lock
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <input
                        id="redeem-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="Min. 6 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={cn(authInput, 'pr-11 pl-10')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-box text-muted-foreground transition-colors hover:bg-background hover:text-ink"
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>

                  {submitError && (
                    <div className="flex items-start gap-2.5 rounded-box border border-destructive/40 bg-destructive/10 px-3.5 py-3 text-small text-destructive">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting || isVerifyingCode}
                    className={authSubmit}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                        <span>Activating Workspace...</span>
                      </>
                    ) : (
                      <>
                        <span>Redeem License &amp; Launch Workspace</span>
                        <ArrowRight
                          className="size-4 transition-transform group-hover:translate-x-0.5"
                          aria-hidden
                        />
                      </>
                    )}
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1 text-caption text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="size-3.5 text-mint-deep" aria-hidden />
                      Single-Use Atomic Lock
                    </span>
                    <span>•</span>
                    <span>256-Bit SSL Encrypted</span>
                    <span>•</span>
                    <span>Instant Activation</span>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
