import { Component, inject } from '@angular/core';
import { Clock } from '../clock/clock';
import { WeatherStore } from '../weather/weather-store';
import { LocationSearch } from './location-search';

/** The selected city's name (as OWM spells it), the clock, and the location search bar. */
@Component({
  selector: 'wa-header',
  imports: [Clock, LocationSearch],
  styleUrl: './header.scss',
  templateUrl: './header.html',
})
export class Header {
  protected readonly store = inject(WeatherStore);
}
