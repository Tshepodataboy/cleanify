import { useEffect, useState } from 'react';
import { Camera, LocateFixed, MapPin, Search, X } from 'lucide-react';
import type { AuthUser, GeocodeResult, SpotPriority } from '../types';
import { api } from '../api/client';
import { compressImageFile } from '../utils/imageCompress';
import { BotanicalWaveBackdrop, EcoViewfinderBoxIllustration } from './EcoIllustrations';

const WASTE_CATEGORIES = [
  'Plastics',
  'Packaging',
  'Glass & Metal',
  'Bulky Dumping',
  'Organic Debris',
  'Marine Drift',
];

interface ReportSpotModalProps {
  isOpen: boolean;
  currentUser: AuthUser | null;
  pickedCoords: { lat: number; lng: number } | null;
  onClose: () => void;
  onStartMapPick: () => void;
  onSubmitSpot: (payload: {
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
  }) => Promise<void>;
}

export function ReportSpotModal({
  isOpen,
  currentUser,
  pickedCoords,
  onClose,
  onStartMapPick,
  onSubmitSpot,
}: ReportSpotModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [addressQuery, setAddressQuery] = useState('');
  const [address, setAddress] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [lat, setLat] = useState(51.5074);
  const [lng, setLng] = useState(-0.1278);
  const [locationChosen, setLocationChosen] = useState(false);
  const [priority, setPriority] = useState<SpotPriority>('medium');
  const [wasteTypes, setWasteTypes] = useState<string[]>(['Plastics']);
  const [photoUrl, setPhotoUrl] = useState('');
  const [reportedBy, setReportedBy] = useState(currentUser?.displayName || '');
  const [reporterPasscode, setReporterPasscode] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.displayName) {
      setReportedBy(currentUser.displayName);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!pickedCoords) return;
    setLat(pickedCoords.lat);
    setLng(pickedCoords.lng);
    setLocationChosen(true);
    api
      .reverseGeocode(pickedCoords.lat, pickedCoords.lng)
      .then((res) => {
        setAddress(res.displayName);
        setNeighborhood(res.neighborhood);
      })
      .catch(() => {
        setAddress(`${pickedCoords.lat.toFixed(5)}, ${pickedCoords.lng.toFixed(5)}`);
      });
  }, [pickedCoords]);

  if (!isOpen) return null;

  const handlePhotoChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load image.');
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

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser. Pick a pin on the map instead.');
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
        setError('Unable to read GPS location. Search an address or pick a pin on the map.');
      },
      { timeout: 6000 }
    );
  };

  const toggleWasteType = (category: string) => {
    setWasteTypes((prev) =>
      prev.includes(category) ? prev.filter((item) => item !== category) : [...prev, category]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError('Please enter a short title describing the area.');
      return;
    }

    const author = reportedBy.trim() || 'Community Member';
    try {
      localStorage.setItem('cleancommons_name', author);
    } catch {
      // Ignore storage failures
    }

    const trimmedPasscode = reporterPasscode.trim();
    if (trimmedPasscode && trimmedPasscode.length < 4) {
      setError('Reporter passcode must be at least 4 characters (or leave blank to set later).');
      return;
    }

    let resolvedLat = lat;
    let resolvedLng = lng;
    let resolvedAddress = address.trim();
    let resolvedNeighborhood = neighborhood.trim();

    if (!locationChosen && addressQuery.trim().length >= 2) {
      try {
        const results = await api.searchAddress(addressQuery.trim());
        if (results.length > 0) {
          resolvedLat = results[0].lat;
          resolvedLng = results[0].lng;
          resolvedAddress = results[0].displayName;
          resolvedNeighborhood = results[0].neighborhood;
        }
      } catch {
        // Ignore transient geocode failure
      }
    } else if (!locationChosen && !resolvedAddress) {
      setError('Please search an address, use My GPS, or pick a pin on the map.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitSpot({
        title: title.trim(),
        description: description.trim(),
        address: resolvedAddress || `${resolvedLat.toFixed(5)}, ${resolvedLng.toFixed(5)}`,
        neighborhood: resolvedNeighborhood || 'Local Area',
        lat: resolvedLat,
        lng: resolvedLng,
        priority,
        wasteTypes: wasteTypes.length > 0 ? wasteTypes : ['Plastics'],
        photoUrl: photoUrl || '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
        reportedBy: author,
        reporterPasscode: trimmedPasscode || undefined,
      });
      setTitle('');
      setDescription('');
      setAddressQuery('');
      setAddress('');
      setNeighborhood('');
      setLocationChosen(false);
      setPhotoUrl('');
      setReporterPasscode('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111512]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-spot-heading"
    >
      <div className="bg-white border border-[#DCE7CE] rounded-t-[32px] sm:rounded-[32px] shadow-2xl w-full max-w-xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCE7CE] bg-[#F4F8EE] flex items-center justify-between gap-4">
          <div>
            <h2 id="report-spot-heading" className="font-display text-lg font-bold text-[#111512]">
              Report <span className="text-[#4E8C56]">Cleanup Spot</span>
            </h2>
            <p className="text-xs text-[#5E6B5C] mt-0.5">
              Take or upload a photo and drop a pin so neighbors can organize a cleanup.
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 font-medium">
              {error}
            </div>
          )}

          {/* Viewfinder Photo Upload Stage inspired by Screen 2 */}
          <div>
            <label className="block text-xs font-semibold text-[#111512] mb-1.5">
              Site Photograph
            </label>
            {photoUrl ? (
              <div className="relative aspect-16/9 rounded-3xl overflow-hidden border border-[#C8D7B2] bg-[#F4F8EE]">
                <img src={photoUrl} alt="Cleanup site preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhotoUrl('')}
                  className="absolute top-3 right-3 px-3.5 py-1.5 bg-[#111512]/85 text-white text-xs font-semibold rounded-full hover:bg-[#111512] cursor-pointer"
                >
                  Replace photo
                </button>
              </div>
            ) : (
              <label className="relative flex flex-col items-center justify-center gap-3 py-6 px-4 rounded-3xl bg-[#B5D294] overflow-hidden cursor-pointer group">
                <BotanicalWaveBackdrop className="absolute inset-0 w-full h-full" />
                <EcoViewfinderBoxIllustration className="relative z-10 w-40 h-28" />
                <span className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111512] group-hover:bg-[#232A25] text-white text-xs font-semibold shadow-sm transition-colors">
                  <span>Make a photo</span>
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span className="relative z-10 text-[11px] font-medium text-[#1E3B25]">
                  JPG, PNG, or WebP · automatically resized
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => handlePhotoChange(e.target.files?.[0])}
                />
              </label>
            )}
          </div>

          {/* Location Picker */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#111512]">Location & Map Pin</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={locating}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                  <span>{locating ? 'Locating...' : 'My GPS'}</span>
                </button>
                <button
                  type="button"
                  onClick={onStartMapPick}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#28643E] hover:bg-[#1F5132] rounded-full cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pick Pin on Map</span>
                </button>
              </div>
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
                  placeholder="Search any street, neighborhood, city, or landmark..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
                />
              </div>
              <button
                type="button"
                onClick={handleSearchAddress}
                disabled={searching}
                className="px-4 py-2 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer shrink-0"
              >
                {searching ? 'Finding...' : 'Find'}
              </button>
            </div>

            {searchResults.length > 0 && (
              <div className="border border-[#DCE7CE] rounded-2xl divide-y divide-[#E6EEDF] max-h-36 overflow-y-auto bg-white">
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

            <div className="px-3.5 py-2 bg-[#F4F8EE] border border-[#DCE7CE] rounded-2xl flex items-center justify-between gap-3 text-xs">
              <span className="text-[#111512] truncate">
                {address
                  ? address
                  : locationChosen
                  ? `${neighborhood || 'Pinned Spot'} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
                  : 'Select a location via My GPS, Search, or Pick Pin on Map'}
              </span>
              {locationChosen && (
                <span className="font-mono tabular-nums text-[#5E6B5C] shrink-0">
                  {lat.toFixed(4)}, {lng.toFixed(4)}
                </span>
              )}
            </div>
          </div>

          {/* Title & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="spot-title" className="block text-xs font-semibold text-[#111512] mb-1">
                Location Title
              </label>
              <input
                id="spot-title"
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Plastic bottles near canal footbridge"
                className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="spot-desc" className="block text-xs font-semibold text-[#111512] mb-1">
                Condition Notes
              </label>
              <textarea
                id="spot-desc"
                rows={3}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe access notes, volume of litter, or helpful equipment (gloves, grabbers, heavy-duty bags)..."
                className="w-full px-4 py-2.5 text-sm bg-white border border-[#C8D7B2] rounded-2xl focus:outline-none focus:border-[#28643E] resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111512] mb-1">
                Cleanup Priority
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F8EE] border border-[#DCE7CE] rounded-full">
                {(
                  [
                    { id: 'high', label: 'High' },
                    { id: 'medium', label: 'Standard' },
                    { id: 'low', label: 'Quick' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPriority(p.id)}
                    className={`py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                      priority === p.id
                        ? 'bg-[#111512] text-white shadow-xs'
                        : 'text-[#5E6B5C] hover:text-[#111512]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="spot-reporter" className="block text-xs font-semibold text-[#111512] mb-1">
                Account Reporter (Row-Level Security)
              </label>
              <input
                id="spot-reporter"
                type="text"
                maxLength={60}
                readOnly={Boolean(currentUser)}
                value={currentUser ? currentUser.displayName : reportedBy}
                onChange={(e) => setReportedBy(e.target.value)}
                placeholder="Your full name"
                className={`w-full px-4 py-2 text-sm border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E] ${
                  currentUser ? 'bg-[#F4F8EE] text-[#435141]' : 'bg-white'
                }`}
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="spot-reporter-passcode"
                className="block text-xs font-semibold text-[#111512] mb-1"
              >
                Private Reporter Passcode (keeps volunteer lists visible only to you)
              </label>
              <input
                id="spot-reporter-passcode"
                type="password"
                autoComplete="new-password"
                maxLength={100}
                value={reporterPasscode}
                onChange={(e) => setReporterPasscode(e.target.value)}
                placeholder="4+ characters to unlock future cleanup rosters"
                className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>
          </div>

          {/* Waste categories */}
          <div>
            <span className="block text-xs font-semibold text-[#111512] mb-1.5">
              Materials Observed
            </span>
            <div className="flex flex-wrap gap-1.5">
              {WASTE_CATEGORIES.map((category) => {
                const selected = wasteTypes.includes(category);
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => toggleWasteType(category)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#D96D20] text-white border-[#D96D20]'
                        : 'bg-[#F4F8EE] text-[#111512] border-[#C8D7B2] hover:bg-[#EAF3DD]'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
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
              {submitting ? 'Publishing...' : 'Publish Spot'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
