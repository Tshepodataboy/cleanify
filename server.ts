import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ArticleTopic,
  AuthUser,
  BusinessApplication,
  BusinessApplicationLocation,
  BusinessApplicationPayload,
  BusinessApplicationStatus,
  BusinessApplicationType,
  BusinessSetupType,
  CleanupEvent,
  CleanupSpot,
  CommunityArticle,
  EventComment,
  EventVolunteer,
  GeocodeResult,
  NicheCategoryId,
  RecycleMaterial,
  RecyclableListing,
  RecyclableOffer,
  RecyclingCompany,
  RecyclingMaterialRate,
  RouteProfile,
  RouteResult,
  SpotPriority,
  SpotStatus,
  UserAccountType,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'community.json');
const STORAGE_BUCKET = 'cleanup-photos';

interface StoreState {
  spots: CleanupSpot[];
  events: CleanupEvent[];
}

interface SpotRow {
  id: string;
  title: string;
  description: string;
  address: string;
  neighborhood: string;
  lat: number;
  lng: number;
  priority: SpotPriority;
  status: SpotStatus;
  waste_types: string[] | null;
  photo_url: string;
  after_photo_url: string | null;
  reported_by: string;
  created_at: string;
  cleaned_at: string | null;
  bags_collected: number | null;
  upvotes: number;
}

interface EventRow {
  id: string;
  spot_id: string | null;
  title: string;
  description: string;
  location_name: string;
  meeting_point: string;
  lat: number;
  lng: number;
  date: string;
  start_time: string;
  duration_hours: number;
  organizer: string;
  supplies_provided: string[] | null;
  max_volunteers: number;
  volunteers: EventVolunteer[] | null;
  comments: EventComment[] | null;
  banner_url: string;
  created_at: string;
}

function spotToRow(spot: CleanupSpot): SpotRow {
  return {
    id: spot.id,
    title: spot.title,
    description: spot.description,
    address: spot.address,
    neighborhood: spot.neighborhood,
    lat: spot.lat,
    lng: spot.lng,
    priority: spot.priority,
    status: spot.status,
    waste_types: spot.wasteTypes,
    photo_url: spot.photoUrl,
    after_photo_url: spot.afterPhotoUrl ?? null,
    reported_by: spot.reportedBy,
    created_at: spot.createdAt,
    cleaned_at: spot.cleanedAt ?? null,
    bags_collected: typeof spot.bagsCollected === 'number' ? spot.bagsCollected : null,
    upvotes: spot.upvotes,
  };
}

function rowToSpot(row: SpotRow): CleanupSpot {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    address: row.address,
    neighborhood: row.neighborhood ?? 'Neighborhood',
    lat: Number(row.lat),
    lng: Number(row.lng),
    priority: row.priority,
    status: row.status,
    wasteTypes: Array.isArray(row.waste_types) ? row.waste_types : ['Plastics'],
    photoUrl: row.photo_url,
    afterPhotoUrl: row.after_photo_url ?? undefined,
    reportedBy: row.reported_by ?? 'Community Member',
    createdAt: row.created_at,
    cleanedAt: row.cleaned_at ?? undefined,
    bagsCollected: typeof row.bags_collected === 'number' ? row.bags_collected : undefined,
    upvotes: Number(row.upvotes) || 1,
  };
}

function eventToRow(event: CleanupEvent): EventRow {
  return {
    id: event.id,
    spot_id: event.spotId ?? null,
    title: event.title,
    description: event.description,
    location_name: event.locationName,
    meeting_point: event.meetingPoint,
    lat: event.lat,
    lng: event.lng,
    date: event.date,
    start_time: event.startTime,
    duration_hours: event.durationHours,
    organizer: event.organizer,
    supplies_provided: event.suppliesProvided,
    max_volunteers: event.maxVolunteers,
    volunteers: event.volunteers,
    comments: event.comments,
    banner_url: event.bannerUrl,
    created_at: event.createdAt,
  };
}

function rowToEvent(row: EventRow): CleanupEvent {
  const volunteers = Array.isArray(row.volunteers) ? row.volunteers : [];
  return {
    id: row.id,
    spotId: row.spot_id ?? undefined,
    title: row.title,
    description: row.description ?? '',
    locationName: row.location_name,
    meetingPoint: row.meeting_point ?? '',
    lat: Number(row.lat),
    lng: Number(row.lng),
    date: row.date,
    startTime: row.start_time,
    durationHours: Number(row.duration_hours) || 2,
    organizer: row.organizer ?? 'Neighborhood Host',
    suppliesProvided: Array.isArray(row.supplies_provided) ? row.supplies_provided : [],
    maxVolunteers: Number(row.max_volunteers) || 15,
    volunteerCount: volunteers.length,
    volunteers,
    comments: Array.isArray(row.comments) ? row.comments : [],
    bannerUrl: row.banner_url,
    createdAt: row.created_at,
  };
}

function sanitizeImageInput(input: unknown, fallback: string): string {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/src/assets/images/')) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return trimmed;
  } catch {
    // Reject invalid URLs
  }
  return fallback;
}

function createInitialSeed(): StoreState {
  const now = Date.now();
  const iso = (offsetHours: number) => new Date(now + offsetHours * 3600_000).toISOString();
  const futureDate = (daysAhead: number) => {
    const d = new Date(now + daysAhead * 86400_000);
    return d.toISOString().slice(0, 10);
  };

  const spots: CleanupSpot[] = [
    {
      id: 'spot-jhb-spruit-01',
      title: 'Braamfontein Spruit Stormwater Bank',
      description:
        'Heavy summer rain washed a dense band of plastic cold-drink bottles, snack packets, and polystyrene trays onto the grassy bank below the footpath.',
      address: '12 Rustenburg Rd, Emmarentia, Johannesburg',
      neighborhood: 'Emmarentia, Johannesburg',
      lat: -26.1538,
      lng: 28.0074,
      priority: 'high',
      status: 'scheduled',
      wasteTypes: ['Plastics', 'Packaging'],
      photoUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
      reportedBy: 'Thabo Mokoena',
      createdAt: iso(-38),
      upvotes: 18,
    },
    {
      id: 'spot-cpt-promenade-02',
      title: 'Mouille Point Stone Wall Dumping',
      description:
        'Discarded cardboard boxes, beverage tins, and takeaway wrappers piled beside the coastal park footpath and stone retaining wall.',
      address: 'Beach Rd & Granger Bay Blvd, Mouille Point, Cape Town',
      neighborhood: 'Mouille Point, Cape Town',
      lat: -33.9006,
      lng: 18.4044,
      priority: 'high',
      status: 'needs_cleanup',
      wasteTypes: ['Packaging', 'Glass & Metal'],
      photoUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      reportedBy: 'Nomsa Dlamini',
      createdAt: iso(-16),
      upvotes: 12,
    },
    {
      id: 'spot-dbn-umngeni-03',
      title: 'uMngeni Estuary Drift & Nylon Rope',
      description:
        'Tidal surge pushed tangled nylon fishing rope, crates, and weathered plastic bottles between the rocks along the lower harbor walkway.',
      address: 'Riverside Rd Seawall, Blue Lagoon, Durban',
      neighborhood: 'Blue Lagoon, Durban',
      lat: -29.8112,
      lng: 31.0368,
      priority: 'medium',
      status: 'needs_cleanup',
      wasteTypes: ['Marine Drift', 'Plastics'],
      photoUrl: '/src/assets/images/spot_coastal_drift_1795254462455.jpg',
      reportedBy: 'Kagiso Sithole',
      createdAt: iso(-9),
      upvotes: 9,
    },
    {
      id: 'spot-pta-apies-04',
      title: 'Apies River Greenway Path',
      description:
        'Cleared 700 meters of verge litter and overflowing bin spillover during Saturday morning community sweep. Walkway and lawns are spotless.',
      address: 'Nelson Mandela Dr Path, Sunnyside, Pretoria',
      neighborhood: 'Sunnyside, Pretoria',
      lat: -25.7521,
      lng: 28.2035,
      priority: 'low',
      status: 'cleaned',
      wasteTypes: ['Plastics', 'Packaging'],
      photoUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      afterPhotoUrl: '/src/assets/images/spot_alley_cleaned_1795254462196.jpg',
      reportedBy: 'Annelize van der Merwe',
      createdAt: iso(-110),
      cleanedAt: iso(-28),
      bagsCollected: 14,
      upvotes: 26,
    },
    {
      id: 'spot-jhb-zoolake-05',
      title: 'Zoo Lake Lawn & Stormwater Inlet Litter',
      description:
        'Weekend picnic wrappers, cold-drink cans, and bottle caps collecting along the Zoo Lake island bridge and stormwater grates.',
      address: 'Jan Smuts Ave & Westworld Way, Saxonwold, Johannesburg',
      neighborhood: 'Saxonwold, Johannesburg',
      lat: -26.1567,
      lng: 28.0319,
      priority: 'high',
      status: 'scheduled',
      wasteTypes: ['Plastics', 'Glass & Metal'],
      photoUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
      reportedBy: 'Mpho Nkosi',
      createdAt: iso(-22),
      upvotes: 15,
    },
    {
      id: 'spot-jhb-maboneng-06',
      title: 'Fox Street Alley & Park Verge Dumping',
      description:
        'Discarded takeaway containers, cardboard cartons, and broken glass bottles piling along the service lane near Albrecht Park.',
      address: '264 Fox St, Maboneng, Johannesburg',
      neighborhood: 'Maboneng, Johannesburg',
      lat: -26.2046,
      lng: 28.0596,
      priority: 'high',
      status: 'scheduled',
      wasteTypes: ['Packaging', 'Plastics'],
      photoUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      reportedBy: 'Kabelo Mahlangu',
      createdAt: iso(-14),
      upvotes: 11,
    },
    {
      id: 'spot-jhb-melville-07',
      title: 'Melville Koppies East Fence Footpath',
      description:
        'Windblown carrier bags and dumped garden sacks tangled along the eastern perimeter fence bordering Kafue Road.',
      address: 'Judith Rd & Kafue Rd, Melville, Johannesburg',
      neighborhood: 'Melville, Johannesburg',
      lat: -26.1705,
      lng: 28.0005,
      priority: 'medium',
      status: 'scheduled',
      wasteTypes: ['Plastics', 'Packaging'],
      photoUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
      reportedBy: 'Claire van Wyk',
      createdAt: iso(-11),
      upvotes: 8,
    },
    {
      id: 'spot-pta-muckleneuk-08',
      title: 'Walkerspruit Feeder & Sanctuary Fence',
      description:
        'Stormwater runoff carried PET bottles and foam trays into the reeds bordering Austin Roberts Bird Sanctuary.',
      address: '249 Boshoff St, Muckleneuk, Pretoria',
      neighborhood: 'Muckleneuk, Pretoria',
      lat: -25.7745,
      lng: 28.2218,
      priority: 'high',
      status: 'scheduled',
      wasteTypes: ['Plastics', 'Packaging'],
      photoUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
      reportedBy: 'Ruan Pretorius',
      createdAt: iso(-20),
      upvotes: 17,
    },
    {
      id: 'spot-pta-hatfield-09',
      title: 'Burnett Street & Springbok Park Verge',
      description:
        'Overflowing commuter bins, flyers, and crushed beverage tins scattered between the station walkway and Springbok Park.',
      address: 'Burnett St & Grosvenor St, Hatfield, Pretoria',
      neighborhood: 'Hatfield, Pretoria',
      lat: -25.7484,
      lng: 28.2381,
      priority: 'high',
      status: 'scheduled',
      wasteTypes: ['Packaging', 'Glass & Metal'],
      photoUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      reportedBy: 'Tumi Mashaba',
      createdAt: iso(-13),
      upvotes: 14,
    },
    {
      id: 'spot-pta-moreleta-10',
      title: 'Moreleta Spruit Boardwalk Catchments',
      description:
        'Plastic bottles and wrappers snagged beneath the timber stream crossing inside Moreleta Kloof.',
      address: 'Helios St, Moreleta Park, Pretoria',
      neighborhood: 'Moreleta Park, Pretoria',
      lat: -25.8168,
      lng: 28.2889,
      priority: 'medium',
      status: 'scheduled',
      wasteTypes: ['Plastics', 'Glass & Metal'],
      photoUrl: '/src/assets/images/spot_coastal_drift_1795254462455.jpg',
      reportedBy: 'Lindiwe Mabena',
      createdAt: iso(-7),
      upvotes: 10,
    },
    {
      id: 'spot-pta-brooklyn-11',
      title: 'Magnolia Dell Creek Bank Overflow',
      description:
        'Post-market food containers and plastic cups drifting toward the Walkerspruit channel in Magnolia Dell.',
      address: 'Queen Wilhelmina Dr, Brooklyn, Pretoria',
      neighborhood: 'Brooklyn, Pretoria',
      lat: -25.7647,
      lng: 28.2259,
      priority: 'medium',
      status: 'scheduled',
      wasteTypes: ['Plastics', 'Packaging'],
      photoUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      reportedBy: 'Annelize van der Merwe',
      createdAt: iso(-6),
      upvotes: 9,
    },
    {
      id: 'spot-uk-camden-12',
      title: 'Camden Lock Canal Towpath Litter',
      description:
        'Floating beverage cans, takeaway coffee cups, and snack wrappers trapped along the lock basin reeds and brick towpath wall.',
      address: "Regent's Canal Towpath, Camden Town, London, United Kingdom",
      neighborhood: 'Camden Town, London',
      lat: 51.5416,
      lng: -0.1469,
      priority: 'high',
      status: 'scheduled',
      wasteTypes: ['Plastics', 'Glass & Metal'],
      photoUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
      reportedBy: 'Oliver Bennett',
      createdAt: iso(-18),
      upvotes: 19,
    },
    {
      id: 'spot-us-sf-13',
      title: 'Embarcadero Pier Drift & Packaging',
      description:
        'Bay wind pushed food wrappers, foam cups, and tangled twine beneath the waterfront promenade railing near Pier 45.',
      address: 'Pier 45 Walkway, Embarcadero, San Francisco, United States',
      neighborhood: 'Embarcadero, San Francisco',
      lat: 37.8087,
      lng: -122.4098,
      priority: 'high',
      status: 'scheduled',
      wasteTypes: ['Marine Drift', 'Packaging'],
      photoUrl: '/src/assets/images/spot_coastal_drift_1795254462455.jpg',
      reportedBy: 'Maya Lin',
      createdAt: iso(-12),
      upvotes: 22,
    },
    {
      id: 'spot-jp-asakusa-14',
      title: 'Sumida River Terrace Plastics',
      description:
        'Windblown PET bottles and festival packaging caught along the lower embankment stairs near Sumida Park.',
      address: 'Sumida Park Terrace, Asakusa, Tokyo, Japan',
      neighborhood: 'Asakusa, Tokyo',
      lat: 35.7117,
      lng: 139.8005,
      priority: 'medium',
      status: 'scheduled',
      wasteTypes: ['Plastics', 'Packaging'],
      photoUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
      reportedBy: 'Kenji Takahashi',
      createdAt: iso(-10),
      upvotes: 16,
    },
    {
      id: 'spot-au-bondi-15',
      title: 'Bondi Headland Coastal Steps Drift',
      description:
        'Microplastics, bottle caps, and discarded picnic packaging scattered in the coastal shrubs above the southern headland stairs.',
      address: 'Notts Ave & Bondi Coastal Walk, Bondi Beach, Sydney, Australia',
      neighborhood: 'Bondi Beach, Sydney',
      lat: -33.8915,
      lng: 151.2767,
      priority: 'high',
      status: 'scheduled',
      wasteTypes: ['Marine Drift', 'Plastics'],
      photoUrl: '/src/assets/images/spot_coastal_drift_1795254462455.jpg',
      reportedBy: 'Chloe Mitchell',
      createdAt: iso(-8),
      upvotes: 21,
    },
    {
      id: 'spot-ke-westlands-16',
      title: 'Karura Edge Stream & Footbridge Plastics',
      description:
        'Heavy afternoon runoff carried plastic sachets, bottles, and packaging into the culvert beside the Westlands trailhead.',
      address: 'Limuru Rd Trailhead, Westlands, Nairobi, Kenya',
      neighborhood: 'Westlands, Nairobi',
      lat: -1.2519,
      lng: 36.8245,
      priority: 'high',
      status: 'scheduled',
      wasteTypes: ['Plastics', 'Packaging'],
      photoUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      reportedBy: 'Amina Wanjiku',
      createdAt: iso(-15),
      upvotes: 17,
    },
    {
      id: 'spot-br-vilamariana-17',
      title: 'Ibirapuera Perimeter Creek Restoration',
      description:
        'Volunteers cleared 450 meters of creek bank along Gate 7 and separated aluminum cans and PET plastics for cooperative recycling.',
      address: 'Av. República do Líbano, Vila Mariana, São Paulo, Brazil',
      neighborhood: 'Vila Mariana, São Paulo',
      lat: -23.5874,
      lng: -46.6576,
      priority: 'low',
      status: 'cleaned',
      wasteTypes: ['Plastics', 'Glass & Metal'],
      photoUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      afterPhotoUrl: '/src/assets/images/spot_alley_cleaned_1795254462196.jpg',
      reportedBy: 'Lucas Ferreira',
      createdAt: iso(-96),
      cleanedAt: iso(-19),
      bagsCollected: 18,
      upvotes: 29,
    },
  ];

  const events: CleanupEvent[] = [
    {
      id: 'event-jhb-spruit-01',
      spotId: 'spot-jhb-spruit-01',
      title: 'Saturday Braamfontein Spruit Sweep',
      description:
        'Join Johannesburg neighbors for a 2-hour riverfront cleanup along the Emmarentia stretch of the Spruit. We will separate PET plastics and cans for local recycling buy-back.',
      locationName: 'Emmarentia, Johannesburg',
      meetingPoint: 'Meet at the wooden benches beside Emmarentia Dam lower parking',
      lat: -26.1538,
      lng: 28.0074,
      date: futureDate(3),
      startTime: '08:30',
      durationHours: 2,
      organizer: 'Thabo Mokoena',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers'],
      maxVolunteers: 20,
      volunteers: [
        { id: 'v-1', name: 'Thabo Mokoena', joinedAt: iso(-30) },
        { id: 'v-2', name: 'Lerato Molefe', joinedAt: iso(-24) },
        { id: 'v-3', name: 'Pieter Botha', joinedAt: iso(-18) },
        { id: 'v-4', name: 'Zanele Khumalo', joinedAt: iso(-11) },
        { id: 'v-5', name: 'Sipho Ndlovu', joinedAt: iso(-5) },
      ],
      comments: [
        {
          id: 'c-1',
          author: 'Thabo Mokoena',
          text: 'Bringing 30 pairs of heavy-duty gloves and clear bags for recyclables. Closed shoes recommended near the riverbank.',
          createdAt: iso(-22),
        },
        {
          id: 'c-2',
          author: 'Lerato Molefe',
          text: 'City Parks confirmed they will collect the stacked bags from the Rustenburg Rd gate at 11:30.',
          createdAt: iso(-10),
        },
      ],
      bannerUrl: '/src/assets/images/event_community_cleanup_1795254462822.jpg',
      createdAt: iso(-32),
    },
    {
      id: 'event-jhb-zoolake-04',
      spotId: 'spot-jhb-zoolake-05',
      title: 'Zoo Lake & Saxonwold Parkway Sweep',
      description:
        'Morning community blitz around Zoo Lake lawns, the island footbridge, and Jan Smuts stormwater grates to keep plastics out of the upper Spruit.',
      locationName: 'Saxonwold, Johannesburg',
      meetingPoint: 'Zoo Lake Boathouse main lawn beside the stone kiosk',
      lat: -26.1567,
      lng: 28.0319,
      date: futureDate(2),
      startTime: '08:00',
      durationHours: 2,
      organizer: 'Mpho Nkosi',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers', 'Recycling Sacks'],
      maxVolunteers: 24,
      volunteers: [
        { id: 'v-11', name: 'Mpho Nkosi', joinedAt: iso(-20) },
        { id: 'v-12', name: 'Karabo Molepo', joinedAt: iso(-16) },
        { id: 'v-13', name: 'David Goldstein', joinedAt: iso(-12) },
        { id: 'v-14', name: 'Naledi Tau', joinedAt: iso(-9) },
        { id: 'v-15', name: 'Sbusiso Khumalo', joinedAt: iso(-4) },
      ],
      comments: [
        {
          id: 'c-4',
          author: 'Mpho Nkosi',
          text: 'Meet near the boathouse steps from 07:45 — extra clear bags for glass and cans will be on hand.',
          createdAt: iso(-14),
        },
      ],
      bannerUrl: '/src/assets/images/event_community_cleanup_1795254462822.jpg',
      createdAt: iso(-21),
    },
    {
      id: 'event-jhb-maboneng-05',
      spotId: 'spot-jhb-maboneng-06',
      title: 'Maboneng & Fox Street Sidewalk Clean',
      description:
        'Inner-city Johannesburg sweep covering Fox Street, Albrecht Park verges, and adjacent storm drains with sorted recycling hubs.',
      locationName: 'Maboneng, Johannesburg',
      meetingPoint: 'Arts on Main courtyard entrance on Fox Street',
      lat: -26.2046,
      lng: 28.0596,
      date: futureDate(4),
      startTime: '09:00',
      durationHours: 2.5,
      organizer: 'Kabelo Mahlangu',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Brooms & Dustpans', 'Water Station'],
      maxVolunteers: 18,
      volunteers: [
        { id: 'v-16', name: 'Kabelo Mahlangu', joinedAt: iso(-14) },
        { id: 'v-17', name: 'Ayanda Zulu', joinedAt: iso(-10) },
        { id: 'v-18', name: 'Tshepo Radebe', joinedAt: iso(-6) },
      ],
      comments: [
        {
          id: 'c-5',
          author: 'Kabelo Mahlangu',
          text: 'Local coffee cart is sponsoring free iced rooibos for everyone on the morning shift.',
          createdAt: iso(-8),
        },
      ],
      bannerUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      createdAt: iso(-14),
    },
    {
      id: 'event-jhb-melville-06',
      spotId: 'spot-jhb-melville-07',
      title: 'Melville Koppies Ridge Perimeter Care',
      description:
        'Clear windblown plastics and dumped sacks along the Melville Koppies East fence and trail edge ahead of dry winter winds.',
      locationName: 'Melville, Johannesburg',
      meetingPoint: 'Melville Koppies East gate opposite Kafue Road',
      lat: -26.1705,
      lng: 28.0005,
      date: futureDate(6),
      startTime: '07:30',
      durationHours: 2,
      organizer: 'Claire van Wyk',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'First Aid Kit'],
      maxVolunteers: 16,
      volunteers: [
        { id: 'v-19', name: 'Claire van Wyk', joinedAt: iso(-11) },
        { id: 'v-20', name: 'Siyabonga Mthembu', joinedAt: iso(-6) },
      ],
      comments: [],
      bannerUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
      createdAt: iso(-11),
    },
    {
      id: 'event-pta-muckleneuk-07',
      spotId: 'spot-pta-muckleneuk-08',
      title: 'Austin Roberts Bird Sanctuary Creek Sweep',
      description:
        'Pretoria volunteers clearing stormwater plastics and foam trays from the Walkerspruit feeder reeds bordering the bird sanctuary.',
      locationName: 'Muckleneuk, Pretoria',
      meetingPoint: 'Main gate parking off Boshoff Street, New Muckleneuk',
      lat: -25.7745,
      lng: 28.2218,
      date: futureDate(2),
      startTime: '07:30',
      durationHours: 2,
      organizer: 'Ruan Pretorius',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers', 'Refreshments'],
      maxVolunteers: 20,
      volunteers: [
        { id: 'v-21', name: 'Ruan Pretorius', joinedAt: iso(-19) },
        { id: 'v-22', name: 'Dineo Lekalakala', joinedAt: iso(-15) },
        { id: 'v-23', name: 'Hendrik Coetzee', joinedAt: iso(-9) },
        { id: 'v-24', name: 'Palesa Modise', joinedAt: iso(-5) },
      ],
      comments: [
        {
          id: 'c-6',
          author: 'Ruan Pretorius',
          text: 'Bring sun hats and old takkies — we will stay on the outer banks along Boshoff St.',
          createdAt: iso(-12),
        },
      ],
      bannerUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
      createdAt: iso(-20),
    },
    {
      id: 'event-pta-hatfield-08',
      spotId: 'spot-pta-hatfield-09',
      title: 'Hatfield Corridor & Springbok Park Blitz',
      description:
        'Student and resident crew tackling pavement litter, flyers, and beverage cans between Burnett Street and Springbok Park.',
      locationName: 'Hatfield, Pretoria',
      meetingPoint: 'Springbok Park northern stone gate on Pretorius Street',
      lat: -25.7484,
      lng: 28.2381,
      date: futureDate(5),
      startTime: '08:30',
      durationHours: 2,
      organizer: 'Tumi Mashaba',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers', 'Recycling Sacks'],
      maxVolunteers: 25,
      volunteers: [
        { id: 'v-25', name: 'Tumi Mashaba', joinedAt: iso(-13) },
        { id: 'v-26', name: 'Lesedi Mokoena', joinedAt: iso(-9) },
        { id: 'v-27', name: 'Jaco van der Walt', joinedAt: iso(-7) },
        { id: 'v-28', name: 'Refilwe Baloyi', joinedAt: iso(-3) },
      ],
      comments: [
        {
          id: 'c-7',
          author: 'Tumi Mashaba',
          text: 'Tshwane Waste team will meet us by the Pretorius St lay-by at 10:30 to haul recyclables.',
          createdAt: iso(-6),
        },
      ],
      bannerUrl: '/src/assets/images/event_community_cleanup_1795254462822.jpg',
      createdAt: iso(-13),
    },
    {
      id: 'event-pta-moreleta-09',
      spotId: 'spot-pta-moreleta-10',
      title: 'Moreleta Kloof Stream & Trail Care',
      description:
        'Morning stream-bank cleanup along the Moreleta Spruit wooden boardwalk and outer trail fence, sorting glass and plastics for local recyclers.',
      locationName: 'Moreleta Park, Pretoria',
      meetingPoint: 'Moreleta Kloof Nature Reserve reception gate on Helios Street',
      lat: -25.8168,
      lng: 28.2889,
      date: futureDate(8),
      startTime: '08:00',
      durationHours: 2.5,
      organizer: 'Lindiwe Mabena',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'First Aid Kit', 'Water Refill'],
      maxVolunteers: 18,
      volunteers: [
        { id: 'v-29', name: 'Lindiwe Mabena', joinedAt: iso(-7) },
        { id: 'v-30', name: 'Marthinus Botha', joinedAt: iso(-4) },
      ],
      comments: [],
      bannerUrl: '/src/assets/images/spot_coastal_drift_1795254462455.jpg',
      createdAt: iso(-7),
    },
    {
      id: 'event-pta-brooklyn-10',
      spotId: 'spot-pta-brooklyn-11',
      title: 'Magnolia Dell & Brooklyn Creek Sweep',
      description:
        'Weekend morning sweep along the Walkerspruit lawns in Magnolia Dell Park, clearing cups and food packaging before highveld rains.',
      locationName: 'Brooklyn, Pretoria',
      meetingPoint: 'Magnolia Dell footbridge beside Queen Wilhelmina Drive parking',
      lat: -25.7647,
      lng: 28.2259,
      date: futureDate(10),
      startTime: '08:30',
      durationHours: 2,
      organizer: 'Annelize van der Merwe',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers'],
      maxVolunteers: 16,
      volunteers: [
        { id: 'v-31', name: 'Annelize van der Merwe', joinedAt: iso(-6) },
        { id: 'v-32', name: 'Kagiso Mahlangu', joinedAt: iso(-3) },
      ],
      comments: [],
      bannerUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      createdAt: iso(-6),
    },
    {
      id: 'event-cpt-mouille-02',
      spotId: 'spot-cpt-promenade-02',
      title: 'Mouille Point Coastal Wall Blitz',
      description:
        'Early evening sweep targeting dumped cardboard and beverage containers along the Mouille Point park path before weekend winds blow debris into Table Bay.',
      locationName: 'Mouille Point, Cape Town',
      meetingPoint: 'Stone wall steps opposite Mouille Point Lighthouse',
      lat: -33.9006,
      lng: 18.4044,
      date: futureDate(5),
      startTime: '17:00',
      durationHours: 1.5,
      organizer: 'Nomsa Dlamini',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'First Aid Kit'],
      maxVolunteers: 14,
      volunteers: [
        { id: 'v-6', name: 'Nomsa Dlamini', joinedAt: iso(-15) },
        { id: 'v-7', name: 'Tariq Abrahams', joinedAt: iso(-8) },
      ],
      comments: [
        {
          id: 'c-3',
          author: 'Nomsa Dlamini',
          text: 'Extra water refills and recycling sacks will be waiting at the lighthouse bench.',
          createdAt: iso(-7),
        },
      ],
      bannerUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      createdAt: iso(-15),
    },
    {
      id: 'event-dbn-umngeni-03',
      spotId: 'spot-dbn-umngeni-03',
      title: 'Blue Lagoon uMngeni Estuary Recovery',
      description:
        'Low-tide coastal crew clearing trapped fishing rope, crates, and plastics along the rocky uMngeni mouth. Please wear sturdy closed shoes with grip.',
      locationName: 'Blue Lagoon, Durban',
      meetingPoint: 'Public walkway overlook at Riverside Rd & Blue Lagoon',
      lat: -29.8112,
      lng: 31.0368,
      date: futureDate(9),
      startTime: '08:00',
      durationHours: 2.5,
      organizer: 'Kagiso Sithole',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers', 'Refreshments'],
      maxVolunteers: 18,
      volunteers: [
        { id: 'v-8', name: 'Kagiso Sithole', joinedAt: iso(-8) },
        { id: 'v-9', name: 'Priya Naidoo', joinedAt: iso(-4) },
        { id: 'v-10', name: 'Bongani Zulu', joinedAt: iso(-2) },
      ],
      comments: [],
      bannerUrl: '/src/assets/images/spot_coastal_drift_1795254462455.jpg',
      createdAt: iso(-8),
    },
    {
      id: 'event-uk-camden-11',
      spotId: 'spot-uk-camden-12',
      title: "Regent's Canal Towpath & Lock Cleanup",
      description:
        'Weekend canal-side sweep in Camden Town using long-reach grabbers to clear floating plastics and recyclable cans before lock maintenance.',
      locationName: 'Camden Town, London',
      meetingPoint: 'Camden Lock footbridge beside Chalk Farm Road entrance',
      lat: 51.5416,
      lng: -0.1469,
      date: futureDate(3),
      startTime: '10:00',
      durationHours: 2,
      organizer: 'Oliver Bennett',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers'],
      maxVolunteers: 20,
      volunteers: [
        { id: 'v-33', name: 'Oliver Bennett', joinedAt: iso(-16) },
        { id: 'v-34', name: 'Sophie Clarke', joinedAt: iso(-12) },
        { id: 'v-35', name: 'Liam Patel', joinedAt: iso(-6) },
      ],
      comments: [],
      bannerUrl: '/src/assets/images/event_community_cleanup_1795254462822.jpg',
      createdAt: iso(-16),
    },
    {
      id: 'event-us-sf-12',
      spotId: 'spot-us-sf-13',
      title: 'San Francisco Waterfront & Pier 45 Sweep',
      description:
        'Join neighbors along the Embarcadero to remove windblown plastics, fishing twine, and micro-debris from waterfront planters and seawalls.',
      locationName: 'Embarcadero, San Francisco',
      meetingPoint: 'Pier 45 plaza bench facing Aquatic Park Cove',
      lat: 37.8087,
      lng: -122.4098,
      date: futureDate(4),
      startTime: '09:30',
      durationHours: 2,
      organizer: 'Maya Lin',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers', 'Refreshments'],
      maxVolunteers: 24,
      volunteers: [
        { id: 'v-36', name: 'Maya Lin', joinedAt: iso(-11) },
        { id: 'v-37', name: 'Jordan Brooks', joinedAt: iso(-8) },
        { id: 'v-38', name: 'Elena Gomez', joinedAt: iso(-4) },
      ],
      comments: [],
      bannerUrl: '/src/assets/images/spot_coastal_drift_1795254462455.jpg',
      createdAt: iso(-12),
    },
    {
      id: 'event-jp-asakusa-13',
      spotId: 'spot-jp-asakusa-14',
      title: 'Sumida Riverbank & Asakusa Morning Clean',
      description:
        'Early morning community walk sorting PET bottles, burnable litter, and aluminum cans along the Sumida River pedestrian terrace.',
      locationName: 'Asakusa, Tokyo',
      meetingPoint: 'Sumida Park south promenade steps near Azuma Bridge',
      lat: 35.7117,
      lng: 139.8005,
      date: futureDate(6),
      startTime: '08:00',
      durationHours: 1.5,
      organizer: 'Kenji Takahashi',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers'],
      maxVolunteers: 18,
      volunteers: [
        { id: 'v-39', name: 'Kenji Takahashi', joinedAt: iso(-10) },
        { id: 'v-40', name: 'Yumi Sato', joinedAt: iso(-5) },
      ],
      comments: [],
      bannerUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
      createdAt: iso(-10),
    },
    {
      id: 'event-au-bondi-14',
      spotId: 'spot-au-bondi-15',
      title: 'Bondi Coastal Walk & Headland Rescue',
      description:
        'Clearing coastal bushland and sandstone steps along the Bondi south headland to prevent plastics from washing into the marine reserve.',
      locationName: 'Bondi Beach, Sydney',
      meetingPoint: 'South Bondi headland stairs beside Notts Ave lookout',
      lat: -33.8915,
      lng: 151.2767,
      date: futureDate(7),
      startTime: '07:30',
      durationHours: 2,
      organizer: 'Chloe Mitchell',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'First Aid Kit', 'Refreshments'],
      maxVolunteers: 22,
      volunteers: [
        { id: 'v-41', name: 'Chloe Mitchell', joinedAt: iso(-8) },
        { id: 'v-42', name: 'Liam Fraser', joinedAt: iso(-3) },
      ],
      comments: [],
      bannerUrl: '/src/assets/images/spot_coastal_drift_1795254462455.jpg',
      createdAt: iso(-8),
    },
    {
      id: 'event-ke-westlands-15',
      spotId: 'spot-ke-westlands-16',
      title: 'Nairobi Westlands Stream & Trail Care',
      description:
        'Community effort to clear stormwater plastics from the stream culvert bordering Karura Forest and sort PET for local upcycling.',
      locationName: 'Westlands, Nairobi',
      meetingPoint: 'Limuru Road trailhead gate beside the pedestrian bridge',
      lat: -1.2519,
      lng: 36.8245,
      date: futureDate(5),
      startTime: '08:30',
      durationHours: 2.5,
      organizer: 'Amina Wanjiku',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers', 'Water Station'],
      maxVolunteers: 20,
      volunteers: [
        { id: 'v-43', name: 'Amina Wanjiku', joinedAt: iso(-14) },
        { id: 'v-44', name: 'Brian Ochieng', joinedAt: iso(-9) },
        { id: 'v-45', name: 'Grace Muthoni', joinedAt: iso(-4) },
      ],
      comments: [],
      bannerUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
      createdAt: iso(-14),
    },
  ];

  return { spots, events };
}

