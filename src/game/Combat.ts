import * as THREE from 'three';
import type { Targetable } from './types';
import type { VFXSystem } from '../engine/VFX';

export interface PlayerBolt {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  damage: number;
  age: number;
  life: number;
  piercing: boolean;
  hitIds: Set<number>;
}

export interface HomingMissile {
  mesh: THREE.Group;
  vel: THREE.Vector3;
  target: Targetable | null;
  damage: number;
  age: number;
  life: number;
  smokeTimer: number;
  arcSide: number;
  arcUp: number;
}

export interface EnemyBolt {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  damage: number;
  age: number;
  life: number;
  radius: number;
  nearMissed: boolean;
}

export class CombatSystem {
  private readonly scene: THREE.Scene;
  private readonly vfx: VFXSystem;

  public readonly playerBolts: PlayerBolt[] = [];
  public readonly missiles: HomingMissile[] = [];
  public readonly enemyBolts: EnemyBolt[] = [];

  private readonly boltGeo = new THREE.CylinderGeometry(0.14, 0.14, 5.4, 6);
  private readonly railGeo = new THREE.CylinderGeometry(0.22, 0.22, 12.5, 6);
  private readonly enemyBoltGeo = new THREE.SphereGeometry(0.68, 8, 8);
  private readonly missileBodyGeo = new THREE.CylinderGeometry(0.16, 0.2, 2.2, 6);
  private readonly missileGlowGeo = new THREE.SphereGeometry(0.42, 8, 8);

  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpTargetPos = new THREE.Vector3();

  constructor(scene: THREE.Scene, vfx: VFXSystem) {
    this.scene = scene;
    this.vfx = vfx;
    this.boltGeo.rotateX(Math.PI / 2);
    this.railGeo.rotateX(Math.PI / 2);
    this.missileBodyGeo.rotateX(Math.PI / 2);
  }

  public spawnPlayerBolt(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    speed: number,
    damage: number,
    color: number,
    piercing = false
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(piercing ? this.railGeo : this.boltGeo, mat);
    mesh.position.copy(origin);
    mesh.lookAt(this.tmpVec.copy(origin).add(direction));
    this.scene.add(mesh);

    this.playerBolts.push({
      mesh,
      vel: direction.clone().normalize().multiplyScalar(speed),
      damage,
      age: 0,
      life: 1.55,
      piercing,
      hitIds: new Set(),
    });
  }

