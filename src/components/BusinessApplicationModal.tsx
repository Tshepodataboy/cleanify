import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  BusinessApplication,
  BusinessApplicationLocation,
  BusinessApplicationPayload,
  BusinessApplicationType,
  BusinessSetupType,
  GeocodeResult,
} from '../types';
import {
  BUSINESS_SETUP_OPTIONS,
  BUSINESS_TYPE_OPTIONS,
  getBusinessSetupLabel,
  getBusinessTypeLabel,
} from '../constants/nicheFocus';
import { api } from '../api/client';
import { getCityCenter } from '../utils/location';
import { LocationPinMap } from './LocationPinMap';

interface BusinessApplicationModalProps {
  isOpen: boolean;
  currentUser: AuthUser;
  existingApplication: BusinessApplication | null;
  onClose: () => void;
  onSubmitNew: (payload: BusinessApplicationPayload) => Promise<BusinessApplication>;
  onUpdatePending: (payload: BusinessApplicationPayload) => Promise<BusinessApplication>;
}

interface DraftState {
  step: 1 | 2;
  businessName: string;
  description: string;
  businessType: BusinessApplicationType | '';
  setup: BusinessSetupType | '';
  contactPerson: string;
  email: string;
  phone: string;
  addressQuery: string;
  location: BusinessApplicationLocation | null;
  agreed: boolean;
}

const DEFAULT_MAP_CENTER = { lat: -26.1972, lng: 28.034 };

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim().length <= 120;
}

function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  return trimmed.startsWith('+') && digits.length >= 7 && digits.length <= 15;
}