class CommunityStore {
  private state: StoreState;
  private supabase: SupabaseClient | null = null;
  private supabaseSeeded = false;

  constructor() {
    this.state = this.loadFromDisk();
    const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)?.trim();
    const supabaseKey = (
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
    )?.trim();

    if (supabaseUrl && supabaseKey) {
      this.supabase = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false },
      });
      console.log('Supabase client configured for CleanCommons backend persistence.');
    }
  }

  isSupabaseEnabled(): boolean {
    return Boolean(this.supabase);
  }

  private loadFromDisk(): StoreState {
    const seed = createInitialSeed();
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        const parsed = JSON.parse(raw) as StoreState;
        if (Array.isArray(parsed.spots) && Array.isArray(parsed.events)) {
          const existingSpotIds = new Set(parsed.spots.map((s) => s.id));
          const existingEventIds = new Set(parsed.events.map((e) => e.id));
          const missingSpots = seed.spots.filter((s) => !existingSpotIds.has(s.id));
          const missingEvents = seed.events.filter((e) => !existingEventIds.has(e.id));
          if (missingSpots.length > 0 || missingEvents.length > 0) {
            const merged: StoreState = {
              spots: [...parsed.spots, ...missingSpots],
              events: [...parsed.events, ...missingEvents],
            };
            this.saveToDisk(merged);
            return merged;
          }
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to read local store, re-seeding:', err);
    }
    this.saveToDisk(seed);
    return seed;
  }

  private saveToDisk(nextState: StoreState): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(nextState, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist store to disk:', err);
    }
  }

  private async maybeSeedSupabase(): Promise<void> {
    if (!this.supabase || this.supabaseSeeded) return;
    try {
      const legacySpotIds = [
        'spot-riverbank-01',
        'spot-underpass-02',
        'spot-seawall-03',
        'spot-alley-04',
      ];
      const legacyEventIds = [
        'event-eastbank-01',
        'event-underpass-02',
        'event-seawall-03',
      ];

      const { data: legacyRows } = await this.supabase
        .from('cleanup_spots')
        .select('id')
        .in('id', legacySpotIds);

      const seed = createInitialSeed();

      if (Array.isArray(legacyRows) && legacyRows.length > 0) {
        await this.supabase.from('cleanup_events').delete().in('id', legacyEventIds);
        await this.supabase.from('cleanup_spots').delete().in('id', legacySpotIds);
        await this.supabase.from('cleanup_spots').upsert(seed.spots.map(spotToRow));
        await this.supabase.from('cleanup_events').upsert(seed.events.map(eventToRow));
        this.supabaseSeeded = true;
        return;
      }

      const seedSpotIds = seed.spots.map((s) => s.id);
      const seedEventIds = seed.events.map((e) => e.id);

      const [{ data: existingSpots, error: spotsErr }, { data: existingEvents, error: eventsErr }] =
        await Promise.all([
          this.supabase.from('cleanup_spots').select('id').in('id', seedSpotIds),
          this.supabase.from('cleanup_events').select('id').in('id', seedEventIds),
        ]);

      if (spotsErr || eventsErr) return;

      const existingSpotSet = new Set((existingSpots || []).map((r: { id: string }) => r.id));
      const existingEventSet = new Set((existingEvents || []).map((r: { id: string }) => r.id));

      const missingSpots = seed.spots.filter((s) => !existingSpotSet.has(s.id));
      const missingEvents = seed.events.filter((e) => !existingEventSet.has(e.id));

      if (missingSpots.length > 0) {
        await this.supabase.from('cleanup_spots').upsert(missingSpots.map(spotToRow));
      }
      if (missingEvents.length > 0) {
        await this.supabase.from('cleanup_events').upsert(missingEvents.map(eventToRow));
      }

      this.supabaseSeeded = true;
    } catch {
      // Tables may not be created yet; local store handles requests cleanly
    }
  }

  private async maybeUploadPhotoToStorage(photoUrl: string, prefix: string): Promise<string> {
    if (!this.supabase) return photoUrl;
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([a-zA-Z0-9+/=]+)$/.exec(photoUrl);
    if (!match) return photoUrl;

    try {
      const mimeType = match[1];
      const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
      const buffer = Buffer.from(match[2], 'base64');
      const filePath = `${prefix}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${ext}`;

      const { error } = await this.supabase.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, buffer, { contentType: mimeType, upsert: false });
      if (error) {
        return photoUrl;
      }
      const { data } = this.supabase.storage.from(STORAGE_BUCKET).getPublicUrl(filePath);
      return data?.publicUrl || photoUrl;
    } catch {
      return photoUrl;
    }
  }

  async getSpots(): Promise<CleanupSpot[]> {
    if (this.supabase) {
      await this.maybeSeedSupabase();
      const { data, error } = await this.supabase
        .from('cleanup_spots')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return (data as SpotRow[]).map(rowToSpot);
      }
      if (error) {
        console.warn('Supabase getSpots fallback to local store:', error.message);
      }
    }
    return [...this.state.spots].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async createSpot(spot: CleanupSpot): Promise<CleanupSpot> {
    const resolvedPhotoUrl = await this.maybeUploadPhotoToStorage(spot.photoUrl, spot.id);
    const nextSpot: CleanupSpot = { ...spot, photoUrl: resolvedPhotoUrl };

    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('cleanup_spots')
        .insert(spotToRow(nextSpot))
        .select('*')
        .single();
      if (!error && data) {
        return rowToSpot(data as SpotRow);
      }
      if (error) {
        console.warn('Supabase createSpot fallback to local store:', error.message);
      }
    }

    this.state.spots.unshift(nextSpot);
    this.saveToDisk(this.state);
    return nextSpot;
  }

  async updateSpot(
    id: string,
    patch: {
      action?: 'upvote';
      status?: SpotStatus;
      afterPhotoUrl?: string;
      bagsCollected?: number;
    }
  ): Promise<CleanupSpot | null> {
    const resolvedAfterPhoto =
      typeof patch.afterPhotoUrl === 'string' && patch.afterPhotoUrl.trim()
        ? await this.maybeUploadPhotoToStorage(patch.afterPhotoUrl.trim(), `${id}-after`)
        : undefined;

    if (this.supabase) {
      const { data: existingRow, error: fetchError } = await this.supabase
        .from('cleanup_spots')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!fetchError && existingRow) {
        const current = rowToSpot(existingRow as SpotRow);
        const updated: CleanupSpot = { ...current };

        if (patch.action === 'upvote') {
          updated.upvotes = (updated.upvotes || 0) + 1;
        }
        if (patch.status) {
          updated.status = patch.status;
          if (patch.status === 'cleaned') {
            updated.cleanedAt = new Date().toISOString();
          } else {
            delete updated.cleanedAt;
          }
        }
        if (resolvedAfterPhoto) {
          updated.afterPhotoUrl = resolvedAfterPhoto;
        }
        if (typeof patch.bagsCollected === 'number' && Number.isFinite(patch.bagsCollected)) {
          updated.bagsCollected = Math.max(0, Math.round(patch.bagsCollected));
        }

        const { data: savedRow, error: updateError } = await this.supabase
          .from('cleanup_spots')
          .update(spotToRow(updated))
          .eq('id', id)
          .select('*')
          .single();

        if (!updateError && savedRow) {
          return rowToSpot(savedRow as SpotRow);
        }
      }
    }

    const idx = this.state.spots.findIndex((s) => s.id === id);
    if (idx === -1) return null;

    const current = this.state.spots[idx];
    const updated: CleanupSpot = { ...current };

    if (patch.action === 'upvote') {
      updated.upvotes = (updated.upvotes || 0) + 1;
    }
    if (patch.status) {
      updated.status = patch.status;
      if (patch.status === 'cleaned') {
        updated.cleanedAt = new Date().toISOString();
      } else {
        delete updated.cleanedAt;
      }
    }
    if (resolvedAfterPhoto) {
      updated.afterPhotoUrl = resolvedAfterPhoto;
    }
    if (typeof patch.bagsCollected === 'number' && Number.isFinite(patch.bagsCollected)) {
      updated.bagsCollected = Math.max(0, Math.round(patch.bagsCollected));
    }

    this.state.spots[idx] = updated;
    this.saveToDisk(this.state);
    return updated;
  }

  async getEvents(): Promise<CleanupEvent[]> {
    if (this.supabase) {
      await this.maybeSeedSupabase();
      const { data, error } = await this.supabase
        .from('cleanup_events')
        .select('*')
        .order('date', { ascending: true });
      if (!error && Array.isArray(data)) {
        return (data as EventRow[]).map(rowToEvent);
      }
      if (error) {
        console.warn('Supabase getEvents fallback to local store:', error.message);
      }
    }
    return [...this.state.events].sort((a, b) => a.date.localeCompare(b.date));
  }

  async createEvent(event: CleanupEvent): Promise<CleanupEvent> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('cleanup_events')
        .insert(eventToRow(event))
        .select('*')
        .single();
      if (!error && data) {
        if (event.spotId) {
          await this.supabase
            .from('cleanup_spots')
            .update({ status: 'scheduled' })
            .eq('id', event.spotId)
            .eq('status', 'needs_cleanup');
        }
        return rowToEvent(data as EventRow);
      }
      if (error) {
        console.warn('Supabase createEvent fallback to local store:', error.message);
      }
    }

    this.state.events.push(event);
    if (event.spotId) {
      const spot = this.state.spots.find((s) => s.id === event.spotId);
      if (spot && spot.status === 'needs_cleanup') {
        spot.status = 'scheduled';
      }
    }
    this.saveToDisk(this.state);
    return event;
  }

  async deleteSpot(id: string): Promise<boolean> {
    if (this.supabase) {
      await this.supabase
        .from('cleanup_events')
        .update({ spot_id: null })
        .eq('spot_id', id);
      const { error } = await this.supabase.from('cleanup_spots').delete().eq('id', id);
      if (!error) {
        return true;
      }
      console.warn('Supabase deleteSpot fallback to local store:', error.message);
    }

    const idx = this.state.spots.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    this.state.spots.splice(idx, 1);
    this.state.events = this.state.events.map((ev) =>
      ev.spotId === id ? { ...ev, spotId: undefined } : ev
    );
    this.saveToDisk(this.state);
    return true;
  }

  async deleteEvent(id: string): Promise<boolean> {
    if (this.supabase) {
      const { error } = await this.supabase.from('cleanup_events').delete().eq('id', id);
      if (!error) {
        return true;
      }
      console.warn('Supabase deleteEvent fallback to local store:', error.message);
    }

    const idx = this.state.events.findIndex((e) => e.id === id);
    if (idx === -1) return false;
    this.state.events.splice(idx, 1);
    this.saveToDisk(this.state);
    return true;
  }

  async rsvpEvent(
    id: string,
    name: string,
    action: 'join' | 'leave',
    userId?: string
  ): Promise<CleanupEvent | null> {
    const normalized = name.trim().toLowerCase();

    if (this.supabase) {
      const { data: existingRow, error: fetchError } = await this.supabase
        .from('cleanup_events')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!fetchError && existingRow) {
        const event = rowToEvent(existingRow as EventRow);
        if (action === 'join') {
          const already = event.volunteers.some((v) =>
            userId
              ? v.userId === userId || (!v.userId && v.name.trim().toLowerCase() === normalized)
              : v.name.trim().toLowerCase() === normalized
          );
          if (!already && event.volunteers.length < event.maxVolunteers) {
            event.volunteers = [
              ...event.volunteers,
              {
                id: `v-${crypto.randomUUID().slice(0, 8)}`,
                name: name.trim(),
                joinedAt: new Date().toISOString(),
                ...(userId ? { userId } : {}),
              },
            ];
          }
        } else {
          event.volunteers = event.volunteers.filter((v) =>
            userId ? v.userId !== userId : v.name.trim().toLowerCase() !== normalized
          );
        }

        const { data: savedRow, error: updateError } = await this.supabase
          .from('cleanup_events')
          .update({ volunteers: event.volunteers })
          .eq('id', id)
          .select('*')
          .single();

        if (!updateError && savedRow) {
          return rowToEvent(savedRow as EventRow);
        }
      }
    }

    const idx = this.state.events.findIndex((e) => e.id === id);
    if (idx === -1) return null;

    const event = { ...this.state.events[idx] };
    if (action === 'join') {
      const already = event.volunteers.some((v) =>
        userId
          ? v.userId === userId || (!v.userId && v.name.trim().toLowerCase() === normalized)
          : v.name.trim().toLowerCase() === normalized
      );
      if (!already && event.volunteers.length < event.maxVolunteers) {
        event.volunteers = [
          ...event.volunteers,
          {
            id: `v-${crypto.randomUUID().slice(0, 8)}`,
            name: name.trim(),
            joinedAt: new Date().toISOString(),
            ...(userId ? { userId } : {}),
          },
        ];
      }
    } else {
      event.volunteers = event.volunteers.filter((v) =>
        userId ? v.userId !== userId : v.name.trim().toLowerCase() !== normalized
      );
    }

    this.state.events[idx] = event;
    this.saveToDisk(this.state);
    return event;
  }

  async addEventComment(id: string, author: string, text: string): Promise<CleanupEvent | null> {
    const newComment: EventComment = {
      id: `c-${crypto.randomUUID().slice(0, 8)}`,
      author: author.trim(),
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };

    if (this.supabase) {
      const { data: existingRow, error: fetchError } = await this.supabase
        .from('cleanup_events')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!fetchError && existingRow) {
        const event = rowToEvent(existingRow as EventRow);
        const nextComments = [...event.comments, newComment];
        const { data: savedRow, error: updateError } = await this.supabase
          .from('cleanup_events')
          .update({ comments: nextComments })
          .eq('id', id)
          .select('*')
          .single();
        if (!updateError && savedRow) {
          return rowToEvent(savedRow as EventRow);
        }
      }
    }

    const idx = this.state.events.findIndex((e) => e.id === id);
    if (idx === -1) return null;

    const event = { ...this.state.events[idx] };
    event.comments = [...event.comments, newComment];

    this.state.events[idx] = event;
    this.saveToDisk(this.state);
    return event;
  }
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatOsmManeuver(step: {
  maneuver?: { type?: string; modifier?: string };
  name?: string;
}): string {
  const type = step.maneuver?.type || 'continue';
  const mod = step.maneuver?.modifier ? ` ${step.maneuver.modifier}` : '';
  const road = step.name ? ` onto ${step.name}` : '';
  if (type === 'depart') return `Start${road || ' toward route'}`;
  if (type === 'arrive') return 'Arrive at cleanup location';
  if (type === 'turn') return `Turn${mod}${road}`;
  return `${type.charAt(0).toUpperCase() + type.slice(1)}${mod}${road}`;
}

function decodePolyline(encoded: string, precision = 5): [number, number][] {
  const factor = Math.pow(10, precision);
  const coordinates: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    coordinates.push([lat / factor, lng / factor]);
  }

  return coordinates;
}

function getFreeRouteConfig(): { apiKey: string; baseUrl: string } | null {
  const apiKey = (process.env.FREEROUTE_API_KEY || process.env.FR_KEY)?.trim();
  if (!apiKey) return null;
  const rawBase = process.env.FREEROUTE_BASE_URL?.trim() || 'https://api.maps.freeroute.org';
  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol !== 'https:') return null;
    return { apiKey, baseUrl: parsed.origin };
  } catch {
    return null;
  }
}

const REPORTER_AUTH_FILE = path.join(DATA_DIR, 'reporter_auth.json');
const REPORTER_TOKEN_SECRET =
  process.env.REPORTER_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPasscode(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(passcode, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

interface ReporterTokenPayload {
  sub: string;
  scopes: string[];
  exp: number;
}

function signReporterToken(sub: string, scopes: string[]): string {
  const payload: ReporterTokenPayload = {
    sub,
    scopes,
    exp: Date.now() + 12 * 3600_000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', REPORTER_TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyReporterToken(token: string): ReporterTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', REPORTER_TOKEN_SECRET)
      .update(encoded)
      .digest('base64url');
    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as ReporterTokenPayload;
    if (
      !parsed ||
      typeof parsed.sub !== 'string' ||
      !Array.isArray(parsed.scopes) ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth !== 'string') return null;
  const match = /^Bearer\s+([A-Za-z0-9_.-]+)$/i.exec(auth.trim());
  return match ? match[1] : null;
}

class ReporterAuthStore {
  private hashes: Record<string, string> = {};

  constructor() {
    try {
      if (fs.existsSync(REPORTER_AUTH_FILE)) {
        const raw = fs.readFileSync(REPORTER_AUTH_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Record<string, string>;
        if (parsed && typeof parsed === 'object') {
          this.hashes = parsed;
        }
      }
    } catch {
      this.hashes = {};
    }
  }

  private persist(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(REPORTER_AUTH_FILE, JSON.stringify(this.hashes, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist reporter auth hashes:', err);
    }
  }

  private getKey(eventId: string, spotId?: string): string | null {
    if (spotId && this.hashes[`spot:${spotId}`]) return `spot:${spotId}`;
    if (this.hashes[`event:${eventId}`]) return `event:${eventId}`;
    return null;
  }

  isClaimed(eventId: string, spotId?: string): boolean {
    return Boolean(this.getKey(eventId, spotId));
  }

  setSpotPasscode(spotId: string, passcode: string): void {
    this.hashes[`spot:${spotId}`] = hashPasscode(passcode);
    this.persist();
  }

  setEventPasscode(eventId: string, passcode: string): void {
    this.hashes[`event:${eventId}`] = hashPasscode(passcode);
    this.persist();
  }

  verifyForEvent(eventId: string, spotId: string | undefined, passcode: string): boolean {
    const key = this.getKey(eventId, spotId);
    if (!key) return false;
    return verifyPasscode(passcode, this.hashes[key]);
  }
}

const USERS_FILE = path.join(DATA_DIR, 'users.json');
const RLS_OWNERSHIP_FILE = path.join(DATA_DIR, 'rls_ownership.json');
const RECYCLING_MARKET_FILE = path.join(DATA_DIR, 'recycling_market.json');
const ARTICLES_FILE = path.join(DATA_DIR, 'articles.json');
const BUSINESS_APPLICATIONS_FILE = path.join(DATA_DIR, 'business_applications.json');
const SESSION_TOKEN_SECRET =
  process.env.SESSION_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const VALID_ACCOUNT_TYPES: UserAccountType[] = [
  'community_member',
  'recycling_business',
];

const VALID_BUSINESS_APPLICATION_TYPES: BusinessApplicationType[] = [
  'waste_generator',
  'collector',
  'transporter_or_transfer_operator',
  'sorter_or_recycler',
  'buyer_or_end_market',
  'disposal_operator',
];

const VALID_BUSINESS_SETUP_TYPES: BusinessSetupType[] = [
  'registered_company',
  'cooperative',
  'informal_or_individual',
];

const VALID_RECYCLE_MATERIALS: RecycleMaterial[] = [
  'PET Plastics',
  'Aluminum Cans',
  'Cardboard & Paper',
  'Glass Bottles',
  'Scrap Metal',
  'E-Waste',
];

const VALID_NICHE_CATEGORIES: NicheCategoryId[] = [
  'waste_generators',
  'collectors',
  'transporters_transfer',
  'sorters_recyclers',
  'buyers_end_markets',
  'disposal_operators',
];

function normalizeAccountType(raw: unknown): UserAccountType {
  if (raw === 'recycling_business') {
    return 'recycling_business';
  }
  return 'community_member';
}

function normalizeNicheCategory(raw: unknown): NicheCategoryId | undefined {
  if (typeof raw === 'string' && (VALID_NICHE_CATEGORIES as string[]).includes(raw)) {
    return raw as NicheCategoryId;
  }
  return undefined;
}

function inferCompanyRecycleCategory(
  company: Pick<RecyclingCompany, 'id' | 'name' | 'description' | 'roleCategory'>
): NicheCategoryId {
  const explicit = normalizeNicheCategory(company.roleCategory);
  if (explicit) return explicit;
  const text = `${company.id} ${company.name} ${company.description}`.toLowerCase();
  if (text.includes('disposal') || text.includes('landfill') || text.includes('hazardous')) {
    return 'disposal_operators';
  }
  if (
    text.includes('end market') ||
    text.includes('manufacturer') ||
    text.includes('commodity') ||
    text.includes('mill') ||
    text.includes('smelter')
  ) {
    return 'buyers_end_markets';
  }
  if (
    text.includes('transfer') ||
    text.includes('haulage') ||
    text.includes('logistics') ||
    text.includes('transport')
  ) {
    return 'transporters_transfer';
  }
  if (text.includes('collector') || text.includes('kerbside') || text.includes('cargo-bike')) {
    return 'collectors';
  }
  if (text.includes('generator') || text.includes('institution') || text.includes('estate')) {
    return 'waste_generators';
  }
  return 'sorters_recyclers';
}

function inferListingRecycleCategory(
  listing: Pick<RecyclableListing, 'id' | 'roleCategory'>
): NicheCategoryId {
  return normalizeNicheCategory(listing.roleCategory) || 'waste_generators';
}

function cleanShortField(raw: unknown, maxLen = 80): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, maxLen);
  return trimmed || undefined;
}

function normalizeOptionalBoolean(raw: unknown): boolean | undefined {
  if (typeof raw === 'boolean') return raw;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return undefined;
}

interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  accountType?: UserAccountType;
  country?: string;
  stateProvince?: string;
  suburb?: string;
  nicheCategory?: NicheCategoryId;
  nicheFocus?: string;
  useLocationAsDefaultFilter?: boolean;
  passwordHash: string;
  createdAt: string;
}

interface SessionTokenPayload {
  jti: string;
  uid: string;
  email: string;
  displayName: string;
  accountType?: UserAccountType;
  country?: string;
  stateProvince?: string;
  suburb?: string;
  nicheCategory?: NicheCategoryId;
  nicheFocus?: string;
  useLocationAsDefaultFilter?: boolean;
  exp: number;
}

const revokedSessionJtis = new Map<string, number>();

function cleanupRevokedJtis(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedSessionJtis.entries()) {
    if (exp < now) revokedSessionJtis.delete(jti);
  }
}

