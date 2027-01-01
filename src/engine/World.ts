import * as THREE from 'three';
import { WORLD_CONFIG } from '../game/config';
import type { BiomeId } from '../game/types';
import type { ProceduralTextures } from './Textures';

interface ChunkData {
  group: THREE.Group;
  beacons: THREE.Mesh[];
  zOffset: number;
}

interface BiomeWorldColors {
  terrainTint: THREE.Color;
  terrainEmissive: THREE.Color;
  monolithTint: THREE.Color;
  conduitEmissive: THREE.Color;
  cloudTint: THREE.Color;
  cloudOpacity: number;
  dustTint: THREE.Color;
  searchlights: boolean;
}

const BIOME_WORLD_STYLE: Record<BiomeId, BiomeWorldColors> = {
  canyon: {
    terrainTint: new THREE.Color('#ffffff'),
    terrainEmissive: new THREE.Color('#000000'),
    monolithTint: new THREE.Color('#ffffff'),
    conduitEmissive: new THREE.Color('#f59d3d'),
    cloudTint: new THREE.Color('#e8b282'),
    cloudOpacity: 0.22,
    dustTint: new THREE.Color('#ffd59c'),
    searchlights: false,
  },
  caldera: {
    terrainTint: new THREE.Color('#5a433d'),
    terrainEmissive: new THREE.Color('#3b0e05'),
    monolithTint: new THREE.Color('#70605a'),
    conduitEmissive: new THREE.Color('#ff5a26'),
    cloudTint: new THREE.Color('#c76542'),
    cloudOpacity: 0.28,
    dustTint: new THREE.Color('#ff8c42'),
    searchlights: false,
  },
  cloudsea: {
    terrainTint: new THREE.Color('#b8c4d0'),
    terrainEmissive: new THREE.Color('#1d2c3d'),
    monolithTint: new THREE.Color('#dce2e8'),
    conduitEmissive: new THREE.Color('#70e8ff'),
    cloudTint: new THREE.Color('#fff1dc'),
    cloudOpacity: 0.56,
    dustTint: new THREE.Color('#fff7e6'),
    searchlights: false,
  },
  orbital: {
    terrainTint: new THREE.Color('#6b7485'),
    terrainEmissive: new THREE.Color('#0a101a'),
    monolithTint: new THREE.Color('#9ea9ba'),
    conduitEmissive: new THREE.Color('#69e2ff'),
    cloudTint: new THREE.Color('#99a8bf'),
    cloudOpacity: 0.2,
    dustTint: new THREE.Color('#a8e4ff'),
    searchlights: false,
  },
  eclipse: {
    terrainTint: new THREE.Color('#804c42'),
    terrainEmissive: new THREE.Color('#240905'),
    monolithTint: new THREE.Color('#786c6a'),
    conduitEmissive: new THREE.Color('#ff4e2b'),
    cloudTint: new THREE.Color('#b8523d'),
    cloudOpacity: 0.26,
    dustTint: new THREE.Color('#ff7a45'),
    searchlights: false,
  },
  night: {
    terrainTint: new THREE.Color('#324861'),
    terrainEmissive: new THREE.Color('#060f1c'),
    monolithTint: new THREE.Color('#4d6178'),
    conduitEmissive: new THREE.Color('#ffaa38'),
    cloudTint: new THREE.Color('#334e6e'),
    cloudOpacity: 0.22,
    dustTint: new THREE.Color('#7dc2ff'),
    searchlights: true,
  },
  ionstorm: {
    terrainTint: new THREE.Color('#4e757a'),
    terrainEmissive: new THREE.Color('#082429'),
    monolithTint: new THREE.Color('#6e8c91'),
    conduitEmissive: new THREE.Color('#62fff0'),
    cloudTint: new THREE.Color('#67b8bd'),
    cloudOpacity: 0.34,
    dustTint: new THREE.Color('#96fff6'),
    searchlights: false,
  },
  trench: {
    terrainTint: new THREE.Color('#3b3c42'),
    terrainEmissive: new THREE.Color('#290f07'),
    monolithTint: new THREE.Color('#686b73'),
    conduitEmissive: new THREE.Color('#ff6e2b'),
    cloudTint: new THREE.Color('#8a432a'),
    cloudOpacity: 0.2,
    dustTint: new THREE.Color('#ff9d4d'),
    searchlights: true,
  },
  glacier: {
    terrainTint: new THREE.Color('#cde6f7'),
    terrainEmissive: new THREE.Color('#18364d'),
    monolithTint: new THREE.Color('#d2e4f0'),
    conduitEmissive: new THREE.Color('#66e8ff'),
    cloudTint: new THREE.Color('#eaf7ff'),
    cloudOpacity: 0.34,
    dustTint: new THREE.Color('#e0f6ff'),
    searchlights: false,
  },
  aurora: {
    terrainTint: new THREE.Color('#305459'),
    terrainEmissive: new THREE.Color('#092424'),
    monolithTint: new THREE.Color('#4d7075'),
    conduitEmissive: new THREE.Color('#42f5c5'),
    cloudTint: new THREE.Color('#3b8a82'),
    cloudOpacity: 0.24,
    dustTint: new THREE.Color('#7dffdd'),
    searchlights: true,
  },
  stratosphere: {
    terrainTint: new THREE.Color('#24334d'),
    terrainEmissive: new THREE.Color('#071226'),
    monolithTint: new THREE.Color('#8da2bd'),
    conduitEmissive: new THREE.Color('#70d9ff'),
    cloudTint: new THREE.Color('#5a86b8'),
    cloudOpacity: 0.16,
    dustTint: new THREE.Color('#d8eeff'),
    searchlights: false,
  },
  crimsonstorm: {
    terrainTint: new THREE.Color('#572420'),
    terrainEmissive: new THREE.Color('#380a08'),
    monolithTint: new THREE.Color('#634747'),
    conduitEmissive: new THREE.Color('#ff3d24'),
    cloudTint: new THREE.Color('#bf4232'),
    cloudOpacity: 0.32,
    dustTint: new THREE.Color('#ff6e42'),
    searchlights: true,
  },
};

