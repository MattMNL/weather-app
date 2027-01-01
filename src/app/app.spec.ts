import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';
import { CITIES, City } from './weather/cities';
import { OWM_CONFIG } from './weather/owm-config';
import { currentWeatherFor, forecastOf } from './weather/weather-fixtures';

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
  });
});