function signSessionToken(user: AuthUser): string {
  const payload: SessionTokenPayload = {
    jti: crypto.randomUUID(),
    uid: user.id,
    email: user.email,
    displayName: user.displayName,
    accountType: user.accountType,
    country: user.country,
    stateProvince: user.stateProvince,
    suburb: user.suburb,
    nicheCategory: user.nicheCategory,
    nicheFocus: user.nicheFocus,
    useLocationAsDefaultFilter: Boolean(user.useLocationAsDefaultFilter),
    exp: Date.now() + 24 * 3600_000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', SESSION_TOKEN_SECRET)
      .update(encoded)
      .digest('base64url');
    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionTokenPayload;
    if (
      !parsed ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.displayName !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    cleanupRevokedJtis();
    if (revokedSessionJtis.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

class EmailAlreadyExistsError extends Error {
  constructor(message = 'An account with this email already exists.') {
    super(message);
    this.name = 'EmailAlreadyExistsError';
  }
}

interface UserProfileRow {
  id: string;
  email: string;
  display_name: string;
  account_type?: string | null;
  country?: string | null;
  state_province?: string | null;
  suburb?: string | null;
  niche_category?: string | null;
  niche_focus?: string | null;
  use_location_as_default_filter?: boolean | null;
}

class UserAuthStore {
  private users: StoredUser[] = [];
  private profileCache = new Map<string, AuthUser>();
  private revokedSupabaseTokens = new Map<string, number>();
  private supabaseUrl?: string;
  private supabaseServiceKey?: string;
  private supabaseAnonKey?: string;
  private supabaseAdmin: SupabaseClient | null = null;

  constructor() {
    try {
      if (fs.existsSync(USERS_FILE)) {
        const raw = fs.readFileSync(USERS_FILE, 'utf8');
        const parsed = JSON.parse(raw) as StoredUser[];
        if (Array.isArray(parsed)) {
          this.users = parsed;
        }
      }
    } catch {
      this.users = [];
    }

    const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)?.trim();
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY)?.trim();
    const adminKey = serviceRoleKey || anonKey;

    if (supabaseUrl && adminKey) {
      this.supabaseUrl = supabaseUrl;
      this.supabaseServiceKey = serviceRoleKey;
      this.supabaseAnonKey = anonKey;
      this.supabaseAdmin = createClient(supabaseUrl, adminKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      console.log('Supabase Auth & user_profiles persistence enabled for user accounts.');
    }
  }

  isSupabaseEnabled(): boolean {
    return Boolean(this.supabaseAdmin);
  }

  private hashTokenForRevocation(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private cleanupRevokedSupabaseTokens(): void {
    const now = Date.now();
    for (const [hash, expiresAt] of this.revokedSupabaseTokens.entries()) {
      if (expiresAt < now) this.revokedSupabaseTokens.delete(hash);
    }
  }

  private createEphemeralAuthClient(): SupabaseClient | null {
    const key = this.supabaseAnonKey || this.supabaseServiceKey;
    if (!this.supabaseUrl || !key) return null;
    return createClient(this.supabaseUrl, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  private createUserScopedClient(accessToken: string): SupabaseClient | null {
    const key = this.supabaseAnonKey || this.supabaseServiceKey;
    if (!this.supabaseUrl || !key || !accessToken) return null;
    return createClient(this.supabaseUrl, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    });
  }

  private persist(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(USERS_FILE, JSON.stringify(this.users, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist user accounts:', err);
    }
  }

  findByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.users.find((u) => u.email === normalized);
  }

  findById(id: string): AuthUser | undefined {
    const cached = this.profileCache.get(id);
    if (cached) return cached;
    const local = this.users.find((u) => u.id === id);
    return local ? this.toAuthUser(local) : undefined;
  }

  private toAuthUser(user: StoredUser): AuthUser {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      accountType: normalizeAccountType(user.accountType),
      country: user.country,
      stateProvince: user.stateProvince,
      suburb: user.suburb,
      nicheCategory: normalizeNicheCategory(user.nicheCategory),
      nicheFocus: user.nicheFocus,
      useLocationAsDefaultFilter: Boolean(user.useLocationAsDefaultFilter),
    };
  }

  private mapSupabaseUserToAuthUser(
    sbUser: {
      id: string;
      email?: string | null;
      user_metadata?: Record<string, unknown>;
    },
    profileRow?: UserProfileRow | null
  ): AuthUser {
    const meta = sbUser.user_metadata || {};
    const email = (profileRow?.email || sbUser.email || '').trim().toLowerCase();
    const rawDisplay =
      profileRow?.display_name ??
      meta.displayName ??
      meta.display_name ??
      (email ? email.split('@')[0] : 'Eco&Clean Member');
    const displayName =
      typeof rawDisplay === 'string' && rawDisplay.trim()
        ? rawDisplay.trim().slice(0, 60)
        : 'Eco&Clean Member';

    return {
      id: sbUser.id,
      email,
      displayName,
      accountType: normalizeAccountType(
        profileRow?.account_type ?? meta.accountType ?? meta.account_type
      ),
      country: cleanShortField(profileRow?.country ?? meta.country, 80),
      stateProvince: cleanShortField(
        profileRow?.state_province ?? meta.stateProvince ?? meta.state_province,
        80
      ),
      suburb: cleanShortField(profileRow?.suburb ?? meta.suburb, 80),
      nicheCategory: normalizeNicheCategory(
        profileRow?.niche_category ?? meta.nicheCategory ?? meta.niche_category
      ),
      nicheFocus: cleanShortField(
        profileRow?.niche_focus ?? meta.nicheFocus ?? meta.niche_focus,
        100
      ),
      useLocationAsDefaultFilter: Boolean(
        normalizeOptionalBoolean(
          profileRow?.use_location_as_default_filter ??
            meta.useLocationAsDefaultFilter ??
            meta.use_location_as_default_filter
        )
      ),
    };
  }

  private async upsertSupabaseProfile(user: AuthUser, accessToken?: string): Promise<void> {
    const dbClient =
      this.supabaseServiceKey && this.supabaseAdmin
        ? this.supabaseAdmin
        : accessToken
        ? this.createUserScopedClient(accessToken)
        : this.supabaseAdmin;
    if (!dbClient) return;

    const fullRow = {
      id: user.id,
      email: user.email,
      display_name: user.displayName,
      account_type: user.accountType ?? 'community_member',
      country: user.country ?? null,
      state_province: user.stateProvince ?? null,
      suburb: user.suburb ?? null,
      niche_category: user.nicheCategory ?? null,
      niche_focus: user.nicheFocus ?? null,
      use_location_as_default_filter: Boolean(user.useLocationAsDefaultFilter),
    };

    const { error } = await dbClient
      .from('user_profiles')
      .upsert(fullRow, { onConflict: 'id' });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('column') || msg.includes('schema cache') || error.code === '42703' || error.code === 'PGRST204') {
        const { error: minimalError } = await dbClient
          .from('user_profiles')
          .upsert(
            {
              id: user.id,
              email: user.email,
              display_name: user.displayName,
            },
            { onConflict: 'id' }
          );
        if (minimalError) {
          console.warn('Supabase user_profiles minimal upsert warning:', minimalError.message);
        }
      } else {
        console.warn('Supabase user_profiles upsert warning:', error.message);
      }
    }
  }

  private async fetchSupabaseProfile(userId: string, accessToken?: string): Promise<UserProfileRow | null> {
    const dbClient =
      this.supabaseServiceKey && this.supabaseAdmin
        ? this.supabaseAdmin
        : accessToken
        ? this.createUserScopedClient(accessToken)
        : this.supabaseAdmin;
    if (!dbClient) return null;
    try {
      const { data, error } = await dbClient
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (error || !data) return null;
      return data as UserProfileRow;
    } catch {
      return null;
    }
  }

  private buildUserMetadata(user: {
    displayName: string;
    accountType: UserAccountType;
    country?: string;
    stateProvince?: string;
    suburb?: string;
    nicheCategory?: NicheCategoryId;
    nicheFocus?: string;
    useLocationAsDefaultFilter?: boolean;
  }): Record<string, unknown> {
    return {
      display_name: user.displayName,
      displayName: user.displayName,
      account_type: user.accountType,
      accountType: user.accountType,
      country: user.country ?? null,
      state_province: user.stateProvince ?? null,
      stateProvince: user.stateProvince ?? null,
      suburb: user.suburb ?? null,
      niche_category: user.nicheCategory ?? null,
      nicheCategory: user.nicheCategory ?? null,
      niche_focus: user.nicheFocus ?? null,
      nicheFocus: user.nicheFocus ?? null,
      use_location_as_default_filter: Boolean(user.useLocationAsDefaultFilter),
      useLocationAsDefaultFilter: Boolean(user.useLocationAsDefaultFilter),
    };
  }

  async register(
    email: string,
    password: string,
    displayName: string,
    accountType: UserAccountType = 'community_member',
    profile?: {
      country?: string;
      stateProvince?: string;
      suburb?: string;
      nicheCategory?: NicheCategoryId;
      nicheFocus?: string;
      useLocationAsDefaultFilter?: boolean;
    }
  ): Promise<{ user: AuthUser; accessToken: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    const cleanName = displayName.trim().slice(0, 60);
    const resolvedType = normalizeAccountType(accountType);
    const cleanCountry = cleanShortField(profile?.country, 80);
    const cleanStateProvince = cleanShortField(profile?.stateProvince, 80);
    const cleanSuburb = cleanShortField(profile?.suburb, 80);
    const resolvedNicheCategory = normalizeNicheCategory(profile?.nicheCategory);
    const cleanNicheFocus = cleanShortField(profile?.nicheFocus, 100);
    const useLocationAsDefaultFilter = Boolean(profile?.useLocationAsDefaultFilter);

    if (this.supabaseAdmin) {
      const userMetadata = this.buildUserMetadata({
        displayName: cleanName,
        accountType: resolvedType,
        country: cleanCountry,
        stateProvince: cleanStateProvince,
        suburb: cleanSuburb,
        nicheCategory: resolvedNicheCategory,
        nicheFocus: cleanNicheFocus,
        useLocationAsDefaultFilter,
      });

      let createdSbUser: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null = null;
      let accessToken: string | undefined;

      if (this.supabaseServiceKey) {
        const { data, error } = await this.supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          password,
          email_confirm: true,
          user_metadata: userMetadata,
        });

        if (error) {
          const msg = error.message.toLowerCase();
          if (
            msg.includes('already') ||
            msg.includes('exists') ||
            error.status === 422 ||
            error.status === 409 ||
            error.code === 'email_exists'
          ) {
            throw new EmailAlreadyExistsError('An account with this email already exists. Sign in instead.');
          }
          throw new Error(`Supabase sign up failed: ${error.message}`);
        }
        createdSbUser = data.user;
      } else {
        const authClient = this.createEphemeralAuthClient();
        if (!authClient) {
          throw new Error('Supabase client is not configured.');
        }
        const { data, error } = await authClient.auth.signUp({
          email: normalizedEmail,
          password,
          options: { data: userMetadata },
        });
        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes('already') || msg.includes('exists')) {
            throw new EmailAlreadyExistsError('An account with this email already exists. Sign in instead.');
          }
          throw new Error(`Supabase sign up failed: ${error.message}`);
        }
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          throw new EmailAlreadyExistsError('An account with this email already exists. Sign in instead.');
        }
        createdSbUser = data.user;
        accessToken = data.session?.access_token;
      }

      if (!createdSbUser) {
        throw new Error('Unable to create account in Supabase.');
      }

      // Sign in via Supabase Auth to obtain and verify a live Supabase JWT access token
      if (!accessToken) {
        const verifyClient = this.createEphemeralAuthClient();
        if (!verifyClient) {
          throw new Error('Supabase Auth client is unavailable.');
        }
        const { data: loginData, error: loginError } = await verifyClient.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (loginError || !loginData?.user || !loginData.session?.access_token) {
          throw new Error(
            loginError?.message?.toLowerCase().includes('confirm')
              ? 'Account created in Supabase, please verify your email before continuing.'
              : 'Account could not be automatically signed in via Supabase Auth.'
          );
        }
        accessToken = loginData.session.access_token;
      }

      const authUser: AuthUser = {
        id: createdSbUser.id,
        email: normalizedEmail,
        displayName: cleanName,
        accountType: resolvedType,
        country: cleanCountry,
        stateProvince: cleanStateProvince,
        suburb: cleanSuburb,
        nicheCategory: resolvedNicheCategory,
        nicheFocus: cleanNicheFocus,
        useLocationAsDefaultFilter,
      };

      await this.upsertSupabaseProfile(authUser, accessToken);
      this.profileCache.set(authUser.id, authUser);
      return { user: authUser, accessToken };
    }

    if (this.findByEmail(normalizedEmail)) {
      throw new EmailAlreadyExistsError('An account with this email already exists. Sign in instead.');
    }
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      displayName: cleanName,
      accountType: resolvedType,
      country: cleanCountry,
      stateProvince: cleanStateProvince,
      suburb: cleanSuburb,
      nicheCategory: resolvedNicheCategory,
      nicheFocus: cleanNicheFocus,
      useLocationAsDefaultFilter,
      passwordHash: hashPasscode(password),
      createdAt: new Date().toISOString(),
    };
    this.users.push(user);
    this.persist();
    const authUser = this.toAuthUser(user);
    this.profileCache.set(authUser.id, authUser);
    return { user: authUser, accessToken: signSessionToken(authUser) };
  }

  async updateAccountType(
    userId: string,
    accountType: UserAccountType,
    fallbackUser?: AuthUser,
    accessToken?: string
  ): Promise<AuthUser | null> {
    return this.updateProfile(userId, { accountType }, fallbackUser, accessToken);
  }

  async updateProfile(
    userId: string,
    patch: {
      displayName?: string;
      accountType?: UserAccountType;
      country?: string;
      stateProvince?: string;
      suburb?: string;
      nicheCategory?: NicheCategoryId;
      nicheFocus?: string;
      useLocationAsDefaultFilter?: boolean;
    },
    fallbackUser?: AuthUser,
    accessToken?: string
  ): Promise<AuthUser | null> {
    const existing = this.profileCache.get(userId) || this.findById(userId) || fallbackUser;
    if (!existing) return null;

    const cleanDisplayName =
      typeof patch.displayName === 'string' && patch.displayName.trim().length >= 2
        ? patch.displayName.trim().slice(0, 60)
        : existing.displayName;
    const resolvedType = patch.accountType
      ? normalizeAccountType(patch.accountType)
      : normalizeAccountType(existing.accountType);
    const nextCountry =
      patch.country !== undefined ? cleanShortField(patch.country, 80) : existing.country;
    const nextStateProvince =
      patch.stateProvince !== undefined
        ? cleanShortField(patch.stateProvince, 80)
        : existing.stateProvince;
    const nextSuburb =
      patch.suburb !== undefined ? cleanShortField(patch.suburb, 80) : existing.suburb;
    const nextNicheCategory =
      patch.nicheCategory !== undefined
        ? normalizeNicheCategory(patch.nicheCategory)
        : normalizeNicheCategory(existing.nicheCategory);
    const nextNicheFocus =
      patch.nicheFocus !== undefined
        ? cleanShortField(patch.nicheFocus, 100)
        : existing.nicheFocus;
    const nextUseDefaultLocation =
      patch.useLocationAsDefaultFilter !== undefined
        ? Boolean(patch.useLocationAsDefaultFilter)
        : Boolean(existing.useLocationAsDefaultFilter);

    const nextUser: AuthUser = {
      ...existing,
      displayName: cleanDisplayName,
      accountType: resolvedType,
      country: nextCountry,
      stateProvince: nextStateProvince,
      suburb: nextSuburb,
      nicheCategory: nextNicheCategory,
      nicheFocus: nextNicheFocus,
      useLocationAsDefaultFilter: nextUseDefaultLocation,
    };

    if (this.supabaseAdmin) {
      const mergedMeta = this.buildUserMetadata({
        displayName: nextUser.displayName,
        accountType: nextUser.accountType,
        country: nextUser.country,
        stateProvince: nextUser.stateProvince,
        suburb: nextUser.suburb,
        nicheCategory: nextUser.nicheCategory,
        nicheFocus: nextUser.nicheFocus,
        useLocationAsDefaultFilter: nextUser.useLocationAsDefaultFilter,
      });

      let updatedSbUser: {
        id: string;
        email?: string | null;
        user_metadata?: Record<string, unknown>;
      } | null = null;

      if (this.supabaseServiceKey) {
        const { data } = await this.supabaseAdmin.auth.admin.updateUserById(userId, {
          user_metadata: mergedMeta,
        });
        updatedSbUser = data?.user ?? null;
      } else if (accessToken) {
        const userClient = this.createUserScopedClient(accessToken);
        if (userClient) {
          const { data } = await userClient.auth.updateUser({
            data: mergedMeta,
          });
          updatedSbUser = data?.user ?? null;
        }
      }

      await this.upsertSupabaseProfile(nextUser, accessToken);

      const syncedUser = updatedSbUser
        ? this.mapSupabaseUserToAuthUser(
            updatedSbUser,
            await this.fetchSupabaseProfile(userId, accessToken)
          )
        : nextUser;

      this.profileCache.set(userId, syncedUser);
      return syncedUser;
    }

    const localUser = this.users.find((u) => u.id === userId);
    if (localUser) {
      localUser.displayName = nextUser.displayName;
      localUser.accountType = nextUser.accountType;
      localUser.country = nextUser.country;
      localUser.stateProvince = nextUser.stateProvince;
      localUser.suburb = nextUser.suburb;
      localUser.nicheCategory = nextUser.nicheCategory;
      localUser.nicheFocus = nextUser.nicheFocus;
      localUser.useLocationAsDefaultFilter = nextUser.useLocationAsDefaultFilter;
      this.persist();
    }
    this.profileCache.set(userId, nextUser);
    return nextUser;
  }

  async verifyCredentials(
    email: string,
    password: string
  ): Promise<{ user: AuthUser; accessToken: string } | null> {
    const normalizedEmail = email.trim().toLowerCase();

    if (this.supabaseAdmin) {
      const authClient = this.createEphemeralAuthClient();
      if (!authClient) return null;
      const { data, error } = await authClient.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error || !data.user || !data.session?.access_token) {
        return null;
      }

      const profileRow = await this.fetchSupabaseProfile(data.user.id, data.session.access_token);
      const authUser = this.mapSupabaseUserToAuthUser(data.user, profileRow);
      this.profileCache.set(authUser.id, authUser);
      return { user: authUser, accessToken: data.session.access_token };
    }

    const user = this.findByEmail(normalizedEmail);
    if (!user) return null;
    if (!verifyPasscode(password, user.passwordHash)) return null;
    const authUser = this.toAuthUser(user);
    this.profileCache.set(authUser.id, authUser);
    return { user: authUser, accessToken: signSessionToken(authUser) };
  }

  async verifySupabaseAccessToken(accessToken: string): Promise<AuthUser | null> {
    if (!this.supabaseAdmin || !accessToken) return null;
    this.cleanupRevokedSupabaseTokens();
    const tokenHash = this.hashTokenForRevocation(accessToken);
    if (this.revokedSupabaseTokens.has(tokenHash)) {
      return null;
    }

    try {
      const { data, error } = await this.supabaseAdmin.auth.getUser(accessToken);
      if (error || !data.user) {
        return null;
      }
      const profileRow = await this.fetchSupabaseProfile(data.user.id, accessToken);
      const authUser = this.mapSupabaseUserToAuthUser(data.user, profileRow);
      this.profileCache.set(authUser.id, authUser);
      return authUser;
    } catch {
      return null;
    }
  }

  async logoutSupabase(accessToken: string): Promise<void> {
    if (!accessToken) return;
    this.cleanupRevokedSupabaseTokens();
    this.revokedSupabaseTokens.set(
      this.hashTokenForRevocation(accessToken),
      Date.now() + 24 * 3600_000
    );

    if (this.supabaseAdmin && this.supabaseServiceKey) {
      try {
        await this.supabaseAdmin.auth.admin.signOut(accessToken, 'global');
      } catch {
        // Ignore transient sign-out error; token is already revoked locally
      }
    } else if (this.supabaseAdmin) {
      try {
        const userClient = this.createUserScopedClient(accessToken);
        await userClient?.auth.signOut();
      } catch {
        // Ignore transient sign-out error
      }
    }
  }

  private mergeWithActiveDefaults(
    current: AuthUser,
    defaults: {
      displayName: string;
      accountType: UserAccountType;
      country: string;
      stateProvince: string;
      suburb: string;
      nicheCategory: NicheCategoryId;
      nicheFocus: string;
    }
  ): { nextUser: AuthUser; changed: boolean } {
    const emailPrefix = current.email.split('@')[0]?.toLowerCase() || '';
    const hasCustomDisplayName =
      typeof current.displayName === 'string' &&
      current.displayName.trim().length >= 2 &&
      current.displayName.trim().toLowerCase() !== emailPrefix &&
      current.displayName.trim().toLowerCase() !== 'eco&clean member';

    const nextDisplayName = hasCustomDisplayName
      ? current.displayName.trim().slice(0, 60)
      : defaults.displayName;
    const nextCountry = current.country?.trim() ? current.country.trim() : defaults.country;
    const nextStateProvince = current.stateProvince?.trim()
      ? current.stateProvince.trim()
      : defaults.stateProvince;
    const nextSuburb = current.suburb?.trim() ? current.suburb.trim() : defaults.suburb;
    const nextNicheFocus = current.nicheFocus?.trim()
      ? current.nicheFocus.trim()
      : defaults.nicheFocus;
    const nextAccountType = current.accountType || defaults.accountType;
    const nextNicheCategory = current.nicheCategory || defaults.nicheCategory;

    const changed =
      nextDisplayName !== current.displayName ||
      nextCountry !== (current.country || '') ||
      nextStateProvince !== (current.stateProvince || '') ||
      nextSuburb !== (current.suburb || '') ||
      nextNicheFocus !== (current.nicheFocus || '') ||
      nextAccountType !== current.accountType ||
      nextNicheCategory !== current.nicheCategory;

    return {
      nextUser: {
        ...current,
        displayName: nextDisplayName,
        accountType: nextAccountType,
        country: nextCountry,
        stateProvince: nextStateProvince,
        suburb: nextSuburb,
        nicheCategory: nextNicheCategory,
        nicheFocus: nextNicheFocus,
      },
      changed,
    };
  }

  private async findSupabaseUserByEmail(email: string): Promise<{
    id: string;
    email?: string | null;
    email_confirmed_at?: string | null;
    user_metadata?: Record<string, unknown>;
  } | null> {
    if (!this.supabaseAdmin || !this.supabaseServiceKey) return null;
    const normalized = email.trim().toLowerCase();
    try {
      for (let page = 1; page <= 10; page += 1) {
        const { data, error } = await this.supabaseAdmin.auth.admin.listUsers({
          page,
          perPage: 200,
        });
        if (error || !data?.users?.length) break;
        const match = data.users.find(
          (u) => typeof u.email === 'string' && u.email.trim().toLowerCase() === normalized
        );
        if (match) return match;
        if (data.users.length < 200) break;
      }
    } catch (err) {
      console.warn('Unable to lookup Supabase user by email:', err);
    }
    return null;
  }

  async ensureTargetMemberActive(
    email: string,
    defaults: {
      displayName: string;
      accountType: UserAccountType;
      country: string;
      stateProvince: string;
      suburb: string;
      nicheCategory: NicheCategoryId;
      nicheFocus: string;
    },
    bootstrapPassword?: string
  ): Promise<AuthUser | null> {
    const normalized = email.trim().toLowerCase();

    if (this.supabaseAdmin) {
      const existingSb = await this.findSupabaseUserByEmail(normalized);
      if (existingSb) {
        const profileRow = await this.fetchSupabaseProfile(existingSb.id);
        const mapped = this.mapSupabaseUserToAuthUser(existingSb, profileRow);
        const { nextUser, changed } = this.mergeWithActiveDefaults(mapped, defaults);
        const needsEmailConfirm = !existingSb.email_confirmed_at;

        if (this.supabaseServiceKey && (needsEmailConfirm || changed)) {
          await this.supabaseAdmin.auth.admin.updateUserById(existingSb.id, {
            email_confirm: true,
            user_metadata: this.buildUserMetadata({
              displayName: nextUser.displayName,
              accountType: nextUser.accountType,
              country: nextUser.country,
              stateProvince: nextUser.stateProvince,
              suburb: nextUser.suburb,
              nicheCategory: nextUser.nicheCategory,
              nicheFocus: nextUser.nicheFocus,
            }),
          });
        }

        if (changed || !profileRow) {
          await this.upsertSupabaseProfile(nextUser);
        }
        this.profileCache.set(nextUser.id, nextUser);
        return nextUser;
      }

      if (bootstrapPassword && bootstrapPassword.trim().length >= 6) {
        try {
          const { user } = await this.register(
            normalized,
            bootstrapPassword.trim(),
            defaults.displayName,
            defaults.accountType,
            defaults
          );
          return user;
        } catch (err) {
          if (!(err instanceof EmailAlreadyExistsError)) {
            console.warn(`Bootstrap registration skipped for ${normalized}:`, err);
          }
        }
      }
      return null;
    }

    const existingLocal = this.findByEmail(normalized);
    if (existingLocal) {
      const mapped = this.toAuthUser(existingLocal);
      const { nextUser, changed } = this.mergeWithActiveDefaults(mapped, defaults);
      if (changed) {
        existingLocal.displayName = nextUser.displayName;
        existingLocal.accountType = nextUser.accountType;
        existingLocal.country = nextUser.country;
        existingLocal.stateProvince = nextUser.stateProvince;
        existingLocal.suburb = nextUser.suburb;
        existingLocal.nicheCategory = nextUser.nicheCategory;
        existingLocal.nicheFocus = nextUser.nicheFocus;
        this.persist();
      }
      this.profileCache.set(nextUser.id, nextUser);
      return nextUser;
    }

    if (bootstrapPassword && bootstrapPassword.trim().length >= 6) {
      const { user } = await this.register(
        normalized,
        bootstrapPassword.trim(),
        defaults.displayName,
        defaults.accountType,
        defaults
      );
      return user;
    }

    return null;
  }

  async ensureSupabaseEmailConfirmed(email: string): Promise<void> {
    if (!this.supabaseAdmin || !this.supabaseServiceKey) return;
    const sbUser = await this.findSupabaseUserByEmail(email);
    if (sbUser && !sbUser.email_confirmed_at) {
      await this.supabaseAdmin.auth.admin.updateUserById(sbUser.id, {
        email_confirm: true,
      });
    }
  }

  async hydrateActiveMemberProfile(
    authUser: AuthUser,
    defaults: {
      displayName: string;
      accountType: UserAccountType;
      country: string;
      stateProvince: string;
      suburb: string;
      nicheCategory: NicheCategoryId;
      nicheFocus: string;
    },
    accessToken?: string
  ): Promise<AuthUser> {
    const { nextUser, changed } = this.mergeWithActiveDefaults(authUser, defaults);
    if (!changed) {
      return authUser;
    }
    const updated = await this.updateProfile(
      authUser.id,
      {
        displayName: nextUser.displayName,
        accountType: nextUser.accountType,
        country: nextUser.country,
        stateProvince: nextUser.stateProvince,
        suburb: nextUser.suburb,
        nicheCategory: nextUser.nicheCategory,
        nicheFocus: nextUser.nicheFocus,
      },
      nextUser,
      accessToken
    );
    return updated || nextUser;
  }
}

interface RlsOwnershipState {
  spots: Record<string, string>;
  events: Record<string, string>;
  eventCompanies: Record<string, { companyId: string; companyName: string }>;
  spotUpvotes: Record<string, string[]>;
}

class RlsOwnershipStore {
  private data: RlsOwnershipState = {
    spots: {},
    events: {},
    eventCompanies: {},
    spotUpvotes: {},
  };

