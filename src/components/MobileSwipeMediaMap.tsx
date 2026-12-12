import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { Camera, Maximize2, MapPin, Minus, Plus } from 'lucide-react';
import {
  FALLBACK_RASTER_STYLE,
  LIBERTY_STYLE_URL,
  ensureMapLibreWorker,
  supportsWebGL,
} from '../utils/mapConfig';

ensureMapLibreWorker();

export type MobilePreviewPinKind = 'spot' | 'job' | 'company' | 'listing';

interface MobileSwipeMediaMapProps {
  lat: number;
  lng: number;
  title: string;
  pinKind: MobilePreviewPinKind;
  spotPinColor?: string;
  onOpenFullMap?: () => void;
  children: ReactNode;
}

function buildPinElement(kind: MobilePreviewPinKind, spotPinColor?: string): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'cleancommons-pin';
  wrapper.style.width = '34px';
  wrapper.style.height = '42px';

  if (kind === 'company') {
    wrapper.innerHTML = `
      <svg width="34" height="42" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 38C16 38 28 24.8 28 15C28 8.37258 22.6274 3 16 3C9.37258 3 4 8.37258 4 15C4 24.8 16 38 16 38Z" fill="#1F5132" stroke="#F6D155" stroke-width="2.4"/>
        <circle cx="16" cy="15" r="5" fill="#F6D155"/>
      </svg>
    `;
    return wrapper;
  }

  if (kind === 'listing') {
    wrapper.innerHTML = `
      <svg width="34" height="42" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 38C16 38 28 24.8 28 15C28 8.37258 22.6274 3 16 3C9.37258 3 4 8.37258 4 15C4 24.8 16 38 16 38Z" fill="#4E8C56" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle cx="16" cy="15" r="4.8" fill="#EAF3DD"/>
      </svg>
    `;
    return wrapper;
  }

  if (kind === 'job') {
    wrapper.innerHTML = `
      <svg width="34" height="42" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 38C16 38 28 24.8 28 15C28 8.37258 22.6274 3 16 3C9.37258 3 4 8.37258 4 15C4 24.8 16 38 16 38Z" fill="#1D4ED8" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle cx="16" cy="15" r="4.8" fill="#FFFFFF"/>
      </svg>
    `;
    return wrapper;
  }

  const fill = spotPinColor || '#D96D20';
  wrapper.innerHTML = `
    <svg width="34" height="42" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 38C16 38 28 24.8 28 15C28 8.37258 22.6274 3 16 3C9.37258 3 4 8.37258 4 15C4 24.8 16 38 16 38Z" fill="${fill}" stroke="#FFFFFF" stroke-width="2.2"/>
      <circle cx="16" cy="15" r="4.8" fill="#FFFFFF"/>
    </svg>
  `;
  return wrapper;
}

function getOsmTileUrl(lat: number, lng: number, zoom = 15): string {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return `https://a.tile.openstreetmap.fr/hot/${zoom}/${x}/${y}.png`;
}

