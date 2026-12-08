/**
 * Procedural WebXR Theater Graphic Module: projector_beam_fx.js
 * Stored in theater/images/ and loaded through TheaterObjectPool.
 *
 * Builds the volumetric additive GLSL projector light cone, drifting cinema dust motes,
 * and instanced soft sconce halo billboards so lighting feels warm and atmospheric at 90 FPS.
 */

import * as THREE from 'three';

export const metadata = {
  id: 'projector_beam_fx',
  name: 'Volumetric Projector Beam, Dust Motes & Sconce Glow Halos',
  category: 'atmosphere_fx',
  version: '2.0.0'
};

function createSoftGlowSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 240, 200, 1)');
  g.addColorStop(0.35, 'rgba(255, 200, 110, 0.45)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProjectorBeamFx(options = {}) {
  const beamStart = options.beamStart || new THREE.Vector3(0, 7.12, 10.95);
  const beamEnd = options.beamEnd || new THREE.Vector3(0, 3.85, -9.1);
  const sconceAnchors = Array.isArray(options.sconceAnchors) ? options.sconceAnchors : [];

  const rootGroup = new THREE.Group();
  rootGroup.name = 'ProjectorBeamFx';
  const disposables = [];
  const warmWhite = new THREE.Color(0xfff4dd);

  const glowTex = createSoftGlowSpriteTexture();
  disposables.push(glowTex);

  // 1. Volumetric Projector Beam Cone
  const beamVec = new THREE.Vector3().subVectors(beamEnd, beamStart);
  const beamLen = beamVec.length();

  const beamGeo = new THREE.CylinderGeometry(0.28, 3.9, beamLen, 24, 1, true);
  beamGeo.translate(0, -beamLen * 0.5, 0);
  beamGeo.rotateX(-Math.PI * 0.5);

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xfff1d6) },
      uOpacity: { value: 0.065 },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float edgeFade = pow(abs(dot(vNormalView, vViewDir)), 1.6);
        float lengthFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float shimmer = 0.88 + 0.12 * sin(vUv.y * 18.0 - uTime * 2.4 + vUv.x * 6.2831);
        float alpha = edgeFade * lengthFade * uOpacity * shimmer;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

  const projectorBeam = new THREE.Mesh(beamGeo, beamMat);
  projectorBeam.position.copy(beamStart);
  projectorBeam.lookAt(beamEnd);
  projectorBeam.castShadow = false;
  rootGroup.add(projectorBeam);
  disposables.push(beamGeo, beamMat);

  // 2. Drifting Cinema Dust Motes inside the Beam
  const moteCount = 95;
  const motePositions = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const t = Math.random();
    const spread = THREE.MathUtils.lerp(0.35, 3.8, t);
    motePositions[i * 3] = (Math.random() - 0.5) * spread * 2;
    motePositions[i * 3 + 1] = THREE.MathUtils.lerp(beamStart.y, beamEnd.y, t) + (Math.random() - 0.5) * spread * 0.7;
    motePositions[i * 3 + 2] = THREE.MathUtils.lerp(beamStart.z, beamEnd.z, t);
    motePhases[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xffe4b8,
    size: 0.12,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  rootGroup.add(dustMotes);
  disposables.push(moteGeo, moteMat);

  // 3. Instanced Sconce Halo Glow Quads (1 single draw call for all 10 sconces!)
  let sconceHaloMat = null;
  let haloInst = null;
  let haloGeo = null;

  function setSconceAnchors(anchors = []) {
    if (haloInst) {
      rootGroup.remove(haloInst);
      haloInst.dispose();
      haloInst = null;
    }
    if (haloGeo) {
      haloGeo.dispose();
      haloGeo = null;
    }
    if (!Array.isArray(anchors) || anchors.length === 0) return;

    haloGeo = new THREE.PlaneGeometry(1.55, 1.55);
    if (!sconceHaloMat) {
      sconceHaloMat = new THREE.MeshBasicMaterial({
        map: glowTex,
        color: 0xffb347,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      disposables.push(sconceHaloMat);
    }

    haloInst = new THREE.InstancedMesh(haloGeo, sconceHaloMat, anchors.length);
    const dummy = new THREE.Object3D();
    anchors.forEach((s, idx) => {
      const side = s.side || (s.x < 0 ? -1 : 1);
      dummy.position.set(s.x - side * 0.16, s.y + 0.42, s.z);
      dummy.rotation.set(0, side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      haloInst.setMatrixAt(idx, dummy.matrix);
    });
    haloInst.instanceMatrix.needsUpdate = true;
    rootGroup.add(haloInst);
  }

  if (sconceAnchors.length > 0) {
    setSconceAnchors(sconceAnchors);
  }

  function update(dt, elapsed, state) {
    const {
      bounceColor,
      targetBounceLum = 0.45,
      isPaused = true,
      curtainsCurrent = 0.24,
      houseLightsCurrent = 0.78,
      prefersReducedMotion = false
    } = state || {};

    beamMat.uniforms.uTime.value = elapsed;
    if (bounceColor) {
      beamMat.uniforms.uColor.value.copy(bounceColor).lerp(warmWhite, 0.45);
    }
    beamMat.uniforms.uOpacity.value =
      (isPaused ? 0.025 : 0.068) * (0.5 + targetBounceLum * 0.7) * curtainsCurrent;

    if (sconceHaloMat) {
      sconceHaloMat.opacity = THREE.MathUtils.lerp(0.1, 0.52, houseLightsCurrent);
    }

    if (!prefersReducedMotion && rootGroup.visible) {
      const mArr = moteGeo.attributes.position.array;
      for (let i = 0; i < moteCount; i++) {
        mArr[i * 3 + 1] += Math.sin(elapsed * 0.45 + motePhases[i]) * dt * 0.035;
      }
      moteGeo.attributes.position.needsUpdate = true;
    }
  }

  function dispose() {
    if (haloInst) {
      rootGroup.remove(haloInst);
      try { haloInst.dispose(); } catch (_) {}
      haloInst = null;
    }
    if (haloGeo) {
      try { haloGeo.dispose(); } catch (_) {}
      haloGeo = null;
    }
    for (const d of disposables) {
      try { if (d && typeof d.dispose === 'function') d.dispose(); } catch (_) {}
    }
  }

  rootGroup.userData.controller = {
    setSconceAnchors,
    update,
    dispose
  };

  return rootGroup;
}