  constructor() {
    try {
      if (fs.existsSync(RLS_OWNERSHIP_FILE)) {
        const raw = fs.readFileSync(RLS_OWNERSHIP_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<RlsOwnershipState>;
        this.data = {
          spots: parsed.spots && typeof parsed.spots === 'object' ? parsed.spots : {},
          events: parsed.events && typeof parsed.events === 'object' ? parsed.events : {},
          eventCompanies:
            parsed.eventCompanies && typeof parsed.eventCompanies === 'object'
              ? parsed.eventCompanies
              : {},
          spotUpvotes:
            parsed.spotUpvotes && typeof parsed.spotUpvotes === 'object' ? parsed.spotUpvotes : {},
        };
      }
    } catch {
      this.data = { spots: {}, events: {}, eventCompanies: {}, spotUpvotes: {} };
    }
  }

  private persist(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(RLS_OWNERSHIP_FILE, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist RLS ownership table:', err);
    }
  }

  getSpotOwner(spotId: string): string | undefined {
    return this.data.spots[spotId];
  }

  setSpotOwner(spotId: string, ownerId: string): void {
    this.data.spots[spotId] = ownerId;
    this.persist();
  }

  deleteSpotOwner(spotId: string): void {
    delete this.data.spots[spotId];
    delete this.data.spotUpvotes[spotId];
    this.persist();
  }

  getEventOwner(eventId: string): string | undefined {
    return this.data.events[eventId];
  }

  setEventOwner(eventId: string, ownerId: string): void {
    this.data.events[eventId] = ownerId;
    this.persist();
  }

  getEventCompany(eventId: string): { companyId: string; companyName: string } | undefined {
    return this.data.eventCompanies[eventId];
  }

  setEventCompany(eventId: string, companyId: string, companyName: string): void {
    this.data.eventCompanies[eventId] = { companyId, companyName };
    this.persist();
  }

  deleteEventOwner(eventId: string): void {
    delete this.data.events[eventId];
    delete this.data.eventCompanies[eventId];
    this.persist();
  }

  hasUpvotedSpot(spotId: string, userId: string): boolean {
    const voters = this.data.spotUpvotes[spotId] || [];
    return voters.includes(userId);
  }

  recordSpotUpvote(spotId: string, userId: string): void {
    const existing = this.data.spotUpvotes[spotId] || [];
    if (!existing.includes(userId)) {
      this.data.spotUpvotes[spotId] = [...existing, userId];
      this.persist();
    }
  }
}

async function getAuthenticatedUser(
  req: express.Request,
  userStore: UserAuthStore
): Promise<AuthUser | null> {
  const token = extractBearerToken(req);
  if (!token) return null;

  if (userStore.isSupabaseEnabled()) {
    return await userStore.verifySupabaseAccessToken(token);
  }

  const payload = verifySessionToken(token);
  if (!payload) return null;
  const stored = userStore.findById(payload.uid);
  if (stored) {
    return {
      id: stored.id,
      email: stored.email,
      displayName: stored.displayName,
      accountType: normalizeAccountType(stored.accountType),
      country: stored.country,
      stateProvince: stored.stateProvince,
      suburb: stored.suburb,
      nicheCategory: normalizeNicheCategory(stored.nicheCategory),
      nicheFocus: stored.nicheFocus,
      useLocationAsDefaultFilter: Boolean(stored.useLocationAsDefaultFilter),
    };
  }
  return {
    id: payload.uid,
    email: payload.email,
    displayName: payload.displayName,
    accountType: normalizeAccountType(payload.accountType),
    country: payload.country,
    stateProvince: payload.stateProvince,
    suburb: payload.suburb,
    nicheCategory: normalizeNicheCategory(payload.nicheCategory),
    nicheFocus: payload.nicheFocus,
    useLocationAsDefaultFilter: Boolean(payload.useLocationAsDefaultFilter),
  };
}

interface RecyclingMarketState {
  companies: RecyclingCompany[];
  listings: RecyclableListing[];
}

function createInitialRecyclingMarketSeed(): RecyclingMarketState {
  const now = Date.now();
  const iso = (offsetHours: number) => new Date(now + offsetHours * 3600_000).toISOString();

  const companies: RecyclingCompany[] = [
    {
      id: 'comp-jhb-valhalla-01',
      name: 'Valhalla Circular Recovery Hub',
      description:
        'Commercial buy-back depot & doorstep fleet buying sorted PET plastics, aluminum beverage cans, and bundled cardboard from Johannesburg homeowners.',
      address: '44 Albertina Sisulu Rd, Industria West, Johannesburg, South Africa',
      neighborhood: 'Industria West, Johannesburg',
      lat: -26.1972,
      lng: 27.9718,
      pickupAvailable: true,
      dropoffAvailable: true,
      minPickupKg: 15,
      operatingHours: 'Mon–Sat · 07:30 – 17:00',
      contactPhone: '+27 11 490 2840',
      currency: 'ZAR',
      rates: [
        { material: 'PET Plastics', pricePerKg: 5.5, minKg: 5 },
        { material: 'Aluminum Cans', pricePerKg: 21.0, minKg: 2 },
        { material: 'Cardboard & Paper', pricePerKg: 2.4, minKg: 10 },
        { material: 'Glass Bottles', pricePerKg: 1.6, minKg: 10 },
      ],
      bannerUrl: '/src/assets/images/recycle_facility_depot_1796477925003.jpg',
      roleCategory: 'sorters_recyclers',
      createdAt: iso(-240),
    },
    {
      id: 'comp-pta-highveld-02',
      name: 'Highveld Metals & Transfer Logistics',
      description:
        'Regional haulage fleet and transfer station serving Pretoria households, commercial yards, and community cleanups with scheduled bulk pickups.',
      address: '188 Van der Hoff Rd, Hermanstad, Pretoria, South Africa',
      neighborhood: 'Hermanstad, Pretoria',
      lat: -25.7364,
      lng: 28.1462,
      pickupAvailable: true,
      dropoffAvailable: true,
      minPickupKg: 20,
      operatingHours: 'Mon–Fri · 08:00 – 16:30',
      contactPhone: '+27 12 379 4410',
      currency: 'ZAR',
      rates: [
        { material: 'Scrap Metal', pricePerKg: 18.5, minKg: 5 },
        { material: 'Aluminum Cans', pricePerKg: 20.5, minKg: 3 },
        { material: 'E-Waste', pricePerKg: 26.0, minKg: 2 },
        { material: 'Cardboard & Paper', pricePerKg: 2.2, minKg: 15 },
      ],
      bannerUrl: '/src/assets/images/recycle_metal_ewaste_1796477925249.jpg',
      roleCategory: 'transporters_transfer',
      createdAt: iso(-200),
    },
    {
      id: 'comp-cpt-peninsula-03',
      name: 'Cape Peninsula Coastal Collectors',
      description:
        'Municipal and private coastal collection fleet offering kerbside pickups and instant mobile payout at weigh-in for sorted bottles, cardboard, and metals.',
      address: '14 Gunners Circle, Epping, Cape Town, South Africa',
      neighborhood: 'Epping, Cape Town',
      lat: -33.9278,
      lng: 18.5453,
      pickupAvailable: true,
      dropoffAvailable: true,
      minPickupKg: 12,
      operatingHours: 'Mon–Sat · 08:00 – 16:30',
      contactPhone: '+27 21 534 1190',
      currency: 'ZAR',
      rates: [
        { material: 'PET Plastics', pricePerKg: 5.8, minKg: 5 },
        { material: 'Glass Bottles', pricePerKg: 1.9, minKg: 10 },
        { material: 'Aluminum Cans', pricePerKg: 22.0, minKg: 2 },
      ],
      bannerUrl: '/src/assets/images/recycle_facility_depot_1796477925003.jpg',
      roleCategory: 'collectors',
      createdAt: iso(-180),
    },
    {
      id: 'comp-uk-camden-04',
      name: 'Camden GreenLoop Collectors',
      description:
        'Urban waste collector and cargo-bike residential pickup team for sorted aluminum, clean cardboard, and small household e-waste across North London.',
      address: '32 Regis Rd, Kentish Town, London, United Kingdom',
      neighborhood: 'Kentish Town, London',
      lat: 51.5476,
      lng: -0.1449,
      pickupAvailable: true,
      dropoffAvailable: true,
      minPickupKg: 10,
      operatingHours: 'Tue–Sun · 08:30 – 18:00',
      contactPhone: '+44 20 7946 0821',
      currency: 'GBP',
      rates: [
        { material: 'Aluminum Cans', pricePerKg: 1.25, minKg: 2 },
        { material: 'PET Plastics', pricePerKg: 0.42, minKg: 5 },
        { material: 'Cardboard & Paper', pricePerKg: 0.18, minKg: 10 },
        { material: 'E-Waste', pricePerKg: 2.1, minKg: 2 },
      ],
      bannerUrl: '/src/assets/images/recycle_facility_depot_1796477925003.jpg',
      roleCategory: 'collectors',
      createdAt: iso(-150),
    },
    {
      id: 'comp-us-sf-05',
      name: 'Bay Circular Commodity Buyers & Mill',
      description:
        'End-market manufacturer and commodity buyer purchasing baled homeowner plastics, crushed cans, and sorted scrap metals for domestic reprocessing.',
      address: '900 Rankin St, Bayview, San Francisco, United States',
      neighborhood: 'Bayview, San Francisco',
      lat: 37.7453,
      lng: -122.3879,
      pickupAvailable: true,
      dropoffAvailable: true,
      minPickupKg: 12,
      operatingHours: 'Mon–Sat · 08:00 – 17:30',
      contactPhone: '+1 415 555 0194',
      currency: 'USD',
      rates: [
        { material: 'Aluminum Cans', pricePerKg: 1.65, minKg: 2 },
        { material: 'PET Plastics', pricePerKg: 0.65, minKg: 4 },
        { material: 'Scrap Metal', pricePerKg: 1.15, minKg: 8 },
        { material: 'E-Waste', pricePerKg: 2.4, minKg: 2 },
      ],
      bannerUrl: '/src/assets/images/recycle_metal_ewaste_1796477925249.jpg',
      roleCategory: 'buyers_end_markets',
      createdAt: iso(-130),
    },
    {
      id: 'comp-ke-nairobi-06',
      name: 'Westlands Upcycle Sorters & Recyclers',
      description:
        'Community-focused sorting & recycling processor paying households and youth collectors same-day mobile money for clean sorted PET and cardboard.',
      address: 'Mpaka Rd Yard 12, Westlands, Nairobi, Kenya',
      neighborhood: 'Westlands, Nairobi',
      lat: -1.2642,
      lng: 36.8035,
      pickupAvailable: true,
      dropoffAvailable: true,
      minPickupKg: 10,
      operatingHours: 'Mon–Sat · 08:00 – 17:00',
      contactPhone: '+254 20 555 0138',
      currency: 'USD',
      rates: [
        { material: 'PET Plastics', pricePerKg: 0.38, minKg: 5 },
        { material: 'Cardboard & Paper', pricePerKg: 0.16, minKg: 10 },
        { material: 'Aluminum Cans', pricePerKg: 1.1, minKg: 2 },
      ],
      bannerUrl: '/src/assets/images/recycle_facility_depot_1796477925003.jpg',
      roleCategory: 'sorters_recyclers',
      createdAt: iso(-115),
    },
    {
      id: 'comp-jhb-endmarket-07',
      name: 'Gauteng Packaging & Resin End-Market Mill',
      description:
        'Direct packaging manufacturer & commodity buyer sourcing clean shredded PET flake, kraft cardboard bales, and food-grade glass cullet.',
      address: '72 Diesel Rd, Isando, Johannesburg, South Africa',
      neighborhood: 'Isando, Johannesburg',
      lat: -26.1355,
      lng: 28.2094,
      pickupAvailable: false,
      dropoffAvailable: true,
      minPickupKg: 50,
      operatingHours: 'Mon–Fri · 07:00 – 16:30',
      contactPhone: '+27 11 974 3310',
      currency: 'ZAR',
      rates: [
        { material: 'PET Plastics', pricePerKg: 6.4, minKg: 20 },
        { material: 'Cardboard & Paper', pricePerKg: 2.9, minKg: 25 },
        { material: 'Glass Bottles', pricePerKg: 2.1, minKg: 25 },
      ],
      bannerUrl: '/src/assets/images/recycle_facility_depot_1796477925003.jpg',
      roleCategory: 'buyers_end_markets',
      createdAt: iso(-105),
    },
    {
      id: 'comp-jhb-disposal-08',
      name: 'Robinson Deep Licensed Disposal & HazMat Facility',
      description:
        'Regulated sanitary landfill and hazardous waste disposal operator handling contaminated residuals, e-waste batteries, and non-recoverable construction debris.',
      address: 'Turffontein Rd Gate 3, Booysens, Johannesburg, South Africa',
      neighborhood: 'Booysens, Johannesburg',
      lat: -26.2292,
      lng: 28.0398,
      pickupAvailable: false,
      dropoffAvailable: true,
      minPickupKg: 25,
      operatingHours: 'Mon–Sat · 07:00 – 16:00',
      contactPhone: '+27 11 433 8800',
      currency: 'ZAR',
      rates: [
        { material: 'E-Waste', pricePerKg: 14.0, minKg: 5 },
        { material: 'Scrap Metal', pricePerKg: 15.0, minKg: 10 },
      ],
      bannerUrl: '/src/assets/images/recycle_metal_ewaste_1796477925249.jpg',
      roleCategory: 'disposal_operators',
      createdAt: iso(-95),
    },
  ];

  const listings: RecyclableListing[] = [
    {
      id: 'lot-jhb-emmarentia-01',
      title: '24 kg Rinsed Clear PET Bottles & Crushed Cans',
      description:
        'Three full woven sacks of rinsed clear PET bottles and separated aluminum soda cans stored dry on our covered porch.',
      material: 'PET Plastics',
      weightKg: 24,
      askingPricePerKg: 5.5,
      currency: 'ZAR',
      pickupPreference: 'pickup_requested',
      address: '18 Komatie Rd, Emmarentia, Johannesburg, South Africa',
      neighborhood: 'Emmarentia, Johannesburg',
      lat: -26.1561,
      lng: 28.0052,
      photoUrl: '/src/assets/images/home_sorted_plastics_1796477925798.jpg',
      sellerName: 'Thabo Mokoena',
      targetCompanyId: 'comp-jhb-valhalla-01',
      targetCompanyName: 'Valhalla Circular Recovery Hub',
      status: 'available',
      offers: [
        {
          id: 'off-seed-01',
          companyId: 'comp-jhb-valhalla-01',
          companyName: 'Valhalla Circular Recovery Hub',
          pricePerKg: 5.5,
          totalOfferAmount: 132,
          currency: 'ZAR',
          pickupWindow: 'Tomorrow 09:00 – 11:30',
          message: 'Our Emmarentia truck passes Komatie Rd tomorrow morning and can weigh on-site.',
          status: 'pending',
          createdAt: iso(-6),
        },
      ],
      createdAt: iso(-18),
    },
    {
      id: 'lot-pta-brooklyn-02',
      title: '38 kg Flattened Corrugated Boxes & Office Paper',
      description:
        'Dry moving boxes flattened and tied with twine alongside clean sorted newspapers and white printer paper.',
      material: 'Cardboard & Paper',
      weightKg: 38,
      askingPricePerKg: 2.3,
      currency: 'ZAR',
      pickupPreference: 'either',
      address: '112 Murray St, Brooklyn, Pretoria, South Africa',
      neighborhood: 'Brooklyn, Pretoria',
      lat: -25.7688,
      lng: 28.2341,
      photoUrl: '/src/assets/images/home_cardboard_paper_1796477925708.jpg',
      sellerName: 'Annelize van der Merwe',
      status: 'available',
      offers: [],
      createdAt: iso(-12),
    },
    {
      id: 'lot-uk-camden-03',
      title: '16 kg Sorted Aluminum Beverage Cans',
      description:
        'Clean crushed drink cans collected from a residential block recycling drive, bagged and ready for kerbside pickup.',
      material: 'Aluminum Cans',
      weightKg: 16,
      askingPricePerKg: 1.25,
      currency: 'GBP',
      pickupPreference: 'pickup_requested',
      address: '45 Gloucester Ave, Camden Town, London, United Kingdom',
      neighborhood: 'Camden Town, London',
      lat: 51.5401,
      lng: -0.1495,
      photoUrl: '/src/assets/images/home_sorted_plastics_1796477925798.jpg',
      sellerName: 'Oliver Bennett',
      targetCompanyId: 'comp-uk-camden-04',
      targetCompanyName: 'Camden GreenLoop Materials Co.',
      status: 'available',
      offers: [],
      createdAt: iso(-9),
    },
    {
      id: 'lot-us-sf-04',
      title: '28 kg Household Copper Wire, Aluminum & Small E-Waste',
      description:
        'Garage cleanout batch with sorted insulated copper cords, old routers, and clean aluminum shelving frames.',
      material: 'E-Waste',
      weightKg: 28,
      askingPricePerKg: 2.25,
      currency: 'USD',
      pickupPreference: 'can_drop_off',
      address: '2140 Evans Ave, San Francisco, United States',
      neighborhood: 'Bayview, San Francisco',
      lat: 37.7468,
      lng: -122.3932,
      photoUrl: '/src/assets/images/recycle_metal_ewaste_1796477925249.jpg',
      sellerName: 'Maya Lin',
      status: 'available',
      offers: [],
      roleCategory: 'waste_generators',
      createdAt: iso(-5),
    },
  ];

  return { companies, listings };
}

class RecyclingMarketStore {
  private state: RecyclingMarketState;

  constructor() {
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): RecyclingMarketState {
    const seed = createInitialRecyclingMarketSeed();
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(RECYCLING_MARKET_FILE)) {
        const raw = fs.readFileSync(RECYCLING_MARKET_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<RecyclingMarketState>;
        if (Array.isArray(parsed.companies) && Array.isArray(parsed.listings)) {
          const seedCompanyById = new Map(seed.companies.map((c) => [c.id, c]));
          const seedListingById = new Map(seed.listings.map((l) => [l.id, l]));
          let changed = false;

          const hydratedCompanies = parsed.companies.map((c) => {
            if (!c.roleCategory) {
              const seeded = seedCompanyById.get(c.id);
              changed = true;
              return {
                ...c,
                roleCategory: seeded?.roleCategory || inferCompanyRecycleCategory(c),
              };
            }
            return c;
          });

          const hydratedListings = parsed.listings.map((l) => {
            if (!l.roleCategory) {
              const seeded = seedListingById.get(l.id);
              changed = true;
              return {
                ...l,
                roleCategory: seeded?.roleCategory || inferListingRecycleCategory(l),
              };
            }
            return l;
          });

          const existingCompanyIds = new Set(hydratedCompanies.map((c) => c.id));
          const existingListingIds = new Set(hydratedListings.map((l) => l.id));
          const missingCompanies = seed.companies.filter((c) => !existingCompanyIds.has(c.id));
          const missingListings = seed.listings.filter((l) => !existingListingIds.has(l.id));
          if (missingCompanies.length > 0 || missingListings.length > 0 || changed) {
            const merged = {
              companies: [...hydratedCompanies, ...missingCompanies],
              listings: [...hydratedListings, ...missingListings],
            };
            this.saveToDisk(merged);
            return merged;
          }
          return {
            companies: hydratedCompanies,
            listings: hydratedListings,
          };
        }
      }
    } catch (err) {
      console.error('Failed to load recycling market store, re-seeding:', err);
    }
    this.saveToDisk(seed);
    return seed;
  }

  private saveToDisk(nextState: RecyclingMarketState): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(RECYCLING_MARKET_FILE, JSON.stringify(nextState, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist recycling market store:', err);
    }
  }

  getCompanies(): RecyclingCompany[] {
    return [...this.state.companies].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getCompanyById(id: string): RecyclingCompany | undefined {
    return this.state.companies.find((c) => c.id === id);
  }

  createCompany(company: RecyclingCompany): RecyclingCompany {
    this.state.companies.unshift(company);
    this.saveToDisk(this.state);
    return company;
  }

  updateCompany(
    id: string,
    patch: Partial<
      Pick<
        RecyclingCompany,
        | 'description'
        | 'pickupAvailable'
        | 'dropoffAvailable'
        | 'minPickupKg'
        | 'operatingHours'
        | 'contactPhone'
        | 'currency'
        | 'rates'
        | 'roleCategory'
      >
    >
  ): RecyclingCompany | null {
    const idx = this.state.companies.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const updated: RecyclingCompany = { ...this.state.companies[idx], ...patch };
    this.state.companies[idx] = updated;
    this.saveToDisk(this.state);
    return updated;
  }

  deleteCompany(id: string): boolean {
    const idx = this.state.companies.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    this.state.companies.splice(idx, 1);
    this.saveToDisk(this.state);
    return true;
  }

  getListings(): RecyclableListing[] {
    return [...this.state.listings].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getListingById(id: string): RecyclableListing | undefined {
    return this.state.listings.find((l) => l.id === id);
  }

  createListing(listing: RecyclableListing): RecyclableListing {
    this.state.listings.unshift(listing);
    this.saveToDisk(this.state);
    return listing;
  }

  addOffer(listingId: string, offer: RecyclableOffer): RecyclableListing | null {
    const idx = this.state.listings.findIndex((l) => l.id === listingId);
    if (idx === -1) return null;
    const current = this.state.listings[idx];
    const updated: RecyclableListing = {
      ...current,
      offers: [offer, ...current.offers],
    };
    this.state.listings[idx] = updated;
    this.saveToDisk(this.state);
    return updated;
  }

  acceptOffer(listingId: string, offerId: string): RecyclableListing | null {
    const idx = this.state.listings.findIndex((l) => l.id === listingId);
    if (idx === -1) return null;
    const current = this.state.listings[idx];
    const target = current.offers.find((o) => o.id === offerId);
    if (!target) return null;
    const updated: RecyclableListing = {
      ...current,
      status: 'offer_accepted',
      acceptedOfferId: offerId,
      offers: current.offers.map((o) => ({
        ...o,
        status: o.id === offerId ? 'accepted' : 'declined',
      })),
    };
    this.state.listings[idx] = updated;
    this.saveToDisk(this.state);
    return updated;
  }

  markListingCollected(listingId: string): RecyclableListing | null {
    const idx = this.state.listings.findIndex((l) => l.id === listingId);
    if (idx === -1) return null;
    const updated: RecyclableListing = {
      ...this.state.listings[idx],
      status: 'collected_paid',
      collectedAt: new Date().toISOString(),
    };
    this.state.listings[idx] = updated;
    this.saveToDisk(this.state);
    return updated;
  }

  deleteListing(id: string): boolean {
    const idx = this.state.listings.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    this.state.listings.splice(idx, 1);
    this.saveToDisk(this.state);
    return true;
  }

  upsertSeedCompany(company: RecyclingCompany): void {
    const idx = this.state.companies.findIndex((c) => c.id === company.id);
    if (idx === -1) {
      this.state.companies.unshift(company);
      this.saveToDisk(this.state);
    } else if (
      (company.ownerId && this.state.companies[idx].ownerId !== company.ownerId) ||
      (company.roleCategory && !this.state.companies[idx].roleCategory)
    ) {
      this.state.companies[idx] = {
        ...this.state.companies[idx],
        ownerId: company.ownerId ?? this.state.companies[idx].ownerId,
        roleCategory: this.state.companies[idx].roleCategory || company.roleCategory,
      };
      this.saveToDisk(this.state);
    }
  }

  upsertSeedListing(listing: RecyclableListing): void {
    const idx = this.state.listings.findIndex((l) => l.id === listing.id);
    if (idx === -1) {
      this.state.listings.unshift(listing);
      this.saveToDisk(this.state);
    } else if (listing.ownerId && this.state.listings[idx].ownerId !== listing.ownerId) {
      this.state.listings[idx] = {
        ...this.state.listings[idx],
        ownerId: listing.ownerId,
        sellerName: listing.sellerName,
      };
      this.saveToDisk(this.state);
    }
  }
}

const ARTICLE_TOPIC_LABELS: Record<ArticleTopic, string> = {
  homeowners: 'Homeowners',
  recycling_business: 'Recycling Co.',
  community: 'Community Hosts',
};

function normalizeArticleTopic(raw: unknown): ArticleTopic {
  if (raw === 'homeowners' || raw === 'recycling_business' || raw === 'community') {
    return raw;
  }
  return 'community';
}

function estimateReadTimeMinutes(body: string, summary: string): number {
  const words = `${summary} ${body}`.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.min(25, Math.ceil(words / 180)));
}

interface ArticleRow {
  id: string;
  owner_id: string | null;
  author_name: string;
  title: string;
  summary: string;
  topic: ArticleTopic;
  topic_label: string;
  read_time_minutes: number;
  cover_url: string;
  body: string;
  key_takeaways: string[] | null;
  published_at: string;
}

function articleToRow(article: CommunityArticle): ArticleRow {
  return {
    id: article.id,
    owner_id: article.ownerId ?? null,
    author_name: article.authorName,
    title: article.title,
    summary: article.summary,
    topic: article.topic,
    topic_label: article.topicLabel,
    read_time_minutes: article.readTimeMinutes,
    cover_url: article.coverUrl,
    body: article.body,
    key_takeaways: article.keyTakeaways,
    published_at: article.publishedAt,
  };
}

function rowToArticle(row: ArticleRow): CommunityArticle {
  const topic = normalizeArticleTopic(row.topic);
  return {
    id: row.id,
    ownerId: row.owner_id ?? undefined,
    authorName: row.author_name || 'Community Author',
    title: row.title,
    summary: row.summary,
    topic,
    topicLabel: row.topic_label || ARTICLE_TOPIC_LABELS[topic],
    readTimeMinutes: Number(row.read_time_minutes) || 4,
    coverUrl: row.cover_url || '/src/assets/images/course_home_sorting_1796492325227.jpg',
    body: row.body,
    keyTakeaways: Array.isArray(row.key_takeaways) ? row.key_takeaways : [],
    publishedAt: row.published_at,
  };
}

function createInitialArticlesSeed(): CommunityArticle[] {
  const now = Date.now();
  const iso = (offsetHours: number) => new Date(now + offsetHours * 3600_000).toISOString();

  return [
    {
      id: 'article-home-sorting-rates',
      title: 'How Rinsing and Resin Separation Lift Your Household Buy-Back Payout',
      summary:
        'A practical look at why keeping clear PET bottles, HDPE jugs, and aluminum cans separate before drop-off earns better per-kg rates.',
      topic: 'homeowners',
      topicLabel: 'Homeowners',
      authorName: 'Thabo Mokoena',
      readTimeMinutes: 4,
      coverUrl: '/src/assets/images/course_home_sorting_1796492325227.jpg',
      publishedAt: iso(-18),
      body: [
        'Home recycling pays best when materials are separated by polymer and fiber before they ever leave your utility area. Local buy-back depots grade every incoming load on dryness, contamination, and single-stream purity—so a quick rinse at the sink directly increases what your bags earn per kilogram.',
        '## Keep Clear PET Apart from Colored Plastics',
        'Check the small resin triangle stamped under each container. Clear water and soda bottles carry the #1 PET stamp and usually fetch the strongest plastic rate when kept away from opaque #2 HDPE milk jugs and laundry containers. Loosely flattening bottles saves storage space while keeping labels readable.',
        '## Use the Fridge Magnet Check for Metals',
        'Touch an everyday magnet to your empty food and beverage cans. Steel food tins contain iron and snap firmly to the magnet, while pure aluminum drink cans remain completely non-magnetic. Keeping steel tins out of your aluminum sack ensures you receive full non-ferrous pricing at the scale.',
        '## Keep Cardboard Bone Dry',
        'Flatten brown shipping boxes, pull off loose packing tape, and keep greasy pizza cartons out of your paper stack. Dry corrugated cardboard adds quick weight so your household batch reaches a company’s minimum curbside pickup threshold.',
      ].join('\n\n'),
      keyTakeaways: [
        'Separate #1 clear PET bottles from opaque #2 HDPE jugs for top plastic grading.',
        'Use a magnet to separate steel food tins from higher-paying aluminum cans.',
        'Store flattened corrugated cardboard indoors so moisture never downgrades the fiber.',
      ],
    },
    {
      id: 'article-buyback-hub-trust',
      title: 'Inside a Transparent Buy-Back Hub: Fair Scales, Rates & Suburb Routes',
      summary:
        'How local recycling companies build repeat household supply through visible tare checks, clear rate boards, and batched neighborhood pickups.',
      topic: 'recycling_business',
      topicLabel: 'Recycling Co.',
      authorName: 'Valhalla Circular Editorial',
      readTimeMinutes: 5,
      coverUrl: '/src/assets/images/course_recycling_hub_1796492326063.jpg',
      publishedAt: iso(-42),
      body: [
        'Publishing clear per-kilogram buy rates by material stream turns occasional household drop-offs into dependable weekly supply. When residents know exactly what clean PET, aluminum, copper, and dry cardboard pay, they arrive pre-sorted—cutting manual sorting time at your receiving dock.',
        '## Visible Scale Tare Builds Instant Trust',
        'Always place empty reusable crates on the digital platform scale and press Tare in plain view of the seller before loading recyclables. Calibrate scales weekly with a certified test weight and apply consistent, written moisture deductions if cardboard arrives damp.',
        '## Batch Neighborhood Pickups by Window',
        'Sending a truck across town for a single 3 kg box quickly erodes margin. Instead, publish two fixed pickup windows per city or suburb each week paired with a realistic minimum pickup weight, and leave spare labeled mesh sacks behind for recurring households.',
      ].join('\n\n'),
      keyTakeaways: [
        'Post per-kg rates per material so sellers sort cleanly before arrival.',
        'Zero reusable collection crates in full view of the seller before weighing.',
        'Group residential pickups into fixed weekly suburb windows to lower fuel cost per kg.',
      ],
    },
    {
      id: 'article-safe-community-cleanups',
      title: 'Field Notes from 20 Neighborhood Cleanups: Briefings, Gear & Two-Bag Sorting',
      summary:
        'Lessons from local cleanup organizers on picking safe meeting spots, matching volunteer caps to gear, and diverting cans straight to recyclers.',
      topic: 'community',
      topicLabel: 'Community Hosts',
      authorName: 'Nomsa Dlamini',
      readTimeMinutes: 4,
      coverUrl: '/src/assets/images/course_community_leader_1796492327039.jpg',
      publishedAt: iso(-64),
      body: [
        'Great community cleanups begin long before the first bag is opened. Choosing a shaded, easy-to-find meeting landmark with nearby parking and bag-drop access makes it effortless for first-time neighbors to show up on time.',
        '## Match Your Volunteer Cap to Available Gear',
        'Set a realistic volunteer limit based on the gloves, litter grabbers, and heavy-duty bags you have on hand. Nothing slows momentum faster than eager volunteers arriving without safe gear.',
        '## Run a Crisp Five-Minute Safety Briefing',
        'Before teams spread out along parks, footpaths, or stream banks, cover buddy pairs, closed-toe shoes, and strict no-touch rules for sharps, broken glass, and unlabeled containers. Mark hazardous items on the map for municipal pickup instead of bagging them.',
        '## Hand Out Two Bags per Pair',
        'Give every pair one bag for damp general litter and a second bag strictly for intact aluminum cans and clean PET bottles. Pre-arrange a weigh-in with a local buy-back depot so recovered recyclables help fund gloves and refreshments for the next cleanup.',
      ].join('\n\n'),
      keyTakeaways: [
        'Cap registrations to match available gloves, grabbers, and sorting bags.',
        'Brief volunteers to flag—never handle—sharps or unknown chemical containers.',
        'Use a dedicated second bag for intact cans and bottles so they stay recyclable.',
      ],
    },
    {
      id: 'article-ewaste-battery-safety',
      title: 'Why Taping Battery Terminals Matters Before Dropping Off Old Electronics',
      summary:
        'Simple precautions for storing lithium-ion cells, separating copper cords, and wiping personal data off old routers and phones.',
      topic: 'homeowners',
      topicLabel: 'Homeowners',
      authorName: 'Maya Lin',
      readTimeMinutes: 4,
      coverUrl: '/src/assets/images/course_metals_ewaste_1796492327036.jpg',
      publishedAt: iso(-88),
      body: [
        'Old laptops, cordless tools, and power banks often sit in drawers for years because people are unsure how to dispose of them safely. Handling lithium-ion batteries carefully is the single most important step before e-waste ever enters a collection bin.',
        '## Prevent Short Circuits with Tape',
        'Never drop loose lithium batteries into scrap metal buckets or curbside plastic bins. Compaction or metal-to-metal contact can puncture a cell and trigger intense fires inside trucks. Cover exposed metal contacts with electrical or packing tape and store batteries in a dry, non-conductive container.',
        '## Clean Extrusions & Factory Resets',
        'If you are sorting aluminum shelving frames or insulated copper cords alongside old appliances, remove steel screws and plastic end-caps first so the aluminum grades cleanly. Always back up data, remove SIM cards, and factory reset phones or Wi-Fi routers while keeping LCD screens intact.',
      ].join('\n\n'),
      keyTakeaways: [
        'Tape exposed lithium battery terminals and keep cells out of curbside/scrap bins.',
        'Strip steel screws from aluminum frames for higher clean-extrusion scrap value.',
        'Factory reset phones and routers before drop-off without breaking screens.',
      ],
    },
    {
      id: 'article-alleyway-restoration',
      title: 'Turning an Illegal Dumping Lane into a Clean Neighborhood Walkway',
      summary:
        'How one block documented recurring dumping, coordinated Saturday sweeps, and used before-and-after proof to keep the lane clear.',
      topic: 'community',
      topicLabel: 'Community Hosts',
      authorName: 'Oliver Bennett',
      readTimeMinutes: 3,
      coverUrl: '/src/assets/images/spot_alley_cleaned_1795254462196.jpg',
      publishedAt: iso(-120),
      body: [
        'Back lanes and pedestrian cut-throughs tend to attract illegal dumping once a single pile goes uncollected for more than a week. Visibility and fast reporting break that cycle.',
        '## Document, Schedule, and Follow Up',
        'By pinning the exact coordinates and photo on the local map, twelve neighbors organized a 90-minute Saturday sweep, sorted two sacks of corrugated cardboard and metal cans, and posted an after-photo showing the cleared lane.',
        '## Keeping Clear Spaces Clear',
        'Adding solar motion lighting and clear recycling collection schedules nearby cut repeat dumping to zero over the following three months.',
      ].join('\n\n'),
      keyTakeaways: [
        'Pin dumping hotspots early before one pile attracts a second.',
        'Publish after-cleanup photos to rally ongoing neighborhood pride.',
        'Pair cleanups with clear household recycling drop-off reminders.',
      ],
    },
    {
      id: 'article-cardboard-baling-guide',
      title: 'Preparing Commercial & Household Cardboard for High-Grade Mill Recovery',
      summary:
        'What paper mills look for when buying OCC cardboard bundles—and the moisture and tape habits that protect your payout.',
      topic: 'recycling_business',
      topicLabel: 'Recycling Co.',
      authorName: 'Annelize van der Merwe',
      readTimeMinutes: 3,
      coverUrl: '/src/assets/images/home_cardboard_paper_1796477925708.jpg',
      publishedAt: iso(-150),
      body: [
        'Old corrugated containers (OCC) make up one of the steadier high-volume streams in community recycling. Because paper mills pay strictly on dry recoverable fiber, moisture and food oil are the biggest threats to load quality.',
        '## Keep Kraft Boxes Apart from Coated Food Cartons',
        'Waxed produce boxes, wet food sleeves, and plastic-lined freezer cartons break down differently in pulpers than plain brown corrugated cardboard. Sorting clean brown shipping boxes into their own stack ensures faster inspection at the weighbridge and stronger bale pricing.',
      ].join('\n\n'),
      keyTakeaways: [
        'Separate clean brown corrugated boxes from waxed or plastic-coated cartons.',
        'Store flattened stacks off damp garage floors on pallets or cardboard sheets.',
      ],
    },
  ];
}

class ArticleStore {
  private articles: CommunityArticle[];
  private supabase: SupabaseClient | null = null;
  private supabaseSeeded = false;

