import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Compass,
  MapPin,
  Navigation,
  Recycle,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  NicheCategoryId,
  RecycleMaterial,
  RecyclableListing,
  RecyclingCompany,
} from '../types';
import {
  NICHE_FOCUS_CATEGORIES,
  getNicheCategoryLabel,
  inferCompanyRecycleCategory,
  inferListingRecycleCategory,
} from '../constants/nicheFocus';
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

const MATERIAL_FILTERS: ('All' | RecycleMaterial)[] = [
  'All',
  'PET Plastics',
  'Aluminum Cans',
  'Cardboard & Paper',
  'Glass Bottles',
  'Scrap Metal',
  'E-Waste',
];

interface RecycleMarketViewProps {
  currentUser: AuthUser | null;
  companies: RecyclingCompany[];
  listings: RecyclableListing[];
  userLocation: { lat: number; lng: number } | null;
  countryFilter: string;
  cityFilter: string;
  suburbFilter: string;
  onChangeCountry: (country: string) => void;
  onChangeCity: (city: string) => void;
  onChangeSuburb: (suburb: string) => void;
  onClearRegionFilter: () => void;
  onOpenSellModal: (preselectedCompany?: RecyclingCompany | null) => void;
  onAcceptOffer: (listingId: string, offerId: string) => Promise<void>;
  onMarkCollected: (listingId: string) => Promise<void>;
  onDeleteListing: (listingId: string) => Promise<void>;
  onViewCompanyOnMap: (company: RecyclingCompany) => void;
  onViewListingOnMap: (listing: RecyclableListing) => void;
  onRouteToCompany: (company: RecyclingCompany) => void;
  onRouteToListing: (listing: RecyclableListing) => void;
  onBackToMap?: () => void;
}

