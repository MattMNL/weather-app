import { InjectionToken } from '@angular/core';

/**
 * Optional key override, replaced by the builder and never committed:
 * `ng build --define "UNSPLASH_ACCESS_KEY='<key>'"` (also `ng serve`). The inner quotes matter:
 * without them the value isn't a string. Unlike the OWM key there's no committed fallback: CI
 * passes the `UNSPLASH_ACCESS_KEY` repository secret, and without a key searched places keep the
 * dark background.
 */
declare const UNSPLASH_ACCESS_KEY: unknown;

/** The build-time key when one was given, otherwise undefined. */
export function resolveAccessKey(override: unknown): string | undefined {
  return typeof override === 'string' && override.trim() ? override.trim() : undefined;
}

/** Unsplash's API, which serves the background photo of searched places. */
export const UNSPLASH_API_URL = 'https://api.unsplash.com';

/**
 * The access key the API layer uses: undefined unless the build defined one. An injection token
 * rather than a plain constant so tests can provide a key without a build-time define.
 */
export const UNSPLASH_KEY = new InjectionToken<string | undefined>('Unsplash access key', {
  providedIn: 'root',
  factory: () =>
    resolveAccessKey(typeof UNSPLASH_ACCESS_KEY === 'undefined' ? undefined : UNSPLASH_ACCESS_KEY),
});
