import { ArrowRight, ChevronDown, MapPin, Plus, RotateCcw, ThumbsUp } from 'lucide-react';
import type {
  CleanupEvent,
  CleanupSpot,
  NicheCategoryId,
  RecyclableListing,
  RecyclingCompany,
  SpotStatus,
} from '../types';
import {
  NICHE_FOCUS_CATEGORIES,
  getNicheCategoryLabel,
  inferCompanyRecycleCategory,
  inferListingRecycleCategory,
} from '../constants/nicheFocus';
import type { SearchedSuburbPin } from './CleanupMap';
import { ResilientImage } from './ResilientImage';
import { inferGlobalLocation } from '../utils/location';
import {
  formatRelativeTime,
  getPriorityLabel,
  getPriorityTextClass,
  getStatusLabel,
  getStatusTextClass,
} from '../utils/formatters';

export type MapFilterCategory = 'jobs' | 'spots' | 'recycle';
export type JobListFilter = 'all' | 'open_slots' | 'full' | 'paid';
export type RecycleListFilter = 'all' | NicheCategoryId;

interface SpotListPanelProps {
  activeCategory: MapFilterCategory;
  onCategoryChange: (category: MapFilterCategory) => void;
  spots: CleanupSpot[];
  events: CleanupEvent[];
  companies: RecyclingCompany[];
  listings: RecyclableListing[];
  selectedSpotId: string | null;
  selectedEventId?: string | null;
  selectedRecycleId?: string | null;
  statusFilter: 'all' | SpotStatus;
  jobFilter: JobListFilter;
  recycleFilter: RecycleListFilter;
  countryFilter: string;
  cityFilter: string;
  suburbFilter: string;
  onStatusFilterChange: (filter: 'all' | SpotStatus) => void;
  onJobFilterChange: (filter: JobListFilter) => void;
  onRecycleFilterChange: (filter: RecycleListFilter) => void;
  onClearRegionFilter: () => void;
  onSelectSpot: (spot: CleanupSpot) => void;
  onSelectEvent: (event: CleanupEvent) => void;
  onSelectCompany: (company: RecyclingCompany) => void;
  onSelectListing: (listing: RecyclableListing) => void;
  onUpvoteSpot: (spotId: string) => void;
  onOpenReportModal: () => void;
  onOpenSellModal?: () => void;
  onNavigateToMainPage?: (tab: 'board' | 'spots' | 'recycle') => void;
  searchedSuburbPin?: SearchedSuburbPin | null;
  onViewSearchedSuburbOnMap?: () => void;
  onReportAtSearchedSuburb?: (loc: SearchedSuburbPin) => void;
  loading: boolean;
}