  constructor() {
    this.articles = this.loadFromDisk();
    const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)?.trim();
    const supabaseKey = (
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
    )?.trim();
    if (supabaseUrl && supabaseKey) {
      this.supabase = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false },
      });
    }
  }

  private loadFromDisk(): CommunityArticle[] {
    const seed = createInitialArticlesSeed();
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(ARTICLES_FILE)) {
        const raw = fs.readFileSync(ARTICLES_FILE, 'utf8');
        const parsed = JSON.parse(raw) as CommunityArticle[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(parsed.map((a) => a.id));
          const missing = seed.filter((a) => !existingIds.has(a.id));
          if (missing.length > 0) {
            const merged = [...parsed, ...missing];
            this.saveToDisk(merged);
            return merged;
          }
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to load articles store, re-seeding:', err);
    }
    this.saveToDisk(seed);
    return seed;
  }

  private saveToDisk(nextArticles: CommunityArticle[]): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(ARTICLES_FILE, JSON.stringify(nextArticles, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist articles store:', err);
    }
  }

  private async maybeSeedSupabase(): Promise<void> {
    if (!this.supabase || this.supabaseSeeded) return;
    try {
      const seed = createInitialArticlesSeed();
      const seedIds = seed.map((a) => a.id);
      const { data: existingRows, error } = await this.supabase
        .from('articles')
        .select('id')
        .in('id', seedIds);
      if (error) return;
      const existingSet = new Set((existingRows || []).map((r: { id: string }) => r.id));
      const missing = seed.filter((a) => !existingSet.has(a.id));
      if (missing.length > 0) {
        await this.supabase.from('articles').upsert(missing.map(articleToRow));
      }
      this.supabaseSeeded = true;
    } catch {
      // Fallback to local file store if articles table isn't created yet
    }
  }

  async getArticles(): Promise<CommunityArticle[]> {
    if (this.supabase) {
      await this.maybeSeedSupabase();
      const { data, error } = await this.supabase
        .from('articles')
        .select('*')
        .order('published_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return (data as ArticleRow[]).map(rowToArticle);
      }
    }
    return [...this.articles].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }

  async getArticleById(id: string): Promise<CommunityArticle | undefined> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('articles')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        return rowToArticle(data as ArticleRow);
      }
    }
    return this.articles.find((a) => a.id === id);
  }

  async createArticle(article: CommunityArticle): Promise<CommunityArticle> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('articles')
        .insert(articleToRow(article))
        .select('*')
        .single();
      if (!error && data) {
        return rowToArticle(data as ArticleRow);
      }
      if (error) {
        console.warn('Supabase createArticle fallback to local store:', error.message);
      }
    }

    this.articles.unshift(article);
    this.saveToDisk(this.articles);
    return article;
  }

  async deleteArticle(id: string): Promise<boolean> {
    if (this.supabase) {
      const { error } = await this.supabase.from('articles').delete().eq('id', id);
      if (!error) {
        this.articles = this.articles.filter((a) => a.id !== id);
        this.saveToDisk(this.articles);
        return true;
      }
    }
    const idx = this.articles.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    this.articles.splice(idx, 1);
    this.saveToDisk(this.articles);
    return true;
  }

  async ensureSeedArticle(article: CommunityArticle): Promise<void> {
    const existing = await this.getArticleById(article.id);
    if (!existing) {
      await this.createArticle(article);
      return;
    }
    if (article.ownerId && existing.ownerId !== article.ownerId) {
      if (this.supabase) {
        await this.supabase
          .from('articles')
          .update({ owner_id: article.ownerId, author_name: article.authorName })
          .eq('id', article.id);
      }
      const idx = this.articles.findIndex((a) => a.id === article.id);
      if (idx !== -1) {
        this.articles[idx] = {
          ...this.articles[idx],
          ownerId: article.ownerId,
          authorName: article.authorName,
        };
        this.saveToDisk(this.articles);
      }
    }
  }
}

interface BusinessApplicationRow {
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
  details: Record<string, unknown> | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at?: string | null;
}

function rowToBusinessApplication(row: BusinessApplicationRow): BusinessApplication {
  return {
    id: row.id,
    member_id: row.member_id,
    business_name: row.business_name,
    description: row.description || '',
    type: row.type,
    setup: row.setup,
    contact_person: row.contact_person,
    email: row.email,
    phone: row.phone,
    location: row.location,
    agreed: Boolean(row.agreed),
    status: row.status,
    verified: Boolean(row.verified),
    details: row.details && typeof row.details === 'object' ? row.details : {},
    rejection_reason: row.rejection_reason ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at ?? undefined,
  };
}

function validateBusinessApplicationInput(raw: unknown):
  | { ok: true; data: BusinessApplicationPayload }
  | { ok: false; error: string; fieldErrors: Record<string, string> } {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const business_name =
    typeof body.business_name === 'string' ? body.business_name.trim() : '';
  if (business_name.length < 2 || business_name.length > 80) {
    fieldErrors.business_name = 'Business name must be between 2 and 80 characters.';
  }

  const description =
    typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length > 150) {
    fieldErrors.description = 'Short description cannot exceed 150 characters.';
  }

  const type = body.type as BusinessApplicationType;
  if (
    typeof body.type !== 'string' ||
    !(VALID_BUSINESS_APPLICATION_TYPES as string[]).includes(body.type)
  ) {
    fieldErrors.type = 'Please select one business type.';
  }

  const setup = body.setup as BusinessSetupType;
  if (
    typeof body.setup !== 'string' ||
    !(VALID_BUSINESS_SETUP_TYPES as string[]).includes(body.setup)
  ) {
    fieldErrors.setup = 'Please select how your business is set up.';
  }

  const contact_person =
    typeof body.contact_person === 'string' ? body.contact_person.trim() : '';
  if (contact_person.length < 2 || contact_person.length > 80) {
    fieldErrors.contact_person = 'Contact person must be between 2 and 80 characters.';
  }

  const email =
    typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    fieldErrors.email = 'Please enter a valid email address.';
  }

  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const phoneDigits = phone.replace(/\D/g, '');
  if (!phone.startsWith('+') || phoneDigits.length < 7 || phoneDigits.length > 15) {
    fieldErrors.phone =
      'Enter phone or WhatsApp with country code (e.g. +27 82 123 4567).';
  }

  const rawLoc =
    body.location && typeof body.location === 'object'
      ? (body.location as Record<string, unknown>)
      : {};
  const address = typeof rawLoc.address === 'string' ? rawLoc.address.trim().slice(0, 240) : '';
  const neighborhood =
    typeof rawLoc.neighborhood === 'string' && rawLoc.neighborhood.trim()
      ? rawLoc.neighborhood.trim().slice(0, 120)
      : undefined;
  const lat = Number(rawLoc.lat);
  const lng = Number(rawLoc.lng);
  if (
    address.length < 2 ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    fieldErrors.location = 'Please choose a location by dropping a pin or searching an address.';
  }

  const agreed = body.agreed === true;
  if (!agreed) {
    fieldErrors.agreed = 'You must confirm the details and agree to the community rules.';
  }

  const firstError = Object.values(fieldErrors)[0];
  if (firstError) {
    return { ok: false, error: firstError, fieldErrors };
  }

  return {
    ok: true,
    data: {
      business_name,
      description,
      type,
      setup,
      contact_person,
      email,
      phone,
      location: {
        address,
        ...(neighborhood ? { neighborhood } : {}),
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      },
      agreed: true,
    },
  };
}

class BusinessApplicationConflictError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

class BusinessApplicationStore {
  private applications: BusinessApplication[];
  private supabaseUrl?: string;
  private supabaseServiceKey?: string;
  private supabaseAnonKey?: string;
  private supabaseAdmin: SupabaseClient | null = null;

  constructor() {
    this.applications = this.loadFromDisk();
    const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)?.trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY)?.trim();
    const key = serviceKey || anonKey;
    if (supabaseUrl && key) {
      this.supabaseUrl = supabaseUrl;
      this.supabaseServiceKey = serviceKey;
      this.supabaseAnonKey = anonKey;
      this.supabaseAdmin = createClient(supabaseUrl, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
    }
  }

  private getDbClient(accessToken?: string): SupabaseClient | null {
    if (this.supabaseServiceKey && this.supabaseAdmin) {
      return this.supabaseAdmin;
    }
    if (accessToken && this.supabaseUrl && (this.supabaseAnonKey || this.supabaseServiceKey)) {
      return createClient(
        this.supabaseUrl,
        (this.supabaseAnonKey || this.supabaseServiceKey)!,
        {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
          global: { headers: { Authorization: `Bearer ${accessToken}` } },
        }
      );
    }
    return this.supabaseAdmin;
  }

  private loadFromDisk(): BusinessApplication[] {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(BUSINESS_APPLICATIONS_FILE)) {
        const raw = fs.readFileSync(BUSINESS_APPLICATIONS_FILE, 'utf8');
        const parsed = JSON.parse(raw) as BusinessApplication[];
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to load business applications store:', err);
    }
    this.saveToDisk([]);
    return [];
  }

  private saveToDisk(items: BusinessApplication[]): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(BUSINESS_APPLICATIONS_FILE, JSON.stringify(items, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist business applications store:', err);
    }
  }

  private upsertLocal(appRecord: BusinessApplication): void {
    const idx = this.applications.findIndex(
      (item) => item.member_id === appRecord.member_id || item.id === appRecord.id
    );
    if (idx === -1) {
      this.applications.unshift(appRecord);
    } else {
      this.applications[idx] = appRecord;
    }
    this.saveToDisk(this.applications);
  }

  async getByMemberId(
    memberId: string,
    accessToken?: string
  ): Promise<BusinessApplication | null> {
    const dbClient = this.getDbClient(accessToken);
    if (dbClient) {
      try {
        const { data, error } = await dbClient
          .from('business_applications')
          .select('*')
          .eq('member_id', memberId)
          .maybeSingle();
        if (!error && data) {
          const mapped = rowToBusinessApplication(data as BusinessApplicationRow);
          this.upsertLocal(mapped);
          return mapped;
        }
      } catch {
        // Fallback to local store if table is not yet migrated
      }
    }
    return this.applications.find((item) => item.member_id === memberId) || null;
  }

  async getById(id: string): Promise<BusinessApplication | null> {
    if (this.supabaseServiceKey && this.supabaseAdmin) {
      try {
        const { data, error } = await this.supabaseAdmin
          .from('business_applications')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!error && data) {
          const mapped = rowToBusinessApplication(data as BusinessApplicationRow);
          this.upsertLocal(mapped);
          return mapped;
        }
      } catch {
        // Fallback to local store
      }
    }
    return this.applications.find((item) => item.id === id) || null;
  }

  async submitApplication(
    memberId: string,
    payload: BusinessApplicationPayload,
    accessToken?: string
  ): Promise<BusinessApplication> {
    const existing = await this.getByMemberId(memberId, accessToken);
    if (existing && existing.status === 'pending') {
      throw new BusinessApplicationConflictError(
        'You already have a pending business application. Edit your pending application instead.',
        409
      );
    }
    if (existing && existing.status === 'approved') {
      throw new BusinessApplicationConflictError(
        'Your business application is already approved.',
        409
      );
    }

    const now = new Date().toISOString();
    const record: BusinessApplication = {
      id: existing?.id || `bapp-${crypto.randomUUID().slice(0, 8)}`,
      member_id: memberId,
      business_name: payload.business_name,
      description: payload.description,
      type: payload.type,
      setup: payload.setup,
      contact_person: payload.contact_person,
      email: payload.email,
      phone: payload.phone,
      location: payload.location,
      agreed: true,
      status: 'pending',
      verified: false,
      details: {},
      rejection_reason: null,
      created_at: now,
      updated_at: now,
    };

    const dbClient = this.getDbClient(accessToken);
    if (dbClient) {
      try {
        const { data, error } = await dbClient
          .from('business_applications')
          .upsert(record, { onConflict: 'member_id' })
          .select('*')
          .single();
        if (!error && data) {
          const mapped = rowToBusinessApplication(data as BusinessApplicationRow);
          this.upsertLocal(mapped);
          return mapped;
        }
      } catch {
        // Persist locally below
      }
    }

    this.upsertLocal(record);
    return record;
  }

  async updatePendingApplication(
    memberId: string,
    payload: BusinessApplicationPayload,
    accessToken?: string
  ): Promise<BusinessApplication> {
    const existing = await this.getByMemberId(memberId, accessToken);
    if (!existing) {
      throw new BusinessApplicationConflictError('No business application found to edit.', 404);
    }
    if (existing.status !== 'pending') {
      throw new BusinessApplicationConflictError(
        'Only pending applications can be edited.',
        409
      );
    }

    const updated: BusinessApplication = {
      ...existing,
      business_name: payload.business_name,
      description: payload.description,
      type: payload.type,
      setup: payload.setup,
      contact_person: payload.contact_person,
      email: payload.email,
      phone: payload.phone,
      location: payload.location,
      agreed: true,
      status: 'pending',
      verified: false,
      details: {},
      rejection_reason: null,
      updated_at: new Date().toISOString(),
    };

    const dbClient = this.getDbClient(accessToken);
    if (dbClient) {
      try {
        const { data, error } = await dbClient
          .from('business_applications')
          .update({
            business_name: updated.business_name,
            description: updated.description,
            type: updated.type,
            setup: updated.setup,
            contact_person: updated.contact_person,
            email: updated.email,
            phone: updated.phone,
            location: updated.location,
            agreed: true,
            status: 'pending',
            verified: false,
            details: {},
            rejection_reason: null,
            updated_at: updated.updated_at,
          })
          .eq('member_id', memberId)
          .eq('status', 'pending')
          .select('*')
          .single();
        if (!error && data) {
          const mapped = rowToBusinessApplication(data as BusinessApplicationRow);
          this.upsertLocal(mapped);
          return mapped;
        }
      } catch {
        // Persist locally below
      }
    }

    this.upsertLocal(updated);
    return updated;
  }

  async setDetails(
    memberId: string,
    details: Record<string, unknown>,
    accessToken?: string
  ): Promise<BusinessApplication | null> {
    const existing = await this.getByMemberId(memberId, accessToken);
    if (!existing) return null;

    const updated: BusinessApplication = {
      ...existing,
      details,
      updated_at: new Date().toISOString(),
    };

    const dbClient = this.getDbClient(accessToken);
    if (dbClient) {
      try {
        await dbClient
          .from('business_applications')
          .update({ details, updated_at: updated.updated_at })
          .eq('member_id', memberId);
      } catch {
        // Ignore if table not yet migrated
      }
    }

    this.upsertLocal(updated);
    return updated;
  }

  async reviewApplication(
    id: string,
    decision: 'approved' | 'rejected',
    rejectionReason?: string
  ): Promise<BusinessApplication | null> {
    const existing = await this.getById(id);
    if (!existing) return null;

    const updated: BusinessApplication = {
      ...existing,
      status: decision,
      verified: decision === 'approved',
      rejection_reason:
        decision === 'rejected'
          ? (rejectionReason?.trim().slice(0, 300) ||
            'Application did not meet verification requirements.')
          : null,
      updated_at: new Date().toISOString(),
    };

    if (this.supabaseServiceKey && this.supabaseAdmin) {
      try {
        const { data, error } = await this.supabaseAdmin
          .from('business_applications')
          .update({
            status: updated.status,
            verified: updated.verified,
            rejection_reason: updated.rejection_reason,
            updated_at: updated.updated_at,
          })
          .eq('id', id)
          .select('*')
          .single();
        if (!error && data) {
          const mapped = rowToBusinessApplication(data as BusinessApplicationRow);
          this.upsertLocal(mapped);
          return mapped;
        }
      } catch {
        // Persist locally below
      }
    }

    this.upsertLocal(updated);
    return updated;
  }
}

function toPublicArticle(article: CommunityArticle, authUser: AuthUser | null): CommunityArticle {
  return {
    ...article,
    isOwner: Boolean(authUser && article.ownerId && article.ownerId === authUser.id),
  };
}

function toPublicCompany(company: RecyclingCompany, authUser: AuthUser | null): RecyclingCompany {
  return {
    ...company,
    roleCategory: inferCompanyRecycleCategory(company),
    isOwner: Boolean(authUser && company.ownerId && company.ownerId === authUser.id),
  };
}

function toPublicListing(listing: RecyclableListing, authUser: AuthUser | null): RecyclableListing {
  const isOwner = Boolean(authUser && listing.ownerId && listing.ownerId === authUser.id);
  const visibleOffers = listing.offers
    .filter((offer) => {
      if (isOwner) return true;
      if (authUser && offer.buyerUserId && offer.buyerUserId === authUser.id) return true;
      return false;
    })
    .map((offer) => ({
      ...offer,
      isBuyer: Boolean(authUser && offer.buyerUserId && offer.buyerUserId === authUser.id),
    }));

  return {
    ...listing,
    roleCategory: inferListingRecycleCategory(listing),
    isOwner,
    offerCount: listing.offers.length,
    offers: visibleOffers,
  };
}

function applySpotRls(
  spot: CleanupSpot,
  rlsStore: RlsOwnershipStore,
  authUser: AuthUser | null
): CleanupSpot {
  const ownerId = spot.ownerId || rlsStore.getSpotOwner(spot.id);
  return {
    ...spot,
    ownerId,
    isOwner: Boolean(authUser && ownerId && ownerId === authUser.id),
  };
}

function isEventRlsOwner(
  event: CleanupEvent,
  rlsStore: RlsOwnershipStore,
  authUser: AuthUser | null
): boolean {
  if (!authUser) return false;
  const eventOwnerId = event.ownerId || rlsStore.getEventOwner(event.id);
  const spotOwnerId = event.spotId ? rlsStore.getSpotOwner(event.spotId) : undefined;
  return Boolean(
    (eventOwnerId && eventOwnerId === authUser.id) ||
      (spotOwnerId && spotOwnerId === authUser.id)
  );
}

const SEEDED_EVENT_REWARDS: Record<string, { amount: number; currency: string }> = {
  'event-jhb-spruit-01': { amount: 180, currency: 'R' },
  'event-jhb-zoolake-04': { amount: 150, currency: 'R' },
  'event-jhb-maboneng-05': { amount: 200, currency: 'R' },
  'event-jhb-melville-06': { amount: 160, currency: 'R' },
  'event-pta-muckleneuk-07': { amount: 150, currency: 'R' },
  'event-pta-hatfield-08': { amount: 140, currency: 'R' },
  'event-pta-moreleta-09': { amount: 175, currency: 'R' },
  'event-pta-brooklyn-10': { amount: 150, currency: 'R' },
  'event-cpt-mouille-02': { amount: 160, currency: 'R' },
  'event-dbn-umngeni-03': { amount: 220, currency: 'R' },
  'event-uk-camden-11': { amount: 25, currency: '£' },
  'event-us-sf-12': { amount: 35, currency: '$' },
  'event-jp-asakusa-13': { amount: 3500, currency: '¥' },
  'event-au-bondi-14': { amount: 40, currency: 'A$' },
  'event-ke-westlands-15': { amount: 1500, currency: 'KES ' },
  'event-test1-rosebank-01': { amount: 175, currency: 'R' },
};

function sanitizeRewardCurrency(raw: unknown): string {
  const allowed = ['R', '$', '£', '€', 'A$', '¥', 'KES '];
  if (typeof raw === 'string' && allowed.includes(raw)) return raw;
  return '$';
}

function toPublicEvent(
  event: CleanupEvent,
  spots: CleanupSpot[],
  authStore: ReporterAuthStore,
  rlsStore: RlsOwnershipStore,
  authUser: AuthUser | null
): CleanupEvent {
  const linkedSpot = event.spotId ? spots.find((s) => s.id === event.spotId) : undefined;
  const reporterName = linkedSpot?.reportedBy || event.organizer;
  const ownerId = event.ownerId || rlsStore.getEventOwner(event.id);
  const isOwner = isEventRlsOwner(event, rlsStore, authUser);
  const hasJoined = Boolean(
    authUser && event.volunteers.some((v) => v.userId === authUser.id)
  );
  const seededReward = SEEDED_EVENT_REWARDS[event.id];
  const participantReward =
    typeof event.participantReward === 'number'
      ? event.participantReward
      : seededReward?.amount ?? 0;
  const rewardCurrency = event.rewardCurrency || seededReward?.currency || '$';

  const linkedCompany = rlsStore.getEventCompany(event.id);
  const companyId = event.companyId || linkedCompany?.companyId;
  const companyName = event.companyName || linkedCompany?.companyName;

  return {
    ...event,
    companyId,
    companyName,
    organizer: companyName || event.organizer,
    participantReward,
    rewardCurrency,
    ownerId,
    isOwner,
    hasJoined,
    volunteerCount: event.volunteers.length,
    volunteers: isOwner
      ? event.volunteers.map(({ userId: _uid, ...v }) => v)
      : [],
    reporterName,
    reporterClaimed: authStore.isClaimed(event.id, event.spotId),
  };
}

const TEST_MEMBER_EMAIL = 'test1@gmail.com';
const TEST_MEMBER_DEFAULTS = {
  displayName: 'Alex Mokoena',
  accountType: 'community_member' as UserAccountType,
  country: 'South Africa',
  stateProvince: 'Gauteng',
  suburb: 'Johannesburg',
  nicheCategory: 'collectors' as NicheCategoryId,
  nicheFocus: 'Private waste companies',
};

const activeTestSeedPromises = new Map<string, Promise<void>>();

