import { useEffect, useRef, useState } from 'react';
import {
  AttributionControl,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from 'maplibre-gl';
import type { GeoJSONSource, MapMouseEvent, StyleSpecification } from 'maplibre-gl';
import {
  ChevronDown,
  Crosshair,
  Layers,
  LocateFixed,
  MapPin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type {
  CleanupEvent,
  CleanupSpot,
  GeocodeResult,
  RecyclableListing,
  RecyclingCompany,
  RouteResult,
} from '../types';
import { api } from '../api/client';

setWorkerUrl('/maplibre-gl-worker.mjs');

export interface SearchedSuburbPin {
  lat: number;
  lng: number;
  label: string;
  displayName: string;
}

export interface RouteDestinationPin {
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  kind?: 'spot' | 'business' | 'listing' | 'event';
}

export type MapPinLayer = 'all' | 'jobs' | 'spots' | 'recycle';

interface CleanupMapProps {
  spots: CleanupSpot[];
  events?: CleanupEvent[];
  companies?: RecyclingCompany[];
  listings?: RecyclableListing[];
  activeLayer?: MapPinLayer;
  onActiveLayerChange?: (layer: MapPinLayer) => void;
  selectedSpotId: string | null;
  onSelectSpot: (spot: CleanupSpot) => void;
  onSelectEvent?: (event: CleanupEvent) => void;
  onSelectCompany?: (company: RecyclingCompany) => void;
  onSelectListing?: (listing: RecyclableListing) => void;
  route: RouteResult | null;
  routeDestination?: RouteDestinationPin | null;
  userOrigin: { lat: number; lng: number } | null;
  pickLocationMode: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  onMapPickLocation: (lat: number, lng: number) => void;
  onCancelPickMode: () => void;
  onLocateUser: () => void;
  focusTarget: { lat: number; lng: number; zoom?: number } | null;
  searchedSuburbPin?: SearchedSuburbPin | null;
  onLocateSuburb?: (loc: SearchedSuburbPin | null) => void;
  onReportAtSearchedSuburb?: (loc: SearchedSuburbPin) => void;
}

type GeoJSONData = Parameters<GeoJSONSource['setData']>[0];

const EMPTY_FEATURE_COLLECTION: GeoJSONData = {
  type: 'FeatureCollection',
  features: [],
};

const LIBERTY_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

const FALLBACK_RASTER_STYLE: StyleSpecification = {
  version: 8,
  projection: { type: 'mercator' },
  sources: {
    osm: {
      type: 'raster',
      tiles: [
        'https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
        'https://b.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
        'https://c.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; OpenStreetMap contributors, Humanitarian OpenStreetMap Team',
    },
  },
  layers: [
    {
      id: 'basemap-fallback',
      type: 'raster',
      source: 'osm',
    },
  ],
};

function ensureOverlayLayers(map: MapLibreMap) {
  if (!map.getSource('osm')) {
    map.addSource('osm', {
      type: 'raster',
      tiles: [
        'https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
        'https://b.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
        'https://c.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; OpenStreetMap contributors, Humanitarian OpenStreetMap Team',
    });
  }

  if (!map.getSource('topo')) {
    map.addSource('topo', {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    });
  }

  const beforeBuilding3d = map.getLayer('building-3d') ? 'building-3d' : undefined;

  if (!map.getLayer('basemap-topo')) {
    map.addLayer(
      {
        id: 'basemap-topo',
        type: 'raster',
        source: 'topo',
        layout: { visibility: 'none' },
      },
      beforeBuilding3d
    );
  }

  if (!map.getLayer('basemap-osm')) {
    map.addLayer({
      id: 'basemap-osm',
      type: 'raster',
      source: 'osm',
      layout: { visibility: 'none' },
    });
  }

  if (!map.getSource('searched-area')) {
    map.addSource('searched-area', {
      type: 'geojson',
      data: EMPTY_FEATURE_COLLECTION,
    });
  }

  if (!map.getLayer('searched-area-fill')) {
    map.addLayer({
      id: 'searched-area-fill',
      type: 'fill',
      source: 'searched-area',
      paint: {
        'fill-color': '#A9C689',
        'fill-opacity': 0.22,
      },
    });
  }

  if (!map.getLayer('searched-area-line')) {
    map.addLayer({
      id: 'searched-area-line',
      type: 'line',
      source: 'searched-area',
      paint: {
        'line-color': '#28643E',
        'line-width': 2,
        'line-dasharray': [4, 3],
      },
    });
  }

  if (!map.getSource('route-source')) {
    map.addSource('route-source', {
      type: 'geojson',
      data: EMPTY_FEATURE_COLLECTION,
    });
  }

  if (!map.getLayer('route-casing')) {
    map.addLayer({
      id: 'route-casing',
      type: 'line',
      source: 'route-source',
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#FFFFFF',
        'line-width': 7,
        'line-opacity': 0.88,
      },
    });
  }

  if (!map.getLayer('route-line')) {
    map.addLayer({
      id: 'route-line',
      type: 'line',
      source: 'route-source',
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#28643E',
        'line-width': 4,
        'line-opacity': 0.96,
      },
    });
  }
}

function getPinColor(spot: CleanupSpot): string {
  if (spot.status === 'cleaned') return '#28643E';
  if (spot.status === 'scheduled') return '#111512';
  if (spot.priority === 'high') return '#D96D20';
  return '#C69224';
}

function createSpotPinElement(spot: CleanupSpot, isSelected: boolean): HTMLDivElement {
  const color = getPinColor(spot);
  const scale = isSelected ? 1.24 : 1;
  const ring = isSelected
    ? `<circle cx="16" cy="15" r="14" fill="none" stroke="#111512" stroke-width="2.5" stroke-opacity="0.4" />`
    : '';

  const wrapper = document.createElement('div');
  wrapper.className = 'cleancommons-pin';
  wrapper.style.width = '32px';
  wrapper.style.height = '40px';
  wrapper.innerHTML = `
    <div style="transform: scale(${scale}); transform-origin: 50% 100%; transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1);">
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        ${ring}
        <path d="M16 38C16 38 28 24.8 28 15C28 8.37258 22.6274 3 16 3C9.37258 3 4 8.37258 4 15C4 24.8 16 38 16 38Z" fill="${color}" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle cx="16" cy="15" r="4.8" fill="#FFFFFF"/>
      </svg>
    </div>
  `;
  return wrapper;
}

function createCompanyPinElement(): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'cleancommons-pin';
  wrapper.style.width = '32px';
  wrapper.style.height = '40px';
  wrapper.innerHTML = `
    <div style="transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1);">
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 38C16 38 28 24.8 28 15C28 8.37258 22.6274 3 16 3C9.37258 3 4 8.37258 4 15C4 24.8 16 38 16 38Z" fill="#1F5132" stroke="#F6D155" stroke-width="2.4"/>
        <circle cx="16" cy="15" r="5" fill="#F6D155"/>
      </svg>
    </div>
  `;
  return wrapper;
}

function createJobPinElement(): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'cleancommons-pin';
  wrapper.style.width = '32px';
  wrapper.style.height = '40px';
  wrapper.innerHTML = `
    <div style="transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1);">
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 38C16 38 28 24.8 28 15C28 8.37258 22.6274 3 16 3C9.37258 3 4 8.37258 4 15C4 24.8 16 38 16 38Z" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle cx="16" cy="15" r="4.8" fill="#FFFFFF"/>
      </svg>
    </div>
  `;
  return wrapper;
}

