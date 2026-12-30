import * as THREE from 'three';
import { POOL_PARK_Y } from '../pools/poolCore';
import type { OverclockUpgradeDef, OverclockUpgradeId } from './types';

interface FloatingCardSlot {
  group: THREE.Group;
  laneX: number;
  upgrade: OverclockUpgradeDef | null;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  frameMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshBasicMaterial;
}

const CARD_LANE_XS = [-6.0, 0.0, 6.0];
const CARD_COLORS = [0x00f5ff, 0xffd426, 0xff2ad4];

/**
 * Prompt h: Floating Post-Boss 3D Holographic Overclock Cards hovering directly over
 * the 3 highway lanes so the player literally drifts into the lane of the upgrade they
 * want without opening a 2D menu or breaking gameplay flow.
 */
export class FloatingOverclockCards {
  private readonly slots: FloatingCardSlot[] = [];
  private active = false;
  private cardZ = -32;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    const planeGeo = new THREE.PlaneGeometry(4.4, 5.4);
    const frameGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(4.65, 5.65, 0.18));
    const beaconGeo = new THREE.CylinderGeometry(1.75, 2.05, 0.12, 6);

    for (let i = 0; i < 3; i++) {
      const group = new THREE.Group();
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 640;
      const ctx = canvas.getContext('2d')!;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;

      const cardMat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const cardMesh = new THREE.Mesh(planeGeo, cardMat);
      group.add(cardMesh);

      const frameMat = new THREE.MeshBasicMaterial({
        color: CARD_COLORS[i],
        transparent: true,
        opacity: 0.95,
      });
      const frame = new THREE.LineSegments(frameGeo, frameMat);
      group.add(frame);

      // Glowing hexagonal lane pad on highway directly below the floating 3D card
      const beaconMat = new THREE.MeshBasicMaterial({
        color: CARD_COLORS[i],
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(0, -2.55, 0);
      group.add(beacon);

      group.position.set(0, POOL_PARK_Y, 0);
      group.visible = false;
      scene.add(group);

      this.slots.push({
        group,
        laneX: CARD_LANE_XS[i],
        upgrade: null,
        canvas,
        ctx,
        texture,
        frameMat,
        beaconMat,
      });
    }
  }

  public isActive(): boolean {
    return this.active;
  }

  public deploy(choices: OverclockUpgradeDef[]): void {
    this.active = true;
    this.cardZ = -34;
    this.elapsed = 0;

    for (let i = 0; i < 3; i++) {
      const slot = this.slots[i];
      const upg = choices[i] ?? choices[0] ?? null;
      slot.upgrade = upg;
      if (upg) {
        this.drawCardFace(slot, upg, i);
        slot.group.position.set(slot.laneX, 2.75, this.cardZ);
        slot.group.rotation.set(0, 0, 0);
        slot.group.scale.setScalar(1.0);
        slot.group.visible = true;
      } else {
        slot.group.visible = false;
        slot.group.position.set(0, POOL_PARK_Y, 0);
      }
    }
  }

  private drawCardFace(slot: FloatingCardSlot, upg: OverclockUpgradeDef, idx: number): void {
    const { ctx, canvas } = slot;
    const accent = idx === 0 ? '#00f5ff' : idx === 1 ? '#ffd426' : '#ff3ad4';
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Translucent holo-plate background
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, 'rgba(6, 18, 42, 0.92)');
    grad.addColorStop(1, 'rgba(12, 8, 32, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(10, 10, canvas.width - 20, canvas.height - 20);

    // Outer holo border
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

    // Header lane pill
    ctx.fillStyle = accent;
    ctx.fillRect(36, 38, canvas.width - 72, 54);
    ctx.fillStyle = '#071022';
    ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`LANE ${idx + 1} // OVERCLOCK`, canvas.width / 2, 75);

    // Upgrade tag
    ctx.fillStyle = accent;
    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(upg.tag.toUpperCase(), canvas.width / 2, 145);

    // Upgrade name (wrapped)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
    const nameWords = upg.name.toUpperCase().split(' ');
    let line = '';
    let y = 215;
    for (const w of nameWords) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 420 && line) {
        ctx.fillText(line, canvas.width / 2, y);
        line = w;
        y += 50;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, canvas.width / 2, y);

    // Description (wrapped)
    ctx.fillStyle = '#d8f3ff';
    ctx.font = '600 28px "Segoe UI", Arial, sans-serif';
    const descWords = upg.description.split(' ');
    line = '';
    y = 355;
    for (const w of descWords) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 420 && line) {
        ctx.fillText(line, canvas.width / 2, y);
        line = w;
        y += 38;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, canvas.width / 2, y);

    // Footer drift callout
    ctx.fillStyle = accent;
    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText('DRIFT INTO LANE TO CLAIM', canvas.width / 2, 585);

    slot.texture.needsUpdate = true;
  }

  /**
   * Advances the 3 floating 3D holographic cards smoothly down the highway lanes.
   * Returns the selected OverclockUpgradeId when the player drifts through a card!
   */
  public update(dt: number, playerX: number, playerZ: number): { pickedId: OverclockUpgradeId; laneX: number } | null {
    if (!this.active) return null;
    this.elapsed += dt;
    // Glide smoothly toward player at a readable drift-selection pace (~7.5 m/s)
    this.cardZ += 7.8 * dt;

    let closestSlot: FloatingCardSlot | null = null;
    let closestDx = Infinity;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.upgrade) continue;
      const dx = Math.abs(playerX - slot.laneX);
      const isHighlighted = dx < 2.8;
      const bob = Math.sin(this.elapsed * 3.6 + i * 1.4) * 0.22;
      slot.group.position.set(slot.laneX, 2.75 + bob, this.cardZ);
      slot.group.rotation.y = Math.sin(this.elapsed * 1.5 + i) * 0.14;
      const targetScale = isHighlighted ? 1.14 : 0.96;
      slot.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), Math.min(1, dt * 10));
      slot.beaconMat.opacity = isHighlighted ? 0.9 : 0.42;

      if (dx < closestDx) {
        closestDx = dx;
        closestSlot = slot;
      }
    }

    // Player drifts through the card lane at playerZ!
    if (this.cardZ >= playerZ - 2.0 && closestSlot && closestSlot.upgrade) {
      const pickedId = closestSlot.upgrade.id;
      const laneX = closestSlot.laneX;
      this.clear();
      return { pickedId, laneX };
    }

    return null;
  }

  public clear(): void {
    this.active = false;
    for (const slot of this.slots) {
      slot.upgrade = null;
      slot.group.visible = false;
      slot.group.position.set(0, POOL_PARK_Y, 0);
    }
  }
}
