import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';
import { SEARCH_DEBOUNCE_MS } from './header/location-search';
import { CITIES, City } from './weather/cities';
import { OWM_CONFIG } from './weather/owm-config';
import { currentWeatherFor, forecastOf, geoLocationFor } from './weather/weather-fixtures';

const [london, , paris, , , , , , newYork] = CITIES;
const HOUR = 3600;
// Every city answers with its own offset, so the clock and the forecast hours can be told apart
// per city. December offsets, as OWM sends them.
const OFFSETS = new Map([
  [london.id, 0],
  [paris.id, HOUR],
  [newYork.id, -5 * HOUR],
]);

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let http: HttpTestingController;
  let page: HTMLElement;

  // Not whenStable(): it waits for every open request, and some tests leave requests unanswered.
  // One macrotask lets the answered ones reach the resources, then render what they hold.
  async function render() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  const weatherRequests = () => http.match((r) => r.url === `${OWM_CONFIG.apiUrl}/weather`);
  const forecastRequest = (city: City) =>
    http.expectOne(
      (r) => r.url === `${OWM_CONFIG.apiUrl}/forecast` && r.params.get('id') === `${city.id}`,
    );
  const cityOf = (req: TestRequest) =>
    CITIES.find((c) => `${c.id}` === req.request.params.get('id'))!;

  /** Answers every city's current weather: 11.6 °C (shown as 12) and 5 m/s (18 km/h). */
  function answerAllWeather() {
    for (const req of weatherRequests()) {
      const city = cityOf(req);
      req.flush(
        currentWeatherFor(city, {
          temp: 11.6,
          windSpeed: 5,
          timezone: OFFSETS.get(city.id) ?? HOUR,
        }),
      );
    }
  }

  const text = (selector: string) =>
    page.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const hourLabels = () =>
    [...page.querySelectorAll('.Weather__forecast__item__label')].map((el) =>
      el.textContent?.trim(),
    );
  const navButton = (city: City) =>
    [...page.querySelectorAll<HTMLButtonElement>('.Weather__navigation__item')].find((button) =>
      button.textContent?.includes(city.name),
    )!;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(App);
    http = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement as HTMLElement;
    TestBed.tick(); // let the resources send their requests
    await render();
  });

  it('shows the splash while the weather loads', () => {
    expect(page.querySelector('.Splash')).not.toBeNull();
    expect(page.querySelector('.Splash.is-error')).toBeNull();
    expect(text('[role="status"]')).toBe('Loading the weather…');
    expect(page.querySelector('wa-header')).toBeNull();
  });

  it('shows why the weather could not be loaded', async () => {
    weatherRequests()[0].flush(
      { cod: 401, message: 'Invalid API key' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await render();

    expect(page.querySelector('.Splash.is-error')).not.toBeNull();
    expect(text('[role="alert"] h1')).toBe("The weather couldn't be loaded");
    expect(text('[role="alert"] p')).toBe('OpenWeatherMap returned 401: Invalid API key');
  });

  describe('once every city is in', () => {
    beforeEach(async () => {
      answerAllWeather();
      await render();
    });

    it('shows the selected city with its photo', () => {
      expect(page.querySelector('.Splash')).toBeNull();
      expect(page.querySelector('main')?.classList).toContain('selected-gb');
      expect(text('h1')).toBe('London');
      expect(page.querySelector('wa-clock time')?.getAttribute('title')).toBe('London time');
    });

    it('shows the current temperature, condition and wind', () => {
      expect(text('.Weather__current__temp')).toBe('12 °C');
      expect(text('.Weather__current__windspeed')).toBe('18 km/h');
      const icon = page.querySelector('.Weather__current wa-weather-icon');
      expect(icon?.classList).toContain('icon-cloudy2');
      expect(icon?.getAttribute('aria-label')).toBe('broken clouds');
    });

    it('keeps the forecast box empty until the forecast is in', async () => {
      expect(page.querySelector('.Weather__forecast.is-loaded')).toBeNull();
      expect(page.querySelectorAll('.Weather__forecast__item')).toHaveLength(0);

      forecastRequest(london).flush(forecastOf(8));
      await render();

      expect(page.querySelector('.Weather__forecast.is-loaded')).not.toBeNull();
      const items = page.querySelectorAll('.Weather__forecast__item');
      expect(items).toHaveLength(5);
      expect(items[0].querySelector('time')?.getAttribute('datetime')).toBe(
        '2026-12-10T15:00:00.000Z',
      );
      // The hours are London's own (UTC in December), not the viewer's.
      expect(hourLabels()).toEqual(['3 PM', '6 PM', '9 PM', '12 AM', '3 AM']);
      expect(items[0].querySelector('.Weather__forecast__item__temp')?.textContent).toContain('10');
    });

    it('collapses the empty forecast box when the forecast fails, like the legacy app', async () => {
      forecastRequest(london).flush(null, { status: 500, statusText: 'Server Error' });
      await render();

      expect(page.querySelector('.Weather__forecast.is-loaded')).not.toBeNull();
      expect(page.querySelectorAll('.Weather__forecast__item')).toHaveLength(0);
      expect(page.querySelector('.Splash')).toBeNull();
    });

    it('lists every city, with the selected one pressed', () => {
      const buttons = page.querySelectorAll('.Weather__navigation__item');
      expect(buttons).toHaveLength(CITIES.length);
      expect(text('.Weather__navigation__item')).toBe('London 12 °C 18 km/h');
      expect(navButton(london).getAttribute('aria-pressed')).toBe('true');
      expect(navButton(paris).getAttribute('aria-pressed')).toBe('false');
    });

    it('switches city when one is clicked', async () => {
      forecastRequest(london).flush(forecastOf(8));
      navButton(paris).click();
      TestBed.tick();
      forecastRequest(paris).flush(forecastOf(8));
      await render();

      expect(page.querySelector('main')?.classList).toContain('selected-fr');
      expect(page.querySelector('main')?.classList).not.toContain('selected-gb');
      expect(text('h1')).toBe('Paris');
      expect(navButton(paris).getAttribute('aria-pressed')).toBe('true');
      expect(navButton(london).getAttribute('aria-pressed')).toBe('false');
      expect(page.querySelectorAll('.Weather__forecast__item')).toHaveLength(5);
    });

    it("shows the same forecast hours in the next city's time", async () => {
      forecastRequest(london).flush(forecastOf(8));
      navButton(newYork).click();
      TestBed.tick();
      forecastRequest(newYork).flush(forecastOf(8));
      await render();

      expect(page.querySelector('wa-clock time')?.getAttribute('title')).toBe('New York time');
      expect(hourLabels()).toEqual(['10 AM', '1 PM', '4 PM', '7 PM', '10 PM']);
    });

    describe('searching for a location', () => {
      const searchInput = () => page.querySelector<HTMLInputElement>('#location-search')!;

      /** Types into the search bar and waits out PrimeNG's delay, so the query reaches the store. */
      async function typeQuery(query: string) {
        searchInput().value = query;
        searchInput().dispatchEvent(new Event('input'));
        await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS + 50));
        TestBed.tick();
        await render();
      }

      const geoRequest = () => http.expectOne((r) => r.url === `${OWM_CONFIG.geoApiUrl}/direct`);
      const coordinateRequest = (endpoint: 'weather' | 'forecast') =>
        http.expectOne(
          (r) => r.url === `${OWM_CONFIG.apiUrl}/${endpoint}` && r.params.get('lat') !== null,
        );
      const copenhagen = { id: 2618425, name: 'Copenhagen', countryCode: 'dk' };
      const result = (index = 0) =>
        page.querySelectorAll<HTMLElement>('.p-autocomplete-option')[index];

      /** Answers the searched place's weather and forecast, then renders. */
      async function answerCopenhagen(weather: TestRequest, forecast: TestRequest) {
        weather.flush(currentWeatherFor(copenhagen));
        forecast.flush(forecastOf(8));
        await render();
      }

      it('does not search for a single character', async () => {
        await typeQuery('C');

        http.expectNone((r) => r.url.includes('/geo/'));
        expect(page.querySelector('.p-autocomplete-overlay')).toBeNull();
      });

      it('searches, and selecting a result loads that location', async () => {
        await typeQuery('Copen');
        expect(text('.Weather__head__search__status')).toBe('Searching…');

        geoRequest().flush([geoLocationFor()]);
        await render();

        expect(page.querySelectorAll('.p-autocomplete-option')).toHaveLength(1);
        expect(result().textContent?.trim()).toBe('Copenhagen, DK');

        result().click();
        TestBed.tick();
        await render();

        // The header names the place straight away, from the geocoding result, and PrimeNG leaves
        // the picked label in the input.
        expect(text('h1')).toBe('Copenhagen');
        expect(searchInput().value).toBe('Copenhagen, DK');

        const weather = coordinateRequest('weather');
        const forecast = coordinateRequest('forecast');
        expect(weather.request.params.get('lat')).toBe('55.6761');
        expect(weather.request.params.get('lon')).toBe('12.5683');
        await answerCopenhagen(weather, forecast);

        expect(text('h1')).toBe('Copenhagen');
        expect(page.querySelector('wa-clock time')?.getAttribute('title')).toBe('Copenhagen time');
        expect(page.querySelectorAll('.Weather__forecast__item')).toHaveLength(5);
      });

      it('selects the highlighted result with Enter', async () => {
        await typeQuery('Copen');
        geoRequest().flush([geoLocationFor()]);
        await render();

        // PrimeNG switches on event.code (the physical key), not event.key.
        searchInput().dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true }),
        );
        await render();
        expect(result()?.classList).toContain('p-focus');

        searchInput().dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }),
        );
        TestBed.tick();
        await render();

        expect(text('h1')).toBe('Copenhagen');
        await answerCopenhagen(coordinateRequest('weather'), coordinateRequest('forecast'));
        expect(text('h1')).toBe('Copenhagen');
      });

      it('leaves the nav untouched and falls back to the dark background without a photo', async () => {
        await typeQuery('Copen');
        geoRequest().flush([geoLocationFor()]);
        await render();
        result().click();
        TestBed.tick();
        await answerCopenhagen(coordinateRequest('weather'), coordinateRequest('forecast'));

        const main = page.querySelector('main')!;
        expect(main.classList).toContain('selected-dk');
        expect(getComputedStyle(main).backgroundImage).toBe('none');
        // No Unsplash key in this build, so no photo request either.
        http.expectNone((r) => r.url.includes('unsplash.com'));
        expect(
          [...page.querySelectorAll('.Weather__navigation__item')].every(
            (button) => button.getAttribute('aria-pressed') === 'false',
          ),
        ).toBe(true);
      });

      it('shows why a search failed, and tries again on the next query', async () => {
        await typeQuery('Copen');
        geoRequest().flush(
          { cod: 401, message: 'Invalid API key' },
          { status: 401, statusText: 'Unauthorized' },
        );
        await render();

        expect(text('.Weather__head__search__status')).toBe(
          'OpenWeatherMap returned 401: Invalid API key',
        );

        await typeQuery('Amsterdam');
        expect(text('.Weather__head__search__status')).toBe('Searching…');
        http.expectOne((r) => r.url === `${OWM_CONFIG.geoApiUrl}/direct`).flush([]);
        await render();

        expect(text('.Weather__head__search__status')).toBe('No locations found');
      });
    });
  });
});
