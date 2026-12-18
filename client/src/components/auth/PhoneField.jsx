import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import {
  POPULAR_COUNTRIES,
  countries,
  countryMap,
  formatPhoneInput,
  getCountry,
  getPhoneExample,
  parsePhoneNumber,
} from '../../utils/phone';
import { cn } from '../../utils/cn';

const popularSet = new Set(POPULAR_COUNTRIES);
const popularCountries = POPULAR_COUNTRIES.map((iso2) => countryMap.get(iso2)).filter(Boolean);
const otherCountries = countries.filter((country) => !popularSet.has(country.iso2));

const SEARCH_ALIASES = {
  uk: 'GB',
  'great britain': 'GB',
  'united kingdom': 'GB',
  usa: 'US',
  'united states': 'US',
  uae: 'AE',
  'united arab emirates': 'AE',
  'ivory coast': 'CI',
  'south korea': 'KR',
  'north korea': 'KP',
};

function normalizeSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function CountryOption({ option, selected, active, onSelect, onHover }) {
  return (
    <button
      type="button"
      role="option"
      tabIndex={-1}
      aria-selected={selected}
      data-active={active ? 'true' : 'false'}
      onMouseEnter={onHover}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition',
        active ? 'bg-royal-50' : 'hover:bg-mist'
      )}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-mist text-[9px] font-extrabold tracking-wide text-ink/50">
        {option.iso2}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">{option.name}</span>
      <span className="shrink-0 text-[11px] font-bold tabular-nums text-ink/40">+{option.dialCode}</span>
      {selected ? (
        <Check size={14} className="shrink-0 text-royal-600" />
      ) : (
        <span className="w-3.5 shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}

export default function PhoneField({
  id,
  name,
  country,
  onCountryChange,
  value,
  onChange,
  onBlur,
  inputRef,
  error,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);

  const selected = getCountry(country);

  const searchResults = useMemo(() => {
    const term = normalizeSearch(query.trim());
    if (!term) return [];
    const dialQuery = term.replace(/\D/g, '');
    const alias = SEARCH_ALIASES[term];
    return countries.filter((option) => {
      if (alias && option.iso2 === alias) return true;
      if (normalizeSearch(option.name).includes(term)) return true;
      if (option.iso2.toLowerCase() === term) return true;
      if (dialQuery.length >= 2 && option.dialCode.startsWith(dialQuery)) return true;
      return false;
    });
  }, [query]);

  const flatOptions = query.trim() ? searchResults : [...popularCountries, ...otherCountries];

  useEffect(() => {
    if (!open) return;
    if (query.trim()) {
      setActiveIndex(0);
      return;
    }
    const options = [...popularCountries, ...otherCountries];
    const selectedIndex = options.findIndex((option) => option.iso2 === country);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
  }, [open, query, country]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const active = listRef.current?.querySelector('[data-active="true"]');
    active?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open, query]);

  const closeDropdown = () => {
    setOpen(false);
    setQuery('');
  };

  const toggleDropdown = () => {
    if (open) {
      closeDropdown();
      return;
    }
    setOpen(true);
  };

  const selectCountry = (iso2) => {
    onCountryChange(iso2);
    closeDropdown();
    window.setTimeout(() => document.getElementById(id)?.focus(), 0);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, Math.max(flatOptions.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = flatOptions[activeIndex] || flatOptions[0];
      if (option) selectCountry(option.iso2);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeDropdown();
      triggerRef.current?.focus();
    }
  };

  const handleChange = (event) => {
    const raw = event.target.value;
    const clean = raw.replace(/[^\d+\s().-]/g, '');
    const previous = String(value || '');
    const deleting =
      clean.length < previous.length ||
      clean.replace(/\D/g, '').length < previous.replace(/\D/g, '').length;
    onChange(deleting ? clean : formatPhoneInput(clean, country));
  };

  const handlePaste = (event) => {
    const text = event.clipboardData?.getData('text') || '';
    if (!text.trim().startsWith('+')) return;
    const parsed = parsePhoneNumber(text);
    if (!parsed?.isValid() || !parsed.country) return;
    event.preventDefault();
    onCountryChange(parsed.country);
    onChange(parsed.formatNational());
  };

  const handleRootBlur = (event) => {
    if (!rootRef.current?.contains(event.relatedTarget)) closeDropdown();
  };

  const renderOption = (option, index) => (
    <CountryOption
      key={option.iso2}
      option={option}
      selected={option.iso2 === country}
      active={index === activeIndex}
      onSelect={() => selectCountry(option.iso2)}
      onHover={() => setActiveIndex(index)}
    />
  );

  const example = getPhoneExample(country);

  return (
    <div ref={rootRef} onBlur={handleRootBlur} className="relative">
      <div
        className={cn(
          'flex overflow-hidden rounded-2xl border bg-white transition focus-within:border-royal/60 focus-within:ring-4 focus-within:ring-royal/10',
          error ? 'border-red-400' : 'border-ink/12'
        )}
      >
        <button
          type="button"
          ref={triggerRef}
          onClick={toggleDropdown}
          onKeyDown={(event) => {
            if (event.key === 'Escape') closeDropdown();
          }}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-country-listbox`}
          aria-label={`Country code: ${selected.name} plus ${selected.dialCode}`}
          className="flex shrink-0 items-center gap-1.5 border-r border-ink/[0.07] bg-mist/60 px-3 text-sm font-bold text-ink/60 transition hover:bg-mist focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-royal/30"
        >
          <span className="rounded bg-white px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-ink/50 shadow-sm">
            {selected.iso2}
          </span>
          <span className="tabular-nums">+{selected.dialCode}</span>
          <ChevronDown size={13} className={cn('text-ink/35 transition', open && 'rotate-180')} />
        </button>
        <input
          id={id}
          name={name}
          ref={inputRef}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={example || 'Phone number'}
          maxLength={24}
          aria-invalid={error ? 'true' : undefined}
          className="min-w-0 flex-1 bg-transparent px-3.5 py-3.5 text-sm font-semibold tracking-wide text-ink outline-none placeholder:font-normal placeholder:text-ink/30"
          value={value || ''}
          onChange={handleChange}
          onPaste={handlePaste}
          onBlur={onBlur}
        />
      </div>

      {open ? (
        <div className="absolute left-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-soft">
          <div className="border-b border-ink/[0.06] p-2.5">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/30"
              />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search country or code"
                aria-label="Search countries"
                role="combobox"
                aria-expanded="true"
                aria-controls={`${id}-country-listbox`}
                aria-autocomplete="list"
                className="w-full rounded-xl border border-ink/[0.07] bg-mist py-2.5 pl-9 pr-3 text-xs font-semibold text-ink outline-none placeholder:font-normal placeholder:text-ink/35 focus:border-royal/40 focus:bg-white focus:ring-4 focus:ring-royal/10"
              />
            </div>
          </div>

          <div
            ref={listRef}
            id={`${id}-country-listbox`}
            role="listbox"
            aria-label="Countries"
            className="max-h-72 overflow-y-auto p-1.5"
          >
            {query.trim() ? (
              searchResults.length ? (
                searchResults.map((option, index) => renderOption(option, index))
              ) : (
                <p className="px-3 py-6 text-center text-xs font-medium text-ink/40">
                  No countries match “{query.trim()}”.
                </p>
              )
            ) : (
              <>
                <p className="px-2.5 pb-1 pt-2 text-[9px] font-extrabold uppercase tracking-[0.16em] text-ink/30">
                  Popular
                </p>
                {popularCountries.map((option, index) => renderOption(option, index))}
                <p className="px-2.5 pb-1 pt-2 text-[9px] font-extrabold uppercase tracking-[0.16em] text-ink/30">
                  All countries
                </p>
                {otherCountries.map((option, index) =>
                  renderOption(option, popularCountries.length + index)
                )}
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
