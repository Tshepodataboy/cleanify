export interface CountryLocationHierarchy {
  country: string;
  states: Record<string, string[]>;
}

export const LOCATION_HIERARCHY: CountryLocationHierarchy[] = [
  {
    country: 'South Africa',
    states: {
      Gauteng: [
        'Johannesburg',
        'Pretoria',
        'Sandton',
        'Midrand',
        'Centurion',
        'Randburg',
        'Roodepoort',
        'Soweto',
        'Benoni',
        'Kempton Park',
        'Boksburg',
        'Germiston',
      ],
      'Western Cape': [
        'Cape Town',
        'Stellenbosch',
        'Paarl',
        'Somerset West',
        'George',
        'Knysna',
        'Hermanus',
        'Worcester',
      ],
      'KwaZulu-Natal': [
        'Durban',
        'Umhlanga',
        'Pietermaritzburg',
        'Ballito',
        'Pinetown',
        'Richards Bay',
        'Newcastle',
      ],
      'Eastern Cape': [
        'Gqeberha (Port Elizabeth)',
        'East London',
        'Makhanda',
        'Mthatha',
        'Kariega',
        'Jeffreys Bay',
      ],
      'Free State': ['Bloemfontein', 'Welkom', 'Bethlehem', 'Kroonstad', 'Sasolburg'],
      Limpopo: ['Polokwane', 'Tzaneen', 'Mokopane', 'Thohoyandou', 'Lephalale'],
      Mpumalanga: ['Mbombela (Nelspruit)', 'eMalahleni (Witbank)', 'Middelburg', 'Secunda'],
      'North West': ['Rustenburg', 'Potchefstroom', 'Klerksdorp', 'Mahikeng', 'Brits'],
      'Northern Cape': ['Kimberley', 'Upington', 'Springbok', 'Kuruman'],
    },
  },
  {
    country: 'United States',
    states: {
      California: [
        'Los Angeles',
        'San Francisco',
        'San Diego',
        'San Jose',
        'Sacramento',
        'Oakland',
        'Santa Monica',
        'Fresno',
      ],
      'New York': [
        'New York City',
        'Buffalo',
        'Rochester',
        'Albany',
        'Syracuse',
        'Yonkers',
      ],
      Texas: ['Austin', 'Houston', 'Dallas', 'San Antonio', 'Fort Worth', 'El Paso'],
      Florida: ['Miami', 'Orlando', 'Tampa', 'Jacksonville', 'St. Petersburg'],
      Illinois: ['Chicago', 'Aurora', 'Naperville', 'Evanston', 'Springfield'],
      Washington: ['Seattle', 'Bellevue', 'Tacoma', 'Spokane', 'Olympia'],
    },
  },
  {
    country: 'United Kingdom',
    states: {
      England: [
        'London',
        'Manchester',
        'Birmingham',
        'Bristol',
        'Leeds',
        'Liverpool',
        'Sheffield',
        'Oxford',
        'Cambridge',
      ],
      Scotland: ['Edinburgh', 'Glasgow', 'Aberdeen', 'Dundee', 'Inverness'],
      Wales: ['Cardiff', 'Swansea', 'Newport', 'Wrexham'],
      'Northern Ireland': ['Belfast', 'Derry', 'Lisburn', 'Newry'],
    },
  },
  {
    country: 'Canada',
    states: {
      Ontario: ['Toronto', 'Ottawa', 'Mississauga', 'Hamilton', 'London', 'Waterloo'],
      'British Columbia': ['Vancouver', 'Victoria', 'Burnaby', 'Surrey', 'Kelowna'],
      Quebec: ['Montreal', 'Quebec City', 'Laval', 'Gatineau', 'Sherbrooke'],
      Alberta: ['Calgary', 'Edmonton', 'Banff', 'Red Deer'],
    },
  },
  {
    country: 'Australia',
    states: {
      'New South Wales': ['Sydney', 'Newcastle', 'Wollongong', 'Parramatta', 'Byron Bay'],
      Victoria: ['Melbourne', 'Geelong', 'Ballarat', 'Bendigo'],
      Queensland: ['Brisbane', 'Gold Coast', 'Sunshine Coast', 'Cairns', 'Townsville'],
      'Western Australia': ['Perth', 'Fremantle', 'Mandurah', 'Bunbury'],
    },
  },
  {
    country: 'Nigeria',
    states: {
      Lagos: ['Lagos', 'Ikeja', 'Lekki', 'Epe', 'Badagry'],
      'Abuja FCT': ['Abuja', 'Gwagwalada', 'Kuje'],
      Rivers: ['Port Harcourt', 'Bonny', 'Eleme'],
      Oyo: ['Ibadan', 'Ogbomosho', 'Oyo'],
    },
  },
  {
    country: 'Kenya',
    states: {
      Nairobi: ['Nairobi', 'Westlands', 'Karen'],
      Mombasa: ['Mombasa', 'Nyali', 'Likoni'],
      Kisumu: ['Kisumu', 'Ahero', 'Maseno'],
      Nakuru: ['Nakuru', 'Naivasha', 'Gilgil'],
    },
  },
  {
    country: 'Germany',
    states: {
      Berlin: ['Berlin'],
      Bavaria: ['Munich', 'Nuremberg', 'Augsburg', 'Regensburg'],
      Hamburg: ['Hamburg'],
      'North Rhine-Westphalia': ['Cologne', 'Düsseldorf', 'Dortmund', 'Essen', 'Bonn'],
    },
  },
  {
    country: 'France',
    states: {
      'Île-de-France': ['Paris', 'Versailles', 'Boulogne-Billancourt', 'Saint-Denis'],
      "Provence-Alpes-Côte d'Azur": ['Marseille', 'Nice', 'Toulon', 'Aix-en-Provence'],
      'Auvergne-Rhône-Alpes': ['Lyon', 'Grenoble', 'Annecy', 'Saint-Étienne'],
    },
  },
  {
    country: 'India',
    states: {
      Maharashtra: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane'],
      Delhi: ['New Delhi', 'Dwarka', 'Rohini'],
      Karnataka: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'],
      'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli'],
    },
  },
  {
    country: 'Brazil',
    states: {
      'São Paulo': ['São Paulo', 'Campinas', 'Santos', 'São José dos Campos'],
      'Rio de Janeiro': ['Rio de Janeiro', 'Niterói', 'Petrópolis'],
      'Minas Gerais': ['Belo Horizonte', 'Uberlândia', 'Ouro Preto'],
    },
  },
  {
    country: 'Japan',
    states: {
      Kanto: ['Tokyo', 'Yokohama', 'Kawasaki', 'Saitama', 'Chiba'],
      Kansai: ['Osaka', 'Kyoto', 'Kobe', 'Nara'],
      Chubu: ['Nagoya', 'Shizuoka', 'Hamamatsu', 'Kanazawa'],
    },
  },
  {
    country: 'Singapore',
    states: {
      Singapore: ['Singapore'],
      'Central Region': ['Downtown Core', 'Orchard', 'Bishan', 'Toa Payoh'],
      'East Region': ['Tampines', 'Bedok', 'Pasir Ris'],
      'West Region': ['Jurong East', 'Clementi', 'Bukit Batok'],
    },
  },
];

export const COUNTRY_OPTIONS: string[] = LOCATION_HIERARCHY.map((item) => item.country);

export function getStatesForCountry(country: string): string[] {
  const match = LOCATION_HIERARCHY.find((item) => item.country === country);
  return match ? Object.keys(match.states) : [];
}

export function getCitiesForState(country: string, stateProvince: string): string[] {
  const match = LOCATION_HIERARCHY.find((item) => item.country === country);
  if (!match) return [];
  return match.states[stateProvince] || [];
}
