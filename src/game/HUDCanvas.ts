import * as THREE from 'three';
import type { Targetable } from './types';

interface FloatingCallout {
  text: string;
  subtext?: string;
  color: string;
  age: number;
  life: number;
  yOffset: number;
}

export interface HUDRenderState {
  active: boolean;
  camera: THREE.PerspectiveCamera;
  aimX: number; // screen px
  aimY: number; // screen px
  bankAngle: number; // rad
  pitchAngle: number; // rad
  isLocking: boolean;
  lockRadiusPx: number;
  lockedTargets: Targetable[];
  allTargets: Targetable[];
  hitMarkerAlpha: number;
  killMarkerAlpha: number;
  overdriveActive: boolean;
  rollCooldownRatio: number; // 0 = ready, 1 = cooling
}

export class TacticalHUDCanvas {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callouts: FloatingCallout[] = [];
  private readonly projVec = new THREE.Vector3();
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.resize(window.innerWidth, window.innerHeight);
  }

  public resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public pushCallout(text: string, color = '#ffcf70', subtext?: string): void {
    this.callouts.push({
      text,
      subtext,
      color,
      age: 0,
      life: 1.55,
      yOffset: this.callouts.length * 30,
    });
    if (this.callouts.length > 4) this.callouts.shift();
  }

  public clear(): void {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.callouts.length = 0;
  }

  public render(dt: number, elapsed: number, state: HUDRenderState): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    if (!state.active) return;

    const cx = this.width * 0.5;
    const cy = this.height * 0.5;

    // 1. Diegetic Artificial Horizon & Bank Arc (ultra-subtle aviation pitch ladder)
    this.drawFlightHorizon(ctx, cx, cy, state.bankAngle, state.pitchAngle, state.overdriveActive);

    // 2. 3D-Projected Enemy Brackets, Health Micro-Bars & Multi-Lock Diamonds
    const lockCounts = new Map<number, number>();
    for (const lt of state.lockedTargets) {
      lockCounts.set(lt.id, (lockCounts.get(lt.id) ?? 0) + 1);
    }

    for (const target of state.allTargets) {
      if (!target.alive) continue;
      target.getWorldPosition(this.projVec);
      const dist = state.camera.position.distanceTo(this.projVec);
      this.projVec.project(state.camera);

      const inFront = this.projVec.z < 1;
      const sx = (this.projVec.x * 0.5 + 0.5) * this.width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * this.height;
      const onScreen = inFront && sx > 24 && sx < this.width - 24 && sy > 24 && sy < this.height - 24;

      if (onScreen) {
        const locks = lockCounts.get(target.id) ?? 0;
        this.drawTargetBracket(ctx, target, sx, sy, dist, locks, elapsed);
      } else {
        this.drawOffscreenChevron(ctx, cx, cy, inFront ? sx : this.width - sx, inFront ? sy : this.height - sy, target.isBossPart);
      }
    }

    // 3. Precision Aim Reticle & Lock-On Field Circle
    this.drawAimReticle(ctx, state, elapsed);

    // 4. Floating Tactical Callouts
    this.drawCallouts(ctx, dt, cx, cy);
  }

  private drawFlightHorizon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    bank: number,
    pitch: number,
    overdrive: boolean
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-bank * 0.55);

    const alpha = overdrive ? 0.34 : 0.17;
    ctx.strokeStyle = overdrive ? `rgba(105, 217, 232, ${alpha})` : `rgba(244, 239, 230, ${alpha})`;
    ctx.lineWidth = 1;

    const pitchShift = pitch * 95;
    // Left & right horizon wings
    ctx.beginPath();
    ctx.moveTo(-148, pitchShift);
    ctx.lineTo(-92, pitchShift);
    ctx.lineTo(-92, pitchShift + 7);
    ctx.moveTo(148, pitchShift);
    ctx.lineTo(92, pitchShift);
    ctx.lineTo(92, pitchShift + 7);
    ctx.stroke();

    // Subtle upper/lower pitch ladder ticks
    for (const step of [-52, 52]) {
      const y = pitchShift + step;
      ctx.beginPath();
      ctx.moveTo(-116, y);
      ctx.lineTo(-98, y);
      ctx.moveTo(116, y);
      ctx.lineTo(98, y);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawTargetBracket(
    ctx: CanvasRenderingContext2D,
    target: Targetable,
    sx: number,
    sy: number,
    dist: number,
    locks: number,
    elapsed: number
  ): void {
    const isGhostAce = target.archetype === 'phantom' && target.name.startsWith('GHOST');
    const isRival =
      target.archetype === 'rival_ace' ||
      target.archetype === 'white_fang' ||
      target.archetype === 'gold_seraph' ||
      isGhostAce;
    const isPriority =
      target.archetype === 'cruiser' ||
      target.archetype === 'carrier' ||
      target.archetype === 'pylon_turret' ||
      target.archetype === 'bastion';
    const half =
      target.archetype === 'carrier'
        ? 27
        : target.archetype === 'cruiser' || target.archetype === 'boss_core'
          ? 24
          : isRival || target.archetype === 'bastion' || target.archetype === 'pylon_turret'
            ? 21
            : 17;
    const corner = 6;
    const isLocked = locks > 0;
    const isInvuln = target.invulnerable;

    const baseColor = isInvuln
      ? 'rgba(110, 231, 255, 0.58)'
      : isLocked
        ? '#69d9e8'
        : target.archetype === 'gold_seraph'
          ? '#ffe484'
          : isGhostAce
            ? '#56f5c8'
            : target.archetype === 'white_fang' || target.archetype === 'frost_lancer'
              ? '#8ef7ff'
              : target.archetype === 'rival_ace'
                ? '#ff5238'
                : isPriority
                  ? '#ffd275'
                  : target.isBossPart
                    ? '#ffcf70'
                    : 'rgba(242, 169, 59, 0.84)';

    ctx.save();
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = isLocked || isRival || target.archetype === 'carrier' ? 1.8 : 1.25;

    // Crisp military corner brackets
    ctx.beginPath();
    ctx.moveTo(sx - half, sy - half + corner);
    ctx.lineTo(sx - half, sy - half);
    ctx.lineTo(sx - half + corner, sy - half);

    ctx.moveTo(sx + half - corner, sy - half);
    ctx.lineTo(sx + half, sy - half);
    ctx.lineTo(sx + half, sy - half + corner);

    ctx.moveTo(sx - half, sy + half - corner);
    ctx.lineTo(sx - half, sy + half);
    ctx.lineTo(sx - half + corner, sy + half);

    ctx.moveTo(sx + half - corner, sy + half);
    ctx.lineTo(sx + half, sy + half);
    ctx.lineTo(sx + half, sy + half - corner);
    ctx.stroke();

    // Animated Diamond Lock-On Marker when painted by Multi-Lock
    if (isLocked) {
      const pulse = 1 + Math.sin(elapsed * 18) * 0.08;
      const d = (half + 6) * pulse;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#9cf5ff';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-d * 0.72, -d * 0.72, d * 1.44, d * 1.44);
      ctx.restore();

      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#a8f7ff';
      ctx.textAlign = 'center';
      ctx.fillText(locks > 1 ? `LOCK x${locks}` : 'LOCK', sx, sy - half - 10);
    } else if (isInvuln) {
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillStyle = '#8ceaff';
      ctx.textAlign = 'center';
      ctx.fillText('SHIELDED', sx, sy - half - 8);
    } else if (target.archetype === 'boss_core') {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#ff6d4d';
      ctx.textAlign = 'center';
      ctx.fillText('CRITICAL CORE', sx, sy - half - 8);
    } else if (isRival || target.archetype === 'pylon_turret' || target.archetype === 'carrier') {
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = baseColor;
      ctx.textAlign = 'center';
      ctx.fillText(target.name, sx, sy - half - 8);
    }

    // Compact HP micro-bar & distance below target
    const barW = half * 2;
    const hpRatio = Math.max(0, Math.min(1, target.hp / target.maxHp));
    ctx.fillStyle = 'rgba(10, 11, 14, 0.72)';
    ctx.fillRect(sx - half, sy + half + 4, barW, 3);
    ctx.fillStyle = isInvuln ? '#69d9e8' : hpRatio < 0.35 ? '#e84c3d' : '#f2a93b';
    ctx.fillRect(sx - half, sy + half + 4, barW * hpRatio, 3);

    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(244, 239, 230, 0.72)';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(dist)}M`, sx, sy + half + 17);

    ctx.restore();
  }

  private drawOffscreenChevron(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    tx: number,
    ty: number,
    isBoss: boolean
  ): void {
    const angle = Math.atan2(ty - cy, tx - cx);
    const padX = this.width * 0.44;
    const padY = this.height * 0.41;
    const x = cx + Math.cos(angle) * padX;
    const y = cy + Math.sin(angle) * padY;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = isBoss ? 'rgba(232, 76, 61, 0.88)' : 'rgba(242, 169, 59, 0.65)';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawAimReticle(ctx: CanvasRenderingContext2D, state: HUDRenderState, elapsed: number): void {
    const { aimX, aimY, isLocking, lockRadiusPx, hitMarkerAlpha, killMarkerAlpha, overdriveActive } = state;

    ctx.save();
    ctx.translate(aimX, aimY);

    // Multi-Lock Sweeping Paint Field Ring
    const ringRadius = isLocking ? lockRadiusPx : 26;
    ctx.strokeStyle = isLocking
      ? 'rgba(105, 217, 232, 0.72)'
      : overdriveActive
        ? 'rgba(126, 242, 255, 0.5)'
        : 'rgba(244, 239, 230, 0.34)';
    ctx.lineWidth = isLocking ? 1.5 : 1.1;

    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    if (isLocking) {
      // Rotating tactical scan arcs inside lock field
      ctx.save();
      ctx.rotate(elapsed * 2.6);
      ctx.strokeStyle = 'rgba(162, 246, 255, 0.85)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, ringRadius - 5, a, a + 0.38);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Precision Center Crosshair Ticks
    ctx.strokeStyle = isLocking ? '#9cf5ff' : '#fff5e0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0);
    ctx.lineTo(14, 0);
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -6);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 14);
    ctx.stroke();

    // Center pip
    ctx.fillStyle = isLocking ? '#69d9e8' : '#f2a93b';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Hit / Kill Confirmation X-ticks
    if (hitMarkerAlpha > 0.02 || killMarkerAlpha > 0.02) {
      const a = Math.max(hitMarkerAlpha, killMarkerAlpha);
      ctx.strokeStyle =
        killMarkerAlpha > 0.05
          ? `rgba(232, 76, 61, ${a})`
          : `rgba(255, 207, 112, ${a})`;
      ctx.lineWidth = killMarkerAlpha > 0.05 ? 2.2 : 1.6;
      const inner = 7;
      const outer = killMarkerAlpha > 0.05 ? 18 : 14;
      ctx.beginPath();
      ctx.moveTo(-outer, -outer);
      ctx.lineTo(-inner, -inner);
      ctx.moveTo(outer, -outer);
      ctx.lineTo(inner, -inner);
      ctx.moveTo(-outer, outer);
      ctx.lineTo(-inner, inner);
      ctx.moveTo(outer, outer);
      ctx.lineTo(inner, inner);
      ctx.stroke();
    }

    // Subtle Barrel Roll cooldown arc under reticle
    if (state.rollCooldownRatio > 0.01) {
      ctx.strokeStyle = 'rgba(242, 169, 59, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 32, Math.PI * 0.65, Math.PI * 0.65 + (1 - state.rollCooldownRatio) * Math.PI * 0.7);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, dt: number, cx: number, cy: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.age += dt;
      if (c.age >= c.life) {
        this.callouts.splice(i, 1);
        continue;
      }
      const t = c.age / c.life;
      const alpha = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.55) / 0.45);
      const y = cy - 115 - t * 28 + i * 26;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.font = '800 14px "JetBrains Mono", "Pretendard", sans-serif';
      ctx.fillStyle = c.color;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 10;
      ctx.fillText(c.text, cx, y);
      if (c.subtext) {
        ctx.font = '600 11px "Pretendard", sans-serif';
        ctx.fillStyle = '#f4efe6';
        ctx.fillText(c.subtext, cx, y + 16);
      }
      ctx.restore();
    }
  }
}
