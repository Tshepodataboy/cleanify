import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bike, Car, Footprints, List, Map as MapIcon, Navigation, X } from 'lucide-react';
import { api } from './api/client';
import type {
  AuthSessionResponse,
  AuthUser,
  CleanupEvent,
  CleanupSpot,
  CommunityArticle,
  EventVolunteer,
  RecycleMaterial,
  RecyclableListing,
  RecyclingCompany,
  RecyclingMaterialRate,
  RouteProfile,
  RouteResult,
  SpotPriority,
  SpotStatus,
} from './types';
import { MobileBottomNav, TopNav, type ActiveTab } from './components/TopNav';
import { SpotListPanel, type MapFilterCategory } from './components/SpotListPanel';
import {
  CleanupMap,
  type MapPinLayer,
  type RouteDestinationPin,
  type SearchedSuburbPin,
} from './components/CleanupMap';
import { SpotDetailDrawer } from './components/SpotDetailDrawer';
import { ReportSpotModal } from './components/ReportSpotModal';
import { CreateEventModal } from './components/CreateEventModal';
import { CommunityBoard } from './components/CommunityBoard';
import { ReportedSpotsView } from './components/ReportedSpotsView';
import { RecycleMarketView } from './components/RecycleMarketView';
import { SellRecyclablesModal } from './components/SellRecyclablesModal';
import { RegisterCompanyModal } from './components/RegisterCompanyModal';
import { ArticlesView } from './components/ArticlesView';
import { WelcomeAuthView } from './components/WelcomeAuthView';
import { ProfileView, type ProfileUpdatePayload } from './components/ProfileView';
import { formatDistance, formatDuration } from './utils/formatters';
import {
  GLOBAL_CENTER,
  inferGlobalLocation,
} from './utils/location';

const DEFAULT_START_ORIGIN = { lat: 51.5074, lng: -0.1278 };

interface ActiveRouteTarget extends RouteDestinationPin {
  profile: RouteProfile;
}

