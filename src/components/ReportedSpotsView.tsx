import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Clock,
  Plus,
  Search,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import type { CleanupSpot, SpotStatus } from '../types';
import { ResilientImage } from './ResilientImage';
import { BotanicalWaveBackdrop } from './EcoIllustrations';
import {
  LocationFilter,
  type CityOption,
  type CountryOption,
  type SuburbOption,
} from './LocationFilter';
import { formatKmAway, haversineKm, inferGlobalLocation } from '../utils/location';
import { formatRelativeTime } from '../utils/formatters';

interface ReportedSpotsViewProps {
  spots: CleanupSpot[];
  loading: boolean;
  userLocation: { lat: number; lng: number } | null;
  countryFilter: string;
  cityFilter: string;
  suburbFilter: string;
  onChangeCountry: (country: string) => void;
  onChangeCity: (city: string) => void;
  onChangeSuburb: (suburb: string) => void;
  onClearRegionFilter: () => void;
  onOpenReportModal: () => void;
  onSelectSpot: (spot: CleanupSpot) => void;
  onUpvoteSpot: (spotId: string) => void;
  onRouteToSpot?: (spot: CleanupSpot) => void;
  onBackToMap?: () => void;
}

export function ReportedSpotsView({
  spots,
  loading,
  userLocation,
  countryFilter,
  cityFilter,
  suburbFilter,
  onChangeCountry,
  onChangeCity,
  onChangeSuburb,
  onClearRegionFilter,
  onOpenReportModal,
  onSelectSpot,
  onUpvoteSpot,
  onBackToMap,
}: ReportedSpotsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | SpotStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cardPhotoIndex, setCardPhotoIndex] = useState<Record<string, number>>({});

  const { countryOptions, cityOptions, suburbOptions } = useMemo(() => {
    const countryMap = new Map<string, number>();
    const cityMap = new Map<string, CityOption>();
    const suburbMap = new Map<string, SuburbOption>();

    spots.forEach((spot) => {
      const loc = inferGlobalLocation(spot);
      countryMap.set(loc.country, (countryMap.get(loc.country) || 0) + 1);

      const cityKey = `${loc.country}::${loc.city}`;
      const existingCity = cityMap.get(cityKey);
      if (existingCity) {
        existingCity.count += 1;
      } else {
        cityMap.set(cityKey, { name: loc.city, country: loc.country, count: 1 });
      }

      const subKey = `${loc.country}::${loc.city}::${loc.suburb}`;
      const existingSub = suburbMap.get(subKey);
      if (existingSub) {
        existingSub.count += 1;
      } else {
        suburbMap.set(subKey, {
          name: loc.suburb,
          city: loc.city,
          country: loc.country,
          count: 1,
        });
      }
    });

    const countries: CountryOption[] = Array.from(countryMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return {
      countryOptions: countries,
      cityOptions: Array.from(cityMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      suburbOptions: Array.from(suburbMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    };
  }, [spots]);

  const statusCounts = useMemo(() => {
    const counts = { all: 0, needs_cleanup: 0, scheduled: 0, cleaned: 0 };
    const q = searchQuery.trim().toLowerCase();
    spots.forEach((spot) => {
      const loc = inferGlobalLocation(spot);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return;
      if (q) {
        const hay = `${spot.title} ${spot.description} ${spot.neighborhood} ${spot.address} ${loc.country} ${loc.city} ${loc.suburb} ${spot.wasteTypes.join(
          ' '
        )}`.toLowerCase();
        if (!hay.includes(q)) return;
      }
      counts.all += 1;
      counts[spot.status] += 1;
    });
    return counts;
  }, [spots, countryFilter, cityFilter, suburbFilter, searchQuery]);

  const filteredSpots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = spots.filter((spot) => {
      const loc = inferGlobalLocation(spot);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return false;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return false;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return false;
      if (statusFilter !== 'all' && spot.status !== statusFilter) return false;
      if (q) {
        const hay = `${spot.title} ${spot.description} ${spot.neighborhood} ${spot.address} ${loc.country} ${loc.city} ${loc.suburb} ${spot.wasteTypes.join(
          ' '
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (!userLocation) return matched;
    return [...matched].sort(
      (a, b) =>
        haversineKm(userLocation.lat, userLocation.lng, a.lat, a.lng) -
        haversineKm(userLocation.lat, userLocation.lng, b.lat, b.lng)
    );
  }, [spots, countryFilter, cityFilter, suburbFilter, statusFilter, searchQuery, userLocation]);

  const hasActiveFilter =
    countryFilter !== 'all' ||
    cityFilter !== 'all' ||
    suburbFilter !== 'all' ||
    statusFilter !== 'all' ||
    Boolean(searchQuery.trim());

  const statusTabs: { id: 'all' | SpotStatus; label: string; mobileLabel: string; count: number }[] = [
    { id: 'all', label: 'All Spots', mobileLabel: 'All', count: statusCounts.all },
    { id: 'needs_cleanup', label: 'Needs Cleanup', mobileLabel: 'Open', count: statusCounts.needs_cleanup },
    { id: 'scheduled', label: 'Scheduled', mobileLabel: 'Scheduled', count: statusCounts.scheduled },
    { id: 'cleaned', label: 'Cleaned', mobileLabel: 'Cleaned', count: statusCounts.cleaned },
  ];

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-[#B5D294] pb-24 md:pb-12 relative">
      <BotanicalWaveBackdrop className="fixed inset-0 w-full h-full pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-5 space-y-3 sm:space-y-4">
        {/* Compact Header & Filters */}
        <section className="relative z-20 bg-white rounded-[18px] sm:rounded-[24px] px-3 py-2.5 sm:p-5 shadow-sm space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              {onBackToMap && (
                <button
                  type="button"
                  onClick={onBackToMap}
                  aria-label="Back to Map"
                  className="h-7 sm:h-9 px-2.5 sm:px-3.5 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 sm:gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                  <span>Back</span>
                </button>
              )}
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-2xl font-bold tracking-tight text-[#111512] truncate">
                  Reported <span className="text-[#4E8C56]">Spots</span>
                </h1>
                <p className="hidden sm:block text-xs text-[#5E6B5C] truncate mt-0.5">
                  Explore litter hotspots, upvote priority sites, get directions, or organize a cleanup job.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenReportModal}
                className="h-7 sm:h-9 px-3 sm:px-4 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Report Spot</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-2.5 pt-2 sm:pt-2.5 border-t border-[#E6EEDF]">
            {/* Search & Location Filter (inline single row on mobile) */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
              <label className="flex items-center gap-1.5 flex-1 min-w-0 sm:flex-none sm:w-80 h-8 sm:h-9 px-2.5 sm:px-3 bg-[#FBFDF8] border border-[#C8D7B2] rounded-full focus-within:bg-white focus-within:border-[#28643E] transition-colors">
                <Search
                  className="w-3.5 h-3.5 text-[#5E6B5C] shrink-0"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search street, area, waste..."
                  aria-label="Search reported spots"
                  className="flex-1 min-w-0 py-0 bg-transparent text-xs text-[#111512] placeholder:text-[#8E9B87] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="p-0.5 text-[#5E6B5C] hover:text-[#111512] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </label>

              <LocationFilter
                selectedCountry={countryFilter}
                selectedCity={cityFilter}
                selectedSuburb={suburbFilter}
                countryOptions={countryOptions}
                cityOptions={cityOptions}
                suburbOptions={suburbOptions}
                onChangeCountry={onChangeCountry}
                onChangeCity={onChangeCity}
                onChangeSuburb={onChangeSuburb}
                onClearAll={onClearRegionFilter}
                align="right"
              />
            </div>

            {/* Status Dropdown Toggle */}
            <div className="relative inline-flex items-center self-start lg:self-auto shrink-0">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | SpotStatus)}
                aria-label="Filter reported spots by status"
                className="appearance-none h-8 sm:h-9 pl-3 pr-8 text-[11px] sm:text-xs font-semibold bg-[#FBFDF8] hover:bg-white border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
              >
                {statusTabs.map((tab) => (
                  <option key={tab.id} value={tab.id}>
                    {tab.label} ({tab.count})
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-[#5E6B5C] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>
          </div>
        </section>

        {/* Grid of Reported Spots */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5 lg:gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
              <div
                key={idx}
                className="aspect-[4/4.5] w-full rounded-[18px] sm:rounded-[22px] bg-[#E3ECD8] animate-pulse"
              />
            ))}
          </div>
        ) : filteredSpots.length === 0 ? (
          <div className="bg-white rounded-[28px] p-8 text-center space-y-3 shadow-sm">
            <p className="text-sm font-bold text-[#111512]">No reported spots match your filter</p>
            <p className="text-xs text-[#5E6B5C] max-w-sm mx-auto leading-relaxed">
              Clear your search, country, or status filter, or report a new site needing cleanup.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    onClearRegionFilter();
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={onOpenReportModal}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full cursor-pointer"
              >
                Report Spot
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5 lg:gap-4">
            {filteredSpots.map((spot) => {
              const loc = inferGlobalLocation(spot);
              const distKm = userLocation
                ? haversineKm(userLocation.lat, userLocation.lng, spot.lat, spot.lng)
                : null;
              const spotPhotos = (
                spot.status === 'cleaned' && spot.afterPhotoUrl
                  ? [spot.afterPhotoUrl, spot.photoUrl]
                  : [spot.photoUrl, ...(spot.afterPhotoUrl ? [spot.afterPhotoUrl] : [])]
              ).filter(Boolean);
              const activePhotoIdx = Math.min(
                cardPhotoIndex[spot.id] || 0,
                Math.max(spotPhotos.length - 1, 0)
              );
              const activePhotoUrl = spotPhotos[activePhotoIdx] || spot.photoUrl;
              const statusBadgeLabel =
                spot.status === 'cleaned'
                  ? 'Cleaned'
                  : spot.isOwner
                  ? 'Your Post'
                  : spot.status === 'scheduled'
                  ? 'Scheduled'
                  : 'Needs Cleanup';
              const rightMetricLabel =
                spot.status === 'cleaned' && spot.bagsCollected
                  ? `${spot.bagsCollected} bags`
                  : spot.priority === 'high'
                  ? 'High'
                  : spot.priority === 'medium'
                  ? 'Med'
                  : 'Low';

              return (
                <article
                  key={spot.id}
                  onClick={() => onSelectSpot(spot)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectSpot(spot);
                    }
                  }}
                  className="group relative aspect-[4/4.5] w-full rounded-[18px] sm:rounded-[22px] overflow-hidden bg-[#0E150F] text-left cursor-pointer transition-all shadow-[0_10px_26px_-10px_rgba(17,21,18,0.28)] hover:shadow-[0_16px_36px_-10px_rgba(17,21,18,0.38)] flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111512]"
                >
                  {/* Full-Bleed Background Photo */}
                  <ResilientImage
                    src={activePhotoUrl}
                    alt={spot.title}
                    fallbackLabel={spot.neighborhood}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />

                  {/* Smooth Deep Olive/Charcoal Bottom Vignette */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#0D140E] via-[#0D140E]/82 via-[36%] to-black/15 pointer-events-none"
                  />

                  {/* Top-Left Translucent Status Pill */}
                  <div className="relative z-10 p-2.5 sm:p-3 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 sm:py-1 rounded-full backdrop-blur-md text-[10px] sm:text-[11px] font-medium tracking-tight border ${
                        spot.status === 'cleaned'
                          ? 'bg-[#28643E]/85 text-white border-white/20'
                          : spot.isOwner || spot.status === 'scheduled'
                          ? 'bg-[#111512]/75 text-[#F6D155] border-white/20'
                          : 'bg-black/35 text-white/95 border-white/15'
                      }`}
                    >
                      {statusBadgeLabel}
                    </span>
                  </div>

                  {/* Bottom Overlay Metadata Block */}
                  <div className="relative z-10 px-2.5 pb-2.5 sm:px-3.5 sm:pb-3.5 pt-4 space-y-2 text-white">
                    {spotPhotos.length > 1 && (
                      <div className="flex items-center justify-center gap-1">
                        {spotPhotos.map((_, dotIdx) => (
                          <button
                            key={dotIdx}
                            type="button"
                            aria-label={`View photo ${dotIdx + 1}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCardPhotoIndex((prev) => ({ ...prev, [spot.id]: dotIdx }));
                            }}
                            className={`h-1 sm:h-1.5 rounded-full transition-all cursor-pointer ${
                              dotIdx === activePhotoIdx
                                ? 'w-3 bg-white'
                                : 'w-1 sm:w-1.5 bg-white/45 hover:bg-white/70'
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-display text-xs sm:text-[13px] lg:text-sm font-semibold text-white leading-snug truncate">
                          {spot.title}
                        </h2>
                        <p className="text-[10px] sm:text-[11px] text-white/75 truncate mt-0.5">
                          {loc.suburb !== loc.city
                            ? `${loc.suburb}, ${loc.city}`
                            : `${loc.city}, ${loc.country}`}
                          {distKm !== null ? ` · ${formatKmAway(distKm)}` : ''}
                        </p>
                      </div>

                      <span className="font-display text-xs sm:text-[13px] lg:text-sm font-bold text-white tabular-nums whitespace-nowrap shrink-0">
                        {rightMetricLabel}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-white/15 grid grid-cols-3 divide-x divide-white/15 text-[10px] sm:text-[11px] text-white/90">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpvoteSpot(spot.id);
                        }}
                        aria-label={`Support priority for ${spot.title} (${spot.upvotes} votes)`}
                        className="flex items-center gap-1 pr-1.5 min-w-0 hover:text-[#F6D155] transition-colors cursor-pointer text-left"
                      >
                        <ThumbsUp className="w-3 h-3 text-white/70 shrink-0" aria-hidden="true" />
                        <span className="font-semibold tabular-nums truncate">
                          {spot.upvotes}
                        </span>
                      </button>

                      <div className="flex items-center justify-center gap-1 px-1.5 min-w-0">
                        <Trash2 className="w-3 h-3 text-white/65 shrink-0" aria-hidden="true" />
                        <span className="font-semibold truncate">
                          {spot.wasteTypes[0] || 'Mixed'}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-1 pl-1.5 min-w-0">
                        <Clock className="w-3 h-3 text-white/65 shrink-0" aria-hidden="true" />
                        <span className="font-semibold tabular-nums truncate">
                          {formatRelativeTime(spot.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
