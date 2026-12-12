export interface InferredLocation {
  country: string;
  region: string;
  city: string;
  suburb: string;
}

export const GLOBAL_CENTER = { lat: 18, lng: 12, zoom: 2 };

interface CountryHint {
  name: string;
  aliases: string[];
}

const KNOWN_COUNTRIES: CountryHint[] = [
  { name: 'South Africa', aliases: ['south africa', 'rsa', 'za'] },
  {
    name: 'United Kingdom',
    aliases: ['united kingdom', 'uk', 'great britain', 'england', 'scotland', 'wales'],
  },
  {
    name: 'United States',
    aliases: ['united states', 'united states of america', 'usa', 'u.s.a.', 'u.s.'],
  },
  { name: 'Japan', aliases: ['japan', 'nippon'] },
  { name: 'Australia', aliases: ['australia'] },
  { name: 'Kenya', aliases: ['kenya'] },
  { name: 'Brazil', aliases: ['brazil', 'brasil'] },
  { name: 'Canada', aliases: ['canada'] },
  { name: 'Germany', aliases: ['germany', 'deutschland'] },
  { name: 'France', aliases: ['france'] },
  { name: 'India', aliases: ['india'] },
  { name: 'Nigeria', aliases: ['nigeria'] },
  { name: 'Ghana', aliases: ['ghana'] },
  { name: 'Egypt', aliases: ['egypt'] },
  { name: 'Morocco', aliases: ['morocco'] },
  { name: 'Netherlands', aliases: ['netherlands', 'holland'] },
  { name: 'Spain', aliases: ['spain', 'espana', 'españa'] },
  { name: 'Italy', aliases: ['italy', 'italia'] },
  { name: 'Portugal', aliases: ['portugal'] },
  { name: 'Ireland', aliases: ['ireland'] },
  { name: 'Sweden', aliases: ['sweden'] },
  { name: 'Norway', aliases: ['norway'] },
  { name: 'Denmark', aliases: ['denmark'] },
  { name: 'Switzerland', aliases: ['switzerland'] },
  { name: 'Poland', aliases: ['poland'] },
  { name: 'Mexico', aliases: ['mexico', 'méxico'] },
  { name: 'Argentina', aliases: ['argentina'] },
  { name: 'Colombia', aliases: ['colombia'] },
  { name: 'Chile', aliases: ['chile'] },
  { name: 'Peru', aliases: ['peru', 'perú'] },
  { name: 'Singapore', aliases: ['singapore'] },
  { name: 'Malaysia', aliases: ['malaysia'] },
  { name: 'Indonesia', aliases: ['indonesia'] },
  { name: 'Thailand', aliases: ['thailand'] },
  { name: 'Philippines', aliases: ['philippines'] },
  { name: 'Vietnam', aliases: ['vietnam', 'viet nam'] },
  { name: 'South Korea', aliases: ['south korea', 'korea'] },
  { name: 'New Zealand', aliases: ['new zealand', 'aotearoa'] },
  { name: 'United Arab Emirates', aliases: ['united arab emirates', 'uae'] },
];

interface CityHint {
  name: string;
  country: string;
  region: string;
  aliases: string[];
  center: { lat: number; lng: number; zoom: number };
}