  public spawnHomingMissile(
    origin: THREE.Vector3,
    target: Targetable | null,
    damage: number,
    slotIndex: number,
    totalInSalvo: number
  ): void {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xe6dfd3,
      roughness: 0.35,
      metalness: 0.7,
    });
    const body = new THREE.Mesh(this.missileBodyGeo, bodyMat);
    group.add(body);

    const glow = new THREE.Mesh(
      this.missileGlowGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffc66d,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.95,
      })
    );
    glow.position.z = 1.15;
    group.add(glow);

    group.position.copy(origin);
    this.scene.add(group);

    // Classic Macross / Ace Combat fan-out curve before snapping onto target!
    const spreadAngle =
      totalInSalvo > 1
        ? ((slotIndex / (totalInSalvo - 1)) - 0.5) * 2.2
        : (Math.random() - 0.5) * 1.4;
    const arcSide = Math.sin(spreadAngle) * (46 + Math.random() * 24);
    const arcUp = Math.cos(spreadAngle) * (24 + Math.random() * 20) - 6;

    const initialVel = new THREE.Vector3(arcSide, arcUp, -65);

    this.missiles.push({
      mesh: group,
      vel: initialVel,
      target,
      damage,
      age: 0,
      life: 3.4,
      smokeTimer: 0,
      arcSide,
      arcUp,
    });
  }

  public spawnEnemyBolt(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    damage: number,
    color = 0xff5238,
    radius = 0.95
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.enemyBoltGeo, mat);
    mesh.position.copy(origin);
    mesh.scale.setScalar(radius);
    this.scene.add(mesh);

    this.enemyBolts.push({
      mesh,
      vel: velocity.clone(),
      damage,
      age: 0,
      life: 4.5,
      radius: radius * 1.35,
      nearMissed: false,
    });
  }

  public clearEnemyFire(): number {
    const cleared = this.enemyBolts.length;
    for (const b of this.enemyBolts) {
      this.vfx.spawnHitSparks(b.mesh.position, 0x7ef2ff, 3);
      this.scene.remove(b.mesh);
    }
    this.enemyBolts.length = 0;
    return cleared;
  }

  public clearAll(): void {
    for (const b of this.playerBolts) this.scene.remove(b.mesh);
    for (const m of this.missiles) this.scene.remove(m.mesh);
    for (const e of this.enemyBolts) this.scene.remove(e.mesh);
    this.playerBolts.length = 0;
    this.missiles.length = 0;
    this.enemyBolts.length = 0;
  }

  public update(
    dt: number,
    targets: Targetable[],
    playerPos: THREE.Vector3,
    playerInvulnerable: boolean,
    isRolling: boolean,
    onTargetHit: (target: Targetable, damage: number, impactPos: THREE.Vector3, isMissile: boolean) => void,
    onPlayerHit: (damage: number, impactPos: THREE.Vector3) => void,
    onPerfectDodge: (pos: THREE.Vector3) => void
  ): void {
    // 1. Update Player Primary Bolts
    for (let i = this.playerBolts.length - 1; i >= 0; i--) {
      const b = this.playerBolts[i];
      b.age += dt;
      b.mesh.position.addScaledVector(b.vel, dt);

      let remove = b.age >= b.life || b.mesh.position.z < -420;

      if (!remove) {
        for (const t of targets) {
          if (!t.alive || b.hitIds.has(t.id)) continue;
          t.getWorldPosition(this.tmpTargetPos);
          const hitDist = t.radius + 1.8;
          if (b.mesh.position.distanceToSquared(this.tmpTargetPos) <= hitDist * hitDist) {
            b.hitIds.add(t.id);
            onTargetHit(t, b.damage, b.mesh.position.clone(), false);
            if (!b.piercing) {
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        this.scene.remove(b.mesh);
        this.playerBolts.splice(i, 1);
      }
    }

    // 2. Update Itano-Circus Homing Missiles
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.age += dt;

      // Acquire live fallback target if original died mid-flight
      if (!m.target || !m.target.alive) {
        let best: Targetable | null = null;
        let bestDist = Infinity;
        for (const t of targets) {
          if (!t.alive || t.invulnerable) continue;
          t.getWorldPosition(this.tmpTargetPos);
          const d = m.mesh.position.distanceToSquared(this.tmpTargetPos);
          if (d < bestDist) {
            bestDist = d;
            best = t;
          }
        }
        m.target = best;
      }

      const maxSpeed = 245;
      if (m.target && m.target.alive) {
        m.target.getWorldPosition(this.tmpTargetPos);
        const desired = this.tmpVec.copy(this.tmpTargetPos).sub(m.mesh.position).normalize();
        // Smooth launch curve for first 0.22s, then razor-tight homing turn!
        const turnRate = m.age < 0.22 ? 3.5 : 13.5;
        const desiredVel = desired.multiplyScalar(maxSpeed);
        m.vel.lerp(desiredVel, Math.min(1, dt * turnRate));
      } else {
        m.vel.lerp(this.tmpVec.set(0, 0, -maxSpeed), Math.min(1, dt * 4));
      }

      m.mesh.position.addScaledVector(m.vel, dt);
      m.mesh.lookAt(this.tmpVec.copy(m.mesh.position).add(m.vel));

      // Billowing smoke ribbon emission
      m.smokeTimer += dt;
      if (m.smokeTimer >= 0.018) {
        m.smokeTimer = 0;
        this.vfx.spawnMissileSmoke(m.mesh.position);
      }

      let detonate = m.age >= m.life || m.mesh.position.z < -460;
      if (!detonate) {
        for (const t of targets) {
          if (!t.alive) continue;
          t.getWorldPosition(this.tmpTargetPos);
          const hitDist = t.radius + 3.2;
          if (m.mesh.position.distanceToSquared(this.tmpTargetPos) <= hitDist * hitDist) {
            onTargetHit(t, m.damage, m.mesh.position.clone(), true);
            detonate = true;
            break;
          }
        }
      }

      if (detonate) {
        this.vfx.spawnExplosion(m.mesh.position, 0.72, 0xffbe5c);
        this.scene.remove(m.mesh);
        this.missiles.splice(i, 1);
      }
    }

    // 3. Update Enemy Projectiles + Perfect Dodge Detection
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      b.age += dt;
      b.mesh.position.addScaledVector(b.vel, dt);

      const distSq = b.mesh.position.distanceToSquared(playerPos);
      const hitRad = 2.8 + b.radius;
      const dodgeRad = 10.5 + b.radius;

      let remove = b.age >= b.life || b.mesh.position.z > 85 || b.mesh.position.z < -460;

      if (!remove && isRolling && !b.nearMissed && distSq <= dodgeRad * dodgeRad) {
        b.nearMissed = true;
        onPerfectDodge(b.mesh.position.clone());
      } else if (!remove && !playerInvulnerable && distSq <= hitRad * hitRad) {
        onPlayerHit(b.damage, b.mesh.position.clone());
        remove = true;
      }

      if (remove) {
        this.scene.remove(b.mesh);
        this.enemyBolts.splice(i, 1);
      }
    }
  }
}
