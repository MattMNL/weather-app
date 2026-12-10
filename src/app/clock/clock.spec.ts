import { formatDate } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Clock } from './clock';

describe('Clock', () => {
  const start = new Date('2026-12-10T15:42:10Z');
  // The clock shows local time, so compare with the same format rather than a fixed string.
  const shown = (date: Date) => formatDate(date, 'MMM d, y h:mm:ss a', 'en-US');

  beforeEach(() => {
    // Only fake the clock's own timer and Date: Angular schedules change detection with real
    // timeouts, which whenStable() waits for.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(start);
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

  it("shows the date and time in the legacy app's format", async () => {
    const { time } = await render();
    expect(time.textContent?.trim()).toBe(shown(start));
    // AngularJS 'medium': no comma after the year, unlike Angular's 'medium'.
    expect(time.textContent?.trim()).toMatch(
      /^[A-Z][a-z]{2} \d{1,2}, \d{4} \d{1,2}:\d{2}:\d{2} [AP]M$/,
    );
    expect(time.getAttribute('datetime')).toBe('2026-12-10T15:42:10.000Z');
  });

  it('ticks every second', async () => {
    const { fixture, time } = await render();
    vi.advanceTimersByTime(1000);
    await fixture.whenStable();
    expect(time.textContent?.trim()).toBe(shown(new Date('2026-12-10T15:42:11Z')));
  });

  it('stops its timer when destroyed', async () => {
    const { fixture } = await render();
    expect(vi.getTimerCount()).toBe(1);
    fixture.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});
