import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bike, Car, Footprints, List, Map as MapIcon, Navigation, X } from 'lucide-react';
import { api } from './api/client';
import type {
  AuthSessionResponse,
  AuthUser,
  BusinessApplication,
  BusinessApplicationPayload,
  CleanupEvent,
  CleanupSpot,
  CommunityArticle,
  EventVolunteer,
  NicheCategoryId,
  RecycleMaterial,
  RecyclableListing,
  RecyclingCompany,
  RecyclingMaterialRate,
  RouteProfile,
  RouteResult,
  SpotPriority,
  SpotStatus,
} from './types';
import {
  MobileBottomNav,
  TopNav,
  type ActiveTab,
  type NavNotificationItem,
} from './components/TopNav';
import {
  SpotListPanel,
  type JobListFilter,
  type MapFilterCategory,
  type RecycleListFilter,
} from './components/SpotListPanel';
import {
  CleanupMap,
  type MapPinLayer,
  type RouteDestinationPin,
  type SearchedSuburbPin,
} from './components/CleanupMap';
import { SpotDetailDrawer } from './components/SpotDetailDrawer';
import {
  EventDetailDrawer,
  RecycleDetailDrawer,
  type SelectedRecycleItem,
} from './components/MapItemDetailDrawer';
import { ReportSpotModal } from './components/ReportSpotModal';
import { CreateEventModal } from './components/CreateEventModal';
import { CommunityBoard } from './components/CommunityBoard';
import { ReportedSpotsView } from './components/ReportedSpotsView';
import { RecycleMarketView } from './components/RecycleMarketView';
import { SellRecyclablesModal } from './components/SellRecyclablesModal';
import { RegisterCompanyModal } from './components/RegisterCompanyModal';
import { BusinessApplicationModal } from './components/BusinessApplicationModal';
import { ArticlesView } from './components/ArticlesView';
import { NotificationsView } from './components/NotificationsView';
import { LogoutConfirmView, WelcomeAuthView } from './components/WelcomeAuthView';
import { ProfileView, type ProfileUpdatePayload } from './components/ProfileView';
import { formatDistance, formatDuration } from './utils/formatters';
import {
  inferCompanyRecycleCategory,
  inferListingRecycleCategory,
} from './constants/nicheFocus';
import {
  GLOBAL_CENTER,
  computeAreaCenter,
  getCityCenter,
  inferGlobalLocation,
} from './utils/location';

const DEFAULT_START_ORIGIN = { lat: 51.5074, lng: -0.1278 };

interface ActiveRouteTarget extends RouteDestinationPin {
  profile: RouteProfile;
}

