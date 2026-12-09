import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Calendar,
  ChevronDown,
  Clock,
  Lock,
  MapPin,
  MessageSquare,
  Navigation,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { AuthUser, CleanupEvent, CleanupSpot, EventVolunteer } from '../types';
import { api } from '../api/client';
import { ResilientImage } from './ResilientImage';
import { BotanicalWaveBackdrop } from './EcoIllustrations';
import {
  LocationFilter,
  type CityOption,
  type CountryOption,
  type SuburbOption,
} from './LocationFilter';
import { formatKmAway, haversineKm, inferGlobalLocation } from '../utils/location';
import { formatEventDate, formatRelativeTime } from '../utils/formatters';

interface CommunityBoardProps {
  events: CleanupEvent[];
  spots: CleanupSpot[];
  currentUser: AuthUser | null;
  highlightedEventId: string | null;
  userLocation?: { lat: number; lng: number } | null;
  countryFilter: string;
  cityFilter: string;
  suburbFilter: string;
  onChangeCountry: (country: string) => void;
  onChangeCity: (city: string) => void;
  onChangeSuburb: (suburb: string) => void;
  onClearRegionFilter: () => void;
  onOpenCreateEvent: () => void;
  onRequireAuth: (reason: string) => void;
  onViewOnMap: (event: CleanupEvent) => void;
  onRouteToEvent: (event: CleanupEvent) => void;
  onRsvp: (eventId: string, action: 'join' | 'leave') => Promise<void>;
  onAddComment: (eventId: string, text: string) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  reporterTokens?: Record<string, string>;
  unlockedVolunteers?: Record<string, EventVolunteer[]>;
  onUnlockVolunteers?: (
    event: CleanupEvent,
    volunteers: EventVolunteer[],
    token: string
  ) => void;
  onLockVolunteers?: (event: CleanupEvent) => void;
  onRefreshVolunteers?: (event: CleanupEvent) => Promise<void>;
}

function getVolunteerCount(ev: CleanupEvent): number {
  return typeof ev.volunteerCount === 'number' ? ev.volunteerCount : ev.volunteers.length;
}

function formatCompactDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatRewardAmount(amount?: number, currency = '$'): string | null {
  if (typeof amount !== 'number' || amount <= 0) return null;
  const formatted = amount.toLocaleString(undefined, {
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  });
  return `${currency}${formatted}`;
}