function getLocalFallbackOrigin(target?: { lat: number; lng: number }): { lat: number; lng: number } {
  if (!target) return DEFAULT_START_ORIGIN;
  return {
    lat: Number((target.lat - 0.012).toFixed(5)),
    lng: Number((target.lng - 0.014).toFixed(5)),
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [spots, setSpots] = useState<CleanupSpot[]>([]);
  const [events, setEvents] = useState<CleanupEvent[]>([]);
  const [recyclingCompanies, setRecyclingCompanies] = useState<RecyclingCompany[]>([]);
  const [recyclableListings, setRecyclableListings] = useState<RecyclableListing[]>([]);
  const [articles, setArticles] = useState<CommunityArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [selectedMapEventId, setSelectedMapEventId] = useState<string | null>(null);
  const [selectedMapRecycleId, setSelectedMapRecycleId] = useState<string | null>(null);
  const [mapCategory, setMapCategory] = useState<MapFilterCategory>('spots');
  const [mapPinLayer, setMapPinLayer] = useState<MapPinLayer>('spots');
  const [mobileMapView, setMobileMapView] = useState<'map' | 'list'>('map');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | SpotStatus>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [suburbFilter, setSuburbFilter] = useState<string>('all');

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [pickLocationMode, setPickLocationMode] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [createEventOpen, setCreateEventOpen] = useState(false);
  const [eventPreselectSpot, setEventPreselectSpot] = useState<CleanupSpot | null>(null);
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null);

  const [sellModalOpen, setSellModalOpen] = useState(false);
  const [sellPreselectCompany, setSellPreselectCompany] = useState<RecyclingCompany | null>(null);
  const [registerCompanyOpen, setRegisterCompanyOpen] = useState(false);

  const [userOrigin, setUserOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeTarget, setRouteTarget] = useState<ActiveRouteTarget | null>(null);
  const [routeStepsOpen, setRouteStepsOpen] = useState(false);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
  } | null>(null);
  const [searchedSuburbPin, setSearchedSuburbPin] = useState<SearchedSuburbPin | null>(null);
  // Kept strictly in React JS memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [showWelcomeAuth, setShowWelcomeAuth] = useState<boolean>(true);
  const [onboardingInProgress, setOnboardingInProgress] = useState<boolean>(false);
  const [welcomeAuthStep, setWelcomeAuthStep] = useState<'welcome' | 'login' | 'register'>('welcome');
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);

  const [reporterTokens, setReporterTokens] = useState<Record<string, string>>({});
  const [unlockedVolunteers, setUnlockedVolunteers] = useState<Record<string, EventVolunteer[]>>(
    {}
  );

  const loadData = useCallback(async (tokenOverride?: string | null) => {
    setLoading(true);
    setLoadError(null);
    const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
    try {
      const [loadedSpots, loadedEvents, loadedCompanies, loadedListings, loadedArticles] =
        await Promise.all([
          api.getSpots(activeToken),
          api.getEvents(activeToken),
          api.recycling.getCompanies(activeToken),
          api.recycling.getListings(activeToken),
          api.articles.list(activeToken),
        ]);
      setSpots(loadedSpots);
      setEvents(loadedEvents);
      setRecyclingCompanies(loadedCompanies);
      setRecyclableListings(loadedListings);
      setArticles(loadedArticles);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load community data.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const requireAuth = useCallback(
    (reason: string, mode: 'login' | 'register' = 'login'): boolean => {
      if (authToken && currentUser) return true;
      setAuthPromptReason(reason);
      setWelcomeAuthStep(mode);
      setShowWelcomeAuth(true);
      return false;
    },
    [authToken, currentUser]
  );

  const handleStep1Registered = useCallback((session: AuthSessionResponse) => {
    setAuthToken(session.token);
    setCurrentUser(session.user);
    setOnboardingInProgress(true);
    setAuthPromptReason(null);
  }, []);

  const handleAuthenticated = useCallback(
    async (session: AuthSessionResponse) => {
      setAuthToken(session.token);
      setCurrentUser(session.user);
      setOnboardingInProgress(false);
      setShowWelcomeAuth(false);
      setAuthPromptReason(null);
      await loadData(session.token);
    },
    [loadData]
  );

  const handleLogout = useCallback(async () => {
    const token = authToken;
    setAuthToken(null);
    setCurrentUser(null);
    setOnboardingInProgress(false);
    setReporterTokens({});
    setUnlockedVolunteers({});
    setActiveTab('map');
    setShowWelcomeAuth(true);
    setWelcomeAuthStep('welcome');
    if (token) {
      try {
        await api.auth.logout(token);
      } catch {
        // Ignore transient logout network errors
      }
    }
    await loadData(null);
  }, [authToken, loadData]);

  const filteredSpots = useMemo(() => {
    return spots.filter((spot) => {
      const loc = inferGlobalLocation(spot);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return false;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return false;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return false;
      if (statusFilter !== 'all' && spot.status !== statusFilter) return false;
      return true;
    });
  }, [spots, countryFilter, cityFilter, suburbFilter, statusFilter]);

  const filteredCompaniesForMap = useMemo(() => {
    return recyclingCompanies.filter((company) => {
      const loc = inferGlobalLocation(company);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return false;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return false;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return false;
      return true;
    });
  }, [recyclingCompanies, countryFilter, cityFilter, suburbFilter]);

  const filteredEventsForMap = useMemo(() => {
    return events.filter((ev) => {
      const loc = inferGlobalLocation(ev);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return false;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return false;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return false;
      return true;
    });
  }, [events, countryFilter, cityFilter, suburbFilter]);

  const filteredListingsForMap = useMemo(() => {
    return recyclableListings.filter((listing) => {
      const loc = inferGlobalLocation(listing);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return false;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return false;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return false;
      return true;
    });
  }, [recyclableListings, countryFilter, cityFilter, suburbFilter]);

  const handleChangeCountry = useCallback((country: string) => {
    setCountryFilter(country);
    setCityFilter('all');
    setSuburbFilter('all');
  }, []);

  const handleChangeCity = useCallback((city: string) => {
    setCityFilter(city);
    setSuburbFilter('all');
  }, []);

  const handleChangeSuburb = useCallback((suburb: string) => {
    setSuburbFilter(suburb);
  }, []);

  const handleClearRegionFilter = useCallback(() => {
    setCountryFilter('all');
    setCityFilter('all');
    setSuburbFilter('all');
    setSearchedSuburbPin(null);
    setFocusTarget(GLOBAL_CENTER);
  }, []);

  const handleLocateSuburb = useCallback((loc: SearchedSuburbPin | null) => {
    setSearchedSuburbPin(loc);
    if (loc) {
      setFocusTarget({ lat: loc.lat, lng: loc.lng, zoom: 14 });
    }
  }, []);

  const handleReportAtSearchedSuburb = useCallback((loc: SearchedSuburbPin) => {
    setPickedCoords({ lat: loc.lat, lng: loc.lng });
    setPickLocationMode(false);
    setReportModalOpen(true);
  }, []);

  const selectedSpot = useMemo(
    () => spots.find((s) => s.id === selectedSpotId) || null,
    [spots, selectedSpotId]
  );

  const linkedEventsForSelectedSpot = useMemo(() => {
    if (!selectedSpot) return [];
    return events.filter((e) => e.spotId === selectedSpot.id);
  }, [events, selectedSpot]);

  const handleSelectSpot = useCallback((spot: CleanupSpot) => {
    setSelectedSpotId(spot.id);
    setMobileDrawerOpen(true);
    setRoute(null);
    setRouteTarget(null);
    setRouteStepsOpen(false);
    setRouteError(null);
    setFocusTarget({ lat: spot.lat, lng: spot.lng, zoom: 15 });
  }, []);

  const handleUpvoteSpot = async (spotId: string) => {
    if (!authToken) {
      requireAuth('Sign in to cast a priority vote on this cleanup spot.');
      return;
    }
    try {
      const updated = await api.upvoteSpot(spotId, authToken);
      setSpots((prev) => prev.map((s) => (s.id === spotId ? updated : s)));
    } catch {
      // Keep current state silently if transient
    }
  };

  const handleUpdateSpotStatus = async (
    spotId: string,
    status: 'cleaned' | 'needs_cleanup',
    afterPhotoUrl?: string,
    bagsCollected?: number
  ) => {
    if (!authToken) {
      requireAuth('Sign in as the spot reporter to update its status.');
      return;
    }
    const updated = await api.updateSpotStatus(
      spotId,
      {
        status,
        afterPhotoUrl,
        bagsCollected,
      },
      authToken
    );
    setSpots((prev) => prev.map((s) => (s.id === spotId ? updated : s)));
  };

  const handleDeleteSpot = async (spotId: string) => {
    if (!authToken) {
      requireAuth('Sign in as the spot reporter to delete this report.');
      return;
    }
    await api.deleteSpot(spotId, authToken);
    setSpots((prev) => prev.filter((s) => s.id !== spotId));
    setEvents((prev) =>
      prev.map((ev) => (ev.spotId === spotId ? { ...ev, spotId: undefined } : ev))
    );
    setSelectedSpotId(null);
    setMobileDrawerOpen(false);
    setRoute(null);
  };

  const handleLocateUser = () => {
    const fallbackCenter =
      spots.length > 0
        ? { lat: spots[0].lat, lng: spots[0].lng }
        : DEFAULT_START_ORIGIN;
    if (!navigator.geolocation) {
      setUserOrigin(fallbackCenter);
      setFocusTarget({ ...fallbackCenter, zoom: 12 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserOrigin(coords);
        setFocusTarget({ ...coords, zoom: 14 });
      },
      () => {
        setUserOrigin(fallbackCenter);
        setFocusTarget({ ...fallbackCenter, zoom: 12 });
      },
      { timeout: 6000 }
    );
  };

  const resolveOriginForRouting = async (target: {
    lat: number;
    lng: number;
  }): Promise<{ lat: number; lng: number }> => {
    if (userOrigin) return userOrigin;
    const fallback = getLocalFallbackOrigin(target);
    if (!navigator.geolocation) {
      setUserOrigin(fallback);
      return fallback;
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserOrigin(coords);
          resolve(coords);
        },
        () => {
          setUserOrigin(fallback);
          resolve(fallback);
        },
        { timeout: 4500 }
      );
    });
  };

  const handleRequestRoute = async (spot: CleanupSpot, profile: RouteProfile) => {
    setRouteLoading(true);
    setRouteError(null);
    setRouteTarget({
      kind: 'spot',
      title: spot.title,
      subtitle: spot.address || spot.neighborhood,
      lat: spot.lat,
      lng: spot.lng,
      profile,
    });
    try {
      const origin = await resolveOriginForRouting(spot);
      const computed = await api.computeRoute(
        origin.lat,
        origin.lng,
        spot.lat,
        spot.lng,
        profile
      );
      setRoute(computed);
    } catch (err) {
      setRouteError(err instanceof Error ? err.message : 'Unable to compute route right now.');
    } finally {
      setRouteLoading(false);
    }
  };

  const handleRouteToTarget = async (
    target: Omit<ActiveRouteTarget, 'profile'>,
    profile: RouteProfile = 'driving'
  ) => {
    setSelectedSpotId(null);
    setMobileDrawerOpen(false);
    setActiveTab('map');
    setMobileMapView('map');
    setRouteStepsOpen(false);
    setRouteLoading(true);
    setRouteError(null);
    setRoute(null);
    setRouteTarget({ ...target, profile });
    setFocusTarget({ lat: target.lat, lng: target.lng, zoom: 14 });

    try {
      const origin = await resolveOriginForRouting(target);
      const computed = await api.computeRoute(
        origin.lat,
        origin.lng,
        target.lat,
        target.lng,
        profile
      );
      setRoute(computed);
    } catch (err) {
      setRouteError(err instanceof Error ? err.message : 'Unable to compute route right now.');
    } finally {
      setRouteLoading(false);
    }
  };

  const handleStartMapPick = () => {
    setReportModalOpen(false);
    setActiveTab('map');
    setMobileMapView('map');
    setMobileDrawerOpen(false);
    setPickLocationMode(true);
  };

  const handleMapPickLocation = (lat: number, lng: number) => {
    setPickedCoords({ lat, lng });
    setPickLocationMode(false);
    setReportModalOpen(true);
  };

  const handleCreateSpot = async (payload: {
    title: string;
    description: string;
    address: string;
    neighborhood: string;
    lat: number;
    lng: number;
    priority: SpotPriority;
    wasteTypes: string[];
    photoUrl: string;
    reportedBy: string;
    reporterPasscode?: string;
  }) => {
    if (!authToken) {
      requireAuth('Sign in to report a cleanup spot.');
      throw new Error('Please sign in first.');
    }
    const created = await api.createSpot(payload, authToken);
    if (created.reporterToken) {
      const token = created.reporterToken;
      setReporterTokens((prev) => ({ ...prev, [`spot:${created.id}`]: token }));
    }
    const { reporterToken: _omitted, ...cleanSpot } = created;
    setSpots((prev) => [cleanSpot, ...prev]);
    setSelectedSpotId(cleanSpot.id);
    setMobileDrawerOpen(true);
    setPickedCoords(null);
    setActiveTab('map');
    setFocusTarget({ lat: cleanSpot.lat, lng: cleanSpot.lng, zoom: 16 });
  };

  const handleCreateEvent = async (payload: {
    spotId?: string;
    title: string;
    description: string;
    locationName: string;
    meetingPoint: string;
    lat: number;
    lng: number;
    date: string;
    startTime: string;
    durationHours: number;
    organizer: string;
    suppliesProvided: string[];
    maxVolunteers: number;
    participantReward?: number;
    rewardCurrency?: string;
    bannerUrl?: string;
    reporterPasscode?: string;
  }) => {
    if (!authToken) {
      requireAuth('Sign in to host a community cleanup event.');
      throw new Error('Please sign in first.');
    }
    const created = await api.createEvent(payload, authToken);
    if (created.reporterToken) {
      const token = created.reporterToken;
      setReporterTokens((prev) => ({
        ...prev,
        [`event:${created.id}`]: token,
        ...(created.spotId ? { [`spot:${created.spotId}`]: token } : {}),
      }));
    }
    if (Array.isArray(created.volunteers) && created.volunteers.length > 0) {
      setUnlockedVolunteers((prev) => ({ ...prev, [created.id]: created.volunteers }));
    }
    const sanitizedEvent: CleanupEvent = {
      ...created,
      reporterToken: undefined,
    };
    setEvents((prev) => [...prev, sanitizedEvent].sort((a, b) => a.date.localeCompare(b.date)));
    if (created.spotId) {
      setSpots((prev) =>
        prev.map((s) =>
          s.id === created.spotId && s.status === 'needs_cleanup'
            ? { ...s, status: 'scheduled' }
            : s
        )
      );
    }
    setHighlightedEventId(created.id);
    setActiveTab('board');
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!authToken) {
      requireAuth('Sign in as the organizer to delete this event.');
      return;
    }
    await api.deleteEvent(eventId, authToken);
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
    setUnlockedVolunteers((prev) => {
      const next = { ...prev };
      delete next[eventId];
      return next;
    });
  };

  const getReporterTokenForEvent = useCallback(
    (ev: CleanupEvent): string | undefined => {
      return (
        reporterTokens[`event:${ev.id}`] ||
        (ev.spotId ? reporterTokens[`spot:${ev.spotId}`] : undefined) ||
        (ev.isOwner && authToken ? authToken : undefined)
      );
    },
    [reporterTokens, authToken]
  );

  const handleRefreshEventVolunteers = useCallback(
    async (ev: CleanupEvent) => {
      const token = getReporterTokenForEvent(ev);
      if (!token) return;
      try {
        const res = await api.getEventVolunteers(ev.id, token);
        setUnlockedVolunteers((prev) => ({ ...prev, [ev.id]: res.volunteers }));
      } catch {
        // Ignore transient or expired token errors
      }
    },
    [getReporterTokenForEvent]
  );

  const handleRsvp = async (eventId: string, action: 'join' | 'leave') => {
    if (!authToken) {
      requireAuth('Sign in to RSVP for this cleanup drive.');
      return;
    }
    const updated = await api.rsvpEvent(eventId, action, authToken);
    setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)));
    if (updated.isOwner && Array.isArray(updated.volunteers)) {
      setUnlockedVolunteers((prev) => ({ ...prev, [eventId]: updated.volunteers }));
    } else if (getReporterTokenForEvent(updated)) {
      await handleRefreshEventVolunteers(updated);
    }
  };

  const handleUnlockEventVolunteers = useCallback(
    (ev: CleanupEvent, volunteers: EventVolunteer[], token: string) => {
      setReporterTokens((prev) => ({
        ...prev,
        [`event:${ev.id}`]: token,
        ...(ev.spotId ? { [`spot:${ev.spotId}`]: token } : {}),
      }));
      setUnlockedVolunteers((prev) => ({ ...prev, [ev.id]: volunteers }));
      setEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? { ...item, reporterClaimed: true } : item))
      );
    },
    []
  );

  const handleLockEventVolunteers = useCallback((ev: CleanupEvent) => {
    setReporterTokens((prev) => {
      const next = { ...prev };
      delete next[`event:${ev.id}`];
      if (ev.spotId) delete next[`spot:${ev.spotId}`];
      return next;
    });
    setUnlockedVolunteers((prev) => {
      const next = { ...prev };
      delete next[ev.id];
      return next;
    });
  }, []);

  const handleAddComment = async (eventId: string, text: string) => {
    if (!authToken) {
      requireAuth('Sign in to post a coordination note.');
      return;
    }
    const updated = await api.addEventComment(eventId, text, authToken);
    setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)));
  };

  const handleViewEventOnMap = (ev: CleanupEvent) => {
    setActiveTab('map');
    setMobileMapView('map');
    if (ev.spotId) {
      const linked = spots.find((s) => s.id === ev.spotId);
      if (linked) {
        handleSelectSpot(linked);
        return;
      }
    }
    setFocusTarget({ lat: ev.lat, lng: ev.lng, zoom: 16 });
  };

  const handleUpdateProfile = async (payload: ProfileUpdatePayload) => {
    if (!authToken) {
      requireAuth('Sign in to update your profile.');
      return;
    }
    const session = await api.auth.updateProfile(payload, authToken);
    setAuthToken(session.token);
    setCurrentUser(session.user);
  };

  const handleCreateListing = async (payload: {
    title: string;
    description: string;
    material: RecycleMaterial;
    weightKg: number;
    askingPricePerKg?: number;
    currency: string;
    pickupPreference: 'pickup_requested' | 'can_drop_off' | 'either';
    address: string;
    neighborhood: string;
    lat: number;
    lng: number;
    photoUrl?: string;
    targetCompanyId?: string;
  }) => {
    if (!authToken) {
      requireAuth('Sign in to list recyclables for sale.');
      throw new Error('Please sign in first.');
    }
    const created = await api.recycling.createListing(payload, authToken);
    setRecyclableListings((prev) => [created, ...prev]);
    setActiveTab('recycle');
  };

  const handleCreateCompany = async (payload: {
    name: string;
    description: string;
    address: string;
    neighborhood: string;
    lat: number;
    lng: number;
    pickupAvailable: boolean;
    dropoffAvailable: boolean;
    minPickupKg: number;
    operatingHours: string;
    contactPhone?: string;
    currency: string;
    rates: RecyclingMaterialRate[];
    bannerUrl?: string;
  }) => {
    if (!authToken) {
      requireAuth('Sign in to list your recycling business.');
      throw new Error('Please sign in first.');
    }
    const created = await api.recycling.createCompany(payload, authToken);
    setRecyclingCompanies((prev) => [created, ...prev]);
    setActiveTab('recycle');
  };

  const handleAcceptOffer = async (listingId: string, offerId: string) => {
    if (!authToken) {
      requireAuth('Sign in as the homeowner to accept this offer.');
      return;
    }
    const updated = await api.recycling.acceptOffer(listingId, offerId, authToken);
    setRecyclableListings((prev) => prev.map((l) => (l.id === listingId ? updated : l)));
  };

  const handleMarkCollected = async (listingId: string) => {
    if (!authToken) {
      requireAuth('Sign in to confirm collection & payout.');
      return;
    }
    const updated = await api.recycling.markCollected(listingId, authToken);
    setRecyclableListings((prev) => prev.map((l) => (l.id === listingId ? updated : l)));
  };

  const handleDeleteListing = async (listingId: string) => {
    if (!authToken) {
      requireAuth('Sign in to delete your listing.');
      return;
    }
    await api.recycling.deleteListing(listingId, authToken);
    setRecyclableListings((prev) => prev.filter((l) => l.id !== listingId));
  };

  const handleViewCompanyOnMap = (company: RecyclingCompany) => {
    setActiveTab('map');
    setMobileMapView('map');
    setFocusTarget({ lat: company.lat, lng: company.lng, zoom: 15 });
  };

  const handleViewListingOnMap = (listing: RecyclableListing) => {
    setActiveTab('map');
    setMobileMapView('map');
    setFocusTarget({ lat: listing.lat, lng: listing.lng, zoom: 15 });
  };

  if (showWelcomeAuth && (!currentUser || onboardingInProgress)) {
    return (
      <WelcomeAuthView
        initialStep={welcomeAuthStep}
        promptReason={authPromptReason}
        onStep1Registered={handleStep1Registered}
        onAuthenticated={handleAuthenticated}
        onBrowseAsGuest={() => {
          setAuthPromptReason(null);
          setOnboardingInProgress(false);
          setShowWelcomeAuth(false);
        }}
      />
    );
  }

  return (
    <div className="h-dvh w-full max-w-full flex flex-col overflow-hidden overflow-x-hidden bg-[#F4F8EE]">
      <TopNav
        activeTab={activeTab}
        currentUser={currentUser}
        onSelectTab={(tab) => {
          if (tab === 'profile' && !currentUser) {
            setActiveTab('profile');
            requireAuth('Sign in or create an account to view your Eco&Clean profile.');
            return;
          }
          setActiveTab(tab);
          if (tab !== 'board') setHighlightedEventId(null);
        }}
        onOpenAuthModal={() => {
          setAuthPromptReason(null);
          setWelcomeAuthStep('login');
          setShowWelcomeAuth(true);
        }}
        onLogout={handleLogout}
      />

      {loadError && (
        <div className="px-4 sm:px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-800 flex items-center justify-between gap-4">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => loadData()}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {activeTab === 'map' && (
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Mobile Map / List Switcher (< lg) */}
          <div className="lg:hidden px-3 py-2 bg-white border-b border-[#DCE7CE] shrink-0">
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F8EE] border border-[#DCE7CE] rounded-full">
              <button
                type="button"
                onClick={() => setMobileMapView('map')}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                  mobileMapView === 'map'
                    ? 'bg-[#111512] text-white shadow-xs'
                    : 'text-[#4D5E4E] hover:text-[#111512]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Map View</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMapView('list')}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                  mobileMapView === 'list'
                    ? 'bg-[#111512] text-white shadow-xs'
                    : 'text-[#4D5E4E] hover:text-[#111512]'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {mapCategory === 'jobs'
                    ? `Jobs List (${filteredEventsForMap.length})`
                    : mapCategory === 'recycle'
                    ? `Recycle List (${filteredCompaniesForMap.length + filteredListingsForMap.length})`
                    : `Spots List (${filteredSpots.length})`}
                </span>
              </button>
            </div>
          </div>

          <div
            className={`${
              mobileMapView === 'list' ? 'flex flex-1 pb-16 lg:pb-0' : 'hidden'
            } lg:flex lg:flex-none lg:h-full min-h-0`}
          >
            <SpotListPanel
              activeCategory={mapCategory}
              onCategoryChange={(nextCategory) => {
                setMapCategory(nextCategory);
                setMapPinLayer(nextCategory);
                if (nextCategory !== 'spots') {
                  setSelectedSpotId(null);
                  setMobileDrawerOpen(false);
                }
              }}
              spots={filteredSpots}
              events={filteredEventsForMap}
              companies={filteredCompaniesForMap}
              listings={filteredListingsForMap}
              selectedSpotId={selectedSpotId}
              selectedEventId={selectedMapEventId}
              selectedRecycleId={selectedMapRecycleId}
              statusFilter={statusFilter}
              countryFilter={countryFilter}
              cityFilter={cityFilter}
              suburbFilter={suburbFilter}
              onStatusFilterChange={setStatusFilter}
              onClearRegionFilter={handleClearRegionFilter}
              onSelectSpot={(spot) => {
                setSelectedMapEventId(null);
                setSelectedMapRecycleId(null);
                handleSelectSpot(spot);
              }}
              onSelectEvent={(ev) => {
                setSelectedMapEventId(ev.id);
                setSelectedMapRecycleId(null);
                handleRouteToTarget(
                  {
                    kind: 'event',
                    title: ev.title,
                    subtitle: `${ev.date} · ${ev.meetingPoint || ev.locationName}`,
                    lat: ev.lat,
                    lng: ev.lng,
                  },
                  'driving'
                );
              }}
              onSelectCompany={(company) => {
                setSelectedMapEventId(null);
                setSelectedMapRecycleId(company.id);
                handleRouteToTarget(
                  {
                    kind: 'business',
                    title: company.name,
                    subtitle: company.neighborhood,
                    lat: company.lat,
                    lng: company.lng,
                  },
                  'driving'
                );
              }}
              onSelectListing={(listing) => {
                setSelectedMapEventId(null);
                setSelectedMapRecycleId(listing.id);
                handleRouteToTarget(
                  {
                    kind: 'listing',
                    title: listing.title,
                    subtitle: `${listing.material} · ${listing.weightKg} kg · ${listing.neighborhood}`,
                    lat: listing.lat,
                    lng: listing.lng,
                  },
                  'driving'
                );
              }}
              onUpvoteSpot={handleUpvoteSpot}
              onOpenReportModal={() => {
                if (!requireAuth('Sign in to report a cleanup spot.')) return;
                setReportModalOpen(true);
              }}
              onOpenCreateEvent={() => {
                if (!requireAuth('Sign in to host a neighborhood cleanup event.')) return;
                setEventPreselectSpot(null);
                setCreateEventOpen(true);
              }}
              onOpenSellModal={() => {
                if (!requireAuth('Sign in to list recyclables for sale.')) return;
                setSellPreselectCompany(null);
                setSellModalOpen(true);
              }}
              onNavigateToMainPage={(tab) => {
                setActiveTab(tab);
                setHighlightedEventId(null);
              }}
              searchedSuburbPin={searchedSuburbPin}
              onViewSearchedSuburbOnMap={() => setMobileMapView('map')}
              onReportAtSearchedSuburb={(loc) => {
                if (!requireAuth('Sign in to report a cleanup spot here.')) return;
                handleReportAtSearchedSuburb(loc);
              }}
              loading={loading}
            />
          </div>

          <div
            className={`${
              mobileMapView === 'map' ? 'flex flex-col flex-1 pb-16 lg:pb-0' : 'hidden'
            } lg:flex lg:flex-col lg:flex-1 min-h-0 relative`}
          >
            <CleanupMap
              spots={filteredSpots}
              events={filteredEventsForMap}
              companies={filteredCompaniesForMap}
              listings={filteredListingsForMap}
              activeLayer={mapPinLayer}
              onActiveLayerChange={(layer) => {
                setMapPinLayer(layer);
                if (layer === 'jobs' || layer === 'spots' || layer === 'recycle') {
                  setMapCategory(layer);
                  if (layer !== 'spots') {
                    setSelectedSpotId(null);
                    setMobileDrawerOpen(false);
                  }
                }
              }}
              selectedSpotId={selectedSpotId}
              onSelectSpot={(spot) => {
                setSelectedMapEventId(null);
                setSelectedMapRecycleId(null);
                handleSelectSpot(spot);
              }}
              onSelectEvent={(ev) => {
                setSelectedMapEventId(ev.id);
                setSelectedMapRecycleId(null);
                handleRouteToTarget(
                  {
                    kind: 'event',
                    title: ev.title,
                    subtitle: `${ev.date} · ${ev.meetingPoint || ev.locationName}`,
                    lat: ev.lat,
                    lng: ev.lng,
                  },
                  'driving'
                );
              }}
              onSelectCompany={(company) => {
                setSellPreselectCompany(company);
                setActiveTab('recycle');
              }}
              onSelectListing={(listing) => {
                setSelectedMapEventId(null);
                setSelectedMapRecycleId(listing.id);
                handleRouteToTarget(
                  {
                    kind: 'listing',
                    title: listing.title,
                    subtitle: `${listing.material} · ${listing.weightKg} kg · ${listing.neighborhood}`,
                    lat: listing.lat,
                    lng: listing.lng,
                  },
                  'driving'
                );
              }}
              route={route}
              routeDestination={routeTarget}
              userOrigin={userOrigin}
              pickLocationMode={pickLocationMode}
              pickedCoords={pickedCoords}
              onMapPickLocation={handleMapPickLocation}
              onCancelPickMode={() => {
                setPickLocationMode(false);
                setReportModalOpen(true);
              }}
              onLocateUser={handleLocateUser}
              focusTarget={focusTarget}
              searchedSuburbPin={searchedSuburbPin}
              onLocateSuburb={handleLocateSuburb}
              onReportAtSearchedSuburb={(loc) => {
                if (!requireAuth('Sign in to report a cleanup spot here.')) return;
                handleReportAtSearchedSuburb(loc);
              }}
            />

            {/* Floating route card for Businesses, Listings, & Cleanup Events */}
            {routeTarget && routeTarget.kind !== 'spot' && !selectedSpot && (
              <div className="absolute bottom-20 lg:bottom-6 right-3 left-3 sm:left-auto sm:w-[360px] z-[460] bg-white border border-[#DCE7CE] rounded-[24px] shadow-xl p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#28643E] flex items-center gap-1">
                      <Navigation className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        {routeTarget.kind === 'business'
                          ? 'Route to Recycling Business'
                          : routeTarget.kind === 'listing'
                          ? 'Route to Recyclable Lot'
                          : 'Route to Community Cleanup'}
                      </span>
                    </p>
                    <p className="text-sm font-bold text-[#111512] truncate mt-0.5">
                      {routeTarget.title}
                    </p>
                    {routeTarget.subtitle && (
                      <p className="text-[11px] text-[#5E6B5C] truncate">
                        {routeTarget.subtitle}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Clear route"
                    onClick={() => {
                      setRoute(null);
                      setRouteTarget(null);
                      setRouteError(null);
                      setRouteStepsOpen(false);
                    }}
                    className="w-7 h-7 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] text-[#4D5E4E] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Travel Mode Switcher */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'driving', label: 'Drive', icon: Car },
                      { id: 'bike', label: 'Bike', icon: Bike },
                      { id: 'foot', label: 'Walk', icon: Footprints },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => {
                    const active = routeTarget.profile === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={routeLoading}
                        onClick={() => handleRouteToTarget(routeTarget, id)}
                        className={`h-8 rounded-full text-xs font-semibold flex items-center justify-center gap-1 border transition-colors cursor-pointer disabled:opacity-60 ${
                          active
                            ? 'bg-[#111512] text-white border-[#111512]'
                            : 'bg-[#F4F8EE] text-[#4D5E4E] border-[#DCE7CE] hover:text-[#111512]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {routeLoading && (
                  <p className="text-xs font-medium text-[#5E6B5C]">
                    Calculating best route...
                  </p>
                )}

                {routeError && (
                  <p className="text-xs text-red-700">{routeError}</p>
                )}

                {route && !routeLoading && (
                  <div className="pt-2 border-t border-[#EEF4E5] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono tabular-nums font-bold text-[#28643E]">
                        {formatDistance(route.distanceMeters)} · {formatDuration(route.durationSeconds)}
                      </span>
                      {route.steps.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setRouteStepsOpen((prev) => !prev)}
                          className="text-[11px] font-semibold text-[#111512] hover:text-[#28643E] cursor-pointer"
                        >
                          {routeStepsOpen
                            ? 'Hide steps'
                            : `View ${route.steps.length} steps`}
                        </button>
                      )}
                    </div>

                    {routeStepsOpen && route.steps.length > 0 && (
                      <ol className="max-h-36 overflow-y-auto space-y-1.5 pr-1 text-[11px] text-[#435141]">
                        {route.steps.map((step, idx) => (
                          <li key={idx} className="flex items-start justify-between gap-2">
                            <span className="leading-snug">
                              {idx + 1}. {step.instruction}
                            </span>
                            <span className="font-mono tabular-nums text-[#5E6B5C] shrink-0">
                              {formatDistance(step.distanceMeters)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Floating route card on mobile when viewing full map with active spot route */}
            {selectedSpot && route && !mobileDrawerOpen && (
              <div className="lg:hidden absolute bottom-20 inset-x-3 z-[460] bg-white border border-[#DCE7CE] rounded-2xl shadow-lg p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#111512] truncate">
                    {selectedSpot.title}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#28643E] font-semibold mt-0.5">
                    {formatDistance(route.distanceMeters)} · {formatDuration(route.durationSeconds)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(true)}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full cursor-pointer"
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoute(null);
                      setRouteTarget(null);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-[#4D5E4E] bg-[#F4F8EE] hover:bg-[#EAF3DD] rounded-full cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}
          </div>

          {selectedSpot && (
            <div
              className={`${
                mobileDrawerOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
              } lg:static lg:inset-auto lg:z-auto lg:flex lg:h-full min-h-0`}
            >
              <SpotDetailDrawer
                spot={selectedSpot}
                linkedEvents={linkedEventsForSelectedSpot}
                currentUser={currentUser}
                route={route}
                routeLoading={routeLoading}
                routeError={routeError}
                onClose={() => {
                  setMobileDrawerOpen(false);
                  if (window.innerWidth >= 1024) {
                    setSelectedSpotId(null);
                    setRoute(null);
                    setRouteError(null);
                  }
                }}
                onViewRouteOnMap={() => {
                  setMobileDrawerOpen(false);
                  setMobileMapView('map');
                }}
                onUpvote={handleUpvoteSpot}
                onRequestRoute={handleRequestRoute}
                onClearRoute={() => setRoute(null)}
                onHostEventForSpot={(spot) => {
                  if (!requireAuth('Sign in to organize a cleanup event for this spot.')) return;
                  setEventPreselectSpot(spot);
                  setCreateEventOpen(true);
                }}
                onViewEventOnBoard={(eventId) => {
                  setMobileDrawerOpen(false);
                  setHighlightedEventId(eventId);
                  setActiveTab('board');
                }}
                onUpdateStatus={handleUpdateSpotStatus}
                onDeleteSpot={handleDeleteSpot}
                onRequireAuth={(reason) => requireAuth(reason)}
              />
            </div>
          )}
        </main>
      )}

      {activeTab === 'board' && (
        <CommunityBoard
          events={events}
          spots={spots}
          currentUser={currentUser}
          highlightedEventId={highlightedEventId}
          userLocation={userOrigin}
          countryFilter={countryFilter}
          cityFilter={cityFilter}
          suburbFilter={suburbFilter}
          onChangeCountry={handleChangeCountry}
          onChangeCity={handleChangeCity}
          onChangeSuburb={handleChangeSuburb}
          onClearRegionFilter={handleClearRegionFilter}
          onOpenCreateEvent={() => {
            if (!requireAuth('Sign in to host a neighborhood cleanup event.')) return;
            setEventPreselectSpot(null);
            setCreateEventOpen(true);
          }}
          onRequireAuth={(reason) => requireAuth(reason)}
          onViewOnMap={handleViewEventOnMap}
          onRouteToEvent={(ev) =>
            handleRouteToTarget(
              {
                kind: 'event',
                title: ev.title,
                subtitle: ev.meetingPoint || ev.locationName,
                lat: ev.lat,
                lng: ev.lng,
              },
              'driving'
            )
          }
          onRsvp={handleRsvp}
          onAddComment={handleAddComment}
          onDeleteEvent={handleDeleteEvent}
          reporterTokens={reporterTokens}
          unlockedVolunteers={unlockedVolunteers}
          onUnlockVolunteers={handleUnlockEventVolunteers}
          onLockVolunteers={handleLockEventVolunteers}
          onRefreshVolunteers={handleRefreshEventVolunteers}
        />
      )}

      {activeTab === 'spots' && (
        <ReportedSpotsView
          spots={spots}
          loading={loading}
          userLocation={userOrigin}
          countryFilter={countryFilter}
          cityFilter={cityFilter}
          suburbFilter={suburbFilter}
          onChangeCountry={handleChangeCountry}
          onChangeCity={handleChangeCity}
          onChangeSuburb={handleChangeSuburb}
          onClearRegionFilter={handleClearRegionFilter}
          onOpenReportModal={() => {
            if (!requireAuth('Sign in to report a cleanup spot.')) return;
            setPickLocationMode(false);
            setReportModalOpen(true);
          }}
          onSelectSpot={(spot) => {
            setActiveTab('map');
            setMobileMapView('map');
            handleSelectSpot(spot);
          }}
          onUpvoteSpot={handleUpvoteSpot}
          onRouteToSpot={(spot) => {
            setActiveTab('map');
            setMobileMapView('map');
            handleSelectSpot(spot);
            handleRequestRoute(spot, 'driving');
          }}
          onCreateJobForSpot={(spot) => {
            if (!requireAuth('Sign in to organize a cleanup job for this spot.')) return;
            setEventPreselectSpot(spot);
            setCreateEventOpen(true);
          }}
        />
      )}

      {activeTab === 'recycle' && (
        <RecycleMarketView
          currentUser={currentUser}
          companies={recyclingCompanies}
          listings={recyclableListings}
          userLocation={userOrigin}
          countryFilter={countryFilter}
          cityFilter={cityFilter}
          suburbFilter={suburbFilter}
          onChangeCountry={handleChangeCountry}
          onChangeCity={handleChangeCity}
          onChangeSuburb={handleChangeSuburb}
          onClearRegionFilter={handleClearRegionFilter}
          onOpenSellModal={(company) => {
            if (!requireAuth('Sign in as a homeowner to list recyclables for sale.')) return;
            setSellPreselectCompany(company || null);
            setSellModalOpen(true);
          }}
          onOpenRegisterCompany={() => {
            if (!requireAuth('Sign in to list your recycling business on Eco&Clean.')) return;
            setRegisterCompanyOpen(true);
          }}
          onAcceptOffer={handleAcceptOffer}
          onMarkCollected={handleMarkCollected}
          onDeleteListing={handleDeleteListing}
          onViewCompanyOnMap={handleViewCompanyOnMap}
          onViewListingOnMap={handleViewListingOnMap}
          onRouteToCompany={(company) =>
            handleRouteToTarget(
              {
                kind: 'business',
                title: company.name,
                subtitle: company.address || company.neighborhood,
                lat: company.lat,
                lng: company.lng,
              },
              'driving'
            )
          }
          onRouteToListing={(lot) =>
            handleRouteToTarget(
              {
                kind: 'listing',
                title: lot.title,
                subtitle: lot.address || lot.neighborhood,
                lat: lot.lat,
                lng: lot.lng,
              },
              'driving'
            )
          }
        />
      )}

      {activeTab === 'articles' && (
        <ArticlesView
          articles={articles}
          currentUser={currentUser}
          authToken={authToken}
          onRequireAuth={(reason) => {
            requireAuth(reason);
          }}
          onArticleCreated={(created) => {
            setArticles((prev) => [created, ...prev]);
          }}
          onArticleDeleted={(articleId) => {
            setArticles((prev) => prev.filter((a) => a.id !== articleId));
          }}
        />
      )}

      {activeTab === 'profile' &&
        (currentUser && !onboardingInProgress ? (
          <ProfileView
            currentUser={currentUser}
            spots={spots}
            events={events}
            companies={recyclingCompanies}
            listings={recyclableListings}
            articles={articles}
            onUpdateProfile={handleUpdateProfile}
            onOpenSellModal={() => {
              setSellPreselectCompany(null);
              setSellModalOpen(true);
            }}
            onOpenRegisterCompany={() => setRegisterCompanyOpen(true)}
            onOpenRecycleMarket={() => setActiveTab('recycle')}
            onOpenReportModal={() => {
              setPickLocationMode(false);
              setReportModalOpen(true);
            }}
            onOpenCreateEvent={() => {
              setEventPreselectSpot(null);
              setCreateEventOpen(true);
            }}
            onOpenArticles={() => setActiveTab('articles')}
            onSelectOwnedSpot={(spot) => {
              setActiveTab('map');
              setMobileMapView('map');
              handleSelectSpot(spot);
            }}
            onSelectOwnedEvent={(ev) => {
              setHighlightedEventId(ev.id);
              setActiveTab('board');
            }}
            onLogout={handleLogout}
          />
        ) : (
          <WelcomeAuthView
            initialStep="welcome"
            promptReason={
              authPromptReason ||
              'Sign in or create an account to view and customize your Eco&Clean profile.'
            }
            onStep1Registered={handleStep1Registered}
            onAuthenticated={handleAuthenticated}
            onBrowseAsGuest={() => {
              setAuthPromptReason(null);
              setOnboardingInProgress(false);
              setActiveTab('board');
            }}
          />
        ))}

      <MobileBottomNav
        activeTab={activeTab}
        currentUser={currentUser}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'board') setHighlightedEventId(null);
        }}
        onOpenAuthScreen={() => {
          setAuthPromptReason(null);
          setWelcomeAuthStep('login');
          setShowWelcomeAuth(true);
        }}
      />

      <ReportSpotModal
        isOpen={reportModalOpen}
        currentUser={currentUser}
        pickedCoords={pickedCoords}
        onClose={() => setReportModalOpen(false)}
        onStartMapPick={handleStartMapPick}
        onSubmitSpot={handleCreateSpot}
      />

      <CreateEventModal
        isOpen={createEventOpen}
        currentUser={currentUser}
        spots={spots}
        preselectedSpot={eventPreselectSpot}
        onClose={() => setCreateEventOpen(false)}
        onCreateEvent={handleCreateEvent}
      />

      <SellRecyclablesModal
        isOpen={sellModalOpen}
        currentUser={currentUser}
        companies={recyclingCompanies}
        preselectedCompany={sellPreselectCompany}
        onClose={() => setSellModalOpen(false)}
        onSubmitListing={handleCreateListing}
      />

      <RegisterCompanyModal
        isOpen={registerCompanyOpen}
        defaultName={currentUser?.displayName || ''}
        onClose={() => setRegisterCompanyOpen(false)}
        onCreateCompany={handleCreateCompany}
      />
    </div>
  );
}
