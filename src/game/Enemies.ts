import * as THREE from 'three';
import type { EnemyArchetype, Targetable } from './types';
import type { ProceduralTextures } from '../engine/Textures';
import {
  createBastionModel,
  createCarrierModel,
  createCruiserModel,
  createFrostLancerModel,
  createGoldSeraphModel,
  createHeliosReaperModel,
  createHornetModel,
  createPhantomModel,
  createPylonTurretModel,
  createRivalAceModel,
  createStrikerModel,
  createWaspModel,
  createWhiteFangModel,
  type BossRig,
} from '../engine/Models';
import type { CombatSystem } from './Combat';
import type { VFXSystem } from '../engine/VFX';
import type { AudioEngine } from '../engine/AudioEngine';

let nextTargetId = 1;

export type StandardEnemyKind =
  | 'wasp'
  | 'hornet'
  | 'striker'
  | 'frost_lancer'
  | 'phantom'
  | 'bastion'
  | 'pylon_turret'
  | 'cruiser'
  | 'carrier'
  | 'rival_ace'
  | 'white_fang'
  | 'gold_seraph';

export type BossVariant = 'helios' | 'helios_mk2' | 'archon' | 'leviathan';

export interface EnemySpawnOptions {
  name?: string;
  isMiniBoss?: boolean;
  hpMult?: number;
  scoreValue?: number;
}

export interface BattlePickup {
  mesh: THREE.Group;
  kind: 'repair' | 'overclock';
  age: number;
  life: number;
}

export interface LaserBarrierGate {
  group: THREE.Group;
  z: number;
  orientation: 'horizontal' | 'vertical';
  blockPos: number; // blocked Y (horizontal) or blocked X (vertical)
  halfThickness: number;
  hitPlayer: boolean;
  nearMissed: boolean;
}

export class StandardEnemy implements Targetable {
  public readonly id: number;
  public readonly archetype: EnemyArchetype;
  public readonly name: string;
  public readonly mesh: THREE.Group;
  public hp: number;
  public readonly maxHp: number;
  public shieldHp = 0;
  public maxShieldHp = 0;
  public readonly radius: number;
  public readonly scoreValue: number;
  public alive = true;
  public readonly isBossPart = false;
  public readonly isMiniBoss: boolean;
  public invulnerable = false;
  public hitFlash = 0;

  public readonly homePos: THREE.Vector3;
  public readonly phaseOffset: number;
  public fireTimer: number;
  public droneSpawnTimer = 4.6;
  public age = 0;
  public readonly strafeAmpX: number;
  public readonly strafeAmpY: number;
  public readonly strafeFreq: number;
  public rollAnim = 0;
  public rollTimer = 3.2;

  constructor(
    archetype: StandardEnemyKind,
    mesh: THREE.Group,
    spawnPos: THREE.Vector3,
    homePos: THREE.Vector3,
    hpScale = 1,
    options?: EnemySpawnOptions
  ) {
    this.id = nextTargetId++;
    this.archetype = archetype;
    this.mesh = mesh;
    this.mesh.position.copy(spawnPos);
    this.homePos = homePos.clone();
    this.phaseOffset = Math.random() * Math.PI * 2;
    this.isMiniBoss = Boolean(options?.isMiniBoss);
    const totalHpScale = hpScale * (options?.hpMult ?? 1);

    let defaultName: string;
    let defaultScore: number;

    if (archetype === 'wasp') {
      defaultName = 'WASP-4';
      this.maxHp = Math.round(52 * totalHpScale);
      this.radius = 4.2;
      defaultScore = 350;
      this.fireTimer = 1.0 + Math.random() * 1.0;
      this.strafeAmpX = 14 + Math.random() * 10;
      this.strafeAmpY = 5.5 + Math.random() * 4;
      this.strafeFreq = 1.35 + Math.random() * 0.45;
    } else if (archetype === 'striker') {
      defaultName = 'STRIKER-X';
      this.maxHp = Math.round(98 * totalHpScale);
      this.radius = 4.8;
      defaultScore = 850;
      this.fireTimer = 0.9 + Math.random() * 0.7;
      this.strafeAmpX = 22 + Math.random() * 8;
      this.strafeAmpY = 7.5 + Math.random() * 3.5;
      this.strafeFreq = 1.85 + Math.random() * 0.4;
    } else if (archetype === 'frost_lancer') {
      defaultName = 'FROST LANCER';
      this.maxHp = Math.round(118 * totalHpScale);
      this.radius = 5.1;
      defaultScore = 1150;
      this.fireTimer = 1.05 + Math.random() * 0.55;
      this.strafeAmpX = 25 + Math.random() * 8;
      this.strafeAmpY = 8.0 + Math.random() * 3.5;
      this.strafeFreq = 2.0 + Math.random() * 0.4;
    } else if (archetype === 'phantom') {
      defaultName = 'PHANTOM-9';
      this.maxHp = Math.round(88 * totalHpScale);
      this.radius = this.isMiniBoss ? 6.4 : 4.8;
      defaultScore = 1100;
      this.fireTimer = 1.15 + Math.random() * 0.65;
      this.strafeAmpX = this.isMiniBoss ? 31 : 26 + Math.random() * 8;
      this.strafeAmpY = this.isMiniBoss ? 10.5 : 8.5 + Math.random() * 4;
      this.strafeFreq = this.isMiniBoss ? 1.85 : 2.05 + Math.random() * 0.45;
    } else if (archetype === 'hornet') {
      defaultName = 'HORNET-7';
      this.maxHp = Math.round(122 * totalHpScale);
      this.radius = 5.6;
      defaultScore = 750;
      this.fireTimer = 1.4 + Math.random() * 0.8;
      this.strafeAmpX = 10 + Math.random() * 6;
      this.strafeAmpY = 4 + Math.random() * 3;
      this.strafeFreq = 0.82 + Math.random() * 0.25;
    } else if (archetype === 'bastion') {
      defaultName = 'BASTION FRIGATE';
      this.maxHp = Math.round(215 * totalHpScale);
      this.maxShieldHp = Math.round(135 * totalHpScale);
      this.shieldHp = this.maxShieldHp;
      this.radius = 8.8;
      defaultScore = 1850;
      this.fireTimer = 1.55 + Math.random() * 0.7;
      this.strafeAmpX = 10;
      this.strafeAmpY = 3.2;
      this.strafeFreq = 0.52;
    } else if (archetype === 'pylon_turret') {
      defaultName = 'DEFENSE PYLON';
      this.maxHp = Math.round(220 * totalHpScale);
      this.radius = 7.4;
      defaultScore = 1600;
      this.fireTimer = 1.3 + Math.random() * 0.8;
      this.strafeAmpX = 3.5;
      this.strafeAmpY = 2.2;
      this.strafeFreq = 0.5;
    } else if (archetype === 'carrier') {
      defaultName = 'CARRIER VALHALLA';
      this.maxHp = Math.round(620 * totalHpScale);
      this.radius = 15.2;
      defaultScore = 3600;
      this.fireTimer = 1.7 + Math.random() * 0.5;
      this.droneSpawnTimer = 4.2 + Math.random() * 1.6;
      this.strafeAmpX = 7.5;
      this.strafeAmpY = 2.2;
      this.strafeFreq = 0.34;
    } else if (archetype === 'rival_ace') {
      defaultName = 'BLACK VIPER';
      this.maxHp = Math.round(920 * totalHpScale);
      this.radius = 7.5;
      defaultScore = 6000;
      this.fireTimer = 1.2;
      this.strafeAmpX = 32;
      this.strafeAmpY = 10.5;
      this.strafeFreq = 1.55;
    } else if (archetype === 'white_fang') {
      defaultName = 'WHITE FANG';
      this.maxHp = Math.round(860 * totalHpScale);
      this.radius = 7.4;
      defaultScore = 6200;
      this.fireTimer = 1.35;
      this.strafeAmpX = 30;
      this.strafeAmpY = 11.5;
      this.strafeFreq = 1.72;
    } else if (archetype === 'gold_seraph') {
      defaultName = 'GOLD SERAPH';
      this.maxHp = Math.round(1040 * totalHpScale);
      this.radius = 7.9;
      defaultScore = 7600;
      this.fireTimer = 1.15;
      this.strafeAmpX = 34;
      this.strafeAmpY = 11.0;
      this.strafeFreq = 1.68;
    } else {
      defaultName = 'AEGIS CRUISER';
      this.maxHp = Math.round(390 * totalHpScale);
      this.radius = 12.5;
      defaultScore = 2400;
      this.fireTimer = 1.65 + Math.random() * 0.6;
      this.strafeAmpX = 8;
      this.strafeAmpY = 2.4;
      this.strafeFreq = 0.42;
    }

    this.name = options?.name ?? defaultName;
    this.scoreValue = options?.scoreValue ?? defaultScore;
    this.hp = this.maxHp;
  }

