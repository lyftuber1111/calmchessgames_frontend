export class DeviceHUD {
  constructor(renderer, onModeChange = null) {
    this.renderer = renderer;
    this.onModeChange = onModeChange;
    this.currentSession = null;
    this.currentXRMode = null;

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.capabilities = {
      desktop: !isTouch,
      mobile: isTouch,
      vr: false,
      ar: false
    };

    this.container = document.createElement('div');
    Object.assign(this.container.style, {
      position: 'fixed',
      bottom: 'max(16px, env(safe-area-inset-bottom))',
      left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: '8px',
      padding: '8px 12px',
      background: 'rgba(15, 18, 25, 0.85)',
      border: '1px solid rgba(255, 255, 255, 0.2)',
      borderRadius: '10px',
      fontSize: '12px',
      color: '#fff',
      pointerEvents: 'auto',
      zIndex: '2000'
    });
    document.body.appendChild(this.container);

    this.renderer.xr.addEventListener('sessionstart', () => {
      const session = this.renderer.xr.getSession();
      this.currentSession = session;
      if (!this.currentXRMode) {
        this.currentXRMode = session?.environmentBlendMode && session.environmentBlendMode !== 'opaque'
          ? 'immersive-ar'
          : 'immersive-vr';
      }
      this._renderBadges();
      if (this.onModeChange) this.onModeChange(this.getActiveModeName());
    });

    this.renderer.xr.addEventListener('sessionend', () => {
      this.currentSession = null;
      this.currentXRMode = null;
      this._renderBadges();
      if (this.onModeChange) this.onModeChange(this.getActiveModeName());
    });

    this._detectAndRender();
  }

  getActiveModeName() {
    if (this.renderer.xr.isPresenting || this.currentXRMode) {
      return this.currentXRMode === 'immersive-ar' ? 'arcore' : 'vr';
    }
    return this.capabilities.mobile ? 'mobile' : 'desktop';
  }

  async _detectAndRender() {
    if ('xr' in navigator) {
      try {
        this.capabilities.vr = await navigator.xr.isSessionSupported('immersive-vr');
      } catch {
        this.capabilities.vr = false;
      }
      try {
        this.capabilities.ar = await navigator.xr.isSessionSupported('immersive-ar');
      } catch {
        this.capabilities.ar = false;
      }
    }
    this._renderBadges();
  }

  _makeBadge(label, supported, active = false, onClick = null) {
    const el = document.createElement(onClick && supported ? 'button' : 'span');
    el.textContent = `${supported ? '●' : '○'} ${label}`;
    Object.assign(el.style, {
      padding: '5px 10px',
      borderRadius: '6px',
      border: active ? '1px solid #4ecdc4' : '1px solid rgba(255,255,255,0.2)',
      background: active
        ? 'rgba(78, 205, 196, 0.25)'
        : supported
          ? 'rgba(255, 255, 255, 0.1)'
          : 'rgba(255, 255, 255, 0.03)',
      color: supported ? '#ffffff' : '#777777',
      cursor: onClick && supported ? 'pointer' : 'default',
      fontSize: '12px',
      fontWeight: supported ? '600' : '400',
      pointerEvents: 'auto'
    });
    if (onClick && supported) {
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
    }
    return el;
  }

  async _exitCurrentSession() {
    if (this.currentSession) {
      await this.currentSession.end();
    }
  }

  async _toggleXRSession(mode) {
    const previousMode = this.currentXRMode;
    if (this.currentSession) {
      await this.currentSession.end();
      if (previousMode === mode) return;
    }

    // Use compact container (not full-screen div) for AR domOverlay so canvas/emulator look controls stay unobstructed
    const options = mode === 'immersive-ar'
      ? {
          optionalFeatures: ['hit-test', 'local-floor', 'dom-overlay'],
          domOverlay: { root: this.container }
        }
      : {
          optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking']
        };

    try {
      this.currentXRMode = mode;
      const session = await navigator.xr.requestSession(mode, options);
      this.currentSession = session;
      await this.renderer.xr.setSession(session);
    } catch (err) {
      this.currentXRMode = null;
      console.warn(`Failed to start ${mode}:`, err);
    }
  }

  _renderBadges() {
    this.container.innerHTML = '';
    const isXR = this.renderer.xr.isPresenting || Boolean(this.currentXRMode);

    this.container.appendChild(
      this._makeBadge(
        'Desktop',
        this.capabilities.desktop,
        !isXR && this.capabilities.desktop,
        isXR && this.capabilities.desktop ? () => this._exitCurrentSession() : null
      )
    );
    this.container.appendChild(
      this._makeBadge(
        'Mobile',
        this.capabilities.mobile,
        !isXR && this.capabilities.mobile,
        isXR && this.capabilities.mobile ? () => this._exitCurrentSession() : null
      )
    );
    this.container.appendChild(
      this._makeBadge(
        isXR && this.currentXRMode === 'immersive-vr' ? 'Exit VR' : 'VR',
        this.capabilities.vr,
        isXR && this.currentXRMode === 'immersive-vr',
        () => this._toggleXRSession('immersive-vr')
      )
    );
    this.container.appendChild(
      this._makeBadge(
        isXR && this.currentXRMode === 'immersive-ar' ? 'Exit AR / ARCore' : 'AR / ARCore',
        this.capabilities.ar,
        isXR && this.currentXRMode === 'immersive-ar',
        () => this._toggleXRSession('immersive-ar')
      )
    );
  }

  dispose() {
    this.container.remove();
  }
}