export function RecycleMarketView({
  currentUser,
  companies,
  listings,
  userLocation,
  countryFilter,
  cityFilter,
  suburbFilter,
  onChangeCountry,
  onChangeCity,
  onChangeSuburb,
  onClearRegionFilter,
  onOpenSellModal,
  onAcceptOffer,
  onMarkCollected,
  onDeleteListing,
  onViewCompanyOnMap,
  onViewListingOnMap,
  onRouteToCompany,
  onRouteToListing,
  onBackToMap,
}: RecycleMarketViewProps) {
  const [marketTab, setMarketTab] = useState<'companies' | 'my_trades'>('companies');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | NicheCategoryId>('all');
  const [materialFilter, setMaterialFilter] = useState<'All' | RecycleMaterial>('All');
  const [pickupOnly, setPickupOnly] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [busyListingId, setBusyListingId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser && marketTab === 'my_trades') {
      setMarketTab('companies');
    }
  }, [currentUser, marketTab]);

  const { countryOptions, cityOptions, suburbOptions } = useMemo(() => {
    const countryMap = new Map<string, number>();
    const cityMap = new Map<string, CityOption>();
    const suburbMap = new Map<string, SuburbOption>();

    [...companies, ...listings].forEach((item) => {
      const loc = inferGlobalLocation(item);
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
  }, [companies, listings]);

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = companies.filter((c) => {
      const loc = inferGlobalLocation(c);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return false;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return false;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return false;
      if (typeFilter !== 'all' && inferCompanyRecycleCategory(c) !== typeFilter) return false;
      if (pickupOnly && !c.pickupAvailable) return false;
      if (materialFilter !== 'All' && !c.rates.some((r) => r.material === materialFilter)) {
        return false;
      }
      if (q) {
        const haystack = [
          c.name,
          c.description,
          c.address,
          c.neighborhood,
          getNicheCategoryLabel(inferCompanyRecycleCategory(c)),
          loc.country,
          loc.city,
          loc.suburb,
          ...c.rates.map((r) => r.material),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    if (!userLocation) return matched;
    return [...matched].sort(
      (a, b) =>
        haversineKm(userLocation.lat, userLocation.lng, a.lat, a.lng) -
        haversineKm(userLocation.lat, userLocation.lng, b.lat, b.lng)
    );
  }, [companies, countryFilter, cityFilter, suburbFilter, typeFilter, pickupOnly, materialFilter, searchQuery, userLocation]);

  const myTrades = useMemo(() => {
    if (!currentUser) return [];
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((l) => {
      if (!(l.isOwner || l.offers.some((o) => o.isBuyer))) return false;
      const loc = inferGlobalLocation(l);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return false;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return false;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return false;
      if (typeFilter !== 'all' && inferListingRecycleCategory(l) !== typeFilter) return false;
      if (materialFilter !== 'All' && l.material !== materialFilter) return false;
      if (pickupOnly && l.pickupPreference !== 'pickup_requested') return false;
      if (q) {
        const haystack = [
          l.title,
          l.description,
          l.material,
          l.neighborhood,
          l.sellerName,
          l.targetCompanyName,
          loc.country,
          loc.city,
          loc.suburb,
          ...l.offers.map((o) => o.companyName),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [listings, currentUser, countryFilter, cityFilter, suburbFilter, typeFilter, materialFilter, pickupOnly, searchQuery]);

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    typeFilter !== 'all' ||
    materialFilter !== 'All' ||
    pickupOnly ||
    countryFilter !== 'all' ||
    cityFilter !== 'all' ||
    suburbFilter !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setMaterialFilter('All');
    setPickupOnly(false);
    onClearRegionFilter();
  };

  const handleAccept = async (listingId: string, offerId: string) => {
    setActionError(null);
    setBusyListingId(listingId);
    try {
      await onAcceptOffer(listingId, offerId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to accept offer.');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleCollected = async (listingId: string) => {
    setActionError(null);
    setBusyListingId(listingId);
    try {
      await onMarkCollected(listingId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to mark collected.');
    } finally {
      setBusyListingId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-[#B5D294] pb-24 md:pb-12 relative">
      <BotanicalWaveBackdrop className="fixed inset-0 w-full h-full pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-5 space-y-3 sm:space-y-4">
        {/* Compact Market Header & Role Actions */}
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
                  Recycle <span className="text-[#4E8C56]">Market</span>
                </h1>
                <p className="hidden sm:block text-xs text-[#5E6B5C] truncate mt-0.5">
                  Sell sorted plastics, cans, paper, and metals directly to verified recycling companies.
                </p>
              </div>
            </div>
          </div>

          {/* Search, Filters & Segmented Tabs */}
          <div className="pt-2 sm:pt-2.5 border-t border-[#E6EEDF] flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-2.5">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
              <label className="flex items-center gap-1.5 w-full sm:w-80 h-8 sm:h-9 px-2.5 sm:px-3 bg-[#FBFDF8] border border-[#C8D7B2] rounded-full focus-within:bg-white focus-within:border-[#28643E] transition-colors shrink-0">
                <Search
                  className="w-3.5 h-3.5 text-[#5E6B5C] shrink-0"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search companies, materials, area..."
                  aria-label="Search recycling companies and listings"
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

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="relative inline-flex items-center shrink-0">
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'all' | NicheCategoryId)}
                  aria-label="Filter by recycle operator type"
                  className="appearance-none h-8 sm:h-9 max-w-[155px] sm:max-w-[190px] truncate pl-3 pr-8 text-[11px] sm:text-xs font-semibold bg-[#FBFDF8] hover:bg-white border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
                >
                  <option value="all">All Types</option>
                  {NICHE_FOCUS_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.title}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-3.5 h-3.5 text-[#5E6B5C] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>

              <div className="relative inline-flex items-center shrink-0">
                <select
                  value={materialFilter}
                  onChange={(e) => setMaterialFilter(e.target.value as 'All' | RecycleMaterial)}
                  aria-label="Filter by recyclable material"
                  className="appearance-none h-8 sm:h-9 pl-3 pr-8 text-[11px] sm:text-xs font-semibold bg-[#FBFDF8] hover:bg-white border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
                >
                  {MATERIAL_FILTERS.map((m) => (
                    <option key={m} value={m}>
                      {m === 'All' ? 'All Materials' : m}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-3.5 h-3.5 text-[#5E6B5C] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>

              <button
                type="button"
                onClick={() => setPickupOnly((prev) => !prev)}
                className={`h-8 sm:h-9 inline-flex items-center gap-1.5 px-3 sm:px-3.5 text-[11px] sm:text-xs font-semibold rounded-full border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  pickupOnly
                    ? 'bg-[#111512] text-white border-[#111512]'
                    : 'bg-white text-[#5E6B5C] border-[#DCE7CE] hover:text-[#111512]'
                }`}
              >
                <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{marketTab === 'companies' ? 'Offers Pickup' : 'Pickup Needed'}</span>
              </button>

              {currentUser && (
                <button
                  type="button"
                  onClick={() =>
                    setMarketTab((prev) => (prev === 'companies' ? 'my_trades' : 'companies'))
                  }
                  className={`h-8 sm:h-9 inline-flex items-center gap-1.5 px-3 sm:px-3.5 text-[11px] sm:text-xs font-semibold rounded-full border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    marketTab === 'my_trades'
                      ? 'bg-[#111512] text-white border-[#111512]'
                      : 'bg-white text-[#111512] border-[#C8D7B2] hover:bg-[#F4F8EE]'
                  }`}
                >
                  <span className="sm:hidden">My Trades ({myTrades.length})</span>
                  <span className="hidden sm:inline">My Sales &amp; Offers ({myTrades.length})</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {actionError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs font-medium text-red-800">
            {actionError}
          </div>
        )}

        {/* TAB 1: RECYCLING COMPANIES (Homeowners sell to them) */}
        {marketTab === 'companies' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filteredCompanies.length === 0 ? (
              <div className="col-span-full bg-white rounded-[28px] p-8 text-center space-y-3 shadow-sm">
                <p className="text-sm font-bold text-[#111512]">
                  No recycling companies match this filter
                </p>
                <p className="text-xs text-[#5E6B5C]">
                  Try clearing your search or filters, or list your recycling company from your Profile.
                </p>
                {hasActiveFilter && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="px-4 py-2 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                )}
              </div>
            ) : (
              filteredCompanies.map((company) => {
                const distKm = userLocation
                  ? haversineKm(userLocation.lat, userLocation.lng, company.lat, company.lng)
                  : null;
                return (
                  <article
                    key={company.id}
                    className="bg-white rounded-[24px] p-3 shadow-sm flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-3">
                      <div className="relative aspect-16/10 rounded-[18px] overflow-hidden bg-[#EAF3DD]">
                        <ResilientImage
                          src={company.bannerUrl}
                          alt={company.name}
                          fallbackLabel={company.neighborhood}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                        <div className="absolute bottom-2.5 left-3 right-3 text-white">
                          <p className="text-[11px] font-medium text-[#D9E8CB] truncate">
                            {company.neighborhood}
                            {distKm !== null ? ` · ${formatKmAway(distKm)}` : ''}
                          </p>
                          <h2 className="font-display text-base font-bold leading-snug truncate">
                            {company.name}
                          </h2>
                        </div>
                      </div>

                      <div className="px-1 space-y-2.5">
                        <p className="text-[11px] font-semibold text-[#28643E]">
                          {getNicheCategoryLabel(inferCompanyRecycleCategory(company))}
                        </p>
                        <p className="text-xs text-[#5E6B5C] leading-relaxed line-clamp-2">
                          {company.description}
                        </p>

                        <p className="text-[11px] font-medium text-[#111512] tabular-nums">
                          {company.pickupAvailable ? `Pickup (min ${company.minPickupKg} kg)` : 'Drop-off only'}
                          {company.pickupAvailable && company.dropoffAvailable ? ' · Depot Drop-off' : ''}
                          {' · '}
                          <span className="text-[#5E6B5C]">{company.operatingHours}</span>
                        </p>

                        {/* Buy-Back Rate Table (Zero-pill clean tabular rows) */}
                        <div className="pt-2 border-t border-[#DCE7CE] space-y-1">
                          <p className="text-[11px] font-semibold text-[#5E6B5C]">
                            Current Buy Rates ({company.currency}/kg)
                          </p>
                          <div className="divide-y divide-[#EEF4E5]">
                            {company.rates.map((r) => (
                              <div
                                key={r.material}
                                className="py-1 flex items-center justify-between text-xs"
                              >
                                <span className="text-[#111512] font-medium">{r.material}</span>
                                <span className="font-mono font-semibold tabular-nums text-[#28643E]">
                                  {company.currency} {r.pricePerKg.toFixed(2)}/kg
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#DCE7CE] flex flex-wrap items-center gap-1.5 px-1 pb-1">
                      <button
                        type="button"
                        onClick={() => onOpenSellModal(company)}
                        className="flex-1 h-9 px-3 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Recycle className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
                        <span>Sell to Company</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRouteToCompany(company)}
                        aria-label={`Route to ${company.name}`}
                        className="h-9 px-3 rounded-full bg-[#28643E] hover:bg-[#1F5132] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Route</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewCompanyOnMap(company)}
                        className="h-9 px-3 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#D96D20]" aria-hidden="true" />
                        <span>Map</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: MY SALES & OFFERS */}
        {marketTab === 'my_trades' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {myTrades.length === 0 ? (
              <div className="col-span-full bg-white rounded-[28px] p-8 text-center space-y-3 shadow-sm">
                <p className="text-sm font-bold text-[#111512]">
                  {hasActiveFilter
                    ? 'No sales or offers match your filter'
                    : 'You have no active listings or offers yet'}
                </p>
                <p className="text-xs text-[#5E6B5C]">
                  {hasActiveFilter
                    ? 'Try clearing your search or filters to see all your recyclable lots.'
                    : 'List sorted household recyclables to receive buy-back offers from nearby companies.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="px-4 py-2 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenSellModal(null)}
                    className="px-5 py-2 text-xs font-semibold text-white bg-[#111512] rounded-full cursor-pointer"
                  >
                    Sell Home Recyclables
                  </button>
                </div>
              </div>
            ) : (
              myTrades.map((lot) => {
                const distKm = userLocation
                  ? haversineKm(userLocation.lat, userLocation.lng, lot.lat, lot.lng)
                  : null;
                const acceptedOffer = lot.offers.find((o) => o.id === lot.acceptedOfferId);
                const estTotal =
                  lot.askingPricePerKg && lot.askingPricePerKg > 0
                    ? `${lot.currency} ${(lot.askingPricePerKg * lot.weightKg).toFixed(2)}`
                    : null;
                const statusLabel =
                  lot.status === 'collected_paid'
                    ? 'Collected & Paid'
                    : lot.status === 'offer_accepted'
                    ? 'Pickup Scheduled'
                    : 'Open for Offers';

                return (
                  <article
                    key={lot.id}
                    className="bg-white rounded-[24px] p-3 shadow-sm flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-3">
                      <div className="relative aspect-16/10 rounded-[18px] overflow-hidden bg-[#EAF3DD]">
                        <ResilientImage
                          src={lot.photoUrl}
                          alt={lot.title}
                          fallbackLabel={lot.neighborhood}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                        <div className="absolute bottom-2.5 left-3 right-3 text-white">
                          <p className="text-[11px] font-medium text-[#D9E8CB] truncate tabular-nums">
                            {lot.material} · {lot.weightKg} kg
                            {distKm !== null ? ` · ${formatKmAway(distKm)}` : ''}
                          </p>
                          <h2 className="font-display text-sm sm:text-base font-bold leading-snug line-clamp-1">
                            {lot.title}
                          </h2>
                        </div>
                      </div>

                      <div className="px-1 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                          <span
                            className={`font-semibold ${
                              lot.status === 'collected_paid'
                                ? 'text-[#28643E]'
                                : lot.status === 'offer_accepted'
                                ? 'text-[#D96D20]'
                                : 'text-[#28643E]'
                            }`}
                          >
                            {statusLabel}
                          </span>
                          <span className="text-[#5E6B5C]">
                            {formatRelativeTime(lot.createdAt)}
                          </span>
                        </div>

                        <p className="text-xs text-[#5E6B5C] leading-relaxed line-clamp-2">
                          {lot.description}
                        </p>

                        <p className="text-[11px] text-[#111512] tabular-nums">
                          Seller: <span className="font-semibold">{lot.sellerName}</span>
                          {' · '}
                          {lot.pickupPreference === 'pickup_requested'
                            ? 'Pickup requested'
                            : lot.pickupPreference === 'can_drop_off'
                            ? 'Seller can drop off'
                            : 'Pickup or drop-off'}
                          {estTotal ? ` · Est. ${estTotal}` : ''}
                        </p>

                        {lot.targetCompanyName && (
                          <p className="text-[11px] text-[#28643E] font-medium truncate">
                            Preferred buyer: {lot.targetCompanyName}
                          </p>
                        )}

                        <p className="text-[11px] text-[#5E6B5C] truncate">
                          {lot.neighborhood} · {lot.offerCount ?? lot.offers.length}{' '}
                          {(lot.offerCount ?? lot.offers.length) === 1 ? 'offer' : 'offers'}
                        </p>

                        {/* Visible Offers (Homeowner sees all offers; buyer sees their own) */}
                        {lot.offers.length > 0 && (
                          <div className="pt-2 border-t border-[#DCE7CE] space-y-2">
                            {lot.offers.map((offer) => (
                              <div
                                key={offer.id}
                                className="p-2.5 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] space-y-1.5 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#111512] truncate">
                                    {offer.companyName}
                                  </span>
                                  <span className="font-mono font-bold tabular-nums text-[#28643E] shrink-0">
                                    {offer.currency} {offer.totalOfferAmount.toFixed(2)}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#5E6B5C] tabular-nums">
                                  {offer.currency} {offer.pricePerKg.toFixed(2)}/kg · {offer.pickupWindow}
                                </p>
                                <p className="text-[11px] text-[#435141]">{offer.message}</p>

                                {lot.isOwner && lot.status === 'available' && (
                                  <button
                                    type="button"
                                    disabled={busyListingId === lot.id}
                                    onClick={() => handleAccept(lot.id, offer.id)}
                                    className="w-full h-8 mt-1 rounded-full bg-[#28643E] hover:bg-[#1F5132] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                  >
                                    Accept Offer ({offer.currency} {offer.totalOfferAmount.toFixed(2)})
                                  </button>
                                )}

                                {offer.status === 'accepted' && (
                                  <p className="text-[11px] font-semibold text-[#28643E] flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Accepted buyer</span>
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#DCE7CE] flex flex-wrap items-center gap-2 px-1 pb-1">
                      {lot.status === 'offer_accepted' &&
                        (lot.isOwner || acceptedOffer?.isBuyer) && (
                          <button
                            type="button"
                            disabled={busyListingId === lot.id}
                            onClick={() => handleCollected(lot.id)}
                            className="flex-1 h-9 px-3 rounded-full bg-[#28643E] hover:bg-[#1F5132] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Mark Collected & Paid</span>
                          </button>
                        )}

                      <button
                        type="button"
                        onClick={() => onRouteToListing(lot)}
                        aria-label={`Route to ${lot.title}`}
                        className="h-9 px-3 rounded-full bg-[#28643E] hover:bg-[#1F5132] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Route</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onViewListingOnMap(lot)}
                        className="h-9 px-3 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                        <span>Map</span>
                      </button>

                      {lot.isOwner && lot.status === 'available' && (
                        <button
                          type="button"
                          onClick={() => onDeleteListing(lot.id)}
                          aria-label="Delete listing"
                          className="h-9 w-9 rounded-full bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
