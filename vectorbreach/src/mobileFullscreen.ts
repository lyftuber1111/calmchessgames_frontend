import type {
  DeviceType,
  GameScreen,
  MobileFullscreenConfig,
  MobileFullscreenStateSnapshot,
} from './types';

export const CALMCHESS_HOME_URL = 'https://calmchessgames.com';

const DEFAULT_MOBILE_CONFIG: MobileFullscreenConfig = {
  enabled: true,
  autoFullscreenOnSplash: true,
  autoFullscreenOnLaunch: true,
  exitOnXButton: true,
  xButtonReturnUrl: CALMCHESS_HOME_URL,
  swipeLeftTogglesFullscreen: true,
};

const DISABLED_CONFIG: MobileFullscreenConfig = {
  enabled: false,
  autoFullscreenOnSplash: false,
  autoFullscreenOnLaunch: false,
  exitOnXButton: false,
  xButtonReturnUrl: CALMCHESS_HOME_URL,
  swipeLeftTogglesFullscreen: false,
};

const SWIPE_IGNORE_SELECTOR = [
  '#btn-exit-home',
  '#touch-parry-btn',
  '#touch-emp-btn',
  '.touch-action-btn',
  '.hud-btns',
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'label',
].join(', ');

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

export interface MobileFullscreenOptions {
  deviceType: DeviceType;
  initialConfig?: MobileFullscreenConfig;
  getScreen: () => GameScreen;
  onResize: () => void;
  onNotify?: (text: string, tone: 'pink' | 'cyan' | 'amber', duration?: number) => void;
  onStateChange?: (snapshot: MobileFullscreenStateSnapshot) => void;
}

export class MobileFullscreenController {
  private deviceType: DeviceType;
  private config: MobileFullscreenConfig;
  private getScreen: () => GameScreen;
  private onResize: () => void;
  private onNotify?: (text: string, tone: 'pink' | 'cyan' | 'amber', duration?: number) => void;
  private onStateChange?: (snapshot: MobileFullscreenStateSnapshot) => void;

  private immersiveFallbackActive = false;
  private lastKnownActive = false;
  private userExited = false;
  private splashGestureBound = false;
  private exitingToHome = false;
  private touchSwipeTrack: SwipeTrack | null = null;
  private pointerSwipeTrack: SwipeTrack | null = null;
  private lastTouchStartAt = 0;
  private lastSwipeToggleAt = 0;

  private exitBtnEl: HTMLElement | null = null;
  private bound = false;

  constructor(options: MobileFullscreenOptions) {
    this.deviceType = options.deviceType;
    this.getScreen = options.getScreen;
    this.onResize = options.onResize;
    this.onNotify = options.onNotify;
    this.onStateChange = options.onStateChange;

    this.config = this.resolveConfig(options.initialConfig);
    this.applyDeviceClasses();
    this.bind();
    this.syncUI(false);
  }

  private resolveConfig(cfg?: MobileFullscreenConfig): MobileFullscreenConfig {
    if (this.deviceType !== 'mobile') {
      return { ...DISABLED_CONFIG };
    }
    if (!cfg) {
      return { ...DEFAULT_MOBILE_CONFIG };
    }
    return {
      enabled: cfg.enabled !== false,
      autoFullscreenOnSplash: cfg.autoFullscreenOnSplash !== false,
      autoFullscreenOnLaunch: cfg.autoFullscreenOnLaunch !== false,
      exitOnXButton: cfg.exitOnXButton !== false,
      xButtonReturnUrl: cfg.xButtonReturnUrl || CALMCHESS_HOME_URL,
      swipeLeftTogglesFullscreen: cfg.swipeLeftTogglesFullscreen !== false,
    };
  }

  private applyDeviceClasses(): void {
    if (typeof document === 'undefined') return;
    const isMobile = this.deviceType === 'mobile';
    document.documentElement.dataset.deviceType = this.deviceType;
    document.body?.classList.toggle('device-mobile', isMobile);
  }

