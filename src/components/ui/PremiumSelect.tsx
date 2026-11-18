'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
}

interface PremiumSelectProps {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  theme?: 'dark' | 'light' | 'obsidian';
  size?: 'sm' | 'md';
  title?: string;
  style?: React.CSSProperties;
  fullWidth?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
}

const THEME_TOKENS = {
  dark: {
    triggerBg: '#1e293b',
    triggerHoverBg: '#253349',
    triggerBorder: '#334155',
    triggerFocusBorder: '#3b82f6',
    triggerText: '#f8fafc',
    mutedText: '#94a3b8',
    menuBg: '#0f172a',
    menuBorder: '#334155',
    menuShadow: '0 16px 40px -8px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(148, 163, 184, 0.08)',
    searchBg: '#1e293b',
    searchBorder: '#334155',
    optionHoverBg: 'rgba(59, 130, 246, 0.12)',
    optionSelectedBg: 'rgba(59, 130, 246, 0.2)',
    optionSelectedText: '#60a5fa',
    badgeBg: 'rgba(59, 130, 246, 0.16)',
    badgeText: '#93c5fd',
    ring: '0 0 0 3px rgba(59, 130, 246, 0.28)',
  },
  light: {
    triggerBg: '#ffffff',
    triggerHoverBg: '#f8fafc',
    triggerBorder: '#cbd5e1',
    triggerFocusBorder: '#4f46e5',
    triggerText: '#0f172a',
    mutedText: '#64748b',
    menuBg: '#ffffff',
    menuBorder: '#e2e8f0',
    menuShadow: '0 14px 32px -6px rgba(15, 23, 42, 0.14), 0 4px 10px -2px rgba(15, 23, 42, 0.06)',
    searchBg: '#f8fafc',
    searchBorder: '#e2e8f0',
    optionHoverBg: '#f1f5f9',
    optionSelectedBg: '#eef2ff',
    optionSelectedText: '#4338ca',
    badgeBg: '#eef2ff',
    badgeText: '#4338ca',
    ring: '0 0 0 3px rgba(79, 70, 229, 0.16)',
  },
  obsidian: {
    triggerBg: '#222222',
    triggerHoverBg: '#2a2a2a',
    triggerBorder: '#383838',
    triggerFocusBorder: '#3b82f6',
    triggerText: '#f4f4f5',
    mutedText: '#a1a1aa',
    menuBg: '#18181b',
    menuBorder: '#333338',
    menuShadow: '0 16px 36px -6px rgba(0, 0, 0, 0.7)',
    searchBg: '#27272a',
    searchBorder: '#3f3f46',
    optionHoverBg: 'rgba(255, 255, 255, 0.07)',
    optionSelectedBg: 'rgba(59, 130, 246, 0.22)',
    optionSelectedText: '#60a5fa',
    badgeBg: 'rgba(255, 255, 255, 0.08)',
    badgeText: '#d4d4d8',
    ring: '0 0 0 2px rgba(59, 130, 246, 0.35)',
  },
} as const;

