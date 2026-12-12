import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  Flag,
  LogOut,
  MapPin,
  Package,
  Recycle,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  BusinessApplication,
  CleanupEvent,
  CleanupSpot,
  CommunityArticle,
  NicheCategoryId,
  RecyclableListing,
  RecyclingCompany,
  UserAccountType,
} from '../types';
import {
  COUNTRY_OPTIONS,
  getCitiesForState,
  getStatesForCountry,
} from '../constants/locationOptions';
import {
  NICHE_FOCUS_CATEGORIES,
  getBusinessSetupLabel,
  getBusinessTypeLabel,
} from '../constants/nicheFocus';
import { BotanicalWaveBackdrop, EcoAvatarIllustration } from './EcoIllustrations';
import {
  formatRelativeTime,
  getPriorityLabel,
  getPriorityTextClass,
  getStatusLabel,
  getStatusTextClass,
} from '../utils/formatters';

export interface ProfileUpdatePayload {
  displayName?: string;
  accountType?: UserAccountType;
  country?: string;
  stateProvince?: string;
  suburb?: string;
  nicheCategory?: NicheCategoryId;
  nicheFocus?: string;
  useLocationAsDefaultFilter?: boolean;
}

interface ProfileViewProps {
  currentUser: AuthUser;
  spots: CleanupSpot[];
  events: CleanupEvent[];
  companies: RecyclingCompany[];
  listings: RecyclableListing[];
  articles: CommunityArticle[];
  businessApplication: BusinessApplication | null;
  onUpdateProfile: (payload: ProfileUpdatePayload) => Promise<void>;
  onOpenSellModal: () => void;
  onOpenBusinessApplication: () => void;
  onOpenRegisterCompany: () => void;
  onOpenRecycleMarket: () => void;
  onOpenReportModal: () => void;
  onOpenCreateEvent: () => void;
  onOpenArticles: () => void;
  onSelectOwnedSpot: (spot: CleanupSpot) => void;
  onSelectOwnedEvent: (event: CleanupEvent) => void;
  onLogout: () => void;
}

type ProfileSectionTab = 'overview' | 'jobs' | 'spots' | 'recycling' | 'articles';