function createListingPinElement(): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'cleancommons-pin';
  wrapper.style.width = '30px';
  wrapper.style.height = '38px';
  wrapper.innerHTML = `
    <div style="transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1);">
      <svg width="30" height="38" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 38C16 38 28 24.8 28 15C28 8.37258 22.6274 3 16 3C9.37258 3 4 8.37258 4 15C4 24.8 16 38 16 38Z" fill="#4E8C56" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle cx="16" cy="15" r="4.5" fill="#EAF3DD"/>
      </svg>
    </div>
  `;
  return wrapper;
}

function createCirclePolygon(
  lat: number,
  lng: number,
  radiusMeters = 650,
  steps = 64
): GeoJSONData {
  const earthRadius = 6371000;
  const latRad = (lat * Math.PI) / 180;
  const ring: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const dLat = (radiusMeters * Math.cos(angle)) / earthRadius;
    const dLng = (radiusMeters * Math.sin(angle)) / (earthRadius * Math.cos(latRad));
    ring.push([lng + (dLng * 180) / Math.PI, lat + (dLat * 180) / Math.PI]);
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function CleanupMap({
  spots,
  events = [],
  companies = [],
  listings = [],
  activeLayer,
  onActiveLayerChange,
  selectedSpotId,
  onSelectSpot,
  onSelectEvent,
  onSelectCompany,
  onSelectListing,
  route,
  routeDestination = null,
  userOrigin,
  pickLocationMode,
  pickedCoords,
  onMapPickLocation,
  onCancelPickMode,
  onLocateUser,
  focusTarget,
  searchedSuburbPin = null,
  onLocateSuburb,
  onReportAtSearchedSuburb,
}: CleanupMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const spotMarkersRef = useRef<Marker[]>([]);
  const eventMarkersRef = useRef<Marker[]>([]);
  const companyMarkersRef = useRef<Marker[]>([]);
  const listingMarkersRef = useRef<Marker[]>([]);
  const pickedMarkerRef = useRef<Marker | null>(null);
  const originMarkerRef = useRef<Marker | null>(null);
  const destinationMarkerRef = useRef<Marker | null>(null);
  const suburbMarkerRef = useRef<Marker | null>(null);
  const pickModeRef = useRef(pickLocationMode);
  const onPickRef = useRef(onMapPickLocation);
  const fallbackAppliedRef = useRef(false);
  const styleLoadedRef = useRef(false);
  const mapLoadedRef = useRef(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [tileMode, setTileMode] = useState<'street' | 'osm' | 'topo'>('street');
  const [internalPinLayer, setInternalPinLayer] = useState<MapPinLayer>('all');
  const [suburbInput, setSuburbInput] = useState('');
  const [suburbSuggestions, setSuburbSuggestions] = useState<SearchedSuburbPin[]>([]);
  const [searchingSuburb, setSearchingSuburb] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const pinLayer: MapPinLayer = activeLayer ?? internalPinLayer;
  const setPinLayer = (next: MapPinLayer) => {
    setInternalPinLayer(next);
    onActiveLayerChange?.(next);
  };

  pickModeRef.current = pickLocationMode;
  onPickRef.current = onMapPickLocation;

  // Initialize MapLibre GL map once using OpenFreeMap Liberty API style directly
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    if (!supportsWebGL()) {
      setWebglUnavailable(true);
      return;
    }

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: LIBERTY_STYLE_URL,
        center: [12, 18],
        zoom: 2,
        minZoom: 1.5,
        maxZoom: 19,
        attributionControl: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    map.addControl(
      new AttributionControl({ compact: true }),
      'bottom-right'
    );
    map.addControl(
      new NavigationControl({
        showCompass: true,
        showZoom: true,
        visualizePitch: true,
      }),
      'bottom-right'
    );

    map.on('style.load', () => {
      styleLoadedRef.current = true;
      ensureOverlayLayers(map);
      setMapReady(true);
      map.resize();
    });

    map.on('load', () => {
      mapLoadedRef.current = true;
      map.resize();
    });

    map.on('click', (e: MapMouseEvent) => {
      if (pickModeRef.current) {
        onPickRef.current(e.lngLat.lat, e.lngLat.lng);
      }
    });

    map.on('error', (err: object) => {
      const e = err as { sourceId?: string };
      const isCoreStyleFailure = !e.sourceId && !styleLoadedRef.current;
      const isCoreTileSourceFailure =
        e.sourceId === 'openmaptiles' && !mapLoadedRef.current;
      if ((isCoreStyleFailure || isCoreTileSourceFailure) && !fallbackAppliedRef.current) {
        fallbackAppliedRef.current = true;
        map.setStyle(FALLBACK_RASTER_STYLE);
      }
    });

    mapRef.current = map;

    const rafId = requestAnimationFrame(() => map.resize());
    const timerId = window.setTimeout(() => map.resize(), 180);

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      styleLoadedRef.current = false;
      mapLoadedRef.current = false;
      fallbackAppliedRef.current = false;
      setMapReady(false);
    };
  }, []);

  // Switch optional raster basemap overlays while leaving the API vector map untouched on 'street'
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (map.getLayer('basemap-osm')) {
      map.setLayoutProperty(
        'basemap-osm',
        'visibility',
        tileMode === 'osm' ? 'visible' : 'none'
      );
    }
    if (map.getLayer('basemap-topo')) {
      map.setLayoutProperty(
        'basemap-topo',
        'visibility',
        tileMode === 'topo' ? 'visible' : 'none'
      );
    }
  }, [tileMode, mapReady]);

  // Cursor hint while placing a cleanup pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = pickLocationMode ? 'crosshair' : '';
  }, [pickLocationMode]);

  // Render cleanup spot markers & hover tooltips
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    spotMarkersRef.current.forEach((m) => m.remove());
    spotMarkersRef.current = [];

    if (pinLayer !== 'all' && pinLayer !== 'spots') {
      return;
    }

    spots.forEach((spot) => {
      const isSelected = spot.id === selectedSpotId;
      const el = createSpotPinElement(spot, isSelected);
      el.style.zIndex = isSelected ? '20' : '10';

      const tooltipEl = document.createElement('div');
      tooltipEl.style.fontFamily = "'DM Sans', sans-serif";

      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '600';
      titleEl.style.fontSize = '12px';
      titleEl.style.color = '#111512';
      titleEl.textContent = spot.title;

      const hoodEl = document.createElement('div');
      hoodEl.style.fontSize = '11px';
      hoodEl.style.color = '#5E6B5C';
      hoodEl.textContent = spot.neighborhood;

      tooltipEl.appendChild(titleEl);
      tooltipEl.appendChild(hoodEl);

      const popup = new Popup({
        closeButton: false,
        closeOnClick: false,
        offset: [0, -38],
      }).setDOMContent(tooltipEl);

      const marker = new Marker({
        element: el,
        anchor: 'bottom',
      })
        .setLngLat([spot.lng, spot.lat])
        .addTo(map);

      el.addEventListener('mouseenter', () => {
        if (!pickModeRef.current) {
          popup.setLngLat([spot.lng, spot.lat]).addTo(map);
        }
      });
      el.addEventListener('mouseleave', () => {
        popup.remove();
      });
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!pickModeRef.current) {
          popup.remove();
          onSelectSpot(spot);
        }
      });

      spotMarkersRef.current.push(marker);
    });

    return () => {
      spotMarkersRef.current.forEach((m) => m.remove());
      spotMarkersRef.current = [];
    };
  }, [spots, selectedSpotId, onSelectSpot, pinLayer]);

  // Render community cleanup job markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    eventMarkersRef.current.forEach((m) => m.remove());
    eventMarkersRef.current = [];

    if (pinLayer !== 'all' && pinLayer !== 'jobs') {
      return;
    }

    events.forEach((ev) => {
      const el = createJobPinElement();
      el.style.zIndex = '14';

      const tooltipEl = document.createElement('div');
      tooltipEl.style.fontFamily = "'DM Sans', sans-serif";

      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.style.fontSize = '12px';
      titleEl.style.color = '#111512';
      titleEl.textContent = ev.title;

      const metaEl = document.createElement('div');
      metaEl.style.fontSize = '11px';
      metaEl.style.color = '#1D4ED8';
      metaEl.textContent = `Job · ${ev.date} · ${ev.locationName}`;

      tooltipEl.appendChild(titleEl);
      tooltipEl.appendChild(metaEl);

      const popup = new Popup({
        closeButton: false,
        closeOnClick: false,
        offset: [0, -38],
      }).setDOMContent(tooltipEl);

      const marker = new Marker({
        element: el,
        anchor: 'bottom',
      })
        .setLngLat([ev.lng, ev.lat])
        .addTo(map);

      el.addEventListener('mouseenter', () => {
        if (!pickModeRef.current) {
          popup.setLngLat([ev.lng, ev.lat]).addTo(map);
        }
      });
      el.addEventListener('mouseleave', () => {
        popup.remove();
      });
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!pickModeRef.current) {
          popup.remove();
          onSelectEvent?.(ev);
        }
      });

      eventMarkersRef.current.push(marker);
    });

    return () => {
      eventMarkersRef.current.forEach((m) => m.remove());
      eventMarkersRef.current = [];
    };
  }, [events, pinLayer, onSelectEvent]);

  // Render recycling business hub & recyclable lot markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    companyMarkersRef.current.forEach((m) => m.remove());
    companyMarkersRef.current = [];
    listingMarkersRef.current.forEach((m) => m.remove());
    listingMarkersRef.current = [];

    if (pinLayer !== 'all' && pinLayer !== 'recycle') {
      return;
    }

    companies.forEach((company) => {
      const el = createCompanyPinElement();
      el.style.zIndex = '15';

      const tooltipEl = document.createElement('div');
      tooltipEl.style.fontFamily = "'DM Sans', sans-serif";

      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.style.fontSize = '12px';
      titleEl.style.color = '#111512';
      titleEl.textContent = company.name;

      const metaEl = document.createElement('div');
      metaEl.style.fontSize = '11px';
      metaEl.style.color = '#28643E';
      const topRate = company.rates[0];
      metaEl.textContent = topRate
        ? `${topRate.material}: ${company.currency} ${topRate.pricePerKg.toFixed(2)}/kg · ${
            company.pickupAvailable ? 'Pickup' : 'Drop-off'
          }`
        : company.neighborhood;

      tooltipEl.appendChild(titleEl);
      tooltipEl.appendChild(metaEl);

      const popup = new Popup({
        closeButton: false,
        closeOnClick: false,
        offset: [0, -38],
      }).setDOMContent(tooltipEl);

      const marker = new Marker({
        element: el,
        anchor: 'bottom',
      })
        .setLngLat([company.lng, company.lat])
        .addTo(map);

      el.addEventListener('mouseenter', () => {
        if (!pickModeRef.current) {
          popup.setLngLat([company.lng, company.lat]).addTo(map);
        }
      });
      el.addEventListener('mouseleave', () => {
        popup.remove();
      });
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!pickModeRef.current) {
          popup.remove();
          onSelectCompany?.(company);
        }
      });

      companyMarkersRef.current.push(marker);
    });

    listings.forEach((listing) => {
      const el = createListingPinElement();
      el.style.zIndex = '13';

      const tooltipEl = document.createElement('div');
      tooltipEl.style.fontFamily = "'DM Sans', sans-serif";

      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.style.fontSize = '12px';
      titleEl.style.color = '#111512';
      titleEl.textContent = listing.title;

      const metaEl = document.createElement('div');
      metaEl.style.fontSize = '11px';
      metaEl.style.color = '#4E8C56';
      metaEl.textContent = `${listing.material} · ${listing.weightKg} kg · ${listing.neighborhood}`;

      tooltipEl.appendChild(titleEl);
      tooltipEl.appendChild(metaEl);

      const popup = new Popup({
        closeButton: false,
        closeOnClick: false,
        offset: [0, -36],
      }).setDOMContent(tooltipEl);

      const marker = new Marker({
        element: el,
        anchor: 'bottom',
      })
        .setLngLat([listing.lng, listing.lat])
        .addTo(map);

      el.addEventListener('mouseenter', () => {
        if (!pickModeRef.current) {
          popup.setLngLat([listing.lng, listing.lat]).addTo(map);
        }
      });
      el.addEventListener('mouseleave', () => {
        popup.remove();
      });
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!pickModeRef.current) {
          popup.remove();
          onSelectListing?.(listing);
        }
      });

      listingMarkersRef.current.push(marker);
    });

    return () => {
      companyMarkersRef.current.forEach((m) => m.remove());
      companyMarkersRef.current = [];
      listingMarkersRef.current.forEach((m) => m.remove());
      listingMarkersRef.current = [];
    };
  }, [companies, listings, pinLayer, onSelectCompany, onSelectListing]);

  // Render picked-location pin while reporting
  useEffect(() => {
    const map = mapRef.current;
    pickedMarkerRef.current?.remove();
    pickedMarkerRef.current = null;
    if (!map || !pickedCoords) return;

    const el = document.createElement('div');
    el.className = 'cleancommons-pin';
    el.style.width = '34px';
    el.style.height = '42px';
    el.innerHTML = `
      <svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M17 40C17 40 30 26.2 30 16C30 8.8203 24.1797 3 17 3C9.8203 3 4 8.8203 4 16C4 26.2 17 40 17 40Z" fill="#111512" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="17" cy="16" r="5" fill="#A9C689"/>
      </svg>
    `;

    pickedMarkerRef.current = new Marker({
      element: el,
      anchor: 'bottom',
    })
      .setLngLat([pickedCoords.lng, pickedCoords.lat])
      .addTo(map);
  }, [pickedCoords]);

  // Render user origin dot and route polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    originMarkerRef.current?.remove();
    originMarkerRef.current = null;

    if (userOrigin) {
      const dot = document.createElement('div');
      dot.style.width = '14px';
      dot.style.height = '14px';
      dot.style.borderRadius = '9999px';
      dot.style.backgroundColor = '#111512';
      dot.style.border = '2.5px solid #FFFFFF';
      dot.style.boxShadow = '0 2px 6px rgba(17, 21, 18, 0.35)';
      dot.title = 'Your starting location';

      originMarkerRef.current = new Marker({
        element: dot,
        anchor: 'center',
      })
        .setLngLat([userOrigin.lng, userOrigin.lat])
        .addTo(map);
    }

    if (!mapReady) return;
    const routeSource = map.getSource('route-source') as GeoJSONSource | undefined;
    if (!routeSource) return;

    if (route && route.coordinates.length >= 2) {
      const lngLatCoords = route.coordinates.map(([lat, lng]) => [lng, lat] as [number, number]);
      routeSource.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: lngLatCoords,
            },
          },
        ],
      });

      if (map.getLayer('route-line')) {
        map.setPaintProperty(
          'route-line',
          'line-dasharray',
          route.isFallback ? [2, 2] : undefined
        );
      }

      const bounds = new LngLatBounds();
      lngLatCoords.forEach((coord) => bounds.extend(coord));
      map.fitBounds(bounds, {
        padding: 56,
        maxZoom: 16,
      });
    } else {
      routeSource.setData(EMPTY_FEATURE_COLLECTION);
    }
  }, [route, userOrigin, mapReady]);

  // Render destination marker for routed businesses, listings, and cleanup events
  useEffect(() => {
    const map = mapRef.current;
    destinationMarkerRef.current?.remove();
    destinationMarkerRef.current = null;
    if (!map || !routeDestination || routeDestination.kind === 'spot') return;

    const el = document.createElement('div');
    el.className = 'cleancommons-pin';
    el.style.display = 'flex';
    el.style.flexDirection = 'column';
    el.style.alignItems = 'center';
    el.style.zIndex = '22';

    const labelChip = document.createElement('div');
    labelChip.style.backgroundColor = '#111512';
    labelChip.style.color = '#FFFFFF';
    labelChip.style.fontFamily = "'DM Sans', sans-serif";
    labelChip.style.fontSize = '11px';
    labelChip.style.fontWeight = '700';
    labelChip.style.padding = '4px 10px';
    labelChip.style.borderRadius = '9999px';
    labelChip.style.marginBottom = '4px';
    labelChip.style.boxShadow = '0 4px 12px rgba(17, 21, 18, 0.24)';
    labelChip.style.whiteSpace = 'nowrap';
    labelChip.style.maxWidth = '210px';
    labelChip.style.overflow = 'hidden';
    labelChip.style.textOverflow = 'ellipsis';
    labelChip.textContent = routeDestination.title;

    const svgWrap = document.createElement('div');
    svgWrap.innerHTML = `
      <svg width="36" height="44" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M17 40C17 40 30 26.2 30 16C30 8.8203 24.1797 3 17 3C9.8203 3 4 8.8203 4 16C4 26.2 17 40 17 40Z" fill="#28643E" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="17" cy="16" r="5" fill="#F6D155"/>
      </svg>
    `;

    el.appendChild(labelChip);
    el.appendChild(svgWrap);

    destinationMarkerRef.current = new Marker({
      element: el,
      anchor: 'bottom',
    })
      .setLngLat([routeDestination.lng, routeDestination.lat])
      .addTo(map);

    return () => {
      destinationMarkerRef.current?.remove();
      destinationMarkerRef.current = null;
    };
  }, [routeDestination, mapReady]);

  // Render searched area pin + 650m highlight circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    suburbMarkerRef.current?.remove();
    suburbMarkerRef.current = null;

    if (mapReady) {
      const areaSource = map.getSource('searched-area') as GeoJSONSource | undefined;
      if (areaSource) {
        areaSource.setData(
          searchedSuburbPin
            ? createCirclePolygon(searchedSuburbPin.lat, searchedSuburbPin.lng, 650)
            : EMPTY_FEATURE_COLLECTION
        );
      }
    }

    if (!searchedSuburbPin) return;

    const el = document.createElement('div');
    el.className = 'cleancommons-pin';
    el.style.display = 'flex';
    el.style.flexDirection = 'column';
    el.style.alignItems = 'center';
    el.style.zIndex = '18';

    const labelChip = document.createElement('div');
    labelChip.style.backgroundColor = 'rgba(255, 255, 255, 0.96)';
    labelChip.style.border = '1px solid #C8D7B2';
    labelChip.style.color = '#111512';
    labelChip.style.fontFamily = "'DM Sans', sans-serif";
    labelChip.style.fontSize = '11px';
    labelChip.style.fontWeight = '600';
    labelChip.style.padding = '3px 9px';
    labelChip.style.borderRadius = '9999px';
    labelChip.style.marginBottom = '4px';
    labelChip.style.boxShadow = '0 4px 10px rgba(17, 21, 18, 0.14)';
    labelChip.style.whiteSpace = 'nowrap';
    labelChip.textContent = searchedSuburbPin.label;

    const svgWrap = document.createElement('div');
    svgWrap.innerHTML = `
      <svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M17 40C17 40 30 26.2 30 16C30 8.8203 24.1797 3 17 3C9.8203 3 4 8.8203 4 16C4 26.2 17 40 17 40Z" fill="#D96D20" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="17" cy="16" r="5" fill="#FFFFFF"/>
      </svg>
    `;

    el.appendChild(labelChip);
    el.appendChild(svgWrap);

    suburbMarkerRef.current = new Marker({
      element: el,
      anchor: 'bottom',
    })
      .setLngLat([searchedSuburbPin.lng, searchedSuburbPin.lat])
      .addTo(map);
  }, [searchedSuburbPin, mapReady]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [dropdownOpen]);

  useEffect(() => {
    const q = suburbInput.trim();
    if (q.length < 2) {
      setSuburbSuggestions([]);
      setSearchingSuburb(false);
      return;
    }

    const qLower = q.toLowerCase();
    const localMatches: SearchedSuburbPin[] = [];
    const seenLabels = new Set<string>();
    for (const s of spots) {
      const hay = `${s.neighborhood} ${s.address} ${s.title}`.toLowerCase();
      if (hay.includes(qLower) && !seenLabels.has(s.neighborhood.toLowerCase())) {
        seenLabels.add(s.neighborhood.toLowerCase());
        localMatches.push({
          lat: s.lat,
          lng: s.lng,
          label: s.neighborhood,
          displayName: `${s.neighborhood} — ${s.title}`,
        });
      }
    }
    setSuburbSuggestions(localMatches.slice(0, 4));

    let cancelled = false;
    setSearchingSuburb(true);
    const timer = window.setTimeout(async () => {
      try {
        const remote: GeocodeResult[] = await api.searchAddress(q);
        if (cancelled) return;
        const remotePins: SearchedSuburbPin[] = remote.map((r) => ({
          lat: r.lat,
          lng: r.lng,
          label: r.neighborhood && r.neighborhood !== 'Local Area' ? r.neighborhood : q,
          displayName: r.displayName,
        }));
        const merged = [...localMatches];
        for (const pin of remotePins) {
          if (
            !merged.some(
              (m) =>
                Math.abs(m.lat - pin.lat) < 0.005 && Math.abs(m.lng - pin.lng) < 0.005
            )
          ) {
            merged.push(pin);
          }
        }
        setSuburbSuggestions(merged.slice(0, 6));
      } catch {
        // Keep local matches
      } finally {
        if (!cancelled) setSearchingSuburb(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [suburbInput, spots]);

  // Smooth camera focus when selecting a spot, city filter, or user location
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.flyTo({
      center: [focusTarget.lng, focusTarget.lat],
      zoom: focusTarget.zoom ?? 15,
      duration: 750,
    });
  }, [focusTarget]);

  const handleSelectSuburbPin = (pin: SearchedSuburbPin) => {
    setSuburbInput(pin.label);
    setDropdownOpen(false);
    onLocateSuburb?.(pin);
    mapRef.current?.flyTo({
      center: [pin.lng, pin.lat],
      zoom: 14.5,
      duration: 750,
    });
  };

  const handleSubmitSuburbSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = suburbInput.trim();
    if (q.length < 2) return;

    if (suburbSuggestions.length > 0) {
      handleSelectSuburbPin(suburbSuggestions[0]);
      return;
    }

    setSearchingSuburb(true);
    try {
      const results = await api.searchAddress(q);
      if (results.length > 0) {
        const first = results[0];
        handleSelectSuburbPin({
          lat: first.lat,
          lng: first.lng,
          label: first.neighborhood && first.neighborhood !== 'Local Area' ? first.neighborhood : q,
          displayName: first.displayName,
        });
      }
    } finally {
      setSearchingSuburb(false);
    }
  };

  const handleFitAllSpots = () => {
    const map = mapRef.current;
    if (!map) return;

    const coords: [number, number][] = [];
    if (pinLayer === 'all' || pinLayer === 'spots') {
      spots.forEach((s) => coords.push([s.lng, s.lat]));
    }
    if (pinLayer === 'all' || pinLayer === 'jobs') {
      events.forEach((ev) => coords.push([ev.lng, ev.lat]));
    }
    if (pinLayer === 'all' || pinLayer === 'recycle') {
      companies.forEach((c) => coords.push([c.lng, c.lat]));
      listings.forEach((l) => coords.push([l.lng, l.lat]));
    }

    if (coords.length === 0) return;

    if (coords.length === 1) {
      map.flyTo({
        center: coords[0],
        zoom: 15,
        duration: 700,
      });
      return;
    }

    const bounds = new LngLatBounds();
    coords.forEach((c) => bounds.extend(c));
    map.fitBounds(bounds, {
      padding: 56,
      maxZoom: 15,
    });
  };

  const cycleTileMode = () => {
    setTileMode((prev) =>
      prev === 'street' ? 'osm' : prev === 'osm' ? 'topo' : 'street'
    );
  };

  const tileLabel =
    tileMode === 'street'
      ? 'Street Map'
      : tileMode === 'osm'
      ? 'OpenStreetMap'
      : 'Satellite';

  return (
    <div className="relative flex-1 w-full h-full min-h-[320px] bg-[#f8f4f0] overflow-hidden">
      <div ref={containerRef} className="w-full h-full min-h-[320px]" />

      {webglUnavailable && (
        <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#F4F8EE] text-center z-10">
          <div className="max-w-sm bg-white border border-[#DCE7CE] rounded-2xl p-5 shadow-sm">
            <p className="text-sm font-semibold text-[#111512]">
              Interactive Map Unavailable
            </p>
            <p className="text-xs text-[#5E6B5C] mt-1">
              Hardware graphics (WebGL) is disabled in this browser context. Use the list panel to view spot details.
            </p>
          </div>
        </div>
      )}

      {/* Top map overlay: Area Search (left) + Perspective & Layer Controls (right) */}
      <div className="absolute top-3 inset-x-3 sm:top-4 sm:inset-x-4 z-20 flex flex-col md:flex-row md:items-start md:justify-between gap-2 pointer-events-none">
        {/* Area search bar */}
        <div ref={searchBoxRef} className="relative w-full sm:w-80 pointer-events-auto">
          <form
            onSubmit={handleSubmitSuburbSearch}
            className="flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 bg-white border border-[#C8D7B2] rounded-full shadow-sm overflow-hidden focus-within:border-[#28643E] transition-colors"
          >
            <Search
              className="w-3.5 h-3.5 text-[#5E6B5C] shrink-0 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={suburbInput}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                const val = e.target.value;
                setSuburbInput(val);
                setDropdownOpen(true);
                if (!val.trim() && searchedSuburbPin) {
                  onLocateSuburb?.(null);
                }
              }}
              placeholder="Search any city, suburb, or area..."
              aria-label="Search any city, suburb, or area on map"
              className="flex-1 min-w-0 text-xs text-[#111512] placeholder:text-[#8E9B87] bg-transparent focus:outline-none"
            />
            {(suburbInput || searchedSuburbPin) && (
              <button
                type="button"
                onClick={() => {
                  setSuburbInput('');
                  setSuburbSuggestions([]);
                  setDropdownOpen(false);
                  onLocateSuburb?.(null);
                }}
                aria-label="Clear location search"
                className="p-0.5 text-[#5E6B5C] hover:text-[#111512] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="submit"
              disabled={searchingSuburb || suburbInput.trim().length < 2}
              className="px-2.5 py-1 text-[11px] font-semibold bg-[#111512] hover:bg-[#232A25] disabled:opacity-45 text-white rounded-full cursor-pointer shrink-0 transition-colors"
            >
              {searchingSuburb ? '...' : 'Go'}
            </button>
          </form>

          {dropdownOpen && suburbInput.trim().length >= 2 && (
            <div className="mt-1.5 bg-white border border-[#DCE7CE] rounded-2xl shadow-lg overflow-hidden max-h-56 overflow-y-auto divide-y divide-[#E6EEDF]">
              {suburbSuggestions.length === 0 ? (
                <div className="px-3.5 py-2.5 text-xs text-[#5E6B5C]">
                  {searchingSuburb
                    ? 'Searching locations worldwide...'
                    : 'No matching location found — press Go to retry'}
                </div>
              ) : (
                suburbSuggestions.map((item, idx) => (
                  <button
                    key={`${item.lat}-${item.lng}-${idx}`}
                    type="button"
                    onClick={() => handleSelectSuburbPin(item)}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#F4F8EE] transition-colors flex items-start gap-2 cursor-pointer"
                  >
                    <MapPin
                      className="w-3.5 h-3.5 text-[#D96D20] mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111512] truncate">{item.label}</p>
                      <p className="text-[11px] text-[#5E6B5C] truncate">{item.displayName}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {searchedSuburbPin && !dropdownOpen && (
            <div className="mt-1.5 bg-white/95 backdrop-blur-xs border border-[#C8D7B2] rounded-2xl shadow-sm px-3.5 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#111512] truncate">
                  {searchedSuburbPin.label}
                </p>
                <p className="text-[11px] text-[#5E6B5C] truncate">
                  {searchedSuburbPin.displayName}
                </p>
              </div>
              {onReportAtSearchedSuburb && (
                <button
                  type="button"
                  onClick={() => onReportAtSearchedSuburb(searchedSuburbPin)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#111512] hover:bg-[#232A25] rounded-full shrink-0 cursor-pointer"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Report Here</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Map layer, locate & fit controls */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 pointer-events-auto self-end md:self-auto max-w-full">
          <div className="relative inline-flex items-center shrink-0">
            <select
              value={pinLayer}
              onChange={(e) => setPinLayer(e.target.value as MapPinLayer)}
              aria-label="Filter map pins"
              className="appearance-none h-8 sm:h-9 pl-3 pr-7 text-[11px] sm:text-xs font-semibold bg-white hover:bg-[#F4F8EE] border border-[#DCE7CE] rounded-full shadow-sm text-[#111512] focus:outline-none focus:border-[#28643E] cursor-pointer transition-colors"
            >
              <option value="all">All Pins</option>
              <option value="jobs">Jobs</option>
              <option value="spots">Spots</option>
              <option value="recycle">Recycle</option>
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-[#5E6B5C] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={cycleTileMode}
            className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-[#F4F8EE] text-[#111512] border border-[#DCE7CE] rounded-full shadow-sm text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Switch map layer"
          >
            <Layers className="w-3.5 h-3.5 text-[#5E6B5C]" aria-hidden="true" />
            <span>{tileLabel}</span>
          </button>

          <button
            type="button"
            onClick={onLocateUser}
            className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-[#F4F8EE] text-[#111512] border border-[#DCE7CE] rounded-full shadow-sm text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Use my current location"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#28643E]" aria-hidden="true" />
            <span className="hidden sm:inline">My Location</span>
          </button>

          <button
            type="button"
            onClick={handleFitAllSpots}
            className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-[#F4F8EE] text-[#111512] border border-[#DCE7CE] rounded-full shadow-sm text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Fit all pins in view"
            aria-label="Fit all pins in view"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#5E6B5C]" aria-hidden="true" />
            <span className="hidden sm:inline">Fit Pins</span>
          </button>
        </div>
      </div>

      {/* Compact legend at bottom left */}
      <div className="absolute bottom-4 left-4 z-20 bg-white/95 backdrop-blur-sm border border-[#DCE7CE] rounded-full px-4 py-2 shadow-sm hidden sm:flex items-center gap-4 text-xs text-[#111512]">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8] inline-block" aria-hidden="true" />
          Jobs
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D96D20] inline-block" aria-hidden="true" />
          High Priority
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C69224] inline-block" aria-hidden="true" />
          Needs Cleanup
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#28643E] inline-block" aria-hidden="true" />
          Cleaned
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-full bg-[#F6D155] border-2 border-[#1F5132] inline-block"
            aria-hidden="true"
          />
          Recycle
        </span>
      </div>

      {/* Interactive Pick Location Banner */}
      {pickLocationMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-[#111512] text-white px-5 py-2.5 rounded-full shadow-lg flex items-center gap-4 text-sm max-w-[92vw]">
          <span className="font-medium truncate">
            Click anywhere on the map to place the cleanup pin
          </span>
          <button
            type="button"
            onClick={onCancelPickMode}
            className="flex items-center gap-1 text-xs font-semibold text-[#F6D155] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Cancel</span>
          </button>
        </div>
      )}
    </div>
  );
}
