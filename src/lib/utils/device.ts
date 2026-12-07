/**
 * Device utility for detecting device capabilities
 */

/**
 * Check if the device is a mobile device
 * 
 * @returns Whether the device is mobile
 */
export function isMobile(): boolean {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/**
 * Check if the device is a tablet
 * 
 * @returns Whether the device is a tablet
 */
export function isTablet(): boolean {
  return /(iPad|tablet|Tablet|Android(?!.*Mobile))/i.test(navigator.userAgent);
}

/**
 * Check if the device is a desktop
 * 
 * @returns Whether the device is a desktop
 */
export function isDesktop(): boolean {
  return !isMobile() && !isTablet();
}

/**
 * Check if the device is iOS
 * 
 * @returns Whether the device is iOS
 */
export function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
}

/**
 * Check if the device is Android
 * 
 * @returns Whether the device is Android
 */
export function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

/**
 * Check if the device supports touch
 * 
 * @returns Whether the device supports touch
 */
export function supportsTouch(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

/**
 * Check if the device supports WebP
 * 
 * @returns Promise that resolves to whether the device supports WebP
 */
export async function supportsWebP(): Promise<boolean> {
  if (!self.createImageBitmap) return false;
  
  const webpData = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
  const blob = await fetch(webpData).then(r => r.blob());
  
  return createImageBitmap(blob).then(() => true, () => false);
}

/**
 * Get the device pixel ratio
 * 
 * @returns Device pixel ratio
 */
export function getDevicePixelRatio(): number {
  return window.devicePixelRatio || 1;
}

/**
 * Get the screen dimensions
 * 
 * @returns Screen dimensions
 */
export function getScreenDimensions(): { width: number; height: number } {
  return {
    width: window.screen.width,
    height: window.screen.height
  };
}

/**
 * Get the viewport dimensions
 * 
 * @returns Viewport dimensions
 */
export function getViewportDimensions(): { width: number; height: number } {
  return {
    width: window.innerWidth,
    height: window.innerHeight
  };
}

/**
 * Check if the device is in landscape orientation
 * 
 * @returns Whether the device is in landscape orientation
 */
export function isLandscape(): boolean {
  return window.matchMedia('(orientation: landscape)').matches;
}

/**
 * Check if the device is in portrait orientation
 * 
 * @returns Whether the device is in portrait orientation
 */
export function isPortrait(): boolean {
  return window.matchMedia('(orientation: portrait)').matches;
}

/**
 * Check if the device supports a specific feature
 * 
 * @param feature - Feature to check
 * @returns Whether the device supports the feature
 */
export function supportsFeature(feature: string): boolean {
  return feature in document.documentElement.style;
}

export default {
  isMobile,
  isTablet,
  isDesktop,
  isIOS,
  isAndroid,
  supportsTouch,
  supportsWebP,
  getDevicePixelRatio,
  getScreenDimensions,
  getViewportDimensions,
  isLandscape,
  isPortrait,
  supportsFeature
};