export function ProfileView({
  currentUser,
  spots,
  events,
  companies,
  listings,
  articles,
  businessApplication,
  onUpdateProfile,
  onOpenSellModal,
  onOpenBusinessApplication,
  onOpenRegisterCompany,
  onOpenRecycleMarket,
  onOpenReportModal,
  onOpenCreateEvent,
  onOpenArticles,
  onSelectOwnedSpot,
  onSelectOwnedEvent,
  onLogout,
}: ProfileViewProps) {
  const [sectionTab, setSectionTab] = useState<ProfileSectionTab>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [memberInfoOpen, setMemberInfoOpen] = useState(false);

  // Editable Profile State
  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [country, setCountry] = useState(currentUser.country || '');
  const [stateProvince, setStateProvince] = useState(currentUser.stateProvince || '');
  const [city, setCity] = useState(currentUser.suburb || '');
  const [nicheCategory, setNicheCategory] = useState<NicheCategoryId>(
    currentUser.nicheCategory || 'waste_generators'
  );
  const [nicheFocus, setNicheFocus] = useState(
    currentUser.nicheFocus || NICHE_FOCUS_CATEGORIES[0].subOptions[0]
  );
  const [useLocationAsDefaultFilter, setUseLocationAsDefaultFilter] = useState(
    Boolean(currentUser.useLocationAsDefaultFilter)
  );

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(currentUser.displayName);
    setCountry(currentUser.country || '');
    setStateProvince(currentUser.stateProvince || '');
    setCity(currentUser.suburb || '');
    setNicheCategory(currentUser.nicheCategory || 'waste_generators');
    setNicheFocus(currentUser.nicheFocus || NICHE_FOCUS_CATEGORIES[0].subOptions[0]);
    setUseLocationAsDefaultFilter(Boolean(currentUser.useLocationAsDefaultFilter));
  }, [currentUser]);

  const ownedSpots = useMemo(() => spots.filter((s) => s.isOwner), [spots]);
  const ownedEvents = useMemo(() => events.filter((e) => e.isOwner), [events]);
  const joinedEvents = useMemo(() => events.filter((e) => e.hasJoined), [events]);
  const myJobs = useMemo(
    () => [...ownedEvents, ...joinedEvents.filter((je) => !je.isOwner)],
    [ownedEvents, joinedEvents]
  );
  const ownedCompanies = useMemo(() => companies.filter((c) => c.isOwner), [companies]);
  const ownedListings = useMemo(() => listings.filter((l) => l.isOwner), [listings]);
  const ownedArticles = useMemo(() => articles.filter((a) => a.isOwner), [articles]);
  const isBusinessRole = currentUser.accountType === 'recycling_business';
  const canHostJobs = isBusinessRole && ownedCompanies.length > 0;
  const appStatus = businessApplication?.status || null;
  const isApprovedBusiness = isBusinessRole || appStatus === 'approved';

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredJobs = useMemo(() => {
    if (!normalizedQuery) return myJobs;
    return myJobs.filter((ev) =>
      `${ev.title} ${ev.locationName} ${ev.description} ${ev.organizer} ${ev.date}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [myJobs, normalizedQuery]);

  const filteredSpots = useMemo(() => {
    if (!normalizedQuery) return ownedSpots;
    return ownedSpots.filter((spot) =>
      `${spot.title} ${spot.neighborhood} ${spot.address} ${spot.description} ${spot.wasteTypes.join(' ')}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [ownedSpots, normalizedQuery]);

  const filteredListings = useMemo(() => {
    if (!normalizedQuery) return ownedListings;
    return ownedListings.filter((lot) =>
      `${lot.title} ${lot.material} ${lot.neighborhood} ${lot.description}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [ownedListings, normalizedQuery]);

  const filteredCompanies = useMemo(() => {
    if (!normalizedQuery) return ownedCompanies;
    return ownedCompanies.filter((c) =>
      `${c.name} ${c.neighborhood} ${c.address} ${c.description}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [ownedCompanies, normalizedQuery]);

  const filteredArticles = useMemo(() => {
    if (!normalizedQuery) return ownedArticles;
    return ownedArticles.filter((a) =>
      `${a.title} ${a.summary} ${a.topicLabel}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [ownedArticles, normalizedQuery]);

  const totalSearchMatches =
    filteredJobs.length +
    filteredSpots.length +
    filteredListings.length +
    filteredCompanies.length +
    filteredArticles.length;

  const initials = currentUser.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const availableStates = useMemo(() => {
    const base = getStatesForCountry(country);
    if (stateProvince && !base.includes(stateProvince)) {
      return [stateProvince, ...base];
    }
    return base;
  }, [country, stateProvince]);

  const availableCities = useMemo(() => {
    const base = getCitiesForState(country, stateProvince);
    if (city && !base.includes(city)) {
      return [city, ...base];
    }
    return base;
  }, [country, stateProvince, city]);

  const activeCategoryObj =
    NICHE_FOCUS_CATEGORIES.find((c) => c.id === nicheCategory) || NICHE_FOCUS_CATEGORIES[0];

  const locationSummary = [currentUser.suburb, currentUser.stateProvince, currentUser.country]
    .filter(Boolean)
    .join(', ');

  const currentNicheCategoryObj = NICHE_FOCUS_CATEGORIES.find(
    (c) => c.id === currentUser.nicheCategory
  );

  const handleOpenEdit = () => {
    setDisplayName(currentUser.displayName);
    setCountry(currentUser.country || '');
    setStateProvince(currentUser.stateProvince || '');
    setCity(currentUser.suburb || '');
    setNicheCategory(currentUser.nicheCategory || 'waste_generators');
    setNicheFocus(currentUser.nicheFocus || NICHE_FOCUS_CATEGORIES[0].subOptions[0]);
    setUseLocationAsDefaultFilter(Boolean(currentUser.useLocationAsDefaultFilter));
    setSaveError(null);
    setSaveSuccess(null);
    setEditing(true);
  };

  const handleSelectCountry = (nextCountry: string) => {
    setCountry(nextCountry);
    setStateProvince('');
    setCity('');
    setSaveError(null);
  };

  const handleSelectState = (nextState: string) => {
    setStateProvince(nextState);
    setCity('');
    setSaveError(null);
  };

  const handleSelectCategory = (categoryId: NicheCategoryId) => {
    setNicheCategory(categoryId);
    const cat = NICHE_FOCUS_CATEGORIES.find((c) => c.id === categoryId);
    if (cat && !cat.subOptions.includes(nicheFocus)) {
      setNicheFocus(cat.subOptions[0]);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);

    if (displayName.trim().length < 2) {
      setSaveError('Display name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim(),
        country: country.trim(),
        stateProvince: stateProvince.trim(),
        suburb: city.trim(),
        nicheCategory,
        nicheFocus: nicheFocus.trim(),
        useLocationAsDefaultFilter,
      });
      setEditing(false);
      setSaveSuccess('Your profile details have been updated.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleBusinessActionClick = () => {
    if (isApprovedBusiness) {
      onOpenRegisterCompany();
    } else {
      onOpenBusinessApplication();
    }
  };

  const tabs: { id: ProfileSectionTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'jobs', label: 'Cleanup Jobs', count: filteredJobs.length },
    { id: 'spots', label: 'Reported Spots', count: filteredSpots.length },
    {
      id: 'recycling',
      label: 'Recycling',
      count: filteredListings.length + filteredCompanies.length,
    },
    { id: 'articles', label: 'Articles', count: filteredArticles.length },
  ];

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-[#B5D294] pb-24 md:pb-12 relative">
      <BotanicalWaveBackdrop className="fixed inset-0 w-full h-full pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-5 space-y-3 sm:space-y-4">
        {/* Compact Profile Header & Search Toolbar Card */}
        <section className="bg-white rounded-[18px] sm:rounded-[24px] px-3 py-2.5 sm:p-5 shadow-sm space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <EcoAvatarIllustration
                initials={initials || 'EC'}
                className="w-10 h-10 sm:w-12 sm:h-12 shrink-0"
              />
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-2xl font-bold tracking-tight text-[#111512] truncate">
                  {currentUser.displayName}
                </h1>
                <p className="text-[11px] sm:text-xs text-[#5E6B5C] truncate">
                  {isBusinessRole && (
                    <span className="font-medium text-[#28643E]">
                      Business{locationSummary || currentUser.email ? ' · ' : ''}
                    </span>
                  )}
                  {locationSummary || currentUser.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => (editing ? setEditing(false) : handleOpenEdit())}
                className="h-7 sm:h-9 px-2.5 sm:px-4 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                {editing ? (
                  <>
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Close Editor</span>
                    <span className="sm:hidden">Close</span>
                  </>
                ) : (
                  <>
                    <Edit3 className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                    <span className="hidden sm:inline">Edit Profile</span>
                    <span className="sm:hidden">Edit</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="h-7 sm:h-9 px-3 sm:px-4 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {saveSuccess && (
            <div className="px-3.5 py-2 rounded-2xl bg-[#EAF4DF] border border-[#B5D294] text-xs font-medium text-[#1E3B25] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <Check className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />
                <span>{saveSuccess}</span>
              </span>
              <button
                type="button"
                onClick={() => setSaveSuccess(null)}
                aria-label="Dismiss notification"
                className="text-[#5E6B5C] hover:text-[#111512] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {saveError && !editing && (
            <div className="px-3.5 py-2 rounded-2xl bg-red-50 border border-red-200 text-xs font-medium text-red-800">
              {saveError}
            </div>
          )}

          {/* Canonical Search & Section Tabs Toolbar */}
          <div className="pt-2 sm:pt-2.5 border-t border-[#E6EEDF] flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-2.5">
            <label className="flex items-center gap-1.5 w-full sm:w-80 h-8 sm:h-9 px-2.5 sm:px-3 bg-[#FBFDF8] border border-[#C8D7B2] rounded-full focus-within:bg-white focus-within:border-[#28643E] transition-colors shrink-0">
              <Search
                className="w-3.5 h-3.5 text-[#5E6B5C] shrink-0"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search jobs, spots, lots, articles..."
                aria-label="Search your profile activity"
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

            <div className="relative inline-flex items-center self-start lg:self-auto shrink-0">
              <select
                value={sectionTab}
                onChange={(e) => setSectionTab(e.target.value as ProfileSectionTab)}
                aria-label="Filter profile activity section"
                className="appearance-none h-8 sm:h-9 pl-3 pr-8 text-[11px] sm:text-xs font-semibold bg-[#FBFDF8] hover:bg-white border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
              >
                {tabs.map((tab) => (
                  <option key={tab.id} value={tab.id}>
                    {tab.label}
                    {typeof tab.count === 'number' ? ` (${tab.count})` : ''}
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

        {/* Inline Profile Editor */}
        {editing && (
          <section className="bg-white rounded-[28px] p-5 sm:p-7 shadow-sm space-y-5">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E6EEDF]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111512]">
                  Edit Profile Details
                </h2>
                <p className="text-xs text-[#5E6B5C]">
                  Update your name, location, account role, and circular value chain focus.
                </p>
              </div>
            </div>

            {saveError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                {saveError}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profile-display-name"
                    className="block text-xs font-semibold text-[#111512] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="profile-display-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your display name"
                    className="w-full h-11 px-4 text-sm bg-[#FBFDF8] border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:bg-white focus:border-[#28643E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-email-readonly"
                    className="block text-xs font-semibold text-[#111512] mb-1.5"
                  >
                    Account Email
                  </label>
                  <input
                    id="profile-email-readonly"
                    type="email"
                    disabled
                    value={currentUser.email}
                    className="w-full h-11 px-4 text-sm bg-[#F4F8EE] border border-[#DCE7CE] rounded-full text-[#5E6B5C] cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Location Selects */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="profile-country"
                    className="block text-xs font-semibold text-[#111512] mb-1.5"
                  >
                    Country
                  </label>
                  <div className="relative">
                    <select
                      id="profile-country"
                      value={country}
                      onChange={(e) => handleSelectCountry(e.target.value)}
                      className="w-full h-11 pl-4 pr-10 text-sm bg-[#FBFDF8] border border-[#C8D7B2] rounded-full appearance-none text-[#111512] focus:outline-none focus:bg-white focus:border-[#28643E] cursor-pointer"
                    >
                      <option value="">Select country</option>
                      {country && !COUNTRY_OPTIONS.includes(country) && (
                        <option value={country}>{country}</option>
                      )}
                      {COUNTRY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-[#5E6B5C] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-state"
                    className="block text-xs font-semibold text-[#111512] mb-1.5"
                  >
                    State / Province
                  </label>
                  <div className="relative">
                    <select
                      id="profile-state"
                      disabled={!country}
                      value={stateProvince}
                      onChange={(e) => handleSelectState(e.target.value)}
                      className={`w-full h-11 pl-4 pr-10 text-sm border border-[#C8D7B2] rounded-full appearance-none focus:outline-none focus:border-[#28643E] ${
                        !country
                          ? 'bg-[#F4F8EE] text-[#8E9B87] cursor-not-allowed'
                          : 'bg-[#FBFDF8] text-[#111512] focus:bg-white cursor-pointer'
                      }`}
                    >
                      <option value="">
                        {country ? 'Select state or province' : 'Select country first'}
                      </option>
                      {availableStates.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-[#5E6B5C] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-city"
                    className="block text-xs font-semibold text-[#111512] mb-1.5"
                  >
                    City
                  </label>
                  <div className="relative">
                    <select
                      id="profile-city"
                      disabled={!stateProvince}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className={`w-full h-11 pl-4 pr-10 text-sm border border-[#C8D7B2] rounded-full appearance-none focus:outline-none focus:border-[#28643E] ${
                        !stateProvince
                          ? 'bg-[#F4F8EE] text-[#8E9B87] cursor-not-allowed'
                          : 'bg-[#FBFDF8] text-[#111512] focus:bg-white cursor-pointer'
                      }`}
                    >
                      <option value="">
                        {stateProvince ? 'Select city' : 'Select state first'}
                      </option>
                      {availableCities.map((ct) => (
                        <option key={ct} value={ct}>
                          {ct}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-[#5E6B5C] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>

              <label
                htmlFor="profile-default-location-filter"
                className={`p-3.5 rounded-2xl border flex items-start gap-3 cursor-pointer transition-colors select-none ${
                  useLocationAsDefaultFilter
                    ? 'bg-[#EAF4DF] border-[#28643E]'
                    : 'bg-[#F4F8EE] border-[#DCE7CE] hover:border-[#A9C689]'
                }`}
              >
                <input
                  id="profile-default-location-filter"
                  type="checkbox"
                  checked={useLocationAsDefaultFilter}
                  onChange={(e) => setUseLocationAsDefaultFilter(e.target.checked)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`w-[18px] h-[18px] mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    useLocationAsDefaultFilter
                      ? 'bg-[#28643E] border-[#28643E] text-white'
                      : 'bg-white border-[#9BB589]'
                  }`}
                >
                  {useLocationAsDefaultFilter && <Check className="w-3 h-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0 space-y-0.5">
                  <span className="block text-xs font-semibold text-[#111512]">
                    Use my location as default filter for Map &amp; Notifications
                  </span>
                  <span className="block text-[11px] text-[#4D5E4E]">
                    Automatically focus Map pins and Notifications on{' '}
                    {city && country ? `${city}, ${country}` : country || 'your saved area'}.
                  </span>
                </span>
              </label>

              {/* Value Chain Niche Focus */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#111512]">
                  Value Chain Niche Focus
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {NICHE_FOCUS_CATEGORIES.map((category) => {
                    const isSelected = nicheCategory === category.id;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => handleSelectCategory(category.id)}
                        className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#F4F8EE] border-[#28643E]'
                            : 'bg-white border-[#DCE7CE] hover:border-[#A9C689]'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#111512]">{category.title}</p>
                        <p className="text-[11px] text-[#5E6B5C] mt-0.5 leading-snug">
                          {category.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {activeCategoryObj.subOptions.map((option) => {
                    const activeOpt = nicheFocus === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setNicheFocus(option)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          activeOpt
                            ? 'bg-[#111512] text-white'
                            : 'bg-[#F4F8EE] text-[#28643E] border border-[#C8D7B2] hover:bg-[#EAF3DD]'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6EEDF] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setSaveError(null);
                  }}
                  className="h-10 px-5 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-6 rounded-full bg-[#111512] hover:bg-[#232A25] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Section Content Card */}
        <div className="bg-white rounded-[24px] p-4 sm:p-6 shadow-sm space-y-6">
          {/* OVERVIEW TAB */}
          {sectionTab === 'overview' && (
            <div className="space-y-6">
              {normalizedQuery && (
                <div className="p-4 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-[#111512]">
                      Search Results ({totalSearchMatches})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                    >
                      Clear Search
                    </button>
                  </div>

                  {totalSearchMatches === 0 ? (
                    <p className="text-xs text-[#5E6B5C]">
                      No jobs, reported spots, recyclable lots, hubs, or articles match "{searchQuery}".
                    </p>
                  ) : (
                    <div className="divide-y divide-[#DCE7CE]">
                      {filteredJobs.map((ev) => (
                        <button
                          key={`job-${ev.id}`}
                          type="button"
                          onClick={() => onSelectOwnedEvent(ev)}
                          className="w-full py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer hover:opacity-80"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111512] truncate">{ev.title}</p>
                            <p className="text-[11px] text-[#5E6B5C] truncate">Cleanup Job · {ev.locationName}</p>
                          </div>
                          <span className="text-[11px] font-semibold text-[#28643E] shrink-0">View</span>
                        </button>
                      ))}
                      {filteredSpots.map((spot) => (
                        <button
                          key={`spot-${spot.id}`}
                          type="button"
                          onClick={() => onSelectOwnedSpot(spot)}
                          className="w-full py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer hover:opacity-80"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111512] truncate">{spot.title}</p>
                            <p className="text-[11px] text-[#5E6B5C] truncate">Reported Spot · {spot.neighborhood}</p>
                          </div>
                          <span className="text-[11px] font-semibold text-[#28643E] shrink-0">View</span>
                        </button>
                      ))}
                      {filteredListings.map((lot) => (
                        <button
                          key={`lot-${lot.id}`}
                          type="button"
                          onClick={onOpenRecycleMarket}
                          className="w-full py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer hover:opacity-80"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111512] truncate">{lot.title}</p>
                            <p className="text-[11px] text-[#5E6B5C] truncate">Recyclable Lot · {lot.material}</p>
                          </div>
                          <span className="text-[11px] font-semibold text-[#28643E] shrink-0">Open</span>
                        </button>
                      ))}
                      {filteredCompanies.map((company) => (
                        <button
                          key={`co-${company.id}`}
                          type="button"
                          onClick={onOpenRecycleMarket}
                          className="w-full py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer hover:opacity-80"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111512] truncate">{company.name}</p>
                            <p className="text-[11px] text-[#5E6B5C] truncate">Recycling Hub · {company.neighborhood}</p>
                          </div>
                          <span className="text-[11px] font-semibold text-[#28643E] shrink-0">Open</span>
                        </button>
                      ))}
                      {filteredArticles.map((article) => (
                        <button
                          key={`art-${article.id}`}
                          type="button"
                          onClick={onOpenArticles}
                          className="w-full py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer hover:opacity-80"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111512] truncate">{article.title}</p>
                            <p className="text-[11px] text-[#5E6B5C] truncate">Article · {article.topicLabel}</p>
                          </div>
                          <span className="text-[11px] font-semibold text-[#28643E] shrink-0">Read</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Impact Summary Strip */}
              <div className="pb-5 border-b border-[#E6EEDF] grid grid-cols-3 sm:grid-cols-6 gap-4">
                <button
                  type="button"
                  onClick={() => setSectionTab('spots')}
                  className="text-left rounded-xl p-1.5 -m-1.5 hover:bg-[#F4F8EE] transition-colors cursor-pointer"
                >
                  <p className="font-display text-2xl font-bold tabular-nums text-[#D96D20]">
                    {ownedSpots.length}
                  </p>
                  <p className="text-xs text-[#5E6B5C] mt-0.5">Reported Spots</p>
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('recycling')}
                  className="text-left rounded-xl p-1.5 -m-1.5 hover:bg-[#F4F8EE] transition-colors cursor-pointer"
                >
                  <p className="font-display text-2xl font-bold tabular-nums text-[#111512]">
                    {ownedCompanies.length}
                  </p>
                  <p className="text-xs text-[#5E6B5C] mt-0.5">Listed Companies</p>
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('jobs')}
                  className="text-left rounded-xl p-1.5 -m-1.5 hover:bg-[#F4F8EE] transition-colors cursor-pointer"
                >
                  <p className="font-display text-2xl font-bold tabular-nums text-[#111512]">
                    {ownedEvents.length}
                  </p>
                  <p className="text-xs text-[#5E6B5C] mt-0.5">Hosted Jobs</p>
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('jobs')}
                  className="text-left rounded-xl p-1.5 -m-1.5 hover:bg-[#F4F8EE] transition-colors cursor-pointer"
                >
                  <p className="font-display text-2xl font-bold tabular-nums text-[#28643E]">
                    {joinedEvents.length}
                  </p>
                  <p className="text-xs text-[#5E6B5C] mt-0.5">Joined Jobs</p>
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('recycling')}
                  className="text-left rounded-xl p-1.5 -m-1.5 hover:bg-[#F4F8EE] transition-colors cursor-pointer"
                >
                  <p className="font-display text-2xl font-bold tabular-nums text-[#28643E]">
                    {ownedListings.length}
                  </p>
                  <p className="text-xs text-[#5E6B5C] mt-0.5">Recyclable Lots</p>
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('articles')}
                  className="text-left rounded-xl p-1.5 -m-1.5 hover:bg-[#F4F8EE] transition-colors cursor-pointer"
                >
                  <p className="font-display text-2xl font-bold tabular-nums text-[#111512]">
                    {ownedArticles.length}
                  </p>
                  <p className="text-xs text-[#5E6B5C] mt-0.5">Published Articles</p>
                </button>
              </div>
              {/* Member Information Toggle + Always-Visible Active Account Role */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div className="rounded-2xl border border-[#DCE7CE] bg-[#FBFDF8] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setMemberInfoOpen((prev) => !prev)}
                    aria-expanded={memberInfoOpen}
                    aria-controls="member-info-panel"
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F8EE] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <h2 className="font-display text-sm sm:text-base font-bold text-[#111512]">
                        Member Information
                      </h2>
                      <p className="text-xs text-[#5E6B5C] truncate mt-0.5">
                        {currentUser.displayName} · {locationSummary || currentUser.email}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#C8D7B2] text-xs font-semibold text-[#111512] shrink-0">
                      <span>{memberInfoOpen ? 'Hide' : 'Show'}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#28643E] transition-transform duration-200 ${
                          memberInfoOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  {memberInfoOpen && (
                    <div
                      id="member-info-panel"
                      className="p-4 sm:p-5 bg-white border-t border-[#E6EEDF] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#111512]">
                          Member Profile
                        </h3>
                        <button
                          type="button"
                          onClick={handleOpenEdit}
                          className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>

                      <dl className="divide-y divide-[#E6EEDF] text-sm">
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <dt className="text-xs text-[#5E6B5C]">Display Name</dt>
                          <dd className="font-medium text-[#111512] text-right truncate">
                            {currentUser.displayName}
                          </dd>
                        </div>
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <dt className="text-xs text-[#5E6B5C]">Email</dt>
                          <dd className="font-medium text-[#111512] text-right truncate">
                            {currentUser.email}
                          </dd>
                        </div>
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <dt className="text-xs text-[#5E6B5C]">Location</dt>
                          <dd className="font-medium text-[#111512] text-right truncate">
                            {locationSummary || 'Not set yet'}
                          </dd>
                        </div>
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <dt className="text-xs text-[#5E6B5C]">Value Chain Category</dt>
                          <dd className="font-medium text-[#111512] text-right truncate">
                            {currentNicheCategoryObj?.title || 'Not set yet'}
                          </dd>
                        </div>
                        <div className="py-2.5 flex items-center justify-between gap-4">
                          <dt className="text-xs text-[#5E6B5C]">Niche Focus</dt>
                          <dd className="font-medium text-[#28643E] text-right truncate">
                            {currentUser.nicheFocus || 'Not set yet'}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}
                </div>

                {/* Business Application Status & Account Role */}
                <div className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-[#111512]">
                        Active Account Role
                      </h2>
                      {isBusinessRole && ownedCompanies.length > 0 ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#28643E]">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          <span>Business</span>
                        </span>
                      ) : appStatus === 'approved' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#28643E]">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          <span>Approved</span>
                        </span>
                      ) : appStatus === 'pending' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309]">
                          <Clock className="w-4 h-4" aria-hidden="true" />
                          <span>Pending</span>
                        </span>
                      ) : appStatus === 'rejected' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
                          <AlertCircle className="w-4 h-4" aria-hidden="true" />
                          <span>Rejected</span>
                        </span>
                      ) : null}
                    </div>

                    {isBusinessRole && ownedCompanies.length > 0 ? (
                      <div className="space-y-2.5">
                        <p className="text-xs text-[#5E6B5C] leading-relaxed">
                          Business account active: you can host cleanup jobs under your registered
                          business, report spots, and write articles.
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={onOpenCreateEvent}
                            className="h-10 px-4 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <CalendarPlus className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
                            <span>Host Cleanup Job</span>
                          </button>
                          <button
                            type="button"
                            onClick={onOpenRegisterCompany}
                            className="h-10 px-4 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Building2 className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                            <span>Add another facility</span>
                          </button>
                        </div>
                      </div>
                    ) : appStatus === 'approved' || isBusinessRole ? (
                      <div className="p-4 rounded-2xl border border-[#B5D294] bg-[#EAF4DF] space-y-2.5">
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-[#111512]">
                            {businessApplication?.business_name || 'Your business'} is approved
                          </p>
                          {businessApplication && (
                            <p className="text-xs text-[#435141]">
                              {getBusinessTypeLabel(businessApplication.type)} ·{' '}
                              {getBusinessSetupLabel(businessApplication.setup)}
                            </p>
                          )}
                          <p className="text-xs text-[#435141] leading-relaxed">
                            Finish adding your buy-back rates and hours so households can find you
                            and you can host cleanup jobs.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={onOpenRegisterCompany}
                          className="h-10 px-5 rounded-full bg-[#28643E] hover:bg-[#1F5132] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Complete your business profile</span>
                        </button>
                      </div>
                    ) : appStatus === 'pending' && businessApplication ? (
                      <div className="p-4 rounded-2xl border border-[#E7D8B1] bg-[#FFFBEB] space-y-2.5">
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-[#111512]">
                            {businessApplication.business_name}
                          </p>
                          <p className="text-xs text-[#435141]">
                            {getBusinessTypeLabel(businessApplication.type)} ·{' '}
                            {getBusinessSetupLabel(businessApplication.setup)}
                          </p>
                          <p className="text-xs text-[#5E6B5C] leading-relaxed">
                            Your application is under admin review. You remain a community member
                            until approved.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={onOpenBusinessApplication}
                          className="h-10 px-4 rounded-full bg-white hover:bg-[#F4F8EE] border border-[#C8D7B2] text-[#111512] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                          <span>Edit application</span>
                        </button>
                      </div>
                    ) : appStatus === 'rejected' && businessApplication ? (
                      <div className="p-4 rounded-2xl border border-red-200 bg-red-50 space-y-2.5">
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-[#111512]">
                            {businessApplication.business_name} was not approved
                          </p>
                          <p className="text-xs text-red-800 leading-relaxed">
                            Reason:{' '}
                            {businessApplication.rejection_reason ||
                              'Application did not meet verification requirements.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={onOpenBusinessApplication}
                          className="h-10 px-5 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Building2 className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
                          <span>Apply again</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <button
                          type="button"
                          onClick={onOpenBusinessApplication}
                          className="h-10 px-4 rounded-full text-xs font-semibold border bg-[#F4F8EE] text-[#111512] border-[#C8D7B2] hover:bg-[#EAF3DD] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Building2 className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                          <span>Register as a business</span>
                        </button>
                        <p className="text-xs text-[#5E6B5C] leading-relaxed">
                          You can report cleanup spots and write articles by default. Register as a
                          business to host cleanup jobs once approved.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F8EE] flex items-start gap-3">
                    <ShieldCheck
                      className="w-5 h-5 text-[#28643E] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-1 text-xs text-[#435141]">
                      <p className="font-semibold text-[#111512]">
                        Account Ownership & Security
                      </p>
                      <p className="leading-relaxed">
                        Only your signed-in profile can edit your recycling buy-back rates,
                        accept offers on your recyclable lots, mark your reported spots cleaned,
                        or manage your cleanup jobs and articles.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Actions (Mobile only — on PC this lives in the header toggle) */}
              <div className="md:hidden pt-4 border-t border-[#E6EEDF] space-y-3">
                <h2 className="font-display text-base font-bold text-[#111512]">
                  Quick Actions
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenReportModal}
                    className="h-11 px-4 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Flag className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
                    <span>Report Spot</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canHostJobs}
                    onClick={onOpenCreateEvent}
                    title={
                      !isApprovedBusiness
                        ? 'Apply and get admin approval to host cleanup jobs'
                        : ownedCompanies.length === 0
                        ? 'Complete your business profile first to host cleanup jobs'
                        : 'Host a cleanup job under one of your listed businesses'
                    }
                    className={`h-11 px-4 rounded-full border text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
                      !canHostJobs
                        ? 'bg-[#F4F8EE] border-[#DCE7CE] text-[#7B8C74] opacity-70 cursor-not-allowed'
                        : 'bg-[#F4F8EE] hover:bg-[#EAF3DD] border-[#C8D7B2] text-[#111512] cursor-pointer'
                    }`}
                  >
                    <CalendarPlus
                      className={`w-3.5 h-3.5 ${
                        !canHostJobs ? 'text-[#7B8C74]' : 'text-[#28643E]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>Host Cleanup Job</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSellModal}
                    className="h-11 px-4 rounded-full bg-[#28643E] hover:bg-[#1F5132] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Recycle className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
                    <span>Sell Recyclables</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBusinessActionClick}
                    className="h-11 px-4 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                    <span>
                      {isApprovedBusiness
                        ? 'Complete your business profile'
                        : appStatus === 'pending'
                        ? 'Edit application'
                        : appStatus === 'rejected'
                        ? 'Apply again'
                        : 'Register as a business'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenArticles}
                    className="h-11 px-4 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                    <span>Write Article</span>
                  </button>
                </div>
                {!canHostJobs && (
                  <p className="text-xs text-[#5E6B5C]">
                    Hosting cleanup jobs requires an approved business account.{' '}
                    <button
                      type="button"
                      onClick={handleBusinessActionClick}
                      className="font-semibold text-[#28643E] hover:text-[#1B4A2D] underline underline-offset-2 cursor-pointer"
                    >
                      {isApprovedBusiness
                        ? 'Complete your business profile'
                        : appStatus === 'pending'
                        ? 'View your pending application'
                        : appStatus === 'rejected'
                        ? 'Apply again'
                        : 'Register as a business'}
                    </button>
                    .
                  </p>
                )}
              </div>
            </div>
          )}

          {/* CLEANUP JOBS TAB */}
          {sectionTab === 'jobs' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#111512]">
                  Your Cleanup Jobs
                </h2>
                {canHostJobs ? (
                  <button
                    type="button"
                    onClick={onOpenCreateEvent}
                    className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                  >
                    + Host Cleanup Job
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleBusinessActionClick}
                    className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                  >
                    {isApprovedBusiness
                      ? '+ Complete your business profile'
                      : appStatus === 'pending'
                      ? 'Edit pending application'
                      : appStatus === 'rejected'
                      ? '+ Apply again'
                      : '+ Register as a business'}
                  </button>
                )}
              </div>

              {!canHostJobs && (
                <div className="p-4 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-[#435141] leading-relaxed">
                    {isApprovedBusiness
                      ? 'Your business application is approved. Complete your business profile to host cleanup jobs under it.'
                      : appStatus === 'pending'
                      ? 'Your business application is pending admin review. You stay a community member until approved.'
                      : appStatus === 'rejected'
                      ? 'Your previous business application was rejected. Review the feedback and apply again.'
                      : 'Register as a business to host cleanup jobs once an admin approves your application.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleBusinessActionClick}
                    className="px-4 py-2 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold shrink-0 self-start sm:self-auto cursor-pointer"
                  >
                    {isApprovedBusiness
                      ? 'Complete your business profile'
                      : appStatus === 'pending'
                      ? 'Edit application'
                      : appStatus === 'rejected'
                      ? 'Apply again'
                      : 'Register as a business'}
                  </button>
                </div>
              )}

              {filteredJobs.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#F4F8EE] text-center space-y-2.5">
                  <p className="text-sm font-semibold text-[#111512]">
                    {normalizedQuery
                      ? 'No cleanup jobs match your search'
                      : 'No cleanup jobs hosted or joined yet'}
                  </p>
                  <p className="text-xs text-[#5E6B5C] max-w-md mx-auto">
                    {normalizedQuery
                      ? 'Clear your search query or manage your jobs from your Profile.'
                      : canHostJobs
                      ? 'Host a cleanup job under one of your registered businesses or join community jobs.'
                      : 'Register as a business on your Profile to host cleanup jobs, or join existing neighborhood jobs.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {normalizedQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="px-4 py-2 rounded-full bg-white border border-[#C8D7B2] text-[#111512] text-xs font-semibold cursor-pointer"
                      >
                        Clear Search
                      </button>
                    )}
                    {canHostJobs ? (
                      <button
                        type="button"
                        onClick={onOpenCreateEvent}
                        className="px-5 py-2 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold cursor-pointer"
                      >
                        Host Cleanup Job
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleBusinessActionClick}
                        className="px-5 py-2 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold cursor-pointer"
                      >
                        {isApprovedBusiness
                          ? 'Complete your business profile'
                          : appStatus === 'pending'
                          ? 'Edit application'
                          : appStatus === 'rejected'
                          ? 'Apply again'
                          : 'Register as a business'}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#E6EEDF]">
                  {filteredJobs.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onSelectOwnedEvent(ev)}
                      className="w-full py-3.5 px-2 hover:bg-[#F8FAF4] rounded-xl text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold text-[#111512] truncate">{ev.title}</p>
                        <p className="text-xs text-[#5E6B5C] truncate tabular-nums">
                          {ev.date} · {ev.companyName || ev.organizer} · {ev.locationName} ·{' '}
                          {ev.volunteerCount ?? ev.volunteers.length}/{ev.maxVolunteers} volunteers
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#28643E] shrink-0">
                        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{ev.isOwner ? 'Host' : 'Registered'}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* REPORTED SPOTS TAB */}
          {sectionTab === 'spots' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#111512]">
                  Your Reported Spots
                </h2>
                <button
                  type="button"
                  onClick={onOpenReportModal}
                  className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                >
                  + Report Spot
                </button>
              </div>

              {filteredSpots.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#F4F8EE] text-center space-y-2.5">
                  <p className="text-sm font-semibold text-[#111512]">
                    {normalizedQuery
                      ? 'No reported spots match your search'
                      : 'No spots reported by your profile yet'}
                  </p>
                  <p className="text-xs text-[#5E6B5C] max-w-md mx-auto">
                    {normalizedQuery
                      ? 'Clear your search query or report a new litter hotspot.'
                      : 'Pin litter hotspots needing community cleanup to track status updates and votes.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {normalizedQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="px-4 py-2 rounded-full bg-white border border-[#C8D7B2] text-[#111512] text-xs font-semibold cursor-pointer"
                      >
                        Clear Search
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenReportModal}
                      className="px-5 py-2 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold cursor-pointer"
                    >
                      Report Spot
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#E6EEDF]">
                  {filteredSpots.map((spot) => (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => onSelectOwnedSpot(spot)}
                      className="w-full py-3.5 px-2 hover:bg-[#F8FAF4] rounded-xl text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-1.5 text-xs">
                          <span className={getStatusTextClass(spot.status)}>
                            {getStatusLabel(spot.status)}
                          </span>
                          <span aria-hidden="true" className="text-[#8E9B87]">
                            ·
                          </span>
                          <span className={getPriorityTextClass(spot.priority)}>
                            {getPriorityLabel(spot.priority)}
                          </span>
                          <span aria-hidden="true" className="text-[#8E9B87]">
                            ·
                          </span>
                          <span className="text-[#5E6B5C] tabular-nums">
                            {formatRelativeTime(spot.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#111512] truncate">{spot.title}</p>
                        <p className="text-xs text-[#5E6B5C] truncate flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#D96D20] shrink-0" aria-hidden="true" />
                          <span className="truncate">{spot.neighborhood}</span>
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#28643E] shrink-0 tabular-nums">
                        {spot.upvotes} votes · View
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* RECYCLING TAB */}
          {sectionTab === 'recycling' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[#111512]">
                    Your Recyclable Lots
                  </h2>
                  <button
                    type="button"
                    onClick={onOpenSellModal}
                    className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                  >
                    + Sell Recyclables
                  </button>
                </div>

                {filteredListings.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-[#F4F8EE] space-y-2">
                    <p className="text-xs text-[#5E6B5C] leading-relaxed">
                      {normalizedQuery
                        ? 'No recyclable lots match your search.'
                        : 'Sorted plastics, cans, paper, or scrap metal you list for sale to recycling companies will appear here.'}
                    </p>
                    <button
                      type="button"
                      onClick={normalizedQuery ? () => setSearchQuery('') : onOpenSellModal}
                      className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                    >
                      {normalizedQuery ? 'Clear search →' : 'List recyclable lot →'}
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E6EEDF]">
                    {filteredListings.map((lot) => (
                      <button
                        key={lot.id}
                        type="button"
                        onClick={onOpenRecycleMarket}
                        className="w-full py-3 px-2 hover:bg-[#F8FAF4] rounded-xl text-left flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#111512] truncate">
                            {lot.title}
                          </p>
                          <p className="text-xs text-[#5E6B5C] truncate tabular-nums">
                            {lot.material} · {lot.weightKg} kg · {lot.offers.length}{' '}
                            {lot.offers.length === 1 ? 'offer' : 'offers'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#28643E] shrink-0">
                          <Package className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {lot.status === 'collected_paid'
                              ? 'Paid'
                              : lot.status === 'offer_accepted'
                              ? 'Scheduled'
                              : 'Open'}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[#111512]">
                    Your Registered Businesses
                  </h2>
                  <button
                    type="button"
                    onClick={handleBusinessActionClick}
                    className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                  >
                    {isApprovedBusiness
                      ? '+ Complete your business profile'
                      : appStatus === 'pending'
                      ? 'Edit application'
                      : appStatus === 'rejected'
                      ? '+ Apply again'
                      : '+ Register as a business'}
                  </button>
                </div>

                {filteredCompanies.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-[#F4F8EE] space-y-2">
                    <p className="text-xs text-[#5E6B5C] leading-relaxed">
                      {normalizedQuery
                        ? 'No registered businesses match your search.'
                        : isApprovedBusiness
                        ? 'Your application is approved. Complete your business profile with buy-back rates so nearby households can sell sorted materials and you can host cleanup jobs.'
                        : appStatus === 'pending'
                        ? 'Your business application is currently Pending admin review.'
                        : 'Apply to register as a business so you can publish buy-back rates and host cleanup jobs once approved.'}
                    </p>
                    <button
                      type="button"
                      onClick={normalizedQuery ? () => setSearchQuery('') : handleBusinessActionClick}
                      className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                    >
                      {normalizedQuery
                        ? 'Clear search →'
                        : isApprovedBusiness
                        ? 'Complete your business profile →'
                        : appStatus === 'pending'
                        ? 'Edit application →'
                        : appStatus === 'rejected'
                        ? 'Apply again →'
                        : 'Register as a business →'}
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E6EEDF]">
                    {filteredCompanies.map((company) => (
                      <button
                        key={company.id}
                        type="button"
                        onClick={onOpenRecycleMarket}
                        className="w-full py-3 px-2 hover:bg-[#F8FAF4] rounded-xl text-left flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#111512] truncate">
                            {company.name}
                          </p>
                          <p className="text-xs text-[#5E6B5C] truncate tabular-nums">
                            {company.neighborhood} · {company.rates.length} materials
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#28643E] shrink-0">View</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ARTICLES TAB */}
          {sectionTab === 'articles' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#111512]">
                  Your Published Articles
                </h2>
                <button
                  type="button"
                  onClick={onOpenArticles}
                  className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
                >
                  Open Articles
                </button>
              </div>

              {filteredArticles.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#F4F8EE] text-center space-y-2.5">
                  <p className="text-sm font-semibold text-[#111512]">
                    {normalizedQuery
                      ? 'No published articles match your search'
                      : 'No articles published yet'}
                  </p>
                  <p className="text-xs text-[#5E6B5C] max-w-md mx-auto">
                    {normalizedQuery
                      ? 'Clear your search query or explore all community articles.'
                      : 'Share recycling guides, cleanup stories, or local sustainability lessons on the Articles page.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {normalizedQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="px-4 py-2 rounded-full bg-white border border-[#C8D7B2] text-[#111512] text-xs font-semibold cursor-pointer"
                      >
                        Clear Search
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenArticles}
                      className="px-5 py-2 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-xs font-semibold cursor-pointer"
                    >
                      Go to Articles
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#E6EEDF]">
                  {filteredArticles.map((article) => (
                    <button
                      key={article.id}
                      type="button"
                      onClick={onOpenArticles}
                      className="w-full py-3.5 px-2 hover:bg-[#F8FAF4] rounded-xl text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold text-[#111512] truncate">
                          {article.title}
                        </p>
                        <p className="text-xs text-[#5E6B5C] truncate tabular-nums">
                          {article.topicLabel} · {article.readTimeMinutes} min read
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#28643E] shrink-0">Read</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
