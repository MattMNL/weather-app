import { formatDate } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CITIES } from '../weather/cities';
import { WeatherStore } from '../weather/weather-store';
import { Clock } from './clock';

const [london, , , , , , , , newYork] = CITIES;
const HOUR = 3600;
const FORMAT = 'MMM d, y h:mm:ss a';
const start = new Date('2026-12-10T15:42:10Z');
// The clock shifts the city's time onto UTC and formats that, so compare it the same way.
const shownAs = (utcOffsetSeconds: number) =>
  formatDate(new Date(start.getTime() + utcOffsetSeconds * 1000), FORMAT, 'en-US', 'UTC');

describe('Clock', () => {
  // The clock only reads the offset and the city name from the store, so a stub is enough here.
  const utcOffsetSeconds = signal(HOUR);
  const selectedCity = signal(london);

  beforeEach(() => {
    // Only fake the clock's own timer and Date: Angular schedules change detection with real
    // timeouts, which whenStable() waits for.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(start);
    utcOffsetSeconds.set(HOUR);
    selectedCity.set(london);
    TestBed.configureTestingModule({
      imports: [Clock],
      providers: [{ provide: WeatherStore, useValue: { utcOffsetSeconds, selectedCity } }],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function render() {
    const fixture = TestBed.createComponent(Clock);
    await fixture.whenStable();
    const time = (fixture.nativeElement as HTMLElement).querySelector('time')!;
    return { fixture, time };
  }

  it("shows the selected city's time in the legacy app's format", async () => {
    const { time } = await render();
    expect(time.textContent?.trim()).toBe(shownAs(HOUR));
    // AngularJS 'medium': no comma after the year, unlike Angular's 'medium'.
    expect(time.textContent?.trim()).toMatch(
      /^[A-Z][a-z]{2} \d{1,2}, \d{4} \d{1,2}:\d{2}:\d{2} [AP]M$/,
    );
  });

  it('follows the selected city, not the time zone the viewer is in', async () => {
    const { fixture, time } = await render();
    const amsterdam = time.textContent?.trim();

    utcOffsetSeconds.set(-5 * HOUR); // New York
    fixture.detectChanges();

    expect(time.textContent?.trim()).toBe(shownAs(-5 * HOUR));
    expect(time.textContent?.trim()).not.toBe(amsterdam);
  });

  it('keeps the real instant in datetime, whatever the city', async () => {
    const { time } = await render();
    expect(time.getAttribute('datetime')).toBe('2026-12-10T15:42:10.000Z');
  });

  it('says whose time it shows', async () => {
    const { fixture, time } = await render();
    expect(time.getAttribute('title')).toBe('London time');

    selectedCity.set(newYork); // New York
    fixture.detectChanges();
    expect(time.getAttribute('title')).toBe('New York time');
  });

  it('ticks every second', async () => {
    const { fixture, time } = await render();
    vi.advanceTimersByTime(1000);
    await fixture.whenStable();
    expect(time.textContent?.trim()).toBe(
      formatDate(new Date(start.getTime() + 1000 + HOUR * 1000), FORMAT, 'en-US', 'UTC'),
    );
  });

  it('stops its timer when destroyed', async () => {
    const { fixture } = await render();
    expect(vi.getTimerCount()).toBe(1);
    fixture.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});
