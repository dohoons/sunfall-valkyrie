import * as THREE from 'three';
import type { ProceduralTextures } from './Textures';
import type { QualityTier } from '../game/types';

interface SpriteParticle {
  sprite: THREE.Sprite;
  active: boolean;
  vel: THREE.Vector3;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  startOpacity: number;
  drag: number;
  driftZ: number;
  isSmoke: boolean;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  active: boolean;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  life: number;
}

interface RibbonTrail {
  mesh: THREE.Mesh;
  points: THREE.Vector3[];
  maxPoints: number;
  halfWidth: number;
  positions: Float32Array;
  material: THREE.MeshBasicMaterial;
}

export class VFXSystem {
  private readonly scene: THREE.Scene;
  private readonly textures: ProceduralTextures;
  private readonly particles: SpriteParticle[] = [];
  private readonly rings: ShockwaveRing[] = [];
  private readonly debris: DebrisChunk[] = [];
  private readonly explosionLight: THREE.PointLight;
  private explosionLightIntensity = 0;

  private readonly leftRibbon: RibbonTrail;
  private readonly rightRibbon: RibbonTrail;
  private quality: QualityTier = 'ultra';
  private particleCursor = 0;

  private readonly novaSphere: THREE.Mesh;
  private novaAge = -1;
  private readonly novaDuration = 0.85;

  constructor(scene: THREE.Scene, textures: ProceduralTextures) {
    this.scene = scene;
    this.textures = textures;

    // Pre-allocate zero-GC sprite particle pool
    const maxParticles = 260;
    for (let i = 0; i < maxParticles; i++) {
      const mat = new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      scene.add(sprite);
      this.particles.push({
        sprite,
        active: false,
        vel: new THREE.Vector3(),
        age: 0,
        life: 1,
        startScale: 1,
        endScale: 2,
        startOpacity: 1,
        drag: 0.96,
        driftZ: 0,
        isSmoke: false,
      });
    }

    // Expanding shockwave ring pool (sleek thin Prandtl-Glauert vapor cone ring)
    const ringGeo = new THREE.RingGeometry(0.91, 1.0, 48);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffc66d,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.rings.push({
        mesh,
        active: false,
        age: 0,
        life: 0.5,
        startScale: 1,
        endScale: 20,
      });
    }