async function seedActivitiesForMember(
  authUser: AuthUser,
  deps: {
    store: CommunityStore;
    rlsStore: RlsOwnershipStore;
    recyclingStore: RecyclingMarketStore;
    articleStore: ArticleStore;
  }
): Promise<void> {
  const existingLock = activeTestSeedPromises.get(authUser.id);
  if (existingLock) {
    return existingLock;
  }

  const run = (async () => {
    const { store, rlsStore, recyclingStore, articleStore } = deps;
    const now = Date.now();
    const iso = (offsetHours: number) => new Date(now + offsetHours * 3600_000).toISOString();
    const futureDate = (daysAhead: number) =>
      new Date(now + daysAhead * 86400_000).toISOString().slice(0, 10);

    const [spots, events] = await Promise.all([store.getSpots(), store.getEvents()]);

    // 1. Two reported spots owned by test1@gmail.com (1 cleaned + 1 scheduled)
    const testSpots: CleanupSpot[] = [
      {
        id: 'spot-test1-spruit-01',
        title: 'Parkview Lower Spruit Culvert Plastics',
        description:
          'Accumulated beverage bottles, food wrappers, and broken glass bottles cleared from the Parkview footbridge stormwater grate during a weekend neighbor sweep.',
        address: '42 Lower Park Dr, Parkview, Johannesburg, South Africa',
        neighborhood: 'Parkview, Johannesburg',
        lat: -26.1569,
        lng: 28.0218,
        priority: 'high',
        status: 'cleaned',
        wasteTypes: ['Plastics', 'Glass', 'Cans'],
        photoUrl: '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg',
        afterPhotoUrl: '/src/assets/images/spot_alley_cleaned_1795254462196.jpg',
        reportedBy: authUser.displayName,
        createdAt: iso(-96),
        cleanedAt: iso(-30),
        bagsCollected: 14,
        upvotes: 19,
      },
      {
        id: 'spot-test1-rosebank-02',
        title: 'Rosebank Tyrwhitt Service Lane Packaging Pile',
        description:
          'Flattened corrugated cartons, loose PET shrink wrap, and aluminum cans stacked beside the public pedestrian cut-through behind Tyrwhitt Avenue.',
        address: '15 Tyrwhitt Ave Service Lane, Rosebank, Johannesburg, South Africa',
        neighborhood: 'Rosebank, Johannesburg',
        lat: -26.1467,
        lng: 28.0416,
        priority: 'medium',
        status: 'scheduled',
        wasteTypes: ['Cardboard', 'Plastics', 'Metal'],
        photoUrl: '/src/assets/images/spot_underpass_dumping_1795254462665.jpg',
        reportedBy: authUser.displayName,
        createdAt: iso(-28),
        upvotes: 11,
      },
    ];

    for (const spot of testSpots) {
      if (!spots.some((s) => s.id === spot.id)) {
        await store.createSpot(spot);
      }
      rlsStore.setSpotOwner(spot.id, authUser.id);
    }

    // Record community upvote activity on a coastal spot
    if (!rlsStore.hasUpvotedSpot('spot-cpt-promenade-02', authUser.id)) {
      rlsStore.recordSpotUpvote('spot-cpt-promenade-02', authUser.id);
    }

    // 2. Hosted cleanup job + RSVP attendance on two active local cleanups
    const hostedEvent: CleanupEvent = {
      id: 'event-test1-rosebank-01',
      spotId: 'spot-test1-rosebank-02',
      title: 'Rosebank Service Lane Recovery & Sorting',
      description:
        'Morning community blitz clearing dumped packaging and separating dry corrugated cardboard and clear PET bottles for local buy-back pickup.',
      locationName: 'Rosebank, Johannesburg',
      meetingPoint: 'Tyrwhitt Ave pedestrian corner beside Rosebank Library',
      lat: -26.1467,
      lng: 28.0416,
      date: futureDate(4),
      startTime: '08:30',
      durationHours: 2,
      organizer: 'Parkview Community Recovery Depot',
      companyId: 'comp-test1-hub-01',
      companyName: 'Parkview Community Recovery Depot',
      participantReward: 175,
      rewardCurrency: 'R',
      suppliesProvided: ['Heavy-Duty Bags', 'Work Gloves', 'Litter Grabbers', 'Sorting Sacks'],
      maxVolunteers: 18,
      volunteers: [
        {
          id: 'v-test1-host',
          name: authUser.displayName,
          joinedAt: iso(-24),
          userId: authUser.id,
        },
        { id: 'v-test1-2', name: 'Sipho Ndlovu', joinedAt: iso(-16) },
        { id: 'v-test1-3', name: 'Naledi Khumalo', joinedAt: iso(-9) },
      ],
      comments: [
        {
          id: 'c-test1-1',
          author: authUser.displayName,
          text: 'Color-coded sacks for aluminum cans and clear PET bottles will be handed out at 08:30.',
          createdAt: iso(-10),
        },
      ],
      bannerUrl: '/src/assets/images/event_community_cleanup_1795254462822.jpg',
      createdAt: iso(-26),
    };

    if (!events.some((e) => e.id === hostedEvent.id)) {
      await store.createEvent(hostedEvent);
    }
    rlsStore.setEventOwner(hostedEvent.id, authUser.id);
    rlsStore.setEventCompany(
      hostedEvent.id,
      'comp-test1-hub-01',
      'Parkview Community Recovery Depot'
    );

    for (const joinEventId of ['event-jhb-spruit-01', 'event-jhb-zoolake-04']) {
      const targetEv = events.find((e) => e.id === joinEventId);
      if (targetEv && !targetEv.volunteers.some((v) => v.userId === authUser.id)) {
        await store.rsvpEvent(joinEventId, authUser.displayName, 'join', authUser.id);
      }
    }

    // 3. Recycling Market Hub + 2 Recyclable Lots owned by test1@gmail.com
    const testCompany: RecyclingCompany = {
      id: 'comp-test1-hub-01',
      ownerId: authUser.id,
      name: 'Parkview Community Recovery Depot',
      description:
        'Neighborhood collection and buy-back partner paying same-day rates for sorted PET plastics, crushed aluminum cans, and dry corrugated cardboard across Parkview and Rosebank.',
      address: '88 Tyrone Ave, Parkview, Johannesburg, South Africa',
      neighborhood: 'Parkview, Johannesburg',
      lat: -26.1584,
      lng: 28.0235,
      pickupAvailable: true,
      dropoffAvailable: true,
      minPickupKg: 10,
      operatingHours: 'Mon–Sat · 08:00 – 16:30',
      contactPhone: '+27 11 555 0172',
      currency: 'ZAR',
      rates: [
        { material: 'PET Plastics', pricePerKg: 5.7, minKg: 5 },
        { material: 'Aluminum Cans', pricePerKg: 21.5, minKg: 2 },
        { material: 'Cardboard & Paper', pricePerKg: 2.5, minKg: 8 },
      ],
      bannerUrl: '/src/assets/images/recycle_facility_depot_1796477925003.jpg',
      roleCategory: 'collectors',
      createdAt: iso(-72),
    };
    recyclingStore.upsertSeedCompany(testCompany);

    const testListings: RecyclableListing[] = [
      {
        id: 'lot-test1-pet-01',
        ownerId: authUser.id,
        sellerName: authUser.displayName,
        title: '26 kg Sorted Clear PET & Milk Jugs',
        description:
          'Rinsed and crushed #1 clear PET bottles and #2 HDPE milk jugs separated into two clean mesh sacks ready for collection.',
        material: 'PET Plastics',
        weightKg: 26,
        askingPricePerKg: 5.5,
        currency: 'ZAR',
        pickupPreference: 'pickup_requested',
        address: '42 Lower Park Dr, Parkview, Johannesburg, South Africa',
        neighborhood: 'Parkview, Johannesburg',
        lat: -26.1569,
        lng: 28.0218,
        photoUrl: '/src/assets/images/home_sorted_plastics_1796477925798.jpg',
        targetCompanyId: 'comp-jhb-valhalla-01',
        targetCompanyName: 'Valhalla Circular Recovery Hub',
        status: 'available',
        roleCategory: 'waste_generators',
        offers: [
          {
            id: 'off-test1-01',
            companyId: 'comp-jhb-valhalla-01',
            companyName: 'Valhalla Circular Recovery Hub',
            pricePerKg: 5.5,
            totalOfferAmount: 143,
            currency: 'ZAR',
            pickupWindow: 'Tomorrow 08:30 – 10:30',
            message: 'Morning Parkview pickup van can weigh and pay on-site.',
            status: 'pending',
            createdAt: iso(-5),
          },
        ],
        createdAt: iso(-14),
      },
      {
        id: 'lot-test1-cans-02',
        ownerId: authUser.id,
        sellerName: authUser.displayName,
        title: '18 kg Crushed Aluminum Beverage Cans',
        description:
          'Magnet-checked aluminum cans recovered from Saturday street cleanups and household sorting bins.',
        material: 'Aluminum Cans',
        weightKg: 18,
        askingPricePerKg: 21.0,
        currency: 'ZAR',
        pickupPreference: 'can_drop_off',
        address: '15 Tyrwhitt Ave, Rosebank, Johannesburg, South Africa',
        neighborhood: 'Rosebank, Johannesburg',
        lat: -26.1467,
        lng: 28.0416,
        photoUrl: '/src/assets/images/home_cardboard_paper_1796477925708.jpg',
        targetCompanyId: 'comp-jhb-valhalla-01',
        targetCompanyName: 'Valhalla Circular Recovery Hub',
        status: 'collected_paid',
        acceptedOfferId: 'off-test1-02',
        collectedAt: iso(-36),
        offers: [
          {
            id: 'off-test1-02',
            companyId: 'comp-jhb-valhalla-01',
            companyName: 'Valhalla Circular Recovery Hub',
            pricePerKg: 21.0,
            totalOfferAmount: 378,
            currency: 'ZAR',
            pickupWindow: 'Completed Drop-Off',
            message: 'Weighed cleanly at 18 kg on platform scale and settled.',
            status: 'accepted',
            createdAt: iso(-44),
          },
        ],
        createdAt: iso(-52),
      },
    ];

    for (const listing of testListings) {
      recyclingStore.upsertSeedListing(listing);
    }

    // 4. Published Community Article owned by test1@gmail.com
    const testArticle: CommunityArticle = {
      id: 'art-test1-guide-01',
      ownerId: authUser.id,
      authorName: authUser.displayName,
      title: 'Building a Weekly Park & Stream Watch Roster on Your Street',
      summary:
        'How neighbors in Parkview and Rosebank organized 45-minute Saturday litter checks and sorted recyclables straight to local buy-back hubs.',
      topic: 'community',
      topicLabel: 'Community Hosts',
      readTimeMinutes: 4,
      coverUrl: '/src/assets/images/course_community_leader_1796492327039.jpg',
      publishedAt: iso(-20),
      body: [
        'Consistent small cleanups keep stormwater culverts clear before single piles invite illegal dumping. Rotating a light 45-minute Saturday morning slot across three nearby households turns maintenance into an easy neighborhood habit.',
        '## Split Dry Recyclables at the Kerb',
        'Carry one reusable mesh sack solely for intact aluminum cans and clear #1 PET bottles alongside a heavy-duty litter bag. Keeping dry recyclables uncontaminated allows every sweep to offset gloves and grabber supplies at a verified local buy-back hub.',
        '## Log Before-and-After Progress',
        'Sharing completion photos and bag counts on the map shows neighboring blocks what works and helps recruit first-time volunteers for larger weekend sweeps.',
      ].join('\n\n'),
      keyTakeaways: [
        'Rotate 45-minute weekly street checks across nearby neighbors to prevent repeat dumping.',
        'Keep intact cans and clear PET bottles in a dedicated dry sack for buy-back credit.',
        'Post after-cleanup photos and bag counts to motivate nearby blocks.',
      ],
    };
    await articleStore.ensureSeedArticle(testArticle);
  })().finally(() => {
    activeTestSeedPromises.delete(authUser.id);
  });

  activeTestSeedPromises.set(authUser.id, run);
  return run;
}

