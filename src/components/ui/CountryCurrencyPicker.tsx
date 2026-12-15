'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search, X } from 'lucide-react';

export interface CountryCurrencyOption {
  code: string;
  country: string;
  currency: string;
  symbol: string;
}

export const WORLD_COUNTRY_CURRENCIES: CountryCurrencyOption[] = [
  { code: 'US', country: 'United States', currency: 'USD', symbol: '$' },
  { code: 'BD', country: 'Bangladesh', currency: 'BDT', symbol: '৳' },
  { code: 'IN', country: 'India', currency: 'INR', symbol: '₹' },
  { code: 'GB', country: 'United Kingdom', currency: 'GBP', symbol: '£' },
  { code: 'EU', country: 'European Union (Eurozone)', currency: 'EUR', symbol: '€' },
  { code: 'AE', country: 'United Arab Emirates', currency: 'AED', symbol: 'AED ' },
  { code: 'SA', country: 'Saudi Arabia', currency: 'SAR', symbol: 'SAR ' },
  { code: 'CA', country: 'Canada', currency: 'CAD', symbol: 'C$' },
  { code: 'AU', country: 'Australia', currency: 'AUD', symbol: 'A$' },
  { code: 'SG', country: 'Singapore', currency: 'SGD', symbol: 'S$' },
  { code: 'MY', country: 'Malaysia', currency: 'MYR', symbol: 'RM ' },
  { code: 'PK', country: 'Pakistan', currency: 'PKR', symbol: 'Rs ' },
  { code: 'PH', country: 'Philippines', currency: 'PHP', symbol: '₱' },
  { code: 'JP', country: 'Japan', currency: 'JPY', symbol: '¥' },
  { code: 'AF', country: 'Afghanistan', currency: 'AFN', symbol: '؋' },
  { code: 'AL', country: 'Albania', currency: 'ALL', symbol: 'L' },
  { code: 'DZ', country: 'Algeria', currency: 'DZD', symbol: 'DZD ' },
  { code: 'AR', country: 'Argentina', currency: 'ARS', symbol: 'AR$' },
  { code: 'AM', country: 'Armenia', currency: 'AMD', symbol: '֏' },
  { code: 'AT', country: 'Austria', currency: 'EUR', symbol: '€' },
  { code: 'AZ', country: 'Azerbaijan', currency: 'AZN', symbol: '₼' },
  { code: 'BH', country: 'Bahrain', currency: 'BHD', symbol: 'BD ' },
  { code: 'BE', country: 'Belgium', currency: 'EUR', symbol: '€' },
  { code: 'BO', country: 'Bolivia', currency: 'BOB', symbol: 'Bs ' },
  { code: 'BA', country: 'Bosnia & Herzegovina', currency: 'BAM', symbol: 'KM ' },
  { code: 'BR', country: 'Brazil', currency: 'BRL', symbol: 'R$' },
  { code: 'BN', country: 'Brunei', currency: 'BND', symbol: 'B$' },
  { code: 'BG', country: 'Bulgaria', currency: 'BGN', symbol: 'лв ' },
  { code: 'KH', country: 'Cambodia', currency: 'KHR', symbol: '៛' },
  { code: 'CL', country: 'Chile', currency: 'CLP', symbol: 'CL$' },
  { code: 'CN', country: 'China', currency: 'CNY', symbol: '¥' },
  { code: 'CO', country: 'Colombia', currency: 'COP', symbol: 'CO$' },
  { code: 'CR', country: 'Costa Rica', currency: 'CRC', symbol: '₡' },
  { code: 'HR', country: 'Croatia', currency: 'EUR', symbol: '€' },
  { code: 'CY', country: 'Cyprus', currency: 'EUR', symbol: '€' },
  { code: 'CZ', country: 'Czech Republic', currency: 'CZK', symbol: 'Kč ' },
  { code: 'DK', country: 'Denmark', currency: 'DKK', symbol: 'kr ' },
  { code: 'DO', country: 'Dominican Republic', currency: 'DOP', symbol: 'RD$' },
  { code: 'EC', country: 'Ecuador', currency: 'USD', symbol: '$' },
  { code: 'EG', country: 'Egypt', currency: 'EGP', symbol: 'E£' },
  { code: 'EE', country: 'Estonia', currency: 'EUR', symbol: '€' },
  { code: 'ET', country: 'Ethiopia', currency: 'ETB', symbol: 'Br ' },
  { code: 'FI', country: 'Finland', currency: 'EUR', symbol: '€' },
  { code: 'FR', country: 'France', currency: 'EUR', symbol: '€' },
  { code: 'GE', country: 'Georgia', currency: 'GEL', symbol: '₾' },
  { code: 'DE', country: 'Germany', currency: 'EUR', symbol: '€' },
  { code: 'GH', country: 'Ghana', currency: 'GHS', symbol: '₵' },
  { code: 'GR', country: 'Greece', currency: 'EUR', symbol: '€' },
  { code: 'GT', country: 'Guatemala', currency: 'GTQ', symbol: 'Q' },
  { code: 'HK', country: 'Hong Kong', currency: 'HKD', symbol: 'HK$' },
  { code: 'HU', country: 'Hungary', currency: 'HUF', symbol: 'Ft ' },
  { code: 'IS', country: 'Iceland', currency: 'ISK', symbol: 'kr ' },
  { code: 'ID', country: 'Indonesia', currency: 'IDR', symbol: 'Rp ' },
  { code: 'IQ', country: 'Iraq', currency: 'IQD', symbol: 'IQD ' },
  { code: 'IE', country: 'Ireland', currency: 'EUR', symbol: '€' },
  { code: 'IL', country: 'Israel', currency: 'ILS', symbol: '₪' },
  { code: 'IT', country: 'Italy', currency: 'EUR', symbol: '€' },
  { code: 'JM', country: 'Jamaica', currency: 'JMD', symbol: 'J$' },
  { code: 'JO', country: 'Jordan', currency: 'JOD', symbol: 'JD ' },
  { code: 'KZ', country: 'Kazakhstan', currency: 'KZT', symbol: '₸' },
  { code: 'KE', country: 'Kenya', currency: 'KES', symbol: 'KSh ' },
  { code: 'KR', country: 'South Korea', currency: 'KRW', symbol: '₩' },
  { code: 'KW', country: 'Kuwait', currency: 'KWD', symbol: 'KD ' },
  { code: 'KG', country: 'Kyrgyzstan', currency: 'KGS', symbol: 'сом ' },
  { code: 'LA', country: 'Laos', currency: 'LAK', symbol: '₭' },
  { code: 'LV', country: 'Latvia', currency: 'EUR', symbol: '€' },
  { code: 'LB', country: 'Lebanon', currency: 'LBP', symbol: 'L£' },
  { code: 'LT', country: 'Lithuania', currency: 'EUR', symbol: '€' },
  { code: 'LU', country: 'Luxembourg', currency: 'EUR', symbol: '€' },
  { code: 'MV', country: 'Maldives', currency: 'MVR', symbol: 'Rf ' },
  { code: 'MT', country: 'Malta', currency: 'EUR', symbol: '€' },
  { code: 'MU', country: 'Mauritius', currency: 'MUR', symbol: 'Rs ' },
  { code: 'MX', country: 'Mexico', currency: 'MXN', symbol: 'MX$' },
  { code: 'MD', country: 'Moldova', currency: 'MDL', symbol: 'L ' },
  { code: 'MN', country: 'Mongolia', currency: 'MNT', symbol: '₮' },
  { code: 'MA', country: 'Morocco', currency: 'MAD', symbol: 'MAD ' },
  { code: 'MM', country: 'Myanmar', currency: 'MMK', symbol: 'Ks ' },
  { code: 'NP', country: 'Nepal', currency: 'NPR', symbol: 'Rs ' },
  { code: 'NL', country: 'Netherlands', currency: 'EUR', symbol: '€' },
  { code: 'NZ', country: 'New Zealand', currency: 'NZD', symbol: 'NZ$' },
  { code: 'NG', country: 'Nigeria', currency: 'NGN', symbol: '₦' },
  { code: 'NO', country: 'Norway', currency: 'NOK', symbol: 'kr ' },
  { code: 'OM', country: 'Oman', currency: 'OMR', symbol: 'OMR ' },
  { code: 'PA', country: 'Panama', currency: 'USD', symbol: '$' },
  { code: 'PY', country: 'Paraguay', currency: 'PYG', symbol: '₲' },
  { code: 'PE', country: 'Peru', currency: 'PEN', symbol: 'S/ ' },
  { code: 'PL', country: 'Poland', currency: 'PLN', symbol: 'zł ' },
  { code: 'PT', country: 'Portugal', currency: 'EUR', symbol: '€' },
  { code: 'QA', country: 'Qatar', currency: 'QAR', symbol: 'QR ' },
  { code: 'RO', country: 'Romania', currency: 'RON', symbol: 'lei ' },
  { code: 'RU', country: 'Russia', currency: 'RUB', symbol: '₽' },
  { code: 'RW', country: 'Rwanda', currency: 'RWF', symbol: 'FRw ' },
  { code: 'RS', country: 'Serbia', currency: 'RSD', symbol: 'din ' },
  { code: 'SK', country: 'Slovakia', currency: 'EUR', symbol: '€' },
  { code: 'SI', country: 'Slovenia', currency: 'EUR', symbol: '€' },
  { code: 'ZA', country: 'South Africa', currency: 'ZAR', symbol: 'R ' },
  { code: 'ES', country: 'Spain', currency: 'EUR', symbol: '€' },
  { code: 'LK', country: 'Sri Lanka', currency: 'LKR', symbol: 'Rs ' },
  { code: 'SE', country: 'Sweden', currency: 'SEK', symbol: 'kr ' },
  { code: 'CH', country: 'Switzerland', currency: 'CHF', symbol: 'CHF ' },
  { code: 'TW', country: 'Taiwan', currency: 'TWD', symbol: 'NT$' },
  { code: 'TZ', country: 'Tanzania', currency: 'TZS', symbol: 'TSh ' },
  { code: 'TH', country: 'Thailand', currency: 'THB', symbol: '฿' },
  { code: 'TN', country: 'Tunisia', currency: 'TND', symbol: 'DT ' },
  { code: 'TR', country: 'Turkey', currency: 'TRY', symbol: '₺' },
  { code: 'UG', country: 'Uganda', currency: 'UGX', symbol: 'USh ' },
  { code: 'UA', country: 'Ukraine', currency: 'UAH', symbol: '₴' },
  { code: 'UY', country: 'Uruguay', currency: 'UYU', symbol: '$U' },
  { code: 'UZ', country: 'Uzbekistan', currency: 'UZS', symbol: 'soʻm ' },
  { code: 'VN', country: 'Vietnam', currency: 'VND', symbol: '₫' },
  { code: 'ZM', country: 'Zambia', currency: 'ZMW', symbol: 'ZK ' },
];

