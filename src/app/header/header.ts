import { Component, inject } from '@angular/core';
import { Clock } from '../clock/clock';
import { WeatherStore } from '../weather/weather-store';

/** The selected city's name (as OWM spells it) and the clock. */
@Component({
  selector: 'wa-header',
  imports: [Clock],
  styleUrl: './header.scss',
  templateUrl: './header.html',
})
export class Header {
  protected readonly store = inject(WeatherStore);
}