export function MobileSwipeMediaMap({
  lat,
  lng,
  title,
  pinKind,
  spotPinColor,
  onOpenFullMap,
  children,
}: MobileSwipeMediaMapProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const styleLoadedRef = useRef(false);
  const fallbackAppliedRef = useRef(false);

  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [activeSlide, setActiveSlide] = useState<0 | 1>(0);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Track mobile (< lg) viewport so desktop never mounts a secondary WebGL map
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsMobileViewport(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, []);

  // Reset back to the photo slide when viewing a different item
  useEffect(() => {
    setActiveSlide(0);
    if (scrollerRef.current) {
      scrollerRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [lat, lng, title]);

  // Mount MapLibre GL preview map only on mobile (< lg)
  useEffect(() => {
    if (!isMobileViewport || !mapContainerRef.current || mapRef.current) return;

    if (!supportsWebGL()) {
      setWebglUnavailable(true);
      return;
    }

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: mapContainerRef.current,
        style: LIBERTY_STYLE_URL,
        center: [lng, lat],
        zoom: 15.2,
        minZoom: 3,
        maxZoom: 18,
        interactive: false,
        attributionControl: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    styleLoadedRef.current = false;
    fallbackAppliedRef.current = false;

    map.on('style.load', () => {
      styleLoadedRef.current = true;
      map.resize();
    });

    map.on('error', (err: object) => {
      const e = err as { sourceId?: string };
      const isCoreStyleFailure = !e.sourceId && !styleLoadedRef.current;
      if (isCoreStyleFailure && !fallbackAppliedRef.current) {
        fallbackAppliedRef.current = true;
        map.setStyle(FALLBACK_RASTER_STYLE);
      }
    });

    const marker = new Marker({
      element: buildPinElement(pinKind, spotPinColor),
      anchor: 'bottom',
    })
      .setLngLat([lng, lat])
      .addTo(map);

    mapRef.current = map;
    markerRef.current = marker;

    const rafId = requestAnimationFrame(() => map.resize());
    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      marker.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [isMobileViewport]);

  // Sync coordinates or pin style if item changes while mounted
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.jumpTo({ center: [lng, lat], zoom: 15.2 });

    markerRef.current?.remove();
    markerRef.current = new Marker({
      element: buildPinElement(pinKind, spotPinColor),
      anchor: 'bottom',
    })
      .setLngLat([lng, lat])
      .addTo(map);
  }, [lat, lng, pinKind, spotPinColor]);

  // Ensure crisp tiles/canvas resize when sliding onto map
  useEffect(() => {
    if (activeSlide === 1) {
      mapRef.current?.resize();
    }
  }, [activeSlide]);

  const scrollToSlide = (idx: 0 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    setActiveSlide(idx);
    el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
  };

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const nextSlide: 0 | 1 = el.scrollLeft >= el.clientWidth * 0.5 ? 1 : 0;
    if (nextSlide !== activeSlide) {
      setActiveSlide(nextSlide);
    }
  };

  return (
    <>
      {/* Desktop (lg+): Plain Photo Only */}
      <div className="hidden lg:block aspect-4/3 w-full rounded-2xl overflow-hidden border border-[#DCE7CE] bg-[#F4F8EE]">
        {children}
      </div>

      {/* Mobile (< lg): Swipe Left from Photo to Same-Sized Map View */}
      <div className="lg:hidden aspect-4/3 w-full rounded-2xl overflow-hidden border border-[#DCE7CE] bg-[#F4F8EE] relative">
        <div
          ref={scrollerRef}
          onScroll={handleScroll}
          aria-label={`Swipe between photo and map view for ${title}`}
          className="w-full h-full flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar touch-pan-x touch-pan-y"
        >
          {/* Slide 1: Photo */}
          <div className="w-full h-full shrink-0 snap-center snap-always relative">
            {children}
          </div>

          {/* Slide 2: Live Map Preview (Same Size as Photo) */}
          <div className="w-full h-full shrink-0 snap-center snap-always relative bg-[#EBF2E2]">
            {webglUnavailable ? (
              <div className="w-full h-full relative pointer-events-none">
                <img
                  src={getOsmTileUrl(lat, lng, 15)}
                  alt={`Map location for ${title}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 flex items-center justify-center -translate-y-4">
                  <MapPin className="w-8 h-8 text-[#28643E] fill-[#28643E] stroke-white" />
                </div>
              </div>
            ) : (
              <div
                ref={mapContainerRef}
                aria-label={`Map view of ${title}`}
                className="w-full h-full pointer-events-none"
              />
            )}

            {/* Mini-Map Overlay Controls (don't block horizontal swipe back right) */}
            {onOpenFullMap && (
              <button
                type="button"
                onClick={onOpenFullMap}
                className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/95 hover:bg-white border border-[#DCE7CE] text-[11px] font-semibold text-[#111512] shadow-sm cursor-pointer"
              >
                <Maximize2 className="w-3 h-3 text-[#28643E]" aria-hidden="true" />
                <span>Full Map</span>
              </button>
            )}

            {!webglUnavailable && (
              <div className="absolute top-2.5 right-2.5 z-10 flex flex-col bg-white/95 border border-[#DCE7CE] rounded-full overflow-hidden shadow-sm">
                <button
                  type="button"
                  aria-label="Zoom in preview map"
                  onClick={() => mapRef.current?.zoomIn({ duration: 180 })}
                  className="w-7 h-7 flex items-center justify-center text-[#111512] hover:bg-[#F4F8EE] border-b border-[#EEF4E5] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom out preview map"
                  onClick={() => mapRef.current?.zoomOut({ duration: 180 })}
                  className="w-7 h-7 flex items-center justify-center text-[#111512] hover:bg-[#F4F8EE] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Floating Photo / Map Switcher Dots & Quick Toggle */}
        <div
          role="tablist"
          aria-label="Photo and Map toggle"
          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[#111512]/72 backdrop-blur-xs shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSlide === 0}
            onClick={() => scrollToSlide(0)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
              activeSlide === 0 ? 'bg-white text-[#111512]' : 'text-white/90 hover:text-white'
            }`}
          >
            <Camera className="w-3 h-3" aria-hidden="true" />
            <span>Photo</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSlide === 1}
            onClick={() => scrollToSlide(1)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
              activeSlide === 1 ? 'bg-white text-[#111512]' : 'text-white/90 hover:text-white'
            }`}
          >
            <MapPin className="w-3 h-3" aria-hidden="true" />
            <span>Map</span>
          </button>
        </div>
      </div>
    </>
  );
}