const KNOWN_CITIES: CityHint[] = [
  // South Africa
  {
    name: 'Johannesburg',
    country: 'South Africa',
    region: 'Gauteng',
    aliases: ['johannesburg', 'city of johannesburg', 'joburg', 'jhb'],
    center: { lat: -26.2041, lng: 28.0473, zoom: 12 },
  },
  {
    name: 'Pretoria',
    country: 'South Africa',
    region: 'Gauteng',
    aliases: ['pretoria', 'tshwane', 'city of tshwane'],
    center: { lat: -25.7479, lng: 28.2293, zoom: 12 },
  },
  {
    name: 'Sandton',
    country: 'South Africa',
    region: 'Gauteng',
    aliases: ['sandton'],
    center: { lat: -26.1076, lng: 28.0567, zoom: 13 },
  },
  {
    name: 'Soweto',
    country: 'South Africa',
    region: 'Gauteng',
    aliases: ['soweto'],
    center: { lat: -26.2485, lng: 27.854, zoom: 12 },
  },
  {
    name: 'Centurion',
    country: 'South Africa',
    region: 'Gauteng',
    aliases: ['centurion'],
    center: { lat: -25.8603, lng: 28.1894, zoom: 12 },
  },
  {
    name: 'Cape Town',
    country: 'South Africa',
    region: 'Western Cape',
    aliases: ['cape town', 'city of cape town', 'kaapstad'],
    center: { lat: -33.9249, lng: 18.4241, zoom: 12 },
  },
  {
    name: 'Durban',
    country: 'South Africa',
    region: 'KwaZulu-Natal',
    aliases: ['durban', 'ethekwini'],
    center: { lat: -29.8587, lng: 31.0218, zoom: 12 },
  },
  {
    name: 'Gqeberha',
    country: 'South Africa',
    region: 'Eastern Cape',
    aliases: ['gqeberha', 'port elizabeth', 'nelson mandela bay'],
    center: { lat: -33.9608, lng: 25.6022, zoom: 12 },
  },
  {
    name: 'Bloemfontein',
    country: 'South Africa',
    region: 'Free State',
    aliases: ['bloemfontein', 'mangaung'],
    center: { lat: -29.0852, lng: 26.1596, zoom: 12 },
  },
  // Global Hubs
  {
    name: 'London',
    country: 'United Kingdom',
    region: 'England',
    aliases: ['london', 'greater london'],
    center: { lat: 51.5074, lng: -0.1278, zoom: 12 },
  },
  {
    name: 'San Francisco',
    country: 'United States',
    region: 'California',
    aliases: ['san francisco'],
    center: { lat: 37.7749, lng: -122.4194, zoom: 12 },
  },
  {
    name: 'New York',
    country: 'United States',
    region: 'New York',
    aliases: ['new york', 'manhattan', 'brooklyn, ny'],
    center: { lat: 40.7128, lng: -74.006, zoom: 12 },
  },
  {
    name: 'Tokyo',
    country: 'Japan',
    region: 'Kanto',
    aliases: ['tokyo', 'tōkyō'],
    center: { lat: 35.6762, lng: 139.6503, zoom: 12 },
  },
  {
    name: 'Sydney',
    country: 'Australia',
    region: 'New South Wales',
    aliases: ['sydney'],
    center: { lat: -33.8688, lng: 151.2093, zoom: 12 },
  },
  {
    name: 'Nairobi',
    country: 'Kenya',
    region: 'Nairobi',
    aliases: ['nairobi'],
    center: { lat: -1.2921, lng: 36.8219, zoom: 12 },
  },
  {
    name: 'São Paulo',
    country: 'Brazil',
    region: 'São Paulo',
    aliases: ['são paulo', 'sao paulo'],
    center: { lat: -23.5505, lng: -46.6333, zoom: 12 },
  },
  {
    name: 'Berlin',
    country: 'Germany',
    region: 'Berlin',
    aliases: ['berlin'],
    center: { lat: 52.52, lng: 13.405, zoom: 12 },
  },
  {
    name: 'Paris',
    country: 'France',
    region: 'Île-de-France',
    aliases: ['paris'],
    center: { lat: 48.8566, lng: 2.3522, zoom: 12 },
  },
  {
    name: 'Toronto',
    country: 'Canada',
    region: 'Ontario',
    aliases: ['toronto'],
    center: { lat: 43.6532, lng: -79.3832, zoom: 12 },
  },
  {
    name: 'Singapore',
    country: 'Singapore',
    region: 'Singapore',
    aliases: ['singapore'],
    center: { lat: 1.3521, lng: 103.8198, zoom: 12 },
  },
];

const SA_KEYWORDS = [
  'gauteng',
  'western cape',
  'kwazulu-natal',
  'eastern cape',
  'free state',
  'limpopo',
  'mpumalanga',
  'north west',
  'northern cape',
  'emmarentia',
  'maboneng',
  'saxonwold',
  'melville',
  'hatfield',
  'muckleneuk',
  'moreleta park',
  'sunnyside',
  'mouille point',
  'blue lagoon',
  'umngeni',
];

function isPostalOrNumeric(part: string): boolean {
  return /^\d[\d\s-]*$/.test(part.trim()) || /^[A-Z]{1,2}\d[\dA-Z\s-]*$/i.test(part.trim());
}

function isSouthAfricaCoords(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -35.5 &&
    lat <= -22.0 &&
    lng >= 16.0 &&
    lng <= 33.5
  );
}

function inferCountryFromText(
  addressParts: string[],
  combinedLower: string,
  lat: number,
  lng: number
): string {
  // 1. Check trailing address part first (Nominatim & formatted addresses end with Country)
  if (addressParts.length >= 2) {
    const tail = addressParts[addressParts.length - 1];
    const tailLower = tail.toLowerCase();
    for (const c of KNOWN_COUNTRIES) {
      if (c.aliases.includes(tailLower) || c.name.toLowerCase() === tailLower) {
        return c.name;
      }
    }
  }

  // 2. Check known cities across text
  for (const city of KNOWN_CITIES) {
    if (city.aliases.some((alias) => combinedLower.includes(alias))) {
      return city.country;
    }
  }

  // 3. Check known South African area keywords
  if (SA_KEYWORDS.some((kw) => combinedLower.includes(kw))) {
    return 'South Africa';
  }

  // 4. Check explicit country mention anywhere in text
  for (const c of KNOWN_COUNTRIES) {
    if (
      combinedLower.includes(c.name.toLowerCase()) ||
      c.aliases.some((a) => a.length >= 4 && combinedLower.includes(a))
    ) {
      return c.name;
    }
  }

  // 5. Fallback: if address has >= 3 segments and last segment is non-numeric & non-street, treat as country
  if (addressParts.length >= 3) {
    const tail = addressParts[addressParts.length - 1];
    if (
      tail &&
      !isPostalOrNumeric(tail) &&
      !/\b(rd|road|st|street|ave|avenue|dr|drive|blvd|ln|lane|way)\b/i.test(tail)
    ) {
      return tail;
    }
  }

  // 6. Coordinate heuristic for South Africa legacy records without ", South Africa"
  if (isSouthAfricaCoords(lat, lng)) {
    return 'South Africa';
  }

  return 'International';
}

