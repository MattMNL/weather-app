// The App shell with an Unsplash key: the searched place's photo becomes the background and
// carries the credit line Unsplash's terms require. The no-key build is covered in app.spec.
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';
import { CITIES } from './weather/cities';
import { OWM_CONFIG } from './weather/owm-config';
import { UNSPLASH_API_URL, UNSPLASH_KEY } from './weather/unsplash-config';
import { WeatherStore } from './weather/weather-store';
import {
  currentWeatherFor,
  forecastOf,
  geoLocationFor,
  unsplashPhotoFor,
} from './weather/weather-fixtures';

describe('App background photo', () => {
  let fixture: ComponentFixture<App>;
  let http: HttpTestingController;
  let page: HTMLElement;

  // Not whenStable(): it waits for every open request, and some tests leave requests unanswered.
  async function render() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  const copenhagen = { id: 2618425, name: 'Copenhagen', countryCode: 'dk' };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: UNSPLASH_KEY, useValue: 'test-key' },
      ],
    });
    fixture = TestBed.createComponent(App);
    http = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement as HTMLElement;
    TestBed.tick(); // let the resources send their requests
    for (const req of http.match((r) => r.url === `${OWM_CONFIG.apiUrl}/weather`)) {
      const city = CITIES.find((c) => `${c.id}` === req.request.params.get('id'))!;
      req.flush(currentWeatherFor(city));
    }
    await render();
  });

  /** Selects the searched Copenhagen and answers its weather, forecast and Unsplash request. */
  async function selectCopenhagen(photo = unsplashPhotoFor()) {
    TestBed.inject(WeatherStore).selectLocation(geoLocationFor());
    TestBed.tick();
    http
      .expectOne((r) => r.url === `${OWM_CONFIG.apiUrl}/weather`)
      .flush(currentWeatherFor(copenhagen));
    http
      .expectOne((r) => r.url === `${OWM_CONFIG.apiUrl}/forecast` && r.params.get('lat') !== null)
      .flush(forecastOf(8));
    http.expectOne((r) => r.url === `${UNSPLASH_API_URL}/search/photos`).flush(photo);
    await render();
  }

  it('shows the searched photo as the background, with a credit', async () => {
    await selectCopenhagen();

    const main = page.querySelector('main')!;
    expect(main.style.backgroundImage).toContain('images.unsplash.com/photo-test');

    const credit = page.querySelector('.Weather__credit')!;
    expect(credit.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Photo by A Photographer on Unsplash',
    );
    const [photographer, unsplash] = credit.querySelectorAll('a');
    expect(photographer?.getAttribute('href')).toBe('https://unsplash.com/@aphotographer');
    expect(unsplash?.getAttribute('href')).toBe('https://unsplash.com');
  });

  it('hides the credit again when a preset city is selected', async () => {
    await selectCopenhagen();
    expect(page.querySelector('.Weather__credit')).not.toBeNull();

    TestBed.inject(WeatherStore).select(CITIES[1]);
    TestBed.tick();
    await render();

    expect(page.querySelector('.Weather__credit')).toBeNull();
    expect(page.querySelector('main')!.style.backgroundImage).toBe('');
  });

  it('shows no credit or photo when Unsplash fails', async () => {
    TestBed.inject(WeatherStore).selectLocation(geoLocationFor());
    TestBed.tick();
    http
      .expectOne((r) => r.url === `${OWM_CONFIG.apiUrl}/weather`)
      .flush(currentWeatherFor(copenhagen));
    http
      .expectOne((r) => r.url === `${UNSPLASH_API_URL}/search/photos`)
      .flush({ errors: ['Rate limited'] }, { status: 403, statusText: 'Forbidden' });
    await render();

    expect(page.querySelector('.Weather__credit')).toBeNull();
    expect(page.querySelector('main')!.style.backgroundImage).toBe('');
  });
});
