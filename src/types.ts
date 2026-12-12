export type SpotStatus = 'needs_cleanup' | 'scheduled' | 'cleaned';
export type SpotPriority = 'high' | 'medium' | 'low';
export type RouteProfile = 'foot' | 'bike' | 'driving';
export type UserAccountType = 'community_member' | 'recycling_business';
export type NicheCategoryId =
  | 'waste_generators'
  | 'collectors'
  | 'transporters_transfer'
  | 'sorters_recyclers'
  | 'buyers_end_markets'
  | 'disposal_operators';

export type RecycleMaterial =
  | 'PET Plastics'
  | 'Aluminum Cans'
  | 'Cardboard & Paper'
  | 'Glass Bottles'
  | 'Scrap Metal'
  | 'E-Waste';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  accountType: UserAccountType;
  country?: string;
  stateProvince?: string;
  suburb?: string;
  nicheCategory?: NicheCategoryId;
  nicheFocus?: string;
  useLocationAsDefaultFilter?: boolean;
}

export interface AuthSessionResponse {
  token: string;
  user: AuthUser;
}

export interface CleanupSpot {
  id: string;
  title: string;
  description: string;
  address: string;
  neighborhood: string;
  lat: number;
  lng: number;
  priority: SpotPriority;
  status: SpotStatus;
  wasteTypes: string[];
  photoUrl: string;
  afterPhotoUrl?: string;
  reportedBy: string;
  ownerId?: string;
  isOwner?: boolean;
  createdAt: string;
  cleanedAt?: string;
  bagsCollected?: number;
  upvotes: number;
  reporterToken?: string;
}

export interface EventVolunteer {
  id: string;
  name: string;
  joinedAt: string;
  userId?: string;
}

export interface EventComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface CleanupEvent {
  id: string;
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
  companyId?: string;
  companyName?: string;
  ownerId?: string;
  isOwner?: boolean;
  hasJoined?: boolean;
  suppliesProvided: string[];
  maxVolunteers: number;
  volunteerCount?: number;
  volunteers: EventVolunteer[];
  participantReward?: number;
  rewardCurrency?: string;
  reporterName?: string;
  reporterClaimed?: boolean;
  reporterToken?: string;
  comments: EventComment[];
  bannerUrl: string;
  createdAt: string;
}

export interface RecyclingMaterialRate {
  material: RecycleMaterial;
  pricePerKg: number;
  minKg: number;
}

export interface RecyclingCompany {
  id: string;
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
  bannerUrl: string;
  roleCategory?: NicheCategoryId;
  ownerId?: string;
  isOwner?: boolean;
  createdAt: string;
}

export interface RecyclableOffer {
  id: string;
  companyId?: string;
  companyName: string;
  buyerUserId?: string;
  isBuyer?: boolean;
  pricePerKg: number;
  totalOfferAmount: number;
  currency: string;
  pickupWindow: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface RecyclableListing {
  id: string;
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
  photoUrl: string;
  sellerName: string;
  ownerId?: string;
  isOwner?: boolean;
  targetCompanyId?: string;
  targetCompanyName?: string;
  status: 'available' | 'offer_accepted' | 'collected_paid';
  acceptedOfferId?: string;
  offerCount?: number;
  offers: RecyclableOffer[];
  roleCategory?: NicheCategoryId;
  createdAt: string;
  collectedAt?: string;
}

export interface ReporterAuthResponse {
  reporterToken: string;
  reporterName: string;
  volunteers: EventVolunteer[];
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
}

export interface RouteResult {
  distanceMeters: number;
  durationSeconds: number;
  coordinates: [number, number][];
  steps: RouteStep[];
  profile: RouteProfile;
  isFallback?: boolean;
}

export interface GeocodeResult {
  displayName: string;
  neighborhood: string;
  lat: number;
  lng: number;
}

export type ArticleTopic = 'homeowners' | 'recycling_business' | 'community';

export interface CommunityArticle {
  id: string;
  title: string;
  summary: string;
  topic: ArticleTopic;
  topicLabel: string;
  authorName: string;
  ownerId?: string;
  isOwner?: boolean;
  readTimeMinutes: number;
  coverUrl: string;
  body: string;
  keyTakeaways: string[];
  publishedAt: string;
}

export type BusinessApplicationType =
  | 'waste_generator'
  | 'collector'
  | 'transporter_or_transfer_operator'
  | 'sorter_or_recycler'
  | 'buyer_or_end_market'
  | 'disposal_operator';

export type BusinessSetupType =
  | 'registered_company'
  | 'cooperative'
  | 'informal_or_individual';

export type BusinessApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface BusinessApplicationLocation {
  address: string;
  neighborhood?: string;
  lat: number;
  lng: number;
}

export interface BusinessApplication {
  id: string;
  member_id: string;
  business_name: string;
  description: string;
  type: BusinessApplicationType;
  setup: BusinessSetupType;
  contact_person: string;
  email: string;
  phone: string;
  location: BusinessApplicationLocation;
  agreed: boolean;
  status: BusinessApplicationStatus;
  verified: boolean;
  details: Record<string, unknown>;
  rejection_reason?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface BusinessApplicationPayload {
  business_name: string;
  description: string;
  type: BusinessApplicationType;
  setup: BusinessSetupType;
  contact_person: string;
  email: string;
  phone: string;
  location: BusinessApplicationLocation;
  agreed: boolean;
}
