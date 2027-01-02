/**
 * The key committed on purpose: a browser app ships its key in the bundle anyway. Never commit a
 * new one; pass it at build time instead (see `OWM_API_KEY`).
 */
export const COMMITTED_API_KEY = '3d8b309701a13f65b660fa2c64cdc517';

/**
 * Optional key override, replaced by the builder and never committed:
 * `ng build --define "OWM_API_KEY='<key>'"` (also `ng serve`). The inner quotes matter: without
 * them the value isn't a string and the committed key is used.
 */
declare const OWM_API_KEY: unknown;

/** The build-time key when one was given, otherwise the committed key. */
export function resolveApiKey(override: unknown): string {
  return typeof override === 'string' && override.trim() ? override.trim() : COMMITTED_API_KEY;
}

/** OpenWeatherMap API settings. */
export const OWM_CONFIG = {
  apiUrl: 'https://api.openweathermap.org/data/2.5',
  /** The geocoding API, which sits outside `/data/2.5` and has its own quota. */
  geoApiUrl: 'https://api.openweathermap.org/geo/1.0',
  apiKey: resolveApiKey(typeof OWM_API_KEY === 'undefined' ? undefined : OWM_API_KEY),
  units: 'metric',
} as const;
