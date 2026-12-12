import { useEffect, useState } from 'react';
import { Building2, MapPin, Search, X } from 'lucide-react';
import type {
  AuthUser,
  BusinessApplicationStatus,
  CleanupSpot,
  GeocodeResult,
  RecyclingCompany,
} from '../types';
import { api } from '../api/client';

const SUPPLIES = [
  'Heavy-Duty Bags',
  'Work Gloves',
  'Litter Grabbers',
  'First Aid Kit',
  'Refreshments',
];

interface CreateEventModalProps {
  isOpen: boolean;
  currentUser: AuthUser | null;
  spots: CleanupSpot[];
  ownedCompanies: RecyclingCompany[];
  preselectedSpot: CleanupSpot | null;
  applicationStatus?: BusinessApplicationStatus | null;
  onClose: () => void;
  onOpenBusinessApplication?: () => void;
  onOpenRegisterCompany?: () => void;
  onCreateEvent: (payload: {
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
  }) => Promise<void>;
}

export function CreateEventModal({
  isOpen,
  currentUser,
  spots,
  ownedCompanies,
  preselectedSpot,
  applicationStatus = null,
  onClose,
  onOpenBusinessApplication,
  onOpenRegisterCompany,
  onCreateEvent,
}: CreateEventModalProps) {
  const defaultDate = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);

  const [spotId, setSpotId] = useState<string>('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(ownedCompanies[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('');
  const [meetingPoint, setMeetingPoint] = useState('');
  const [lat, setLat] = useState(51.5074);
  const [lng, setLng] = useState(-0.1278);
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:30');
  const [durationHours, setDurationHours] = useState('2');
  const [maxVolunteers, setMaxVolunteers] = useState('15');
  const [rewardCurrency, setRewardCurrency] = useState('R');
  const [participantReward, setParticipantReward] = useState('150');
  const [supplies, setSupplies] = useState<string[]>(['Heavy-Duty Bags', 'Work Gloves']);
  const [reporterPasscode, setReporterPasscode] = useState('');
  const [geoMatches, setGeoMatches] = useState<GeocodeResult[]>([]);
  const [locatingSuburb, setLocatingSuburb] = useState(false);
  const [coordsPinnedLabel, setCoordsPinnedLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ownedCompanies.length === 0) {
      setSelectedCompanyId('');
    } else if (!ownedCompanies.some((c) => c.id === selectedCompanyId)) {
      setSelectedCompanyId(ownedCompanies[0].id);
    }
  }, [ownedCompanies, selectedCompanyId]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (ownedCompanies.length > 0 && !ownedCompanies.some((c) => c.id === selectedCompanyId)) {
      setSelectedCompanyId(ownedCompanies[0].id);
    }
    if (preselectedSpot) {
      setSpotId(preselectedSpot.id);
      setTitle(`${preselectedSpot.neighborhood} Community Cleanup`);
      setLocationName(preselectedSpot.neighborhood);
      setMeetingPoint(`Near ${preselectedSpot.address}`);
      setLat(preselectedSpot.lat);
      setLng(preselectedSpot.lng);
    } else {
      setSpotId('');
    }
  }, [isOpen, preselectedSpot, ownedCompanies, selectedCompanyId]);

  if (!isOpen) return null;

  const selectedCompany =
    ownedCompanies.find((c) => c.id === selectedCompanyId) || ownedCompanies[0] || null;

  const handleSelectSpot = (id: string) => {
    setSpotId(id);
    const match = spots.find((s) => s.id === id);
    if (match) {
      setLocationName(match.neighborhood);
      setMeetingPoint(`Near ${match.address}`);
      setLat(match.lat);
      setLng(match.lng);
      if (!title.trim()) {
        setTitle(`${match.neighborhood} Volunteer Cleanup`);
      }
    }
  };

  const toggleSupply = (item: string) => {
    setSupplies((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]
    );
  };

  const handleLocateSuburb = async () => {
    const q = locationName.trim();
    if (q.length < 2) return;
    setLocatingSuburb(true);
    try {
      const results = await api.searchAddress(q);
      setGeoMatches(results);
      if (results.length > 0) {
        setLat(results[0].lat);
        setLng(results[0].lng);
        setCoordsPinnedLabel(results[0].displayName);
      }
    } catch {
      setGeoMatches([]);
    } finally {
      setLocatingSuburb(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!currentUser) {
      setError('Please sign in to host a cleanup job.');
      return;
    }
    if (currentUser.accountType !== 'recycling_business') {
      setError('Register as a Business in your Profile before hosting cleanup jobs.');
      return;
    }
    if (!selectedCompany) {
      setError('You must register a business in your Profile before hosting cleanup jobs.');
      return;
    }
    if (!title.trim() || !date) {
      setError('Event title and date are required.');
      return;
    }

    const linkedSpot = spots.find((s) => s.id === spotId);

    let resolvedLat = lat;
    let resolvedLng = lng;
    let resolvedLocationName = locationName.trim();
    if (!spotId && resolvedLocationName.length >= 2 && !coordsPinnedLabel) {
      try {
        const matches = await api.searchAddress(resolvedLocationName);
        if (matches.length > 0) {
          resolvedLat = matches[0].lat;
          resolvedLng = matches[0].lng;
          if (matches[0].displayName && !resolvedLocationName.includes(',')) {
            resolvedLocationName = matches[0].neighborhood || resolvedLocationName;
          }
        }
      } catch {
        // Keep existing coordinates if geocode fails
      }
    }

    const trimmedPasscode = reporterPasscode.trim();
    if (trimmedPasscode && trimmedPasscode.length < 4) {
      setError('Private passcode must be at least 4 characters (or leave blank to claim later).');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateEvent({
        spotId: spotId || undefined,
        companyId: selectedCompany.id,
        title: title.trim(),
        description: description.trim(),
        locationName: coordsPinnedLabel || resolvedLocationName || 'Neighborhood Park',
        meetingPoint: meetingPoint.trim() || 'Main trail entrance',
        lat: resolvedLat,
        lng: resolvedLng,
        date,
        startTime,
        durationHours: Math.max(0.5, Number(durationHours) || 2),
        organizer: selectedCompany.name,
        suppliesProvided: supplies,
        maxVolunteers: Math.max(2, Number(maxVolunteers) || 15),
        participantReward: Math.max(0, Number(participantReward) || 0),
        rewardCurrency,
        bannerUrl: linkedSpot?.photoUrl,
        reporterPasscode: trimmedPasscode || undefined,
      });
      setTitle('');
      setDescription('');
      setReporterPasscode('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post event.');
    } finally {
      setSubmitting(false);
    }
  };

  const openSpots = spots.filter((s) => s.status !== 'cleaned');

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111512]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-event-heading"
    >
      <div className="bg-white border border-[#DCE7CE] rounded-t-[32px] sm:rounded-[32px] shadow-2xl w-full max-w-xl max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCE7CE] bg-[#F4F8EE] flex items-center justify-between gap-4">
          <div>
            <h2 id="create-event-heading" className="font-display text-lg font-bold text-[#111512]">
              Host <span className="text-[#4E8C56]">Cleanup Job</span>
            </h2>
            <p className="text-xs text-[#5E6B5C] mt-0.5">
              Cleanup jobs are hosted exclusively under your listed company.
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

        {!currentUser || currentUser.accountType !== 'recycling_business' || ownedCompanies.length === 0 ? (
          <div className="p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] flex items-center justify-center mx-auto">
              <Building2 className="w-6 h-6 text-[#28643E]" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-sm mx-auto">
              <h3 className="font-display text-base font-bold text-[#111512]">
                {applicationStatus === 'pending'
                  ? 'Business application pending'
                  : applicationStatus === 'approved' ||
                    currentUser?.accountType === 'recycling_business'
                  ? 'Complete your business profile'
                  : 'Register as a business first'}
              </h3>
              <p className="text-xs text-[#5E6B5C] leading-relaxed">
                {applicationStatus === 'pending'
                  ? 'Your application is awaiting admin review. You remain a community member until approved.'
                  : applicationStatus === 'approved' ||
                    currentUser?.accountType === 'recycling_business'
                  ? 'Your business is approved. Complete your business profile to host cleanup jobs under it.'
                  : 'Cleanup jobs can only be hosted after your business application is approved by an admin.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-[#5E6B5C] hover:text-[#111512] rounded-full cursor-pointer"
              >
                Cancel
              </button>
              {applicationStatus === 'approved' ||
              currentUser?.accountType === 'recycling_business' ? (
                onOpenRegisterCompany && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRegisterCompany();
                    }}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
                    <span>Complete your business profile</span>
                  </button>
                )
              ) : (
                (onOpenBusinessApplication || onOpenRegisterCompany) && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      (onOpenBusinessApplication || onOpenRegisterCompany)?.();
                    }}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#F6D155]" aria-hidden="true" />
                    <span>
                      {applicationStatus === 'pending'
                        ? 'Edit application'
                        : applicationStatus === 'rejected'
                        ? 'Apply again'
                        : 'Register as a business'}
                    </span>
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 font-medium">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="event-spot" className="block text-xs font-semibold text-[#111512] mb-1">
              Link to Reported Map Spot (optional)
            </label>
            <select
              id="event-spot"
              value={spotId}
              onChange={(e) => handleSelectSpot(e.target.value)}
              className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
            >
              <option value="">General neighborhood cleanup</option>
              {openSpots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} — {s.neighborhood}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="event-title" className="block text-xs font-semibold text-[#111512] mb-1">
              Event Title
            </label>
            <input
              id="event-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Sunday Riverbank Restoration Sweep"
              className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="event-neighborhood" className="block text-xs font-semibold text-[#111512] mb-1">
                Neighborhood / City
              </label>
              <div className="flex gap-1.5">
                <input
                  id="event-neighborhood"
                  type="text"
                  required
                  value={locationName}
                  onChange={(e) => {
                    setLocationName(e.target.value);
                    setCoordsPinnedLabel('');
                  }}
                  placeholder="e.g., Camden Town, London"
                  className="flex-1 min-w-0 px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
                />
                <button
                  type="button"
                  onClick={handleLocateSuburb}
                  disabled={locatingSuburb || locationName.trim().length < 2}
                  title="Find area on map"
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#28643E] hover:bg-[#1F5132] rounded-full cursor-pointer shrink-0 flex items-center gap-1"
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{locatingSuburb ? '...' : 'Pin'}</span>
                </button>
              </div>
              {coordsPinnedLabel && (
                <p className="mt-1 text-[11px] text-[#28643E] flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{coordsPinnedLabel}</span>
                </p>
              )}
              {geoMatches.length > 1 && (
                <div className="mt-1 border border-[#DCE7CE] rounded-2xl divide-y divide-[#E6EEDF] max-h-28 overflow-y-auto bg-white">
                  {geoMatches.slice(0, 4).map((m, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setLat(m.lat);
                        setLng(m.lng);
                        setLocationName(
                          m.neighborhood && m.neighborhood !== 'Local Area'
                            ? m.neighborhood
                            : locationName
                        );
                        setCoordsPinnedLabel(m.displayName);
                        setGeoMatches([]);
                      }}
                      className="w-full px-3 py-1.5 text-left text-[11px] text-[#111512] hover:bg-[#F4F8EE] truncate cursor-pointer"
                    >
                      {m.displayName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="event-company" className="block text-xs font-semibold text-[#111512] mb-1">
                Host Under Listed Company
              </label>
              <select
                id="event-company"
                required
                value={selectedCompany?.id || ''}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="w-full px-4 py-2 text-sm bg-[#F4F8EE] border border-[#C8D7B2] rounded-full text-[#111512] font-medium focus:outline-none focus:bg-white focus:border-[#28643E] cursor-pointer"
              >
                {ownedCompanies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name} — {company.neighborhood}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="event-reporter-passcode"
                className="block text-xs font-semibold text-[#111512] mb-1"
              >
                Private Roster Passcode (volunteer names stay hidden from public visitors)
              </label>
              <input
                id="event-reporter-passcode"
                type="password"
                autoComplete="new-password"
                maxLength={100}
                value={reporterPasscode}
                onChange={(e) => setReporterPasscode(e.target.value)}
                placeholder="4+ characters to keep volunteer roster private to you"
                className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="event-meeting" className="block text-xs font-semibold text-[#111512] mb-1">
              Exact Meeting Point
            </label>
            <input
              id="event-meeting"
              type="text"
              value={meetingPoint}
              onChange={(e) => setMeetingPoint(e.target.value)}
              placeholder="Meet by the south trailhead kiosk"
              className="w-full px-4 py-2 text-sm bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="event-date" className="block text-xs font-semibold text-[#111512] mb-1">
                Date
              </label>
              <input
                id="event-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>

            <div>
              <label htmlFor="event-time" className="block text-xs font-semibold text-[#111512] mb-1">
                Start Time
              </label>
              <input
                id="event-time"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>

            <div>
              <label htmlFor="event-duration" className="block text-xs font-semibold text-[#111512] mb-1">
                Hours
              </label>
              <input
                id="event-duration"
                type="number"
                step="0.5"
                min="0.5"
                max="12"
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>

            <div>
              <label htmlFor="event-cap" className="block text-xs font-semibold text-[#111512] mb-1">
                Max Crew
              </label>
              <input
                id="event-cap"
                type="number"
                min="2"
                max="200"
                value={maxVolunteers}
                onChange={(e) => setMaxVolunteers(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE]">
            <div>
              <label htmlFor="event-reward-currency" className="block text-xs font-semibold text-[#111512] mb-1">
                Payout Currency
              </label>
              <select
                id="event-reward-currency"
                value={rewardCurrency}
                onChange={(e) => setRewardCurrency(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              >
                <option value="R">ZAR (R)</option>
                <option value="$">USD ($)</option>
                <option value="£">GBP (£)</option>
                <option value="€">EUR (€)</option>
                <option value="A$">AUD (A$)</option>
                <option value="KES ">KES</option>
                <option value="¥">JPY (¥)</option>
              </select>
            </div>

            <div>
              <label htmlFor="event-reward-amount" className="block text-xs font-semibold text-[#111512] mb-1">
                Participant Money / Stipend (0 for unpaid)
              </label>
              <input
                id="event-reward-amount"
                type="number"
                min="0"
                max="100000"
                step="1"
                value={participantReward}
                onChange={(e) => setParticipantReward(e.target.value)}
                placeholder="e.g., 150"
                className="w-full px-3.5 py-2 text-xs font-mono tabular-nums bg-white border border-[#C8D7B2] rounded-full focus:outline-none focus:border-[#28643E]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="event-desc" className="block text-xs font-semibold text-[#111512] mb-1">
              Plan & What to Bring
            </label>
            <textarea
              id="event-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share target zone, footwear recommendations, and waste drop-off details..."
              className="w-full px-4 py-2.5 text-sm bg-white border border-[#C8D7B2] rounded-2xl focus:outline-none focus:border-[#28643E] resize-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#111512] mb-1.5">
              Supplies Provided
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SUPPLIES.map((item) => {
                const active = supplies.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleSupply(item)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#28643E] text-white border-[#28643E]'
                        : 'bg-[#F4F8EE] text-[#111512] border-[#C8D7B2] hover:bg-[#EAF3DD]'
                    }`}
                  >
                    {item}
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
              {submitting ? 'Posting...' : 'Publish Job'}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
