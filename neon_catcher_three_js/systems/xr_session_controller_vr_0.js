export class XRSessionController {
  constructor(renderer, audioPool, elements) {
    this.renderer = renderer;
    this.audioPool = audioPool;
    this.el = elements;
    this.vrSupported = false;
    this.arSupported = false;
    this.isARSession = false;
    this.sessionPending = false;
    this.requestedMode = null;
    this._deviceChangeWired = false;
    this._timers = [];

    this._onDeviceChange = () => this.refreshCapabilities();
    this._onEnterVR = () => this._handleLaunchClick('immersive-vr');
    this._onEnterAR = () => this._handleLaunchClick('immersive-ar');
    this._onExitXR = () => { if (this.el.btnExitVR.getAttribute('aria-disabled') !== 'true') this.exitSession(); };
    this._onBeforeXRSelect = (e) => e.preventDefault();
    this.el.btnEnterVR.addEventListener('click', this._onEnterVR);
    this.el.btnExitVR.addEventListener('click', this._onExitXR);
    this.el.btnEnterAR.addEventListener('click', this._onEnterAR);
    if (this.el.toolbar) this.el.toolbar.addEventListener('beforexrselect', this._onBeforeXRSelect);
    this._wireToolbarFallback();
    this.refreshCapabilities();
    this._timers.push(setTimeout(() => this.refreshCapabilities(), 400), setTimeout(() => this.refreshCapabilities(), 1400));
  }

  setStatus(msg) { if (this.el.xrStatus) this.el.xrStatus.textContent = msg; }

  syncButtons() {
    const presenting = this.renderer.xr.isPresenting || !!this.renderer.xr.getSession();
    const { btnEnterVR, btnExitVR, btnEnterAR } = this.el;
    btnEnterVR.setAttribute('aria-disabled', String(presenting || this.sessionPending || !this.vrSupported));
    btnExitVR.setAttribute('aria-disabled', String(!presenting || this.sessionPending));
    btnEnterAR.setAttribute('aria-disabled', String(presenting || this.sessionPending || !this.arSupported));
    btnEnterVR.dataset.active = String(presenting && !this.isARSession);
    btnEnterAR.dataset.active = String(presenting && this.isARSession);
  }

  async refreshCapabilities() {
    if (!window.isSecureContext) {
      this.vrSupported = this.arSupported = false;
      this.setStatus('WebXR needs HTTPS or localhost');
      this.syncButtons();
      return;
    }
    if (!navigator.xr) {
      this.vrSupported = this.arSupported = false;
      this.setStatus('WebXR not detected (use Meta Quest Browser or WebXR Emulator)');
      this.syncButtons();
      return;
    }
    if (!this._deviceChangeWired && navigator.xr.addEventListener) {
      this._deviceChangeWired = true;
      navigator.xr.addEventListener('devicechange', this._onDeviceChange);
    }
    const [vrOk, arOk] = await Promise.all([
      navigator.xr.isSessionSupported('immersive-vr').catch(() => false),
      navigator.xr.isSessionSupported('immersive-ar').catch(() => false),
    ]);
    this.vrSupported = !!vrOk;
    this.arSupported = !!arOk;
    if (!this.renderer.xr.isPresenting) {
      if (this.vrSupported && this.arSupported) this.setStatus('Quest VR & AR Passthrough Ready');
      else if (this.vrSupported) this.setStatus('Quest VR Ready (AR unavailable)');
      else if (this.arSupported) this.setStatus('AR Ready (VR unavailable)');
      else this.setStatus('No XR headset active (select Meta Quest in emulator)');
    }
    this.syncButtons();
  }

  async _handleLaunchClick(mode) {
    const isAR = mode === 'immersive-ar';
    const btn = isAR ? this.el.btnEnterAR : this.el.btnEnterVR;
    if (btn.getAttribute('aria-disabled') === 'true') {
      await this.refreshCapabilities();
      const nowSupported = isAR ? this.arSupported : this.vrSupported;
      if (!nowSupported || this.renderer.xr.isPresenting || this.sessionPending) return;
    }
    await this.startSession(mode);
  }

  async startSession(mode) {
    if (this.sessionPending || this.renderer.xr.getSession() || !navigator.xr) return;
    this.audioPool.unlock();
    this.sessionPending = true;
    this.requestedMode = mode;
    this.syncButtons();
    const isAR = mode === 'immersive-ar';
    const attempts = isAR
      ? [
          { optionalFeatures: ['local-floor', 'bounded-floor', 'hit-test', 'plane-detection', 'hand-tracking', 'dom-overlay'], domOverlay: { root: this.el.overlay } },
          { optionalFeatures: ['local-floor', 'hit-test', 'plane-detection', 'hand-tracking'] },
          {},
        ]
      : [
          { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'] },
          { optionalFeatures: ['local-floor'] },
          {},
        ];

    let session = null;
    let lastErr = null;
    for (let i = 0; i < attempts.length && !session; i++) {
      try { session = await navigator.xr.requestSession(mode, attempts[i]); } catch (err) { lastErr = err; }
    }
    if (!session) {
      this.sessionPending = false;
      this.requestedMode = null;
      this.setStatus(`${isAR ? 'AR' : 'VR'} start failed: ${lastErr?.message || 'unsupported'}`);
      this.syncButtons();
      return;
    }
    try {
      this.renderer.xr.setReferenceSpaceType('local-floor');
      await this.renderer.xr.setSession(session);
    } catch {
      try {
        this.renderer.xr.setReferenceSpaceType('local');
        await this.renderer.xr.setSession(session);
      } catch (err) {
        await session.end().catch(() => {});
        this.setStatus(`XR session attach failed: ${err?.message || 'error'}`);
      }
    } finally {
      this.sessionPending = false;
      this.syncButtons();
    }
  }

  async exitSession() {
    const session = this.renderer.xr.getSession();
    if (!session || this.sessionPending) return;
    this.sessionPending = true;
    this.syncButtons();
    try { await session.end(); } catch (err) { console.warn('XR exit error:', err); }
    finally { this.sessionPending = false; this.syncButtons(); }
  }

  onSessionStart(session) {
    this.isARSession = this.requestedMode === 'immersive-ar' || !!(session && session.environmentBlendMode && session.environmentBlendMode !== 'opaque');
    this.setStatus(this.isARSession ? 'AR Passthrough Active (Press Exit VR or Quest Menu)' : 'Quest VR Active (Press Exit VR or B/Y / Menu)');
    this.syncButtons();
    return this.isARSession;
  }

  onSessionEnd() {
    this.isARSession = false;
    this.requestedMode = null;
    this.syncButtons();
    this.refreshCapabilities();
  }

  _wireToolbarFallback() {
    const bar = this.el.toolbar;
    if (!bar || 'focusGroup' in HTMLElement.prototype) return;
    const btns = [this.el.btnEnterVR, this.el.btnExitVR, this.el.btnEnterAR];
    btns.forEach((b, i) => { b.tabIndex = i === 0 ? 0 : -1; });
    this._onFocusIn = ({ target }) => {
      if (btns.includes(target)) btns.forEach((b) => { b.tabIndex = b === target ? 0 : -1; });
    };
    this._onKeyDown = (e) => {
      const idx = btns.indexOf(document.activeElement);
      if (idx < 0) return;
      const rtl = getComputedStyle(bar).direction === 'rtl';
      let next = -1;
      if (e.key === 'ArrowRight') next = (idx + (rtl ? -1 : 1) + btns.length) % btns.length;
      else if (e.key === 'ArrowLeft') next = (idx + (rtl ? 1 : -1) + btns.length) % btns.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = btns.length - 1;
      if (next >= 0) { e.preventDefault(); btns[next].focus(); }
    };
    bar.addEventListener('focusin', this._onFocusIn);
    bar.addEventListener('keydown', this._onKeyDown);
  }

  dispose() {
    this._timers.forEach((id) => clearTimeout(id));
    this.el.btnEnterVR.removeEventListener('click', this._onEnterVR);
    this.el.btnExitVR.removeEventListener('click', this._onExitXR);
    this.el.btnEnterAR.removeEventListener('click', this._onEnterAR);
    if (this._deviceChangeWired && navigator.xr && navigator.xr.removeEventListener) {
      navigator.xr.removeEventListener('devicechange', this._onDeviceChange);
    }
    if (this.el.toolbar) {
      this.el.toolbar.removeEventListener('beforexrselect', this._onBeforeXRSelect);
      if (this._onFocusIn) {
        this.el.toolbar.removeEventListener('focusin', this._onFocusIn);
        this.el.toolbar.removeEventListener('keydown', this._onKeyDown);
      }
    }
  }
}
