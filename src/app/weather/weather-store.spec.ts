import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CITIES, City } from './cities';
import { OWM_CONFIG } from './owm-config';
import { UNSPLASH_API_URL, UNSPLASH_KEY } from './unsplash-config';
import {
  currentWeatherFor,
  forecastOf,
  geoLocationFor,
  unsplashPhotoFor,
} from './weather-fixtures';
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
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // A key, so selecting a searched place also asks Unsplash for its background photo. The
        // no-key fallback is covered end to end in app.spec, where no key is provided.
        { provide: UNSPLASH_KEY, useValue: 'test-key' },
      ],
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

  describe('search', () => {
    const geoRequests = () => http.match((r) => r.url === `${OWM_CONFIG.geoApiUrl}/direct`);
    const coordinateRequests = (endpoint: 'weather' | 'forecast') =>
      http.match(
        (r) => r.url === `${OWM_CONFIG.apiUrl}/${endpoint}` && r.params.get('lat') !== null,
      );

    /** Answers every preset city's weather, so `status` is ready. */
    const answerAllPresets = async () => {
      weatherRequests().forEach(flushWeather);
      await settle();
    };

    it('does not search for queries shorter than two characters', () => {
      store.search('A');
      store.search('  ');
      TestBed.tick();

      expect(geoRequests()).toHaveLength(0);
      expect(store.searchStatus()).toBe('idle');
      expect(store.searchResults()).toEqual([]);
    });

    it('starts a geocoding request per query and keeps the newest results', async () => {
      store.search('Copen');
      TestBed.tick();
      const [first] = geoRequests();
      expect(first).toBeDefined();
      expect(first.request.params.get('q')).toBe('Copen');
      expect(first.request.params.get('limit')).toBe('5');
      expect(store.searchStatus()).toBe('loading');

      const copenhagen = geoLocationFor();
      first.flush([copenhagen]);
      await settle();
      expect(store.searchStatus()).toBe('ready');
      expect(store.searchResults()).toEqual([copenhagen]);

      store.search('Am');
      TestBed.tick();
      expect(store.searchStatus()).toBe('loading');
      const [second] = geoRequests();
      second.flush([]);
      await settle();
      expect(store.searchStatus()).toBe('ready');
      expect(store.searchResults()).toEqual([]);
    });

    it('reports why a search failed', async () => {
      store.search('Copen');
      TestBed.tick();
      geoRequests()[0].flush(
        { cod: 401, message: 'Invalid API key.' },
        { status: 401, statusText: 'Unauthorized' },
      );
      await settle();

      expect(store.searchStatus()).toBe('error');
      expect(store.searchError()).toBe('OpenWeatherMap returned 401: Invalid API key.');
    });

    it('selecting a result loads its weather and forecast by coordinates', async () => {
      await answerAllPresets();

      store.selectLocation(geoLocationFor());
      TestBed.tick();

      const weather = coordinateRequests('weather');
      expect(weather).toHaveLength(1);
      expect(weather[0].request.params.get('lat')).toBe('55.6761');
      expect(weather[0].request.params.get('lon')).toBe('12.5683');
      expect(weather[0].request.params.get('id')).toBeNull();
      weather[0].flush(currentWeatherFor({ id: 2618425, name: 'Copenhagen', countryCode: 'dk' }));

      const forecast = coordinateRequests('forecast');
      expect(forecast).toHaveLength(1);
      forecast[0].flush(forecastOf(8));
      await settle();

      expect(store.selectedCity()).toEqual({
        name: 'Copenhagen',
        countryCode: 'dk',
        lat: 55.6761,
        lon: 12.5683,
      });
      expect(store.selectedWeather()?.name).toBe('Copenhagen');
      expect(store.selectedForecastStatus()).toBe('ready');
      expect(store.selectedForecast()).toHaveLength(FORECAST_LIMIT);
    });

    it('does not fetch a searched place twice', async () => {
      await answerAllPresets();

      store.selectLocation(geoLocationFor());
      TestBed.tick();
      const [weather] = coordinateRequests('weather');
      const [forecast] = coordinateRequests('forecast');
      expect(forecast).toBeDefined();
      weather.flush(currentWeatherFor({ id: 2618425, name: 'Copenhagen', countryCode: 'dk' }));
      await settle();

      // Selecting the same place again (a new object, the same coordinates) changes nothing.
      store.selectLocation(geoLocationFor());
      TestBed.tick();
      await settle();
      expect(coordinateRequests('weather')).toHaveLength(0);
      expect(coordinateRequests('forecast')).toHaveLength(0);
    });

    it('keeps the app ready when a searched place fails to load', async () => {
      await answerAllPresets();

      store.selectLocation(geoLocationFor());
      TestBed.tick();
      coordinateRequests('weather')[0].flush(
        { cod: 401, message: 'Invalid API key.' },
        { status: 401, statusText: 'Unauthorized' },
      );
      await settle();

      expect(store.status()).toBe('ready');
      expect(store.selectedWeather()).toBeUndefined();
    });
  });

  describe('background photo', () => {
    const photoRequests = () => http.match((r) => r.url === `${UNSPLASH_API_URL}/search/photos`);
    const photoUrl = 'https://images.unsplash.com/photo-test';

    /** Answers every preset city's weather, so `status` is ready. */
    const answerAllPresets = async () => {
      weatherRequests().forEach(flushWeather);
      await settle();
    };

    const answerPhoto = (req: TestRequest) => req.flush(unsplashPhotoFor());

    it('loads a photo of the searched place and exposes its URL', async () => {
      await answerAllPresets();

      store.selectLocation(geoLocationFor());
      TestBed.tick();

      const [photo] = photoRequests();
      expect(photo.request.params.get('query')).toBe('Copenhagen');
      expect(photo.request.params.get('orientation')).toBe('landscape');
      expect(store.backgroundUrl()).toBeUndefined(); // not in yet

      answerPhoto(photo);
      await settle();
      expect(store.backgroundUrl()).toBe(photoUrl);
      expect(store.backgroundCredit()).toEqual({
        name: 'A Photographer',
        url: 'https://unsplash.com/@aphotographer',
      });
    });

    it('drops the photo again when a preset city is selected', async () => {
      await answerAllPresets();

      store.selectLocation(geoLocationFor());
      TestBed.tick();
      answerPhoto(photoRequests()[0]);
      await settle();
      expect(store.backgroundUrl()).toBe(photoUrl);

      store.select(paris);
      TestBed.tick();
      await settle();
      expect(store.selectedCity()).toBe(paris);
      expect(store.backgroundUrl()).toBeUndefined();
      expect(store.backgroundCredit()).toBeUndefined();
    });

    it('keeps the fallback when the photo request fails', async () => {
      await answerAllPresets();

      store.selectLocation(geoLocationFor());
      TestBed.tick();
      photoRequests()[0].flush(
        { errors: ['Rate limited'] },
        { status: 403, statusText: 'Forbidden' },
      );
      await settle();

      expect(store.backgroundUrl()).toBeUndefined();
    });

    it('keeps the fallback when Unsplash finds no photos', async () => {
      await answerAllPresets();

      store.selectLocation(geoLocationFor());
      TestBed.tick();
      photoRequests()[0].flush({ results: [] });
      await settle();

      // No results is the same as no photo: the bundled photo or the dark background shows.
      expect(store.backgroundUrl()).toBeUndefined();
    });
  });
});