    // Spinning molten debris pool
    const debrisGeo = new THREE.TetrahedronGeometry(0.75, 0);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x262423,
        emissive: 0xff6229,
        emissiveIntensity: 1.4,
        roughness: 0.5,
        metalness: 0.7,
      });
      const mesh = new THREE.Mesh(debrisGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.debris.push({
        mesh,
        active: false,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        age: 0,
        life: 1.2,
      });
    }

    // Transient explosion illumination light
    this.explosionLight = new THREE.PointLight(0xff8c38, 0, 120, 1.5);
    scene.add(this.explosionLight);

    // Solar Nova expanding EMP wave sphere
    this.novaSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 20),
      new THREE.MeshBasicMaterial({
        map: textures.hexShieldMap,
        color: 0x7ef2ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.novaSphere.visible = false;
    scene.add(this.novaSphere);

    // Real-time 3D Wingtip Condensation Ribbons (delicate aerodynamic vapor trails)
    this.leftRibbon = this.createRibbon(18, 0.085);
    this.rightRibbon = this.createRibbon(18, 0.085);
  }

  private createRibbon(maxPoints: number, halfWidth: number): RibbonTrail {
    const positions = new Float32Array(maxPoints * 2 * 3);
    const colors = new Float32Array(maxPoints * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < maxPoints; i++) {
      const fade = Math.pow(1 - i / (maxPoints - 1), 1.9);
      const base = i * 6;
      colors[base] = fade;
      colors[base + 1] = fade * 0.94;
      colors[base + 2] = fade * 0.86;
      colors[base + 3] = fade;
      colors[base + 4] = fade * 0.94;
      colors[base + 5] = fade * 0.86;
    }
    for (let i = 0; i < maxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);

    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    const points: THREE.Vector3[] = [];
    for (let i = 0; i < maxPoints; i++) {
      points.push(new THREE.Vector3(0, -100, 0));
    }

    return { mesh, points, maxPoints, halfWidth, positions, material };
  }

  public resetRibbons(leftPos: THREE.Vector3, rightPos: THREE.Vector3): void {
    for (const p of this.leftRibbon.points) p.copy(leftPos);
    for (const p of this.rightRibbon.points) p.copy(rightPos);
  }

  public updateWingRibbons(
    dt: number,
    scrollSpeed: number,
    leftPos: THREE.Vector3,
    rightPos: THREE.Vector3,
    intensity: number
  ): void {
    this.stepRibbon(this.leftRibbon, dt, scrollSpeed, leftPos, intensity);
    this.stepRibbon(this.rightRibbon, dt, scrollSpeed, rightPos, intensity);
  }

  private stepRibbon(
    ribbon: RibbonTrail,
    dt: number,
    scrollSpeed: number,
    headPos: THREE.Vector3,
    intensity: number
  ): void {
    const pts = ribbon.points;
    for (let i = pts.length - 1; i > 0; i--) {
      pts[i].copy(pts[i - 1]);
      pts[i].z += scrollSpeed * dt * 0.45;
    }
    pts[0].copy(headPos);

    const pos = ribbon.positions;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const taper = Math.pow(1 - i / (n - 1), 1.3) * ribbon.halfWidth * (0.7 + intensity * 0.65);
      const p = pts[i];
      const idx = i * 6;
      pos[idx] = p.x - taper;
      pos[idx + 1] = p.y;
      pos[idx + 2] = p.z;
      pos[idx + 3] = p.x + taper;
      pos[idx + 4] = p.y;
      pos[idx + 5] = p.z;
    }
    (ribbon.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    ribbon.material.opacity = THREE.MathUtils.clamp(0.08 + intensity * 0.22, 0.06, 0.3);
  }

  public setQuality(quality: QualityTier): void {
    this.quality = quality;
  }

  private acquireParticle(): SpriteParticle {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    return p;
  }

  public spawnSprite(opts: {
    pos: THREE.Vector3;
    vel?: THREE.Vector3;
    color: number;
    life: number;
    startScale: number;
    endScale: number;
    opacity?: number;
    isSmoke?: boolean;
    drag?: number;
    driftZ?: number;
  }): void {
    const p = this.acquireParticle();
    p.active = true;
    p.age = 0;
    p.life = opts.life;
    p.startScale = opts.startScale;
    p.endScale = opts.endScale;
    p.startOpacity = opts.opacity ?? 0.9;
    p.drag = opts.drag ?? 0.95;
    p.driftZ = opts.driftZ ?? 0;
    p.isSmoke = Boolean(opts.isSmoke);

    if (opts.vel) p.vel.copy(opts.vel);
    else p.vel.set(0, 0, 0);

    const mat = p.sprite.material as THREE.SpriteMaterial;
    mat.map = p.isSmoke ? this.textures.smokeSprite : this.textures.glowSprite;
    mat.blending = p.isSmoke ? THREE.NormalBlending : THREE.AdditiveBlending;
    mat.color.setHex(opts.color);
    mat.opacity = p.startOpacity;
    mat.rotation = Math.random() * Math.PI * 2;

    p.sprite.position.copy(opts.pos);
    p.sprite.scale.setScalar(p.startScale);
    p.sprite.visible = true;
  }

  public spawnMissileSmoke(pos: THREE.Vector3, emberColor = 0xffc66d): void {
    this.spawnSprite({
      pos,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 3.5,
        (Math.random() - 0.5) * 3.5,
        8 + Math.random() * 6
      ),
      color: 0xe6d4be,
      life: this.quality === 'ultra' ? 0.82 : 0.55,
      startScale: 1.5,
      endScale: 5.4,
      opacity: 0.42,
      isSmoke: true,
      drag: 0.94,
      driftZ: 28,
    });

    if (Math.random() > 0.35) {
      this.spawnSprite({
        pos,
        color: emberColor,
        life: 0.16,
        startScale: 1.8,
        endScale: 0.4,
        opacity: 0.9,
        isSmoke: false,
      });
    }
  }

  public spawnMuzzleFlash(pos: THREE.Vector3, color: number): void {
    this.spawnSprite({
      pos,
      color,
      life: 0.08,
      startScale: 2.6,
      endScale: 0.6,
      opacity: 0.95,
    });
  }

  public spawnHitSparks(pos: THREE.Vector3, color = 0xffcf70, count = 6): void {
    const n = this.quality === 'ultra' ? count : Math.max(2, Math.floor(count * 0.55));
    for (let i = 0; i < n; i++) {
      this.spawnSprite({
        pos,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 44,
          (Math.random() - 0.5) * 44,
          (Math.random() - 0.5) * 44
        ),
        color,
        life: 0.24 + Math.random() * 0.18,
        startScale: 1.5,
        endScale: 0.2,
        opacity: 0.95,
        drag: 0.9,
      });
    }
  }

  public spawnMachCone(pos: THREE.Vector3, color = 0xdff6ff): void {
    this.spawnShockwave(pos, 1.4, 7.6, 0.28, color, 0.36);
  }

  public spawnShockwave(
    pos: THREE.Vector3,
    startScale: number,
    endScale: number,
    life: number,
    color: number,
    peakOpacity = 0.55
  ): void {
    const ring = this.rings.find((r) => !r.active) ?? this.rings[0];
    ring.active = true;
    ring.age = 0;
    ring.life = life;
    ring.startScale = startScale;
    ring.endScale = endScale;
    ring.mesh.position.copy(pos);
    ring.mesh.rotation.set(0, 0, Math.random() * Math.PI);
    ring.mesh.scale.setScalar(startScale);
    const mat = ring.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(color);
    mat.opacity = peakOpacity;
    ring.mesh.userData.peakOpacity = peakOpacity;
    ring.mesh.visible = true;
  }

  public spawnExplosion(pos: THREE.Vector3, scale = 1.0, coreColor = 0xffa042): void {
    // 1. Blinding incandescent flash sphere
    this.spawnSprite({
      pos,
      color: 0xfff7dc,
      life: 0.24 * Math.sqrt(scale),
      startScale: 5.5 * scale,
      endScale: 19 * scale,
      opacity: 1.0,
    });

    // 2. Fiery core plume
    const fireCount = this.quality === 'ultra' ? Math.min(12, Math.ceil(6 * scale)) : 4;
    for (let i = 0; i < fireCount; i++) {
      this.spawnSprite({
        pos: pos.clone().add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 4 * scale,
            (Math.random() - 0.5) * 4 * scale,
            (Math.random() - 0.5) * 4 * scale
          )
        ),
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 28 * scale,
          (Math.random() - 0.5) * 24 * scale,
          (Math.random() - 0.5) * 24 * scale
        ),
        color: i % 2 === 0 ? coreColor : 0xff5a2b,
        life: 0.45 + Math.random() * 0.32,
        startScale: 4.5 * scale,
        endScale: 15 * scale,
        opacity: 0.88,
        drag: 0.92,
      });
    }

    // 3. Lingering dark volumetric smoke cloud
    const smokeCount = this.quality === 'ultra' ? Math.min(10, Math.ceil(5 * scale)) : 3;
    for (let i = 0; i < smokeCount; i++) {
      this.spawnSprite({
        pos: pos.clone().add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 5 * scale,
            (Math.random() - 0.5) * 5 * scale,
            (Math.random() - 0.5) * 5 * scale
          )
        ),
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 18 * scale,
          3 + Math.random() * 14 * scale,
          14
        ),
        color: 0x3b2d26,
        life: 0.95 + Math.random() * 0.55,
        startScale: 5.2 * scale,
        endScale: 21 * scale,
        opacity: 0.56,
        isSmoke: true,
        drag: 0.94,
        driftZ: 34,
      });
    }

    // 4. High-speed golden sparks
    this.spawnHitSparks(pos, 0xffd780, Math.min(16, Math.ceil(8 * scale)));

    // 5. Shockwave rings
    this.spawnShockwave(pos, 2.2 * scale, 22 * scale, 0.46, coreColor);
    if (scale >= 1.6) {
      this.spawnShockwave(pos, 1.8 * scale, 34 * scale, 0.65, 0xfff0c2);
    }

    // 6. Spinning molten hull debris shards
    const shardCount = this.quality === 'ultra' ? Math.min(12, Math.ceil(5 * scale)) : 3;
    let spawned = 0;
    for (const d of this.debris) {
      if (d.active) continue;
      d.active = true;
      d.age = 0;
      d.life = 0.85 + Math.random() * 0.7;
      d.mesh.position.copy(pos);
      d.mesh.scale.setScalar((0.5 + Math.random() * 1.1) * Math.min(2.2, scale));
      d.vel.set(
        (Math.random() - 0.5) * 65 * Math.sqrt(scale),
        (Math.random() - 0.4) * 58 * Math.sqrt(scale),
        (Math.random() - 0.3) * 50
      );
      d.rotVel.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      d.mesh.visible = true;
      spawned++;
      if (spawned >= shardCount) break;
    }

    // 7. Dynamic point light flash
    this.explosionLight.position.copy(pos);
    this.explosionLight.color.setHex(coreColor);
    this.explosionLightIntensity = Math.max(this.explosionLightIntensity, 16 * Math.min(2.4, scale));
  }

  public spawnSolarNovaWave(origin: THREE.Vector3): void {
    this.novaAge = 0;
    this.novaSphere.position.copy(origin);
    this.novaSphere.scale.setScalar(2);
    this.novaSphere.visible = true;
    this.spawnShockwave(origin, 3, 120, 0.72, 0x7ef2ff);
    this.spawnShockwave(origin, 2, 95, 0.58, 0xffd275);
  }

  public update(dt: number, scrollSpeed: number): void {
    // Update sprite particles
    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.sprite.position.addScaledVector(p.vel, dt);
      if (p.driftZ > 0) {
        p.sprite.position.z += (scrollSpeed * 0.55 + p.driftZ) * dt;
      }
      p.vel.multiplyScalar(Math.pow(p.drag, dt * 60));

      const scale = THREE.MathUtils.lerp(p.startScale, p.endScale, 1 - (1 - t) * (1 - t));
      p.sprite.scale.setScalar(scale);

      const mat = p.sprite.material as THREE.SpriteMaterial;
      mat.opacity = p.startOpacity * (1 - t * t);
    }

    // Update shockwave rings
    for (const r of this.rings) {
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.life;
      const ease = 1 - Math.pow(1 - t, 3);
      r.mesh.position.z += scrollSpeed * dt * 0.58;
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, ease));
      const mat = r.mesh.material as THREE.MeshBasicMaterial;
      const peak = (r.mesh.userData.peakOpacity as number | undefined) ?? 0.55;
      mat.opacity = (1 - t) * (1 - t) * peak;
    }

    // Update spinning molten debris
    for (const d of this.debris) {
      if (!d.active) continue;
      d.age += dt;
      if (d.age >= d.life) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.vel.y -= 24 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.position.z += scrollSpeed * 0.45 * dt;
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;
      const fade = 1 - d.age / d.life;
      (d.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = fade * 1.8;
    }

    // Fade explosion dynamic point light
    if (this.explosionLightIntensity > 0.05) {
      this.explosionLightIntensity *= Math.exp(-dt * 9.5);
      this.explosionLight.intensity = this.explosionLightIntensity;
    } else {
      this.explosionLight.intensity = 0;
    }

    // Animate Solar Nova expanding sphere
    if (this.novaAge >= 0) {
      this.novaAge += dt;
      const t = this.novaAge / this.novaDuration;
      if (t >= 1) {
        this.novaAge = -1;
        this.novaSphere.visible = false;
      } else {
        const ease = 1 - Math.pow(1 - t, 3);
        this.novaSphere.scale.setScalar(2 + ease * 155);
        this.novaSphere.rotation.y += dt * 2.4;
        const mat = this.novaSphere.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - t) * 0.58;
      }
    }
  }
}
