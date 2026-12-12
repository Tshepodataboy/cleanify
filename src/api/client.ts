import type {
  ArticleTopic,
  AuthSessionResponse,
  AuthUser,
  BusinessApplication,
  BusinessApplicationPayload,
  CleanupEvent,
  CleanupSpot,
  CommunityArticle,
  EventVolunteer,
  GeocodeResult,
  NicheCategoryId,
  RecycleMaterial,
  RecyclableListing,
  RecyclingCompany,
  RecyclingMaterialRate,
  ReporterAuthResponse,
  RouteProfile,
  RouteResult,
  SpotPriority,
  SpotStatus,
  UserAccountType,
} from '../types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let fieldErrors: Record<string, string> | undefined;
    try {
      const err = (await res.json()) as {
        error?: string;
        fieldErrors?: Record<string, string>;
      };
      if (err.error) message = err.error;
      if (err.fieldErrors && typeof err.fieldErrors === 'object') {
        fieldErrors = err.fieldErrors;
      }
    } catch {
      // Keep default message
    }
    const apiError = new Error(message) as Error & {
      fieldErrors?: Record<string, string>;
    };
    if (fieldErrors) apiError.fieldErrors = fieldErrors;
    throw apiError;
  }
  return (await res.json()) as T;
}

function authHeader(token?: string | null): Record<string, string> | undefined {
  return token ? { Authorization: `Bearer ${token}` } : undefined;
}

