export interface City {
  /** OpenWeatherMap city id. */
  id: number;
  name: string;
  /** Picks the background photo. */
  countryCode: string;
}

export const CITIES: readonly City[] = [
  { id: 2643743, name: 'London', countryCode: 'gb' },
  { id: 2759794, name: 'Amsterdam', countryCode: 'nl' },
  { id: 6455259, name: 'Paris', countryCode: 'fr' },
  { id: 2950159, name: 'Berlin', countryCode: 'de' },
  { id: 2673730, name: 'Stockholm', countryCode: 'se' },
];

export const DEFAULT_CITY = CITIES[0];
