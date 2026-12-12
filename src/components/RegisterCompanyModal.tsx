import { useEffect, useState } from 'react';
import { LocateFixed, MapPin, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  BusinessApplication,
  GeocodeResult,
  NicheCategoryId,
  RecycleMaterial,
  RecyclingMaterialRate,
} from '../types';
import {
  NICHE_FOCUS_CATEGORIES,
  mapBusinessTypeToNicheCategory,
} from '../constants/nicheFocus';
import { api } from '../api/client';

const MATERIALS: RecycleMaterial[] = [
  'PET Plastics',
  'Aluminum Cans',
  'Cardboard & Paper',
  'Glass Bottles',
  'Scrap Metal',
  'E-Waste',
];

interface RegisterCompanyModalProps {
  isOpen: boolean;
  defaultName?: string;
  defaultCategory?: NicheCategoryId;
  initialApplication?: BusinessApplication | null;
  onClose: () => void;
  onCreateCompany: (payload: {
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
    roleCategory: NicheCategoryId;
  }) => Promise<void>;
}

export function RegisterCompanyModal({
  isOpen,
  defaultName = '',
  defaultCategory = 'sorters_recyclers',
  initialApplication = null,
  onClose,
  onCreateCompany,
}: RegisterCompanyModalProps) {
  const [name, setName] = useState(defaultName);
  const [roleCategory, setRoleCategory] = useState<NicheCategoryId>(defaultCategory);
  const [description, setDescription] = useState('');
  const [addressQuery, setAddressQuery] = useState('');
  const [address, setAddress] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [lat, setLat] = useState(-26.1972);
  const [lng, setLng] = useState(27.9718);
  const [locationChosen, setLocationChosen] = useState(false);
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [dropoffAvailable, setDropoffAvailable] = useState(true);
  const [minPickupKg, setMinPickupKg] = useState('15');
  const [operatingHours, setOperatingHours] = useState('Mon–Sat · 08:00 – 17:00');
  const [contactPhone, setContactPhone] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [rates, setRates] = useState<RecyclingMaterialRate[]>([
    { material: 'PET Plastics', pricePerKg: 0.45, minKg: 5 },
    { material: 'Aluminum Cans', pricePerKg: 1.35, minKg: 2 },
  ]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialApplication) {
      setName(initialApplication.business_name);
      setDescription(initialApplication.description || '');
      setRoleCategory(mapBusinessTypeToNicheCategory(initialApplication.type));
      setAddress(initialApplication.location.address);
      setAddressQuery(initialApplication.location.address);
      setNeighborhood(
        initialApplication.location.neighborhood ||
          initialApplication.location.address.split(',')[0]?.trim() ||
          'Local Depot'
      );
      setLat(initialApplication.location.lat);
      setLng(initialApplication.location.lng);
      setLocationChosen(true);
      setContactPhone(initialApplication.phone || '');
    } else {
      setRoleCategory(defaultCategory || 'sorters_recyclers');
    }
  }, [isOpen, defaultCategory, initialApplication]);
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSearchAddress = async () => {
    if (addressQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const results = await api.searchAddress(addressQuery.trim());
      setSearchResults(results);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is unavailable. Search your depot street or city below.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        setLat(nextLat);
        setLng(nextLng);
        setLocationChosen(true);
        try {
          const rev = await api.reverseGeocode(nextLat, nextLng);
          setAddress(rev.displayName);
          setNeighborhood(rev.neighborhood);
        } catch {
          setAddress(`${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`);
        }
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError('Unable to read GPS location. Search your facility address instead.');
      },
      { timeout: 6000 }
    );
  };

  const handleAddRateRow = () => {
    const unused = MATERIALS.find((m) => !rates.some((r) => r.material === m)) || 'Cardboard & Paper';
    setRates((prev) => [...prev, { material: unused, pricePerKg: 0.25, minKg: 5 }]);
  };

  const handleUpdateRate = (
    idx: number,
    patch: Partial<RecyclingMaterialRate>
  ) => {
    setRates((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleRemoveRate = (idx: number) => {
    setRates((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Please enter your recycling company name.');
      return;
    }

    const validRates = rates.filter((r) => r.pricePerKg > 0 && r.minKg >= 1);
    if (validRates.length === 0) {
      setError('Add at least one valid material buy-back rate.');
      return;
    }

    let resolvedLat = lat;
    let resolvedLng = lng;
    let resolvedAddress = address.trim();
    let resolvedNeighborhood = neighborhood.trim();

    if (!locationChosen && addressQuery.trim().length >= 2) {
      try {
        const matches = await api.searchAddress(addressQuery.trim());
        if (matches.length > 0) {
          resolvedLat = matches[0].lat;
          resolvedLng = matches[0].lng;
          resolvedAddress = matches[0].displayName;
          resolvedNeighborhood = matches[0].neighborhood;
        }
      } catch {
        // Keep current coords
      }
    } else if (!locationChosen && !resolvedAddress) {
      setError('Please set your facility address via Find or My GPS.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateCompany({
        name: name.trim(),
        description: description.trim(),
        address: resolvedAddress || `${resolvedLat.toFixed(4)}, ${resolvedLng.toFixed(4)}`,
        neighborhood: resolvedNeighborhood || 'Local Depot',
        lat: resolvedLat,
        lng: resolvedLng,
        pickupAvailable,
        dropoffAvailable,
        minPickupKg: Math.max(1, Number(minPickupKg) || 15),
        operatingHours: operatingHours.trim() || 'Mon–Sat · 08:00 – 17:00',
        contactPhone: contactPhone.trim() || undefined,
        currency,
        rates: validRates,
        roleCategory,
      });
      setName('');
      setDescription('');
      setAddressQuery('');
      setLocationChosen(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register recycling company.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111512]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-company-heading"
    >
      <div className="bg-white border border-[#DCE7CE] rounded-t-[32px] sm:rounded-[32px] shadow-2xl w-full max-w-xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCE7CE] bg-[#F4F8EE] flex items-center justify-between gap-4">
          <div>
            <h2
              id="register-company-heading"
              className="font-display text-lg font-bold text-[#111512]"
            >
              {initialApplication?.status === 'approved' ? (
                <>
                  Complete your <span className="text-[#4E8C56]">business profile</span>
                </>
              ) : (
                <>
                  Business <span className="text-[#4E8C56]">Profile</span>
                </>
              )}
            </h2>
            <p className="text-xs text-[#5E6B5C] mt-0.5">
              Add service logistics and buy-back rates to host cleanup jobs and appear on the map.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-[#5E6B5C] hover:text-[#111512] hover:bg-white rounded-full cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 font-medium">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="comp-name" className="block text-xs font-semibold text-[#111512] mb-1">
              Business / Depot Name
            </label>
            <input
              id="comp-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., GreenCycle Buy-Back & Recovery"
              className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
            />
          </div>

          <div>
            <label htmlFor="comp-type" className="block text-xs font-semibold text-[#111512] mb-1">
              Operator Type
            </label>
            <select
              id="comp-type"
              value={roleCategory}
              onChange={(e) => setRoleCategory(e.target.value as NicheCategoryId)}
              className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
            >
              {NICHE_FOCUS_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#111512]">Depot Address</label>
              <button
                type="button"
                onClick={handleUseGPS}
                disabled={locating}
                className="flex items-center gap-1 px-3 py-1 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                <span>{locating ? 'Locating...' : 'My GPS'}</span>
              </button>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[#5E6B5C] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={addressQuery}
                  onChange={(e) => setAddressQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSearchAddress();
                    }
                  }}
                  placeholder="Search depot street, industrial park, or city..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
                />
              </div>
              <button
                type="button"
                onClick={handleSearchAddress}
                disabled={searching}
                className="px-4 py-2 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer shrink-0"
              >
                {searching ? '...' : 'Find'}
              </button>
            </div>

            {searchResults.length > 0 && (
              <div className="border border-[#DCE7CE] rounded-2xl divide-y divide-[#E6EEDF] max-h-32 overflow-y-auto bg-white">
                {searchResults.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setLat(item.lat);
                      setLng(item.lng);
                      setAddress(item.displayName);
                      setNeighborhood(item.neighborhood);
                      setLocationChosen(true);
                      setSearchResults([]);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-[#111512] hover:bg-[#F4F8EE] cursor-pointer"
                  >
                    {item.displayName}
                  </button>
                ))}
              </div>
            )}

            {(address || locationChosen) && (
              <p className="text-xs text-[#28643E] flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{address || neighborhood}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="comp-currency" className="block text-xs font-semibold text-[#111512] mb-1">
                Payout Currency
              </label>
              <select
                id="comp-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              >
                <option value="USD">USD</option>
                <option value="ZAR">ZAR</option>
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
                <option value="AUD">AUD</option>
                <option value="KES">KES</option>
              </select>
            </div>

            <div>
              <label htmlFor="comp-minkg" className="block text-xs font-semibold text-[#111512] mb-1">
                Min Pickup (kg)
              </label>
              <input
                id="comp-minkg"
                type="number"
                min="1"
                value={minPickupKg}
                onChange={(e) => setMinPickupKg(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>

            <div>
              <label htmlFor="comp-phone" className="block text-xs font-semibold text-[#111512] mb-1">
                Phone (optional)
              </label>
              <input
                id="comp-phone"
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+1 415..."
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="comp-hours" className="block text-xs font-semibold text-[#111512] mb-1">
                Operating Hours
              </label>
              <input
                id="comp-hours"
                type="text"
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>

            <div className="flex items-end gap-3 pb-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#111512] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickupAvailable}
                  onChange={(e) => setPickupAvailable(e.target.checked)}
                  className="accent-[#28643E] w-4 h-4"
                />
                <span>Home Pickup</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#111512] cursor-pointer">
                <input
                  type="checkbox"
                  checked={dropoffAvailable}
                  onChange={(e) => setDropoffAvailable(e.target.checked)}
                  className="accent-[#28643E] w-4 h-4"
                />
                <span>Depot Drop-Off</span>
              </label>
            </div>
          </div>

          {/* Live Buy-Back Rates */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#111512]">
                Published Buy-Back Rates ({currency}/kg)
              </span>
              <button
                type="button"
                onClick={handleAddRateRow}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Material</span>
              </button>
            </div>

            <div className="space-y-2">
              {rates.map((rate, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center"
                >
                  <select
                    value={rate.material}
                    onChange={(e) =>
                      handleUpdateRate(idx, { material: e.target.value as RecycleMaterial })
                    }
                    className="col-span-6 px-3 py-2 text-xs bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
                  >
                    {MATERIALS.map((mat) => (
                      <option key={mat} value={mat}>
                        {mat}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={rate.pricePerKg}
                    onChange={(e) =>
                      handleUpdateRate(idx, { pricePerKg: Number(e.target.value) || 0 })
                    }
                    aria-label="Rate per kg"
                    placeholder="Price/kg"
                    className="col-span-3 px-3 py-2 text-xs font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
                  />
                  <input
                    type="number"
                    min="1"
                    value={rate.minKg}
                    onChange={(e) =>
                      handleUpdateRate(idx, { minKg: Math.max(1, Number(e.target.value) || 1) })
                    }
                    aria-label="Minimum kg"
                    title="Minimum kg"
                    className="col-span-2 px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveRate(idx)}
                    disabled={rates.length === 1}
                    aria-label="Remove material row"
                    className="col-span-1 p-1.5 text-[#5E6B5C] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="comp-desc" className="block text-xs font-semibold text-[#111512] mb-1">
              Services & Sorting Requirements
            </label>
            <textarea
              id="comp-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain weigh-and-pay payout method, truck collection days, or sorting rules..."
              className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-2xl focus:outline-none focus:border-[#28643E] resize-none"
            />
          </div>

          <div className="pt-3 border-t border-[#DCE7CE] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#5E6B5C] hover:text-[#111512] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#111512] hover:bg-[#232A25] disabled:opacity-60 rounded-full transition-colors cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish Company'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
