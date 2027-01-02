import { resolveAccessKey } from './unsplash-config';

describe('Unsplash config', () => {
  it('trims a build-time key', () => {
    expect(resolveAccessKey('abc123')).toBe('abc123');
    expect(resolveAccessKey('  abc123\n')).toBe('abc123');
  });

  it.each([undefined, '', '   ', 42, null])('is undefined for %j', (value) => {
    expect(resolveAccessKey(value)).toBeUndefined();
  });
});