  public getWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    return this.mesh.getWorldPosition(target);
  }
}

export class BossPartTarget implements Targetable {
  public readonly id: number;
  public readonly archetype: EnemyArchetype;
  public readonly name: string;
  public readonly mesh: THREE.Object3D;
  public hp: number;
  public maxHp: number;
  public readonly radius: number;
  public readonly scoreValue: number;
  public alive = true;
  public readonly isBossPart = true;
  public invulnerable = false;
  public hitFlash = 0;
  public fireTimer: number;

  constructor(
    archetype: 'boss_turret' | 'boss_pylon' | 'boss_core',
    name: string,
    mesh: THREE.Object3D,
    maxHp: number,
    radius: number,
    scoreValue: number
  ) {
    this.id = nextTargetId++;
    this.archetype = archetype;
    this.name = name;
    this.mesh = mesh;
    this.hp = maxHp;
    this.maxHp = maxHp;
    this.radius = radius;
    this.scoreValue = scoreValue;
    this.fireTimer = 1.4 + Math.random() * 1.4;
  }

  public getWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    return this.mesh.getWorldPosition(target);
  }
}

export interface BossCallbacks {
  onPhase2: (variant: BossVariant) => void;
  onPhase3: () => void;
  onShieldBroken: () => void;
  onLaserCharge: (dualBeam: boolean) => void;
  onLaserHitPlayer: (damage: number, pos: THREE.Vector3) => void;
  onLaserPerfectDodge: (pos: THREE.Vector3) => void;
  onSummonEscorts: (variant: BossVariant) => void;
  onBossDefeated: (variant: BossVariant) => void;
}

export class HeliosBossController {
  public readonly rig: BossRig;
  public readonly turrets: BossPartTarget[] = [];
  public readonly pylons: BossPartTarget[] = [];
  public readonly core: BossPartTarget;
  public readonly allParts: BossPartTarget[] = [];

  public active = false;
  public dying = false;
  public phase2 = false;
  public phase3 = false;
  public shieldsActive = true;
  public variant: BossVariant = 'helios';

  private readonly vfx: VFXSystem;
  private readonly audio: AudioEngine;
  private readonly combat: CombatSystem;

  private age = 0;
  private deathTimer = 0;
  private deathBlastTimer = 0;
  private irisOpenFactor = 0;
  private escortCooldown = 10;

  // Orbital Hyper-Beam Sweeping Laser state (Dual cross-sweep in Stage 20 Phase 3!)
  private laserState: 'idle' | 'charging' | 'firing' = 'idle';
  private laserTimer = 6.2;
  private laserSweepDir = 1;
  private laserYaw = 0;
  private laserHitCooldown = 0;
  private laserNearMissed = false;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpVel = new THREE.Vector3();
  private readonly baseMaxHps: number[] = [];

  constructor(
    scene: THREE.Scene,
    textures: ProceduralTextures,
    vfx: VFXSystem,
    audio: AudioEngine,
    combat: CombatSystem
  ) {
    this.vfx = vfx;
    this.audio = audio;
    this.combat = combat;

    this.rig = createHeliosReaperModel(textures);
    this.rig.root.visible = false;
    scene.add(this.rig.root);

    this.rig.turretNodes.forEach((node, idx) => {
      const t = new BossPartTarget('boss_turret', `RAIL TURRET 0${idx + 1}`, node, 320, 5.4, 1800);
      this.turrets.push(t);
      this.allParts.push(t);
      this.baseMaxHps.push(320);
    });

    this.rig.pylonNodes.forEach((node, idx) => {
      const p = new BossPartTarget('boss_pylon', `SHIELD PYLON 0${idx + 1}`, node, 280, 5.6, 2000);
      this.pylons.push(p);
      this.allParts.push(p);
      this.baseMaxHps.push(280);
    });

    this.core = new BossPartTarget('boss_core', 'SOLAR CORE', this.rig.coreMesh, 1750, 7.8, 15000);
    this.core.invulnerable = true;
    this.allParts.push(this.core);
    this.baseMaxHps.push(1750);
  }

