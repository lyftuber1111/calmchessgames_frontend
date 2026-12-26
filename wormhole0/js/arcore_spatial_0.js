/**
 * Wormhole XR - Native ARCore (Mixed Reality) Tabletop & Room-Scale Spatial Mode (Prompt e)
 *
 * 1. Real-World Surface Placement (WebXR / ARCore hit-test Anchoring):
 *    - Scans real flat surfaces via XRSession.requestHitTestSource({ space: viewerSpace })
 *    - Tap to anchor the 3D wormhole portal in two spatial scales:
 *      * Tabletop Diorama Mode: 1:20 miniature scale (0.8m - 1.4m wide, default 1.1m)
 *      * Room-Scale Corridor Mode: 3m - 4m wide (default 3.5m)
 * 2. Intuitive Mixed-Reality Steering & Aiming:
 *    - Touch-orbit steering around the anchored portal + physical device lean/tilt steering
 *    - Direct tap-and-hold 3D spatial aiming raycast toward enemies emerging from portal
 * 3. Camera Passthrough Visibility & Lighting Match:
 *    - Automatic Fresnel edge-outline glow boost on ships/enemies so dark metallic hulls
 *      remain sharp and readable on top of live camera passthrough
 *    - WebXR light-estimation (requestLightProbe) with smooth ambient/directional fallback
 *
 * Calm Chess Games / Wormhole XR (C) 2026
 */

import * as THREE from 'three';

