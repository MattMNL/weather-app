import { HttpErrorResponse } from '@angular/common/http';
import { describeLoadError } from './load-error';

describe('describeLoadError', () => {
  it('includes the status and the OWM message', () => {
    const error = new HttpErrorResponse({
      status: 401,
      error: { cod: 401, message: 'Invalid API key.' },
    });
    expect(describeLoadError(error)).toBe('OpenWeatherMap returned 401: Invalid API key.');
  });

  it('falls back to the status when there is no message', () => {
    const error = new HttpErrorResponse({ status: 500, error: 'Internal Server Error' });
    expect(describeLoadError(error)).toBe('OpenWeatherMap returned 500.');
  });

  it('explains a connection failure', () => {
    const error = new HttpErrorResponse({ status: 0, error: new ProgressEvent('error') });
    expect(describeLoadError(error)).toBe(
      'OpenWeatherMap could not be reached. Check your internet connection.',
    );
  });
});
