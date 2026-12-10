import { COMMITTED_API_KEY, OWM_CONFIG, resolveApiKey } from './owm-config';

describe('OWM config', () => {
  it('uses the committed key when the build defines no override', () => {
    expect(OWM_CONFIG.apiKey).toBe(COMMITTED_API_KEY);
  });

  it('prefers a build-time key', () => {
    expect(resolveApiKey('abc123')).toBe('abc123');
    expect(resolveApiKey('  abc123\n')).toBe('abc123');
  });

  it.each([undefined, '', '   ', 42, null])('falls back to the committed key for %j', (value) => {
    expect(resolveApiKey(value)).toBe(COMMITTED_API_KEY);
  });
});
