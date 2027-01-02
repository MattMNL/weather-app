import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';

export const appConfig: ApplicationConfig = {
  // No providePrimeNG() here on purpose: without a PrimeUI license key it shows an "Invalid
  // license" banner and warns on every load. PrimeNG's components work with their root-provided
  // defaults, and the search bar styles them itself (see location-search.scss).
  providers: [provideBrowserGlobalErrorListeners(), provideHttpClient()],
};
