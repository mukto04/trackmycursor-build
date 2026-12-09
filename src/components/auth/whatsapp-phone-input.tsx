'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CountryDialOption {
  code: string;
  name: string;
  dial: string;
}

const COUNTRIES: CountryDialOption[] = [
  { code: 'US', name: 'United States', dial: '+1' },
  { code: 'GB', name: 'United Kingdom', dial: '+44' },
  { code: 'IN', name: 'India', dial: '+91' },
  { code: 'BD', name: 'Bangladesh', dial: '+880' },
  { code: 'CA', name: 'Canada', dial: '+1' },
  { code: 'AU', name: 'Australia', dial: '+61' },
  { code: 'AE', name: 'United Arab Emirates', dial: '+971' },
  { code: 'PK', name: 'Pakistan', dial: '+92' },
  { code: 'SG', name: 'Singapore', dial: '+65' },
  { code: 'DE', name: 'Germany', dial: '+49' },
  { code: 'FR', name: 'France', dial: '+33' },
  { code: 'NL', name: 'Netherlands', dial: '+31' },
  { code: 'ES', name: 'Spain', dial: '+34' },
  { code: 'IT', name: 'Italy', dial: '+39' },
  { code: 'PH', name: 'Philippines', dial: '+63' },
  { code: 'MY', name: 'Malaysia', dial: '+60' },
  { code: 'ID', name: 'Indonesia', dial: '+62' },
  { code: 'VN', name: 'Vietnam', dial: '+84' },
  { code: 'TH', name: 'Thailand', dial: '+66' },
  { code: 'LK', name: 'Sri Lanka', dial: '+94' },
  { code: 'NP', name: 'Nepal', dial: '+977' },
  { code: 'SA', name: 'Saudi Arabia', dial: '+966' },
  { code: 'QA', name: 'Qatar', dial: '+974' },
  { code: 'KW', name: 'Kuwait', dial: '+965' },
  { code: 'OM', name: 'Oman', dial: '+968' },
  { code: 'BH', name: 'Bahrain', dial: '+973' },
  { code: 'EG', name: 'Egypt', dial: '+20' },
  { code: 'ZA', name: 'South Africa', dial: '+27' },
  { code: 'NG', name: 'Nigeria', dial: '+234' },
  { code: 'KE', name: 'Kenya', dial: '+254' },
  { code: 'GH', name: 'Ghana', dial: '+233' },
  { code: 'BR', name: 'Brazil', dial: '+55' },
  { code: 'MX', name: 'Mexico', dial: '+52' },
  { code: 'AR', name: 'Argentina', dial: '+54' },
  { code: 'CO', name: 'Colombia', dial: '+57' },
  { code: 'CL', name: 'Chile', dial: '+56' },
  { code: 'PE', name: 'Peru', dial: '+51' },
  { code: 'IE', name: 'Ireland', dial: '+353' },
  { code: 'SE', name: 'Sweden', dial: '+46' },
  { code: 'NO', name: 'Norway', dial: '+47' },
  { code: 'DK', name: 'Denmark', dial: '+45' },
  { code: 'FI', name: 'Finland', dial: '+358' },
  { code: 'CH', name: 'Switzerland', dial: '+41' },
  { code: 'AT', name: 'Austria', dial: '+43' },
  { code: 'BE', name: 'Belgium', dial: '+32' },
  { code: 'PT', name: 'Portugal', dial: '+351' },
  { code: 'PL', name: 'Poland', dial: '+48' },
  { code: 'CZ', name: 'Czechia', dial: '+420' },
  { code: 'RO', name: 'Romania', dial: '+40' },
  { code: 'HU', name: 'Hungary', dial: '+36' },
  { code: 'GR', name: 'Greece', dial: '+30' },
  { code: 'TR', name: 'Turkey', dial: '+90' },
  { code: 'IL', name: 'Israel', dial: '+972' },
  { code: 'UA', name: 'Ukraine', dial: '+380' },
  { code: 'JP', name: 'Japan', dial: '+81' },
  { code: 'KR', name: 'South Korea', dial: '+82' },
  { code: 'CN', name: 'China', dial: '+86' },
  { code: 'HK', name: 'Hong Kong', dial: '+852' },
  { code: 'TW', name: 'Taiwan', dial: '+886' },
  { code: 'NZ', name: 'New Zealand', dial: '+64' },
  { code: 'MA', name: 'Morocco', dial: '+212' },
  { code: 'JO', name: 'Jordan', dial: '+962' },
  { code: 'LB', name: 'Lebanon', dial: '+961' },
];

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Asia/Dhaka': 'BD',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Karachi': 'PK',
  'Asia/Dubai': 'AE',
  'Asia/Riyadh': 'SA',
  'Asia/Qatar': 'QA',
  'Asia/Singapore': 'SG',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Manila': 'PH',
  'Asia/Jakarta': 'ID',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Bangkok': 'TH',
  'Asia/Colombo': 'LK',
  'Asia/Kathmandu': 'NP',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Hong_Kong': 'HK',
  'Asia/Taipei': 'TW',
  'Europe/London': 'GB',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Amsterdam': 'NL',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Dublin': 'IE',
  'Europe/Stockholm': 'SE',
  'Europe/Zurich': 'CH',
  'Europe/Warsaw': 'PL',
  'Europe/Istanbul': 'TR',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Pacific/Auckland': 'NZ',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Sao_Paulo': 'BR',
  'America/Mexico_City': 'MX',
  'Africa/Lagos': 'NG',
  'Africa/Johannesburg': 'ZA',
  'Africa/Cairo': 'EG',
  'Africa/Nairobi': 'KE',
};

