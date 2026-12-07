
import { isMobile, isTablet, isDesktop } from './device';

describe('Device Type', () => {
  it('should return true for mobile devices', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 13_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Mobile/15E148 Safari/604.1',
      writable: true
    });
    expect(isMobile()).toBe(true);
    expect(isTablet()).toBe(false);
    expect(isDesktop()).toBe(false);
  });

  it('should return true for tablet devices', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPad; CPU OS 13_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/83.0.4103.88 Mobile/15E148 Safari/604.1',
      writable: true
    });
    expect(isMobile()).toBe(true);
    expect(isTablet()).toBe(true);
    expect(isDesktop()).toBe(false);
  });

  it('should return true for desktop devices', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/86.0.4240.198 Safari/537.36',
      writable: true
    });
    expect(isMobile()).toBe(false);
    expect(isTablet()).toBe(false);
    expect(isDesktop()).toBe(true);
  });
});
