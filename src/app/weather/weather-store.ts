import { HttpResourceRef } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { CITIES, City, DEFAULT_CITY } from './cities';
import { describeLoadError } from './load-error';
import { WeatherApi } from './weather-api';
import { CurrentWeather, Forecast, ForecastEntry } from './weather-models';

export type LoadStatus = 'loading' | 'error' | 'ready';

/** How many 3-hourly forecast entries the app shows. */
export const FORECAST_LIMIT = 5;

/**
 * App state: current weather for every city (loaded on start), the selected city, and each
 * city's forecast (loaded the first time the city is selected, then kept for the session).
 */
@Service()
export class WeatherStore {
  private readonly api = inject(WeatherApi);

  readonly cities = CITIES;

  private readonly current = new Map(
    CITIES.map((city) => [city.id, this.api.currentWeather(city.id)] as const),
  );
  private readonly forecasts = signal<ReadonlyMap<number, HttpResourceRef<Forecast | undefined>>>(
    new Map(),
  );
  private readonly selected = signal<City>(DEFAULT_CITY);

  readonly selectedCity = this.selected.asReadonly();

  /** `loading` until every city's current weather is in; `error` as soon as one request fails. */
  readonly status = computed<LoadStatus>(() => {
    const resources = [...this.current.values()];
    if (resources.some((resource) => resource.status() === 'error')) return 'error';
    return resources.every((resource) => resource.hasValue()) ? 'ready' : 'loading';
  });

  /** Why loading failed, or null. */
  readonly loadError = computed(() => {
    const failed = [...this.current.values()].find((resource) => resource.status() === 'error');
    return failed ? describeLoadError(failed.error()) : null;
  });

  readonly selectedWeather = computed(() => this.currentWeather(this.selected()));

  /**
   * The selected city's offset from UTC in seconds, which is what the clock shows the time in.
   * 0 (UTC) until the city's weather is in; the header only shows once every city's is.
   */
  readonly utcOffsetSeconds = computed(() => this.selectedWeather()?.timezone ?? 0);

  /** The selected city's next forecast entries, or undefined while they load (or failed to). */
  readonly selectedForecast = computed<ForecastEntry[] | undefined>(() => {
    const resource = this.forecasts().get(this.selected().id);
    return resource?.hasValue() ? resource.value()?.list.slice(0, FORECAST_LIMIT) : undefined;
  });

  /** Whether the selected city's forecast is still loading, failed, or is in. */
  readonly selectedForecastStatus = computed<LoadStatus>(() => {
    const resource = this.forecasts().get(this.selected().id);
    if (resource?.status() === 'error') return 'error';
    return resource?.hasValue() ? 'ready' : 'loading';
  });

  constructor() {
    this.loadForecast(DEFAULT_CITY);
  }

  currentWeather(city: City): CurrentWeather | undefined {
    const resource = this.current.get(city.id);
    return resource?.hasValue() ? resource.value() : undefined;
  }

  select(city: City): void {
    this.selected.set(city);
    this.loadForecast(city);
  }

  private loadForecast(city: City): void {
    if (this.forecasts().has(city.id)) return;
    const resource = this.api.forecast(city.id);
    this.forecasts.update((forecasts) => new Map(forecasts).set(city.id, resource));
  }
}