export function CommunityBoard({
  events,
  spots,
  currentUser,
  highlightedEventId,
  userLocation = null,
  countryFilter,
  cityFilter,
  suburbFilter,
  onChangeCountry,
  onChangeCity,
  onChangeSuburb,
  onClearRegionFilter,
  onOpenCreateEvent,
  onRequireAuth,
  onViewOnMap,
  onRouteToEvent,
  onRsvp,
  onAddComment,
  onDeleteEvent,
  reporterTokens = {},
  unlockedVolunteers = {},
  onUnlockVolunteers,
  onLockVolunteers,
  onRefreshVolunteers,
}: CommunityBoardProps) {
  const [selectedEventId, setSelectedEventId] = useState<string | null>(
    highlightedEventId || events[0]?.id || null
  );
  const [showingDetail, setShowingDetail] = useState<boolean>(Boolean(highlightedEventId));
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const [filterMode, setFilterMode] = useState<'all' | 'open_spots' | 'joined' | 'owned'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cardPhotoIndex, setCardPhotoIndex] = useState<Record<string, number>>({});
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [unlockFormOpenFor, setUnlockFormOpenFor] = useState<string | null>(null);
  const [authReporterName, setAuthReporterName] = useState('');
  const [authPasscode, setAuthPasscode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(null);
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);

  useEffect(() => {
    if (highlightedEventId) {
      setSelectedEventId(highlightedEventId);
      setShowingDetail(true);
    }
  }, [highlightedEventId]);

  useEffect(() => {
    if (!showingDetail) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowingDetail(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showingDetail]);

  useEffect(() => {
    if (!currentUser && (filterMode === 'owned' || filterMode === 'joined')) {
      setFilterMode('all');
    }
  }, [currentUser, filterMode]);

  const { countryOptions, cityOptions, suburbOptions } = useMemo(() => {
    const countryMap = new Map<string, number>();
    const cityMap = new Map<string, CityOption>();
    const suburbMap = new Map<string, SuburbOption>();

    events.forEach((ev) => {
      const loc = inferGlobalLocation(ev);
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
  }, [events]);

  const regionAndSearchMatched = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = events.filter((ev) => {
      const loc = inferGlobalLocation(ev);
      if (countryFilter !== 'all' && loc.country !== countryFilter) {
        return false;
      }
      if (cityFilter !== 'all' && loc.city !== cityFilter) {
        return false;
      }
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) {
        return false;
      }
      if (q) {
        const hay = `${ev.title} ${ev.description} ${ev.locationName} ${ev.meetingPoint} ${ev.organizer} ${ev.date} ${ev.suppliesProvided.join(' ')} ${loc.country} ${loc.city} ${loc.suburb}`.toLowerCase();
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
  }, [events, countryFilter, cityFilter, suburbFilter, userLocation, searchQuery]);

  const tabCounts = useMemo(() => {
    const all = regionAndSearchMatched.length;
    const open_spots = regionAndSearchMatched.filter(
      (ev) => getVolunteerCount(ev) < ev.maxVolunteers
    ).length;
    const joined = regionAndSearchMatched.filter((ev) => Boolean(ev.hasJoined)).length;
    const owned = regionAndSearchMatched.filter((ev) => Boolean(ev.isOwner)).length;
    return { all, open_spots, joined, owned };
  }, [regionAndSearchMatched]);

  const filteredEvents = useMemo(() => {
    return regionAndSearchMatched.filter((ev) => {
      if (filterMode === 'open_spots' && getVolunteerCount(ev) >= ev.maxVolunteers) {
        return false;
      }
      if (filterMode === 'joined' && !ev.hasJoined) {
        return false;
      }
      if (filterMode === 'owned' && !ev.isOwner) {
        return false;
      }
      return true;
    });
  }, [regionAndSearchMatched, filterMode]);

  useEffect(() => {
    if (filteredEvents.length === 0) {
      setSelectedEventId(null);
      return;
    }
    const stillVisible = filteredEvents.some((ev) => ev.id === selectedEventId);
    if (!stillVisible) {
      setSelectedEventId(filteredEvents[0].id);
    }
  }, [filteredEvents, selectedEventId]);

  const activeEventIndex = filteredEvents.findIndex((ev) => ev.id === selectedEventId);
  const activeEvent = activeEventIndex >= 0 ? filteredEvents[activeEventIndex] : null;
  const activeEventLocation = activeEvent ? inferGlobalLocation(activeEvent) : null;

  useEffect(() => {
    if (!activeEvent) return;
    const hasToken = Boolean(
      activeEvent.isOwner ||
        reporterTokens[`event:${activeEvent.id}`] ||
        (activeEvent.spotId ? reporterTokens[`spot:${activeEvent.spotId}`] : undefined)
    );
    if (hasToken && !unlockedVolunteers[activeEvent.id] && activeEvent.volunteers.length === 0) {
      onRefreshVolunteers?.(activeEvent);
    }
  }, [activeEvent, reporterTokens, unlockedVolunteers, onRefreshVolunteers]);

  const handleToggleJoin = async (ev: CleanupEvent) => {
    if (!currentUser) {
      onRequireAuth(`Sign in to register for "${ev.title}".`);
      return;
    }
    setActionError(null);
    const isJoined = Boolean(ev.hasJoined);
    setBusyEventId(ev.id);
    try {
      await onRsvp(ev.id, isJoined ? 'leave' : 'join');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update registration.');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleAuthenticateReporter = async (e: React.FormEvent, ev: CleanupEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmedPass = authPasscode.trim();
    if (trimmedPass.length < 4) {
      setAuthError('Passcode must be at least 4 characters.');
      return;
    }

    const mode = ev.reporterClaimed ? 'unlock' : 'claim';
    if (mode === 'claim' && !authReporterName.trim()) {
      setAuthError('Please enter the reporter name to verify ownership.');
      return;
    }

    setAuthLoading(true);
    try {
      const res = await api.authenticateReporter(ev.id, {
        mode,
        reporterName: mode === 'claim' ? authReporterName.trim() : undefined,
        passcode: trimmedPass,
      });
      onUnlockVolunteers?.(ev, res.volunteers, res.reporterToken);
      setUnlockFormOpenFor(null);
      setAuthPasscode('');
      setAuthReporterName('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to verify reporter access.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent, eventId: string) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth('Sign in to post a coordination note.');
      return;
    }
    const text = (commentText[eventId] || '').trim();
    if (!text) return;
    setActionError(null);
    setBusyEventId(eventId);
    try {
      await onAddComment(eventId, text);
      setCommentText((prev) => ({ ...prev, [eventId]: '' }));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to post note.');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleConfirmDeleteEvent = async (eventId: string) => {
    setActionError(null);
    setDeletingEventId(eventId);
    try {
      await onDeleteEvent(eventId);
      setConfirmDeleteEventId(null);
      setShowingDetail(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete event.');
    } finally {
      setDeletingEventId(null);
    }
  };

  const handleSelectEvent = (eventId: string) => {
    setActionError(null);
    setConfirmDeleteEventId(null);
    setSelectedEventId(eventId);
    setShowingDetail(true);
  };

  const hasActiveFilter =
    countryFilter !== 'all' ||
    cityFilter !== 'all' ||
    suburbFilter !== 'all' ||
    filterMode !== 'all' ||
    Boolean(searchQuery.trim());

  const openSpotCount = useMemo(
    () => spots.filter((s) => s.status !== 'cleaned').length,
    [spots]
  );

  const jobTabs = [
    { id: 'all' as const, label: 'All Jobs', count: tabCounts.all },
    { id: 'open_spots' as const, label: 'Open Slots', count: tabCounts.open_spots },
    ...(currentUser
      ? [
          { id: 'joined' as const, label: 'My RSVPs', count: tabCounts.joined },
          { id: 'owned' as const, label: 'My Posts', count: tabCounts.owned },
        ]
      : []),
  ];

  const activeIsJoined = Boolean(activeEvent?.hasJoined);
  const activeVolunteerCount = activeEvent ? getVolunteerCount(activeEvent) : 0;
  const activeIsFull = Boolean(
    activeEvent && activeVolunteerCount >= activeEvent.maxVolunteers
  );
  const activeReporterToken = activeEvent
    ? reporterTokens[`event:${activeEvent.id}`] ||
      (activeEvent.spotId ? reporterTokens[`spot:${activeEvent.spotId}`] : undefined)
    : undefined;
  const activeUnlockedRoster = activeEvent
    ? unlockedVolunteers[activeEvent.id] ||
      (activeEvent.isOwner && activeEvent.volunteers.length > 0
        ? activeEvent.volunteers
        : undefined)
    : undefined;
  const canViewRoster = Boolean(
    activeEvent && (activeEvent.isOwner || activeReporterToken) && activeUnlockedRoster
  );

  const renderDetailSpotlight = () => {
    if (!activeEvent || !activeEventLocation) return null;

    const activeRewardLabel = formatRewardAmount(
      activeEvent.participantReward,
      activeEvent.rewardCurrency
    );
    const activeLinkedSpot = activeEvent.spotId
      ? spots.find((s) => s.id === activeEvent.spotId)
      : undefined;
    const activePhotos = [
      activeEvent.bannerUrl,
      ...(activeLinkedSpot?.photoUrl && activeLinkedSpot.photoUrl !== activeEvent.bannerUrl
        ? [activeLinkedSpot.photoUrl]
        : []),
      ...(activeLinkedSpot?.afterPhotoUrl ? [activeLinkedSpot.afterPhotoUrl] : []),
    ].filter(Boolean);
    const activePhotoIdx = Math.min(
      cardPhotoIndex[activeEvent.id] || 0,
      Math.max(activePhotos.length - 1, 0)
    );
    const activeHeroUrl = activePhotos[activePhotoIdx] || activeEvent.bannerUrl;
    const activeStatusLabel = activeIsJoined
      ? 'Registered'
      : activeEvent.isOwner
      ? 'Your Post'
      : activeIsFull
      ? 'Crew Full'
      : 'Open Slots';

    return (
      <div className="w-full sm:max-w-2xl max-h-[92dvh] sm:max-h-[88dvh] bg-white text-[#111512] rounded-t-[26px] sm:rounded-[28px] shadow-2xl border border-[#DCE7CE] flex flex-col overflow-hidden">
        {/* Clean Top Modal Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-[#E6EEDF] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#28643E] truncate">
              {activeStatusLabel}
            </span>
            {activeEvent.isOwner && (
              <>
                <span aria-hidden="true" className="text-[#C8D7B2]">·</span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#111512] shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                  <span>Host</span>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onRouteToEvent(activeEvent)}
              className="h-8 px-3 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
              <span>Route</span>
            </button>
            <button
              type="button"
              onClick={() => onViewOnMap(activeEvent)}
              className="h-8 px-3 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-[#111512] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#D96D20]" aria-hidden="true" />
              <span className="hidden sm:inline">View on Map</span>
              <span className="sm:hidden">Map</span>
            </button>
            <button
              type="button"
              onClick={() => setShowingDetail(false)}
              aria-label="Close cleanup details"
              className="w-8 h-8 rounded-full bg-[#F4F8EE] hover:bg-[#E6EEDF] text-[#111512] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Hero Cover Photo */}
          <div className="relative aspect-16/9 w-full rounded-[20px] overflow-hidden bg-[#EAF3DD] border border-[#DCE7CE]">
            <ResilientImage
              src={activeHeroUrl}
              alt={activeEvent.title}
              fallbackLabel={activeEvent.locationName}
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
            />
            {activeRewardLabel && (
              <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F6D155] text-[#111512] text-xs font-bold tabular-nums shadow-xs">
                <Banknote className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Earn {activeRewardLabel}</span>
              </span>
            )}
            <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-xs text-white">
              <span className="font-semibold truncate">
                {activeEventLocation.suburb !== activeEventLocation.city
                  ? `${activeEventLocation.suburb} · ${activeEventLocation.city}`
                  : activeEventLocation.city}
              </span>
              <span className="text-white/85 shrink-0">{activeEventLocation.country}</span>
            </div>
          </div>

          {activePhotos.length > 1 && (
            <div className="flex items-center justify-center gap-1.5 -mt-2">
              {activePhotos.map((_, dotIdx) => (
                <button
                  key={dotIdx}
                  type="button"
                  aria-label={`View photo ${dotIdx + 1}`}
                  onClick={() =>
                    setCardPhotoIndex((prev) => ({ ...prev, [activeEvent.id]: dotIdx }))
                  }
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    dotIdx === activePhotoIdx
                      ? 'w-4 bg-[#28643E]'
                      : 'w-1.5 bg-[#C8D7B2] hover:bg-[#4E8C56]'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Title & Description */}
          <div className="space-y-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111512] leading-tight [text-wrap:balance]">
              {activeEvent.title}
            </h2>
            <p className="text-sm text-[#4A5748] leading-relaxed">{activeEvent.description}</p>
          </div>

          {/* 4-Column Metric Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
            <div className="rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] p-3 text-center space-y-0.5">
              <Banknote className="w-4 h-4 mx-auto text-[#28643E]" aria-hidden="true" />
              <p className="text-xs font-bold text-[#111512] tabular-nums truncate">
                {activeRewardLabel || 'Volunteer'}
              </p>
              <p className="text-[11px] text-[#5E6B5C]">
                {activeEvent.participantReward && activeEvent.participantReward > 0
                  ? 'Per participant'
                  : 'Unpaid drive'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] p-3 text-center space-y-0.5">
              <Calendar className="w-4 h-4 mx-auto text-[#28643E]" aria-hidden="true" />
              <p className="text-xs font-semibold text-[#111512] truncate">
                {formatEventDate(activeEvent.date, activeEvent.startTime)}
              </p>
              <p className="text-[11px] text-[#5E6B5C]">{activeEvent.durationHours} hrs</p>
            </div>
            <div className="rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] p-3 text-center space-y-0.5">
              <Users className="w-4 h-4 mx-auto text-[#28643E]" aria-hidden="true" />
              <p className="text-xs font-semibold text-[#111512] tabular-nums">
                {activeVolunteerCount} / {activeEvent.maxVolunteers}
              </p>
              <p className="text-[11px] text-[#5E6B5C]">Volunteers</p>
            </div>
            <div className="rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] p-3 text-center space-y-0.5">
              <Package className="w-4 h-4 mx-auto text-[#28643E]" aria-hidden="true" />
              <p className="text-xs font-semibold text-[#111512] tabular-nums">
                {activeEvent.suppliesProvided.length} items
              </p>
              <p className="text-[11px] text-[#5E6B5C]">Supplies</p>
            </div>
          </div>

          {/* Clean Hairline Details List */}
          <dl className="border-y border-[#E6EEDF] divide-y divide-[#EEF4E5] text-xs">
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <dt className="font-semibold text-[#5E6B5C] shrink-0">Participant payout</dt>
              <dd className="text-[#111512] sm:text-right">
                {activeRewardLabel
                  ? `${activeRewardLabel} per registered participant upon check-in & completion`
                  : 'Volunteer community drive (supplies & refreshments provided)'}
              </dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <dt className="font-semibold text-[#5E6B5C] shrink-0">Meeting point</dt>
              <dd className="text-[#111512] font-medium sm:text-right">
                {activeEvent.meetingPoint}
              </dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <dt className="font-semibold text-[#5E6B5C] shrink-0">Organizer</dt>
              <dd className="text-[#111512] font-medium sm:text-right">{activeEvent.organizer}</dd>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <dt className="font-semibold text-[#5E6B5C] shrink-0">Supplies provided</dt>
              <dd className="text-[#111512] sm:text-right">
                {activeEvent.suppliesProvided.join(' · ')}
              </dd>
            </div>
          </dl>

          {actionError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs font-medium text-red-800">
              {actionError}
            </div>
          )}

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={busyEventId === activeEvent.id || (!activeIsJoined && activeIsFull)}
              onClick={() => handleToggleJoin(activeEvent)}
              className={`flex-1 min-w-[160px] h-11 flex items-center justify-center gap-2 px-5 text-xs font-semibold rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                activeIsJoined
                  ? 'bg-[#EAF3DD] text-[#28643E] hover:bg-[#DCE7CE] border border-[#C8D7B2]'
                  : 'bg-[#111512] text-white hover:bg-[#232A25]'
              }`}
            >
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                {activeIsJoined
                  ? 'Registered · Leave'
                  : activeIsFull
                  ? 'Crew Full'
                  : currentUser
                  ? 'Register to Participate'
                  : 'Sign In to Register'}
              </span>
            </button>

            {activeEvent.isOwner &&
              (confirmDeleteEventId !== activeEvent.id ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteEventId(activeEvent.id)}
                  className="h-11 px-4 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-full px-3 py-1.5">
                  <span className="text-[11px] font-semibold text-red-800">Delete?</span>
                  <button
                    type="button"
                    disabled={deletingEventId === activeEvent.id}
                    onClick={() => handleConfirmDeleteEvent(activeEvent.id)}
                    className="px-2.5 py-1 text-[11px] font-bold bg-red-600 hover:bg-red-700 text-white rounded-full cursor-pointer"
                  >
                    {deletingEventId === activeEvent.id ? '...' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteEventId(null)}
                    className="px-2 py-1 text-[11px] text-[#5E6B5C] hover:text-[#111512] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ))}
          </div>

          {/* Private Volunteer Roster */}
          <div className="pt-4 border-t border-[#E6EEDF] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#111512] flex items-center gap-1.5">
                {canViewRoster ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                )}
                <span>Volunteer Roster (Reporter Only)</span>
              </p>

              {canViewRoster ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRefreshVolunteers?.(activeEvent)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#DCE7CE] rounded-full cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3 text-[#28643E]" aria-hidden="true" />
                    <span>Refresh</span>
                  </button>
                  {!activeEvent.isOwner && (
                    <button
                      type="button"
                      onClick={() => onLockVolunteers?.(activeEvent)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#DCE7CE] rounded-full cursor-pointer"
                    >
                      <Lock className="w-3 h-3 text-[#28643E]" aria-hidden="true" />
                      <span>Lock</span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setUnlockFormOpenFor((prev) =>
                      prev === activeEvent.id ? null : activeEvent.id
                    );
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer transition-colors"
                >
                  <Unlock className="w-3 h-3 text-[#28643E]" aria-hidden="true" />
                  <span>{activeEvent.reporterClaimed ? 'Unlock' : 'Reporter Access'}</span>
                </button>
              )}
            </div>

            {canViewRoster && activeUnlockedRoster ? (
              <div className="rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] p-3.5 space-y-2">
                <p className="text-[11px] text-[#28643E] font-medium">
                  Row-Level Security verified for {activeEvent.reporterName || activeEvent.organizer}
                </p>
                {activeUnlockedRoster.length === 0 ? (
                  <p className="text-xs text-[#5E6B5C]">No volunteers signed up yet.</p>
                ) : (
                  <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {activeUnlockedRoster.map((v, idx) => (
                      <li
                        key={v.id}
                        className="flex items-center justify-between gap-2 text-xs text-[#111512] py-1 border-b border-[#DCE7CE] last:border-0"
                      >
                        <span className="font-medium truncate">
                          {idx + 1}. {v.name}
                        </span>
                        <span className="text-[11px] text-[#5E6B5C] shrink-0">
                          {formatRelativeTime(v.joinedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] p-3.5 space-y-2.5">
                <p className="text-xs text-[#4A5748] leading-relaxed">
                  Volunteer names are private to{' '}
                  <span className="font-semibold text-[#111512]">
                    {activeEvent.reporterName || activeEvent.organizer}
                  </span>
                  . {activeVolunteerCount} / {activeEvent.maxVolunteers} spots filled
                  {activeIsJoined ? ' — you are signed up.' : '.'}
                </p>

                {unlockFormOpenFor === activeEvent.id && (
                  <form
                    onSubmit={(e) => handleAuthenticateReporter(e, activeEvent)}
                    className="pt-2.5 border-t border-[#DCE7CE] space-y-2"
                  >
                    {!activeEvent.reporterClaimed && (
                      <div>
                        <label
                          htmlFor="claim-reporter-name"
                          className="block text-[11px] font-semibold text-[#111512] mb-1"
                        >
                          Confirm Reporter Name ({activeEvent.reporterName || activeEvent.organizer})
                        </label>
                        <input
                          id="claim-reporter-name"
                          type="text"
                          required
                          value={authReporterName}
                          onChange={(e) => setAuthReporterName(e.target.value)}
                          placeholder={activeEvent.reporterName || activeEvent.organizer}
                          className="w-full px-3.5 py-2 text-xs bg-white border border-[#C8D7B2] text-[#111512] placeholder:text-[#8E9B87] rounded-full focus:outline-none focus:border-[#28643E]"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="reporter-passcode-input"
                        className="block text-[11px] font-semibold text-[#111512] mb-1"
                      >
                        {activeEvent.reporterClaimed
                          ? 'Enter Reporter Passcode'
                          : 'Create Private Passcode (4+ chars)'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="reporter-passcode-input"
                          type="password"
                          required
                          value={authPasscode}
                          onChange={(e) => setAuthPasscode(e.target.value)}
                          placeholder="Reporter passcode"
                          className="flex-1 min-w-0 px-3.5 py-2 text-xs bg-white border border-[#C8D7B2] text-[#111512] placeholder:text-[#8E9B87] rounded-full focus:outline-none focus:border-[#28643E]"
                        />
                        <button
                          type="submit"
                          disabled={authLoading}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full cursor-pointer shrink-0 disabled:opacity-60"
                        >
                          {authLoading
                            ? '...'
                            : activeEvent.reporterClaimed
                            ? 'Unlock'
                            : 'Claim'}
                        </button>
                      </div>
                    </div>

                    {authError && (
                      <p className="text-[11px] text-red-700 font-medium">{authError}</p>
                    )}
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Coordination Notes */}
          <div className="pt-4 border-t border-[#E6EEDF] space-y-2.5">
            <p className="text-xs font-semibold text-[#111512] flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
              <span>Coordination Notes ({activeEvent.comments.length})</span>
            </p>

            {activeEvent.comments.length === 0 ? (
              <p className="text-xs text-[#5E6B5C]">
                No notes yet. Share gear updates, lift clubs, or site access info.
              </p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {activeEvent.comments.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 bg-[#F4F8EE] border border-[#DCE7CE] rounded-2xl text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-[#5E6B5C] mb-0.5">
                      <span className="font-semibold text-[#111512]">{c.author}</span>
                      <span>{formatRelativeTime(c.createdAt)}</span>
                    </div>
                    <p className="text-[#232D24] leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => handleSubmitComment(e, activeEvent.id)}
              className="flex gap-2 pt-1"
            >
              <input
                type="text"
                value={commentText[activeEvent.id] || ''}
                onChange={(e) =>
                  setCommentText((prev) => ({
                    ...prev,
                    [activeEvent.id]: e.target.value,
                  }))
                }
                placeholder={
                  currentUser ? 'Post a coordination note...' : 'Sign in to post a note...'
                }
                className="flex-1 min-w-0 px-4 py-2 text-xs bg-[#FBFDF8] border border-[#C8D7B2] text-[#111512] placeholder:text-[#8E9B87] rounded-full focus:outline-none focus:bg-white focus:border-[#28643E]"
              />
              <button
                type="submit"
                disabled={busyEventId === activeEvent.id}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full cursor-pointer shrink-0"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 w-full overflow-y-auto overflow-x-hidden bg-[#B5D294] flex flex-col relative">
      {showingDetail && activeEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeEvent.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowingDetail(false);
            }
          }}
          className="fixed inset-0 z-50 bg-[#111512]/45 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
        >
          {renderDetailSpotlight()}
        </div>
      )}

      <div className="flex-1 flex flex-col relative">
        {/* Botanical Sage Section with Header Card & Photo Cards */}
        <section className="flex-1 relative pb-24 md:pb-12">
          <BotanicalWaveBackdrop className="fixed inset-0 w-full h-full pointer-events-none" />

          <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-5 space-y-3 sm:space-y-4">
            {/* Compact Header & Filters Card */}
            <section className="relative z-20 bg-white rounded-[18px] sm:rounded-[24px] px-3 py-2.5 sm:p-5 shadow-sm space-y-2 sm:space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h1 className="font-display text-base sm:text-2xl font-bold tracking-tight text-[#111512] truncate">
                    Cleanup <span className="text-[#4E8C56]">Jobs</span>
                  </h1>
                  <p className="hidden sm:block text-xs text-[#5E6B5C] truncate mt-0.5">
                    Join active community cleanup jobs or host a sweep for {openSpotCount} open spots.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenCreateEvent}
                    className="h-7 sm:h-9 px-3 sm:px-4 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Host Cleanup Job</span>
                    <span className="sm:hidden">Host Job</span>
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
                      placeholder="Search jobs, city..."
                      aria-label="Search cleanup jobs"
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
                    value={filterMode}
                    onChange={(e) =>
                      setFilterMode(e.target.value as 'all' | 'open_spots' | 'joined' | 'owned')
                    }
                    aria-label="Filter cleanup jobs by status"
                    className="appearance-none h-8 sm:h-9 pl-3 pr-8 text-[11px] sm:text-xs font-semibold bg-[#FBFDF8] hover:bg-white border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
                  >
                    {jobTabs.map((tab) => (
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

            {actionError && !showingDetail && (
              <div className="p-3 bg-white border border-red-300 rounded-2xl text-xs font-medium text-red-800">
                {actionError}
              </div>
            )}

            {/* Full-Width Photo Card Grid (Zero Side Panel on PC) */}
            {filteredEvents.length === 0 ? (
              <div className="bg-white rounded-[28px] p-8 text-center space-y-3 shadow-sm">
                <p className="text-sm font-bold text-[#111512]">
                  No cleanup jobs match your filter
                </p>
                <p className="text-xs text-[#5E6B5C] max-w-sm mx-auto">
                  Clear your search, country, or status filter, or host a new community cleanup job here.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearRegionFilter();
                        setFilterMode('all');
                        setSearchQuery('');
                      }}
                      className="px-4 py-2 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenCreateEvent}
                    className="px-5 py-2 text-xs font-semibold text-white bg-[#111512] rounded-full cursor-pointer"
                  >
                    Host Cleanup Job
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5 lg:gap-4">
                {filteredEvents.map((ev) => {
                  const loc = inferGlobalLocation(ev);
                  const volCount = getVolunteerCount(ev);
                  const isJoined = Boolean(ev.hasJoined);
                  const isFull = volCount >= ev.maxVolunteers;
                  const isSelected = ev.id === selectedEventId;
                  const distKm = userLocation
                    ? haversineKm(userLocation.lat, userLocation.lng, ev.lat, ev.lng)
                    : null;
                  const rewardLabel = formatRewardAmount(ev.participantReward, ev.rewardCurrency);
                  const linkedSpot = ev.spotId ? spots.find((s) => s.id === ev.spotId) : undefined;
                  const cardPhotos = [
                    ev.bannerUrl,
                    ...(linkedSpot?.photoUrl && linkedSpot.photoUrl !== ev.bannerUrl
                      ? [linkedSpot.photoUrl]
                      : []),
                    ...(linkedSpot?.afterPhotoUrl ? [linkedSpot.afterPhotoUrl] : []),
                  ].filter(Boolean);
                  const activePhotoIdx = Math.min(
                    cardPhotoIndex[ev.id] || 0,
                    Math.max(cardPhotos.length - 1, 0)
                  );
                  const activePhotoUrl = cardPhotos[activePhotoIdx] || ev.bannerUrl;
                  const statusBadgeLabel = isJoined
                    ? 'Registered'
                    : ev.isOwner
                    ? 'Your Post'
                    : isFull
                    ? 'Crew Full'
                    : 'Open Slots';

                  return (
                    <div
                      key={ev.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectEvent(ev.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectEvent(ev.id);
                        }
                      }}
                      className={`group relative aspect-[4/4.5] w-full rounded-[18px] sm:rounded-[22px] overflow-hidden bg-[#0E150F] text-left cursor-pointer transition-all shadow-[0_10px_26px_-10px_rgba(17,21,18,0.28)] hover:shadow-[0_16px_36px_-10px_rgba(17,21,18,0.38)] flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111512] ${
                        showingDetail && isSelected
                          ? 'ring-2 ring-[#111512] ring-offset-2 ring-offset-[#B5D294]'
                          : ''
                      }`}
                    >
                      {/* Full-Bleed Background Photo */}
                      <ResilientImage
                        src={activePhotoUrl}
                        alt={ev.title}
                        fallbackLabel={ev.locationName}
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
                            isJoined
                              ? 'bg-[#28643E]/85 text-white border-white/20'
                              : ev.isOwner
                              ? 'bg-[#111512]/75 text-[#F6D155] border-white/20'
                              : 'bg-black/35 text-white/95 border-white/15'
                          }`}
                        >
                          {statusBadgeLabel}
                        </span>
                      </div>

                      {/* Bottom Overlay Metadata Block */}
                      <div className="relative z-10 px-2.5 pb-2.5 sm:px-3.5 sm:pb-3.5 pt-4 space-y-2 text-white">
                        {cardPhotos.length > 1 && (
                          <div className="flex items-center justify-center gap-1">
                            {cardPhotos.map((_, dotIdx) => (
                              <button
                                key={dotIdx}
                                type="button"
                                aria-label={`View photo ${dotIdx + 1}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCardPhotoIndex((prev) => ({ ...prev, [ev.id]: dotIdx }));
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
                            <h3 className="font-display text-xs sm:text-[13px] lg:text-sm font-semibold text-white leading-snug truncate">
                              {ev.title}
                            </h3>
                            <p className="text-[10px] sm:text-[11px] text-white/75 truncate mt-0.5">
                              {ev.meetingPoint || `${loc.suburb}, ${loc.city}`}
                              {distKm !== null ? ` · ${formatKmAway(distKm)}` : ''}
                            </p>
                          </div>

                          <span className="font-display text-xs sm:text-[13px] lg:text-sm font-bold text-white tabular-nums whitespace-nowrap shrink-0">
                            {rewardLabel || 'Free'}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-white/15 grid grid-cols-3 divide-x divide-white/15 text-[10px] sm:text-[11px] text-white/90">
                          <div className="flex items-center gap-1 pr-1.5 min-w-0">
                            <Calendar className="w-3 h-3 text-white/65 shrink-0" aria-hidden="true" />
                            <span className="font-semibold tabular-nums truncate">
                              {formatCompactDate(ev.date)}
                            </span>
                          </div>

                          <div className="flex items-center justify-center gap-1 px-1.5 min-w-0">
                            <Users className="w-3 h-3 text-white/65 shrink-0" aria-hidden="true" />
                            <span className="font-semibold tabular-nums truncate">
                              {volCount}/{ev.maxVolunteers}
                            </span>
                          </div>

                          <div className="flex items-center justify-end gap-1 pl-1.5 min-w-0">
                            <Clock className="w-3 h-3 text-white/65 shrink-0" aria-hidden="true" />
                            <span className="font-semibold tabular-nums truncate">
                              {ev.durationHours}h
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
