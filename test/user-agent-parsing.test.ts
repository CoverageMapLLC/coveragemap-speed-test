import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildDeviceResult,
  resetDeviceMetadataProvider,
} from '../src/utils/device-info.js';

const MAX_PARSE_MS = 50;

function stubUserAgent(userAgent: string): void {
  resetDeviceMetadataProvider();
  vi.stubGlobal('navigator', { userAgent, language: 'en-US' });
}

/** Fastest of three uncached parses, so a busy machine does not fail the test. */
function fastestParseMs(userAgent: string): number {
  stubUserAgent(userAgent);

  let fastest = Infinity;
  for (let run = 0; run < 3; run++) {
    resetDeviceMetadataProvider();
    const start = performance.now();
    buildDeviceResult();
    fastest = Math.min(fastest, performance.now() - start);
  }
  return fastest;
}

describe('user agent parsing', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetDeviceMetadataProvider();
  });

  // CVE-2026-162117 (GHSA-xmcr-vgrj-vxj8): ua-parser-js before 2.0.11 backtracks
  // polynomially on these.
  it.each([
    ['Archos device', 'archos '.repeat(15) + '1'.repeat(395)],
    ['Naver in-app browser', 'naver('.repeat(28) + '1.1'.repeat(110)],
  ])('parses a crafted %s user agent without backtracking', (_name, userAgent) => {
    expect(fastestParseMs(userAgent)).toBeLessThan(MAX_PARSE_MS);
  });

  it('still detects Archos devices', () => {
    stubUserAgent(
      'Mozilla/5.0 (Linux; Android 13; ARCHOS T101 FHD WiFi Build/T00624; wv) AppleWebKit/537.36'
    );

    const result = buildDeviceResult();
    expect(result.deviceVendor).toBe('Archos');
    expect(result.deviceModel).toBe('T101 FHD WiFi');
    expect(result.deviceType).toBe('Tablet');
    expect(result.os).toBe('android');
  });

  it('still detects the Naver in-app browser', () => {
    stubUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 NAVER(inapp; search; 2000; 12.3.1; 14PRO)'
    );

    const result = buildDeviceResult();
    expect(result.browserName).toBe('Naver');
    expect(result.browserVersion).toBe('12.3.1');
    expect(result.os).toBe('iOS');
  });
});
