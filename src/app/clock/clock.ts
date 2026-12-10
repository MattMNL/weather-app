import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';

/** The current date and time, updated every second. */
@Component({
  selector: 'wa-clock',
  imports: [DatePipe],
  // The legacy app's AngularJS 'medium' format, which has no comma after the year.
  template: `<time [attr.datetime]="now().toISOString()">{{
    now() | date: 'MMM d, y h:mm:ss a'
  }}</time>`,
})
export class Clock {
  protected readonly now = signal(new Date());

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