export default function CountryCurrencyPicker({
  selectedCountry,
  selectedCurrency,
  onSelect,
}: {
  selectedCountry?: string;
  selectedCurrency: string;
  onSelect: (option: CountryCurrencyOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const current = useMemo(() => {
    return (
      WORLD_COUNTRY_CURRENCIES.find(
        (c) =>
          (selectedCountry && c.country.toLowerCase() === selectedCountry.toLowerCase()) ||
          c.currency === selectedCurrency
      ) || WORLD_COUNTRY_CURRENCIES[0]
    );
  }, [selectedCountry, selectedCurrency]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return WORLD_COUNTRY_CURRENCIES;
    return WORLD_COUNTRY_CURRENCIES.filter(
      (c) =>
        c.country.toLowerCase().includes(q) ||
        c.currency.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => searchInputRef.current?.focus(), 30);
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border bg-white text-left transition shadow-xs cursor-pointer ${
          open
            ? 'border-emerald-500 ring-2 ring-emerald-500/15'
            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
        }`}
      >
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold tracking-tight shrink-0">
          {current.code}
        </span>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-slate-800 truncate max-w-[160px]">{current.country}</span>
          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">
            {current.currency} ({current.symbol.trim()})
          </span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-xl shadow-slate-900/10 z-50 overflow-hidden">
          <div className="p-2.5 border-b border-slate-100 bg-slate-50/60">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country, currency, or symbol..."
                className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="mt-1.5 px-1 flex items-center justify-between text-[10px] font-medium text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3 h-3" /> {WORLD_COUNTRY_CURRENCIES.length} Global Countries &amp; Currencies
              </span>
              <span>{filtered.length} shown</span>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5 divide-y divide-slate-50">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No matching country or currency found.</div>
            ) : (
              filtered.map((item) => {
                const isSelected = item.country === current.country && item.currency === current.currency;
                return (
                  <button
                    key={`${item.code}-${item.currency}`}
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                      isSelected ? 'bg-emerald-50/90 text-emerald-900' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-[11px] font-bold shrink-0 ${
                          isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.code}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.country}</div>
                        <div className="text-[11px] text-slate-400">
                          {item.currency} · Symbol: <span className="font-semibold text-slate-600">{item.symbol.trim()}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          isSelected ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.currency}
                      </span>
                      {isSelected && <Check className="w-4 h-4 text-emerald-600" />}
                    </div>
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