  public spawn(hpMultiplier = 1, variant: BossVariant = 'helios'): void {
    this.variant = variant;
    this.active = true;
    this.dying = false;
    this.phase2 = false;
    this.phase3 = false;
    this.shieldsActive = true;
    this.age = 0;
    this.deathTimer = 0;
    this.deathBlastTimer = 0;
    this.irisOpenFactor = 0;
    this.escortCooldown = variant === 'leviathan' ? 8.5 : variant === 'archon' ? 9.5 : variant === 'helios_mk2' ? 11.0 : 13.0;
    this.laserState = 'idle';
    this.laserTimer = variant === 'leviathan' ? 4.6 : variant === 'archon' ? 5.0 : variant === 'helios_mk2' ? 5.3 : 6.0;

    const scaleMap: Record<BossVariant, number> = {
      helios: 1.0,
      helios_mk2: 1.08,
      archon: 1.14,
      leviathan: 1.22,
    };

    this.rig.root.visible = true;
    this.rig.root.scale.setScalar(scaleMap[variant]);
    this.rig.root.position.set(0, 78, -320);
    this.rig.root.rotation.set(0, 0, 0);
    this.rig.shieldDome.visible = true;
    this.rig.laserBeam.visible = false;
    this.rig.laserBeam2.visible = false;
    this.rig.laserChargeOrb.visible = false;

    const coreMat = this.rig.coreMesh.material as THREE.MeshBasicMaterial;
    const beamMat = this.rig.laserBeam.material as THREE.MeshBasicMaterial;
    const beamMat2 = this.rig.laserBeam2.material as THREE.MeshBasicMaterial;
    const haloInnerMat = this.rig.haloInnerMesh.material as THREE.MeshBasicMaterial;
    const shieldMat = this.rig.shieldDome.material as THREE.MeshBasicMaterial;

    if (variant === 'leviathan') {
      coreMat.color.setHex(0xff5b38);
      beamMat.color.setHex(0xff3824);
      beamMat2.color.setHex(0xff9a2e);
      haloInnerMat.color.setHex(0xff5238);
      shieldMat.color.setHex(0xff8e5c);
      this.rig.coreLight.color.setHex(0xff4a2b);
    } else if (variant === 'archon') {
      coreMat.color.setHex(0x88f5ff);
      beamMat.color.setHex(0x46dcff);
      beamMat2.color.setHex(0x9ff8ff);
      haloInnerMat.color.setHex(0x69e2ff);
      shieldMat.color.setHex(0x7ef2ff);
      this.rig.coreLight.color.setHex(0x62e8ff);
    } else if (variant === 'helios_mk2') {
      coreMat.color.setHex(0xff8e3c);
      beamMat.color.setHex(0xff4429);
      haloInnerMat.color.setHex(0xff7838);
      shieldMat.color.setHex(0x88e6ff);
      this.rig.coreLight.color.setHex(0xff6b2b);
    } else {
      coreMat.color.setHex(0xffd275);
      beamMat.color.setHex(0xff6229);
      haloInnerMat.color.setHex(0xffb654);
      shieldMat.color.setHex(0x6ee7ff);
      this.rig.coreLight.color.setHex(0xffa442);
    }

    const variantMult =
      variant === 'leviathan'
        ? 1.55
        : variant === 'archon'
          ? 1.32
          : variant === 'helios_mk2'
            ? 1.18
            : 1.0;
    const mult = hpMultiplier * variantMult;
    this.allParts.forEach((part, idx) => {
      part.alive = true;
      part.maxHp = Math.round(this.baseMaxHps[idx] * mult);
      part.hp = part.maxHp;
      part.hitFlash = 0;
      part.mesh.visible = true;
      if (part.archetype === 'boss_turret' || part.archetype === 'boss_pylon') {
        part.mesh.scale.setScalar(1);
      }
    });
    this.core.invulnerable = true;
  }

  public reset(): void {
    this.active = false;
    this.dying = false;
    this.rig.root.visible = false;
    this.rig.laserBeam.visible = false;
    this.rig.laserBeam2.visible = false;
    this.rig.laserChargeOrb.visible = false;
  }

  public getTotalHpRatio(): number {
    let cur = 0;
    let max = 0;
    for (const p of this.allParts) {
      cur += Math.max(0, p.hp);
      max += p.maxHp;
    }
    return max > 0 ? Math.min(1, cur / max) : 0;
  }

  public getAliveTurretCount(): number {
    return this.turrets.filter((t) => t.alive).length;
  }

  public getAlivePylonCount(): number {
    return this.pylons.filter((p) => p.alive).length;
  }