  applyLevelConfig(cfg?: MobileFullscreenConfig): void {
    this.config = this.resolveConfig(cfg);
    if (!this.isEnabled()) {
      this.immersiveFallbackActive = false;
      this.unbindSplashGesture();
    }
    this.syncUI(false);
  }

  isMobileDevice(): boolean {
    return this.deviceType === 'mobile';
  }

  isEnabled(): boolean {
    return this.deviceType === 'mobile' && this.config.enabled;
  }

  isAutoSplashEnabled(): boolean {
    return this.isEnabled() && this.config.autoFullscreenOnSplash;
  }

  isAutoLaunchEnabled(): boolean {
    return this.isEnabled() && this.config.autoFullscreenOnLaunch;
  }

  isSwipeLeftToggleEnabled(): boolean {
    return this.isEnabled() && this.config.swipeLeftTogglesFullscreen;
  }

  getNativeFullscreenElement(): Element | null {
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

  isActive(): boolean {
    if (!this.isMobileDevice()) return false;
    return Boolean(this.getNativeFullscreenElement() || this.immersiveFallbackActive);
  }

  getSnapshot(): MobileFullscreenStateSnapshot {
    const nativeActive = Boolean(this.getNativeFullscreenElement());
    return {
      enabled: this.isEnabled(),
      active: this.isActive(),
      nativeActive,
      fallbackActive: this.isMobileDevice() && this.immersiveFallbackActive && !nativeActive,
      autoFullscreenOnSplash: this.config.autoFullscreenOnSplash,
      autoFullscreenOnLaunch: this.config.autoFullscreenOnLaunch,
      exitOnXButton: this.config.exitOnXButton,
      xButtonReturnUrl: this.config.xButtonReturnUrl,
      swipeLeftTogglesFullscreen: this.config.swipeLeftTogglesFullscreen,
    };
  }

  private syncUI(triggerResize = false): boolean {
    const active = this.isActive();
    const changed = active !== this.lastKnownActive;
    this.lastKnownActive = active;

    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('mobile-fullscreen-active', active);
      document.body.classList.toggle(
        'mobile-immersive-fullscreen',
        this.isMobileDevice() && this.immersiveFallbackActive
      );
    }

    if (this.exitBtnEl) {
      const title = active
        ? 'Exit Fullscreen & Return to CalmChessGames.com'
        : 'Exit Game & Return to CalmChessGames.com';
      const aria = active
        ? 'Exit fullscreen and return to CalmChessGames.com'
        : 'Exit game and return to CalmChessGames.com';
      this.exitBtnEl.title = title;
      this.exitBtnEl.setAttribute('aria-label', aria);
      if (active) {
        this.exitBtnEl.dataset.fullscreenExitMode = 'true';
      } else {
        delete this.exitBtnEl.dataset.fullscreenExitMode;
      }
    }

    if (triggerResize || changed) {
      this.onResize();
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          this.onResize();
        }, 120);
      }
    }

    this.onStateChange?.(this.getSnapshot());
    return active;
  }

  enter(
    reason = 'splash-launch',
    options: { showBanner?: boolean } = {}
  ): Promise<{ entered: boolean; native: boolean; fallback: boolean; reason: string }> {
    if (!this.isEnabled()) {
      return Promise.resolve({
        entered: false,
        native: false,
        fallback: false,
        reason: 'not-mobile-or-disabled',
      });
    }
    if (
      (reason === 'splash-init' || reason === 'splash-gesture') &&
      !this.config.autoFullscreenOnSplash
    ) {
      return Promise.resolve({
        entered: false,
        native: false,
        fallback: false,
        reason: 'auto-splash-disabled',
      });
    }
    if (reason === 'splash-launch' && !this.config.autoFullscreenOnLaunch) {
      return Promise.resolve({
        entered: false,
        native: false,
        fallback: false,
        reason: 'auto-launch-disabled',
      });
    }
    if (typeof document === 'undefined') {
      return Promise.resolve({
        entered: false,
        native: false,
        fallback: false,
        reason: 'no-document',
      });
    }

    this.userExited = false;
    this.immersiveFallbackActive = true;
    this.syncUI(true);

    const notifyEntered = () => {
      if (options.showBanner) {
        const msg =
          reason === 'swipe-left'
            ? 'FULLSCREEN ON // SWIPE LEFT TO EXIT'
            : 'FULLSCREEN ACTIVE';
        this.onNotify?.(msg, 'cyan', 1.8);
      }
    };

    // Collapse mobile address bar on browsers without native Fullscreen API
    try {
      window.scrollTo(0, 1);
    } catch {
      // ignore scroll restrictions
    }

    if (this.getNativeFullscreenElement()) {
      this.syncUI(true);
      notifyEntered();
      return Promise.resolve({ entered: true, native: true, fallback: false, reason });
    }

    const docEl = document.documentElement as VendorFullscreenElement | null;
    let fsPromise: Promise<void> | void | null = null;
    try {
      if (docEl && typeof docEl.requestFullscreen === 'function') {
        try {
          fsPromise = docEl.requestFullscreen({ navigationUI: 'hide' });
        } catch {
          fsPromise = docEl.requestFullscreen();
        }
      } else if (docEl && typeof docEl.webkitRequestFullscreen === 'function') {
        fsPromise = docEl.webkitRequestFullscreen();
      } else if (docEl && typeof docEl.mozRequestFullScreen === 'function') {
        fsPromise = docEl.mozRequestFullScreen();
      } else if (docEl && typeof docEl.msRequestFullscreen === 'function') {
        fsPromise = docEl.msRequestFullscreen();
      }
    } catch {
      fsPromise = null;
    }

    if (fsPromise && typeof (fsPromise as Promise<void>).then === 'function') {
      return (fsPromise as Promise<void>).then(
        () => {
          this.syncUI(true);
          notifyEntered();
          return { entered: true, native: true, fallback: false, reason };
        },
        (err: unknown) => {
          if (
            docEl &&
            typeof docEl.requestFullscreen === 'function' &&
            err &&
            typeof err === 'object' &&
            (err as { name?: string }).name === 'TypeError'
          ) {
            try {
              const retryP = docEl.requestFullscreen();
              if (retryP && typeof retryP.then === 'function') {
                return retryP.then(
                  () => {
                    this.syncUI(true);
                    notifyEntered();
                    return { entered: true, native: true, fallback: false, reason };
                  },
                  () => {
                    this.syncUI(true);
                    notifyEntered();
                    return { entered: true, native: false, fallback: true, reason };
                  }
                );
              }
            } catch {
              // ignore retry failure
            }
          }
          this.syncUI(true);
          notifyEntered();
          return { entered: true, native: false, fallback: true, reason };
        }
      );
    }

    const nativeNow = Boolean(this.getNativeFullscreenElement());
    this.syncUI(true);
    notifyEntered();
    return Promise.resolve({
      entered: true,
      native: nativeNow,
      fallback: !nativeNow,
      reason,
    });
  }

  exit(
    reason = 'user',
    options: { silent?: boolean } = {}
  ): Promise<{ exited: boolean; reason: string }> {
    const wasActive = this.isActive();
    const nativeEl = this.getNativeFullscreenElement();

    this.userExited = true;
    this.immersiveFallbackActive = false;

    const finalize = () => {
      this.syncUI(true);
      if (wasActive && !options.silent) {
        const msg =
          reason === 'swipe-left'
            ? 'FULLSCREEN OFF // SWIPE LEFT TO ENTER'
            : 'EXITED FULLSCREEN';
        this.onNotify?.(msg, 'amber', 1.8);
      }
      return { exited: wasActive || Boolean(nativeEl), reason };
    };

    if (!nativeEl || typeof document === 'undefined') {
      return Promise.resolve(finalize());
    }

    const doc = document as VendorFullscreenDocument;
    let exitPromise: Promise<void> | void | null = null;
    try {
      if (typeof doc.exitFullscreen === 'function') {
        exitPromise = doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        exitPromise = doc.webkitExitFullscreen();
      } else if (typeof doc.mozCancelFullScreen === 'function') {
        exitPromise = doc.mozCancelFullScreen();
      } else if (typeof doc.msExitFullscreen === 'function') {
        exitPromise = doc.msExitFullscreen();
      }
    } catch {
      exitPromise = null;
    }

    if (exitPromise && typeof (exitPromise as Promise<void>).then === 'function') {
      return (exitPromise as Promise<void>).then(finalize, finalize);
    }
    return Promise.resolve(finalize());
  }

  toggle(
    reason = 'swipe-left'
  ): Promise<{ toggled: boolean; active: boolean; action?: 'entered' | 'exited'; reason: string }> {
    if (!this.isEnabled()) {
      return Promise.resolve({
        toggled: false,
        active: false,
        reason: 'not-mobile-or-disabled',
      });
    }
    if (this.isActive()) {
      return this.exit(reason).then(() => ({
        toggled: true,
        active: false,
        action: 'exited' as const,
        reason,
      }));
    }
    return this.enter(reason, { showBanner: true }).then(() => ({
      toggled: true,
      active: this.isActive(),
      action: 'entered' as const,
      reason,
    }));
  }

  exitAndReturnHome(
    reason = 'x-button'
  ): Promise<{ exitedFullscreen: boolean; navigated: boolean; url: string; reason: string }> {
    const targetUrl = this.config.xButtonReturnUrl || CALMCHESS_HOME_URL;
    if (this.exitingToHome) {
      return Promise.resolve({
        exitedFullscreen: false,
        navigated: false,
        url: targetUrl,
        reason,
      });
    }
    this.exitingToHome = true;

    const hadFullscreen = Boolean(this.isActive() || this.getNativeFullscreenElement());
    const finishNavigation = () => {
      if (typeof window !== 'undefined') {
        window.location.href = targetUrl;
      }
      return {
        exitedFullscreen: hadFullscreen,
        navigated: true,
        url: targetUrl,
        reason,
      };
    };

    if (!hadFullscreen) {
      return Promise.resolve(finishNavigation());
    }

    return Promise.race([
      this.exit(reason, { silent: true }),
      new Promise<void>((resolve) => window.setTimeout(resolve, 180)),
    ]).then(finishNavigation, finishNavigation);
  }

  private isPointInsidePad(clientX: number, clientY: number): boolean {
    if (this.getScreen() !== 'playing' || typeof document === 'undefined') {
      return false;
    }
    const padMargin = 12;
    for (const id of ['touch-aim-pad', 'touch-move-pad']) {
      const el = document.getElementById(id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (
        clientX >= rect.left - padMargin &&
        clientX <= rect.right + padMargin &&
        clientY >= rect.top - padMargin &&
        clientY <= rect.bottom + padMargin
      ) {
        return true;
      }
    }
    return false;
  }

  private isIgnoredSwipeTarget(target: EventTarget | null, clientX: number, clientY: number): boolean {
    if (target instanceof Element && target.closest(SWIPE_IGNORE_SELECTOR)) {
      return true;
    }
    return this.isPointInsidePad(clientX, clientY);
  }

  private evaluateSwipeTrack(track: SwipeTrack, endX: number, endY: number): void {
    if (!this.isSwipeLeftToggleEnabled()) return;
    const now = performance.now();
    if (now - this.lastSwipeToggleAt < 250) return;

    const dx = endX - track.startX;
    const dy = endY - track.startY;
    const elapsedMs = now - track.startTime;
    const minSwipePx = Math.max(60, Math.min(100, (window.innerWidth || 844) * 0.11));

    if (
      dx <= -minSwipePx &&
      Math.abs(dx) >= Math.abs(dy) * 1.45 &&
      Math.abs(dy) <= 115 &&
      elapsedMs <= 750
    ) {
      this.lastSwipeToggleAt = now;
      void this.toggle('swipe-left');
    }
  }

  /**
   * Engages fullscreen immediately at the initial splash screen on mobile:
   * 1. Activates immersive edge-to-edge fullscreen layout and requests native
   *    Fullscreen API (navigationUI: 'hide') right away on startup.
   * 2. If the browser requires a first user gesture to promote native fullscreen,
   *    promotes native fullscreen synchronously on the first touch/pointerdown
   *    anywhere on the splash screen (excluding the X exit button, and respecting
   *    if the user intentionally swiped left to exit).
   */
  activateSplashFullscreen(): boolean {
    if (!this.isAutoSplashEnabled()) return false;
    if (this.userExited) return false;
    if (this.getScreen() !== 'title') return false;

    void this.enter('splash-init');

    if (!this.splashGestureBound && typeof window !== 'undefined') {
      this.splashGestureBound = true;
      // Listen on activation-triggering events (touchend/pointerup/click for touchscreens,
      // pointerdown for mouse) in bubble phase so swipe-left exit runs first and sets userExited.
      window.addEventListener('touchend', this.onSplashFirstGesture, { passive: true });
      window.addEventListener('pointerup', this.onSplashFirstGesture, { passive: true });
      window.addEventListener('click', this.onSplashFirstGesture, { passive: true });
      window.addEventListener('pointerdown', this.onSplashFirstGesture, { passive: true });
    }
    return true;
  }

  private unbindSplashGesture(): void {
    if (!this.splashGestureBound || typeof window === 'undefined') return;
    this.splashGestureBound = false;
    window.removeEventListener('touchend', this.onSplashFirstGesture);
    window.removeEventListener('pointerup', this.onSplashFirstGesture);
    window.removeEventListener('click', this.onSplashFirstGesture);
    window.removeEventListener('pointerdown', this.onSplashFirstGesture);
  }

  private onSplashFirstGesture = (e: Event): void => {
    if (this.getScreen() !== 'title') {
      this.unbindSplashGesture();
      return;
    }
    if (!this.isAutoSplashEnabled() || this.userExited) {
      return;
    }
    // Touch pointerdown does not grant user activation in Chromium; wait for touchend/pointerup/click
    if (e.type === 'pointerdown' && 'pointerType' in e && (e as PointerEvent).pointerType === 'touch') {
      return;
    }
    if (performance.now() - this.lastSwipeToggleAt < 300) {
      return;
    }
    if (e.target instanceof Element && e.target.closest('#btn-exit-home')) {
      return;
    }
    if (!this.getNativeFullscreenElement()) {
      void this.enter('splash-gesture');
    }
  };

  private onFullscreenChange = (): void => {
    const inNative = Boolean(this.getNativeFullscreenElement());
    if (!inNative && this.lastKnownActive) {
      this.immersiveFallbackActive = false;
      this.userExited = true;
    }
    this.syncUI(true);
  };

  private onExitButtonClick = (e: Event): void => {
    e.preventDefault();
    e.stopPropagation();
    void this.exitAndReturnHome('x-button');
  };

  private onTouchStart = (e: TouchEvent): void => {
    this.lastTouchStartAt = performance.now();
    if (!this.isSwipeLeftToggleEnabled()) {
      this.touchSwipeTrack = null;
      return;
    }
    if (!e.touches || e.touches.length !== 1) {
      this.touchSwipeTrack = null;
      return;
    }
    const t = e.changedTouches?.[0] || e.touches[0];
    if (!t) return;
    if (this.isIgnoredSwipeTarget(t.target, t.clientX, t.clientY)) {
      this.touchSwipeTrack = null;
      return;
    }
    this.touchSwipeTrack = {
      id: t.identifier,
      startX: t.clientX,
      startY: t.clientY,
      lastX: t.clientX,
      lastY: t.clientY,
      startTime: performance.now(),
    };
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (!this.touchSwipeTrack) return;
    if (e.touches && e.touches.length > 1) {
      this.touchSwipeTrack = null;
      return;
    }
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.touchSwipeTrack.id) {
        this.touchSwipeTrack.lastX = t.clientX;
        this.touchSwipeTrack.lastY = t.clientY;
        break;
      }
    }
  };

  private onTouchEnd = (e: TouchEvent): void => {
    if (!this.touchSwipeTrack) return;
    const tracked = this.touchSwipeTrack;
    let matched: Touch | null = null;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === tracked.id) {
        matched = t;
        break;
      }
    }
    if (!matched) return;
    this.touchSwipeTrack = null;
    this.evaluateSwipeTrack(tracked, matched.clientX, matched.clientY);
  };

  private onTouchCancel = (): void => {
    this.touchSwipeTrack = null;
  };

  // Fallback for synthetic touch PointerEvents when TouchEvents are not dispatched
  private onPointerDownFallback = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') return;
    if (performance.now() - this.lastTouchStartAt < 50 || this.touchSwipeTrack) return;
    if (!this.isSwipeLeftToggleEnabled()) {
      this.pointerSwipeTrack = null;
      return;
    }
    if (this.isIgnoredSwipeTarget(e.target, e.clientX, e.clientY)) {
      this.pointerSwipeTrack = null;
      return;
    }
    this.pointerSwipeTrack = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      startTime: performance.now(),
    };
  };

  private onPointerMoveFallback = (e: PointerEvent): void => {
    if (!this.pointerSwipeTrack || e.pointerId !== this.pointerSwipeTrack.id) return;
    this.pointerSwipeTrack.lastX = e.clientX;
    this.pointerSwipeTrack.lastY = e.clientY;
  };

  private onPointerUpFallback = (e: PointerEvent): void => {
    if (!this.pointerSwipeTrack || e.pointerId !== this.pointerSwipeTrack.id) return;
    const tracked = this.pointerSwipeTrack;
    this.pointerSwipeTrack = null;
    this.evaluateSwipeTrack(tracked, e.clientX, e.clientY);
  };

  private onPointerCancelFallback = (e: PointerEvent): void => {
    if (this.pointerSwipeTrack && e.pointerId === this.pointerSwipeTrack.id) {
      this.pointerSwipeTrack = null;
    }
  };

  private bind(): void {
    if (this.bound || typeof document === 'undefined' || typeof window === 'undefined') return;
    this.bound = true;

    this.exitBtnEl = document.getElementById('btn-exit-home');
    if (this.exitBtnEl) {
      this.exitBtnEl.addEventListener('click', this.onExitButtonClick);
    }

    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', this.onFullscreenChange);

    window.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: true });
    window.addEventListener('touchend', this.onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', this.onTouchCancel, { passive: true });

    window.addEventListener('pointerdown', this.onPointerDownFallback, { passive: true });
    window.addEventListener('pointermove', this.onPointerMoveFallback, { passive: true });
    window.addEventListener('pointerup', this.onPointerUpFallback, { passive: true });
    window.addEventListener('pointercancel', this.onPointerCancelFallback, { passive: true });
  }

  dispose(): void {
    if (!this.bound || typeof document === 'undefined' || typeof window === 'undefined') return;
    this.bound = false;
    this.unbindSplashGesture();

    if (this.exitBtnEl) {
      this.exitBtnEl.removeEventListener('click', this.onExitButtonClick);
    }

    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', this.onFullscreenChange);

    window.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('touchmove', this.onTouchMove);
    window.removeEventListener('touchend', this.onTouchEnd);
    window.removeEventListener('touchcancel', this.onTouchCancel);

    window.removeEventListener('pointerdown', this.onPointerDownFallback);
    window.removeEventListener('pointermove', this.onPointerMoveFallback);
    window.removeEventListener('pointerup', this.onPointerUpFallback);
    window.removeEventListener('pointercancel', this.onPointerCancelFallback);
  }
}
