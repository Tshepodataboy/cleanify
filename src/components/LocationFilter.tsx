import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Check, ChevronDown, Globe, MapPin, RotateCcw, SlidersHorizontal } from 'lucide-react';

export interface CountryOption {
  name: string;
  count: number;
}

export interface CityOption {
  name: string;
  country: string;
  count: number;
}

export interface SuburbOption {
  name: string;
  city: string;
  country: string;
  count: number;
}

interface LocationFilterProps {
  selectedCountry: string;
  selectedCity: string;
  selectedSuburb: string;
  countryOptions: CountryOption[];
  cityOptions: CityOption[];
  suburbOptions: SuburbOption[];
  onChangeCountry: (country: string) => void;
  onChangeCity: (city: string) => void;
  onChangeSuburb: (suburb: string) => void;
  onClearAll: () => void;
  align?: 'left' | 'right';
  triggerMode?: 'default' | 'dark-pill' | 'icon-only';
}

interface PopoverPosition {
  isMobile: boolean;
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxBodyHeight: number;
}

export function LocationFilter({
  selectedCountry,
  selectedCity,
  selectedSuburb,
  countryOptions,
  cityOptions,
  suburbOptions,
  onChangeCountry,
  onChangeCity,
  onChangeSuburb,
  onClearAll,
  align = 'left',
  triggerMode = 'default',
}: LocationFilterProps) {
  const [open, setOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState<PopoverPosition | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const computePosition = useCallback((): PopoverPosition | null => {
    if (typeof window === 'undefined') return null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (vw < 640) {
      return {
        isMobile: true,
        left: 12,
        width: Math.max(240, vw - 24),
        maxBodyHeight: Math.min(440, Math.max(200, Math.round(vh * 0.56))),
      };
    }

    const anchor = triggerRef.current || containerRef.current;
    if (!anchor) return null;
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(376, vw - 24);
    const rawLeft = align === 'right' ? rect.right - width : rect.left;
    const left = Math.max(12, Math.min(rawLeft, vw - width - 12));

    const spaceBelow = vh - rect.bottom - 16;
    const spaceAbove = rect.top - 16;

    if (spaceBelow >= 280 || spaceBelow >= spaceAbove) {
      const top = Math.max(12, Math.min(rect.bottom + 8, vh - 220));
      const maxBodyHeight = Math.min(440, Math.max(160, vh - top - 116));
      return { isMobile: false, top, left, width, maxBodyHeight };
    }

    const bottom = Math.max(12, vh - rect.top + 8);
    const maxBodyHeight = Math.min(440, Math.max(160, vh - bottom - 116));
    return { isMobile: false, bottom, left, width, maxBodyHeight };
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      setPopoverPos(computePosition());
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, computePosition]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        (containerRef.current && containerRef.current.contains(target)) ||
        (dialogRef.current && dialogRef.current.contains(target))
      ) {
        return;
      }
      setOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const handleToggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setPopoverPos(computePosition());
      }
      return next;
    });
  };

  const hasActiveFilter =
    selectedCountry !== 'all' || selectedCity !== 'all' || selectedSuburb !== 'all';

  const visibleCities =
    selectedCountry === 'all'
      ? cityOptions
      : cityOptions.filter((c) => c.country === selectedCountry);

  const visibleSuburbs = suburbOptions.filter((s) => {
    if (selectedCountry !== 'all' && s.country !== selectedCountry) return false;
    if (selectedCity !== 'all' && s.city !== selectedCity) return false;
    return true;
  });

  const activeParts: string[] = [];
  if (selectedCountry !== 'all') activeParts.push(selectedCountry);
  if (selectedCity !== 'all') activeParts.push(selectedCity);
  if (selectedSuburb !== 'all' && selectedSuburb !== selectedCity) {
    activeParts.push(selectedSuburb);
  }
  const buttonText =
    activeParts.length > 0 ? activeParts.join(' · ') : 'Filter: Country · City · Area';
  const darkPillText =
    activeParts.length > 0 ? activeParts.slice(-2).join(', ') : 'Worldwide';
  const mobileButtonText =
    activeParts.length > 0 ? activeParts[activeParts.length - 1] : 'Area';

  const dialogPortal =
    open && popoverPos && typeof document !== 'undefined'
      ? createPortal(
          <>
            {popoverPos.isMobile && (
              <div
                className="fixed inset-0 z-[60] bg-[#111512]/35"
                aria-hidden="true"
                onClick={() => setOpen(false)}
              />
            )}
            <div
              ref={dialogRef}
              role="dialog"
              aria-label="Filter by country, city, and neighborhood"
              style={
                popoverPos.isMobile
                  ? undefined
                  : {
                      left: popoverPos.left,
                      width: popoverPos.width,
                      ...(popoverPos.top !== undefined
                        ? { top: popoverPos.top }
                        : { bottom: popoverPos.bottom }),
                    }
              }
              className={
                popoverPos.isMobile
                  ? 'fixed inset-x-3 bottom-3 z-[70] bg-white border border-[#DCE7CE] rounded-3xl shadow-2xl overflow-hidden'
                  : 'fixed z-[70] bg-white border border-[#DCE7CE] rounded-3xl shadow-xl overflow-hidden'
              }
            >
              <div className="px-4 py-3 border-b border-[#DCE7CE] flex items-center justify-between gap-2 bg-[#F4F8EE]">
                <div>
                  <p className="text-xs font-semibold text-[#111512]">
                    Global Location Filter
                  </p>
                  <p className="text-[11px] text-[#5E6B5C]">
                    Filter by country, city, and neighborhood
                  </p>
                </div>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer shrink-0"
                  >
                    Reset all
                  </button>
                )}
              </div>

              <div
                className="p-4 space-y-4 overflow-y-auto"
                style={{ maxHeight: popoverPos.maxBodyHeight }}
              >
                {/* 1. Country */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#111512] flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                      <span>1. Country / Region</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeCountry('all')}
                      className={`text-xs font-medium cursor-pointer ${
                        selectedCountry === 'all'
                          ? 'text-[#28643E] font-semibold'
                          : 'text-[#5E6B5C] hover:text-[#111512]'
                      }`}
                    >
                      All Countries
                    </button>
                  </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {countryOptions.map((country) => {
                    const active = selectedCountry === country.name;
                    return (
                      <button
                        key={country.name}
                        type="button"
                        onClick={() => onChangeCountry(active ? 'all' : country.name)}
                        className={`px-3 py-2 text-left rounded-xl border text-xs transition-colors flex items-center justify-between gap-1.5 cursor-pointer ${
                          active
                            ? 'bg-[#28643E] text-white border-[#28643E] font-semibold'
                            : 'bg-white text-[#111512] border-[#DCE7CE] hover:border-[#A9C689] hover:bg-[#F4F8EE]'
                        }`}
                      >
                        <span className="truncate">{country.name}</span>
                        <span
                          className={`font-mono tabular-nums text-[11px] shrink-0 ${
                            active ? 'text-white/80' : 'text-[#7B8C74]'
                          }`}
                        >
                          {country.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. City */}
              <div className="space-y-2 pt-3 border-t border-[#DCE7CE]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111512] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                    <span>2. City / Metro</span>
                  </span>
                  {selectedCity !== 'all' && (
                    <button
                      type="button"
                      onClick={() => onChangeCity('all')}
                      className="text-xs font-medium text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                    >
                      All cities
                    </button>
                  )}
                </div>

                {visibleCities.length === 0 ? (
                  <p className="text-xs text-[#5E6B5C] py-1">
                    No reported cities in {selectedCountry} yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeCity('all')}
                      className={`px-3 py-1.5 text-xs rounded-full border transition-colors cursor-pointer ${
                        selectedCity === 'all'
                          ? 'bg-[#111512] text-white border-[#111512] font-semibold'
                          : 'bg-white text-[#5E6B5C] border-[#DCE7CE] hover:bg-[#F4F8EE]'
                      }`}
                    >
                      All Cities
                    </button>
                    {visibleCities.map((city) => {
                      const active = selectedCity === city.name;
                      return (
                        <button
                          key={`${city.country}-${city.name}`}
                          type="button"
                          onClick={() => onChangeCity(active ? 'all' : city.name)}
                          className={`px-3 py-1.5 text-xs rounded-full border transition-colors flex items-center gap-1.5 cursor-pointer ${
                            active
                              ? 'bg-[#D96D20] text-white border-[#D96D20] font-semibold'
                              : 'bg-white text-[#111512] border-[#DCE7CE] hover:bg-[#F4F8EE]'
                          }`}
                        >
                          <span>{city.name}</span>
                          <span
                            className={`font-mono tabular-nums text-[11px] ${
                              active ? 'text-white/85' : 'text-[#7B8C74]'
                            }`}
                          >
                            {city.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Neighborhood / Suburb */}
              <div className="space-y-2 pt-3 border-t border-[#DCE7CE]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111512] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                    <span>3. Neighborhood / Suburb</span>
                  </span>
                  {selectedSuburb !== 'all' && (
                    <button
                      type="button"
                      onClick={() => onChangeSuburb('all')}
                      className="text-xs font-medium text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                    >
                      All areas
                    </button>
                  )}
                </div>

                {visibleSuburbs.length === 0 ? (
                  <p className="text-xs text-[#5E6B5C] py-1">
                    No reported areas match this selection yet.
                  </p>
                ) : (
                  <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                    <button
                      type="button"
                      onClick={() => onChangeSuburb('all')}
                      className={`w-full px-3 py-1.5 text-xs rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selectedSuburb === 'all'
                          ? 'bg-[#F4F8EE] text-[#111512] font-semibold'
                          : 'text-[#5E6B5C] hover:bg-[#F8FAF4] hover:text-[#111512]'
                      }`}
                    >
                      <span>
                        {selectedCity !== 'all'
                          ? `All Areas in ${selectedCity}`
                          : selectedCountry !== 'all'
                          ? `All Areas in ${selectedCountry}`
                          : 'All Areas Worldwide'}
                      </span>
                      {selectedSuburb === 'all' && (
                        <Check className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
                      )}
                    </button>

                    {visibleSuburbs.map((sub) => {
                      const active = selectedSuburb === sub.name;
                      return (
                        <button
                          key={`${sub.country}-${sub.city}-${sub.name}`}
                          type="button"
                          onClick={() => onChangeSuburb(active ? 'all' : sub.name)}
                          className={`w-full px-3 py-1.5 text-xs rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#EAF3DD] text-[#1D5636] font-semibold'
                              : 'text-[#111512] hover:bg-[#F8FAF4]'
                          }`}
                        >
                          <span className="truncate">
                            {sub.name}
                            {selectedCity === 'all' && sub.city !== sub.name ? (
                              <span className="text-[#7B8C74] font-normal"> · {sub.city}</span>
                            ) : null}
                          </span>
                          <span className="flex items-center gap-2 shrink-0">
                            <span className="font-mono tabular-nums text-[11px] text-[#7B8C74]">
                              {sub.count}
                            </span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-4 py-2.5 border-t border-[#DCE7CE] bg-[#F4F8EE] flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#5E6B5C] truncate">
                {hasActiveFilter
                  ? activeParts.join(' · ')
                  : `Showing ${countryOptions.length} ${
                      countryOptions.length === 1 ? 'country' : 'countries'
                    }`}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </>,
        document.body
      )
      : null;

  return (
    <div ref={containerRef} className="relative inline-flex items-center gap-1 sm:gap-1.5 shrink-0 max-w-full">
      {triggerMode === 'dark-pill' ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggleOpen}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label="Filter by country, city, or neighborhood"
          className="inline-flex items-center gap-2 cursor-pointer max-w-[240px]"
        >
          <span className="w-9 h-9 rounded-full bg-[#F4F8EE] border border-[#DCE7CE] text-[#28643E] flex items-center justify-center shrink-0">
            {hasActiveFilter ? (
              <MapPin className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Globe className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
          <span className="px-3.5 py-2 rounded-full bg-[#111512] text-white text-xs font-semibold truncate flex items-center gap-1.5">
            <span className="truncate">{darkPillText}</span>
            <ChevronDown
              className={`w-3 h-3 shrink-0 text-white/75 transition-transform ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </span>
        </button>
      ) : triggerMode === 'icon-only' ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggleOpen}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label="Filter by country, city, or neighborhood"
          title="Filter by country, city, or neighborhood"
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
            hasActiveFilter
              ? 'bg-[#D96D20] text-white'
              : 'text-[#28643E] hover:bg-[#EAF3DD]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggleOpen}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`h-8 sm:h-9 flex items-center gap-1.5 px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-semibold rounded-full border transition-colors whitespace-nowrap cursor-pointer max-w-[128px] sm:max-w-[290px] ${
            hasActiveFilter
              ? 'bg-[#EAF3DD] text-[#1D5636] border-[#A9C689] hover:bg-[#DCE9C8]'
              : 'bg-white text-[#111512] border-[#C8D7B2] hover:bg-[#F4F8EE]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-[#28643E]" aria-hidden="true" />
          <span className="sm:hidden truncate">{mobileButtonText}</span>
          <span className="hidden sm:inline truncate">{buttonText}</span>
          <ChevronDown
            className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      )}

      {hasActiveFilter && triggerMode === 'default' && (
        <button
          type="button"
          onClick={onClearAll}
          title="Reset country, city, and area filter"
          aria-label="Reset country, city, and area filter"
          className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center text-[#5E6B5C] hover:text-[#111512] bg-white hover:bg-[#F4F8EE] border border-[#C8D7B2] rounded-full transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}

      {dialogPortal}
    </div>
  );
}