  public handlePartDestroyed(part: BossPartTarget, callbacks: BossCallbacks): void {
    part.alive = false;
    part.getWorldPosition(this.tmpPos);
    const blastColor = this.variant === 'archon' ? 0x69e2ff : 0xff9f38;
    this.vfx.spawnExplosion(this.tmpPos, part.archetype === 'boss_core' ? 3.5 : 1.75, blastColor);
    this.audio.playExplosion(part.archetype === 'boss_core' ? 2.6 : 1.45);

    if (part.archetype === 'boss_turret' || part.archetype === 'boss_pylon') {
      part.mesh.scale.setScalar(0.32);
    }

    if (this.shieldsActive && this.getAlivePylonCount() === 0) {
      this.shieldsActive = false;
      this.core.invulnerable = false;
      this.rig.shieldDome.visible = false;
      this.rig.coreMesh.getWorldPosition(this.tmpPos);
      this.vfx.spawnShockwave(this.tmpPos, 4, 48, 0.72, 0x6ee7ff);
      this.vfx.spawnExplosion(this.tmpPos, 1.8, 0x6ee7ff);
      callbacks.onShieldBroken();
    }

    if (part === this.core) {
      this.dying = true;
      this.deathTimer = 0;
      this.laserState = 'idle';
      this.rig.laserBeam.visible = false;
      this.rig.laserBeam2.visible = false;
      this.rig.laserChargeOrb.visible = false;
      for (const p of this.allParts) p.alive = false;
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerInvulnerable: boolean,
    isRolling: boolean,
    callbacks: BossCallbacks
  ): void {
    if (!this.active) return;
    this.age += dt;

    const isLeviathan = this.variant === 'leviathan';
    const isArchon = this.variant === 'archon';
    const isHighTier = this.variant !== 'helios';
    const haloSpin = (this.phase3 ? 1.85 : this.phase2 ? 1.15 : 0.48) * (isLeviathan ? 1.4 : isArchon ? 1.25 : 1.0);
    this.rig.haloOuter.rotation.z += dt * haloSpin;
    this.rig.haloInner.rotation.z -= dt * haloSpin * 1.75;

    if (this.dying) {
      this.deathTimer += dt;
      this.deathBlastTimer -= dt;
      this.rig.root.position.y -= dt * 6.5;
      this.rig.root.rotation.z += dt * 0.14;
      this.rig.root.rotation.x += dt * 0.08;

      if (this.deathBlastTimer <= 0) {
        this.deathBlastTimer = 0.25;
        const offset = new THREE.Vector3(
          (Math.random() - 0.5) * 72,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 20
        );
        const blastPos = this.rig.root.position.clone().add(offset);
        this.vfx.spawnExplosion(blastPos, 2.3, isArchon ? 0x69e2ff : 0xffa43b);
        this.audio.playExplosion(1.5);
      }

      if (this.deathTimer >= 2.45) {
        const finalPos = this.rig.root.position.clone();
        this.vfx.spawnExplosion(finalPos, 4.5, isArchon ? 0x8ef7ff : 0xffe096);
        this.vfx.spawnShockwave(finalPos, 5, 140, 0.95, isArchon ? 0x69e2ff : 0xffc66d);
        this.audio.playExplosion(2.9);
        this.active = false;
        this.dying = false;
        this.rig.root.visible = false;
        callbacks.onBossDefeated(this.variant);
      }
      return;
    }

    const targetZ = isLeviathan ? -156 : isArchon ? -152 : -148;
    const weaveFreq = (this.phase3 ? 0.9 : this.phase2 ? 0.65 : 0.42) * (isArchon ? 1.15 : 1.0);
    const targetX = Math.sin(this.age * weaveFreq) * (isLeviathan || isArchon ? 26 : 22);
    const targetY = 12 + Math.cos(this.age * 0.55) * 6.5;

    this.rig.root.position.x = THREE.MathUtils.lerp(this.rig.root.position.x, targetX, Math.min(1, dt * 1.4));
    this.rig.root.position.y = THREE.MathUtils.lerp(this.rig.root.position.y, targetY, Math.min(1, dt * 1.3));
    this.rig.root.position.z = THREE.MathUtils.lerp(this.rig.root.position.z, targetZ, Math.min(1, dt * 1.15));
    this.rig.root.rotation.z = -Math.cos(this.age * weaveFreq) * 0.065;

    const hpRatio = this.getTotalHpRatio();
    if (!this.phase2 && hpRatio <= (isLeviathan ? 0.62 : 0.54)) {
      this.phase2 = true;
      this.rig.coreMesh.getWorldPosition(this.tmpPos);
      this.vfx.spawnShockwave(this.tmpPos, 4, 72, 0.8, isArchon ? 0x69e2ff : 0xff5a2b);
      this.audio.playExplosion(1.9);
      callbacks.onPhase2(this.variant);
    }

    // Final Boss Stage 20 Phase 3: SUPERNOVA OVERDRIVE at <= 32% HP!
    if (isLeviathan && !this.phase3 && hpRatio <= 0.32) {
      this.phase3 = true;
      this.rig.coreMesh.getWorldPosition(this.tmpPos);
      this.vfx.spawnShockwave(this.tmpPos, 5, 95, 0.9, 0xffe08a);
      this.vfx.spawnShockwave(this.tmpPos, 3, 75, 0.7, 0xff3824);
      this.audio.playSolarNova();
      callbacks.onPhase3();
    }

    const desiredIris = this.shieldsActive ? 0 : 1;
    this.irisOpenFactor += (desiredIris - this.irisOpenFactor) * Math.min(1, dt * 3.5);
    this.rig.irisPetals.forEach((petal, idx) => {
      const a = (idx / 6) * Math.PI * 2;
      const dist = 3.8 + this.irisOpenFactor * 5.2;
      petal.position.set(Math.cos(a) * dist, Math.sin(a) * dist, 15.8 - this.irisOpenFactor * 1.4);
      petal.rotation.z = a + this.irisOpenFactor * 0.38;
    });

    const pulse = 1 + Math.sin(this.age * (this.phase3 ? 14 : this.phase2 ? 9.5 : 4.5)) * 0.12;
    this.rig.coreMesh.scale.setScalar(pulse);
    this.rig.coreLight.intensity = (this.phase3 ? 15 : 10) + Math.sin(this.age * 7) * 4;
    if (this.shieldsActive) {
      this.rig.shieldDome.rotation.y += dt * 0.55;
      this.rig.shieldDome.rotation.x += dt * 0.25;
      const sMat = this.rig.shieldDome.material as THREE.MeshBasicMaterial;
      sMat.opacity = 0.34 + Math.sin(this.age * 4) * 0.08;
    }

    for (const part of [...this.turrets, ...this.pylons]) {
      if (!part.alive && Math.random() < dt * 8) {
        part.getWorldPosition(this.tmpPos);
        this.vfx.spawnSprite({
          pos: this.tmpPos,
          vel: new THREE.Vector3((Math.random() - 0.5) * 4, 5, 16),
          color: 0x3b2a22,
          life: 0.75,
          startScale: 2.2,
          endScale: 7.5,
          opacity: 0.45,
          isSmoke: true,
        });
      }
    }

    if (this.rig.root.position.z < -205) return;

    if (this.phase2) {
      this.escortCooldown -= dt;
      if (this.escortCooldown <= 0) {
        this.escortCooldown = this.phase3 ? 8.5 : isLeviathan || isArchon ? 10.5 : 13.5;
        callbacks.onSummonEscorts(this.variant);
      }
    }

    const boltColor = isArchon ? 0x62f2ff : isLeviathan ? 0xff4c38 : 0xff5a36;
    for (const t of this.turrets) {
      if (!t.alive) continue;
      t.fireTimer -= dt;
      if (t.fireTimer <= 0) {
        t.fireTimer = (this.phase2 ? 1.38 : 2.0) * (isHighTier ? 0.88 : 1.0) + Math.random() * 0.5;
        t.getWorldPosition(this.tmpPos);
        this.tmpVel.copy(playerPos).sub(this.tmpPos).normalize().multiplyScalar(this.phase2 ? 138 : 114);
        this.combat.spawnEnemyBolt(this.tmpPos, this.tmpVel, isHighTier ? 15 : 13, boltColor, 1.15);
      }
    }

    if (this.phase2 && this.laserState === 'idle') {
      this.core.fireTimer -= dt;
      if (this.core.fireTimer <= 0) {
        this.core.fireTimer = this.phase3 ? 1.55 : isHighTier ? 2.0 : 2.55;
        this.core.getWorldPosition(this.tmpPos);
        const span = this.phase3 || isLeviathan || isArchon ? 3 : 2;
        const volleyColor = isArchon ? 0x7ef2ff : isLeviathan ? 0xff4c38 : 0xffb347;
        for (let k = -span; k <= span; k++) {
          const aim = playerPos.clone().add(new THREE.Vector3(k * 8.2, Math.abs(k) * 2.2 - 3, 0));
          const vel = aim.sub(this.tmpPos).normalize().multiplyScalar(this.phase3 ? 134 : 122);
          this.combat.spawnEnemyBolt(this.tmpPos, vel, 12, volleyColor, 1.1);
        }
      }
    }

    this.updateHyperBeam(dt, playerPos, playerInvulnerable, isRolling, callbacks);
  }

  private updateHyperBeam(
    dt: number,
    playerPos: THREE.Vector3,
    playerInvulnerable: boolean,
    isRolling: boolean,
    callbacks: BossCallbacks
  ): void {
    const isLeviathan = this.variant === 'leviathan';
    const isArchon = this.variant === 'archon';
    const isFast = this.variant !== 'helios';
    const dualBeam = isLeviathan && this.phase3;
    this.laserHitCooldown = Math.max(0, this.laserHitCooldown - dt);
    this.laserTimer -= dt;

    if (this.laserState === 'idle') {
      if (this.laserTimer <= 0) {
        this.laserState = 'charging';
        this.laserTimer = isFast ? 1.45 : 1.65;
        this.laserSweepDir = Math.random() > 0.5 ? 1 : -1;
        this.laserYaw = -this.laserSweepDir * 0.36;
        this.laserNearMissed = false;
        this.rig.laserChargeOrb.visible = true;
        this.audio.playBossCharge();
        callbacks.onLaserCharge(dualBeam);
      }
    } else if (this.laserState === 'charging') {
      const dur = isFast ? 1.45 : 1.65;
      const progress = 1 - Math.max(0, this.laserTimer) / dur;
      const orbScale = 1.2 + progress * 7.2 + Math.sin(this.age * 36) * 0.45;
      this.rig.laserChargeOrb.scale.setScalar(orbScale);
      if (this.laserTimer <= 0) {
        this.laserState = 'firing';
        this.laserTimer = this.phase3 ? 2.6 : this.phase2 ? 2.4 : 2.0;
        this.rig.laserBeam.visible = true;
        this.rig.laserBeam2.visible = dualBeam;
        this.audio.playBossLaser();
      }
    } else if (this.laserState === 'firing') {
      const sweepSpeed = (this.phase3 ? 0.4 : this.phase2 ? 0.35 : 0.28) * (isLeviathan || isArchon ? 1.12 : 1.0);
      this.laserYaw += this.laserSweepDir * sweepSpeed * dt;

      const origin = this.rig.laserBeam.getWorldPosition(this.tmpPos);
      const targetYAngle = THREE.MathUtils.clamp(
        Math.atan2(playerPos.y - origin.y, Math.max(20, playerPos.z - origin.z)),
        -0.25,
        0.22
      );
      this.rig.laserBeam.rotation.set(-targetYAngle, this.laserYaw, 0);
      const pulse = 1 + Math.sin(this.age * 45) * 0.14;
      this.rig.laserBeam.scale.set(pulse, pulse, 1);

      const yawList = [this.laserYaw];
      if (dualBeam) {
        const oppYaw = -this.laserYaw;
        this.rig.laserBeam2.rotation.set(-targetYAngle * 0.85, oppYaw, 0);
        this.rig.laserBeam2.scale.set(pulse, pulse, 1);
        yawList.push(oppYaw);
      }

      const dz = playerPos.z - origin.z;
      if (dz > 0) {
        for (const yaw of yawList) {
          const beamXAtPlayer = origin.x + Math.tan(yaw) * dz;
          const beamYAtPlayer = origin.y + Math.tan(targetYAngle) * dz;
          const dist = Math.hypot(playerPos.x - beamXAtPlayer, playerPos.y - beamYAtPlayer);

          if (isRolling && !this.laserNearMissed && dist < 14.5) {
            this.laserNearMissed = true;
            callbacks.onLaserPerfectDodge(playerPos.clone());
          } else if (!playerInvulnerable && dist < 5.6 && this.laserHitCooldown <= 0) {
            this.laserHitCooldown = 0.32;
            callbacks.onLaserHitPlayer(isLeviathan ? 25 : isFast ? 23 : 22, playerPos.clone());
          }
        }
      }

      if (this.laserTimer <= 0) {
        this.laserState = 'idle';
        this.laserTimer = (this.phase3 ? 4.3 : this.phase2 ? 5.1 : 6.8) * (isFast ? 0.88 : 1.0);
        this.rig.laserBeam.visible = false;
        this.rig.laserBeam2.visible = false;
        this.rig.laserChargeOrb.visible = false;
      }
    }
  }
}

export class EnemyDirector {
  public readonly enemies: StandardEnemy[] = [];
  public readonly pickups: BattlePickup[] = [];
  public readonly laserGates: LaserBarrierGate[] = [];
  public readonly boss: HeliosBossController;