export const api = {
  auth: {
    register: (payload: {
      email: string;
      password: string;
      displayName: string;
      accountType?: UserAccountType;
      country?: string;
      stateProvince?: string;
      suburb?: string;
      nicheCategory?: NicheCategoryId;
      nicheFocus?: string;
      useLocationAsDefaultFilter?: boolean;
    }) =>
      requestJson<AuthSessionResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    login: (payload: { email: string; password: string }) =>
      requestJson<AuthSessionResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),

    me: (token: string) =>
      requestJson<{ user: AuthUser }>('/api/auth/me', {
        headers: authHeader(token),
      }),

    updateRole: (accountType: UserAccountType, token: string) =>
      requestJson<AuthSessionResponse>('/api/auth/role', {
        method: 'PATCH',
        headers: authHeader(token),
        body: JSON.stringify({ accountType }),
      }),

    updateProfile: (
      payload: {
        displayName?: string;
        accountType?: UserAccountType;
        country?: string;
        stateProvince?: string;
        suburb?: string;
        nicheCategory?: NicheCategoryId;
        nicheFocus?: string;
        useLocationAsDefaultFilter?: boolean;
      },
      token: string
    ) =>
      requestJson<AuthSessionResponse>('/api/auth/profile', {
        method: 'PATCH',
        headers: authHeader(token),
        body: JSON.stringify(payload),
      }),

    logout: (token: string) =>
      requestJson<{ ok: boolean }>('/api/auth/logout', {
        method: 'POST',
        headers: authHeader(token),
      }),
  },

  getSpots: (authToken?: string | null) =>
    requestJson<CleanupSpot[]>('/api/spots', {
      headers: authHeader(authToken),
    }),

  createSpot: (
    payload: {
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
    },
    authToken: string
  ) =>
    requestJson<CleanupSpot>('/api/spots', {
      method: 'POST',
      headers: authHeader(authToken),
      body: JSON.stringify(payload),
    }),

  upvoteSpot: (id: string, authToken: string) =>
    requestJson<CleanupSpot>(`/api/spots/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeader(authToken),
      body: JSON.stringify({ action: 'upvote' }),
    }),

  updateSpotStatus: (
    id: string,
    payload: { status: SpotStatus; afterPhotoUrl?: string; bagsCollected?: number },
    authToken: string
  ) =>
    requestJson<CleanupSpot>(`/api/spots/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeader(authToken),
      body: JSON.stringify(payload),
    }),

  deleteSpot: (id: string, authToken: string) =>
    requestJson<{ ok: boolean; id: string }>(`/api/spots/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeader(authToken),
    }),

  getEvents: (authToken?: string | null) =>
    requestJson<CleanupEvent[]>('/api/events', {
      headers: authHeader(authToken),
    }),

  createEvent: (
    payload: {
      spotId?: string;
      companyId: string;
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
    },
    authToken: string
  ) =>
    requestJson<CleanupEvent>('/api/events', {
      method: 'POST',
      headers: authHeader(authToken),
      body: JSON.stringify(payload),
    }),

  deleteEvent: (id: string, authToken: string) =>
    requestJson<{ ok: boolean; id: string }>(`/api/events/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeader(authToken),
    }),

  rsvpEvent: (id: string, action: 'join' | 'leave', authToken: string) =>
    requestJson<CleanupEvent>(`/api/events/${encodeURIComponent(id)}/rsvp`, {
      method: 'POST',
      headers: authHeader(authToken),
      body: JSON.stringify({ action }),
    }),

  addEventComment: (id: string, text: string, authToken: string) =>
    requestJson<CleanupEvent>(`/api/events/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      headers: authHeader(authToken),
      body: JSON.stringify({ text }),
    }),

  authenticateReporter: (
    eventId: string,
    payload: { mode: 'claim' | 'unlock'; reporterName?: string; passcode: string }
  ) =>
    requestJson<ReporterAuthResponse>(
      `/api/events/${encodeURIComponent(eventId)}/reporter-auth`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getEventVolunteers: (eventId: string, token: string) =>
    requestJson<{ volunteers: EventVolunteer[] }>(
      `/api/events/${encodeURIComponent(eventId)}/volunteers`,
      {
        headers: authHeader(token),
      }
    ),

  recycling: {
    getCompanies: (authToken?: string | null) =>
      requestJson<RecyclingCompany[]>('/api/recycling/companies', {
        headers: authHeader(authToken),
      }),

    createCompany: (
      payload: {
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
      },
      authToken: string
    ) =>
      requestJson<RecyclingCompany>('/api/recycling/companies', {
        method: 'POST',
        headers: authHeader(authToken),
        body: JSON.stringify(payload),
      }),

    updateCompany: (
      id: string,
      payload: Partial<{
        description: string;
        pickupAvailable: boolean;
        dropoffAvailable: boolean;
        minPickupKg: number;
        operatingHours: string;
        contactPhone: string;
        rates: RecyclingMaterialRate[];
        roleCategory: NicheCategoryId;
      }>,
      authToken: string
    ) =>
      requestJson<RecyclingCompany>(`/api/recycling/companies/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: authHeader(authToken),
        body: JSON.stringify(payload),
      }),

    deleteCompany: (id: string, authToken: string) =>
      requestJson<{ ok: boolean; id: string }>(`/api/recycling/companies/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeader(authToken),
      }),

    getListings: (authToken?: string | null) =>
      requestJson<RecyclableListing[]>('/api/recycling/listings', {
        headers: authHeader(authToken),
      }),

    createListing: (
      payload: {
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
        roleCategory?: NicheCategoryId;
      },
      authToken: string
    ) =>
      requestJson<RecyclableListing>('/api/recycling/listings', {
        method: 'POST',
        headers: authHeader(authToken),
        body: JSON.stringify(payload),
      }),

    submitOffer: (
      listingId: string,
      payload: {
        companyId?: string;
        companyName?: string;
        pricePerKg: number;
        pickupWindow: string;
        message: string;
      },
      authToken: string
    ) =>
      requestJson<RecyclableListing>(
        `/api/recycling/listings/${encodeURIComponent(listingId)}/offers`,
        {
          method: 'POST',
          headers: authHeader(authToken),
          body: JSON.stringify(payload),
        }
      ),

    acceptOffer: (listingId: string, offerId: string, authToken: string) =>
      requestJson<RecyclableListing>(`/api/recycling/listings/${encodeURIComponent(listingId)}`, {
        method: 'PATCH',
        headers: authHeader(authToken),
        body: JSON.stringify({ action: 'accept_offer', offerId }),
      }),

    markCollected: (listingId: string, authToken: string) =>
      requestJson<RecyclableListing>(`/api/recycling/listings/${encodeURIComponent(listingId)}`, {
        method: 'PATCH',
        headers: authHeader(authToken),
        body: JSON.stringify({ action: 'mark_collected' }),
      }),

    deleteListing: (listingId: string, authToken: string) =>
      requestJson<{ ok: boolean; id: string }>(
        `/api/recycling/listings/${encodeURIComponent(listingId)}`,
        {
          method: 'DELETE',
          headers: authHeader(authToken),
        }
      ),
  },

  searchAddress: (
    q: string,
    options?: { lat?: number; lng?: number; country?: string }
  ) => {
    const params = new URLSearchParams({ q });
    if (options?.lat !== undefined && Number.isFinite(options.lat)) {
      params.set('lat', String(options.lat));
    }
    if (options?.lng !== undefined && Number.isFinite(options.lng)) {
      params.set('lng', String(options.lng));
    }
    if (options?.country?.trim()) {
      params.set('country', options.country.trim());
    }
    return requestJson<GeocodeResult[]>(`/api/geocode/search?${params.toString()}`);
  },

  reverseGeocode: (lat: number, lng: number) =>
    requestJson<GeocodeResult>(`/api/geocode/reverse?lat=${lat}&lng=${lng}`),

  computeRoute: (
    fromLat: number,
    fromLng: number,
    toLat: number,
    toLng: number,
    profile: RouteProfile
  ) =>
    requestJson<RouteResult>(
      `/api/route?fromLat=${fromLat}&fromLng=${fromLng}&toLat=${toLat}&toLng=${toLng}&profile=${profile}`
    ),

  articles: {
    list: (authToken?: string | null) =>
      requestJson<CommunityArticle[]>('/api/articles', {
        headers: authHeader(authToken),
      }),

    create: (
      payload: {
        title: string;
        summary: string;
        topic: ArticleTopic;
        coverUrl?: string;
        body: string;
        keyTakeaways?: string[];
      },
      authToken: string
    ) =>
      requestJson<CommunityArticle>('/api/articles', {
        method: 'POST',
        headers: authHeader(authToken),
        body: JSON.stringify(payload),
      }),

    remove: (id: string, authToken: string) =>
      requestJson<{ ok: boolean; id: string }>(`/api/articles/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeader(authToken),
      }),
  },

  businessApplications: {
    getMine: (authToken: string) =>
      requestJson<{ application: BusinessApplication | null }>('/api/business-applications/me', {
        headers: authHeader(authToken),
      }),

    submit: (payload: BusinessApplicationPayload, authToken: string) =>
      requestJson<{ application: BusinessApplication }>('/api/business-applications', {
        method: 'POST',
        headers: authHeader(authToken),
        body: JSON.stringify(payload),
      }),

    updatePending: (payload: BusinessApplicationPayload, authToken: string) =>
      requestJson<{ application: BusinessApplication }>('/api/business-applications/me', {
        method: 'PATCH',
        headers: authHeader(authToken),
        body: JSON.stringify(payload),
      }),
  },
};

