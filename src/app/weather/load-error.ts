import { HttpErrorResponse } from '@angular/common/http';

/** A readable reason for a failed OpenWeatherMap request, shown on the error screen. */
export function describeLoadError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse) || error.status === 0) {
    return 'OpenWeatherMap could not be reached. Check your internet connection.';
  }

  // OWM error bodies look like {"cod": 401, "message": "Invalid API key. ..."}.
  const body: unknown = error.error;
  const message =
    typeof body === 'object' && body !== null && 'message' in body ? body.message : undefined;
  return typeof message === 'string' && message
    ? `OpenWeatherMap returned ${error.status}: ${message}`
    : `OpenWeatherMap returned ${error.status}.`;
}
