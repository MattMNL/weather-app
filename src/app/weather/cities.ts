/**
 * Somewhere the app can show weather for. The nine preset cities have an OpenWeatherMap city id;
 * searched places come from the geocoding endpoint and only have coordinates.
 */
export interface Place {
  name: string;
  /** Picks the background photo. Lowercase ISO country code, for searched places too. */
  countryCode: string;
  /** OpenWeatherMap city id. Only the preset cities have one. */
  id?: number;
  /** Coordinates, for places without a city id. */
  lat?: number;
  lon?: number;
}

export interface City extends Place {
  /** OpenWeatherMap city id. */
  id: number;
}

export const CITIES: readonly City[] = [
  { id: 2643743, name: 'London', countryCode: 'gb' },
  { id: 2759794, name: 'Amsterdam', countryCode: 'nl' },
  { id: 6455259, name: 'Paris', countryCode: 'fr' },
  { id: 2950159, name: 'Berlin', countryCode: 'de' },
  { id: 2673730, name: 'Stockholm', countryCode: 'se' },
  { id: 2761369, name: 'Vienna', countryCode: 'at' },
  { id: 2510911, name: 'Seville', countryCode: 'es' },
  { id: 3169070, name: 'Rome', countryCode: 'it' },
  { id: 5128581, name: 'New York', countryCode: 'us' },
];

export const DEFAULT_CITY = CITIES[0];
