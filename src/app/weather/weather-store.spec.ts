import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CITIES, City } from './cities';
import { OWM_CONFIG } from './owm-config';
import { currentWeatherFor, forecastOf } from './weather-fixtures';
import { FORECAST_LIMIT, WeatherStore } from './weather-store';

const [london, amsterdam, paris, berlin] = CITIES;
const HOUR = 3600;

describe('WeatherStore', () => {
  let store: WeatherStore;
  let http: HttpTestingController;
  // Not ApplicationRef.whenStable(): it waits for every open request, and these tests leave some
  // unanswered on purpose. Waiting one macrotask lets the answered ones reach the resources.
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  const weatherRequests = () => http.match((r) => r.url === `${OWM_CONFIG.apiUrl}/weather`);
  const forecastRequests = (city: City) =>
    http.match(
      (r) => r.url === `${OWM_CONFIG.apiUrl}/forecast` && r.params.get('id') === `${city.id}`,
    );
  const cityOf = (req: TestRequest) =>
    CITIES.find((c) => `${c.id}` === req.request.params.get('id'))!;
  const flushWeather = (req: TestRequest) => req.flush(currentWeatherFor(cityOf(req)));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(WeatherStore);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick(); // let the resources send their requests
  });

  describe('current weather', () => {
    it('loads every city with its own /weather call, never /group', () => {
      const ids = weatherRequests().map((req) => req.request.params.get('id'));
      expect(ids).toEqual(CITIES.map((city) => `${city.id}`));
      http.expectNone((r) => r.url.includes('/group'));
    });

    it('is loading until every city is in, then ready', async () => {
      const [first, ...rest] = weatherRequests();
      rest.forEach(flushWeather);
      await settle();
      expect(store.status()).toBe('loading');

      flushWeather(first);
      await settle();
      expect(store.status()).toBe('ready');
      expect(store.loadError()).toBeNull();
      expect(store.currentWeather(paris)?.name).toBe('Paris');
      expect(store.selectedWeather()?.name).toBe('London');
    });

    it("reports the selected city's offset from UTC, which the clock shows the time in", async () => {
      expect(store.utcOffsetSeconds()).toBe(0); // no weather in yet

      weatherRequests().forEach((req) =>
        req.flush(
          currentWeatherFor(cityOf(req), { timezone: cityOf(req) === paris ? -5 * HOUR : HOUR }),
        ),
      );
      await settle();

      expect(store.utcOffsetSeconds()).toBe(HOUR);

      store.select(paris);
      expect(store.utcOffsetSeconds()).toBe(-5 * HOUR);
    });

    it("fails with OWM's reason when one city fails", async () => {
      const [first, ...rest] = weatherRequests();
      rest.forEach(flushWeather);
      first.flush(
        { cod: 401, message: 'Invalid API key.' },
        { status: 401, statusText: 'Unauthorized' },
      );
      await settle();

      expect(store.status()).toBe('error');
      expect(store.loadError()).toBe('OpenWeatherMap returned 401: Invalid API key.');
    });

    it('fails with a connection message when there is no response', async () => {
      weatherRequests()[0].error(new ProgressEvent('error'));
      await settle();

      expect(store.status()).toBe('error');
      expect(store.loadError()).toBe(
        'OpenWeatherMap could not be reached. Check your internet connection.',
      );
    });
  });

  describe('forecast', () => {
    it("loads the default city's forecast and keeps the first entries", async () => {
      expect(store.selectedCity()).toBe(london);
      expect(store.selectedForecast()).toBeUndefined();
      expect(store.selectedForecastStatus()).toBe('loading');

      const [req] = forecastRequests(london);
      req.flush(forecastOf(8));
      await settle();

      expect(store.selectedForecastStatus()).toBe('ready');
      const entries = store.selectedForecast();
      expect(entries).toHaveLength(FORECAST_LIMIT);
      expect(entries?.[0].dt).toBe(1796914800);
    });

    it('fetches a forecast the first time a city is selected, and only then', async () => {
      forecastRequests(london)[0].flush(forecastOf(8));

      store.select(amsterdam);
      TestBed.tick();
      expect(store.selectedForecast()).toBeUndefined();
      const amsterdamRequests = forecastRequests(amsterdam);
      expect(amsterdamRequests).toHaveLength(1);
      amsterdamRequests[0].flush(forecastOf(6));
      await settle();
      expect(store.selectedForecast()).toHaveLength(FORECAST_LIMIT);

      store.select(london);
      store.select(amsterdam);
      store.select(london);
      TestBed.tick();
      await settle();
      expect(forecastRequests(london)).toHaveLength(0);
      expect(forecastRequests(amsterdam)).toHaveLength(0);
      expect(store.selectedForecast()).toHaveLength(FORECAST_LIMIT);
    });

    it('has no forecast for a city whose forecast failed', async () => {
      store.select(berlin);
      TestBed.tick();
      forecastRequests(berlin)[0].flush(null, { status: 500, statusText: 'Server Error' });
      await settle();

      expect(store.selectedCity()).toBe(berlin);
      expect(store.selectedForecast()).toBeUndefined();
      expect(store.selectedForecastStatus()).toBe('error');
    });
  });
});
