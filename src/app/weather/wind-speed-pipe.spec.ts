import { WindSpeedPipe } from './wind-speed-pipe';

describe('WindSpeedPipe', () => {
  const pipe = new WindSpeedPipe();

  it('converts m/s to whole km/h', () => {
    expect(pipe.transform(5)).toBe(18);
    expect(pipe.transform(8.3)).toBe(30);
    expect(pipe.transform(10.3)).toBe(37);
    expect(pipe.transform(0)).toBe(0);
  });

  it('passes missing values through as null', () => {
    expect(pipe.transform(null)).toBeNull();
    expect(pipe.transform(undefined)).toBeNull();
  });
});