export function PremiumSelect({
  options,
  value,
  defaultValue,
  onChange,
  disabled = false,
  placeholder = 'Select an option',
  theme = 'dark',
  size = 'md',
  title,
  style,
  fullWidth = true,
  searchable,
  searchPlaceholder = 'Search...',
}: PremiumSelectProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(
    defaultValue ?? options[0]?.value ?? ''
  );
  const selectedValue = isControlled ? value : internalValue;

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hoveredIdx, setHoveredIdx] = useState<number>(-1);
  const [isTriggerHovered, setIsTriggerHovered] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Auto-enable search when explicitly requested OR when list has 8+ options
  const showSearch = searchable ?? options.length >= 8;

  const tokens = THEME_TOKENS[theme];
  const selectedOption = options.find((o) => o.value === selectedValue);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && showSearch) {
      const id = requestAnimationFrame(() => searchInputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [isOpen, showSearch]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!isOpen && containerRef.current) {
      setQuery('');
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < Math.min(options.length * 46 + (showSearch ? 70 : 24), 280) && rect.top > 240);
      const currentIdx = options.findIndex((o) => o.value === selectedValue);
      setHoveredIdx(currentIdx >= 0 ? currentIdx : 0);
    }
    setIsOpen((prev) => !prev);
  };

  const handleSelect = (optValue: string) => {
    if (!isControlled) setInternalValue(optValue);
    onChange?.(optValue);
    setQuery('');
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        toggleOpen();
      } else if (filteredOptions.length > 0) {
        setHoveredIdx((prev) => (prev + 1) % filteredOptions.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        toggleOpen();
      } else if (filteredOptions.length > 0) {
        setHoveredIdx((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && hoveredIdx >= 0 && filteredOptions[hoveredIdx]) {
        handleSelect(filteredOptions[hoveredIdx].value);
      } else if (!isOpen) {
        toggleOpen();
      }
    }
  };

  const isSmall = size === 'sm';

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: fullWidth ? '100%' : 'auto',
        display: fullWidth ? 'block' : 'inline-block',
        ...style,
      }}
    >
      <button
        type="button"
        title={title}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setIsTriggerHovered(true)}
        onMouseLeave={() => setIsTriggerHovered(false)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isSmall ? '0.45rem' : '0.75rem',
          padding: isSmall ? '0.44rem 0.72rem' : '0.72rem 0.95rem',
          borderRadius: isSmall ? '9px' : '10px',
          border: `1px solid ${isOpen ? tokens.triggerFocusBorder : isTriggerHovered ? tokens.triggerFocusBorder : tokens.triggerBorder}`,
          backgroundColor: isTriggerHovered && !disabled ? tokens.triggerHoverBg : tokens.triggerBg,
          color: selectedOption ? tokens.triggerText : tokens.mutedText,
          fontSize: isSmall ? '0.8rem' : '0.9rem',
          fontWeight: 500,
          lineHeight: 1.3,
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.65 : 1,
          outline: 'none',
          boxShadow: isOpen ? tokens.ring : '0 1px 2px rgba(0, 0, 0, 0.05)',
          transition: 'border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease',
          textAlign: 'left',
        }}
      >
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            minWidth: 0,
            flex: 1,
          }}
        >
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 700,
                padding: '0.12rem 0.45rem',
                borderRadius: '999px',
                backgroundColor: tokens.badgeBg,
                color: tokens.badgeText,
                letterSpacing: '0.02em',
                flexShrink: 0,
              }}
            >
              {selectedOption.badge}
            </span>
          )}
        </span>

        <svg
          width={isSmall ? 14 : 16}
          height={isSmall ? 14 : 16}
          viewBox="0 0 24 24"
          fill="none"
          stroke={isOpen ? tokens.triggerFocusBorder : tokens.mutedText}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            flexShrink: 0,
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.18s ease, stroke 0.16s ease',
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            left: 0,
            right: fullWidth ? 0 : undefined,
            minWidth: showSearch ? 'max(100%, 230px)' : '100%',
            width: fullWidth ? '100%' : 'max-content',
            maxWidth: '320px',
            ...(openUpward
              ? { bottom: 'calc(100% + 6px)' }
              : { top: 'calc(100% + 6px)' }),
            zIndex: 9999,
            backgroundColor: tokens.menuBg,
            border: `1px solid ${tokens.menuBorder}`,
            borderRadius: '12px',
            padding: '0.35rem',
            boxShadow: tokens.menuShadow,
            backdropFilter: 'blur(12px)',
          }}
        >
          {showSearch && (
            <div
              style={{
                position: 'relative',
                padding: '0.2rem 0.2rem 0.45rem',
                borderBottom: `1px solid ${tokens.menuBorder}`,
                marginBottom: '0.3rem',
              }}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke={tokens.mutedText}
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  position: 'absolute',
                  left: '0.72rem',
                  top: '50%',
                  transform: 'translateY(-62%)',
                  pointerEvents: 'none',
                }}
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHoveredIdx(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder={searchPlaceholder}
                style={{
                  width: '100%',
                  padding: '0.42rem 1.75rem 0.42rem 1.85rem',
                  borderRadius: '8px',
                  border: `1px solid ${tokens.searchBorder}`,
                  backgroundColor: tokens.searchBg,
                  color: tokens.triggerText,
                  fontSize: '0.78rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setHoveredIdx(0);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  style={{
                    position: 'absolute',
                    right: '0.55rem',
                    top: '50%',
                    transform: 'translateY(-62%)',
                    background: 'none',
                    border: 'none',
                    color: tokens.mutedText,
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                    padding: '0.15rem',
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          )}

          <div style={{ maxHeight: '230px', overflowY: 'auto' }}>
            {filteredOptions.length === 0 ? (
              <div
                style={{
                  padding: '0.9rem 0.75rem',
                  textAlign: 'center',
                  fontSize: '0.78rem',
                  color: tokens.mutedText,
                }}
              >
                No matches found
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value === selectedValue;
                const isHighlighted = idx === hoveredIdx;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onClick={() => handleSelect(opt.value)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: isSmall ? '0.46rem 0.65rem' : '0.62rem 0.78rem',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: isSelected
                        ? tokens.optionSelectedBg
                        : isHighlighted
                        ? tokens.optionHoverBg
                        : 'transparent',
                      color: isSelected ? tokens.optionSelectedText : tokens.triggerText,
                      fontSize: isSmall ? '0.8rem' : '0.875rem',
                      fontWeight: isSelected ? 600 : 500,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 0.12s ease, color 0.12s ease',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.08rem', minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {opt.label}
                        </span>
                        {opt.badge && (
                          <span
                            style={{
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.4rem',
                              borderRadius: '999px',
                              backgroundColor: tokens.badgeBg,
                              color: tokens.badgeText,
                            }}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      {opt.description && (
                        <span
                          style={{
                            fontSize: '0.71rem',
                            color: tokens.mutedText,
                            fontWeight: 400,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {opt.description}
                        </span>
                      )}
                    </div>

                    {isSelected && (
                      <svg
                        width={15}
                        height={15}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ flexShrink: 0 }}
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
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
