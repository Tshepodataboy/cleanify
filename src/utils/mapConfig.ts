import { setWorkerUrl } from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import maplibreWorkerCode from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw';

let workerConfigured = false;

export function ensureMapLibreWorker(): void {
  if (workerConfigured) return;
  workerConfigured = true;

  let resolvedWorkerUrl = '/maplibre-gl-worker.mjs';
  if (typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
    try {
      const cleanWorkerSource = maplibreWorkerCode.replace(/\n?\/\/# sourceMappingURL=.*$/, '');
      resolvedWorkerUrl = URL.createObjectURL(
        new Blob([cleanWorkerSource], { type: 'text/javascript' })
      );
    } catch {
      resolvedWorkerUrl = '/maplibre-gl-worker.mjs';
    }
  }
  setWorkerUrl(resolvedWorkerUrl);
}

ensureMapLibreWorker();

export const LIBERTY_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export const FALLBACK_RASTER_STYLE: StyleSpecification = {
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

export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
