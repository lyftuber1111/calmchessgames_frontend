import type { DeviceType } from '../src/types';
import type { DeviceLevelPack } from './levelTypes';

const VALID_DEVICES: readonly DeviceType[] = ['desktop', 'mobile', 'vr', 'ar'];

export function isValidDeviceType(val: string | null | undefined): val is DeviceType {
  return typeof val === 'string' && (VALID_DEVICES as readonly string[]).includes(val);
}

/**
 * Detects the active device type ('desktop' | 'mobile' | 'vr' | 'ar'):
 * 1. Explicit URL override (?device=desktop|mobile|vr|ar)
 * 2. Pre-detected window.__TITAN_DRIFT_DEVICE__ set by index.html bootstrapper
 * 3. WebXR / XR headset user-agent heuristics (AR vs VR)
 * 4. Mobile / coarse-pointer / touch-first heuristics
 * 5. Default: 'desktop'
 */
export async function detectDeviceType(): Promise<DeviceType> {
  try {
    const params = new URLSearchParams(window.location.search);
    const override = params.get('device')?.toLowerCase();
    if (isValidDeviceType(override)) {
      window.__TITAN_DRIFT_DEVICE__ = override;
      document.documentElement.dataset.deviceType = override;
      return override;
    }
  } catch {
    // Ignore URL parsing issues in restricted contexts
  }

  if (isValidDeviceType(window.__TITAN_DRIFT_DEVICE__)) {
    document.documentElement.dataset.deviceType = window.__TITAN_DRIFT_DEVICE__;
    return window.__TITAN_DRIFT_DEVICE__;
  }

  const ua = navigator.userAgent || '';
  const xr = (navigator as Navigator & { xr?: { isSessionSupported?: (mode: string) => Promise<boolean> } }).xr;
  if (xr && typeof xr.isSessionSupported === 'function') {
    try {
      if (await xr.isSessionSupported('immersive-ar')) {
        window.__TITAN_DRIFT_DEVICE__ = 'ar';
        document.documentElement.dataset.deviceType = 'ar';
        return 'ar';
      }
      if (await xr.isSessionSupported('immersive-vr')) {
        window.__TITAN_DRIFT_DEVICE__ = 'vr';
        document.documentElement.dataset.deviceType = 'vr';
        return 'vr';
      }
    } catch {
      // Ignore WebXR permission/feature-policy denials
    }
  }

  if (/HoloLens|MagicLeap|Rokid|XREAL|Nreal/i.test(ua)) {
    window.__TITAN_DRIFT_DEVICE__ = 'ar';
    document.documentElement.dataset.deviceType = 'ar';
    return 'ar';
  }
  if (/Oculus|Quest|Pico|Vive|Valve Index|WebVR|VRBrowser/i.test(ua)) {
    window.__TITAN_DRIFT_DEVICE__ = 'vr';
    document.documentElement.dataset.deviceType = 'vr';
    return 'vr';
  }

  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const narrow = window.innerWidth <= 900 || window.innerHeight <= 460;
  const detected: DeviceType = mobileUa || (coarse && narrow) ? 'mobile' : 'desktop';

  window.__TITAN_DRIFT_DEVICE__ = detected;
  document.documentElement.dataset.deviceType = detected;
  return detected;
}

/**
 * Dynamically loads the device-specific level pack from levels/<device>/index.ts.
 */
export async function loadDeviceLevelPack(deviceType: DeviceType): Promise<DeviceLevelPack> {
  switch (deviceType) {
    case 'mobile': {
      const mod = await import('./mobile/index');
      return mod.MOBILE_LEVEL_PACK;
    }
    case 'vr': {
      const mod = await import('./vr/index');
      return mod.VR_LEVEL_PACK;
    }
    case 'ar': {
      const mod = await import('./ar/index');
      return mod.AR_LEVEL_PACK;
    }
    case 'desktop':
    default: {
      const mod = await import('./desktop/index');
      return mod.DESKTOP_LEVEL_PACK;
    }
  }
}
