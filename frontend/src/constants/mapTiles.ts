export const MAP_TILE_CONFIG = {
  cycling: {
    id: 'cycling',
    label: 'CyclOSM',
    url: 'https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://cyclosm.org/">CyclOSM</a>',
  },
  standard: {
    id: 'standard',
    label: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
} as const;

// Transparent overlay of signed cycle routes (EuroVelo, national, regional, local); no API key.
export const CYCLE_ROUTES_OVERLAY = {
  url: 'https://tile.waymarkedtrails.org/cycling/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://waymarkedtrails.org">waymarkedtrails.org</a> (CC-BY-SA)',
} as const;

// Transparent overlay of all cycle infrastructure (cycleways, lanes, rail-trails) — signed routes alone miss
// unsigned paths such as the Miechów narrow-gauge rail-trail.
export const CYCLE_PATHS_OVERLAY = {
  url: 'https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm-lite/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://cyclosm.org/">CyclOSM</a>',
} as const;

export type MapTileVariant = keyof typeof MAP_TILE_CONFIG;

export const DEFAULT_MAP_TILE_VARIANT: MapTileVariant = 'standard';
