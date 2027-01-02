import { Component, ViewEncapsulation, inject } from '@angular/core';
import {
  AutoComplete,
  AutoCompleteCompleteEvent,
  AutoCompleteSelectEvent,
} from 'primeng/autocomplete';
import { GeoLocation } from '../weather/weather-models';
import { WeatherStore } from '../weather/weather-store';

/** How long PrimeNG waits after the last keystroke before it asks for suggestions. */
export const SEARCH_DEBOUNCE_MS = 300;

/**
 * The search bar under the header clock. PrimeNG's autocomplete owns the dropdown, the keyboard
 * navigation and the focus; this component only feeds it: every query of `minQueryLength`
 * characters or more goes to the store's geocoding search, and picking a suggestion loads that
 * location's weather. The nav keeps its nine preset cities.
 */
@Component({
  selector: 'wa-location-search',
  // PrimeNG renders unstyled: its p- classes are styled in the stylesheet, scoped under the
  // wrapper. ViewEncapsulation.None lets those selectors reach into the component's template.
  encapsulation: ViewEncapsulation.None,
  imports: [AutoComplete],
  templateUrl: './location-search.html',
  styleUrl: './location-search.scss',
})
export class LocationSearch {
  protected readonly store = inject(WeatherStore);

  /** PrimeNG asks for suggestions only for queries at least this long. */
  protected readonly minQueryLength = 2;
  protected readonly delay = SEARCH_DEBOUNCE_MS;

  protected onComplete(event: AutoCompleteCompleteEvent): void {
    this.store.search(event.query);
  }

  protected onSelect(event: AutoCompleteSelectEvent): void {
    this.store.selectLocation(event.value as GeoLocation);
  }

  /**
   * The dropdown's label for a result: "Copenhagen, DK", with the state in between when OWM
   * returns one. Also what the input shows after a selection.
   */
  protected locationLabel(location: GeoLocation): string {
    return [location.name, location.state, location.country].filter(Boolean).join(', ');
  }
}