export function SpotListPanel({
  activeCategory,
  onCategoryChange,
  spots,
  events,
  companies,
  listings,
  selectedSpotId,
  selectedEventId = null,
  selectedRecycleId = null,
  statusFilter,
  jobFilter,
  recycleFilter,
  countryFilter,
  cityFilter,
  suburbFilter,
  onStatusFilterChange,
  onJobFilterChange,
  onRecycleFilterChange,
  onClearRegionFilter,
  onSelectSpot,
  onSelectEvent,
  onSelectCompany,
  onSelectListing,
  onUpvoteSpot,
  onOpenReportModal,
  onOpenSellModal,
  onNavigateToMainPage,
  searchedSuburbPin = null,
  onViewSearchedSuburbOnMap,
  onReportAtSearchedSuburb,
  loading,
}: SpotListPanelProps) {
  const filters: { id: 'all' | SpotStatus; label: string }[] = [
    { id: 'all', label: 'All Statuses' },
    { id: 'needs_cleanup', label: 'Open' },
    { id: 'scheduled', label: 'Scheduled' },
    { id: 'cleaned', label: 'Cleaned' },
  ];

  const jobFilters: { id: JobListFilter; label: string }[] = [
    { id: 'all', label: 'All Statuses' },
    { id: 'open_slots', label: 'Open Slots' },
    { id: 'paid', label: 'Paid Rewards' },
    { id: 'full', label: 'Full' },
  ];

  const recycleFilters: { id: RecycleListFilter; label: string }[] = [
    { id: 'all', label: 'All Types' },
    ...NICHE_FOCUS_CATEGORIES.map((c) => ({ id: c.id, label: c.title })),
  ];

  const hasRegionFilter =
    countryFilter !== 'all' || cityFilter !== 'all' || suburbFilter !== 'all';

  const recycleTotal = companies.length + listings.length;

  const headerTitle =
    activeCategory === 'jobs' ? (
      <>
        Cleanup <span className="text-[#4E8C56]">Jobs</span>
      </>
    ) : activeCategory === 'recycle' ? (
      <>
        Recycle <span className="text-[#4E8C56]">Market</span>
      </>
    ) : (
      <>
        Reported <span className="text-[#4E8C56]">Areas</span>
      </>
    );

  const countLabel =
    activeCategory === 'jobs'
      ? `${events.length} ${events.length === 1 ? 'job' : 'jobs'}`
      : activeCategory === 'recycle'
      ? `${recycleTotal} ${recycleTotal === 1 ? 'item' : 'items'}`
      : `${spots.length} ${spots.length === 1 ? 'site' : 'sites'}`;

  const mainPageTarget: { tab: 'board' | 'spots' | 'recycle'; label: string } =
    activeCategory === 'jobs'
      ? { tab: 'board', label: 'Cleanup Jobs' }
      : activeCategory === 'recycle'
      ? { tab: 'recycle', label: 'Recycle Market' }
      : { tab: 'spots', label: 'Reported Spots' };

  return (
    <aside className="w-full lg:w-[400px] xl:w-[420px] bg-white lg:border-r border-[#DCE7CE] flex flex-col h-full shrink-0">
      <div className="p-4 border-b border-[#DCE7CE] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-display text-[15px] sm:text-base font-bold text-[#111512] truncate">
            {headerTitle}
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeCategory === 'spots' && (
              <div className="relative inline-flex items-center">
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusFilterChange(e.target.value as 'all' | SpotStatus)}
                  aria-label="Filter spots by status"
                  className="appearance-none h-7 pl-2.5 pr-6 text-[11px] font-semibold bg-[#FBFDF8] hover:bg-white border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
                >
                  {filters.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-3 h-3 text-[#5E6B5C] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>
            )}

            {activeCategory === 'jobs' && (
              <div className="relative inline-flex items-center">
                <select
                  value={jobFilter}
                  onChange={(e) => onJobFilterChange(e.target.value as JobListFilter)}
                  aria-label="Filter cleanup jobs by status"
                  className="appearance-none h-7 pl-2.5 pr-6 text-[11px] font-semibold bg-[#FBFDF8] hover:bg-white border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
                >
                  {jobFilters.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-3 h-3 text-[#5E6B5C] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>
            )}

            {activeCategory === 'recycle' && (
              <div className="relative inline-flex items-center">
                <select
                  value={recycleFilter}
                  onChange={(e) => onRecycleFilterChange(e.target.value as RecycleListFilter)}
                  aria-label="Filter recycle items by type"
                  className="appearance-none h-7 max-w-[132px] sm:max-w-[155px] truncate pl-2.5 pr-6 text-[11px] font-semibold bg-[#FBFDF8] hover:bg-white border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
                >
                  {recycleFilters.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-3 h-3 text-[#5E6B5C] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>
            )}

            {hasRegionFilter && (
              <button
                type="button"
                onClick={onClearRegionFilter}
                title="Reset area filter"
                aria-label="Reset area filter"
                className="h-7 px-2 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                <RotateCcw className="w-3 h-3 text-[#28643E]" aria-hidden="true" />
                <span className="hidden xl:inline">All Areas</span>
              </button>
            )}

            {onNavigateToMainPage ? (
              <button
                type="button"
                onClick={() => onNavigateToMainPage(mainPageTarget.tab)}
                className="h-7 px-2.5 rounded-full bg-[#28643E] hover:bg-[#1F5132] text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span>{mainPageTarget.label}</span>
                <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <span className="text-xs font-mono tabular-nums text-[#5E6B5C] whitespace-nowrap">
                {countLabel}
              </span>
            )}
          </div>
        </div>

        {/* 3 Filter Toggles: Jobs, Spots, Recycle */}
        <div
          role="tablist"
          aria-label="Filter map list by Jobs, Spots, or Recycle"
          className="grid grid-cols-3 gap-1 p-1 bg-[#F4F8EE] border border-[#DCE7CE] rounded-full"
        >
          {(
            [
              { id: 'jobs', label: 'Jobs', count: events.length },
              { id: 'spots', label: 'Spots', count: spots.length },
              { id: 'recycle', label: 'Recycle', count: recycleTotal },
            ] as const
          ).map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onCategoryChange(tab.id)}
                className={`h-8 sm:h-9 px-2 text-[11px] sm:text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 ${
                  active
                    ? 'bg-[#111512] text-white shadow-xs'
                    : 'text-[#4D5E4E] hover:text-[#111512]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums text-[10px] sm:text-[11px] ${
                    active ? 'text-[#A9C689]' : 'text-[#7B8C74]'
                  }`}
                >
                  ({tab.count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable list */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#E6EEDF] pb-24 lg:pb-0">
        {searchedSuburbPin && (
          <div className="px-4 py-3 bg-[#F4F8EE] border-b border-[#C8D7B2] flex items-center justify-between gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-[#D96D20] mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#111512] truncate">
                  {searchedSuburbPin.label}
                </p>
                <p className="text-[11px] text-[#5E6B5C] truncate">
                  Shown on map · {searchedSuburbPin.displayName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onViewSearchedSuburbOnMap && (
                <button
                  type="button"
                  onClick={onViewSearchedSuburbOnMap}
                  className="lg:hidden px-3 py-1.5 text-[11px] font-semibold text-[#28643E] bg-white border border-[#C8D7B2] rounded-full cursor-pointer"
                >
                  View Map
                </button>
              )}
              {onReportAtSearchedSuburb && (
                <button
                  type="button"
                  onClick={() => onReportAtSearchedSuburb(searchedSuburbPin)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full cursor-pointer"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Report Here</span>
                </button>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-4 space-y-4">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="flex gap-3 animate-pulse">
                <div className="w-24 h-20 rounded-2xl bg-[#EAF3DD] shrink-0" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-4 bg-[#EAF3DD] rounded w-3/4" />
                  <div className="h-3 bg-[#F4F8EE] rounded w-1/2" />
                  <div className="h-3 bg-[#F4F8EE] rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : activeCategory === 'spots' ? (
          spots.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-[#111512]">No cleanup spots match this filter</p>
              <p className="text-xs text-[#5E6B5C] max-w-xs mx-auto leading-relaxed">
                {searchedSuburbPin
                  ? `We centered the map on ${searchedSuburbPin.label}. You can report the first cleanup spot in this area or reset your filter.`
                  : 'Clear your country, location, or status filter, or report a new litter hotspot with a photo and map pin.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(hasRegionFilter || statusFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearRegionFilter();
                      onStatusFilterChange('all');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full transition-colors cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    searchedSuburbPin && onReportAtSearchedSuburb
                      ? onReportAtSearchedSuburb(searchedSuburbPin)
                      : onOpenReportModal()
                  }
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full transition-colors cursor-pointer"
                >
                  {searchedSuburbPin ? `Report in ${searchedSuburbPin.label}` : 'Report New Spot'}
                </button>
              </div>
            </div>
          ) : (
            spots.map((spot) => {
              const isSelected = spot.id === selectedSpotId;
              return (
                <div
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
                  className={`p-4 flex gap-3.5 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#28643E] ${
                    isSelected ? 'bg-[#F4F8EE]' : 'bg-white hover:bg-[#F9FCF5]'
                  }`}
                >
                  <div className="w-24 h-[74px] rounded-2xl overflow-hidden border border-[#DCE7CE] shrink-0 bg-[#F4F8EE]">
                    <ResilientImage
                      src={spot.status === 'cleaned' && spot.afterPhotoUrl ? spot.afterPhotoUrl : spot.photoUrl}
                      alt={spot.title}
                      fallbackLabel={spot.neighborhood}
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-sm font-semibold text-[#111512] truncate">
                          {spot.title}
                        </h2>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5E6B5C]">
                        <span className={getStatusTextClass(spot.status)}>
                          {getStatusLabel(spot.status)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={getPriorityTextClass(spot.priority)}>
                          {getPriorityLabel(spot.priority)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{spot.neighborhood}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7B8C74] truncate">
                          {inferGlobalLocation(spot).country}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[#5E6B5C]">
                      <span className="truncate">
                        {spot.wasteTypes.slice(0, 2).join(', ')} · {formatRelativeTime(spot.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpvoteSpot(spot.id);
                        }}
                        aria-label={`Support priority for ${spot.title} (${spot.upvotes} votes)`}
                        className="flex items-center gap-1 text-xs font-mono tabular-nums text-[#5E6B5C] hover:text-[#28643E] px-2 py-0.5 rounded-full hover:bg-[#EAF3DD] transition-colors shrink-0 cursor-pointer"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{spot.upvotes}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )
        ) : activeCategory === 'jobs' ? (
          events.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-[#111512]">No cleanup jobs match this filter</p>
              <p className="text-xs text-[#5E6B5C] max-w-xs mx-auto leading-relaxed">
                Clear your location or job status filter to see active drives, or host a cleanup job from your Profile.
              </p>
              {(hasRegionFilter || jobFilter !== 'all') && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearRegionFilter();
                      onJobFilterChange('all');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full transition-colors cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              )}
            </div>
          ) : (
            events.map((ev) => {
              const volunteerCount =
                typeof ev.volunteerCount === 'number' ? ev.volunteerCount : ev.volunteers.length;
              const isFull = volunteerCount >= ev.maxVolunteers;
              const isSelected = ev.id === selectedEventId;
              const rewardAmount = typeof ev.participantReward === 'number' ? ev.participantReward : 0;
              const loc = inferGlobalLocation(ev);
              return (
                <div
                  key={ev.id}
                  onClick={() => onSelectEvent(ev)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectEvent(ev);
                    }
                  }}
                  className={`p-4 flex gap-3.5 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#28643E] ${
                    isSelected ? 'bg-[#F4F8EE]' : 'bg-white hover:bg-[#F9FCF5]'
                  }`}
                >
                  <div className="w-24 h-[74px] rounded-2xl overflow-hidden border border-[#DCE7CE] shrink-0 bg-[#F4F8EE]">
                    <ResilientImage
                      src={ev.bannerUrl}
                      alt={ev.title}
                      fallbackLabel={ev.locationName}
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[#111512] truncate">{ev.title}</h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5E6B5C]">
                        <span className={isFull ? 'font-semibold text-[#D96D20]' : 'font-semibold text-[#28643E]'}>
                          {isFull ? 'Full' : 'Open Slots'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{ev.date}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{ev.locationName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7B8C74] truncate">{loc.country}</span>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[#5E6B5C]">
                      <span className="truncate">
                        {volunteerCount}/{ev.maxVolunteers} volunteers · {ev.organizer}
                      </span>
                      {rewardAmount > 0 && (
                        <span className="font-mono tabular-nums font-semibold text-[#28643E] shrink-0">
                          {ev.rewardCurrency || '$'}
                          {rewardAmount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )
        ) : recycleTotal === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#111512]">No recycling items match this filter</p>
            <p className="text-xs text-[#5E6B5C] max-w-xs mx-auto leading-relaxed">
              Clear your location or type filter, or list household recyclables for pickup or drop-off.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(hasRegionFilter || recycleFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    onClearRegionFilter();
                    onRecycleFilterChange('all');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              {onOpenSellModal && (
                <button
                  type="button"
                  onClick={onOpenSellModal}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full transition-colors cursor-pointer"
                >
                  Sell Recyclables
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {companies.map((company) => {
              const isSelected = selectedRecycleId === company.id;
              const loc = inferGlobalLocation(company);
              const topRate = company.rates[0];
              return (
                <div
                  key={company.id}
                  onClick={() => onSelectCompany(company)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCompany(company);
                    }
                  }}
                  className={`p-4 flex gap-3.5 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#28643E] ${
                    isSelected ? 'bg-[#F4F8EE]' : 'bg-white hover:bg-[#F9FCF5]'
                  }`}
                >
                  <div className="w-24 h-[74px] rounded-2xl overflow-hidden border border-[#DCE7CE] shrink-0 bg-[#F4F8EE]">
                    <ResilientImage
                      src={company.bannerUrl || '/src/assets/images/recycle_facility_depot_1796477925003.jpg'}
                      alt={company.name}
                      fallbackLabel={company.neighborhood}
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[#111512] truncate">
                        {company.name}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5E6B5C]">
                        <span className="font-semibold text-[#28643E]">
                          {getNicheCategoryLabel(inferCompanyRecycleCategory(company))}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{company.pickupAvailable ? 'Pickup' : 'Drop-off'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{company.neighborhood}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7B8C74] truncate">{loc.country}</span>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[#5E6B5C]">
                      <span className="truncate">
                        {topRate
                          ? `${topRate.material} · ${company.currency} ${topRate.pricePerKg.toFixed(2)}/kg`
                          : company.operatingHours}
                      </span>
                      <span className="text-[11px] font-semibold text-[#28643E] shrink-0">
                        {company.rates.length} {company.rates.length === 1 ? 'rate' : 'rates'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {listings.map((listing) => {
              const isSelected = selectedRecycleId === listing.id;
              const loc = inferGlobalLocation(listing);
              return (
                <div
                  key={listing.id}
                  onClick={() => onSelectListing(listing)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectListing(listing);
                    }
                  }}
                  className={`p-4 flex gap-3.5 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#28643E] ${
                    isSelected ? 'bg-[#F4F8EE]' : 'bg-white hover:bg-[#F9FCF5]'
                  }`}
                >
                  <div className="w-24 h-[74px] rounded-2xl overflow-hidden border border-[#DCE7CE] shrink-0 bg-[#F4F8EE]">
                    <ResilientImage
                      src={listing.photoUrl || '/src/assets/images/home_sorted_plastics_1796477925798.jpg'}
                      alt={listing.title}
                      fallbackLabel={listing.neighborhood}
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[#111512] truncate">
                        {listing.title}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5E6B5C]">
                        <span className="font-semibold text-[#C69224]">
                          {getNicheCategoryLabel(inferListingRecycleCategory(listing))}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{listing.material}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{listing.neighborhood}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7B8C74] truncate">{loc.country}</span>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[#5E6B5C]">
                      <span className="truncate font-mono tabular-nums">
                        {listing.weightKg} kg
                        {typeof listing.askingPricePerKg === 'number'
                          ? ` · ${listing.currency} ${listing.askingPricePerKg.toFixed(2)}/kg`
                          : ''}
                      </span>
                      <span className="text-[11px] font-semibold text-[#5E6B5C] shrink-0">
                        {listing.status === 'collected_paid'
                          ? 'Paid'
                          : listing.status === 'offer_accepted'
                          ? 'Accepted'
                          : 'Available'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </aside>
  );
}
