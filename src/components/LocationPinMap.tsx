import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap, Marker, NavigationControl } from 'maplibre-gl';
import type { MapMouseEvent } from 'maplibre-gl';
import { MapPin } from 'lucide-react';
import {
  FALLBACK_RASTER_STYLE,
  LIBERTY_STYLE_URL,
  ensureMapLibreWorker,
  supportsWebGL,
} from '../utils/mapConfig';

ensureMapLibreWorker();

interface LocationPinMapProps {
  lat: number;
  lng: number;
  hasPin: boolean;
  initialZoom?: number;
  pinZoom?: number;
  onPinChange: (lat: number, lng: number) => void;
  onCenterChange?: (lat: number, lng: number) => void;
}

export function LocationPinMap({
  lat,
  lng,
  hasPin,
  initialZoom = 4,
  pinZoom = 16,
  onPinChange,
  onCenterChange,
}: LocationPinMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onPinChangeRef = useRef(onPinChange);
  const onCenterChangeRef = useRef(onCenterChange);
  const [webglReady] = useState(() => supportsWebGL());
  const [mapReady, setMapReady] = useState(false);

  onPinChangeRef.current = onPinChange;
  onCenterChangeRef.current = onCenterChange;

  useEffect(() => {
    if (!webglReady || !containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: LIBERTY_STYLE_URL,
      center: [lng, lat],
      zoom: hasPin ? pinZoom : initialZoom,
      attributionControl: false,
    });

    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');

    map.on('error', () => {
      if (map.getStyle()?.name !== 'fallback') {
        try {
          map.setStyle(FALLBACK_RASTER_STYLE);
        } catch {
          // Ignore fallback errors
        }
      }
    });

    map.on('load', () => {
      setMapReady(true);
    });

    map.on('moveend', () => {
      const center = map.getCenter();
      onCenterChangeRef.current?.(
        Number(center.lat.toFixed(6)),
        Number(center.lng.toFixed(6))
      );
    });

    map.on('click', (e: MapMouseEvent) => {
      const nextLat = Number(e.lngLat.lat.toFixed(6));
      const nextLng = Number(e.lngLat.lng.toFixed(6));
      onPinChangeRef.current(nextLat, nextLng);
    });

    mapRef.current = map;

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [webglReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!hasPin) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    if (!markerRef.current) {
      const marker = new Marker({ color: '#28643E', draggable: true })
        .setLngLat([lng, lat])
        .addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLngLat();
        onPinChangeRef.current(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6))
        );
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat([lng, lat]);
    }

    const currentCenter = map.getCenter();
    const distance =
      Math.abs(currentCenter.lat - lat) + Math.abs(currentCenter.lng - lng);
    if (distance > 0.0001 || map.getZoom() < pinZoom - 1) {
      map.flyTo({
        center: [lng, lat],
        zoom: Math.max(map.getZoom(), pinZoom),
        duration: 550,
      });
    }
  }, [lat, lng, hasPin, pinZoom, mapReady]);

  if (!webglReady) {
    return (
      <div className="h-48 rounded-2xl border border-[#DCE7CE] bg-[#F4F8EE] p-4 flex flex-col items-center justify-center text-center gap-2">
        <MapPin className="w-5 h-5 text-[#28643E]" aria-hidden="true" />
        <p className="text-xs font-medium text-[#111512]">
          {hasPin
            ? `Pinned at ${lat.toFixed(4)}, ${lng.toFixed(4)}`
            : 'Search your address or use your current location above to set coordinates.'}
        </p>
        <button
          type="button"
          onClick={() => onPinChange(lat, lng)}
          className="min-h-11 px-4 py-2 text-xs font-semibold text-[#111512] bg-white border border-[#C8D7B2] rounded-full hover:bg-[#EAF3DD] cursor-pointer"
        >
          Confirm coordinates
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-52 sm:h-56 w-full rounded-2xl border border-[#DCE7CE] overflow-hidden bg-[#F4F8EE]">
      <div
        ref={containerRef}
        className="w-full h-full cursor-crosshair"
        aria-label="Interactive business location pin map"
      />
      <div className="pointer-events-none absolute left-2.5 bottom-2.5 px-2.5 py-1 rounded-lg bg-white/95 border border-[#DCE7CE] text-[11px] font-medium text-[#111512] shadow-xs">
        {hasPin ? 'Tap map or drag pin to adjust' : 'Tap anywhere on map to drop pin'}
      </div>
    </div>
  );
}