async function startServer() {
  const app = express();
  const store = new CommunityStore();
  const authStore = new ReporterAuthStore();
  const userStore = new UserAuthStore();
  const rlsStore = new RlsOwnershipStore();
  const recyclingStore = new RecyclingMarketStore();
  const articleStore = new ArticleStore();
  const businessAppStore = new BusinessApplicationStore();

  const ensureTestMemberHydrated = async (
    user: AuthUser,
    accessToken?: string
  ): Promise<AuthUser> => {
    if (user.email.trim().toLowerCase() !== TEST_MEMBER_EMAIL) {
      return user;
    }
    const hydrated = await userStore.hydrateActiveMemberProfile(
      user,
      TEST_MEMBER_DEFAULTS,
      accessToken
    );
    await seedActivitiesForMember(hydrated, {
      store,
      rlsStore,
      recyclingStore,
      articleStore,
    });
    return hydrated;
  };

  try {
    const bootstrapPassword = process.env.TEST_ACCOUNT_PASSWORD?.trim();
    const activeTestUser = await userStore.ensureTargetMemberActive(
      TEST_MEMBER_EMAIL,
      TEST_MEMBER_DEFAULTS,
      bootstrapPassword
    );
    if (activeTestUser) {
      await seedActivitiesForMember(activeTestUser, {
        store,
        rlsStore,
        recyclingStore,
        articleStore,
      });
      console.log(`Active member profile & activities verified for ${TEST_MEMBER_EMAIL}.`);
    }
  } catch (err) {
    console.warn(`Startup activation warning for ${TEST_MEMBER_EMAIL}:`, err);
  }

  try {
    await store.deleteSpot('spot-0395d5bd');
    rlsStore.deleteSpotOwner('spot-0395d5bd');
  } catch (err) {
    console.warn('Cleanup warning removing spot-0395d5bd:', err);
  }

  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      backend: store.isSupabaseEnabled() ? 'supabase' : 'local',
      auth: userStore.isSupabaseEnabled() ? 'supabase' : 'local',
      routing: getFreeRouteConfig() ? 'freeroute' : 'osrm',
    });
  });

  // Account Authentication Endpoints
  app.post('/api/auth/register', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const displayName =
        typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
      // Every new user starts as a standard community member until admin-approved as a business
      const accountType: UserAccountType = 'community_member';
      const country = cleanShortField(req.body?.country, 80);
      const stateProvince = cleanShortField(req.body?.stateProvince, 80);
      const suburb = cleanShortField(req.body?.suburb, 80);
      const nicheCategory = normalizeNicheCategory(req.body?.nicheCategory);
      const nicheFocus = cleanShortField(req.body?.nicheFocus, 100);
      const useLocationAsDefaultFilter = normalizeOptionalBoolean(
        req.body?.useLocationAsDefaultFilter
      );

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
        return;
      }
      if (displayName.length < 2 || displayName.length > 60) {
        res.status(400).json({ error: 'Display name must be between 2 and 60 characters.' });
        return;
      }

      const { user, accessToken } = await userStore.register(
        email,
        password,
        displayName,
        accountType,
        {
          country,
          stateProvince,
          suburb,
          nicheCategory,
          nicheFocus,
          useLocationAsDefaultFilter,
        }
      );
      const syncedUser = await ensureTestMemberHydrated(user, accessToken);
      res.status(201).json({ token: accessToken, user: syncedUser });
    } catch (error) {
      if (error instanceof EmailAlreadyExistsError) {
        res.status(409).json({ error: error.message });
        return;
      }
      console.error('POST /api/auth/register failed:', error);
      const msg =
        error instanceof Error && error.message.includes('Supabase')
          ? error.message
          : 'Unable to create account right now.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      if (email === TEST_MEMBER_EMAIL) {
        await userStore.ensureSupabaseEmailConfirmed(email);
      }

      const session = await userStore.verifyCredentials(email, password);
      if (!session) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const syncedUser = await ensureTestMemberHydrated(session.user, session.accessToken);
      res.json({ token: session.accessToken, user: syncedUser });
    } catch (error) {
      console.error('POST /api/auth/login failed:', error);
      res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.get('/api/auth/me', async (req, res) => {
    const user = await getAuthenticatedUser(req, userStore);
    if (!user) {
      res.status(401).json({ error: 'Not signed in.' });
      return;
    }
    const bearerToken = extractBearerToken(req) ?? undefined;
    const syncedUser = await ensureTestMemberHydrated(user, bearerToken);
    res.json({ user: syncedUser });
  });

  app.patch('/api/auth/role', async (req, res) => {
    const current = await getAuthenticatedUser(req, userStore);
    if (!current) {
      res.status(401).json({ error: 'Please sign in to switch account role.' });
      return;
    }
    const bearerToken = extractBearerToken(req) ?? undefined;
    const nextType = normalizeAccountType(req.body?.accountType);
    if (nextType === 'recycling_business' && current.accountType !== 'recycling_business') {
      const appRecord = await businessAppStore.getByMemberId(current.id, bearerToken);
      const hasOwnedCompany = recyclingStore
        .getCompanies()
        .some((company) => company.ownerId === current.id);
      if (appRecord?.status !== 'approved' && !hasOwnedCompany) {
        res.status(403).json({
          error:
            'Your business application must be approved by an admin before switching to a Business account.',
        });
        return;
      }
    }
    const updated =
      (await userStore.updateAccountType(current.id, nextType, current, bearerToken)) || {
        ...current,
        accountType: nextType,
      };
    const token =
      userStore.isSupabaseEnabled() && bearerToken ? bearerToken : signSessionToken(updated);
    res.json({ token, user: updated });
  });

  app.patch('/api/auth/profile', async (req, res) => {
    try {
      const current = await getAuthenticatedUser(req, userStore);
      if (!current) {
        res.status(401).json({ error: 'Please sign in to update your profile.' });
        return;
      }
      const bearerToken = extractBearerToken(req) ?? undefined;

      const displayName =
        typeof req.body?.displayName === 'string' && req.body.displayName.trim().length >= 2
          ? req.body.displayName.trim().slice(0, 60)
          : undefined;
      const requestedAccountType =
        req.body?.accountType !== undefined
          ? normalizeAccountType(req.body.accountType)
          : undefined;
      if (
        requestedAccountType === 'recycling_business' &&
        current.accountType !== 'recycling_business'
      ) {
        const appRecord = await businessAppStore.getByMemberId(current.id, bearerToken);
        const hasOwnedCompany = recyclingStore
          .getCompanies()
          .some((company) => company.ownerId === current.id);
        if (appRecord?.status !== 'approved' && !hasOwnedCompany) {
          res.status(403).json({
            error:
              'Your business application must be approved by an admin before switching to a Business account.',
          });
          return;
        }
      }
      const accountType = requestedAccountType;
      const country =
        req.body?.country !== undefined ? cleanShortField(req.body.country, 80) : undefined;
      const stateProvince =
        req.body?.stateProvince !== undefined
          ? cleanShortField(req.body.stateProvince, 80)
          : undefined;
      const suburb =
        req.body?.suburb !== undefined ? cleanShortField(req.body.suburb, 80) : undefined;
      const nicheCategory =
        req.body?.nicheCategory !== undefined
          ? normalizeNicheCategory(req.body.nicheCategory)
          : undefined;
      const nicheFocus =
        req.body?.nicheFocus !== undefined
          ? cleanShortField(req.body.nicheFocus, 100)
          : undefined;
      const useLocationAsDefaultFilter =
        req.body?.useLocationAsDefaultFilter !== undefined
          ? normalizeOptionalBoolean(req.body.useLocationAsDefaultFilter)
          : undefined;

      const updated =
        (await userStore.updateProfile(
          current.id,
          {
            displayName,
            accountType,
            country,
            stateProvince,
            suburb,
            nicheCategory,
            nicheFocus,
            useLocationAsDefaultFilter,
          },
          current,
          bearerToken
        )) || current;

      const token =
        userStore.isSupabaseEnabled() && bearerToken ? bearerToken : signSessionToken(updated);
      res.json({ token, user: updated });
    } catch (error) {
      console.error('PATCH /api/auth/profile failed:', error);
      res.status(500).json({ error: 'Unable to update your profile right now.' });
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      if (userStore.isSupabaseEnabled()) {
        await userStore.logoutSupabase(token);
      } else {
        const payload = verifySessionToken(token);
        if (payload) {
          revokedSessionJtis.set(payload.jti, payload.exp);
        }
      }
    }
    res.json({ ok: true });
  });

  // Spots API (Row-Level Security enforced on mutations)
  app.get('/api/spots', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      const spots = await store.getSpots();
      res.json(spots.map((s) => applySpotRls(s, rlsStore, authUser)));
    } catch (error) {
      console.error('GET /api/spots failed:', error);
      res.status(500).json({ error: 'Unable to load cleanup spots.' });
    }
  });

  app.post('/api/spots', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to report a cleanup spot.' });
        return;
      }

      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const description =
        typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : '';
      const address = typeof body.address === 'string' ? body.address.trim().slice(0, 240) : '';
      const neighborhood =
        typeof body.neighborhood === 'string' && body.neighborhood.trim()
          ? body.neighborhood.trim().slice(0, 100)
          : 'Neighborhood';
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      const priority: SpotPriority =
        body.priority === 'high' || body.priority === 'low' ? body.priority : 'medium';
      const wasteTypes = Array.isArray(body.wasteTypes)
        ? body.wasteTypes.filter((w: unknown) => typeof w === 'string').slice(0, 6)
        : ['Plastics'];
      const photoUrl = sanitizeImageInput(
        body.photoUrl,
        '/src/assets/images/spot_riverbank_plastics_1795254462665.jpg'
      );
      const reportedBy = authUser.displayName;

      if (
        !title ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        res.status(400).json({ error: 'Title and valid map coordinates are required.' });
        return;
      }

      const newSpot: CleanupSpot = {
        id: `spot-${crypto.randomUUID().slice(0, 8)}`,
        title,
        description: description || 'Reported by a local neighbor for community cleanup.',
        address: address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        neighborhood,
        lat,
        lng,
        priority,
        status: 'needs_cleanup',
        wasteTypes: wasteTypes.length > 0 ? wasteTypes : ['Plastics'],
        photoUrl,
        reportedBy,
        createdAt: new Date().toISOString(),
        upvotes: 1,
      };

      const created = await store.createSpot(newSpot);
      rlsStore.setSpotOwner(created.id, authUser.id);
      const rlsSpot = applySpotRls(created, rlsStore, authUser);

      const rawPasscode =
        typeof body.reporterPasscode === 'string' ? body.reporterPasscode.trim() : '';
      if (rawPasscode.length >= 4 && rawPasscode.length <= 100) {
        authStore.setSpotPasscode(created.id, rawPasscode);
        const reporterToken = signReporterToken(created.reportedBy, [`spot:${created.id}`]);
        res.status(201).json({ ...rlsSpot, reporterToken });
        return;
      }
      res.status(201).json(rlsSpot);
    } catch (error) {
      console.error('POST /api/spots failed:', error);
      res.status(500).json({ error: 'Unable to save cleanup report.' });
    }
  });

  app.patch('/api/spots/:id', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to update or support a cleanup spot.' });
        return;
      }

      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid spot identifier.' });
        return;
      }

      const body = req.body ?? {};
      const isUpvoteOnly =
        body.action === 'upvote' &&
        body.status === undefined &&
        body.afterPhotoUrl === undefined &&
        body.bagsCollected === undefined;

      if (isUpvoteOnly) {
        if (rlsStore.hasUpvotedSpot(id, authUser.id)) {
          const spots = await store.getSpots();
          const current = spots.find((s) => s.id === id);
          if (!current) {
            res.status(404).json({ error: 'Cleanup spot not found.' });
            return;
          }
          res.json(applySpotRls(current, rlsStore, authUser));
          return;
        }
        const updated = await store.updateSpot(id, { action: 'upvote' });
        if (!updated) {
          res.status(404).json({ error: 'Cleanup spot not found.' });
          return;
        }
        rlsStore.recordSpotUpvote(id, authUser.id);
        res.json(applySpotRls(updated, rlsStore, authUser));
        return;
      }

      // Row-Level Security ownership check for status/after-photo/bags updates
      const spotOwnerId = rlsStore.getSpotOwner(id);
      if (!spotOwnerId || spotOwnerId !== authUser.id) {
        res.status(403).json({
          error:
            'Row-Level Security: Only the signed-in reporter who owns this spot can update its status.',
        });
        return;
      }

      const afterPhotoUrl =
        typeof body.afterPhotoUrl === 'string' && body.afterPhotoUrl.trim()
          ? sanitizeImageInput(body.afterPhotoUrl, '')
          : undefined;

      const updated = await store.updateSpot(id, {
        status:
          body.status === 'needs_cleanup' ||
          body.status === 'scheduled' ||
          body.status === 'cleaned'
            ? body.status
            : undefined,
        afterPhotoUrl: afterPhotoUrl || undefined,
        bagsCollected: typeof body.bagsCollected === 'number' ? body.bagsCollected : undefined,
      });

      if (!updated) {
        res.status(404).json({ error: 'Cleanup spot not found.' });
        return;
      }
      res.json(applySpotRls(updated, rlsStore, authUser));
    } catch (error) {
      console.error('PATCH /api/spots/:id failed:', error);
      res.status(500).json({ error: 'Unable to update cleanup spot.' });
    }
  });

  app.delete('/api/spots/:id', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to delete a cleanup spot.' });
        return;
      }
      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid spot identifier.' });
        return;
      }
      const spotOwnerId = rlsStore.getSpotOwner(id);
      if (!spotOwnerId || spotOwnerId !== authUser.id) {
        res.status(403).json({
          error: 'Row-Level Security: Only the reporter who owns this spot can delete it.',
        });
        return;
      }
      const deleted = await store.deleteSpot(id);
      if (!deleted) {
        res.status(404).json({ error: 'Cleanup spot not found.' });
        return;
      }
      rlsStore.deleteSpotOwner(id);
      res.json({ ok: true, id });
    } catch (error) {
      console.error('DELETE /api/spots/:id failed:', error);
      res.status(500).json({ error: 'Unable to delete cleanup spot.' });
    }
  });

  // Events API (Row-Level Security applied to event ownership & private volunteer rosters)
  app.get('/api/events', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      const [events, spots] = await Promise.all([store.getEvents(), store.getSpots()]);
      res.json(events.map((ev) => toPublicEvent(ev, spots, authStore, rlsStore, authUser)));
    } catch (error) {
      console.error('GET /api/events failed:', error);
      res.status(500).json({ error: 'Unable to load community events.' });
    }
  });

  app.post('/api/events', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to post a community cleanup event.' });
        return;
      }

      const body = req.body ?? {};
      if (authUser.accountType !== 'recycling_business') {
        res.status(403).json({
          error: 'Register as a Business in your Profile before hosting cleanup jobs.',
        });
        return;
      }

      const ownedCompanies = recyclingStore
        .getCompanies()
        .filter((company) => company.ownerId === authUser.id);
      if (ownedCompanies.length === 0) {
        res.status(403).json({
          error: 'You must register a business in your Profile before hosting cleanup jobs.',
        });
        return;
      }

      const requestedCompanyId =
        typeof body.companyId === 'string' ? body.companyId.trim() : '';
      const hostCompany = ownedCompanies.find((company) => company.id === requestedCompanyId);
      if (!hostCompany) {
        res.status(403).json({
          error: 'Cleanup jobs can only be hosted under a listed company you own.',
        });
        return;
      }

      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const description =
        typeof body.description === 'string' ? body.description.trim().slice(0, 1200) : '';
      const locationName =
        typeof body.locationName === 'string' ? body.locationName.trim().slice(0, 120) : '';
      const meetingPoint =
        typeof body.meetingPoint === 'string' ? body.meetingPoint.trim().slice(0, 200) : '';
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      const date = typeof body.date === 'string' ? body.date.trim() : '';
      const startTime = typeof body.startTime === 'string' ? body.startTime.trim() : '09:00';
      const durationHours = Math.max(0.5, Math.min(12, Number(body.durationHours) || 2));
      const organizer = hostCompany.name;
      const suppliesProvided = Array.isArray(body.suppliesProvided)
        ? body.suppliesProvided.filter((s: unknown) => typeof s === 'string').slice(0, 8)
        : ['Heavy-Duty Bags', 'Work Gloves'];
      const maxVolunteers = Math.max(2, Math.min(200, Number(body.maxVolunteers) || 15));
      const parsedReward = Number(body.participantReward);
      const participantReward =
        Number.isFinite(parsedReward) && parsedReward > 0
          ? Math.min(100_000, Math.round(parsedReward * 100) / 100)
          : 0;
      const rewardCurrency = sanitizeRewardCurrency(body.rewardCurrency);
      const bannerUrl = sanitizeImageInput(
        body.bannerUrl,
        '/src/assets/images/event_community_cleanup_1795254462822.jpg'
      );

      if (
        !title ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng)
      ) {
        res
          .status(400)
          .json({ error: 'Title, date (YYYY-MM-DD), and valid coordinates are required.' });
        return;
      }

      const newEvent: CleanupEvent = {
        id: `event-${crypto.randomUUID().slice(0, 8)}`,
        spotId: typeof body.spotId === 'string' && body.spotId.trim() ? body.spotId.trim() : undefined,
        companyId: hostCompany.id,
        companyName: hostCompany.name,
        title,
        description: description || 'Community volunteer cleanup drive. All neighbors welcome.',
        locationName: locationName || 'Neighborhood Cleanup Zone',
        meetingPoint: meetingPoint || 'Meet at main trailhead marker',
        lat,
        lng,
        date,
        startTime,
        durationHours,
        organizer,
        suppliesProvided,
        maxVolunteers,
        participantReward,
        rewardCurrency,
        volunteers: [
          {
            id: `v-${crypto.randomUUID().slice(0, 8)}`,
            name: authUser.displayName,
            joinedAt: new Date().toISOString(),
            userId: authUser.id,
          },
        ],
        comments: [],
        bannerUrl,
        createdAt: new Date().toISOString(),
      };

      const created = await store.createEvent(newEvent);
      rlsStore.setEventOwner(created.id, authUser.id);
      rlsStore.setEventCompany(created.id, hostCompany.id, hostCompany.name);
      const spots = await store.getSpots();
      const rawPasscode =
        typeof body.reporterPasscode === 'string' ? body.reporterPasscode.trim() : '';

      const spotAlreadyClaimed = created.spotId
        ? authStore.isClaimed(created.id, created.spotId)
        : false;
      const spotOwnedByCaller = Boolean(
        created.spotId && rlsStore.getSpotOwner(created.spotId) === authUser.id
      );

      let reporterToken: string | undefined;
      if (spotOwnedByCaller && created.spotId) {
        reporterToken = signReporterToken(authUser.displayName, [
          `event:${created.id}`,
          `spot:${created.spotId}`,
        ]);
      } else if (!spotAlreadyClaimed && rawPasscode.length >= 4 && rawPasscode.length <= 100) {
        authStore.setEventPasscode(created.id, rawPasscode);
        reporterToken = signReporterToken(organizer, [`event:${created.id}`]);
      }

      const rlsEvent = toPublicEvent(created, spots, authStore, rlsStore, authUser);
      res.status(201).json(reporterToken ? { ...rlsEvent, reporterToken } : rlsEvent);
    } catch (error) {
      console.error('POST /api/events failed:', error);
      res.status(500).json({ error: 'Unable to publish cleanup event.' });
    }
  });

  app.delete('/api/events/:id', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to delete a cleanup event.' });
        return;
      }
      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid event identifier.' });
        return;
      }
      const events = await store.getEvents();
      const event = events.find((e) => e.id === id);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      if (!isEventRlsOwner(event, rlsStore, authUser)) {
        res.status(403).json({
          error: 'Row-Level Security: Only the event organizer or spot owner can delete this event.',
        });
        return;
      }
      await store.deleteEvent(id);
      rlsStore.deleteEventOwner(id);
      res.json({ ok: true, id });
    } catch (error) {
      console.error('DELETE /api/events/:id failed:', error);
      res.status(500).json({ error: 'Unable to delete cleanup event.' });
    }
  });

  // Reporter authentication (claims first-time passcode or verifies existing passcode)
  app.post('/api/events/:id/reporter-auth', async (req, res) => {
    try {
      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid event identifier.' });
        return;
      }
      const mode = req.body?.mode === 'claim' ? 'claim' : 'unlock';
      const reporterName =
        typeof req.body?.reporterName === 'string' ? req.body.reporterName.trim() : '';
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

      if (passcode.length < 4 || passcode.length > 100) {
        res.status(400).json({ error: 'Passcode must be between 4 and 100 characters.' });
        return;
      }

      const [events, spots] = await Promise.all([store.getEvents(), store.getSpots()]);
      const event = events.find((e) => e.id === id);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }

      const linkedSpot = event.spotId ? spots.find((s) => s.id === event.spotId) : undefined;
      const expectedReporter = linkedSpot?.reportedBy || event.organizer;
      const isClaimed = authStore.isClaimed(event.id, event.spotId);

      if (isClaimed) {
        if (mode === 'claim') {
          res.status(409).json({
            error: 'Reporter passcode is already set. Use your passcode to unlock the roster.',
          });
          return;
        }
        const ok = authStore.verifyForEvent(event.id, event.spotId, passcode);
        if (!ok) {
          res.status(401).json({ error: 'Invalid reporter passcode.' });
          return;
        }
      } else {
        if (!reporterName) {
          res.status(400).json({
            error: 'Enter the reporter name to claim private volunteer roster access.',
          });
          return;
        }
        if (reporterName.toLowerCase() !== expectedReporter.trim().toLowerCase()) {
          res.status(403).json({
            error: 'Only the reporter for this spot or event can claim private roster access.',
          });
          return;
        }
        if (event.spotId) {
          authStore.setSpotPasscode(event.spotId, passcode);
        } else {
          authStore.setEventPasscode(event.id, passcode);
        }
      }

      const scopes = [`event:${event.id}`];
      if (event.spotId) scopes.push(`spot:${event.spotId}`);
      const reporterToken = signReporterToken(expectedReporter, scopes);

      res.json({
        reporterToken,
        reporterName: expectedReporter,
        volunteers: event.volunteers.map(({ userId: _uid, ...v }) => v),
      });
    } catch (error) {
      console.error('POST /api/events/:id/reporter-auth failed:', error);
      res.status(500).json({ error: 'Unable to verify reporter access.' });
    }
  });

  // Private volunteer roster endpoint (RLS owner login OR verified reporter Bearer token)
  app.get('/api/events/:id/volunteers', async (req, res) => {
    try {
      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid event identifier.' });
        return;
      }

      const authUser = await getAuthenticatedUser(req, userStore);
      const token = extractBearerToken(req);
      const reporterPayload = token ? verifyReporterToken(token) : null;

      if (!authUser && !reporterPayload) {
        res.status(401).json({ error: 'Reporter authorization required.' });
        return;
      }

      const events = await store.getEvents();
      const event = events.find((e) => e.id === id);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }

      const ownerAllowed = isEventRlsOwner(event, rlsStore, authUser);
      const reporterTokenAllowed = Boolean(
        reporterPayload &&
          (reporterPayload.scopes.includes(`event:${event.id}`) ||
            (event.spotId ? reporterPayload.scopes.includes(`spot:${event.spotId}`) : false))
      );

      if (!ownerAllowed && !reporterTokenAllowed) {
        res.status(403).json({
          error: 'Row-Level Security: Only the spot or event reporter can view this volunteer roster.',
        });
        return;
      }

      res.json({
        volunteers: event.volunteers.map(({ userId: _uid, ...v }) => v),
      });
    } catch (error) {
      console.error('GET /api/events/:id/volunteers failed:', error);
      res.status(500).json({ error: 'Unable to load private volunteer roster.' });
    }
  });

  app.post('/api/events/:id/rsvp', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to RSVP for a cleanup event.' });
        return;
      }

      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid event identifier.' });
        return;
      }
      const action = req.body?.action === 'leave' ? 'leave' : 'join';
      const [updated, spots] = await Promise.all([
        store.rsvpEvent(id, authUser.displayName, action, authUser.id),
        store.getSpots(),
      ]);
      if (!updated) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      res.json(toPublicEvent(updated, spots, authStore, rlsStore, authUser));
    } catch (error) {
      console.error('POST /api/events/:id/rsvp failed:', error);
      res.status(500).json({ error: 'Unable to update RSVP.' });
    }
  });

  app.post('/api/events/:id/comments', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to post a coordination note.' });
        return;
      }

      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid event identifier.' });
        return;
      }
      const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 500) : '';
      if (!text) {
        res.status(400).json({ error: 'Comment text cannot be empty.' });
        return;
      }
      const [updated, spots] = await Promise.all([
        store.addEventComment(id, authUser.displayName, text),
        store.getSpots(),
      ]);
      if (!updated) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      res.json(toPublicEvent(updated, spots, authStore, rlsStore, authUser));
    } catch (error) {
      console.error('POST /api/events/:id/comments failed:', error);
      res.status(500).json({ error: 'Unable to post comment.' });
    }
  });

  // Business Application Endpoints (Member stays community_member until admin approves)
  app.get('/api/business-applications/me', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to view your business application.' });
        return;
      }
      const bearerToken = extractBearerToken(req) ?? undefined;
      const application = await businessAppStore.getByMemberId(authUser.id, bearerToken);
      res.json({ application });
    } catch (error) {
      console.error('GET /api/business-applications/me failed:', error);
      res.status(500).json({ error: 'Unable to load business application status.' });
    }
  });

  app.post('/api/business-applications', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to submit a business application.' });
        return;
      }
      const validation = validateBusinessApplicationInput(req.body);
      if (!validation.ok) {
        res.status(400).json({
          error: validation.error,
          fieldErrors: validation.fieldErrors,
        });
        return;
      }
      const bearerToken = extractBearerToken(req) ?? undefined;
      const application = await businessAppStore.submitApplication(
        authUser.id,
        validation.data,
        bearerToken
      );
      res.status(201).json({ application });
    } catch (error) {
      if (error instanceof BusinessApplicationConflictError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      console.error('POST /api/business-applications failed:', error);
      res.status(500).json({ error: 'Unable to submit business application.' });
    }
  });

  app.patch('/api/business-applications/me', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to update your business application.' });
        return;
      }
      const validation = validateBusinessApplicationInput(req.body);
      if (!validation.ok) {
        res.status(400).json({
          error: validation.error,
          fieldErrors: validation.fieldErrors,
        });
        return;
      }
      const bearerToken = extractBearerToken(req) ?? undefined;
      const application = await businessAppStore.updatePendingApplication(
        authUser.id,
        validation.data,
        bearerToken
      );
      res.json({ application });
    } catch (error) {
      if (error instanceof BusinessApplicationConflictError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      console.error('PATCH /api/business-applications/me failed:', error);
      res.status(500).json({ error: 'Unable to update business application.' });
    }
  });

  app.patch('/api/admin/business-applications/:id', async (req, res) => {
    try {
      const expectedSecret = process.env.ADMIN_REVIEW_SECRET?.trim() || '';
      const providedSecret =
        typeof req.headers['x-admin-secret'] === 'string'
          ? req.headers['x-admin-secret'].trim()
          : '';
      const adminEmails = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);

      let authorized = false;
      if (expectedSecret && providedSecret) {
        const expectedBuf = Buffer.from(expectedSecret, 'utf8');
        const providedBuf = Buffer.from(providedSecret, 'utf8');
        if (
          expectedBuf.length === providedBuf.length &&
          crypto.timingSafeEqual(expectedBuf, providedBuf)
        ) {
          authorized = true;
        }
      }

      if (!authorized && adminEmails.length > 0) {
        const authUser = await getAuthenticatedUser(req, userStore);
        if (authUser && adminEmails.includes(authUser.email.trim().toLowerCase())) {
          authorized = true;
        }
      }

      if (!authorized) {
        if (!expectedSecret && adminEmails.length === 0) {
          res.status(503).json({
            error: 'Admin review endpoint is disabled until ADMIN_REVIEW_SECRET or ADMIN_EMAILS is configured.',
          });
          return;
        }
        res.status(403).json({ error: 'Admin authorization required.' });
        return;
      }

      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid application identifier.' });
        return;
      }

      const statusRaw = req.body?.status;
      if (statusRaw !== 'approved' && statusRaw !== 'rejected') {
        res.status(400).json({ error: "Status must be 'approved' or 'rejected'." });
        return;
      }

      const rejectionReason =
        typeof req.body?.rejection_reason === 'string'
          ? req.body.rejection_reason.trim().slice(0, 300)
          : '';
      if (statusRaw === 'rejected' && rejectionReason.length < 2) {
        res.status(400).json({ error: 'A rejection_reason is required when rejecting.' });
        return;
      }

      const updated = await businessAppStore.reviewApplication(id, statusRaw, rejectionReason);
      if (!updated) {
        res.status(404).json({ error: 'Business application not found.' });
        return;
      }

      await userStore.updateAccountType(
        updated.member_id,
        statusRaw === 'approved' ? 'recycling_business' : 'community_member'
      );

      res.json({ application: updated });
    } catch (error) {
      console.error('PATCH /api/admin/business-applications/:id failed:', error);
      res.status(500).json({ error: 'Unable to review business application.' });
    }
  });

  // Recycling Businesses & Homeowner Marketplace APIs
  app.get('/api/recycling/companies', async (req, res) => {
    const authUser = await getAuthenticatedUser(req, userStore);
    const companies = recyclingStore.getCompanies().map((c) => toPublicCompany(c, authUser));
    res.json(companies);
  });

  app.post('/api/recycling/companies', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to register a recycling business.' });
        return;
      }

      const bearerToken = extractBearerToken(req) ?? undefined;
      const appRecord = await businessAppStore.getByMemberId(authUser.id, bearerToken);
      const hasApprovedApp = appRecord?.status === 'approved';
      const hasExistingCompany = recyclingStore
        .getCompanies()
        .some((c) => c.ownerId === authUser.id);
      if (
        authUser.accountType !== 'recycling_business' &&
        !hasApprovedApp &&
        !hasExistingCompany
      ) {
        res.status(403).json({
          error:
            'Submit and receive admin approval on your business application before completing your business profile.',
        });
        return;
      }

      const body = req.body ?? {};
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
      const description =
        typeof body.description === 'string' ? body.description.trim().slice(0, 800) : '';
      const address = typeof body.address === 'string' ? body.address.trim().slice(0, 240) : '';
      const neighborhood =
        typeof body.neighborhood === 'string' && body.neighborhood.trim()
          ? body.neighborhood.trim().slice(0, 120)
          : 'Local Area';
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      const pickupAvailable = Boolean(body.pickupAvailable);
      const dropoffAvailable = body.dropoffAvailable !== false;
      const minPickupKg = Math.max(1, Math.min(5000, Number(body.minPickupKg) || 15));
      const operatingHours =
        typeof body.operatingHours === 'string' && body.operatingHours.trim()
          ? body.operatingHours.trim().slice(0, 80)
          : 'Mon–Sat · 08:00 – 17:00';
      const contactPhone =
        typeof body.contactPhone === 'string' ? body.contactPhone.trim().slice(0, 40) : undefined;
      const currency =
        typeof body.currency === 'string' && /^[A-Z]{3}$/.test(body.currency.trim())
          ? body.currency.trim()
          : 'USD';

      const rawRates = Array.isArray(body.rates) ? body.rates : [];
      const rates: RecyclingMaterialRate[] = rawRates
        .map((r: unknown) => {
          const item = r as Partial<RecyclingMaterialRate>;
          const material = (VALID_RECYCLE_MATERIALS as string[]).includes(String(item.material))
            ? (item.material as RecycleMaterial)
            : null;
          const pricePerKg = Number(item.pricePerKg);
          const minKg = Math.max(1, Math.min(1000, Number(item.minKg) || 2));
          if (!material || !Number.isFinite(pricePerKg) || pricePerKg <= 0) return null;
          return {
            material,
            pricePerKg: Number(pricePerKg.toFixed(2)),
            minKg: Math.round(minKg),
          };
        })
        .filter((r: RecyclingMaterialRate | null): r is RecyclingMaterialRate => Boolean(r));

      if (
        !name ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180 ||
        rates.length === 0
      ) {
        res.status(400).json({
          error: 'Company name, valid coordinates, and at least one material buy rate are required.',
        });
        return;
      }

      const bannerUrl = sanitizeImageInput(
        body.bannerUrl,
        '/src/assets/images/recycle_facility_depot_1796477925003.jpg'
      );
      const roleCategory =
        normalizeNicheCategory(body.roleCategory) || authUser.nicheCategory || 'sorters_recyclers';

      const company: RecyclingCompany = {
        id: `comp-${crypto.randomUUID().slice(0, 8)}`,
        name,
        description:
          description ||
          'Local recycling center buying sorted homeowner recyclables with fast weigh-and-pay.',
        address: address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        neighborhood,
        lat,
        lng,
        pickupAvailable,
        dropoffAvailable,
        minPickupKg,
        operatingHours,
        contactPhone,
        currency,
        rates,
        bannerUrl,
        roleCategory,
        ownerId: authUser.id,
        createdAt: new Date().toISOString(),
      };

      const created = recyclingStore.createCompany(company);
      if (hasApprovedApp) {
        await businessAppStore.setDetails(
          authUser.id,
          {
            companyId: created.id,
            companyName: created.name,
            pickupAvailable: created.pickupAvailable,
            dropoffAvailable: created.dropoffAvailable,
            minPickupKg: created.minPickupKg,
            operatingHours: created.operatingHours,
            currency: created.currency,
            ratesCount: created.rates.length,
          },
          bearerToken
        );
      }

      let effectiveUser = authUser;
      if (authUser.accountType !== 'recycling_business') {
        effectiveUser =
          (await userStore.updateAccountType(
            authUser.id,
            'recycling_business',
            authUser,
            bearerToken
          )) || {
            ...authUser,
            accountType: 'recycling_business',
          };
      }
      res.status(201).json(toPublicCompany(created, effectiveUser));
    } catch (error) {
      console.error('POST /api/recycling/companies failed:', error);
      res.status(500).json({ error: 'Unable to publish recycling business profile.' });
    }
  });

  app.patch('/api/recycling/companies/:id', async (req, res) => {
    const authUser = await getAuthenticatedUser(req, userStore);
    if (!authUser) {
      res.status(401).json({ error: 'Please sign in to update a recycling business.' });
      return;
    }
    const { id } = req.params;
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid company identifier.' });
      return;
    }
    const existing = recyclingStore.getCompanyById(id);
    if (!existing) {
      res.status(404).json({ error: 'Recycling business not found.' });
      return;
    }
    if (!existing.ownerId || existing.ownerId !== authUser.id) {
      res.status(403).json({ error: 'Only the business owner can edit this company profile.' });
      return;
    }
    const body = req.body ?? {};
    const patch: Partial<RecyclingCompany> = {};
    if (typeof body.description === 'string') patch.description = body.description.trim().slice(0, 800);
    if (typeof body.pickupAvailable === 'boolean') patch.pickupAvailable = body.pickupAvailable;
    if (typeof body.dropoffAvailable === 'boolean') patch.dropoffAvailable = body.dropoffAvailable;
    if (typeof body.minPickupKg === 'number' && Number.isFinite(body.minPickupKg)) {
      patch.minPickupKg = Math.max(1, Math.min(5000, Math.round(body.minPickupKg)));
    }
    if (typeof body.operatingHours === 'string' && body.operatingHours.trim()) {
      patch.operatingHours = body.operatingHours.trim().slice(0, 80);
    }
    if (typeof body.contactPhone === 'string') {
      patch.contactPhone = body.contactPhone.trim().slice(0, 40);
    }
    const nextRoleCategory = normalizeNicheCategory(body.roleCategory);
    if (nextRoleCategory) {
      patch.roleCategory = nextRoleCategory;
    }
    if (Array.isArray(body.rates) && body.rates.length > 0) {
      const validRates = body.rates
        .map((r: unknown) => {
          const item = r as Partial<RecyclingMaterialRate>;
          const material = (VALID_RECYCLE_MATERIALS as string[]).includes(String(item.material))
            ? (item.material as RecycleMaterial)
            : null;
          const pricePerKg = Number(item.pricePerKg);
          const minKg = Math.max(1, Math.min(1000, Number(item.minKg) || 2));
          if (!material || !Number.isFinite(pricePerKg) || pricePerKg <= 0) return null;
          return { material, pricePerKg: Number(pricePerKg.toFixed(2)), minKg: Math.round(minKg) };
        })
        .filter((r: RecyclingMaterialRate | null): r is RecyclingMaterialRate => Boolean(r));
      if (validRates.length > 0) patch.rates = validRates;
    }

    const updated = recyclingStore.updateCompany(id, patch);
    res.json(updated ? toPublicCompany(updated, authUser) : null);
  });

  app.delete('/api/recycling/companies/:id', async (req, res) => {
    const authUser = await getAuthenticatedUser(req, userStore);
    if (!authUser) {
      res.status(401).json({ error: 'Please sign in to remove a recycling business.' });
      return;
    }
    const { id } = req.params;
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid company identifier.' });
      return;
    }
    const existing = recyclingStore.getCompanyById(id);
    if (!existing) {
      res.status(404).json({ error: 'Recycling business not found.' });
      return;
    }
    if (!existing.ownerId || existing.ownerId !== authUser.id) {
      res.status(403).json({ error: 'Only the business owner can remove this profile.' });
      return;
    }
    recyclingStore.deleteCompany(id);
    res.json({ ok: true, id });
  });

  app.get('/api/recycling/listings', async (req, res) => {
    const authUser = await getAuthenticatedUser(req, userStore);
    const listings = recyclingStore.getListings().map((l) => toPublicListing(l, authUser));
    res.json(listings);
  });

  app.post('/api/recycling/listings', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to list recyclables for sale.' });
        return;
      }

      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const description =
        typeof body.description === 'string' ? body.description.trim().slice(0, 800) : '';
      const material = (VALID_RECYCLE_MATERIALS as string[]).includes(String(body.material))
        ? (body.material as RecycleMaterial)
        : 'PET Plastics';
      const weightKg = Number(body.weightKg);
      const askingPriceRaw =
        body.askingPricePerKg !== undefined && body.askingPricePerKg !== ''
          ? Number(body.askingPricePerKg)
          : undefined;
      const askingPricePerKg =
        askingPriceRaw !== undefined && Number.isFinite(askingPriceRaw) && askingPriceRaw > 0
          ? Number(askingPriceRaw.toFixed(2))
          : undefined;
      const currency =
        typeof body.currency === 'string' && /^[A-Z]{3}$/.test(body.currency.trim())
          ? body.currency.trim()
          : 'USD';
      const pickupPreference =
        body.pickupPreference === 'pickup_requested' ||
        body.pickupPreference === 'can_drop_off' ||
        body.pickupPreference === 'either'
          ? body.pickupPreference
          : 'either';
      const address = typeof body.address === 'string' ? body.address.trim().slice(0, 240) : '';
      const neighborhood =
        typeof body.neighborhood === 'string' && body.neighborhood.trim()
          ? body.neighborhood.trim().slice(0, 120)
          : 'Local Area';
      const lat = Number(body.lat);
      const lng = Number(body.lng);

      if (
        !title ||
        !Number.isFinite(weightKg) ||
        weightKg < 1 ||
        weightKg > 50000 ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        res.status(400).json({
          error: 'Title, estimated weight (kg), and valid pickup/drop-off coordinates are required.',
        });
        return;
      }

      let targetCompanyId: string | undefined;
      let targetCompanyName: string | undefined;
      if (typeof body.targetCompanyId === 'string' && body.targetCompanyId.trim()) {
        const matchedCompany = recyclingStore.getCompanyById(body.targetCompanyId.trim());
        if (matchedCompany) {
          targetCompanyId = matchedCompany.id;
          targetCompanyName = matchedCompany.name;
        }
      }

      const defaultPhoto =
        material === 'Cardboard & Paper'
          ? '/src/assets/images/home_cardboard_paper_1796477925708.jpg'
          : material === 'Scrap Metal' || material === 'E-Waste'
          ? '/src/assets/images/recycle_metal_ewaste_1796477925249.jpg'
          : '/src/assets/images/home_sorted_plastics_1796477925798.jpg';

      const photoUrl = sanitizeImageInput(body.photoUrl, defaultPhoto);

      const listing: RecyclableListing = {
        id: `lot-${crypto.randomUUID().slice(0, 8)}`,
        title,
        description: description || 'Sorted household recyclables clean, dry, and ready for collection.',
        material,
        weightKg: Number(weightKg.toFixed(1)),
        askingPricePerKg,
        currency,
        pickupPreference,
        address: address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        neighborhood,
        lat,
        lng,
        photoUrl,
        sellerName: authUser.displayName,
        ownerId: authUser.id,
        targetCompanyId,
        targetCompanyName,
        status: 'available',
        offers: [],
        roleCategory:
          normalizeNicheCategory(body.roleCategory) || authUser.nicheCategory || 'waste_generators',
        createdAt: new Date().toISOString(),
      };

      const created = recyclingStore.createListing(listing);
      res.status(201).json(toPublicListing(created, authUser));
    } catch (error) {
      console.error('POST /api/recycling/listings failed:', error);
      res.status(500).json({ error: 'Unable to publish recyclables listing.' });
    }
  });

  app.post('/api/recycling/listings/:id/offers', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to submit a buy offer.' });
        return;
      }

      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid listing identifier.' });
        return;
      }

      const listing = recyclingStore.getListingById(id);
      if (!listing) {
        res.status(404).json({ error: 'Recyclables listing not found.' });
        return;
      }
      if (listing.status !== 'available') {
        res.status(409).json({ error: 'This batch already has an accepted buyer.' });
        return;
      }
      if (listing.ownerId && listing.ownerId === authUser.id) {
        res.status(400).json({ error: 'You cannot place a buy offer on your own listing.' });
        return;
      }

      const body = req.body ?? {};
      const pricePerKg = Number(body.pricePerKg);
      const pickupWindow =
        typeof body.pickupWindow === 'string' && body.pickupWindow.trim()
          ? body.pickupWindow.trim().slice(0, 120)
          : 'Flexible this week';
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 400) : '';

      if (!Number.isFinite(pricePerKg) || pricePerKg <= 0 || pricePerKg > 10000) {
        res.status(400).json({ error: 'Please enter a valid offer price per kg.' });
        return;
      }

      let companyId: string | undefined;
      let companyName = authUser.displayName;
      if (typeof body.companyId === 'string' && body.companyId.trim()) {
        const company = recyclingStore.getCompanyById(body.companyId.trim());
        if (company) {
          companyId = company.id;
          companyName = company.name;
        }
      } else if (typeof body.companyName === 'string' && body.companyName.trim()) {
        companyName = body.companyName.trim().slice(0, 100);
      }

      const offer: RecyclableOffer = {
        id: `off-${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        companyName,
        buyerUserId: authUser.id,
        pricePerKg: Number(pricePerKg.toFixed(2)),
        totalOfferAmount: Number((pricePerKg * listing.weightKg).toFixed(2)),
        currency: listing.currency,
        pickupWindow,
        message: message || 'Ready to weigh and pay upon collection or drop-off.',
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      const updated = recyclingStore.addOffer(id, offer);
      res.status(201).json(updated ? toPublicListing(updated, authUser) : null);
    } catch (error) {
      console.error('POST /api/recycling/listings/:id/offers failed:', error);
      res.status(500).json({ error: 'Unable to submit purchase offer.' });
    }
  });

  app.patch('/api/recycling/listings/:id', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to update this recyclables listing.' });
        return;
      }

      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid listing identifier.' });
        return;
      }

      const listing = recyclingStore.getListingById(id);
      if (!listing) {
        res.status(404).json({ error: 'Recyclables listing not found.' });
        return;
      }

      const action = req.body?.action;
      if (action === 'accept_offer') {
        if (!listing.ownerId || listing.ownerId !== authUser.id) {
          res.status(403).json({ error: 'Only the homeowner who listed this batch can accept an offer.' });
          return;
        }
        const offerId = typeof req.body?.offerId === 'string' ? req.body.offerId.trim() : '';
        if (!offerId) {
          res.status(400).json({ error: 'Offer identifier is required.' });
          return;
        }
        const updated = recyclingStore.acceptOffer(id, offerId);
        if (!updated) {
          res.status(404).json({ error: 'Offer not found on this listing.' });
          return;
        }
        res.json(toPublicListing(updated, authUser));
        return;
      }

      if (action === 'mark_collected') {
        const isSeller = Boolean(listing.ownerId && listing.ownerId === authUser.id);
        const acceptedOffer = listing.offers.find((o) => o.id === listing.acceptedOfferId);
        const isAcceptedBuyer = Boolean(
          acceptedOffer?.buyerUserId && acceptedOffer.buyerUserId === authUser.id
        );
        if (!isSeller && !isAcceptedBuyer) {
          res.status(403).json({
            error: 'Only the seller or accepted recycling buyer can confirm collection and payout.',
          });
          return;
        }
        const updated = recyclingStore.markListingCollected(id);
        res.json(updated ? toPublicListing(updated, authUser) : null);
        return;
      }

      res.status(400).json({ error: 'Unsupported listing action.' });
    } catch (error) {
      console.error('PATCH /api/recycling/listings/:id failed:', error);
      res.status(500).json({ error: 'Unable to update recyclables listing.' });
    }
  });

  app.delete('/api/recycling/listings/:id', async (req, res) => {
    const authUser = await getAuthenticatedUser(req, userStore);
    if (!authUser) {
      res.status(401).json({ error: 'Please sign in to delete a listing.' });
      return;
    }
    const { id } = req.params;
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid listing identifier.' });
      return;
    }
    const listing = recyclingStore.getListingById(id);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    if (!listing.ownerId || listing.ownerId !== authUser.id) {
      res.status(403).json({ error: 'Only the homeowner seller can delete this listing.' });
      return;
    }
    recyclingStore.deleteListing(id);
    res.json({ ok: true, id });
  });

  // Community & Recycling Articles API
  app.get('/api/articles', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      const articles = await articleStore.getArticles();
      res.json(articles.map((a) => toPublicArticle(a, authUser)));
    } catch (error) {
      console.error('GET /api/articles failed:', error);
      res.status(500).json({ error: 'Unable to load articles right now.' });
    }
  });

  app.post('/api/articles', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to publish an article.' });
        return;
      }

      const body = req.body ?? {};
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
      const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 320) : '';
      const topic = normalizeArticleTopic(body.topic);
      const articleBody =
        typeof body.body === 'string' ? body.body.trim().slice(0, 12000) : '';

      if (title.length < 5) {
        res.status(400).json({ error: 'Please enter a headline of at least 5 characters.' });
        return;
      }
      if (summary.length < 15) {
        res.status(400).json({ error: 'Please provide a short summary (at least 15 characters).' });
        return;
      }
      if (articleBody.length < 40) {
        res.status(400).json({ error: 'Please write at least 40 characters for the article body.' });
        return;
      }

      const keyTakeaways = Array.isArray(body.keyTakeaways)
        ? body.keyTakeaways
            .filter((item: unknown): item is string => typeof item === 'string')
            .map((item: string) => item.trim().slice(0, 180))
            .filter(Boolean)
            .slice(0, 5)
        : [];

      const defaultCover =
        topic === 'homeowners'
          ? '/src/assets/images/course_home_sorting_1796492325227.jpg'
          : topic === 'recycling_business'
          ? '/src/assets/images/course_recycling_hub_1796492326063.jpg'
          : '/src/assets/images/course_community_leader_1796492327039.jpg';

      const coverUrl = sanitizeImageInput(body.coverUrl, defaultCover);

      const newArticle: CommunityArticle = {
        id: `art-${crypto.randomUUID().slice(0, 8)}`,
        title,
        summary,
        topic,
        topicLabel: ARTICLE_TOPIC_LABELS[topic],
        authorName: authUser.displayName,
        ownerId: authUser.id,
        readTimeMinutes: estimateReadTimeMinutes(articleBody, summary),
        coverUrl,
        body: articleBody,
        keyTakeaways,
        publishedAt: new Date().toISOString(),
      };

      const created = await articleStore.createArticle(newArticle);
      res.status(201).json(toPublicArticle(created, authUser));
    } catch (error) {
      console.error('POST /api/articles failed:', error);
      res.status(500).json({ error: 'Unable to publish article right now.' });
    }
  });

  app.delete('/api/articles/:id', async (req, res) => {
    try {
      const authUser = await getAuthenticatedUser(req, userStore);
      if (!authUser) {
        res.status(401).json({ error: 'Please sign in to delete your article.' });
        return;
      }
      const { id } = req.params;
      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
        res.status(400).json({ error: 'Invalid article identifier.' });
        return;
      }
      const existing = await articleStore.getArticleById(id);
      if (!existing) {
        res.status(404).json({ error: 'Article not found.' });
        return;
      }
      if (!existing.ownerId || existing.ownerId !== authUser.id) {
        res.status(403).json({ error: 'Only the author can delete this article.' });
        return;
      }
      await articleStore.deleteArticle(id);
      res.json({ ok: true, id });
    } catch (error) {
      console.error('DELETE /api/articles/:id failed:', error);
      res.status(500).json({ error: 'Unable to delete article right now.' });
    }
  });

  const COUNTRY_TO_ISO: Record<string, string> = {
    'south africa': 'za',
    rsa: 'za',
    za: 'za',
    'united kingdom': 'gb',
    uk: 'gb',
    'great britain': 'gb',
    england: 'gb',
    'united states': 'us',
    'united states of america': 'us',
    usa: 'us',
    kenya: 'ke',
    nigeria: 'ng',
    ghana: 'gh',
    australia: 'au',
    canada: 'ca',
    germany: 'de',
    france: 'fr',
    india: 'in',
    brazil: 'br',
    japan: 'jp',
    singapore: 'sg',
    'new zealand': 'nz',
    ireland: 'ie',
    netherlands: 'nl',
    spain: 'es',
    italy: 'it',
    portugal: 'pt',
  };

  const resolveCountryCode = (
    countryName: string,
    lat: number | null,
    lng: number | null
  ): { code: string | null; label: string } => {
    const trimmed = countryName.trim();
    if (trimmed) {
      const lower = trimmed.toLowerCase();
      if (COUNTRY_TO_ISO[lower]) {
        return { code: COUNTRY_TO_ISO[lower], label: trimmed };
      }
    }
    if (
      lat !== null &&
      lng !== null &&
      lat >= -35.5 &&
      lat <= -22.0 &&
      lng >= 16.0 &&
      lng <= 33.5
    ) {
      return { code: 'za', label: trimmed || 'South Africa' };
    }
    return { code: null, label: trimmed };
  };

  const normalizeAddressQuery = (raw: string): string => {
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    const replacements: Array<[RegExp, string]> = [
      [/\b(steet|steeet|strret|sreet|streett|streat)\b/gi, 'street'],
      [/\b(raod|roda|roadd)\b/gi, 'road'],
      [/\b(avenu|avneue|avenuee|avnue)\b/gi, 'avenue'],
      [/\b(drvie|dirve|drve)\b/gi, 'drive'],
      [/\b(boulvard|boulevar|blvd)\b/gi, 'boulevard'],
      [/\b(lnae|laen)\b/gi, 'lane'],
      [/\b(cres|cresent|crescnt)\b/gi, 'crescent'],
      [/\b(plce|palce)\b/gi, 'place'],
      [/\b(crt|curt)\b/gi, 'court'],
    ];
    return replacements.reduce((acc, [pattern, next]) => acc.replace(pattern, next), cleaned);
  };

  const STREET_STOPWORDS = new Set([
    'st',
    'str',
    'street',
    'rd',
    'road',
    'ave',
    'avenue',
    'dr',
    'drive',
    'ln',
    'lane',
    'blvd',
    'boulevard',
    'cres',
    'crescent',
    'pl',
    'place',
    'ct',
    'court',
    'way',
    'ext',
    'extension',
  ]);

  const extractSignificantTokens = (q: string): string[] => {
    return q
      .toLowerCase()
      .split(/[\s,]+/)
      .map((t) => t.replace(/[^a-z0-9]/g, ''))
      .filter((t) => t.length >= 2 && !/^\d+$/.test(t) && !STREET_STOPWORDS.has(t));
  };

  const formatStreetAddress = (parts: Array<string | undefined>): string => {
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const part of parts) {
      const val = typeof part === 'string' ? part.trim() : '';
      if (!val) continue;
      const key = val.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(val);
      }
    }
    return unique.join(', ');
  };

  const fetchPhotonResults = async (
    q: string,
    biasLat: number | null,
    biasLng: number | null
  ): Promise<GeocodeResult[]> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const params = new URLSearchParams({
        q,
        limit: '6',
        lang: 'en',
      });
      if (biasLat !== null && biasLng !== null) {
        params.set('lat', String(biasLat));
        params.set('lon', String(biasLng));
      }
      const response = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'CleanCommons/1.0 (community-cleanup-app)',
          Accept: 'application/json',
        },
      });
      if (!response.ok) return [];
      const payload = (await response.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: {
            name?: string;
            housenumber?: string;
            street?: string;
            district?: string;
            suburb?: string;
            locality?: string;
            city?: string;
            town?: string;
            village?: string;
            state?: string;
            country?: string;
          };
        }>;
      };

      const features = payload.features || [];
      return features
        .map((f) => {
          const p = f.properties || {};
          const lng = Number(f.geometry?.coordinates?.[0]);
          const lat = Number(f.geometry?.coordinates?.[1]);
          const streetLine = [p.housenumber, p.street].filter(Boolean).join(' ').trim();
          const primaryLine =
            streetLine ||
            p.name ||
            p.district ||
            p.suburb ||
            p.locality ||
            p.city ||
            '';
          const extraName =
            p.name && streetLine && p.name.toLowerCase() !== streetLine.toLowerCase()
              ? p.name
              : undefined;
          const area = p.district || p.suburb || p.locality || '';
          const city = p.city || p.town || p.village || '';
          const displayName = formatStreetAddress([
            extraName,
            primaryLine,
            area,
            city,
            p.state,
            p.country,
          ]);
          const neighborhood =
            area && city && area.toLowerCase() !== city.toLowerCase()
              ? `${area}, ${city}`
              : area || city || p.state || 'Local Area';
          return {
            displayName: displayName || q,
            neighborhood,
            lat,
            lng,
          };
        })
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  };

  const fetchNominatimResults = async (
    q: string,
    biasLat: number | null,
    biasLng: number | null,
    countryCode: string | null,
    typedHouseNumber: string | null,
    significantTokens: string[]
  ): Promise<GeocodeResult[]> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const params = new URLSearchParams({
        format: 'jsonv2',
        limit: '6',
        addressdetails: '1',
        q,
      });
      if (countryCode) {
        params.set('countrycodes', countryCode);
      }
      if (biasLat !== null && biasLng !== null) {
        const minLng = Math.max(-180, biasLng - 1.2);
        const maxLng = Math.min(180, biasLng + 1.2);
        const minLat = Math.max(-90, biasLat - 1.2);
        const maxLat = Math.min(90, biasLat + 1.2);
        params.set('viewbox', `${minLng},${maxLat},${maxLng},${minLat}`);
        params.set('bounded', '0');
      }

      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?${params.toString()}`,
        {
          signal: controller.signal,
          headers: {
            'User-Agent': 'CleanCommons/1.0 (community-cleanup-app)',
            'Accept-Language': 'en',
            Accept: 'application/json',
          },
        }
      );
      if (!response.ok) return [];
      const data = (await response.json()) as Array<{
        display_name?: string;
        lat?: string;
        lon?: string;
        address?: Record<string, string>;
      }>;

      return data
        .map((item) => {
          const addr = item.address || {};
          const rawRoad = addr.road || addr.pedestrian || addr.footway || '';
          const roadLower = rawRoad.toLowerCase();
          const roadMatchesToken =
            significantTokens.length > 0 &&
            significantTokens.some((tok) => roadLower.includes(tok));
          const houseNum =
            addr.house_number ||
            (typedHouseNumber && rawRoad && roadMatchesToken ? typedHouseNumber : '');
          const roadLine = [houseNum, rawRoad].filter(Boolean).join(' ').trim();
          const area =
            addr.residential ||
            addr.neighbourhood ||
            addr.suburb ||
            addr.quarter ||
            addr.city_district ||
            addr.town ||
            addr.village ||
            addr.city ||
            '';
          const city = addr.city || addr.town || addr.village || '';
          const conciseName = roadLine
            ? formatStreetAddress([roadLine, area, city, addr.state, addr.country])
            : item.display_name;
          const neighborhoodLabel =
            area && city && area.toLowerCase() !== city.toLowerCase()
              ? `${area}, ${city}`
              : area || city || 'Local Area';
          return {
            displayName: conciseName || item.display_name || q,
            neighborhood: neighborhoodLabel,
            lat: Number(item.lat),
            lng: Number(item.lon),
          };
        })
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  };

  const fetchFreeRouteResults = async (
    q: string,
    biasLat: number | null,
    biasLng: number | null
  ): Promise<GeocodeResult[]> => {
    const fr = getFreeRouteConfig();
    if (!fr) return [];
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const frParams = new URLSearchParams({
        q,
        limit: '6',
      });
      if (biasLat !== null && biasLng !== null) {
        frParams.set('focus.point.lat', String(biasLat));
        frParams.set('focus.point.lon', String(biasLng));
      }
      const url = `${fr.baseUrl}/v1/geocode/search?${frParams.toString()}`;
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'X-API-Key': fr.apiKey,
          Authorization: `Bearer ${fr.apiKey}`,
          Accept: 'application/json',
        },
      });
      if (!response.ok) return [];
      const payload = (await response.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: {
            label?: string;
            name?: string;
            housenumber?: string;
            street?: string;
            neighbourhood?: string;
            locality?: string;
            region?: string;
            country?: string;
          };
        }>;
      };
      return (payload.features || [])
        .map((f) => {
          const p = f.properties;
          const city = p?.locality || p?.region || '';
          const area = p?.neighbourhood || city || 'Local Area';
          const streetLine = [p?.housenumber, p?.street].filter(Boolean).join(' ').trim();
          const composedName = formatStreetAddress([
            streetLine || p?.name,
            p?.neighbourhood && p?.neighbourhood !== p?.name ? p.neighbourhood : undefined,
            city && city !== p?.name ? city : undefined,
            p?.country,
          ]);
          return {
            displayName: p?.label || composedName || q,
            neighborhood: city && area !== city ? `${area}, ${city}` : area,
            lat: Number(f.geometry?.coordinates?.[1]),
            lng: Number(f.geometry?.coordinates?.[0]),
          };
        })
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  };

  // Multi-provider Geocoding Proxy (Nominatim + Photon + optional FreeRoute) with token & local bias ranking
  app.get('/api/geocode/search', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 200) : '';
    if (!rawQuery || rawQuery.length < 2) {
      res.json([]);
      return;
    }

    const rawLat = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
    const rawLng = req.query.lng !== undefined ? Number(req.query.lng) : NaN;
    const hasBiasCoords =
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLng) &&
      rawLat >= -90 &&
      rawLat <= 90 &&
      rawLng >= -180 &&
      rawLng <= 180;
    const biasLat = hasBiasCoords ? rawLat : null;
    const biasLng = hasBiasCoords ? rawLng : null;
    const rawCountry =
      typeof req.query.country === 'string'
        ? req.query.country.trim().slice(0, 80)
        : '';

    const normalizedQuery = normalizeAddressQuery(rawQuery);
    const searchQuery = normalizedQuery || rawQuery;
    const houseMatch = searchQuery.match(/^(\d+[a-zA-Z]?)\s+(.+)$/);
    const typedHouseNumber = houseMatch ? houseMatch[1] : null;
    const significantTokens = extractSignificantTokens(searchQuery);
    const { code: inferredCountryCode, label: countryBias } = resolveCountryCode(
      rawCountry,
      biasLat,
      biasLng
    );

    const mergeUnique = (lists: GeocodeResult[][]): GeocodeResult[] => {
      const combined: GeocodeResult[] = [];
      for (const list of lists) {
        for (const item of list) {
          const duplicate = combined.some(
            (existing) =>
              (Math.abs(existing.lat - item.lat) < 0.0004 &&
                Math.abs(existing.lng - item.lng) < 0.0004) ||
              existing.displayName.toLowerCase() === item.displayName.toLowerCase()
          );
          if (!duplicate) {
            combined.push(item);
          }
        }
      }
      return combined;
    };

    const approxKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLng = ((lng2 - lng1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLng / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const countTokenMatches = (displayName: string): number => {
      if (significantTokens.length === 0) return 1;
      const lower = displayName.toLowerCase();
      let matched = 0;
      for (const tok of significantTokens) {
        if (lower.includes(tok)) {
          matched += 1;
        }
      }
      return matched;
    };

    const scoreCandidate = (item: GeocodeResult): number => {
      let score = 0;
      const lower = item.displayName.toLowerCase();
      const tokenMatches = countTokenMatches(item.displayName);
      if (significantTokens.length > 0) {
        score += (tokenMatches / significantTokens.length) * 140;
        const primaryToken = significantTokens[0];
        if (lower.includes(primaryToken)) {
          score += 120;
        } else {
          score -= 90;
        }
        if (tokenMatches === 0) score -= 120;
      }
      if (
        typedHouseNumber &&
        new RegExp(`\\b${typedHouseNumber}\\b`, 'i').test(item.displayName)
      ) {
        score += 12;
      }
      if (
        countryBias &&
        lower.includes(countryBias.toLowerCase())
      ) {
        score += 45;
      }
      if (biasLat !== null && biasLng !== null) {
        const km = approxKm(biasLat, biasLng, item.lat, item.lng);
        if (km < 50) score += 50;
        else if (km < 150) score += 38;
        else if (km < 600) score += 24;
        else if (km < 1500) score += 10;
        else if (km > 3500) score -= 35;
      }
      return score;
    };

    try {
      const primaryPromises: Promise<GeocodeResult[]>[] = [
        fetchNominatimResults(
          searchQuery,
          biasLat,
          biasLng,
          null,
          typedHouseNumber,
          significantTokens
        ),
        fetchPhotonResults(searchQuery, biasLat, biasLng),
        fetchFreeRouteResults(searchQuery, biasLat, biasLng),
      ];

      if (inferredCountryCode) {
        primaryPromises.unshift(
          fetchNominatimResults(
            searchQuery,
            biasLat,
            biasLng,
            inferredCountryCode,
            typedHouseNumber,
            significantTokens
          )
        );
      }

      const primaryLists = await Promise.all(primaryPromises);
      let merged = mergeUnique(primaryLists);

      const primaryStreetToken = significantTokens[0] || '';
      const hasTokenRelevantLocal = merged.some((item) => {
        const lower = item.displayName.toLowerCase();
        const matchesPrimary = primaryStreetToken
          ? lower.includes(primaryStreetToken)
          : countTokenMatches(item.displayName) > 0;
        const matchesCountry =
          !countryBias || lower.includes(countryBias.toLowerCase());
        return matchesPrimary && matchesCountry;
      });

      // If no local/relevant street hit yet (e.g. typed "31 hume street" when road is "Hume Road"),
      // retry stripping house number and/or street suffix against biased country + Photon.
      if (!hasTokenRelevantLocal) {
        const strippedHouseNumber = houseMatch ? houseMatch[2].trim() : searchQuery;
        const coreStreetTokens = significantTokens.join(' ').trim();
        const fallbackQueries = Array.from(
          new Set(
            [strippedHouseNumber, coreStreetTokens]
              .map((s) => s.trim())
              .filter((s) => s.length >= 3 && s.toLowerCase() !== searchQuery.toLowerCase())
          )
        );

        const fallbackPromises: Promise<GeocodeResult[]>[] = [];
        for (const fq of fallbackQueries) {
          if (inferredCountryCode) {
            fallbackPromises.push(
              fetchNominatimResults(
                fq,
                biasLat,
                biasLng,
                inferredCountryCode,
                typedHouseNumber,
                significantTokens
              )
            );
          }
          fallbackPromises.push(
            fetchPhotonResults(
              countryBias ? `${fq}, ${countryBias}` : fq,
              biasLat,
              biasLng
            )
          );
        }

        if (fallbackPromises.length > 0) {
          const fallbackLists = await Promise.all(fallbackPromises);
          merged = mergeUnique([merged, ...fallbackLists]);
        }
      }

      // Drop zero-token-match noise (e.g. "31-31 97th Street" when searching "31 humo steet")
      // whenever at least one token-matching result exists.
      if (significantTokens.length > 0) {
        const tokenMatches = merged.filter((item) => countTokenMatches(item.displayName) > 0);
        if (tokenMatches.length > 0) {
          merged = tokenMatches;
        }
      }

      merged.sort((a, b) => scoreCandidate(b) - scoreCandidate(a));
      res.json(merged.slice(0, 6));
    } catch (error) {
      console.error('Geocode search error:', error);
      res.json([]);
    }
  });

  app.get('/api/geocode/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
      return;
    }

    const fr = getFreeRouteConfig();
    if (fr) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const url = `${fr.baseUrl}/v1/geocode/reverse?lon=${lng}&lat=${lat}`;
        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            'X-API-Key': fr.apiKey,
            Authorization: `Bearer ${fr.apiKey}`,
            Accept: 'application/json',
          },
        });
        clearTimeout(timeout);

        if (response.ok) {
          const payload = (await response.json()) as {
            features?: Array<{
              properties?: {
                label?: string;
                street?: string;
                locality?: string;
                neighbourhood?: string;
              };
            }>;
          };
          const props = payload.features?.[0]?.properties;
          if (props) {
            res.json({
              displayName:
                props.label ||
                [props.street, props.locality].filter(Boolean).join(', ') ||
                `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
              neighborhood: props.neighbourhood || props.locality || 'Pinned Zone',
              lat,
              lng,
            });
            return;
          }
        }
      } catch (err) {
        console.warn('FreeRoute reverse geocode fallback to Nominatim:', err);
      }
    }

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CleanCommons/1.0 (community-cleanup-app)',
          'Accept-Language': 'en',
          Accept: 'application/json',
        },
      });
      if (!response.ok) {
        res.json({
          displayName: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          neighborhood: 'Pinned Zone',
          lat,
          lng,
        });
        return;
      }
      const data = (await response.json()) as {
        display_name?: string;
        address?: Record<string, string>;
      };
      const road = data.address?.road || data.address?.pedestrian || data.address?.park;
      const area =
        data.address?.neighbourhood ||
        data.address?.suburb ||
        data.address?.quarter ||
        data.address?.city_district;
      const city = data.address?.city || data.address?.town || data.address?.village;
      const country = data.address?.country;
      const shortName = [road, area, city, country].filter(Boolean).join(', ');
      const neighborhood =
        area && city && area.toLowerCase() !== city.toLowerCase()
          ? `${area}, ${city}`
          : area || city || 'Pinned Zone';

      res.json({
        displayName: shortName || data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        neighborhood,
        lat,
        lng,
      });
    } catch (error) {
      console.error('Nominatim reverse error:', error);
      res.json({
        displayName: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        neighborhood: 'Pinned Zone',
        lat,
        lng,
      });
    }
  });

  // FreeRoute Directions API (api.maps.freeroute.org) with OSRM + Haversine fallback
  app.get('/api/route', async (req, res) => {
    const fromLat = Number(req.query.fromLat);
    const fromLng = Number(req.query.fromLng);
    const toLat = Number(req.query.toLat);
    const toLng = Number(req.query.toLng);
    const profileRaw = typeof req.query.profile === 'string' ? req.query.profile : 'foot';
    const profile: RouteProfile =
      profileRaw === 'bike' || profileRaw === 'driving' ? profileRaw : 'foot';

    if (
      !Number.isFinite(fromLat) ||
      !Number.isFinite(fromLng) ||
      !Number.isFinite(toLat) ||
      !Number.isFinite(toLng) ||
      fromLat < -90 ||
      fromLat > 90 ||
      toLat < -90 ||
      toLat > 90 ||
      fromLng < -180 ||
      fromLng > 180 ||
      toLng < -180 ||
      toLng > 180
    ) {
      res.status(400).json({ error: 'Valid origin and destination coordinates are required.' });
      return;
    }

    const fr = getFreeRouteConfig();
    if (fr) {
      const frProfile =
        profile === 'bike'
          ? 'cycling-regular'
          : profile === 'driving'
          ? 'driving-car'
          : 'foot-walking';
      const frUrl = `${fr.baseUrl}/v1/directions/${frProfile}`;
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 7000);
        const response = await fetch(frUrl, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'X-API-Key': fr.apiKey,
            Authorization: `Bearer ${fr.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            coordinates: [
              [fromLng, fromLat],
              [toLng, toLat],
            ],
            instructions: true,
          }),
        });
        clearTimeout(timeout);

        if (response.ok) {
          const payload = (await response.json()) as {
            features?: Array<{
              geometry?: { coordinates?: [number, number][] };
              properties?: {
                summary?: { distance?: number; duration?: number };
                segments?: Array<{
                  steps?: Array<{
                    instruction?: string;
                    distance?: number;
                    duration?: number;
                  }>;
                }>;
              };
            }>;
            routes?: Array<{
              geometry?: string | { coordinates?: [number, number][] };
              summary?: { distance?: number; duration?: number };
              segments?: Array<{
                steps?: Array<{
                  instruction?: string;
                  distance?: number;
                  duration?: number;
                }>;
              }>;
            }>;
          };

          const feature = payload.features?.[0];
          const routeObj = payload.routes?.[0];

          if (feature?.geometry?.coordinates?.length) {
            const coordinates: [number, number][] = feature.geometry.coordinates.map(
              ([lng, lat]) => [lat, lng]
            );
            const rawSteps = feature.properties?.segments?.[0]?.steps || [];
            const result: RouteResult = {
              distanceMeters: Math.round(feature.properties?.summary?.distance || 0),
              durationSeconds: Math.round(feature.properties?.summary?.duration || 0),
              coordinates,
              steps: rawSteps.map((s) => ({
                instruction: s.instruction || 'Continue along route',
                distanceMeters: Math.round(s.distance || 0),
                durationSeconds: Math.round(s.duration || 0),
              })),
              profile,
            };
            res.json(result);
            return;
          }

          if (routeObj) {
            const coordinates: [number, number][] =
              typeof routeObj.geometry === 'string'
                ? decodePolyline(routeObj.geometry)
                : Array.isArray(routeObj.geometry?.coordinates)
                ? routeObj.geometry.coordinates.map(([lng, lat]) => [lat, lng])
                : [];

            if (coordinates.length >= 2) {
              const rawSteps = routeObj.segments?.[0]?.steps || [];
              const result: RouteResult = {
                distanceMeters: Math.round(routeObj.summary?.distance || 0),
                durationSeconds: Math.round(routeObj.summary?.duration || 0),
                coordinates,
                steps: rawSteps.map((s) => ({
                  instruction: s.instruction || 'Continue along route',
                  distanceMeters: Math.round(s.distance || 0),
                  durationSeconds: Math.round(s.duration || 0),
                })),
                profile,
              };
              res.json(result);
              return;
            }
          }
        }
      } catch (err) {
        console.warn('FreeRoute directions fallback to OSRM:', err);
      }
    }

    const osrmProfile =
      profile === 'bike' ? 'cycling' : profile === 'driving' ? 'driving' : 'walking';
    const osrmUrl = `https://router.project-osrm.org/route/v1/${osrmProfile}/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson&steps=true`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const response = await fetch(osrmUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'CleanCommons/1.0' },
      });
      clearTimeout(timeout);

      if (response.ok) {
        const payload = (await response.json()) as {
          code?: string;
          routes?: Array<{
            distance: number;
            duration: number;
            geometry?: { coordinates?: [number, number][] };
            legs?: Array<{
              steps?: Array<{
                distance: number;
                duration: number;
                name?: string;
                maneuver?: { type?: string; modifier?: string };
              }>;
            }>;
          }>;
        };

        const route = payload.routes?.[0];
        if (route && route.geometry?.coordinates?.length) {
          const coordinates: [number, number][] = route.geometry.coordinates.map(([lng, lat]) => [
            lat,
            lng,
          ]);
          const steps =
            route.legs?.[0]?.steps?.map((s) => ({
              instruction: formatOsmManeuver(s),
              distanceMeters: Math.round(s.distance || 0),
              durationSeconds: Math.round(s.duration || 0),
            })) || [];

          const result: RouteResult = {
            distanceMeters: Math.round(route.distance),
            durationSeconds: Math.round(route.duration),
            coordinates,
            steps,
            profile,
          };
          res.json(result);
          return;
        }
      }
    } catch (error) {
      console.warn('OSRM FreeRoute fallback activated:', error);
    }

    const dist = haversineMeters(fromLat, fromLng, toLat, toLng);
    const speedMps = profile === 'driving' ? 11.1 : profile === 'bike' ? 4.4 : 1.35;
    const fallback: RouteResult = {
      distanceMeters: Math.round(dist),
      durationSeconds: Math.round(dist / speedMps),
      coordinates: [
        [fromLat, fromLng],
        [toLat, toLng],
      ],
      steps: [
        {
          instruction: 'Head directly toward cleanup coordinates',
          distanceMeters: Math.round(dist),
          durationSeconds: Math.round(dist / speedMps),
        },
      ],
      profile,
      isFallback: true,
    };
    res.json(fallback);
  });

  // Serve MapLibre Web Worker raw (before Vite middleware) so /@vite/client is never injected into Worker scope
  app.get('/maplibre-gl-worker.mjs', (_req, res) => {
    const workerPath = path.resolve(
      process.cwd(),
      'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'
    );
    res.type('application/javascript; charset=utf-8');
    res.sendFile(workerPath);
  });

  // Frontend Vite / Static Integration
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CleanCommons server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