export function inferGlobalLocation(input: {
  lat?: number;
  lng?: number;
  address?: string;
  neighborhood?: string;
  locationName?: string;
  title?: string;
}): InferredLocation {
  const labelSource = (input.neighborhood || input.locationName || '').trim();
  const addressSource = (input.address || '').trim();
  const combinedLower = `${labelSource} ${addressSource} ${input.title || ''}`.toLowerCase();

  const addressParts = addressSource
    .split(',')
    .map((p) => p.trim())
    .filter((p) => Boolean(p) && !isPostalOrNumeric(p));

  const labelParts = labelSource
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const lat = Number(input.lat);
  const lng = Number(input.lng);

  const country = inferCountryFromText(addressParts, combinedLower, lat, lng);

  // Resolve City
  let city = '';
  let region = '';

  for (const c of KNOWN_CITIES) {
    if (c.aliases.some((alias) => combinedLower.includes(alias))) {
      city = c.name;
      region = c.region;
      break;
    }
  }

  if (!city && labelParts.length >= 2) {
    const candidate = labelParts[labelParts.length - 1];
    if (candidate.toLowerCase() !== country.toLowerCase()) {
      city = candidate;
    }
  }

  if (!city && addressParts.length >= 2) {
    // Prefer second-to-last (when last is country) or third-to-last if region sits between
    const nonCountryParts = addressParts.filter(
      (p) => p.toLowerCase() !== country.toLowerCase()
    );
    if (nonCountryParts.length >= 2) {
      city = nonCountryParts[nonCountryParts.length - 1];
    } else if (nonCountryParts.length === 1) {
      city = nonCountryParts[0];
    }
  }

  if (!city) {
    city = labelParts[0] || country;
  }

  // Resolve Suburb / Neighborhood
  let suburb = '';
  if (labelParts.length >= 2) {
    suburb = labelParts[0];
  } else if (labelParts.length === 1) {
    const single = labelParts[0];
    if (
      single.toLowerCase() !== city.toLowerCase() &&
      single.toLowerCase() !== country.toLowerCase()
    ) {
      suburb = single;
    }
  }

  if (!suburb && addressParts.length > 0) {
    const filtered = addressParts.filter((p) => {
      const lower = p.toLowerCase();
      if (lower === country.toLowerCase()) return false;
      if (lower === city.toLowerCase()) return false;
      if (region && lower === region.toLowerCase()) return false;
      if (lower.includes('metropolitan municipality') || lower.includes('local municipality')) {
        return false;
      }
      return true;
    });
    const nonStreet = filtered.find(
      (part) =>
        !/^\d+\s/.test(part) &&
        !/\b(rd|road|st|street|ave|avenue|dr|drive|blvd|ln|lane|way)\b/i.test(part)
    );
    suburb = nonStreet || filtered[0] || '';
  }

  if (!suburb) {
    suburb = city;
  }

  return {
    country,
    region: region || country,
    city,
    suburb,
  };
}

export function getCityCenter(cityName: string): { lat: number; lng: number; zoom: number } | null {
  const normalized = cityName.trim().toLowerCase();
  if (!normalized) return null;
  const match = KNOWN_CITIES.find(
    (c) =>
      c.name.toLowerCase() === normalized ||
      c.aliases.some((alias) => alias.toLowerCase() === normalized)
  );
  return match ? match.center : null;
}

export function computeAreaCenter(
  items: Array<{ lat: number; lng: number }>,
  defaultZoom = 11
): { lat: number; lng: number; zoom: number } {
  const valid = items.filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
  if (valid.length === 0) return GLOBAL_CENTER;
  if (valid.length === 1) {
    return { lat: valid[0].lat, lng: valid[0].lng, zoom: Math.max(defaultZoom, 13) };
  }

  const minLat = Math.min(...valid.map((i) => i.lat));
  const maxLat = Math.max(...valid.map((i) => i.lat));
  const minLng = Math.min(...valid.map((i) => i.lng));
  const maxLng = Math.max(...valid.map((i) => i.lng));

  const span = Math.max(maxLat - minLat, maxLng - minLng);
  let zoom = defaultZoom;
  if (span > 40) zoom = 3;
  else if (span > 15) zoom = 5;
  else if (span > 6) zoom = 6;
  else if (span > 2) zoom = 8;
  else if (span > 0.4) zoom = 11;
  else zoom = 13;

  return {
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2,
    zoom,
  };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatKmAway(km: number): string {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.max(100, Math.round(km * 1000))} m away`;
  if (km < 10) return `${km.toFixed(1)} km away`;
  return `${Math.round(km)} km away`;
}

