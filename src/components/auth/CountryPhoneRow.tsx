import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Phone, Search, X } from 'lucide-react';
import type { SignupCountry } from '../../lib/signupDataService';
import {
  dedupePhoneCountries,
  filterPhoneCountries,
  formatCountryShortLabel,
  getDisplayCountryShortCode,
} from './buyerPhoneAuthHelpers';

interface CountryPhoneRowProps {
  countries: SignupCountry[];
  selectedCountryId: string;
  onCountryChange: (countryId: string) => void;
  mobile: string;
  onMobileChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  countryInputId?: string;
  mobileInputId?: string;
}

export const CountryPhoneRow: React.FC<CountryPhoneRowProps> = ({
  countries,
  selectedCountryId,
  onCountryChange,
  mobile,
  onMobileChange,
  error,
  disabled = false,
  countryInputId = 'buyer-country-code',
  mobileInputId = 'buyer-mobile-number',
}) => {
  const hasError = Boolean(error);
  const listboxId = useId();

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const normalizedCountries = useMemo(() => dedupePhoneCountries(countries), [countries]);

  const selectedCountry = useMemo(
    () =>
      normalizedCountries.find((country) => country.id === selectedCountryId) ||
      normalizedCountries[0],
    [normalizedCountries, selectedCountryId],
  );

  const filteredCountries = useMemo(
    () => filterPhoneCountries(normalizedCountries, searchQuery),
    [normalizedCountries, searchQuery],
  );

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const raf = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isOpen]);

  useEffect(() => {
    if (disabled && isOpen) {
      setIsOpen(false);
    }
  }, [disabled, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const activeButton = optionRefs.current[highlightedIndex];
    if (activeButton) {
      activeButton.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex, isOpen]);

  const handleOpenDropdown = () => {
    if (disabled || normalizedCountries.length === 0) return;
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setSearchQuery('');
        const currentIdx = normalizedCountries.findIndex((c) => c.id === selectedCountry?.id);
        setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
      }
      return next;
    });
  };

  const handleSelectCountry = (country: SignupCountry) => {
    onCountryChange(country.id);
    setIsOpen(false);
    setSearchQuery('');
    window.requestAnimationFrame(() => {
      mobileInputRef.current?.focus();
    });
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filteredCountries.length === 0) return;
      setHighlightedIndex((prev) => (prev + 1) % filteredCountries.length);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filteredCountries.length === 0) return;
      setHighlightedIndex((prev) => (prev - 1 + filteredCountries.length) % filteredCountries.length);
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      setHighlightedIndex(0);
      return;
    }

    if (event.key === 'End') {
      event.preventDefault();
      if (filteredCountries.length > 0) {
        setHighlightedIndex(filteredCountries.length - 1);
      }
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const target = filteredCountries[highlightedIndex] || filteredCountries[0];
      if (target) {
        handleSelectCountry(target);
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
      return;
    }

    if (event.key === 'Tab') {
      setIsOpen(false);
    }
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || normalizedCountries.length === 0) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setSearchQuery('');
      const currentIdx = normalizedCountries.findIndex((c) => c.id === selectedCountry?.id);
      setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
      setIsOpen(true);
    }
  };

  const selectedLabel = selectedCountry ? formatCountryShortLabel(selectedCountry) : 'UK +44';

  return (
    <div className="space-y-1.5">
      <label htmlFor={mobileInputId} className="auth-label block">
        Mobile number
      </label>

      <div ref={containerRef} className="relative">
        <div className="grid grid-cols-[100px_minmax(0,1fr)] sm:grid-cols-[108px_minmax(0,1fr)] gap-2 items-stretch">
          <button
            ref={triggerRef}
            id={countryInputId}
            type="button"
            disabled={disabled || normalizedCountries.length === 0}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-label={`Country code ${selectedLabel}${
              selectedCountry ? `, ${selectedCountry.countryName}` : ''
            }`}
            onClick={handleOpenDropdown}
            onKeyDown={handleTriggerKeyDown}
            className={`auth-country-trigger ${
              isOpen ? 'border-[#0c3976] ring-2 ring-[#0c3976]/15' : ''
            } ${
              hasError ? '!border-red-400 focus-visible:!border-red-500 focus-visible:!ring-red-500/15' : ''
            }`}
          >
            <span className="truncate font-semibold tabular-nums tracking-tight text-slate-800 whitespace-nowrap">
              {selectedLabel}
            </span>
            <ChevronDown
              className={`shrink-0 text-slate-500 transition-transform duration-150 ${
                isOpen ? 'rotate-180 text-[#0c3976]' : ''
              }`}
              size={14}
              aria-hidden="true"
            />
          </button>

          <div className="relative min-w-0">
            <Phone
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
              aria-hidden="true"
            />
            <input
              ref={mobileInputRef}
              id={mobileInputId}
              name="mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              required
              disabled={disabled}
              maxLength={18}
              value={mobile}
              onChange={(e) => onMobileChange(e.target.value.replace(/[^\d\s()-]/g, ''))}
              placeholder="Enter mobile number"
              aria-invalid={hasError}
              aria-describedby={hasError ? `${mobileInputId}-error` : undefined}
              className={`auth-input !pl-9 ${
                hasError ? '!border-red-400 focus:!border-red-500 focus:!ring-red-500/15' : ''
              }`}
            />
          </div>
        </div>

        {isOpen && !disabled && (
          <div
            className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/15"
            role="dialog"
            aria-label="Select country code"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/80 px-3 py-2">
              <Search size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search country, IN, UK, or +91"
                aria-label="Search country by name, code, or dial code"
                autoComplete="off"
                spellCheck={false}
                className="w-full min-w-0 bg-transparent text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setHighlightedIndex(0);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear country search"
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <ul
              id={listboxId}
              role="listbox"
              aria-label="Country codes"
              className="max-h-60 overflow-y-auto py-1"
            >
              {filteredCountries.length === 0 ? (
                <li className="px-3.5 py-5 text-center text-xs text-slate-500">
                  <p>No matching country for &ldquo;{searchQuery.trim()}&rdquo;.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setHighlightedIndex(0);
                      searchInputRef.current?.focus();
                    }}
                    className="mt-1.5 font-medium text-[#0c3976] hover:underline"
                  >
                    Show all countries
                  </button>
                </li>
              ) : (
                filteredCountries.map((country, index) => {
                  const isSelected = country.id === selectedCountry?.id;
                  const isHighlighted = index === highlightedIndex;
                  const shortCode = getDisplayCountryShortCode(country);

                  return (
                    <li key={country.id} role="presentation">
                      <button
                        ref={(el) => {
                          optionRefs.current[index] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        onClick={() => handleSelectCountry(country)}
                        className={`auth-country-option ${
                          isHighlighted
                            ? 'bg-blue-50 text-[#0c3976]'
                            : isSelected
                              ? 'bg-slate-50 text-slate-900'
                              : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="w-6 shrink-0 text-left text-xs font-semibold uppercase tracking-wide text-[#0c3976] tabular-nums">
                            {shortCode}
                          </span>
                          <span
                            className={`truncate text-xs sm:text-sm ${
                              isSelected ? 'font-semibold text-slate-900' : 'font-normal'
                            }`}
                          >
                            {country.countryName}
                          </span>
                        </span>

                        <span className="flex shrink-0 items-center gap-1.5 pl-2">
                          <span className="text-xs font-medium text-slate-500 tabular-nums">
                            {country.phoneIsdCode}
                          </span>
                          <span className="inline-flex w-3.5 items-center justify-center">
                            {isSelected && (
                              <Check size={14} className="text-[#0c3976]" aria-hidden="true" />
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>

      {error && (
        <p id={`${mobileInputId}-error`} className="text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