function normalizeCityForFilter(rawCity?: string): string {
  if (!rawCity) return '';
  const withoutParen = rawCity.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (!withoutParen) return '';
  if (withoutParen.toLowerCase() === 'new york city') return 'New York';
  return withoutParen;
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
  const lastNonNotifTabRef = useRef<Exclude<ActiveTab, 'notifications'>>('map');
  const [spots, setSpots] = useState<CleanupSpot[]>([]);
  const [events, setEvents] = useState<CleanupEvent[]>([]);
  const [recyclingCompanies, setRecyclingCompanies] = useState<RecyclingCompany[]>([]);
  const [recyclableListings, setRecyclableListings] = useState<RecyclableListing[]>([]);
  const [articles, setArticles] = useState<CommunityArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [selectedMapEventId, setSelectedMapEventId] = useState<string | null>(null);
  const [selectedMapRecycle, setSelectedMapRecycle] = useState<{
    kind: 'company' | 'listing';
    id: string;
  } | null>(null);
  const [mapCategory, setMapCategory] = useState<MapFilterCategory>('spots');
  const [mapPinLayer, setMapPinLayer] = useState<MapPinLayer>('spots');
  const [mobileMapView, setMobileMapView] = useState<'map' | 'list'>('map');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | SpotStatus>('all');
  const [jobFilter, setJobFilter] = useState<JobListFilter>('all');
  const [recycleFilter, setRecycleFilter] = useState<RecycleListFilter>('all');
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
  const [businessApplication, setBusinessApplication] = useState<BusinessApplication | null>(null);
  const [businessAppModalOpen, setBusinessAppModalOpen] = useState(false);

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
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState<boolean>(false);
  const [loggingOut, setLoggingOut] = useState<boolean>(false);

  const [reporterTokens, setReporterTokens] = useState<Record<string, string>>({});
  const [unlockedVolunteers, setUnlockedVolunteers] = useState<Record<string, EventVolunteer[]>>(
    {}
  );
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [notifLocationFilterActive, setNotifLocationFilterActive] = useState(false);

  const notifStorageKey = `eco_clean_read_notifs_${currentUser?.id || 'guest'}`;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(notifStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setReadNotificationIds(parsed.filter((item) => typeof item === 'string'));
          return;
        }
      }
      setReadNotificationIds([]);
    } catch {
      setReadNotificationIds([]);
    }
  }, [notifStorageKey]);

  const handleMarkNotificationRead = useCallback(
    (id: string) => {
      setReadNotificationIds((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id].slice(-80);
        try {
          window.localStorage.setItem(notifStorageKey, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    [notifStorageKey]
  );

  const loadData = useCallback(async (tokenOverride?: string | null) => {
    setLoading(true);
    setLoadError(null);
    const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
    try {
      const [
        loadedSpots,
        loadedEvents,
        loadedCompanies,
        loadedListings,
        loadedArticles,
        myBusinessAppRes,
      ] = await Promise.all([
        api.getSpots(activeToken),
        api.getEvents(activeToken),
        api.recycling.getCompanies(activeToken),
        api.recycling.getListings(activeToken),
        api.articles.list(activeToken),
        activeToken
          ? api.businessApplications.getMine(activeToken).catch(() => ({ application: null }))
          : Promise.resolve({ application: null }),
      ]);
      setSpots(loadedSpots);
      setEvents(loadedEvents);
      setRecyclingCompanies(loadedCompanies);
      setRecyclableListings(loadedListings);
      setArticles(loadedArticles);
      setBusinessApplication(myBusinessAppRes.application);
      return {
        spots: loadedSpots,
        events: loadedEvents,
        companies: loadedCompanies,
        listings: loadedListings,
      };
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load community data.');
      return null;
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (activeTab !== 'notifications') {
      lastNonNotifTabRef.current = activeTab;
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'notifications' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mql = window.matchMedia('(min-width: 768px)');
    const handleViewport = () => {
      if (mql.matches) {
        setActiveTab(lastNonNotifTabRef.current);
      }
    };
    handleViewport();
    mql.addEventListener('change', handleViewport);
    return () => mql.removeEventListener('change', handleViewport);
  }, [activeTab]);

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

  const applyUserDefaultLocationFilter = useCallback(
    (
      user: AuthUser,
      dataset?: {
        spots: CleanupSpot[];
        events: CleanupEvent[];
        companies: RecyclingCompany[];
        listings: RecyclableListing[];
      } | null
    ) => {
      const userCountry = user.country?.trim() || '';
      const userCity = normalizeCityForFilter(user.suburb);
      if (!userCountry && !userCity) return;

      setCountryFilter(userCountry || 'all');
      setCityFilter(userCity || 'all');
      setSuburbFilter('all');
      setSearchedSuburbPin(null);
      setNotifLocationFilterActive(true);

      const pool = [
        ...(dataset?.spots ?? spots),
        ...(dataset?.events ?? events),
        ...(dataset?.companies ?? recyclingCompanies),
        ...(dataset?.listings ?? recyclableListings),
      ];

      const cityMatches = pool.filter((item) => {
        const loc = inferGlobalLocation(item);
        if (userCountry && loc.country.toLowerCase() !== userCountry.toLowerCase()) return false;
        if (userCity && loc.city.toLowerCase() !== userCity.toLowerCase()) return false;
        return true;
      });

      if (cityMatches.length > 0) {
        setFocusTarget(computeAreaCenter(cityMatches, 12));
        return;
      }

      if (userCity) {
        const knownCenter = getCityCenter(userCity);
        if (knownCenter) {
          setFocusTarget(knownCenter);
          return;
        }
      }

      if (userCountry) {
        const countryMatches = pool.filter(
          (item) => inferGlobalLocation(item).country.toLowerCase() === userCountry.toLowerCase()
        );
        if (countryMatches.length > 0) {
          setFocusTarget(computeAreaCenter(countryMatches, 6));
          return;
        }
      }
    },
    [spots, events, recyclingCompanies, recyclableListings]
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
      const loaded = await loadData(session.token);
      if (session.user.useLocationAsDefaultFilter) {
        applyUserDefaultLocationFilter(session.user, loaded);
      } else {
        setNotifLocationFilterActive(false);
      }
    },
    [loadData, applyUserDefaultLocationFilter]
  );

  const handleLogout = useCallback(async () => {
    const token = authToken;
    setLoggingOut(true);
    try {
      setLogoutConfirmOpen(false);
      setAuthToken(null);
      setCurrentUser(null);
      setBusinessApplication(null);
      setBusinessAppModalOpen(false);
      setOnboardingInProgress(false);
      setReporterTokens({});
      setUnlockedVolunteers({});
      setCountryFilter('all');
      setCityFilter('all');
      setSuburbFilter('all');
      setNotifLocationFilterActive(false);
      setSearchedSuburbPin(null);
      setFocusTarget(GLOBAL_CENTER);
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
    } finally {
      setLoggingOut(false);
    }
  }, [authToken, loadData]);

  const requestLogout = useCallback(() => {
    setLogoutConfirmOpen(true);
  }, []);

  useEffect(() => {
    if (!logoutConfirmOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loggingOut) {
        setLogoutConfirmOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [logoutConfirmOpen, loggingOut]);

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
      if (recycleFilter !== 'all' && inferCompanyRecycleCategory(company) !== recycleFilter) {
        return false;
      }
      return true;
    });
  }, [recyclingCompanies, countryFilter, cityFilter, suburbFilter, recycleFilter]);

  const filteredEventsForMap = useMemo(() => {
    return events.filter((ev) => {
      const loc = inferGlobalLocation(ev);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return false;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return false;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return false;
      const volunteerCount =
        typeof ev.volunteerCount === 'number' ? ev.volunteerCount : ev.volunteers.length;
      if (jobFilter === 'open_slots' && volunteerCount >= ev.maxVolunteers) return false;
      if (jobFilter === 'full' && volunteerCount < ev.maxVolunteers) return false;
      if (
        jobFilter === 'paid' &&
        !(typeof ev.participantReward === 'number' && ev.participantReward > 0)
      ) {
        return false;
      }
      return true;
    });
  }, [events, countryFilter, cityFilter, suburbFilter, jobFilter]);

  const filteredListingsForMap = useMemo(() => {
    return recyclableListings.filter((listing) => {
      const loc = inferGlobalLocation(listing);
      if (countryFilter !== 'all' && loc.country !== countryFilter) return false;
      if (cityFilter !== 'all' && loc.city !== cityFilter) return false;
      if (suburbFilter !== 'all' && loc.suburb !== suburbFilter) return false;
      if (recycleFilter !== 'all' && inferListingRecycleCategory(listing) !== recycleFilter) {
        return false;
      }
      return true;
    });
  }, [recyclableListings, countryFilter, cityFilter, suburbFilter, recycleFilter]);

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

  const selectedMapEvent = useMemo(
    () => events.find((e) => e.id === selectedMapEventId) || null,
    [events, selectedMapEventId]
  );

  const selectedMapRecycleItem = useMemo<SelectedRecycleItem | null>(() => {
    if (!selectedMapRecycle) return null;
    if (selectedMapRecycle.kind === 'company') {
      const company = recyclingCompanies.find((c) => c.id === selectedMapRecycle.id);
      return company ? { kind: 'company', company } : null;
    }
    const listing = recyclableListings.find((l) => l.id === selectedMapRecycle.id);
    return listing ? { kind: 'listing', listing } : null;
  }, [selectedMapRecycle, recyclingCompanies, recyclableListings]);

  const selectedMapRecycleId = selectedMapRecycle?.id ?? null;

  const linkedEventsForSelectedSpot = useMemo(() => {
    if (!selectedSpot) return [];
    return events.filter((e) => e.spotId === selectedSpot.id);
  }, [events, selectedSpot]);

  const handleSelectSpot = useCallback((spot: CleanupSpot) => {
    setSelectedMapEventId(null);
    setSelectedMapRecycle(null);
    setSelectedSpotId(spot.id);
    setMobileDrawerOpen(true);
    setRoute(null);
    setRouteTarget(null);
    setRouteStepsOpen(false);
    setRouteError(null);
    setFocusTarget({ lat: spot.lat, lng: spot.lng, zoom: 15 });
  }, []);

  const handleSelectMapEvent = useCallback((ev: CleanupEvent) => {
    setSelectedSpotId(null);
    setSelectedMapRecycle(null);
    setSelectedMapEventId(ev.id);
    setMobileDrawerOpen(true);
    setRoute(null);
    setRouteTarget(null);
    setRouteStepsOpen(false);
    setRouteError(null);
    setFocusTarget({ lat: ev.lat, lng: ev.lng, zoom: 15 });
  }, []);

  const handleSelectMapCompany = useCallback((company: RecyclingCompany) => {
    setSelectedSpotId(null);
    setSelectedMapEventId(null);
    setSelectedMapRecycle({ kind: 'company', id: company.id });
    setMobileDrawerOpen(true);
    setRoute(null);
    setRouteTarget(null);
    setRouteStepsOpen(false);
    setRouteError(null);
    setFocusTarget({ lat: company.lat, lng: company.lng, zoom: 15 });
  }, []);

  const handleSelectMapListing = useCallback((listing: RecyclableListing) => {
    setSelectedSpotId(null);
    setSelectedMapEventId(null);
    setSelectedMapRecycle({ kind: 'listing', id: listing.id });
    setMobileDrawerOpen(true);
    setRoute(null);
    setRouteTarget(null);
    setRouteStepsOpen(false);
    setRouteError(null);
    setFocusTarget({ lat: listing.lat, lng: listing.lng, zoom: 15 });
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
    companyId: string;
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
    const hostCompany = recyclingCompanies.find(
      (c) => c.id === payload.companyId && c.isOwner
    );
    if (!hostCompany) {
      throw new Error('List and select one of your own recycling companies first.');
    }
    const created = await api.createEvent(
      { ...payload, organizer: hostCompany.name },
      authToken
    );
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
    setMapCategory('jobs');
    setMapPinLayer('jobs');
    handleSelectMapEvent(ev);
  };

  const handleUpdateProfile = async (payload: ProfileUpdatePayload) => {
    if (!authToken) {
      requireAuth('Sign in to update your profile.');
      return;
    }
    const prevUseDefault = Boolean(currentUser?.useLocationAsDefaultFilter);
    const session = await api.auth.updateProfile(payload, authToken);
    setAuthToken(session.token);
    setCurrentUser(session.user);
    if (session.user.useLocationAsDefaultFilter) {
      applyUserDefaultLocationFilter(session.user);
    } else if (prevUseDefault && !session.user.useLocationAsDefaultFilter) {
      setNotifLocationFilterActive(false);
      handleClearRegionFilter();
    }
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
    roleCategory?: NicheCategoryId;
  }) => {
    if (!authToken) {
      requireAuth('Sign in to list your recycling business.');
      throw new Error('Please sign in first.');
    }
    const created = await api.recycling.createCompany(payload, authToken);
    setRecyclingCompanies((prev) => [created, ...prev]);
    const [meRes, appRes] = await Promise.all([
      api.auth.me(authToken).catch(() => null),
      api.businessApplications.getMine(authToken).catch(() => null),
    ]);
    if (meRes?.user) {
      setCurrentUser(meRes.user);
    } else if (currentUser?.accountType !== 'recycling_business') {
      setCurrentUser((prev) =>
        prev ? { ...prev, accountType: 'recycling_business' } : prev
      );
    }
    if (appRes && 'application' in appRes) {
      setBusinessApplication(appRes.application);
    }
  };

  const handleSubmitBusinessApplication = async (
    payload: BusinessApplicationPayload
  ): Promise<BusinessApplication> => {
    if (!authToken) {
      requireAuth('Sign in to submit a business application.');
      throw new Error('Please sign in first.');
    }
    const res = await api.businessApplications.submit(payload, authToken);
    setBusinessApplication(res.application);
    return res.application;
  };

  const handleUpdatePendingBusinessApplication = async (
    payload: BusinessApplicationPayload
  ): Promise<BusinessApplication> => {
    if (!authToken) {
      requireAuth('Sign in to edit your pending business application.');
      throw new Error('Please sign in first.');
    }
    const res = await api.businessApplications.updatePending(payload, authToken);
    setBusinessApplication(res.application);
    return res.application;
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
    setMapCategory('recycle');
    setMapPinLayer('recycle');
    handleSelectMapCompany(company);
  };

  const handleViewListingOnMap = (listing: RecyclableListing) => {
    setActiveTab('map');
    setMobileMapView('map');
    setMapCategory('recycle');
    setMapPinLayer('recycle');
    handleSelectMapListing(listing);
  };

  const defaultUserCountry = currentUser?.country?.trim() || '';
  const defaultUserCity = normalizeCityForFilter(currentUser?.suburb);
  const defaultLocationLabel = useMemo(() => {
    if (defaultUserCity && defaultUserCountry) return `${defaultUserCity}, ${defaultUserCountry}`;
    return defaultUserCountry || defaultUserCity || undefined;
  }, [defaultUserCountry, defaultUserCity]);

  const notifications = useMemo<NavNotificationItem[]>(() => {
    const items: NavNotificationItem[] = [];
    const applyAreaFilter =
      notifLocationFilterActive && Boolean(defaultUserCountry || defaultUserCity);

    const matchesDefaultArea = (item: {
      lat?: number;
      lng?: number;
      address?: string;
      neighborhood?: string;
      locationName?: string;
      title?: string;
    }) => {
      if (!applyAreaFilter) return true;
      const loc = inferGlobalLocation(item);
      if (defaultUserCountry && loc.country.toLowerCase() !== defaultUserCountry.toLowerCase()) {
        return false;
      }
      if (defaultUserCity && loc.city.toLowerCase() !== defaultUserCity.toLowerCase()) {
        return false;
      }
      return true;
    };

    events
      .filter(matchesDefaultArea)
      .slice(0, 4)
      .forEach((ev) => {
        const count = typeof ev.volunteerCount === 'number' ? ev.volunteerCount : ev.volunteers.length;
        if (ev.isOwner) {
          items.push({
            id: `job-owner-${ev.id}`,
            category: 'job',
            title: `Hosting: ${ev.title}`,
            subtitle: `${count}/${ev.maxVolunteers} volunteers · ${ev.date} at ${ev.meetingPoint || ev.locationName}`,
            timestamp: ev.createdAt,
            onSelect: () => {
              setHighlightedEventId(ev.id);
              setActiveTab('board');
            },
          });
        } else if (ev.hasJoined) {
          items.push({
            id: `job-joined-${ev.id}`,
            category: 'job',
            title: `Registered: ${ev.title}`,
            subtitle: `${ev.date} · ${ev.meetingPoint || ev.locationName}`,
            timestamp: ev.createdAt,
            onSelect: () => {
              setHighlightedEventId(ev.id);
              setActiveTab('board');
            },
          });
        } else {
          items.push({
            id: `job-open-${ev.id}`,
            category: 'job',
            title: `Cleanup job: ${ev.title}`,
            subtitle: `${ev.locationName} · ${count}/${ev.maxVolunteers} joined`,
            timestamp: ev.createdAt,
            onSelect: () => {
              setHighlightedEventId(ev.id);
              setActiveTab('board');
            },
          });
        }
      });

    recyclableListings
      .filter(
        (l) =>
          (l.isOwner || l.offers.length > 0 || l.status === 'available') &&
          matchesDefaultArea(l)
      )
      .slice(0, 3)
      .forEach((lot) => {
        items.push({
          id: `recycle-${lot.id}`,
          category: 'recycle',
          title:
            lot.offers.length > 0
              ? `Offer on ${lot.title}`
              : `Recyclable lot: ${lot.material}`,
          subtitle:
            lot.offers.length > 0
              ? `${lot.offers.length} ${lot.offers.length === 1 ? 'offer' : 'offers'} · ${lot.neighborhood}`
              : `${lot.weightKg} kg in ${lot.neighborhood}`,
          timestamp: lot.createdAt,
          onSelect: () => {
            setActiveTab('recycle');
          },
        });
      });

    spots
      .filter((s) => s.status !== 'cleaned' && matchesDefaultArea(s))
      .slice(0, 3)
      .forEach((spot) => {
        items.push({
          id: `spot-${spot.id}`,
          category: 'spot',
          title: `Priority spot: ${spot.title}`,
          subtitle: `${spot.neighborhood} · ${spot.upvotes} votes`,
          timestamp: spot.createdAt,
          onSelect: () => {
            setActiveTab('map');
            setMobileMapView('map');
            setMapCategory('spots');
            setMapPinLayer('spots');
            handleSelectSpot(spot);
          },
        });
      });

    if (!applyAreaFilter) {
      articles.slice(0, 2).forEach((article) => {
        items.push({
          id: `article-${article.id}`,
          category: 'article',
          title: `Article: ${article.title}`,
          subtitle: `By ${article.authorName} · ${article.readTimeMinutes} min read`,
          timestamp: article.publishedAt,
          onSelect: () => {
            setActiveTab('articles');
          },
        });
      });
    }

    return items.slice(0, 10);
  }, [
    events,
    recyclableListings,
    spots,
    articles,
    handleSelectSpot,
    notifLocationFilterActive,
    defaultUserCountry,
    defaultUserCity,
  ]);

  const handleMarkAllNotificationsRead = useCallback(() => {
    const allIds = notifications.map((n) => n.id);
    setReadNotificationIds((prev) => {
      const merged = Array.from(new Set([...prev, ...allIds])).slice(-80);
      try {
        window.localStorage.setItem(notifStorageKey, JSON.stringify(merged));
      } catch {
        // Ignore storage quota errors
      }
      return merged;
    });
  }, [notifications, notifStorageKey]);

  if (logoutConfirmOpen) {
    return (
      <div className="h-dvh w-full flex flex-col overflow-hidden">
        <LogoutConfirmView
          currentUser={currentUser}
          loggingOut={loggingOut}
          onConfirmLogout={handleLogout}
          onCancel={() => {
            if (!loggingOut) setLogoutConfirmOpen(false);
          }}
        />
      </div>
    );
  }

  if (showWelcomeAuth && (!currentUser || onboardingInProgress)) {
    return (
      <div className="h-dvh w-full flex flex-col overflow-hidden">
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
      </div>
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
        onLogout={requestLogout}
        notifications={notifications}
        readNotificationIds={readNotificationIds}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        defaultLocationLabel={defaultLocationLabel}
        locationFilterActive={notifLocationFilterActive}
        onToggleLocationFilter={() => setNotifLocationFilterActive((prev) => !prev)}
        onQuickReportSpot={() => {
          if (!requireAuth('Sign in to report a cleanup spot.')) return;
          setPickLocationMode(false);
          setReportModalOpen(true);
        }}
        onQuickSellRecyclables={() => {
          if (!requireAuth('Sign in to list recyclables for sale.')) return;
          setSellPreselectCompany(null);
          setSellModalOpen(true);
        }}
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
                <span>List View</span>
              </button>
            </div>
          </div>

          <div
            className={`${
              mobileMapView === 'list' ? 'flex flex-1 lg:pb-0' : 'hidden'
            } lg:flex lg:flex-none lg:h-full min-h-0`}
          >
            <SpotListPanel
              activeCategory={mapCategory}
              onCategoryChange={(nextCategory) => {
                setMapCategory(nextCategory);
                setMapPinLayer(nextCategory);
                if (nextCategory !== 'spots') setSelectedSpotId(null);
                if (nextCategory !== 'jobs') setSelectedMapEventId(null);
                if (nextCategory !== 'recycle') setSelectedMapRecycle(null);
                setMobileDrawerOpen(false);
              }}
              spots={filteredSpots}
              events={filteredEventsForMap}
              companies={filteredCompaniesForMap}
              listings={filteredListingsForMap}
              selectedSpotId={selectedSpotId}
              selectedEventId={selectedMapEventId}
              selectedRecycleId={selectedMapRecycleId}
              statusFilter={statusFilter}
              jobFilter={jobFilter}
              recycleFilter={recycleFilter}
              countryFilter={countryFilter}
              cityFilter={cityFilter}
              suburbFilter={suburbFilter}
              onStatusFilterChange={setStatusFilter}
              onJobFilterChange={setJobFilter}
              onRecycleFilterChange={setRecycleFilter}
              onClearRegionFilter={handleClearRegionFilter}
              onSelectSpot={(spot) => {
                handleSelectSpot(spot);
              }}
              onSelectEvent={(ev) => {
                handleSelectMapEvent(ev);
              }}
              onSelectCompany={(company) => {
                handleSelectMapCompany(company);
              }}
              onSelectListing={(listing) => {
                handleSelectMapListing(listing);
              }}
              onUpvoteSpot={handleUpvoteSpot}
              onOpenReportModal={() => {
                if (!requireAuth('Sign in to report a cleanup spot.')) return;
                setReportModalOpen(true);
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
              mobileMapView === 'map' ? 'flex flex-col flex-1 lg:pb-0' : 'hidden'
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
                  if (layer !== 'spots') setSelectedSpotId(null);
                  if (layer !== 'jobs') setSelectedMapEventId(null);
                  if (layer !== 'recycle') setSelectedMapRecycle(null);
                  setMobileDrawerOpen(false);
                }
              }}
              selectedSpotId={selectedSpotId}
              onSelectSpot={(spot) => {
                handleSelectSpot(spot);
              }}
              onSelectEvent={(ev) => {
                handleSelectMapEvent(ev);
              }}
              onSelectCompany={(company) => {
                handleSelectMapCompany(company);
              }}
              onSelectListing={(listing) => {
                handleSelectMapListing(listing);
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

            {/* Floating route card for routes triggered outside drawer */}
            {routeTarget &&
              routeTarget.kind !== 'spot' &&
              !selectedSpot &&
              !selectedMapEvent &&
              !selectedMapRecycleItem && (
              <div className="absolute bottom-24 lg:bottom-6 right-3 left-3 sm:left-auto sm:w-[360px] z-[460] bg-white border border-[#DCE7CE] rounded-[24px] shadow-xl p-3.5 space-y-2.5">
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

            {/* Floating route card on mobile when viewing full map with active spot, job, or recycle route */}
            {(selectedSpot || selectedMapEvent || selectedMapRecycleItem) &&
              route &&
              !mobileDrawerOpen && (
                <div className="lg:hidden absolute bottom-24 inset-x-3 z-[460] bg-white border border-[#DCE7CE] rounded-2xl shadow-lg p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#111512] truncate">
                      {selectedSpot
                        ? selectedSpot.title
                        : selectedMapEvent
                        ? selectedMapEvent.title
                        : selectedMapRecycleItem?.kind === 'company'
                        ? selectedMapRecycleItem.company.name
                        : selectedMapRecycleItem?.listing.title}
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
                onViewOnFullMap={() => {
                  setFocusTarget({ lat: selectedSpot.lat, lng: selectedSpot.lng, zoom: 15.5 });
                  setMobileDrawerOpen(false);
                  setMobileMapView('map');
                }}
                onUpvote={handleUpvoteSpot}
                onRequestRoute={handleRequestRoute}
                onClearRoute={() => setRoute(null)}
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

          {selectedMapEvent && !selectedSpot && (
            <div
              className={`${
                mobileDrawerOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
              } lg:static lg:inset-auto lg:z-auto lg:flex lg:h-full min-h-0`}
            >
              <EventDetailDrawer
                event={selectedMapEvent}
                currentUser={currentUser}
                route={route}
                routeLoading={routeLoading}
                routeError={routeError}
                onClose={() => {
                  setMobileDrawerOpen(false);
                  if (window.innerWidth >= 1024) {
                    setSelectedMapEventId(null);
                    setRoute(null);
                    setRouteTarget(null);
                    setRouteError(null);
                  }
                }}
                onRsvp={handleRsvp}
                onRequestRoute={(ev, profile) =>
                  handleRouteToTarget(
                    {
                      kind: 'event',
                      title: ev.title,
                      subtitle: `${ev.date} · ${ev.meetingPoint || ev.locationName}`,
                      lat: ev.lat,
                      lng: ev.lng,
                    },
                    profile
                  )
                }
                onClearRoute={() => {
                  setRoute(null);
                  setRouteTarget(null);
                }}
                onViewRouteOnMap={() => {
                  setMobileDrawerOpen(false);
                  setMobileMapView('map');
                }}
                onViewOnFullMap={() => {
                  setFocusTarget({
                    lat: selectedMapEvent.lat,
                    lng: selectedMapEvent.lng,
                    zoom: 15.5,
                  });
                  setMobileDrawerOpen(false);
                  setMobileMapView('map');
                }}
                onOpenOnBoard={(eventId) => {
                  setMobileDrawerOpen(false);
                  setHighlightedEventId(eventId);
                  setActiveTab('board');
                }}
                onRequireAuth={(reason) => requireAuth(reason)}
              />
            </div>
          )}

          {selectedMapRecycleItem && !selectedSpot && !selectedMapEvent && (
            <div
              className={`${
                mobileDrawerOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
              } lg:static lg:inset-auto lg:z-auto lg:flex lg:h-full min-h-0`}
            >
              <RecycleDetailDrawer
                item={selectedMapRecycleItem}
                route={route}
                routeLoading={routeLoading}
                routeError={routeError}
                onClose={() => {
                  setMobileDrawerOpen(false);
                  if (window.innerWidth >= 1024) {
                    setSelectedMapRecycle(null);
                    setRoute(null);
                    setRouteTarget(null);
                    setRouteError(null);
                  }
                }}
                onRequestRoute={(item, profile) =>
                  item.kind === 'company'
                    ? handleRouteToTarget(
                        {
                          kind: 'business',
                          title: item.company.name,
                          subtitle: item.company.address || item.company.neighborhood,
                          lat: item.company.lat,
                          lng: item.company.lng,
                        },
                        profile
                      )
                    : handleRouteToTarget(
                        {
                          kind: 'listing',
                          title: item.listing.title,
                          subtitle: `${item.listing.material} · ${item.listing.weightKg} kg · ${item.listing.neighborhood}`,
                          lat: item.listing.lat,
                          lng: item.listing.lng,
                        },
                        profile
                      )
                }
                onClearRoute={() => {
                  setRoute(null);
                  setRouteTarget(null);
                }}
                onViewRouteOnMap={() => {
                  setMobileDrawerOpen(false);
                  setMobileMapView('map');
                }}
                onViewOnFullMap={() => {
                  const coords =
                    selectedMapRecycleItem.kind === 'company'
                      ? selectedMapRecycleItem.company
                      : selectedMapRecycleItem.listing;
                  setFocusTarget({ lat: coords.lat, lng: coords.lng, zoom: 15.5 });
                  setMobileDrawerOpen(false);
                  setMobileMapView('map');
                }}
                onSellToCompany={(company) => {
                  if (!requireAuth('Sign in as a homeowner to list recyclables for sale.')) return;
                  setSellPreselectCompany(company);
                  setSellModalOpen(true);
                }}
                onOpenMarket={() => {
                  setMobileDrawerOpen(false);
                  setActiveTab('recycle');
                }}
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
          onBackToMap={() => setActiveTab('map')}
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
          onBackToMap={() => setActiveTab('map')}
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
          onBackToMap={() => setActiveTab('map')}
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
            businessApplication={businessApplication}
            onUpdateProfile={handleUpdateProfile}
            onOpenSellModal={() => {
              setSellPreselectCompany(null);
              setSellModalOpen(true);
            }}
            onOpenBusinessApplication={() => setBusinessAppModalOpen(true)}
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
            onLogout={requestLogout}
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

      {activeTab === 'notifications' && (
        <NotificationsView
          notifications={notifications}
          readNotificationIds={readNotificationIds}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          onBack={() => setActiveTab(lastNonNotifTabRef.current)}
          defaultLocationLabel={defaultLocationLabel}
          locationFilterActive={notifLocationFilterActive}
          onToggleLocationFilter={() => setNotifLocationFilterActive((prev) => !prev)}
        />
      )}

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
        onQuickReportSpot={() => {
          if (!requireAuth('Sign in to report a cleanup spot.')) return;
          setPickLocationMode(false);
          setReportModalOpen(true);
        }}
        onQuickSellRecyclables={() => {
          if (!requireAuth('Sign in to list recyclables for sale.')) return;
          setSellPreselectCompany(null);
          setSellModalOpen(true);
        }}
        notifications={notifications}
        readNotificationIds={readNotificationIds}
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
        ownedCompanies={recyclingCompanies.filter((c) => c.isOwner)}
        preselectedSpot={eventPreselectSpot}
        applicationStatus={businessApplication?.status || null}
        onClose={() => setCreateEventOpen(false)}
        onOpenBusinessApplication={() => setBusinessAppModalOpen(true)}
        onOpenRegisterCompany={() => setRegisterCompanyOpen(true)}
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
        defaultName={businessApplication?.business_name || currentUser?.displayName || ''}
        defaultCategory={currentUser?.nicheCategory || 'sorters_recyclers'}
        initialApplication={businessApplication?.status === 'approved' ? businessApplication : null}
        onClose={() => setRegisterCompanyOpen(false)}
        onCreateCompany={handleCreateCompany}
      />

      {currentUser && (
        <BusinessApplicationModal
          isOpen={businessAppModalOpen}
          currentUser={currentUser}
          existingApplication={businessApplication}
          onClose={() => setBusinessAppModalOpen(false)}
          onSubmitNew={handleSubmitBusinessApplication}
          onUpdatePending={handleUpdatePendingBusinessApplication}
        />
      )}
    </div>
  );
}
