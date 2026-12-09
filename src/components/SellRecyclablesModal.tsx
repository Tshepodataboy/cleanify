import { useEffect, useState } from 'react';
import { Camera, LocateFixed, MapPin, Search, X } from 'lucide-react';
import type {
  AuthUser,
  GeocodeResult,
  RecycleMaterial,
  RecyclingCompany,
} from '../types';
import { api } from '../api/client';
import { compressImageFile } from '../utils/imageCompress';

const MATERIALS: RecycleMaterial[] = [
  'PET Plastics',
  'Aluminum Cans',
  'Cardboard & Paper',
  'Glass Bottles',
  'Scrap Metal',
  'E-Waste',
];

interface SellRecyclablesModalProps {
  isOpen: boolean;
  currentUser: AuthUser | null;
  companies: RecyclingCompany[];
  preselectedCompany: RecyclingCompany | null;
  onClose: () => void;
  onSubmitListing: (payload: {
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
  }) => Promise<void>;
}

export function SellRecyclablesModal({
  isOpen,
  companies,
  preselectedCompany,
  onClose,
  onSubmitListing,
}: SellRecyclablesModalProps) {
  const [targetCompanyId, setTargetCompanyId] = useState<string>('');
  const [material, setMaterial] = useState<RecycleMaterial>('PET Plastics');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [weightKg, setWeightKg] = useState('18');
  const [askingPricePerKg, setAskingPricePerKg] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [pickupPreference, setPickupPreference] = useState<
    'pickup_requested' | 'can_drop_off' | 'either'
  >('pickup_requested');
  const [addressQuery, setAddressQuery] = useState('');
  const [address, setAddress] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [lat, setLat] = useState(-26.1561);
  const [lng, setLng] = useState(28.0052);
  const [locationChosen, setLocationChosen] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (preselectedCompany) {
      setTargetCompanyId(preselectedCompany.id);
      setCurrency(preselectedCompany.currency || 'USD');
      const firstRate = preselectedCompany.rates[0];
      if (firstRate) {
        setMaterial(firstRate.material);
        setAskingPricePerKg(String(firstRate.pricePerKg));
      }
      setPickupPreference(
        preselectedCompany.pickupAvailable ? 'pickup_requested' : 'can_drop_off'
      );
    } else {
      setTargetCompanyId('');
    }
  }, [isOpen, preselectedCompany]);

  if (!isOpen) return null;

  const selectedCompany = companies.find((c) => c.id === targetCompanyId) || null;
  const matchedCompanyRate = selectedCompany?.rates.find((r) => r.material === material);
  const parsedWeight = Number(weightKg) || 0;
  const parsedPrice = Number(askingPricePerKg) || matchedCompanyRate?.pricePerKg || 0;
  const estimatedPayout =
    parsedWeight > 0 && parsedPrice > 0 ? (parsedWeight * parsedPrice).toFixed(2) : null;

  const handleSelectCompany = (id: string) => {
    setTargetCompanyId(id);
    const company = companies.find((c) => c.id === id);
    if (company) {
      setCurrency(company.currency || 'USD');
      const rate = company.rates.find((r) => r.material === material) || company.rates[0];
      if (rate) {
        setMaterial(rate.material);
        setAskingPricePerKg(String(rate.pricePerKg));
      }
    }
  };

  const handleMaterialChange = (nextMat: RecycleMaterial) => {
    setMaterial(nextMat);
    if (selectedCompany) {
      const rate = selectedCompany.rates.find((r) => r.material === nextMat);
      if (rate) setAskingPricePerKg(String(rate.pricePerKg));
    }
  };

  const handlePhotoChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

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
      setError('Geolocation is unavailable in this browser. Search your address below.');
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
        setError('Unable to read GPS location. Search your street or neighborhood instead.');
      },
      { timeout: 6000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const weight = Number(weightKg);
    if (!Number.isFinite(weight) || weight < 1) {
      setError('Please enter an estimated weight of at least 1 kg.');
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
        // Keep current fallback if geocode unavailable
      }
    } else if (!locationChosen && !resolvedAddress) {
      setError('Please enter your address or click My GPS so recycling buyers know your area.');
      return;
    }

    const finalTitle =
      title.trim() || `${weight} kg Sorted ${material}`;

    setSubmitting(true);
    try {
      await onSubmitListing({
        title: finalTitle,
        description: description.trim(),
        material,
        weightKg: weight,
        askingPricePerKg: parsedPrice > 0 ? parsedPrice : undefined,
        currency,
        pickupPreference,
        address: resolvedAddress || `${resolvedLat.toFixed(4)}, ${resolvedLng.toFixed(4)}`,
        neighborhood: resolvedNeighborhood || 'Local Area',
        lat: resolvedLat,
        lng: resolvedLng,
        photoUrl: photoUrl || undefined,
        targetCompanyId: targetCompanyId || undefined,
      });
      setTitle('');
      setDescription('');
      setPhotoUrl('');
      setLocationChosen(false);
      setAddressQuery('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish recyclables lot.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111512]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sell-recyclables-heading"
    >
      <div className="bg-white border border-[#DCE7CE] rounded-t-[32px] sm:rounded-[32px] shadow-2xl w-full max-w-xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCE7CE] bg-[#F4F8EE] flex items-center justify-between gap-4">
          <div>
            <h2 id="sell-recyclables-heading" className="font-display text-lg font-bold text-[#111512]">
              Sell <span className="text-[#4E8C56]">Home Recyclables</span>
            </h2>
            <p className="text-xs text-[#5E6B5C] mt-0.5">
              List sorted plastics, cans, cardboard, or scrap to receive offers from recycling companies.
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
            <label htmlFor="sell-company" className="block text-xs font-semibold text-[#111512] mb-1">
              Target Recycling Company (optional)
            </label>
            <select
              id="sell-company"
              value={targetCompanyId}
              onChange={(e) => handleSelectCompany(e.target.value)}
              className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
            >
              <option value="">Open to any nearby recycling company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.neighborhood}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#111512] mb-1.5">
              Material Type
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {MATERIALS.map((mat) => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => handleMaterialChange(mat)}
                  className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                    material === mat
                      ? 'bg-[#28643E] text-white border-[#28643E]'
                      : 'bg-[#F4F8EE] text-[#111512] border-[#C8D7B2] hover:bg-[#EAF3DD]'
                  }`}
                >
                  {mat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="sell-weight" className="block text-xs font-semibold text-[#111512] mb-1">
                Weight (kg)
              </label>
              <input
                id="sell-weight"
                type="number"
                min="1"
                step="0.5"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>

            <div>
              <label htmlFor="sell-price" className="block text-xs font-semibold text-[#111512] mb-1">
                Rate / kg
              </label>
              <input
                id="sell-price"
                type="number"
                min="0.01"
                step="0.01"
                value={askingPricePerKg}
                onChange={(e) => setAskingPricePerKg(e.target.value)}
                placeholder={matchedCompanyRate ? String(matchedCompanyRate.pricePerKg) : 'Optional'}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>

            <div>
              <label htmlFor="sell-currency" className="block text-xs font-semibold text-[#111512] mb-1">
                Currency
              </label>
              <select
                id="sell-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              >
                <option value="USD">USD</option>
                <option value="ZAR">ZAR</option>
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
                <option value="AUD">AUD</option>
                <option value="KES">KES</option>
              </select>
            </div>
          </div>

          {estimatedPayout && (
            <div className="px-4 py-2.5 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] flex items-center justify-between text-xs">
              <span className="text-[#5E6B5C]">Estimated batch payout at {parsedPrice}/kg</span>
              <span className="font-mono font-bold tabular-nums text-[#28643E] text-sm">
                {currency} {estimatedPayout}
              </span>
            </div>
          )}

          <div>
            <span className="block text-xs font-semibold text-[#111512] mb-1.5">
              Collection Method
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F8EE] border border-[#DCE7CE] rounded-full">
              {(
                [
                  { id: 'pickup_requested', label: 'Pickup Needed' },
                  { id: 'can_drop_off', label: 'Can Drop Off' },
                  { id: 'either', label: 'Either' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPickupPreference(opt.id)}
                  className={`py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                    pickupPreference === opt.id
                      ? 'bg-[#111512] text-white'
                      : 'text-[#5E6B5C] hover:text-[#111512]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#111512]">Home / Pickup Location</label>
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
                  placeholder="Enter street, suburb, or city..."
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

          <div>
            <label htmlFor="sell-title" className="block text-xs font-semibold text-[#111512] mb-1">
              Batch Title (optional)
            </label>
            <input
              id="sell-title"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g., ${weightKg || 18} kg Sorted ${material}`}
              className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
            />
          </div>

          <div>
            <label htmlFor="sell-desc" className="block text-xs font-semibold text-[#111512] mb-1">
              Sorting & Access Notes
            </label>
            <textarea
              id="sell-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share bag count, cleanliness, or preferred pickup times..."
              className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-2xl focus:outline-none focus:border-[#28643E] resize-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#111512] mb-1">
              Photo of Sorted Batch (optional)
            </span>
            {photoUrl ? (
              <div className="flex items-center justify-between gap-3 p-2.5 border border-[#DCE7CE] rounded-2xl bg-[#F4F8EE]">
                <img
                  src={photoUrl}
                  alt="Sorted recyclables preview"
                  className="w-16 h-12 rounded-xl object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotoUrl('')}
                  className="text-xs font-semibold text-[#5E6B5C] hover:text-[#111512] cursor-pointer"
                >
                  Remove photo
                </button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] text-xs font-semibold text-[#111512] cursor-pointer">
                <Camera className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                <span>Upload Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => handlePhotoChange(e.target.files?.[0])}
                />
              </label>
            )}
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
              {submitting ? 'Listing...' : 'List Recyclables'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
