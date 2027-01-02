import { HttpResourceRef } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { CITIES, City, DEFAULT_CITY, Place } from './cities';
import { describeLoadError } from './load-error';
import { WeatherApi } from './weather-api';
import {
  CurrentWeather,
  Forecast,
  ForecastEntry,
  GeoLocation,
  UnsplashPhotoSearch,
} from './weather-models';

export type LoadStatus = 'loading' | 'error' | 'ready';

/** How many 3-hourly forecast entries the app shows. */
export const FORECAST_LIMIT = 5;

/** Shortest query that triggers a search: single letters match too much to be worth a call. */
export const MIN_SEARCH_LENGTH = 2;

/** Cache key for a place: its city id when it has one, otherwise its coordinates. */
function placeKey(place: Place): string {
  return place.id !== undefined ? `${place.id}` : `${place.lat},${place.lon}`;
}

function valueOf<T>(resource: HttpResourceRef<T | undefined> | undefined): T | undefined {
  return resource?.hasValue() ? resource.value() : undefined;
}

/**
 * App state: current weather for every city (loaded on start), the selected place, and each
 * place's forecast (loaded the first time it's selected, then kept for the session). The search
 * bar's state lives here too: the geocoding request for the current query, and the searched
 * place once one is picked.
 */
@Service()
export class WeatherStore {
  private readonly api = inject(WeatherApi);

  readonly cities = CITIES;

  // Keyed by placeKey: the nine preset cities up front, searched places as they're selected.
  // Plain map, not a signal: `status` and `loadError` only watch the preset keys below.
  private readonly current = new Map(
    CITIES.map((city) => [placeKey(city), this.api.currentWeather(city)] as const),
  );
  private readonly forecasts = signal<ReadonlyMap<string, HttpResourceRef<Forecast | undefined>>>(
    new Map(),
  );
  private readonly selected = signal<Place>(DEFAULT_CITY);

  readonly selectedCity = this.selected.asReadonly();

  /** The preset cities' keys, so `status` and `loadError` ignore searched places. */
  private readonly presetKeys = CITIES.map(placeKey);

  /** `loading` until every city's current weather is in; `error` as soon as one request fails. */
  readonly status = computed<LoadStatus>(() => {
    const resources = this.presetKeys.map((key) => this.current.get(key)!);
    if (resources.some((resource) => resource.status() === 'error')) return 'error';
    return resources.every((resource) => resource.hasValue()) ? 'ready' : 'loading';
  });

  /** Why loading failed, or null. */
  readonly loadError = computed(() => {
    const failed = this.presetKeys
      .map((key) => this.current.get(key)!)
      .find((resource) => resource.status() === 'error');
    return failed ? describeLoadError(failed.error()) : null;
  });

  readonly selectedWeather = computed(() => valueOf(this.current.get(placeKey(this.selected()))));

  /**
   * The selected city's offset from UTC in seconds, which is what the clock shows the time in.
   * 0 (UTC) until the city's weather is in; the header only shows once every city's is.
   */
  readonly utcOffsetSeconds = computed(() => this.selectedWeather()?.timezone ?? 0);

  /** The selected city's next forecast entries, or undefined while they load (or failed to). */
  readonly selectedForecast = computed<ForecastEntry[] | undefined>(() => {
    const resource = this.forecasts().get(placeKey(this.selected()));
    return valueOf(resource)?.list.slice(0, FORECAST_LIMIT);
  });

  /** Whether the selected city's forecast is still loading, failed, or is in. */
  readonly selectedForecastStatus = computed<LoadStatus>(() => {
    const resource = this.forecasts().get(placeKey(this.selected()));
    if (resource?.status() === 'error') return 'error';
    return resource?.hasValue() ? 'ready' : 'loading';
  });

  // Search. `searchRef` holds the geocoding request for the current query, or undefined when
  // there's no (active) query.
  private readonly searchRef = signal<HttpResourceRef<GeoLocation[] | undefined> | undefined>(
    undefined,
  );

  readonly searchResults = computed<GeoLocation[]>(() => valueOf(this.searchRef()) ?? []);

  /** `idle` until the first search, then the geocoding request's status. */
  readonly searchStatus = computed<LoadStatus | 'idle'>(() => {
    const resource = this.searchRef();
    if (!resource) return 'idle';
    if (resource.status() === 'error') return 'error';
    return resource.hasValue() ? 'ready' : 'loading';
  });

  /** Why the search failed, or null. */
  readonly searchError = computed(() => {
    const resource = this.searchRef();
    return resource?.status() === 'error' ? describeLoadError(resource.error()) : null;
  });

  // Background photo. `photoRef` holds the Unsplash request for the searched place's photo, or
  // undefined when no photo applies: preset cities use their bundled photo, and a build without
  // an access key can't fetch one.
  private readonly photoRef = signal<HttpResourceRef<UnsplashPhotoSearch | undefined> | undefined>(
    undefined,
  );

  /** The first photo Unsplash returned, or undefined while loading, on failure or with no hits. */
  private readonly firstPhoto = computed(() => {
    const resource = this.photoRef();
    return resource?.hasValue() ? resource.value()?.results[0] : undefined;
  });

  /**
   * The searched place's background photo URL, or undefined. The template puts it inline over the
   * country photo; undefined means the bundled photo (or the dark background) shows instead.
   */
  readonly backgroundUrl = computed(() => this.firstPhoto()?.urls.regular);

  /** The photographer to credit for that photo, or undefined when no photo is up. */
  readonly backgroundCredit = computed(() => {
    const photo = this.firstPhoto();
    return photo ? { name: photo.user.name, url: photo.user.links.html } : undefined;
  });

  constructor() {
    this.loadForecast(DEFAULT_CITY);
  }

  currentWeather(city: City): CurrentWeather | undefined {
    return valueOf(this.current.get(placeKey(city)));
  }

  /** Selects any place, preset or searched, and loads its weather and forecast if needed. */
  select(place: Place): void {
    this.selected.set(place);
    this.photoRef.set(undefined);
    this.loadCurrent(place);
    this.loadForecast(place);
  }

  /** Selects a search result, turning its coordinates into a place the rest of the app knows. */
  selectLocation(location: GeoLocation): void {
    this.select({
      name: location.name,
      countryCode: location.country.toLowerCase(),
      lat: location.lat,
      lon: location.lon,
    });
    this.photoRef.set(this.api.photo(location.name));
  }

  /** Starts a geocoding request for `query`, or clears the results when it's too short. */
  search(query: string): void {
    const trimmed = query.trim();
    if (trimmed.length < MIN_SEARCH_LENGTH) {
      this.searchRef.set(undefined);
      return;
    }
    this.searchRef.set(this.api.searchLocations(trimmed));
  }

  private loadCurrent(place: Place): void {
    const key = placeKey(place);
    if (this.current.has(key)) return;
    this.current.set(key, this.api.currentWeather(place));
  }

  private loadForecast(place: Place): void {
    const key = placeKey(place);
    if (this.forecasts().has(key)) return;
    const resource = this.api.forecast(place);
    this.forecasts.update((forecasts) => new Map(forecasts).set(key, resource));
  }
}
