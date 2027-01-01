import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { cityTime } from '../weather/weather-models';
import { WeatherStore } from '../weather/weather-store';

/** The selected city's current date and time, updated every second. */
@Component({
  selector: 'wa-clock',
  imports: [DatePipe],
  // The legacy app's AngularJS 'medium' format, which has no comma after the year. `displayed`
  // holds the city's local time shifted onto UTC (see `cityTime`), so the 'UTC' format shows that
  // city's clock whatever time zone the viewer is in. The title says whose time it is.
  template: `<time
    [attr.datetime]="now().toISOString()"
    [title]="store.selectedCity().name + ' time'"
    >{{ displayed() | date: 'MMM d, y h:mm:ss a' : 'UTC' }}</time
  >`,
})
export class Clock {
  private readonly store = inject(WeatherStore);
  protected readonly now = signal(new Date());
  protected readonly displayed = computed(() =>
    cityTime(this.now(), this.store.utcOffsetSeconds()),
  );

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
