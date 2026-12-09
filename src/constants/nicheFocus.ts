import type { NicheCategoryId, UserAccountType } from '../types';

export interface NicheFocusCategory {
  id: NicheCategoryId;
  title: string;
  summary: string;
  subOptions: string[];
}

export const NICHE_FOCUS_CATEGORIES: NicheFocusCategory[] = [
  {
    id: 'waste_generators',
    title: 'Waste generators',
    summary: 'Households, businesses, industries, construction sites, institutions',
    subOptions: [
      'Households',
      'Businesses',
      'Industries',
      'Construction sites',
      'Institutions',
    ],
  },
  {
    id: 'collectors',
    title: 'Collectors',
    summary: 'Municipalities, private waste companies, informal waste pickers & reclaimers',
    subOptions: [
      'Municipalities',
      'Private waste companies',
      'Informal waste pickers and reclaimers',
    ],
  },
  {
    id: 'transporters_transfer',
    title: 'Transporters and transfer operators',
    summary: 'Haulage companies and transfer stations',
    subOptions: ['Haulage companies', 'Transfer stations'],
  },
  {
    id: 'sorters_recyclers',
    title: 'Sorters and recyclers',
    summary: 'Buy-back centres, materials recovery facilities, recycling & composting processors',
    subOptions: [
      'Buy-back centres',
      'Materials recovery facilities',
      'Recycling and composting processors',
    ],
  },
  {
    id: 'buyers_end_markets',
    title: 'Buyers and end markets',
    summary: 'Manufacturers, scrap and commodity traders, farmers',
    subOptions: ['Manufacturers', 'Scrap and commodity traders', 'Farmers'],
  },
  {
    id: 'disposal_operators',
    title: 'Disposal operators',
    summary: 'Landfill and hazardous waste facilities',
    subOptions: ['Landfill facilities', 'Hazardous waste facilities'],
  },
];

export function mapNicheToAccountType(
  category: NicheCategoryId,
  subFocus?: string
): UserAccountType {
  if (category === 'waste_generators') {
    return 'homeowner';
  }
  if (category === 'collectors') {
    if (subFocus?.toLowerCase().includes('private')) {
      return 'recycling_business';
    }
    return 'community_member';
  }
  return 'recycling_business';
}