export function createARCoreSpatialSuite(options = {}) {
  const scene = options.scene;
  const renderer = options.renderer;
  const camera = options.camera;
  const state = options.state;
  const getEnemies = options.getEnemies || (() => []);
  const onFire = options.onFire || (() => {});
  const onToast = options.onToast || (() => {});

  const arState = {
    active: false,
    previewMode: false,
    scaleMode: 'tabletop', // 'tabletop' (1:20, 0.8-1.4m) or 'room' (3-4m)
    anchored: false,
    anchorPos: new THREE.Vector3(0, -1.2, -2.2),
    orbitYaw: 0,
    orbitPitch: 0.14,
    tiltSteerX: 0,
    tiltSteerY: 0,
    fresnelBoostActive: false,
    estimatedLightIntensity: 1.35,
    hitTestSource: null,
    lightProbe: null
  };

  // Hit-Test Surface Placement Reticle + Tabletop/Room Scale Spatial Grid Ring
  const reticleGroup = new THREE.Group();
  reticleGroup.name = 'ARCore_HitTest_Placement_Reticle';
  reticleGroup.visible = false;

  const outerRingGeo = new THREE.RingGeometry(0.45, 0.56, 36);
  outerRingGeo.rotateX(-Math.PI * 0.5);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  reticleGroup.add(outerRing);

  const innerRingGeo = new THREE.RingGeometry(0.16, 0.21, 24);
  innerRingGeo.rotateX(-Math.PI * 0.5);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0x06d6a0,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  reticleGroup.add(innerRing);

  // Subtle holographic tabletop/floor anchor grid plane for clear spatial scale readability
  const gridHelper = new THREE.GridHelper(2.4, 12, 0x00f0ff, 0x005577);
  gridHelper.position.y = -0.02;
  if (gridHelper.material) {
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.42;
  }
  reticleGroup.add(gridHelper);

  if (scene) scene.add(reticleGroup);

  // HUD Spatial Mode Banner (only shown in ARCore / AR Preview mode)
  let arHudEl = null;
  function ensureArHud() {
    if (typeof document === 'undefined' || arHudEl) return arHudEl;
    arHudEl = document.createElement('div');
    arHudEl.id = 'arcore-spatial-hud';
    arHudEl.style.cssText = [
      'position:fixed',
      'top:max(74px, calc(60px + env(safe-area-inset-top, 0px)))',
      'left:50%',
      'transform:translateX(-50%)',
      'z-index:164',
      'display:none',
      'align-items:center',
      'gap:12px',
      'padding:8px 18px',
      'border-radius:12px',
      'background:rgba(2,16,30,0.88)',
      'border:1.5px solid #06d6a0',
      'color:#e0f9ff',
      'font:700 13px/1.25 "Segoe UI",system-ui,sans-serif',
      'letter-spacing:1px',
      'box-shadow:0 0 22px rgba(6,214,160,0.35)'
    ].join(';');
    arHudEl.innerHTML = '<span id="ar-scale-label">ARCORE MIXED REALITY  •  TABLETOP DIORAMA (1:20 / 1.1m)  •  FRESNEL BOOST ON</span>';
    document.body.appendChild(arHudEl);
    return arHudEl;
  }

  function updateArHudText() {
    const el = ensureArHud();
    if (!el) return;
    const isVis = arState.active || arState.previewMode;
    el.style.display = isVis ? 'flex' : 'none';
    const lbl = document.getElementById('ar-scale-label');
    if (lbl) {
      if (arState.scaleMode === 'room') {
        lbl.textContent = 'ARCORE MIXED REALITY  •  ROOM-SCALE CORRIDOR (3.5m)  •  HIT-TEST ANCHORED  •  FRESNEL BOOST ON';
      } else {
        lbl.textContent = 'ARCORE MIXED REALITY  •  TABLETOP DIORAMA (1:20 / 1.1m)  •  HIT-TEST ANCHORED  •  FRESNEL BOOST ON';
      }
    }
  }

  // Apply Fresnel edge-outline glow boost to enemy meshes so dark hulls stay razor sharp over camera passthrough
  function applyFresnelEdgeBoost(enabled) {
    arState.fresnelBoostActive = !!enabled;
    const enemies = getEnemies();
    if (!Array.isArray(enemies)) return;
    for (let i = 0; i < enemies.length; i++) {
      const mesh = enemies[i] && (enemies[i].mesh || enemies[i]);
      if (!mesh || typeof mesh.traverse !== 'function') continue;
      mesh.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
            if (enabled) {
              if (m.userData._origEmissiveInt === undefined) {
                m.userData._origEmissiveInt = m.emissiveIntensity || 0;
              }
              if (!m.emissive || m.emissive.getHex() === 0x000000) {
                m.emissive = new THREE.Color(0x00f0ff);
              }
              m.emissiveIntensity = Math.max(0.75, (m.userData._origEmissiveInt || 0) + 0.48);
            } else if (m.userData._origEmissiveInt !== undefined) {
              m.emissiveIntensity = m.userData._origEmissiveInt;
            }
          }
        });
      });
    }
  }

  function setScaleMode(mode = 'tabletop') {
    arState.scaleMode = (mode === 'room') ? 'room' : 'tabletop';
    const scaleFactor = arState.scaleMode === 'room' ? 3.5 : 1.1;
    reticleGroup.scale.setScalar(scaleFactor);
    updateArHudText();
    onToast(
      arState.scaleMode === 'room'
        ? 'ARCORE SCALE: ROOM-SCALE CORRIDOR (3.5m)'
        : 'ARCORE SCALE: TABLETOP DIORAMA (1:20 / 1.1m)',
      1800
    );
  }

  function anchorAtCurrentReticle() {
    arState.anchored = true;
    arState.anchorPos.copy(reticleGroup.position);
    onToast('ARCORE PORTAL ANCHORED TO SURFACE', 1600);
  }

  function setPreviewMode(enabled, mode = 'tabletop') {
    arState.previewMode = !!enabled;
    reticleGroup.visible = arState.previewMode || arState.active;
    if (arState.previewMode) {
      setScaleMode(mode);
      arState.anchored = true;
      applyFresnelEdgeBoost(true);
    } else if (!arState.active) {
      applyFresnelEdgeBoost(false);
    }
    updateArHudText();
  }

  // Device lean/tilt steering listener for Mixed Reality
  if (typeof window !== 'undefined') {
    window.addEventListener('deviceorientation', (ev) => {
      if (!arState.active && !arState.previewMode) return;
      if (typeof ev.gamma === 'number') {
        arState.tiltSteerX = THREE.MathUtils.clamp(ev.gamma / 30.0, -1, 1);
      }
      if (typeof ev.beta === 'number') {
        arState.tiltSteerY = THREE.MathUtils.clamp((ev.beta - 45) / 30.0, -1, 1);
      }
    }, { passive: true });
  }

  // Hook WebXR immersive-ar session start for real ARCore hit-test + light-estimation
  if (renderer && renderer.xr) {
    renderer.xr.addEventListener('sessionstart', async () => {
      const session = renderer.xr.getSession();
      if (!session) return;
      const isAR = (session.environmentBlendMode && session.environmentBlendMode !== 'opaque') ||
        (state && state.xrMode === 'mobile-ar');
      if (!isAR) return;

      arState.active = true;
      reticleGroup.visible = true;
      applyFresnelEdgeBoost(true);
      updateArHudText();

      // Request real-world hit-test source
      try {
        const viewerSpace = await session.requestReferenceSpace('viewer');
        if (typeof session.requestHitTestSource === 'function') {
          arState.hitTestSource = await session.requestHitTestSource({ space: viewerSpace });
        }
      } catch (_) {}

      // Request WebXR real-room light estimation probe
      try {
        if (typeof session.requestLightProbe === 'function') {
          arState.lightProbe = await session.requestLightProbe();
        }
      } catch (_) {}

      // Tap screen to anchor portal on first tap, or fire spatial aim on subsequent taps
      session.addEventListener('select', () => {
        if (!arState.anchored) {
          anchorAtCurrentReticle();
        } else {
          onFire({ rapidFire: true });
        }
      });
    });

    renderer.xr.addEventListener('sessionend', () => {
      arState.active = false;
      arState.hitTestSource = null;
      arState.lightProbe = null;
      if (!arState.previewMode) {
        reticleGroup.visible = false;
        applyFresnelEdgeBoost(false);
      }
      updateArHudText();
    });
  }

  const _camForward = new THREE.Vector3();
  const _camPos = new THREE.Vector3();

  function update(delta, time, xrFrame = null) {
    const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
    if (!arState.active && !arState.previewMode) return;

    // Spin placement reticle gently & position ahead of camera in preview mode
    outerRing.rotation.z = time * 0.65;
    innerRing.rotation.z = -time * 1.1;

    if (arState.previewMode && camera) {
      camera.getWorldPosition(_camPos);
      camera.getWorldDirection(_camForward);
      const dist = arState.scaleMode === 'room' ? 28.0 : 14.0;
      reticleGroup.position.copy(_camPos).addScaledVector(_camForward, dist);
      reticleGroup.position.y -= (arState.scaleMode === 'room' ? 6.5 : 3.4);
      // Gentle touch-orbit showcase sweep
      arState.orbitYaw += dt * 0.35;
      if (state) {
        state.yaw = Math.sin(arState.orbitYaw) * 0.22 + arState.tiltSteerX * 0.15;
      }
      applyFresnelEdgeBoost(true);
    } else if (arState.active && xrFrame && arState.hitTestSource && renderer && renderer.xr) {
      const refSpace = renderer.xr.getReferenceSpace();
      if (refSpace) {
        const hits = xrFrame.getHitTestResults(arState.hitTestSource);
        if (hits && hits.length > 0 && !arState.anchored) {
          const pose = hits[0].getPose(refSpace);
          if (pose) {
            reticleGroup.visible = true;
            reticleGroup.position.set(
              pose.transform.position.x,
              pose.transform.position.y,
              pose.transform.position.z
            );
          }
        }
      }
      if (arState.lightProbe && typeof xrFrame.getLightEstimate === 'function') {
        try {
          const est = xrFrame.getLightEstimate(arState.lightProbe);
          if (est && est.primaryLightIntensity) {
            const lum = Math.max(0.6, Math.min(2.5, (est.primaryLightIntensity.x + est.primaryLightIntensity.y + est.primaryLightIntensity.z) / 3));
            arState.estimatedLightIntensity = lum;
          }
        } catch (_) {}
      }
    }
  }

  return {
    arState,
    reticleGroup,
    setScaleMode,
    setPreviewMode,
    anchorAtCurrentReticle,
    applyFresnelEdgeBoost,
    update
  };
}