  private readonly scene: THREE.Scene;
  private readonly textures: ProceduralTextures;
  private readonly combat: CombatSystem;
  private readonly vfx: VFXSystem;
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpVel = new THREE.Vector3();

  private readonly pickupCoreGeo = new THREE.OctahedronGeometry(1.65, 0);
  private readonly pickupRingGeo = new THREE.TorusGeometry(2.55, 0.18, 8, 24);
  private readonly gateBarGeo = new THREE.CylinderGeometry(1.1, 1.1, 118, 12);
  private readonly gateCoreGeo = new THREE.CylinderGeometry(0.42, 0.42, 118, 8);

  constructor(
    scene: THREE.Scene,
    textures: ProceduralTextures,
    vfx: VFXSystem,
    audio: AudioEngine,
    combat: CombatSystem
  ) {
    this.scene = scene;
    this.textures = textures;
    this.combat = combat;
    this.vfx = vfx;
    this.boss = new HeliosBossController(scene, textures, vfx, audio, combat);
  }

  public spawnEnemy(
    archetype: StandardEnemyKind,
    homeX: number,
    homeY: number,
    homeZ: number,
    hpScale = 1,
    options?: EnemySpawnOptions
  ): StandardEnemy {
    let mesh: THREE.Group;
    if (archetype === 'wasp') mesh = createWaspModel(this.textures);
    else if (archetype === 'striker') mesh = createStrikerModel(this.textures);
    else if (archetype === 'frost_lancer') mesh = createFrostLancerModel(this.textures);
    else if (archetype === 'phantom') mesh = createPhantomModel(this.textures);
    else if (archetype === 'hornet') mesh = createHornetModel(this.textures);
    else if (archetype === 'bastion') mesh = createBastionModel(this.textures);
    else if (archetype === 'pylon_turret') mesh = createPylonTurretModel(this.textures);
    else if (archetype === 'carrier') mesh = createCarrierModel(this.textures);
    else if (archetype === 'rival_ace') mesh = createRivalAceModel(this.textures);
    else if (archetype === 'white_fang') mesh = createWhiteFangModel(this.textures);
    else if (archetype === 'gold_seraph') mesh = createGoldSeraphModel(this.textures);
    else mesh = createCruiserModel(this.textures);

    if (options?.isMiniBoss && archetype === 'phantom') {
      mesh.scale.setScalar(1.38);
    }

    const spawnPos = new THREE.Vector3(
      homeX + (homeX >= 0 ? 45 : -45),
      homeY + 26,
      homeZ - 165
    );
    const homePos = new THREE.Vector3(homeX, homeY, homeZ);
    const enemy = new StandardEnemy(archetype, mesh, spawnPos, homePos, hpScale, options);
    this.scene.add(mesh);
    this.enemies.push(enemy);
    return enemy;
  }

