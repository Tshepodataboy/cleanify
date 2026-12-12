import { useState } from 'react';
import {
  Building2,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Navigation,
  Package,
  Phone,
  Recycle,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  CleanupEvent,
  RecyclableListing,
  RecyclingCompany,
  RouteProfile,
  RouteResult,
} from '../types';
import { ResilientImage } from './ResilientImage';
import { MobileSwipeMediaMap } from './MobileSwipeMediaMap';
import { inferGlobalLocation } from '../utils/location';
import {
  getNicheCategoryLabel,
  inferCompanyRecycleCategory,
  inferListingRecycleCategory,
} from '../constants/nicheFocus';
import {
  formatDistance,
  formatDuration,
  formatEventDate,
  formatRelativeTime,
} from '../utils/formatters';

interface RouteSectionProps {
  title: string;
  route: RouteResult | null;
  routeLoading: boolean;
  routeError: string | null;
  onRequestRoute: (profile: RouteProfile) => void;
  onClearRoute: () => void;
  onViewRouteOnMap?: () => void;
}

function DrawerRouteCard({
  title,
  route,
  routeLoading,
  routeError,
  onRequestRoute,
  onClearRoute,
  onViewRouteOnMap,
}: RouteSectionProps) {
  const [profile, setProfile] = useState<RouteProfile>('driving');
  const [stepsExpanded, setStepsExpanded] = useState(false);

  return (
    <div className="p-4 bg-[#F4F8EE] border border-[#DCE7CE] rounded-2xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-[#111512]">{title}</h3>
        {route && (
          <button
            type="button"
            onClick={onClearRoute}
            className="text-xs font-semibold text-[#5E6B5C] hover:text-[#111512] cursor-pointer"
          >
            Clear route
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1 p-1 bg-white border border-[#DCE7CE] rounded-full">
        {(
          [
            { id: 'foot', label: 'Walk' },
            { id: 'bike', label: 'Bike' },
            { id: 'driving', label: 'Drive' },
          ] as const
        ).map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => {
              setProfile(mode.id);
              if (route) {
                onRequestRoute(mode.id);
              }
            }}
            className={`py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
              profile === mode.id
                ? 'bg-[#28643E] text-white shadow-xs'
                : 'text-[#5E6B5C] hover:text-[#111512]'
            }`}
          >
            {mode.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onRequestRoute(profile)}
        disabled={routeLoading}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] disabled:opacity-60 rounded-full transition-colors cursor-pointer"
      >
        <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{routeLoading ? 'Calculating route...' : 'Show Route on Map'}</span>
      </button>

      {routeError && <p className="text-xs text-red-700">{routeError}</p>}

      {route && (
        <div className="pt-2 border-t border-[#DCE7CE] space-y-2">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-mono tabular-nums font-semibold text-[#111512]">
              {formatDistance(route.distanceMeters)} · {formatDuration(route.durationSeconds)}
            </span>
            <span className="text-[#5E6B5C] capitalize">
              {route.isFallback ? 'Direct estimate' : `${route.profile} route`}
            </span>
          </div>

          {onViewRouteOnMap && (
            <button
              type="button"
              onClick={onViewRouteOnMap}
              className="lg:hidden w-full py-2 px-3 text-xs font-semibold text-[#1D5636] bg-white hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full cursor-pointer transition-colors"
            >
              View Route on Full Map
            </button>
          )}

          {route.steps.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setStepsExpanded((prev) => !prev)}
                className="flex items-center gap-1 text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] cursor-pointer"
              >
                <span>
                  {stepsExpanded
                    ? 'Hide turn-by-turn steps'
                    : `View ${route.steps.length} turn-by-turn steps`}
                </span>
                {stepsExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>

              {stepsExpanded && (
                <ol className="mt-2 space-y-1.5 max-h-44 overflow-y-auto pr-1 text-xs text-[#435141]">
                  {route.steps.map((step, i) => (
                    <li
                      key={i}
                      className="flex items-baseline justify-between gap-2 py-1 border-b border-[#DCE7CE] last:border-0"
                    >
                      <span>
                        {i + 1}. {step.instruction}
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
    </div>
  );
}

interface EventDetailDrawerProps {
  event: CleanupEvent;
  currentUser: AuthUser | null;
  route: RouteResult | null;
  routeLoading: boolean;
  routeError: string | null;
  onClose: () => void;
  onRsvp: (eventId: string, action: 'join' | 'leave') => Promise<void>;
  onRequestRoute: (event: CleanupEvent, profile: RouteProfile) => void;
  onClearRoute: () => void;
  onViewRouteOnMap?: () => void;
  onViewOnFullMap?: () => void;
  onOpenOnBoard: (eventId: string) => void;
  onRequireAuth: (reason: string) => void;
}

export function EventDetailDrawer({
  event,
  currentUser,
  route,
  routeLoading,
  routeError,
  onClose,
  onRsvp,
  onRequestRoute,
  onClearRoute,
  onViewRouteOnMap,
  onViewOnFullMap,
  onOpenOnBoard,
  onRequireAuth,
}: EventDetailDrawerProps) {
  const [busy, setBusy] = useState(false);
  const [rsvpError, setRsvpError] = useState<string | null>(null);

  const volunteerCount =
    typeof event.volunteerCount === 'number' ? event.volunteerCount : event.volunteers.length;
  const isJoined = Boolean(event.hasJoined);
  const isFull = volunteerCount >= event.maxVolunteers;
  const loc = inferGlobalLocation(event);
  const locationLine =
    loc.suburb !== loc.city
      ? `${loc.suburb} · ${loc.city} · ${loc.country}`
      : `${loc.city} · ${loc.country}`;

  const rewardLabel =
    typeof event.participantReward === 'number' && event.participantReward > 0
      ? `${event.rewardCurrency || '$'}${event.participantReward.toLocaleString(undefined, {
          maximumFractionDigits: Number.isInteger(event.participantReward) ? 0 : 2,
        })}`
      : null;

  const handleToggleRsvp = async () => {
    if (!currentUser) {
      onRequireAuth(`Sign in to register for "${event.title}".`);
      return;
    }
    setRsvpError(null);
    setBusy(true);
    try {
      await onRsvp(event.id, isJoined ? 'leave' : 'join');
    } catch (err) {
      setRsvpError(err instanceof Error ? err.message : 'Unable to update registration.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label={`Details for ${event.title}`}
      className="w-full lg:w-[400px] bg-white lg:border-l border-[#DCE7CE] flex flex-col h-full shrink-0 shadow-lg z-20"
    >
      <div className="px-5 py-3.5 border-b border-[#DCE7CE] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#4E8C56] truncate">{locationLine}</p>
          <h2 className="font-display text-base font-bold text-[#111512] truncate">
            {event.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close cleanup job details"
          className="p-2 text-[#5E6B5C] hover:text-[#111512] hover:bg-[#F4F8EE] rounded-full transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        <MobileSwipeMediaMap
          lat={event.lat}
          lng={event.lng}
          title={event.title}
          pinKind="job"
          onOpenFullMap={onViewOnFullMap}
        >
          <ResilientImage
            src={event.bannerUrl}
            alt={event.title}
            fallbackLabel={event.title}
          />
        </MobileSwipeMediaMap>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5E6B5C]">
            <span className="font-semibold text-[#28643E]">Cleanup Job</span>
            {rewardLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-[#111512] tabular-nums">
                  {rewardLabel} / volunteer
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Hosted by {event.organizer}</span>
          </div>

          <p className="text-sm text-[#435141] leading-relaxed">{event.description}</p>

          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <div className="p-3 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] space-y-0.5">
              <div className="flex items-center gap-1.5 font-semibold text-[#111512]">
                <Calendar className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                <span>Schedule</span>
              </div>
              <p className="text-[#435141] truncate">
                {formatEventDate(event.date, event.startTime)}
              </p>
              <p className="text-[11px] text-[#5E6B5C]">{event.durationHours} hrs</p>
            </div>

            <div className="p-3 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] space-y-0.5">
              <div className="flex items-center gap-1.5 font-semibold text-[#111512]">
                <Users className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                <span>Crew</span>
              </div>
              <p className="text-[#435141] font-semibold tabular-nums">
                {volunteerCount} / {event.maxVolunteers}
              </p>
              <p className="text-[11px] text-[#5E6B5C]">
                {isFull ? 'Crew full' : `${event.maxVolunteers - volunteerCount} spots open`}
              </p>
            </div>
          </div>

          <div className="pt-1 space-y-1 text-xs text-[#5E6B5C]">
            <p className="text-[#111512] font-semibold">
              Meeting point: {event.meetingPoint || event.locationName}
            </p>
            <p className="font-mono tabular-nums text-[#7B8C74]">
              {event.lat.toFixed(5)}, {event.lng.toFixed(5)}
            </p>
            {event.suppliesProvided.length > 0 && (
              <p className="text-[#435141] flex items-start gap-1.5 pt-0.5">
                <Package className="w-3.5 h-3.5 text-[#28643E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Supplies: {event.suppliesProvided.join(' · ')}</span>
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-[#DCE7CE]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || (!isJoined && isFull)}
              onClick={handleToggleRsvp}
              className={`flex-1 min-w-[150px] flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                isJoined
                  ? 'bg-[#EAF3DD] text-[#28643E] hover:bg-[#DCE7CE] border border-[#C8D7B2]'
                  : 'bg-[#28643E] text-white hover:bg-[#1F5132]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {busy
                  ? 'Updating...'
                  : isJoined
                  ? 'Registered · Leave'
                  : isFull
                  ? 'Crew Full'
                  : currentUser
                  ? 'Register to Participate'
                  : 'Sign In to Register'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenOnBoard(event.id)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
              <span>Full Page</span>
            </button>
          </div>

          {rsvpError && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800">
              {rsvpError}
            </div>
          )}
        </div>

        <DrawerRouteCard
          title="Route to Cleanup Job"
          route={route}
          routeLoading={routeLoading}
          routeError={routeError}
          onRequestRoute={(profile) => onRequestRoute(event, profile)}
          onClearRoute={onClearRoute}
          onViewRouteOnMap={onViewRouteOnMap}
        />
      </div>
    </section>
  );
}

export type SelectedRecycleItem =
  | { kind: 'company'; company: RecyclingCompany }
  | { kind: 'listing'; listing: RecyclableListing };

interface RecycleDetailDrawerProps {
  item: SelectedRecycleItem;
  route: RouteResult | null;
  routeLoading: boolean;
  routeError: string | null;
  onClose: () => void;
  onRequestRoute: (item: SelectedRecycleItem, profile: RouteProfile) => void;
  onClearRoute: () => void;
  onViewRouteOnMap?: () => void;
  onViewOnFullMap?: () => void;
  onSellToCompany: (company: RecyclingCompany) => void;
  onOpenMarket: () => void;
}

export function RecycleDetailDrawer({
  item,
  route,
  routeLoading,
  routeError,
  onClose,
  onRequestRoute,
  onClearRoute,
  onViewRouteOnMap,
  onViewOnFullMap,
  onSellToCompany,
  onOpenMarket,
}: RecycleDetailDrawerProps) {
  if (item.kind === 'company') {
    const { company } = item;
    const loc = inferGlobalLocation(company);
    const locationLine =
      loc.suburb !== loc.city
        ? `${loc.suburb} · ${loc.city} · ${loc.country}`
        : `${loc.city} · ${loc.country}`;

    return (
      <section
        aria-label={`Details for ${company.name}`}
        className="w-full lg:w-[400px] bg-white lg:border-l border-[#DCE7CE] flex flex-col h-full shrink-0 shadow-lg z-20"
      >
        <div className="px-5 py-3.5 border-b border-[#DCE7CE] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#4E8C56] truncate">{locationLine}</p>
            <h2 className="font-display text-base font-bold text-[#111512] truncate">
              {company.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recycling center details"
            className="p-2 text-[#5E6B5C] hover:text-[#111512] hover:bg-[#F4F8EE] rounded-full transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <MobileSwipeMediaMap
            lat={company.lat}
            lng={company.lng}
            title={company.name}
            pinKind="company"
            onOpenFullMap={onViewOnFullMap}
          >
            <ResilientImage
              src={company.bannerUrl}
              alt={company.name}
              fallbackLabel={company.name}
            />
          </MobileSwipeMediaMap>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5E6B5C]">
              <span className="font-semibold text-[#28643E] inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{getNicheCategoryLabel(inferCompanyRecycleCategory(company))}</span>
              </span>
              {company.pickupAvailable && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#111512] font-medium">
                    <Truck className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
                    <span>Pickup from {company.minPickupKg} kg</span>
                  </span>
                </>
              )}
              {company.dropoffAvailable && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Drop-off</span>
                </>
              )}
            </div>

            <p className="text-sm text-[#435141] leading-relaxed">{company.description}</p>

            <div className="pt-1 space-y-1 text-xs text-[#5E6B5C]">
              <p className="text-[#111512] font-semibold">{company.address}</p>
              <p className="flex items-center gap-1.5 text-[#435141]">
                <Clock className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
                <span>{company.operatingHours}</span>
              </p>
              {company.contactPhone && (
                <p className="flex items-center gap-1.5 text-[#435141]">
                  <Phone className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
                  <span>{company.contactPhone}</span>
                </p>
              )}
              <p className="font-mono tabular-nums text-[#7B8C74]">
                {company.lat.toFixed(5)}, {company.lng.toFixed(5)}
              </p>
            </div>
          </div>

          {company.rates.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-[#DCE7CE]">
              <h3 className="text-xs font-bold text-[#111512]">Accepted Materials &amp; Rates</h3>
              <div className="divide-y divide-[#EEF4E5] border border-[#DCE7CE] rounded-2xl overflow-hidden bg-[#FBFDF8]">
                {company.rates.map((rate) => (
                  <div
                    key={rate.material}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-[#111512]">{rate.material}</span>
                    <span className="font-mono tabular-nums font-bold text-[#28643E]">
                      {company.currency} {rate.pricePerKg.toFixed(2)}/kg
                      <span className="font-normal text-[#5E6B5C]"> · min {rate.minKg} kg</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => onSellToCompany(company)}
              className="flex-1 min-w-[150px] flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#28643E] hover:bg-[#1F5132] rounded-full transition-colors cursor-pointer"
            >
              <Recycle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sell Recyclables Here</span>
            </button>
            <button
              type="button"
              onClick={onOpenMarket}
              className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#111512] bg-[#F4F8EE] hover:bg-[#EAF3DD] border border-[#C8D7B2] rounded-full transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
              <span>Full Page</span>
            </button>
          </div>

          <DrawerRouteCard
            title="Route to Recycling Business"
            route={route}
            routeLoading={routeLoading}
            routeError={routeError}
            onRequestRoute={(profile) => onRequestRoute(item, profile)}
            onClearRoute={onClearRoute}
            onViewRouteOnMap={onViewRouteOnMap}
          />
        </div>
      </section>
    );
  }

  const { listing } = item;
  const loc = inferGlobalLocation(listing);
  const locationLine =
    loc.suburb !== loc.city
      ? `${loc.suburb} · ${loc.city} · ${loc.country}`
      : `${loc.city} · ${loc.country}`;

  return (
    <section
      aria-label={`Details for ${listing.title}`}
      className="w-full lg:w-[400px] bg-white lg:border-l border-[#DCE7CE] flex flex-col h-full shrink-0 shadow-lg z-20"
    >
      <div className="px-5 py-3.5 border-b border-[#DCE7CE] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#4E8C56] truncate">{locationLine}</p>
          <h2 className="font-display text-base font-bold text-[#111512] truncate">
            {listing.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close recyclable lot details"
          className="p-2 text-[#5E6B5C] hover:text-[#111512] hover:bg-[#F4F8EE] rounded-full transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        <MobileSwipeMediaMap
          lat={listing.lat}
          lng={listing.lng}
          title={listing.title}
          pinKind="listing"
          onOpenFullMap={onViewOnFullMap}
        >
          <ResilientImage
            src={
              listing.photoUrl ||
              '/src/assets/images/home_sorted_plastics_1796477925798.jpg'
            }
            alt={listing.title}
            fallbackLabel={listing.title}
          />
        </MobileSwipeMediaMap>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5E6B5C]">
            <span className="font-semibold text-[#C69224]">
              {getNicheCategoryLabel(inferListingRecycleCategory(listing))}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#111512]">{listing.material}</span>
            <span aria-hidden="true">·</span>
            <span>Seller: {listing.sellerName}</span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeTime(listing.createdAt)}</span>
          </div>

          <p className="text-sm text-[#435141] leading-relaxed">{listing.description}</p>

          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <div className="p-3 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] space-y-0.5">
              <p className="font-semibold text-[#111512]">Weight &amp; Price</p>
              <p className="font-mono tabular-nums font-bold text-[#28643E]">
                {listing.weightKg} kg
              </p>
              <p className="text-[11px] text-[#5E6B5C]">
                {typeof listing.askingPricePerKg === 'number'
                  ? `${listing.currency} ${listing.askingPricePerKg.toFixed(2)}/kg asking`
                  : 'Open to offers'}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] space-y-0.5">
              <p className="font-semibold text-[#111512]">Logistics</p>
              <p className="text-[#435141] font-medium">
                {listing.pickupPreference === 'pickup_requested'
                  ? 'Pickup requested'
                  : listing.pickupPreference === 'can_drop_off'
                  ? 'Seller can drop off'
                  : 'Pickup or drop-off'}
              </p>
              <p className="text-[11px] text-[#5E6B5C]">
                {listing.status === 'collected_paid'
                  ? 'Collected & paid'
                  : listing.status === 'offer_accepted'
                  ? 'Offer accepted'
                  : `${listing.offers.length} active offers`}
              </p>
            </div>
          </div>

          <div className="pt-1 space-y-1 text-xs text-[#5E6B5C]">
            <p className="text-[#111512] font-semibold">{listing.address}</p>
            <p className="font-mono tabular-nums text-[#7B8C74]">
              {listing.lat.toFixed(5)}, {listing.lng.toFixed(5)}
            </p>
          </div>
        </div>

        <div className="pt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMarket}
            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open in Recycle Market</span>
          </button>
        </div>

        <DrawerRouteCard
          title="Route to Recyclable Lot"
          route={route}
          routeLoading={routeLoading}
          routeError={routeError}
          onRequestRoute={(profile) => onRequestRoute(item, profile)}
          onClearRoute={onClearRoute}
          onViewRouteOnMap={onViewRouteOnMap}
        />
      </div>
    </section>
  );
}
