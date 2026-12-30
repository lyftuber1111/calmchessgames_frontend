import type { DeviceType } from './types';

interface VendorFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
}

interface VendorFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

interface SwipeTrack {
  id: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  startTime: number;
}

const SWIPE_IGNORE_SELECTOR = [
  '#touch-joypad-zone',
  '#touch-aimpad-zone',
  '.touch-action-cluster',
  'button',
  'a',
  'input',
  'select',
  'textarea',
].join(', ');

export class MobileFullscreenController {
  private readonly isMobile: boolean;
  private readonly onResize: () => void;
  private readonly onToast?: (message: string) => void;
  private immersiveFallback = false;
  private touchSwipe: SwipeTrack | null = null;
  private lastToggleAt = 0;

  constructor(options: {
    deviceType: DeviceType;
    onResize: () => void;
    onToast?: (message: string) => void;
  }) {
    this.isMobile =
      options.deviceType === 'mobile' ||
      (typeof window !== 'undefined' &&
        ((window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
          navigator.maxTouchPoints > 0 ||
          'ontouchstart' in window));
    this.onResize = options.onResize;
    this.onToast = options.onToast;
    this.bind();
  }

  public getNativeFullscreenElement(): Element | null {
    if (typeof document === 'undefined') return null;
    const doc = document as VendorFullscreenDocument;
    return (
      doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      doc.mozFullScreenElement ||
      doc.msFullscreenElement ||
      null
    );
  }

  public isActive(): boolean {
    return Boolean(this.getNativeFullscreenElement() || this.immersiveFallback);
  }

  private syncClasses(): void {
    if (typeof document === 'undefined' || !document.body) return;
    const active = this.isActive();
    document.body.classList.toggle('mobile-fullscreen-active', active);
    document.body.classList.toggle('mobile-immersive-fullscreen', this.immersiveFallback);
    this.onResize();
    window.setTimeout(() => this.onResize(), 120);
  }

  public async enter(showToast = false): Promise<boolean> {
    if (typeof document === 'undefined') return false;
    this.immersiveFallback = true;
    try {
      window.scrollTo(0, 1);
    } catch {
      // ignore
    }

    const docEl = document.documentElement as VendorFullscreenElement | null;
    if (!this.getNativeFullscreenElement() && docEl) {
      try {
        if (typeof docEl.requestFullscreen === 'function') {
          try {
            await docEl.requestFullscreen({ navigationUI: 'hide' });
          } catch {
            await docEl.requestFullscreen();
          }
        } else if (typeof docEl.webkitRequestFullscreen === 'function') {
          await docEl.webkitRequestFullscreen();
        } else if (typeof docEl.mozRequestFullScreen === 'function') {
          await docEl.mozRequestFullScreen();
        } else if (typeof docEl.msRequestFullscreen === 'function') {
          await docEl.msRequestFullscreen();
        }
      } catch {
        // Fallback immersive CSS remains active on iOS / restricted browsers
      }
    }

    this.syncClasses();
    if (showToast) {
      this.onToast?.('FULLSCREEN ON — SWIPE LEFT TO EXIT');
    }
    return true;
  }

  public async exit(showToast = false): Promise<boolean> {
    if (typeof document === 'undefined') return false;
    this.immersiveFallback = false;
    const doc = document as VendorFullscreenDocument;
    if (this.getNativeFullscreenElement()) {
      try {
        if (typeof doc.exitFullscreen === 'function') {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          await doc.webkitExitFullscreen();
        } else if (typeof doc.mozCancelFullScreen === 'function') {
          await doc.mozCancelFullScreen();
        } else if (typeof doc.msExitFullscreen === 'function') {
          await doc.msExitFullscreen();
        }
      } catch {
        // ignore
      }
    }
    this.syncClasses();
    if (showToast) {
      this.onToast?.('FULLSCREEN OFF — SWIPE LEFT TO ENTER');
    }
    return true;
  }

  public async toggle(showToast = true): Promise<boolean> {
    const now = performance.now();
    if (now - this.lastToggleAt < 380) return this.isActive();
    this.lastToggleAt = now;
    if (this.isActive()) {
      await this.exit(showToast);
      return false;
    }
    await this.enter(showToast);
    return true;
  }

  private shouldIgnoreTarget(target: EventTarget | null): boolean {
    if (!target || !(target instanceof Element)) return false;
    return Boolean(target.closest(SWIPE_IGNORE_SELECTOR));
  }

  private bind(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const onFsChange = () => {
      if (!this.getNativeFullscreenElement()) {
        this.immersiveFallback = false;
      }
      this.syncClasses();
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);

    // Swipe-left gesture toggles fullscreen ON / OFF anywhere outside touch pads & buttons
    window.addEventListener(
      'touchstart',
      (e) => {
        if (!this.isMobile || e.touches.length !== 1) {
          this.touchSwipe = null;
          return;
        }
        if (this.shouldIgnoreTarget(e.target)) {
          this.touchSwipe = null;
          return;
        }
        const t = e.touches[0];
        this.touchSwipe = {
          id: t.identifier,
          startX: t.clientX,
          startY: t.clientY,
          lastX: t.clientX,
          lastY: t.clientY,
          startTime: performance.now(),
        };
      },
      { passive: true },
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (!this.touchSwipe) return;
        for (let i = 0; i < e.touches.length; i++) {
          const t = e.touches[i];
          if (t.identifier === this.touchSwipe.id) {
            this.touchSwipe.lastX = t.clientX;
            this.touchSwipe.lastY = t.clientY;
            break;
          }
        }
      },
      { passive: true },
    );

    const onTouchFinish = (e: TouchEvent) => {
      if (!this.touchSwipe) return;
      let matched: Touch | null = null;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.touchSwipe.id) {
          matched = e.changedTouches[i];
          break;
        }
      }
      if (!matched) return;
      const dx = matched.clientX - this.touchSwipe.startX;
      const dy = matched.clientY - this.touchSwipe.startY;
      const dtMs = performance.now() - this.touchSwipe.startTime;
      this.touchSwipe = null;

      // Crisp horizontal swipe-left: >= 65px left, mostly horizontal, under 700ms
      if (dx <= -65 && Math.abs(dx) > Math.abs(dy) * 1.45 && dtMs <= 700) {
        void this.toggle(true);
      }
    };

    window.addEventListener('touchend', onTouchFinish, { passive: true });
    window.addEventListener('touchcancel', () => {
      this.touchSwipe = null;
    }, { passive: true });
  }
}