export function BusinessApplicationModal({
  isOpen,
  currentUser,
  existingApplication,
  onClose,
  onSubmitNew,
  onUpdatePending,
}: BusinessApplicationModalProps) {
  const isEditingPending = existingApplication?.status === 'pending';
  const isReapplyingAfterReject = existingApplication?.status === 'rejected';
  const draftStorageKey = `eco_clean_business_app_draft_${currentUser.id}`;

  const [step, setStep] = useState<1 | 2>(1);
  const [businessName, setBusinessName] = useState('');
  const [description, setDescription] = useState('');
  const [businessType, setBusinessType] = useState<BusinessApplicationType | ''>('');
  const [setup, setSetup] = useState<BusinessSetupType | ''>('');

  const [contactPerson, setContactPerson] = useState(currentUser.displayName || '');
  const [email, setEmail] = useState(currentUser.email || '');
  const [phone, setPhone] = useState('');
  const [addressQuery, setAddressQuery] = useState('');
  const [location, setLocation] = useState<BusinessApplicationLocation | null>(null);
  const [agreed, setAgreed] = useState(false);

  const [touchedStep1, setTouchedStep1] = useState<Record<string, boolean>>({});
  const [touchedStep2, setTouchedStep2] = useState<Record<string, boolean>>({});
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationHintError, setLocationHintError] = useState<string | null>(null);

  const [submittedRecord, setSubmittedRecord] = useState<BusinessApplication | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const initialMapView = useMemo(() => {
    const bySuburb = currentUser.suburb ? getCityCenter(currentUser.suburb) : null;
    if (bySuburb) return bySuburb;
    const byProvince = currentUser.stateProvince
      ? getCityCenter(currentUser.stateProvince)
      : null;
    if (byProvince) return byProvince;
    return { lat: DEFAULT_MAP_CENTER.lat, lng: DEFAULT_MAP_CENTER.lng, zoom: 5 };
  }, [currentUser.suburb, currentUser.stateProvince]);

  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: initialMapView.lat,
    lng: initialMapView.lng,
  });

  const addressInputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const skipNextAutocompleteRef = useRef(false);
  const latestSearchIdRef = useRef(0);
  const lastConfirmedAddressRef = useRef<string>('');
  const biasRef = useRef<{ lat: number; lng: number; country?: string }>({
    lat: initialMapView.lat,
    lng: initialMapView.lng,
    country: currentUser.country || undefined,
  });

  biasRef.current = {
    lat: location?.lat ?? mapCenter.lat ?? initialMapView.lat,
    lng: location?.lng ?? mapCenter.lng ?? initialMapView.lng,
    country: currentUser.country || undefined,
  };

  // Hydrate initial state when modal opens (supports Edit Pending, Re-apply, or saved local draft)
  useEffect(() => {
    if (!isOpen) {
      setHydrated(false);
      return;
    }

    setSubmittedRecord(null);
    setSubmitError(null);
    setServerFieldErrors({});
    setTouchedStep1({});
    setTouchedStep2({});
    setSearchResults([]);
    setLocationHintError(null);

    let savedDraft: Partial<DraftState> | null = null;
    try {
      const raw = window.localStorage.getItem(draftStorageKey);
      if (raw) {
        savedDraft = JSON.parse(raw) as Partial<DraftState>;
      }
    } catch {
      savedDraft = null;
    }

    if (isEditingPending && existingApplication) {
      setStep(savedDraft?.step === 2 ? 2 : 1);
      setBusinessName(savedDraft?.businessName ?? existingApplication.business_name);
      setDescription(savedDraft?.description ?? (existingApplication.description || ''));
      setBusinessType(savedDraft?.businessType ?? existingApplication.type);
      setSetup(savedDraft?.setup ?? existingApplication.setup);
      setContactPerson(
        savedDraft?.contactPerson ??
          existingApplication.contact_person ??
          currentUser.displayName ??
          ''
      );
      setEmail(savedDraft?.email ?? existingApplication.email ?? currentUser.email ?? '');
      setPhone(savedDraft?.phone ?? existingApplication.phone ?? '');
      setLocation(savedDraft?.location ?? existingApplication.location ?? null);
      setAddressQuery(
        savedDraft?.addressQuery ?? existingApplication.location?.address ?? ''
      );
      setAgreed(
        typeof savedDraft?.agreed === 'boolean'
          ? savedDraft.agreed
          : Boolean(existingApplication.agreed)
      );
    } else if (isReapplyingAfterReject && existingApplication && !savedDraft) {
      setStep(1);
      setBusinessName(existingApplication.business_name);
      setDescription(existingApplication.description || '');
      setBusinessType(existingApplication.type);
      setSetup(existingApplication.setup);
      setContactPerson(existingApplication.contact_person || currentUser.displayName || '');
      setEmail(existingApplication.email || currentUser.email || '');
      setPhone(existingApplication.phone || '');
      setLocation(existingApplication.location || null);
      setAddressQuery(existingApplication.location?.address || '');
      setAgreed(false);
    } else if (savedDraft) {
      setStep(savedDraft.step === 2 ? 2 : 1);
      setBusinessName(typeof savedDraft.businessName === 'string' ? savedDraft.businessName : '');
      setDescription(typeof savedDraft.description === 'string' ? savedDraft.description : '');
      setBusinessType(savedDraft.businessType || '');
      setSetup(savedDraft.setup || '');
      setContactPerson(
        typeof savedDraft.contactPerson === 'string' && savedDraft.contactPerson.trim()
          ? savedDraft.contactPerson
          : currentUser.displayName || ''
      );
      setEmail(
        typeof savedDraft.email === 'string' && savedDraft.email.trim()
          ? savedDraft.email
          : currentUser.email || ''
      );
      setPhone(typeof savedDraft.phone === 'string' ? savedDraft.phone : '');
      setLocation(savedDraft.location || null);
      setAddressQuery(typeof savedDraft.addressQuery === 'string' ? savedDraft.addressQuery : '');
      setAgreed(Boolean(savedDraft.agreed));
    } else {
      setStep(1);
      setBusinessName('');
      setDescription('');
      setBusinessType('');
      setSetup('');
      setContactPerson(currentUser.displayName || '');
      setEmail(currentUser.email || '');
      setPhone('');
      setLocation(null);
      setAddressQuery('');
      setAgreed(false);
    }

    const initialAddr =
      (isEditingPending && existingApplication
        ? savedDraft?.addressQuery ?? existingApplication.location?.address
        : isReapplyingAfterReject && existingApplication && !savedDraft
        ? existingApplication.location?.address
        : savedDraft?.addressQuery) || '';
    lastConfirmedAddressRef.current = initialAddr.trim();
    skipNextAutocompleteRef.current = Boolean(initialAddr.trim());
    setMapCenter({ lat: initialMapView.lat, lng: initialMapView.lng });

    setHydrated(true);
  }, [
    isOpen,
    isEditingPending,
    isReapplyingAfterReject,
    existingApplication,
    currentUser.displayName,
    currentUser.email,
    draftStorageKey,
  ]);

  // Persist draft progress automatically between steps and modal sessions
  useEffect(() => {
    if (!isOpen || !hydrated || submittedRecord) return;
    const draft: DraftState = {
      step,
      businessName,
      description,
      businessType,
      setup,
      contactPerson,
      email,
      phone,
      addressQuery,
      location,
      agreed,
    };
    try {
      window.localStorage.setItem(draftStorageKey, JSON.stringify(draft));
    } catch {
      // Ignore quota errors
    }
  }, [
    isOpen,
    hydrated,
    submittedRecord,
    draftStorageKey,
    step,
    businessName,
    description,
    businessType,
    setup,
    contactPerson,
    email,
    phone,
    addressQuery,
    location,
    agreed,
  ]);

  // Live debounced address autocomplete connected to the map
  useEffect(() => {
    if (!isOpen || step !== 2 || submittedRecord || !hydrated) return;

    const q = addressQuery.trim();
    if (skipNextAutocompleteRef.current) {
      skipNextAutocompleteRef.current = false;
      return;
    }

    if (q.length < 3 || q === lastConfirmedAddressRef.current) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const reqId = ++latestSearchIdRef.current;
    let cancelled = false;
    setSearching(true);
    setLocationHintError(null);

    const timer = window.setTimeout(async () => {
      try {
        const results = await api.searchAddress(q, biasRef.current);
        if (cancelled || reqId !== latestSearchIdRef.current) return;
        setSearchResults(results);
      } catch {
        if (!cancelled && reqId === latestSearchIdRef.current) {
          setSearchResults([]);
        }
      } finally {
        if (!cancelled && reqId === latestSearchIdRef.current) {
          setSearching(false);
        }
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, step, submittedRecord, hydrated, addressQuery]);

  // Dismiss suggestions dropdown when clicking outside the location search box
  useEffect(() => {
    if (searchResults.length === 0) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchResults([]);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [searchResults.length]);

  const step1Errors = useMemo(() => {
    const errs: Record<string, string> = {};
    const trimmedName = businessName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      errs.business_name = 'Enter a business name between 2 and 80 characters.';
    }
    if (description.trim().length > 150) {
      errs.description = 'Short description must be 150 characters or fewer.';
    }
    if (!businessType) {
      errs.type = 'Choose one business type.';
    }
    if (!setup) {
      errs.setup = 'Select how your business is set up.';
    }
    return errs;
  }, [businessName, description, businessType, setup]);

  const step2Errors = useMemo(() => {
    const errs: Record<string, string> = {};
    const trimmedContact = contactPerson.trim();
    if (trimmedContact.length < 2 || trimmedContact.length > 80) {
      errs.contact_person = 'Contact person must be between 2 and 80 characters.';
    }
    if (!isValidEmail(email)) {
      errs.email = 'Enter a valid email address.';
    }
    if (!isValidPhone(phone)) {
      errs.phone = 'Include a country code and valid digits (e.g. +27 82 123 4567).';
    }
    if (
      !location ||
      !location.address.trim() ||
      !Number.isFinite(location.lat) ||
      !Number.isFinite(location.lng)
    ) {
      errs.location = 'Drop a map pin, search an address, or use your current location.';
    }
    if (!agreed) {
      errs.agreed = 'Please tick the confirmation box to submit your application.';
    }
    return errs;
  }, [contactPerson, email, phone, location, agreed]);

  const isStep1Valid = Object.keys(step1Errors).length === 0;

  const applySelectedResult = useCallback(
    (item: GeocodeResult, keepResultsOpen = false) => {
      const nextLat = Number(item.lat.toFixed(6));
      const nextLng = Number(item.lng.toFixed(6));
      lastConfirmedAddressRef.current = item.displayName.trim();
      skipNextAutocompleteRef.current = true;
      setLocation({
        address: item.displayName,
        neighborhood: item.neighborhood,
        lat: nextLat,
        lng: nextLng,
      });
      setMapCenter({ lat: nextLat, lng: nextLng });
      setAddressQuery(item.displayName);
      if (!keepResultsOpen) {
        setSearchResults([]);
      }
      setLocationHintError(null);
      setTouchedStep2((prev) => ({ ...prev, location: true }));
      setServerFieldErrors((prev) => {
        const next = { ...prev };
        delete next.location;
        return next;
      });
    },
    []
  );

  const handlePinChange = useCallback(async (nextLat: number, nextLng: number) => {
    setLocationHintError(null);
    setSearchResults([]);
    setTouchedStep2((prev) => ({ ...prev, location: true }));
    setServerFieldErrors((prev) => {
      const next = { ...prev };
      delete next.location;
      return next;
    });
    const coordFallback = `${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`;
    setLocation((prev) => ({
      address: prev?.address || coordFallback,
      neighborhood: prev?.neighborhood,
      lat: nextLat,
      lng: nextLng,
    }));

    try {
      const rev = await api.reverseGeocode(nextLat, nextLng);
      const resolved = rev.displayName || coordFallback;
      lastConfirmedAddressRef.current = resolved.trim();
      skipNextAutocompleteRef.current = true;
      setLocation({
        address: resolved,
        neighborhood: rev.neighborhood,
        lat: nextLat,
        lng: nextLng,
      });
      setAddressQuery(resolved);
    } catch {
      lastConfirmedAddressRef.current = coordFallback;
      skipNextAutocompleteRef.current = true;
      setLocation({
        address: coordFallback,
        lat: nextLat,
        lng: nextLng,
      });
      setAddressQuery(coordFallback);
    }
  }, []);

  const handleMapCenterChange = useCallback((nextLat: number, nextLng: number) => {
    setMapCenter({ lat: nextLat, lng: nextLng });
  }, []);

  if (!isOpen) return null;

  const getFieldError = (
    stepNum: 1 | 2,
    field: string
  ): string | undefined => {
    if (serverFieldErrors[field]) return serverFieldErrors[field];
    if (stepNum === 1 && touchedStep1[field]) return step1Errors[field];
    if (stepNum === 2 && touchedStep2[field]) return step2Errors[field];
    return undefined;
  };

  const handleNextStep = () => {
    setTouchedStep1({
      business_name: true,
      description: true,
      type: true,
      setup: true,
    });
    if (!isStep1Valid) return;
    setStep(2);
  };

  const handleSearchAddress = async () => {
    const q = addressQuery.trim();
    if (q.length < 2) {
      setLocationHintError('Type at least 2 characters to search an address.');
      return;
    }
    const reqId = ++latestSearchIdRef.current;
    setSearching(true);
    setLocationHintError(null);
    try {
      const results = await api.searchAddress(q, biasRef.current);
      if (reqId !== latestSearchIdRef.current) return;
      if (results.length === 0) {
        setSearchResults([]);
        setLocationHintError(
          `No matching address found for "${q}". Add a suburb or city, or tap directly on the map below.`
        );
        return;
      }
      // Immediately pin the top match onto the map so Search is directly connected to the map
      const hasMultiple = results.length > 1;
      setSearchResults(hasMultiple ? results : []);
      applySelectedResult(results[0], hasMultiple);
    } catch {
      if (reqId === latestSearchIdRef.current) {
        setSearchResults([]);
        setLocationHintError('Unable to search address right now. Tap the map to pin instead.');
      }
    } finally {
      if (reqId === latestSearchIdRef.current) {
        setSearching(false);
      }
    }
  };

  const handleSelectSearchResult = (item: GeocodeResult) => {
    applySelectedResult(item, false);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationHintError('Location access is unavailable. Search an address or tap the map.');
      return;
    }
    setLocating(true);
    setLocationHintError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        await handlePinChange(nextLat, nextLng);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocationHintError('Unable to read GPS location. Search an address or drop a map pin.');
      },
      { timeout: 6000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setServerFieldErrors({});
    setTouchedStep2({
      contact_person: true,
      email: true,
      phone: true,
      location: true,
      agreed: true,
    });

    if (!isStep1Valid) {
      setTouchedStep1({
        business_name: true,
        description: true,
        type: true,
        setup: true,
      });
      setStep(1);
      return;
    }

    if (Object.keys(step2Errors).length > 0 || !businessType || !setup || !location) {
      return;
    }

    const payload: BusinessApplicationPayload = {
      business_name: businessName.trim(),
      description: description.trim(),
      type: businessType,
      setup,
      contact_person: contactPerson.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      location: {
        address: location.address.trim(),
        ...(location.neighborhood ? { neighborhood: location.neighborhood.trim() } : {}),
        lat: location.lat,
        lng: location.lng,
      },
      agreed: true,
    };

    setSubmitting(true);
    try {
      const saved = isEditingPending
        ? await onUpdatePending(payload)
        : await onSubmitNew(payload);
      try {
        window.localStorage.removeItem(draftStorageKey);
      } catch {
        // Ignore storage errors
      }
      setSubmittedRecord(saved);
    } catch (err) {
      const typedErr = err as Error & { fieldErrors?: Record<string, string> };
      if (typedErr?.fieldErrors) {
        setServerFieldErrors(typedErr.fieldErrors);
      }
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit business application.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const progressPercent = submittedRecord ? 100 : step === 1 ? 50 : 100;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111512]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="business-app-heading"
    >
      <div className="bg-white border border-[#DCE7CE] rounded-t-[32px] sm:rounded-[32px] shadow-2xl w-full max-w-2xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header + Progress Bar */}
        <div className="px-5 sm:px-6 pt-4 pb-4 border-b border-[#DCE7CE] bg-[#F4F8EE] space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="business-app-heading"
                className="font-display text-lg sm:text-xl font-bold text-[#111512]"
              >
                {submittedRecord
                  ? 'Application received'
                  : isEditingPending
                  ? 'Edit business application'
                  : 'Register as a business'}
              </h2>
              {!submittedRecord && (
                <p className="text-xs font-semibold text-[#28643E] mt-0.5 tabular-nums">
                  {step === 1
                    ? 'Step 1 of 2: Your business'
                    : 'Step 2 of 2: Contact'}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-9 h-9 rounded-full bg-white/80 hover:bg-white text-[#5E6B5C] hover:text-[#111512] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {!submittedRecord && (
            <div
              className="w-full h-2 rounded-full bg-[#DCE7CE] overflow-hidden"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={2}
              aria-valuenow={step}
              aria-label={step === 1 ? 'Step 1 of 2: Your business' : 'Step 2 of 2: Contact'}
            >
              <div
                className="h-full bg-[#28643E] rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}
        </div>

        {/* Confirmation Screen */}
        {submittedRecord ? (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-[#28643E]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="font-display text-xl font-bold text-[#111512]">
                  Application received. Status: Pending
                </h3>
                <p className="text-sm text-[#435141] leading-relaxed">
                  An Eco&amp;Clean admin will review your details. You remain a community member
                  until approved, and you can edit your pending application anytime from your
                  profile.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#DCE7CE] bg-[#FBFDF8] p-4 sm:p-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#5E6B5C]">Status</span>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309]">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pending</span>
                </span>
              </div>
              <div className="pt-2.5 border-t border-[#E6EEDF] flex items-center justify-between gap-3">
                <span className="text-xs text-[#5E6B5C]">Business name</span>
                <span className="font-semibold text-[#111512] text-right">
                  {submittedRecord.business_name}
                </span>
              </div>
              <div className="pt-2.5 border-t border-[#E6EEDF] flex items-center justify-between gap-3">
                <span className="text-xs text-[#5E6B5C]">Business type</span>
                <span className="font-medium text-[#111512] text-right">
                  {getBusinessTypeLabel(submittedRecord.type)}
                </span>
              </div>
              <div className="pt-2.5 border-t border-[#E6EEDF] flex items-center justify-between gap-3">
                <span className="text-xs text-[#5E6B5C]">Setup</span>
                <span className="font-medium text-[#111512] text-right">
                  {getBusinessSetupLabel(submittedRecord.setup)}
                </span>
              </div>
              <div className="pt-2.5 border-t border-[#E6EEDF] flex items-start justify-between gap-3">
                <span className="text-xs text-[#5E6B5C] shrink-0">Location</span>
                <span className="font-medium text-[#111512] text-right">
                  {submittedRecord.location.address}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-11 px-6 rounded-full bg-[#111512] hover:bg-[#232A25] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Back to Profile
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto flex flex-col">
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              {submitError && (
                <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                  {submitError}
                </div>
              )}

              {step === 1 ? (
                <div className="space-y-5">
                  {/* Business name */}
                  <div>
                    <label
                      htmlFor="bapp-business-name"
                      className="block text-xs font-semibold text-[#111512] mb-1.5"
                    >
                      Business name <span className="text-[#D96D20]">*</span>
                    </label>
                    <input
                      id="bapp-business-name"
                      type="text"
                      maxLength={80}
                      value={businessName}
                      onChange={(e) => {
                        setBusinessName(e.target.value);
                        setTouchedStep1((prev) => ({ ...prev, business_name: true }));
                      }}
                      onBlur={() =>
                        setTouchedStep1((prev) => ({ ...prev, business_name: true }))
                      }
                      placeholder="e.g., GreenLoop Community Recovery"
                      className="w-full min-h-11 px-4 text-sm bg-[#FBFDF8] border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:bg-white focus:border-[#28643E]"
                    />
                    {getFieldError(1, 'business_name') && (
                      <p className="mt-1.5 text-xs text-red-700 font-medium">
                        {getFieldError(1, 'business_name')}
                      </p>
                    )}
                  </div>

                  {/* Short description */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="bapp-description"
                        className="text-xs font-semibold text-[#111512]"
                      >
                        Short description <span className="text-[#5E6B5C] font-normal">(optional)</span>
                      </label>
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          description.length > 150 ? 'text-red-700 font-semibold' : 'text-[#5E6B5C]'
                        }`}
                      >
                        {description.length}/150
                      </span>
                    </div>
                    <textarea
                      id="bapp-description"
                      rows={3}
                      maxLength={150}
                      value={description}
                      onChange={(e) => {
                        setDescription(e.target.value);
                        setTouchedStep1((prev) => ({ ...prev, description: true }));
                      }}
                      placeholder="Briefly describe what your business does in the community..."
                      className="w-full px-4 py-2.5 text-sm bg-[#FBFDF8] border border-[#C8D7B2] rounded-2xl text-[#111512] focus:outline-none focus:bg-white focus:border-[#28643E] resize-none"
                    />
                    {getFieldError(1, 'description') && (
                      <p className="mt-1.5 text-xs text-red-700 font-medium">
                        {getFieldError(1, 'description')}
                      </p>
                    )}
                  </div>

                  {/* Business type (6 selectable cards) */}
                  <div>
                    <p className="text-xs font-semibold text-[#111512] mb-2">
                      Business type <span className="text-[#D96D20]">*</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {BUSINESS_TYPE_OPTIONS.map((opt) => {
                        const selected = businessType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setBusinessType(opt.id);
                              setTouchedStep1((prev) => ({ ...prev, type: true }));
                              setServerFieldErrors((prev) => {
                                const next = { ...prev };
                                delete next.type;
                                return next;
                              });
                            }}
                            aria-pressed={selected}
                            className={`min-h-[68px] p-3.5 rounded-2xl border text-left transition-colors cursor-pointer flex items-start justify-between gap-2.5 ${
                              selected
                                ? 'bg-[#F4F8EE] border-[#28643E] ring-1 ring-[#28643E]'
                                : 'bg-white border-[#DCE7CE] hover:border-[#A9C689]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#111512]">
                                {opt.title}
                              </p>
                              <p className="text-xs text-[#5E6B5C] mt-0.5 leading-snug">
                                {opt.description}
                              </p>
                            </div>
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                selected
                                  ? 'bg-[#28643E] border-[#28643E] text-white'
                                  : 'border-[#C8D7B2] bg-white'
                              }`}
                            >
                              {selected && <Check className="w-3 h-3" strokeWidth={3} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {getFieldError(1, 'type') && (
                      <p className="mt-1.5 text-xs text-red-700 font-medium">
                        {getFieldError(1, 'type')}
                      </p>
                    )}
                  </div>

                  {/* How are you set up? */}
                  <div>
                    <p className="text-xs font-semibold text-[#111512] mb-2">
                      How are you set up? <span className="text-[#D96D20]">*</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {BUSINESS_SETUP_OPTIONS.map((opt) => {
                        const selected = setup === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setSetup(opt.id);
                              setTouchedStep1((prev) => ({ ...prev, setup: true }));
                              setServerFieldErrors((prev) => {
                                const next = { ...prev };
                                delete next.setup;
                                return next;
                              });
                            }}
                            aria-pressed={selected}
                            className={`min-h-11 px-3.5 py-2.5 rounded-2xl border text-left text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                              selected
                                ? 'bg-[#F4F8EE] border-[#28643E] text-[#111512] ring-1 ring-[#28643E]'
                                : 'bg-white border-[#DCE7CE] text-[#435141] hover:border-[#A9C689]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            <span
                              aria-hidden="true"
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                selected
                                  ? 'bg-[#28643E] border-[#28643E] text-white'
                                  : 'border-[#C8D7B2] bg-white'
                              }`}
                            >
                              {selected && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {getFieldError(1, 'setup') && (
                      <p className="mt-1.5 text-xs text-red-700 font-medium">
                        {getFieldError(1, 'setup')}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Contact person */}
                    <div>
                      <label
                        htmlFor="bapp-contact-person"
                        className="block text-xs font-semibold text-[#111512] mb-1.5"
                      >
                        Contact person <span className="text-[#D96D20]">*</span>
                      </label>
                      <input
                        id="bapp-contact-person"
                        type="text"
                        maxLength={80}
                        value={contactPerson}
                        onChange={(e) => {
                          setContactPerson(e.target.value);
                          setTouchedStep2((prev) => ({ ...prev, contact_person: true }));
                        }}
                        onBlur={() =>
                          setTouchedStep2((prev) => ({ ...prev, contact_person: true }))
                        }
                        placeholder="Full name"
                        className="w-full min-h-11 px-4 text-sm bg-[#FBFDF8] border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:bg-white focus:border-[#28643E]"
                      />
                      {getFieldError(2, 'contact_person') && (
                        <p className="mt-1.5 text-xs text-red-700 font-medium">
                          {getFieldError(2, 'contact_person')}
                        </p>
                      )}
                    </div>

                    {/* Email */}
                    <div>
                      <label
                        htmlFor="bapp-email"
                        className="block text-xs font-semibold text-[#111512] mb-1.5"
                      >
                        Email <span className="text-[#D96D20]">*</span>
                      </label>
                      <input
                        id="bapp-email"
                        type="email"
                        maxLength={120}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setTouchedStep2((prev) => ({ ...prev, email: true }));
                        }}
                        onBlur={() => setTouchedStep2((prev) => ({ ...prev, email: true }))}
                        placeholder="name@example.com"
                        className="w-full min-h-11 px-4 text-sm bg-[#FBFDF8] border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:bg-white focus:border-[#28643E]"
                      />
                      {getFieldError(2, 'email') && (
                        <p className="mt-1.5 text-xs text-red-700 font-medium">
                          {getFieldError(2, 'email')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Phone or WhatsApp */}
                  <div>
                    <label
                      htmlFor="bapp-phone"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      Phone or WhatsApp <span className="text-[#D96D20]">*</span>
                    </label>
                    <p className="text-[11px] text-[#5E6B5C] mb-1.5">
                      Include country code (e.g. +27 82 123 4567). Shown only to approved members.
                    </p>
                    <input
                      id="bapp-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setTouchedStep2((prev) => ({ ...prev, phone: true }));
                      }}
                      onBlur={() => setTouchedStep2((prev) => ({ ...prev, phone: true }))}
                      placeholder="+27 82 123 4567"
                      className="w-full min-h-11 px-4 text-sm bg-[#FBFDF8] border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:bg-white focus:border-[#28643E]"
                    />
                    {getFieldError(2, 'phone') && (
                      <p className="mt-1.5 text-xs text-red-700 font-medium">
                        {getFieldError(2, 'phone')}
                      </p>
                    )}
                  </div>

                  {/* Location: map pin or address search + Use my current location */}
                  <div ref={searchContainerRef} className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="bapp-address-search"
                        className="text-xs font-semibold text-[#111512]"
                      >
                        Location <span className="text-[#D96D20]">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleUseCurrentLocation}
                        disabled={locating}
                        className="min-h-10 px-3.5 py-1.5 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <LocateFixed className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                        <span>{locating ? 'Locating...' : 'Use my current location'}</span>
                      </button>
                    </div>

                    <div className="flex gap-2">
                      <div className="relative flex-1 min-w-0">
                        {searching ? (
                          <Loader2
                            className="w-4 h-4 text-[#28643E] animate-spin absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
                            aria-hidden="true"
                          />
                        ) : (
                          <Search
                            className="w-4 h-4 text-[#5E6B5C] absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
                            aria-hidden="true"
                          />
                        )}
                        <input
                          ref={addressInputRef}
                          id="bapp-address-search"
                          type="text"
                          value={addressQuery}
                          onChange={(e) => {
                            lastConfirmedAddressRef.current = '';
                            setAddressQuery(e.target.value);
                            setLocationHintError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSearchAddress();
                            } else if (e.key === 'Escape') {
                              setSearchResults([]);
                            }
                          }}
                          placeholder="Search street address, suburb, or city..."
                          autoComplete="off"
                          className="w-full min-h-11 pl-10 pr-10 text-sm bg-[#FBFDF8] border border-[#C8D7B2] rounded-full text-[#111512] focus:outline-none focus:bg-white focus:border-[#28643E]"
                        />
                        {addressQuery.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              lastConfirmedAddressRef.current = '';
                              setAddressQuery('');
                              setSearchResults([]);
                              setLocationHintError(null);
                              addressInputRef.current?.focus();
                            }}
                            aria-label="Clear address search"
                            className="w-8 h-8 rounded-full text-[#5E6B5C] hover:text-[#111512] hover:bg-[#EAF3DD] absolute right-1.5 top-1/2 -translate-y-1/2 z-10 flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleSearchAddress}
                        disabled={searching}
                        className="min-h-11 px-4 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer shrink-0 disabled:opacity-60 whitespace-nowrap"
                      >
                        {searching ? 'Searching...' : 'Search'}
                      </button>
                    </div>

                    {searchResults.length > 0 && (
                      <div
                        role="listbox"
                        aria-label="Matching addresses"
                        className="border border-[#C8D7B2] rounded-2xl divide-y divide-[#E6EEDF] max-h-48 overflow-y-auto bg-white shadow-sm"
                      >
                        {searchResults.map((item, idx) => {
                          const isPinnedMatch =
                            Boolean(location) &&
                            Math.abs((location?.lat ?? 0) - item.lat) < 0.0002 &&
                            Math.abs((location?.lng ?? 0) - item.lng) < 0.0002;
                          return (
                            <button
                              key={`${item.lat}-${item.lng}-${idx}`}
                              type="button"
                              onClick={() => handleSelectSearchResult(item)}
                              className={`w-full min-h-11 px-3.5 py-2.5 text-left flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                                isPinnedMatch
                                  ? 'bg-[#EAF4DF] text-[#111512]'
                                  : 'hover:bg-[#F4F8EE] text-[#111512]'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <MapPin
                                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                                    isPinnedMatch ? 'text-[#28643E]' : 'text-[#5E6B5C]'
                                  }`}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#111512] leading-snug">
                                    {item.displayName}
                                  </p>
                                  {item.neighborhood && (
                                    <p className="text-[11px] text-[#5E6B5C] truncate">
                                      {item.neighborhood}
                                    </p>
                                  )}
                                </div>
                              </div>
                              {isPinnedMatch && (
                                <span className="text-[11px] font-semibold text-[#28643E] shrink-0 pt-0.5">
                                  Pinned
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <LocationPinMap
                      lat={location?.lat ?? initialMapView.lat}
                      lng={location?.lng ?? initialMapView.lng}
                      hasPin={Boolean(location)}
                      initialZoom={initialMapView.zoom}
                      pinZoom={16}
                      onPinChange={handlePinChange}
                      onCenterChange={handleMapCenterChange}
                    />

                    {location ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#28643E] font-medium">
                        <p className="flex items-center gap-1.5 min-w-0">
                          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{location.address}</span>
                        </p>
                        <span className="text-[11px] text-[#5E6B5C] font-mono tabular-nums shrink-0">
                          {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                        </span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#5E6B5C]">
                        Type an address to see live suggestions or tap directly on the map to drop a pin.
                      </p>
                    )}

                    {(locationHintError || getFieldError(2, 'location')) && (
                      <p className="text-xs text-red-700 font-medium">
                        {locationHintError || getFieldError(2, 'location')}
                      </p>
                    )}
                  </div>

                  {/* Agreement checkbox */}
                  <div>
                    <label
                      htmlFor="bapp-agreed"
                      className={`p-3.5 rounded-2xl border flex items-start gap-3 cursor-pointer transition-colors select-none ${
                        agreed
                          ? 'bg-[#EAF4DF] border-[#28643E]'
                          : 'bg-[#F4F8EE] border-[#DCE7CE] hover:border-[#A9C689]'
                      }`}
                    >
                      <input
                        id="bapp-agreed"
                        type="checkbox"
                        checked={agreed}
                        onChange={(e) => {
                          setAgreed(e.target.checked);
                          setTouchedStep2((prev) => ({ ...prev, agreed: true }));
                        }}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-[18px] h-[18px] mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          agreed
                            ? 'bg-[#28643E] border-[#28643E] text-white'
                            : 'bg-white border-[#9BB589]'
                        }`}
                      >
                        {agreed && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span className="text-xs font-semibold text-[#111512] leading-snug">
                        I confirm the information is correct and agree to the community rules
                      </span>
                    </label>
                    {getFieldError(2, 'agreed') && (
                      <p className="mt-1.5 text-xs text-red-700 font-medium">
                        {getFieldError(2, 'agreed')}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div className="px-5 sm:px-6 py-3.5 border-t border-[#DCE7CE] bg-[#FBFDF8] flex items-center justify-between gap-3 shrink-0">
              {step === 1 ? (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-11 px-4 text-xs sm:text-sm font-medium text-[#5E6B5C] hover:text-[#111512] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!isStep1Valid}
                    onClick={handleNextStep}
                    className="min-h-11 px-6 rounded-full bg-[#111512] hover:bg-[#232A25] disabled:bg-[#C8D7B2] disabled:text-[#5E6B5C] disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-11 px-4 rounded-full bg-white hover:bg-[#F4F8EE] border border-[#C8D7B2] text-xs sm:text-sm font-semibold text-[#111512] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                  <button
                    type="submit"
                    disabled={!agreed || submitting}
                    className="min-h-11 px-6 rounded-full bg-[#28643E] hover:bg-[#1F5132] disabled:bg-[#C8D7B2] disabled:text-[#5E6B5C] disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Submitting...'
                      : isEditingPending
                      ? 'Save application'
                      : 'Submit application'}
                  </button>
                </>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
