import type {
  BusinessApplicationType,
  BusinessSetupType,
  NicheCategoryId,
  RecyclableListing,
  RecyclingCompany,
  UserAccountType,
} from '../types';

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

export interface BusinessTypeOption {
  id: BusinessApplicationType;
  title: string;
  description: string;
  nicheCategory: NicheCategoryId;
}

export const BUSINESS_TYPE_OPTIONS: BusinessTypeOption[] = [
  {
    id: 'waste_generator',
    title: 'Waste generator',
    description: 'Households, shops, offices, or sites producing recyclable waste.',
    nicheCategory: 'waste_generators',
  },
  {
    id: 'collector',
    title: 'Collector',
    description: 'Doorstep, municipal, or informal collectors gathering materials.',
    nicheCategory: 'collectors',
  },
  {
    id: 'transporter_or_transfer_operator',
    title: 'Transporter or transfer operator',
    description: 'Haulage fleets and transfer stations moving bulk loads.',
    nicheCategory: 'transporters_transfer',
  },
  {
    id: 'sorter_or_recycler',
    title: 'Sorter or recycler',
    description: 'Buy-back depots, sorting hubs, and processing facilities.',
    nicheCategory: 'sorters_recyclers',
  },
  {
    id: 'buyer_or_end_market',
    title: 'Buyer or end market',
    description: 'Manufacturers, mills, and commodity buyers using recycled stock.',
    nicheCategory: 'buyers_end_markets',
  },
  {
    id: 'disposal_operator',
    title: 'Disposal operator',
    description: 'Licensed landfill and hazardous waste treatment facilities.',
    nicheCategory: 'disposal_operators',
  },
];

export const BUSINESS_SETUP_OPTIONS: Array<{
  id: BusinessSetupType;
  label: string;
}> = [
  { id: 'registered_company', label: 'Registered company' },
  { id: 'cooperative', label: 'Co-operative' },
  { id: 'informal_or_individual', label: 'Informal or individual' },
];

export function getBusinessTypeLabel(type?: BusinessApplicationType): string {
  return BUSINESS_TYPE_OPTIONS.find((opt) => opt.id === type)?.title || 'Sorter or recycler';
}

export function getBusinessSetupLabel(setup?: BusinessSetupType): string {
  return BUSINESS_SETUP_OPTIONS.find((opt) => opt.id === setup)?.label || 'Registered company';
}

export function mapBusinessTypeToNicheCategory(type?: BusinessApplicationType): NicheCategoryId {
  return (
    BUSINESS_TYPE_OPTIONS.find((opt) => opt.id === type)?.nicheCategory || 'sorters_recyclers'
  );
}

export function mapNicheToBusinessType(category?: NicheCategoryId): BusinessApplicationType {
  return (
    BUSINESS_TYPE_OPTIONS.find((opt) => opt.nicheCategory === category)?.id || 'sorter_or_recycler'
  );
}

export function getNicheCategoryLabel(category?: NicheCategoryId): string {
  const matched = NICHE_FOCUS_CATEGORIES.find((c) => c.id === category);
  return matched ? matched.title : 'Sorters and recyclers';
}

export function inferCompanyRecycleCategory(
  company: Pick<RecyclingCompany, 'id' | 'name' | 'description' | 'roleCategory'>
): NicheCategoryId {
  if (company.roleCategory) return company.roleCategory;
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

export function inferListingRecycleCategory(
  listing: Pick<RecyclableListing, 'id' | 'roleCategory'>
): NicheCategoryId {
  return listing.roleCategory || 'waste_generators';
}

export function mapNicheToAccountType(
  _category: NicheCategoryId,
  _subFocus?: string
): UserAccountType {
  return 'community_member';
}