function flagUrl(code: string) {
  return `https://flagcdn.com/w20/${code.toLowerCase()}.png`;
}

function formatCombined(dial: string, rawLocal: string): string {
  const digits = rawLocal.replace(/\D/g, '');
  if (!digits) return '';
  const dialDigits = dial.replace(/\D/g, '');
  let localDigits = digits;
  if (dialDigits.length > 0 && localDigits.startsWith(dialDigits) && localDigits.length > dialDigits.length + 6) {
    localDigits = localDigits.slice(dialDigits.length);
  }
  if (localDigits.startsWith('0') && localDigits.length >= 10) {
    localDigits = localDigits.slice(1);
  }
  return `${dial} ${localDigits}`;
}

interface WhatsAppPhoneInputProps {
  id: string;
  value: string;
  onChange: (fullValue: string) => void;
  required?: boolean;
  ariaDescribedBy?: string;
  placeholder?: string;
}

export function WhatsAppPhoneInput({
  id,
  value,
  onChange,
  required = true,
  ariaDescribedBy,
  placeholder = '555 123 4567',
}: WhatsAppPhoneInputProps) {
  const [countryCode, setCountryCode] = useState<string>('US');
  const [localNumber, setLocalNumber] = useState<string>('');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const detected = TIMEZONE_TO_COUNTRY[tz];
      if (detected) setCountryCode(detected);
    } catch {
      // keep default US
    }
  }, []);

  useEffect(() => {
    if (!value && localNumber) setLocalNumber('');
  }, [value, localNumber]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    const timer = setTimeout(() => searchRef.current?.focus(), 20);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selected = COUNTRIES.find((c) => c.code === countryCode) || COUNTRIES[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dial.includes(q)
    );
  }, [query]);

  const handleSelectCountry = (next: CountryDialOption) => {
    setCountryCode(next.code);
    setOpen(false);
    setQuery('');
    onChange(formatCombined(next.dial, localNumber));
    setTimeout(() => inputRef.current?.focus(), 10);
  };

  const handleLocalChange = (raw: string) => {
    const cleaned = raw.replace(/[^\d\s-]/g, '');
    setLocalNumber(cleaned);
    onChange(formatCombined(selected.dial, cleaned));
  };

  return (
    <div ref={containerRef} className="relative" dir="ltr">
      {/* Unified single-box input matching authInput */}
      <div
        className={cn(
          'flex h-11 w-full items-center rounded-box border border-line bg-background transition-colors duration-150',
          'focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20'
        )}
      >
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Select country code"
          aria-expanded={open}
          className="flex h-full shrink-0 cursor-pointer items-center gap-1.5 rounded-l-box border-r border-line px-3 text-small font-medium text-ink transition-colors hover:bg-muted/40 focus:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={flagUrl(selected.code)}
            alt={selected.code}
            width={18}
            height={13}
            className="h-[13px] w-[18px] shrink-0 rounded-[2px] object-cover"
          />
          <span className="tabular-nums">{selected.dial}</span>
          <ChevronDown
            aria-hidden
            className={cn(
              'size-3.5 text-muted-foreground transition-transform duration-150',
              open && 'rotate-180'
            )}
          />
        </button>

        <input
          ref={inputRef}
          id={id}
          type="tel"
          inputMode="tel"
          placeholder={placeholder}
          value={localNumber}
          onChange={(e) => handleLocalChange(e.target.value)}
          dir="ltr"
          aria-describedby={ariaDescribedBy}
          required={required}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-body text-ink placeholder:text-muted-foreground focus:outline-none"
        />
      </div>

      {/* Premium searchable country dropdown */}
      {open && (
        <div
          role="listbox"
          className="absolute left-0 z-50 mt-1.5 w-full overflow-hidden rounded-box border border-line bg-card shadow-xl"
        >
          <div className="flex items-center gap-2 border-b border-line px-3 py-2">
            <Search aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country or code..."
              className="w-full bg-transparent text-small text-ink placeholder:text-muted-foreground focus:outline-none"
            />
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-3 text-center text-small text-muted-foreground">
                No country found
              </div>
            ) : (
              filtered.map((c) => {
                const isSelected = c.code === selected.code;
                return (
                  <button
                    key={c.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectCountry(c)}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-small transition-colors',
                      isSelected
                        ? 'bg-primary/15 font-semibold text-ink'
                        : 'text-ink hover:bg-muted/50'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={flagUrl(c.code)}
                        alt={c.code}
                        width={18}
                        height={13}
                        loading="lazy"
                        className="h-[13px] w-[18px] shrink-0 rounded-[2px] object-cover"
                      />
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 tabular-nums text-muted-foreground">
                      <span>{c.dial}</span>
                      {isSelected && <Check aria-hidden className="size-3.5 text-primary" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
