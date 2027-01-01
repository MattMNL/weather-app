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
  { id: 2761369, name: 'Vienna', countryCode: 'at' },
  { id: 2510911, name: 'Seville', countryCode: 'es' },
  { id: 3169070, name: 'Rome', countryCode: 'it' },
  { id: 5128581, name: 'New York', countryCode: 'us' },
];

export const DEFAULT_CITY = CITIES[0];
