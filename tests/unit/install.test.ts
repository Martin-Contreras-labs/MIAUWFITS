import { describe, expect, it } from 'vitest';
import { detectPlatform } from '../../src/pwa/install';

describe('detectPlatform', () => {
  it('reconoce iPhone', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
    expect(detectPlatform(ua)).toBe('ios');
  });

  it('reconoce iPad que se presenta como Mac', () => {
    const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
    expect(detectPlatform(ua, 5)).toBe('ios');
    expect(detectPlatform(ua, 0)).toBe('otro');
  });

  it('reconoce Android', () => {
    const ua =
      'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
    expect(detectPlatform(ua)).toBe('android');
  });
});