  public spawnLaserGate(): void {
    const group = new THREE.Group();
    const isHorizontal = Math.random() < 0.65;
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff3b2b,
      transparent: true,
      opacity: 0.66,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfff0d4,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const outer = new THREE.Mesh(this.gateBarGeo, outerMat);
    const core = new THREE.Mesh(this.gateCoreGeo, coreMat);
    if (isHorizontal) {
      outer.rotation.z = Math.PI / 2;
      core.rotation.z = Math.PI / 2;
    }
    group.add(outer, core);

    let blockPos: number;
    if (isHorizontal) {
      blockPos = Math.random() < 0.5 ? 14 : -2;
      group.position.set(0, blockPos, -295);
    } else {
      blockPos = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 14);
      group.position.set(blockPos, 6, -295);
    }

    this.scene.add(group);
    this.laserGates.push({
      group,
      z: -295,
      orientation: isHorizontal ? 'horizontal' : 'vertical',
      blockPos,
      halfThickness: 4.8,
      hitPlayer: false,
      nearMissed: false,
    });
  }

  public spawnPickup(pos: THREE.Vector3, kind: 'repair' | 'overclock'): void {
    const group = new THREE.Group();
    const color = kind === 'repair' ? 0x54e89a : 0x69e2ff;
    const core = new THREE.Mesh(
      this.pickupCoreGeo,
      new THREE.MeshBasicMaterial({ color })
    );
    const ring = new THREE.Mesh(
      this.pickupRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      })
    );
    group.add(core, ring);
    group.position.copy(pos);
    this.scene.add(group);
    this.pickups.push({ mesh: group, kind, age: 0, life: 9.0 });
  }

  public getRivalAces(): StandardEnemy[] {
    return this.enemies.filter(
      (e) =>
        e.alive &&
        (e.archetype === 'rival_ace' ||
          e.archetype === 'white_fang' ||
          e.archetype === 'gold_seraph' ||
          e.isMiniBoss)
    );
  }

  public getAllTargets(): Targetable[] {
    const list: Targetable[] = [];
    for (const e of this.enemies) {
      if (e.alive) list.push(e);
    }
    if (this.boss.active && !this.boss.dying) {
      for (const p of this.boss.allParts) {
        if (p.alive) list.push(p);
      }
    }
    return list;
  }

  public removeEnemy(enemy: StandardEnemy): void {
    enemy.alive = false;
    this.scene.remove(enemy.mesh);
    const idx = this.enemies.indexOf(enemy);
    if (idx !== -1) this.enemies.splice(idx, 1);
  }

  public clearHazards(): void {
    for (const g of this.laserGates) this.scene.remove(g.group);
    this.laserGates.length = 0;
  }

  public clearAll(): void {
    for (const e of this.enemies) this.scene.remove(e.mesh);
    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.enemies.length = 0;
    this.pickups.length = 0;
    this.clearHazards();
    this.boss.reset();
  }

  public update(
    dt: number,
    scrollSpeed: number,
    playerPos: THREE.Vector3,
    playerInvulnerable: boolean,
    isRolling: boolean,
    bossCallbacks: BossCallbacks,
    onPickupCollected: (kind: 'repair' | 'overclock', pos: THREE.Vector3) => void,
    onHazardHitPlayer: (damage: number, pos: THREE.Vector3) => void,
    onHazardPerfectDodge: (pos: THREE.Vector3) => void,
    onCarrierDeployDrone?: (carrierPos: THREE.Vector3) => void
  ): void {
    // 1. Update Standard Enemies, Super-Carriers & Rival Aces
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      e.age += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      const desiredX = THREE.MathUtils.clamp(
        e.homePos.x + Math.sin(e.age * e.strafeFreq + e.phaseOffset) * e.strafeAmpX,
        -42,
        42
      );
      const desiredY = THREE.MathUtils.clamp(
        e.homePos.y + Math.cos(e.age * e.strafeFreq * 0.8 + e.phaseOffset) * e.strafeAmpY,
        -6,
        24
      );
      const desiredZ = e.homePos.z + Math.sin(e.age * 0.55 + e.phaseOffset) * 14;

      const prevX = e.mesh.position.x;
      const isAce =
        e.archetype === 'rival_ace' ||
        e.archetype === 'white_fang' ||
        e.archetype === 'gold_seraph' ||
        e.isMiniBoss;
      const lerpRate =
        e.archetype === 'cruiser' || e.archetype === 'carrier' || e.archetype === 'pylon_turret'
          ? 1.35
          : isAce
            ? 3.85
            : 2.75;
      e.mesh.position.x = THREE.MathUtils.lerp(e.mesh.position.x, desiredX, Math.min(1, dt * lerpRate));
      e.mesh.position.y = THREE.MathUtils.lerp(e.mesh.position.y, desiredY, Math.min(1, dt * lerpRate));
      e.mesh.position.z = THREE.MathUtils.lerp(e.mesh.position.z, desiredZ, Math.min(1, dt * lerpRate * 0.92));

      // Special Visual & Mechanical Behaviors per Archetype
      if (e.archetype === 'phantom') {
        const mats = e.mesh.userData.cloakMats as THREE.Material[] | undefined;
        if (mats) {
          const cloakWave = Math.sin(e.age * (e.isMiniBoss ? 2.8 : 2.4) + e.phaseOffset);
          const opacity = e.hitFlash > 0.1 ? 0.95 : cloakWave > 0.35 ? 0.22 : 0.92;
          for (const m of mats) m.opacity = opacity;
        }
      } else if (e.archetype === 'bastion') {
        const shieldMesh = e.mesh.userData.shieldMesh as THREE.Mesh | undefined;
        if (shieldMesh) {
          shieldMesh.visible = e.shieldHp > 0;
          if (e.shieldHp > 0) {
            shieldMesh.rotation.y += dt * 0.7;
          }
        }
      } else if (e.archetype === 'pylon_turret') {
        const ring = e.mesh.userData.spinRing as THREE.Mesh | undefined;
        if (ring) ring.rotation.z += dt * 1.4;
      } else if (e.archetype === 'gold_seraph') {
        const haloRing = e.mesh.userData.haloRing as THREE.Mesh | undefined;
        if (haloRing) haloRing.rotation.z += dt * 2.4;
      } else if (e.archetype === 'carrier' && onCarrierDeployDrone && e.mesh.position.z > -205) {
        e.droneSpawnTimer -= dt;
        if (e.droneSpawnTimer <= 0) {
          e.droneSpawnTimer = 5.4 + Math.random() * 1.6;
          e.getWorldPosition(this.tmpPos);
          onCarrierDeployDrone(this.tmpPos.clone());
        }
      }

      // Rival Aces perform agile barrel rolls!
      let rollSpin = 0;
      if (isAce) {
        e.rollTimer -= dt;
        if (e.rollTimer <= 0) {
          e.rollTimer = 3.2 + Math.random() * 2.0;
          e.rollAnim = 0.55;
        }
        if (e.rollAnim > 0) {
          e.rollAnim = Math.max(0, e.rollAnim - dt);
          rollSpin = (1 - e.rollAnim / 0.55) * Math.PI * 2;
        }
      }

      const vx = (e.mesh.position.x - prevX) / Math.max(0.001, dt);
      if (e.archetype !== 'pylon_turret') {
        e.mesh.rotation.z = THREE.MathUtils.clamp(-vx * 0.022, -0.82, 0.82) + rollSpin;
        e.mesh.rotation.x = THREE.MathUtils.clamp((playerPos.y - e.mesh.position.y) * 0.006, -0.2, 0.2);
      } else {
        e.mesh.rotation.y += dt * 0.65;
      }

      if (
        (e.archetype === 'cruiser' || e.archetype === 'carrier' || e.archetype === 'bastion' || isAce) &&
        e.hp < e.maxHp * 0.5 &&
        Math.random() < dt * 10
      ) {
        this.vfx.spawnSprite({
          pos: e.mesh.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 1.5, 0)),
          vel: new THREE.Vector3(0, 6, 18),
          color: 0x3b2c25,
          life: 0.72,
          startScale: 2.2,
          endScale: 7.5,
          opacity: 0.45,
          isSmoke: true,
        });
      }

      // Distinct Firing Patterns
      if (e.mesh.position.z > -235) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.getWorldPosition(this.tmpPos);
          if (e.archetype === 'wasp') {
            e.fireTimer = 1.85 + Math.random() * 1.0;
            this.tmpVel.copy(playerPos).sub(this.tmpPos).normalize().multiplyScalar(118);
            this.combat.spawnEnemyBolt(this.tmpPos, this.tmpVel, 10, 0xff5238, 0.85);
          } else if (e.archetype === 'striker') {
            e.fireTimer = 1.45 + Math.random() * 0.65;
            for (const offset of [-3.2, 3.2]) {
              const aim = playerPos.clone().add(new THREE.Vector3(offset, 0, 0));
              const vel = aim.sub(this.tmpPos).normalize().multiplyScalar(138);
              this.combat.spawnEnemyBolt(this.tmpPos, vel, 11, 0xffc857, 0.9);
            }
          } else if (e.archetype === 'frost_lancer') {
            e.fireTimer = 1.4 + Math.random() * 0.55;
            for (const offset of [-4.5, 0, 4.5]) {
              const aim = playerPos.clone().add(new THREE.Vector3(offset, 0, 0));
              const vel = aim.sub(this.tmpPos).normalize().multiplyScalar(156);
              this.combat.spawnEnemyBolt(this.tmpPos, vel, 12, 0x7ef2ff, 0.92);
            }
          } else if (e.archetype === 'phantom') {
            e.fireTimer = (e.isMiniBoss ? 1.25 : 1.55) + Math.random() * 0.5;
            if (e.isMiniBoss) {
              for (const offset of [-4.8, 4.8]) {
                const aim = playerPos.clone().add(new THREE.Vector3(offset, 0, 0));
                const vel = aim.sub(this.tmpPos).normalize().multiplyScalar(158);
                this.combat.spawnEnemyBolt(this.tmpPos, vel, 13, 0x56f5c8, 0.98);
              }
            } else {
              const aim = playerPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, 0));
              const vel = aim.sub(this.tmpPos).normalize().multiplyScalar(152);
              this.combat.spawnEnemyBolt(this.tmpPos, vel, 12, 0x62f2ff, 0.92);
            }
          } else if (e.archetype === 'hornet') {
            e.fireTimer = 2.2 + Math.random() * 0.8;
            for (const spread of [-6.5, 0, 6.5]) {
              const aim = playerPos.clone().add(new THREE.Vector3(spread, 0, 0));
              const vel = aim.sub(this.tmpPos).normalize().multiplyScalar(110);
              this.combat.spawnEnemyBolt(this.tmpPos, vel, 11, 0xff9438, 0.95);
            }
          } else if (e.archetype === 'bastion') {
            e.fireTimer = 1.9 + Math.random() * 0.5;
            for (const side of [-5.2, 5.2]) {
              const gunPos = this.tmpPos.clone().add(new THREE.Vector3(side, 0, 5));
              const vel = playerPos.clone().sub(gunPos).normalize().multiplyScalar(122);
              this.combat.spawnEnemyBolt(gunPos, vel, 14, 0x6ee7ff, 1.15);
            }
          } else if (e.archetype === 'pylon_turret') {
            e.fireTimer = 1.75 + Math.random() * 0.5;
            for (const ang of [-0.14, 0, 0.14]) {
              const aim = playerPos.clone().add(new THREE.Vector3(Math.sin(ang) * 48, Math.cos(ang) * 4 - 4, 0));
              const vel = aim.sub(this.tmpPos).normalize().multiplyScalar(116);
              this.combat.spawnEnemyBolt(this.tmpPos, vel, 13, 0xff4b38, 1.05);
            }
          } else if (e.archetype === 'carrier') {
            e.fireTimer = 1.85 + Math.random() * 0.55;
            for (const side of [-10.5, 0, 10.5]) {
              const gunPos = this.tmpPos.clone().add(new THREE.Vector3(side, 1.5, 10));
              const vel = playerPos.clone().sub(gunPos).normalize().multiplyScalar(120);
              this.combat.spawnEnemyBolt(gunPos, vel, 15, 0xffb347, 1.25);
            }
          } else if (e.archetype === 'rival_ace') {
            const enraged = e.hp < e.maxHp * 0.5;
            e.fireTimer = enraged ? 1.15 : 1.5;
            const spreadCount = enraged ? 2 : 1;
            for (let k = -spreadCount; k <= spreadCount; k++) {
              const aim = playerPos.clone().add(new THREE.Vector3(k * 7.2, Math.abs(k) * 1.8, 0));
              const vel = aim.sub(this.tmpPos).normalize().multiplyScalar(enraged ? 144 : 128);
              this.combat.spawnEnemyBolt(this.tmpPos, vel, 13, 0xff3b2f, 1.05);
            }
          } else if (e.archetype === 'white_fang') {
            const enraged = e.hp < e.maxHp * 0.5;
            e.fireTimer = enraged ? 1.1 : 1.45;
            for (const side of [-2.4, 2.4]) {
              const gunPos = this.tmpPos.clone().add(new THREE.Vector3(side, 0, 5));
              const vel = playerPos.clone().sub(gunPos).normalize().multiplyScalar(enraged ? 168 : 152);
              this.combat.spawnEnemyBolt(gunPos, vel, 14, 0x8ef7ff, 1.0);
            }
          } else if (e.archetype === 'gold_seraph') {
            const enraged = e.hp < e.maxHp * 0.5;
            e.fireTimer = enraged ? 1.05 : 1.38;
            const span = enraged ? 2 : 1;
            for (let k = -span; k <= span; k++) {
              const aim = playerPos.clone().add(new THREE.Vector3(k * 8.0, (k % 2 === 0 ? 1 : -1) * 2.4, 0));
              const vel = aim.sub(this.tmpPos).normalize().multiplyScalar(enraged ? 156 : 140);
              this.combat.spawnEnemyBolt(this.tmpPos, vel, 14, 0xffe084, 1.1);
            }
          } else {
            e.fireTimer = 1.95 + Math.random() * 0.6;
            for (const side of [-8.5, 8.5]) {
              const gunPos = this.tmpPos.clone().add(new THREE.Vector3(side, 0, 6));
              const vel = playerPos.clone().sub(gunPos).normalize().multiplyScalar(116);
              this.combat.spawnEnemyBolt(gunPos, vel, 15, 0xff6b38, 1.25);
            }
          }
        }
      }
    }

    // 2. Update Orbital Laser Barrier Gates
    for (let i = this.laserGates.length - 1; i >= 0; i--) {
      const gate = this.laserGates[i];
      gate.z += scrollSpeed * 0.92 * dt;
      gate.group.position.z = gate.z;

      if (Math.abs(gate.z - playerPos.z) < 5.5) {
        const axisDist =
          gate.orientation === 'horizontal'
            ? Math.abs(playerPos.y - gate.blockPos)
            : Math.abs(playerPos.x - gate.blockPos);

        if (isRolling && !gate.nearMissed && axisDist < gate.halfThickness + 5.5) {
          gate.nearMissed = true;
          onHazardPerfectDodge(playerPos.clone());
        } else if (!playerInvulnerable && !gate.hitPlayer && axisDist < gate.halfThickness) {
          gate.hitPlayer = true;
          onHazardHitPlayer(20, playerPos.clone());
        }
      }

      if (gate.z > 40) {
        this.scene.remove(gate.group);
        this.laserGates.splice(i, 1);
      }
    }

    // 3. Update Magnetized Battle Pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      p.mesh.rotation.y += dt * 3.2;
      p.mesh.rotation.x += dt * 1.6;

      p.mesh.position.z += 48 * dt;
      const toPlayer = this.tmpVel.copy(playerPos).sub(p.mesh.position);
      const dist = toPlayer.length();
      if (dist < 42) {
        p.mesh.position.addScaledVector(toPlayer.normalize(), Math.min(dist, (95 - dist) * 1.8 * dt));
      }

      if (dist < 6.5) {
        onPickupCollected(p.kind, p.mesh.position.clone());
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      } else if (p.age >= p.life || p.mesh.position.z > 32) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }

    // 4. Update Giant Fortress Boss
    this.boss.update(dt, playerPos, playerInvulnerable, isRolling, bossCallbacks);
  }
}