function hash2d(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2d(ix, iz);
  const b = hash2d(ix + 1, iz);
  const c = hash2d(ix, iz + 1);
  const d = hash2d(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2d(x: number, z: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += valueNoise(x * freq, z * freq) * amp;
    freq *= 2.05;
    amp *= 0.5;
  }
  return sum;
}

export class CanyonWorld {
  private readonly chunks: ChunkData[] = [];
  private readonly chunkLength = WORLD_CONFIG.chunkLength;
  private readonly totalLength = WORLD_CONFIG.chunkLength * WORLD_CONFIG.chunkCount;

  private readonly dustPoints: THREE.Points;
  private readonly dustPositions: Float32Array;
  private readonly dustMat: THREE.PointsMaterial;
  private readonly dustCount = 1350;

  private readonly cloudGroup = new THREE.Group();
  private readonly cloudMeshes: THREE.Mesh[] = [];
  private readonly cloudMat: THREE.MeshBasicMaterial;

  private readonly searchlightGroup = new THREE.Group();
  private readonly searchlights: THREE.Mesh[] = [];

  private readonly sandstoneMat: THREE.MeshStandardMaterial;
  private readonly monolithMat: THREE.MeshStandardMaterial;
  private readonly conduitMat: THREE.MeshStandardMaterial;
  private readonly beaconMat: THREE.MeshBasicMaterial;

  private targetBiome: BiomeId = 'canyon';

  constructor(scene: THREE.Scene, textures: ProceduralTextures) {
    this.sandstoneMat = new THREE.MeshStandardMaterial({
      map: textures.sandstoneMap,
      bumpMap: textures.sandstoneBump,
      bumpScale: 2.2,
      roughness: 0.88,
      metalness: 0.06,
    });

    this.monolithMat = new THREE.MeshStandardMaterial({
      map: textures.monolithMap,
      bumpMap: textures.monolithBump,
      bumpScale: 1.1,
      roughness: 0.72,
      metalness: 0.28,
    });

    this.conduitMat = new THREE.MeshStandardMaterial({
      color: 0x3b2416,
      emissive: 0xf59d3d,
      emissiveIntensity: 1.75,
      roughness: 0.35,
      metalness: 0.5,
    });

    this.beaconMat = new THREE.MeshBasicMaterial({
      color: 0xff5038,
    });

    for (let i = 0; i < WORLD_CONFIG.chunkCount; i++) {
      const zOffset = 140 - i * this.chunkLength;
      const chunk = this.createChunk(i, zOffset);
      scene.add(chunk.group);
      this.chunks.push(chunk);
    }

    // Layered cloud deck (densifies dramatically during Cloud Sea biome!)
    this.cloudMat = new THREE.MeshBasicMaterial({
      map: textures.smokeSprite,
      color: 0xe8b282,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const cloudGeo = new THREE.PlaneGeometry(165, 62);
    for (let i = 0; i < 32; i++) {
      const m = new THREE.Mesh(cloudGeo, this.cloudMat);
      const isCenterLow = i >= 24;
      const side = i % 2 === 0 ? -1 : 1;
      m.position.set(
        isCenterLow ? (Math.random() - 0.5) * 140 : side * (48 + Math.random() * 140),
        isCenterLow ? -24 + Math.random() * 8 : -20 + Math.random() * 44,
        120 - Math.random() * this.totalLength
      );
      m.scale.setScalar(0.85 + Math.random() * 1.45);
      this.cloudGroup.add(m);
      this.cloudMeshes.push(m);
    }
    scene.add(this.cloudGroup);

    // Sweeping Anti-Air Searchlight Cones (Night Raid & Trench Run biomes!)
    const beamGeo = new THREE.ConeGeometry(16, 175, 16, 1, true);
    beamGeo.translate(0, 87.5, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xaad8ff,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.position.set(side * 58, -26, -65 - i * 48);
      this.searchlightGroup.add(cone);
      this.searchlights.push(cone);
    }
    this.searchlightGroup.visible = false;
    scene.add(this.searchlightGroup);

    this.dustPositions = new Float32Array(this.dustCount * 3);
    for (let i = 0; i < this.dustCount; i++) {
      this.dustPositions[i * 3] = (Math.random() - 0.5) * 180;
      this.dustPositions[i * 3 + 1] = -26 + Math.random() * 78;
      this.dustPositions[i * 3 + 2] = 75 - Math.random() * 340;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    this.dustMat = new THREE.PointsMaterial({
      map: textures.glowSprite,
      color: 0xffd59c,
      size: 0.95,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, this.dustMat);
    scene.add(this.dustPoints);
  }

  public setBiome(biome: BiomeId): void {
    this.targetBiome = biome;
  }

  private createChunk(index: number, zOffset: number): ChunkData {
    const group = new THREE.Group();
    group.position.z = zOffset;
    const beacons: THREE.Mesh[] = [];

    const width = 460;
    const segX = 46;
    const segZ = 22;
    const terrainGeo = new THREE.PlaneGeometry(width, this.chunkLength, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);

    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const tZ = ((vz + this.chunkLength * 0.5) / this.chunkLength) * Math.PI * 2;
      const nx = vx * 0.017;
      const nVal =
        fbm2d(nx + 4.3, Math.sin(tZ) * 1.15 + Math.cos(tZ) * 1.15 + 7.1) * 0.72 +
        fbm2d(nx * 2.3 + 1.9, Math.cos(tZ) * 1.7 + 2.3) * 0.28;

      const absX = Math.abs(vx);
      const wallMask = THREE.MathUtils.smoothstep(absX, 46, 138);
      const outerMesa = THREE.MathUtils.smoothstep(absX, 118, 210);

      const rawCliff = wallMask * (54 + nVal * 72) + outerMesa * (26 + nVal * 38);
      const terraced = Math.floor(rawCliff / 11) * 11 + (rawCliff % 11) * 0.35;
      const floorDunes = (1 - wallMask) * (nVal * 6.5 - 3.0);

      const y = -30 + floorDunes + terraced;
      pos.setY(i, y);
    }
    terrainGeo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(terrainGeo, this.sandstoneMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = false;
    group.add(terrainMesh);

    const variant = index % 3;

    if (variant === 0) {
      const archGroup = new THREE.Group();
      const spanBeam = new THREE.Mesh(new THREE.BoxGeometry(205, 8.5, 16), this.monolithMat);
      spanBeam.position.set(0, 48, 0);
      spanBeam.castShadow = true;
      spanBeam.receiveShadow = true;
      archGroup.add(spanBeam);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(148, 1.1, 2.2), this.conduitMat);
      strip.position.set(0, 43.4, 6.2);
      archGroup.add(strip);

      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(18, 108, 22), this.monolithMat);
        leg.position.set(side * 86, 4, 0);
        leg.rotation.z = side * 0.22;
        leg.castShadow = true;
        leg.receiveShadow = true;
        archGroup.add(leg);

        const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 8), this.beaconMat);
        beacon.position.set(side * 58, 43.2, 8.4);
        archGroup.add(beacon);
        beacons.push(beacon);
      }
      group.add(archGroup);
    } else if (variant === 1) {
      for (const side of [-1, 1]) {
        const pylon = new THREE.Group();
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(14, 138, 18), this.monolithMat);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        pylon.add(pillar);

        const rib = new THREE.Mesh(new THREE.BoxGeometry(2.2, 92, 19.2), this.conduitMat);
        rib.position.x = -side * 5.2;
        pylon.add(rib);

        const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 8), this.beaconMat);
        beacon.position.set(0, 69.5, 0);
        pylon.add(beacon);
        beacons.push(beacon);

        pylon.position.set(side * 76, 22, side * 26);
        pylon.rotation.z = side * 0.28;
        pylon.rotation.y = side * 0.14;
        group.add(pylon);
      }
    } else {
      const ringGeo = new THREE.TorusGeometry(92, 5.4, 10, 42, Math.PI * 0.92);
      const ring = new THREE.Mesh(ringGeo, this.monolithMat);
      ring.position.set(0, -16, -12);
      ring.rotation.z = 0.12;
      ring.rotation.y = 0.08;
      ring.castShadow = true;
      ring.receiveShadow = true;
      group.add(ring);

      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(86.2, 0.85, 6, 36, Math.PI * 0.88),
        this.conduitMat
      );
      innerRing.position.copy(ring.position);
      innerRing.rotation.copy(ring.rotation);
      group.add(innerRing);

      for (const side of [-1, 1]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(11, 74, 11), this.monolithMat);
        tower.position.set(side * 102, 14, 48);
        group.add(tower);

        const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), this.beaconMat);
        beacon.position.set(side * 102, 52, 48);
        group.add(beacon);
        beacons.push(beacon);
      }
    }

    return { group, beacons, zOffset };
  }

  public update(dt: number, elapsed: number, scrollSpeed: number, boostFactor: number): void {
    const moveZ = scrollSpeed * dt;
    const style = BIOME_WORLD_STYLE[this.targetBiome];
    const rate = Math.min(1, dt * 1.4);

    // Smooth Biome Visual Morphing (terrain, monoliths, glowing conduits, clouds, motes)
    this.sandstoneMat.color.lerp(style.terrainTint, rate);
    this.sandstoneMat.emissive.lerp(style.terrainEmissive, rate);
    this.monolithMat.color.lerp(style.monolithTint, rate);
    this.conduitMat.emissive.lerp(style.conduitEmissive, rate);
    this.cloudMat.color.lerp(style.cloudTint, rate);
    this.cloudMat.opacity += (style.cloudOpacity - this.cloudMat.opacity) * rate;
    this.dustMat.color.lerp(style.dustTint, rate);

    // Sweeping Anti-Air Searchlights during Night Raid & Thermal Trench
    this.searchlightGroup.visible = style.searchlights;
    if (style.searchlights) {
      this.searchlights.forEach((cone, idx) => {
        const side = idx % 2 === 0 ? -1 : 1;
        cone.rotation.z = side * (0.42 + Math.sin(elapsed * 0.9 + idx * 1.3) * 0.34);
        cone.rotation.x = Math.cos(elapsed * 0.7 + idx) * 0.25;
      });
    }

    for (const chunk of this.chunks) {
      chunk.zOffset += moveZ;
      if (chunk.zOffset > 230) {
        chunk.zOffset -= this.totalLength;
      }
      chunk.group.position.z = chunk.zOffset;
    }

    const blink = Math.sin(elapsed * 5.2) > 0.2 ? 1.0 : 0.25;
    this.beaconMat.color.setRGB(1.0 * blink, 0.28 * blink, 0.18 * blink);

    for (const cloud of this.cloudMeshes) {
      cloud.position.z += moveZ * 0.42;
      if (cloud.position.z > 160) {
        cloud.position.z -= this.totalLength;
      }
    }

    const dustSpeed = moveZ * (1.28 + boostFactor * 0.65);
    for (let i = 0; i < this.dustCount; i++) {
      const zi = i * 3 + 2;
      this.dustPositions[zi] += dustSpeed;
      if (this.dustPositions[zi] > 75) {
        this.dustPositions[zi] -= 340;
        this.dustPositions[i * 3] = (Math.random() - 0.5) * 180;
        this.dustPositions[i * 3 + 1] = -26 + Math.random() * 78;
      }
    }
    (this.dustPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
