import * as THREE from 'three';
import type { ChassisConfig } from '../game/types';
import type { ProceduralTextures } from './Textures';

export interface PlayerCraftRig {
  root: THREE.Group;
  body: THREE.Group;
  leftAileron: THREE.Object3D;
  rightAileron: THREE.Object3D;
  thrusterCones: THREE.Mesh[];
  thrusterRings: THREE.Mesh[];
  engineLight: THREE.PointLight;
  leftWingtip: THREE.Object3D;
  rightWingtip: THREE.Object3D;
  muzzleLeft: THREE.Object3D;
  muzzleRight: THREE.Object3D;
  rotaryBarrels: THREE.Object3D[];
}

export interface BossRig {
  root: THREE.Group;
  haloOuter: THREE.Group;
  haloInner: THREE.Group;
  haloInnerMesh: THREE.Mesh;
  turretNodes: THREE.Group[];
  pylonNodes: THREE.Group[];
  shieldDome: THREE.Mesh;
  irisPetals: THREE.Mesh[];
  coreMesh: THREE.Mesh;
  coreLight: THREE.PointLight;
  laserBeam: THREE.Mesh;
  laserBeam2: THREE.Mesh;
  laserChargeOrb: THREE.Mesh;
  laserCoreLine: THREE.Mesh;
}

function makeHullMaterial(
  color: number,
  textures: ProceduralTextures,
  roughness = 0.36,
  metalness = 0.72
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: textures.hullMap,
    bumpMap: textures.hullBump,
    bumpScale: 0.14,
    roughness,
    metalness,
  });
}

export function createPlayerCraft(
  config: ChassisConfig,
  textures: ProceduralTextures
): PlayerCraftRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const primaryMat = makeHullMaterial(config.palette.primary, textures, 0.34, 0.68);
  const darkMat = makeHullMaterial(config.palette.secondary, textures, 0.44, 0.78);
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.palette.accent,
    roughness: 0.38,
    metalness: 0.45,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: config.palette.canopy,
    emissive: config.palette.canopy,
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.94,
  });
  const engineGlowMat = new THREE.MeshBasicMaterial({
    color: config.palette.engine,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const engineCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Main Sculpted Nose + Fuselage Spine (facing -Z)
  const noseGeo = new THREE.ConeGeometry(0.95, 5.2, 6);
  noseGeo.rotateX(-Math.PI / 2);
  noseGeo.scale(1.18, 0.52, 1.0);
  const nose = new THREE.Mesh(noseGeo, primaryMat);
  nose.position.set(0, -0.02, -3.55);
  nose.castShadow = true;
  nose.receiveShadow = true;
  body.add(nose);

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.92, 5.4), primaryMat);
  fuselage.position.set(0, 0, 0.6);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  body.add(fuselage);

  // Dorsal spine ridge & livery stripe
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 5.6), darkMat);
  spine.position.set(0, 0.56, 0.4);
  spine.castShadow = true;
  body.add(spine);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 4.4), accentMat);
  stripe.position.set(0, 0.8, 0.2);
  body.add(stripe);

  // Tinted gold-iridium faceted cockpit canopy
  const canopyGeo = new THREE.SphereGeometry(0.72, 12, 8);
  canopyGeo.scale(0.84, 0.52, 2.3);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.54, -1.55);
  body.add(canopy);

  // Air intakes flanking fuselage
  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 3.6), darkMat);
    intake.position.set(side * 1.38, -0.14, 0.5);
    intake.castShadow = true;
    body.add(intake);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.5), accentMat);
    lip.position.set(side * 1.38, 0.24, -1.12);
    body.add(lip);
  }

  // Chassis-distinct Wing Geometry
  const leftAileron = new THREE.Group();
  const rightAileron = new THREE.Group();
  const leftWingtip = new THREE.Object3D();
  const rightWingtip = new THREE.Object3D();
  const muzzleLeft = new THREE.Object3D();
  const muzzleRight = new THREE.Object3D();
  const rotaryBarrels: THREE.Object3D[] = [];

  if (config.id === 'solaris') {
    // VF-09 SOLARIS: Iconic forward-swept aero wings + canted twin vertical tails
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 1.5);
    wingShape.lineTo(4.7, -1.35);
    wingShape.lineTo(4.45, -2.15);
    wingShape.lineTo(0, -0.65);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    wingGeo.rotateX(Math.PI / 2);

    const rightWing = new THREE.Mesh(wingGeo, primaryMat);
    rightWing.position.set(1.15, 0.06, 0.55);
    rightWing.castShadow = true;
    body.add(rightWing);

    const leftWing = rightWing.clone();
    leftWing.scale.x = -1;
    leftWing.position.x = -1.15;
    body.add(leftWing);

    // Wingtip accent blades
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 1.65), accentMat);
      tip.position.set(side * 5.72, 0.16, -0.95);
      tip.rotation.z = side * -0.25;
      body.add(tip);

      // Canted V-tail stabilizers
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, 1.75), darkMat);
      tail.position.set(side * 1.48, 0.92, 2.45);
      tail.rotation.z = side * -0.42;
      tail.rotation.x = -0.28;
      tail.castShadow = true;
      body.add(tail);

      // Canards near nose
      const canard = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.72), accentMat);
      canard.position.set(side * 1.32, 0.05, -2.15);
      canard.rotation.y = side * -0.28;
      body.add(canard);

      // Underwing rotary autocannon pods
      const pod = new THREE.Group();
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 2.1, 8), darkMat);
      housing.rotation.x = Math.PI / 2;
      pod.add(housing);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), primaryMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = -1.35;
      pod.add(barrel);
      rotaryBarrels.push(barrel);
      pod.position.set(side * 2.1, -0.42, -0.5);
      body.add(pod);
    }

    // Articulated rear elevons
    const elevGeo = new THREE.BoxGeometry(2.1, 0.09, 0.6);
    const lElev = new THREE.Mesh(elevGeo, accentMat);
    leftAileron.add(lElev);
    leftAileron.position.set(-2.5, 0.02, 1.85);
    body.add(leftAileron);

    const rElev = new THREE.Mesh(elevGeo, accentMat);
    rightAileron.add(rElev);
    rightAileron.position.set(2.5, 0.02, 1.85);
    body.add(rightAileron);

    leftWingtip.position.set(-5.75, 0.16, -0.8);
    rightWingtip.position.set(5.75, 0.16, -0.8);
    muzzleLeft.position.set(-2.1, -0.42, -2.5);
    muzzleRight.position.set(2.1, -0.42, -2.5);
  } else if (config.id === 'ronin') {
    // VX-14 RONIN: Sleek obsidian-crimson blade striker with extended twin rail-lances
    const deltaShape = new THREE.Shape();
    deltaShape.moveTo(0, -1.8);
    deltaShape.lineTo(5.1, 2.55);
    deltaShape.lineTo(3.6, 2.85);
    deltaShape.lineTo(0, 1.6);
    deltaShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(deltaShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    wingGeo.rotateX(Math.PI / 2);

    const rightWing = new THREE.Mesh(wingGeo, primaryMat);
    rightWing.position.set(0.95, 0.0, 0.35);
    rightWing.castShadow = true;
    body.add(rightWing);

    const leftWing = rightWing.clone();
    leftWing.scale.x = -1;
    leftWing.position.x = -0.95;
    body.add(leftWing);

    const railGlowMat = new THREE.MeshBasicMaterial({ color: 0x74f0ff });
    for (const side of [-1, 1]) {
      // Long sleek plasma rail-lances extending beyond nose
      const lance = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 5.4), darkMat);
      lance.position.set(side * 1.45, -0.1, -2.3);
      lance.castShadow = true;
      body.add(lance);

      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.1), railGlowMat);
      coil.position.set(side * 1.45, 0.04, -2.55);
      body.add(coil);

      // Swept crimson fin accents
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 2.4), accentMat);
      fin.position.set(side * 2.25, 0.65, 2.1);
      fin.rotation.z = side * -0.52;
      body.add(fin);
    }

    const elevGeo = new THREE.BoxGeometry(2.0, 0.08, 0.55);
    leftAileron.add(new THREE.Mesh(elevGeo, accentMat));
    leftAileron.position.set(-2.9, 0.0, 2.85);
    body.add(leftAileron);

    rightAileron.add(new THREE.Mesh(elevGeo, accentMat));
    rightAileron.position.set(2.9, 0.0, 2.85);
    body.add(rightAileron);

    leftWingtip.position.set(-5.85, 0.0, 2.8);
    rightWingtip.position.set(5.85, 0.0, 2.8);
    muzzleLeft.position.set(-1.45, -0.1, -5.1);
    muzzleRight.position.set(1.45, -0.1, -5.1);
  } else if (config.id === 'seraphim') {
    // VF-X0 SERAPHIM: Apex Super-Valkyrie with twin seraph-blade wings, solar halo arc & twin rail-lances
    const upperShape = new THREE.Shape();
    upperShape.moveTo(0, 1.8);
    upperShape.lineTo(5.6, -1.6);
    upperShape.lineTo(5.05, -2.45);
    upperShape.lineTo(0, -0.45);
    upperShape.closePath();

    const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    upperGeo.rotateX(Math.PI / 2);

    const solarEdgeMat = new THREE.MeshBasicMaterial({ color: 0xffe084 });
    const cyanCoilMat = new THREE.MeshBasicMaterial({ color: 0x8ef7ff });

    const rightWing = new THREE.Mesh(upperGeo, primaryMat);
    rightWing.position.set(1.05, 0.16, 0.45);
    rightWing.rotation.z = 0.08;
    rightWing.castShadow = true;
    body.add(rightWing);

    const leftWing = rightWing.clone();
    leftWing.scale.x = -1;
    leftWing.position.x = -1.05;
    leftWing.rotation.z = -0.08;
    body.add(leftWing);

    // Dorsal Solar Halo Arc framing the apex chassis
    const haloArc = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.075, 8, 28, Math.PI * 1.18),
      solarEdgeMat
    );
    haloArc.position.set(0, 0.85, 1.75);
    haloArc.rotation.z = -Math.PI * 0.09;
    body.add(haloArc);

    const haloFrame = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.09, 8, 28, Math.PI * 1.12),
      accentMat
    );
    haloFrame.position.set(0, 0.85, 1.82);
    haloFrame.rotation.z = -Math.PI * 0.06;
    body.add(haloFrame);

    for (const side of [-1, 1]) {
      // Lower swept secondary seraph-blade sub-wing
      const subWing = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.11, 1.15), darkMat);
      subWing.position.set(side * 3.15, -0.35, 1.15);
      subWing.rotation.z = side * -0.22;
      subWing.rotation.y = side * 0.28;
      body.add(subWing);

      const subTrim = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.07, 0.24), accentMat);
      subTrim.position.set(side * 3.15, -0.28, 0.62);
      subTrim.rotation.z = side * -0.22;
      subTrim.rotation.y = side * 0.28;
      body.add(subTrim);

      // Extended twin Solar Rail-Lances
      const lance = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 5.9), darkMat);
      lance.position.set(side * 1.52, -0.08, -2.55);
      lance.castShadow = true;
      body.add(lance);

      const goldRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 4.6), solarEdgeMat);
      goldRail.position.set(side * 1.52, 0.08, -2.8);
      body.add(goldRail);

      const cyanRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 4.4), cyanCoilMat);
      cyanRail.position.set(side * 1.52, -0.2, -2.8);
      body.add(cyanRail);

      // Canted twin seraph tail fins
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 1.95), accentMat);
      tail.position.set(side * 1.68, 1.05, 2.5);
      tail.rotation.z = side * -0.45;
      tail.rotation.x = -0.25;
      body.add(tail);

      // Wingtip accent knives
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.62, 1.9), accentMat);
      tip.position.set(side * 6.55, 0.52, -1.15);
      tip.rotation.z = side * -0.3;
      body.add(tip);
    }

    const elevGeo = new THREE.BoxGeometry(2.2, 0.09, 0.58);
    leftAileron.add(new THREE.Mesh(elevGeo, accentMat));
    leftAileron.position.set(-2.7, 0.04, 1.9);
    body.add(leftAileron);

    rightAileron.add(new THREE.Mesh(elevGeo, accentMat));
    rightAileron.position.set(2.7, 0.04, 1.9);
    body.add(rightAileron);

    leftWingtip.position.set(-6.55, 0.5, -1.05);
    rightWingtip.position.set(6.55, 0.5, -1.05);
    muzzleLeft.position.set(-1.52, -0.08, -5.5);
    muzzleRight.position.set(1.52, -0.08, -5.5);
  } else {
    // VA-02 TITAN: Heavy twin-boom armored gunship with quad missile pods
    const wing = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.26, 2.75), primaryMat);
    wing.position.set(0, 0.14, 0.6);
    wing.castShadow = true;
    wing.receiveShadow = true;
    body.add(wing);

    for (const side of [-1, 1]) {
      // Heavy twin armored engine booms
      const boom = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.05, 5.4), darkMat);
      boom.position.set(side * 2.35, -0.04, 0.85);
      boom.castShadow = true;
      body.add(boom);

      // Quad missile racks mounted under wings
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.62, 2.2), accentMat);
      rack.position.set(side * 4.15, -0.35, 0.35);
      rack.castShadow = true;
      body.add(rack);

      // Heavy rotary barrels
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.6, 8), darkMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(side * 2.35, -0.42, -2.55);
      body.add(barrel);
      rotaryBarrels.push(barrel);

      // Vertical twin tail fins
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.1, 1.9), darkMat);
      fin.position.set(side * 2.35, 1.22, 2.65);
      body.add(fin);
    }

    // Horizontal bridge stabilizer
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.16, 1.15), accentMat);
    hTail.position.set(0, 1.85, 2.95);
    body.add(hTail);

    const elevGeo = new THREE.BoxGeometry(2.4, 0.12, 0.65);
    leftAileron.add(new THREE.Mesh(elevGeo, accentMat));
    leftAileron.position.set(-4.3, 0.1, 2.0);
    body.add(leftAileron);

    rightAileron.add(new THREE.Mesh(elevGeo, accentMat));
    rightAileron.position.set(4.3, 0.1, 2.0);
    body.add(rightAileron);

    leftWingtip.position.set(-5.8, 0.14, 0.8);
    rightWingtip.position.set(5.8, 0.14, 0.8);
    muzzleLeft.position.set(-2.35, -0.42, -4.0);
    muzzleRight.position.set(2.35, -0.42, -4.0);
  }

  body.add(leftWingtip, rightWingtip, muzzleLeft, muzzleRight);

  // Twin or Triple Vectoring Afterburner Nozzles + Volumetric Plasma Cones
  const thrusterPositions: [number, number, number][] =
    config.id === 'titan'
      ? [
          [-2.35, -0.04, 3.55],
          [0, -0.08, 3.35],
          [2.35, -0.04, 3.55],
        ]
      : config.id === 'seraphim'
        ? [
            [-1.18, -0.06, 3.45],
            [0, -0.08, 3.58],
            [1.18, -0.06, 3.45],
          ]
        : [
            [-0.78, -0.08, 3.35],
            [0.78, -0.08, 3.35],
          ];

  const thrusterCones: THREE.Mesh[] = [];
  const thrusterRings: THREE.Mesh[] = [];

  for (const [tx, ty, tz] of thrusterPositions) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.8, 12), darkMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(tx, ty, tz);
    body.add(nozzle);

    // Outer plasma plume cone
    const coneGeo = new THREE.ConeGeometry(0.42, 3.6, 12, 1, true);
    coneGeo.rotateX(Math.PI / 2);
    coneGeo.translate(0, 0, 1.8);
    const cone = new THREE.Mesh(coneGeo, engineGlowMat.clone());
    cone.position.set(tx, ty, tz + 0.3);
    body.add(cone);
    thrusterCones.push(cone);

    // Bright inner shock diamond
    const coreGeo = new THREE.ConeGeometry(0.21, 1.9, 8);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, 0.95);
    const core = new THREE.Mesh(coreGeo, engineCoreMat.clone());
    cone.add(core);

    // Afterburner heat ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 8, 16),
      engineGlowMat.clone()
    );
    ring.position.set(tx, ty, tz + 0.9);
    body.add(ring);
    thrusterRings.push(ring);
  }

  const engineLight = new THREE.PointLight(config.palette.engine, 4.2, 26, 1.8);
  engineLight.position.set(0, 0, 4.8);
  body.add(engineLight);

  return {
    root,
    body,
    leftAileron,
    rightAileron,
    thrusterCones,
    thrusterRings,
    engineLight,
    leftWingtip,
    rightWingtip,
    muzzleLeft,
    muzzleRight,
    rotaryBarrels,
  };
}

export function createWaspModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const hullMat = makeHullMaterial(0x282b30, textures, 0.38, 0.72);
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xc93528,
    emissive: 0x5c110a,
    emissiveIntensity: 0.4,
    roughness: 0.42,
    metalness: 0.5,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff6b38 });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 5.2, 5), hullMat);
  nose.rotation.x = Math.PI / 2; // faces +Z toward player
  nose.scale.set(1.2, 0.5, 1.0);
  g.add(nose);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.18, 2.2), hullMat);
  wings.position.set(0, 0, -0.5);
  g.add(wings);

  for (const side of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 2.4), crimsonMat);
    blade.position.set(side * 3.55, 0.15, -0.4);
    blade.rotation.z = side * 0.32;
    g.add(blade);
  }

  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 1.2), glowMat);
  visor.position.set(0, 0.26, 0.7);
  g.add(visor);

  const exhaust = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.6, 8), glowMat);
  exhaust.rotation.x = -Math.PI / 2;
  exhaust.position.set(0, 0, -3.5);
  g.add(exhaust);

  return g;
}

export function createHornetModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const armorMat = makeHullMaterial(0x3a3733, textures, 0.48, 0.65);
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xd96b27,
    roughness: 0.4,
    metalness: 0.5,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xff9b38 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.9, 6.2), armorMat);
  g.add(body);

  const shieldProw = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.3, 1.2), accentMat);
  shieldProw.position.set(0, 0, 2.9);
  g.add(shieldProw);

  for (const side of [-1, 1]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 5.2, 10), armorMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side * 3.4, 0.2, -0.4);
    g.add(nacelle);

    const wingStrut = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 1.8), armorMat);
    wingStrut.position.set(side * 2.1, 0.1, -0.2);
    g.add(wingStrut);

    const thr = new THREE.Mesh(new THREE.ConeGeometry(0.72, 3.2, 8), coreMat);
    thr.rotation.x = -Math.PI / 2;
    thr.position.set(side * 3.4, 0.2, -4.4);
    g.add(thr);
  }

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), coreMat);
  eye.position.set(0, -0.2, 3.35);
  g.add(eye);

  return g;
}

export function createCruiserModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const hullMat = makeHullMaterial(0x36393f, textures, 0.45, 0.72);
  const darkMat = makeHullMaterial(0x1f2126, textures, 0.52, 0.78);
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xcc4628,
    roughness: 0.42,
    metalness: 0.48,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff9b42 });

  // Main capital hull
  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(9.5, 4.4, 28), hullMat);
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  g.add(mainHull);

  // Tapered armored prow
  const prow = new THREE.Mesh(new THREE.ConeGeometry(6.8, 10, 4), darkMat);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.z = Math.PI / 4;
  prow.scale.set(1.0, 0.58, 1.0);
  prow.position.set(0, 0, 18.8);
  g.add(prow);

  // Command bridge superstructure
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.8, 7.5), darkMat);
  bridge.position.set(0, 3.6, -2.5);
  g.add(bridge);

  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.75, 0.5), glowMat);
  bridgeGlass.position.set(0, 4.4, 1.35);
  g.add(bridgeGlass);

  // Armored side sponsons & flank thrusters
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.6, 13.5), accentMat);
    wing.position.set(side * 7.4, -0.2, -1.5);
    g.add(wing);

    const engine = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 5.5, 10), darkMat);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(side * 6.5, -0.2, -11.5);
    g.add(engine);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(1.4, 6.5, 10), glowMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side * 6.5, -0.2, -17.2);
    g.add(flame);
  }

  return g;
}

export function createHeliosReaperModel(textures: ProceduralTextures): BossRig {
  const root = new THREE.Group();

  const obsidianMat = makeHullMaterial(0x1f2228, textures, 0.42, 0.8);
  const gunmetalMat = makeHullMaterial(0x3a3e46, textures, 0.36, 0.76);
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd88f32,
    emissive: 0x5c3008,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.82,
  });
  const solarEmissiveMat = new THREE.MeshBasicMaterial({ color: 0xffb654 });

  // Monumental Central Citadel Hull
  const coreChassis = new THREE.Mesh(new THREE.BoxGeometry(22, 11, 28), obsidianMat);
  coreChassis.castShadow = true;
  coreChassis.receiveShadow = true;
  root.add(coreChassis);

  // Swept colossal fortress wings spanning 86m!
  for (const side of [-1, 1]) {
    const innerWing = new THREE.Mesh(new THREE.BoxGeometry(24, 3.6, 16), gunmetalMat);
    innerWing.position.set(side * 22, 0.5, -1);
    innerWing.rotation.z = side * -0.07;
    innerWing.castShadow = true;
    root.add(innerWing);

    const outerWing = new THREE.Mesh(new THREE.BoxGeometry(18, 2.2, 11), obsidianMat);
    outerWing.position.set(side * 39, 2.2, -3.5);
    outerWing.rotation.z = side * 0.14;
    outerWing.rotation.y = side * -0.15;
    outerWing.castShadow = true;
    root.add(outerWing);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(34, 0.55, 1.4), goldTrimMat);
    trim.position.set(side * 26, 2.5, 6.2);
    root.add(trim);
  }

  // Twin Counter-Rotating Solar Halo Rings framing the Boss!
  const haloOuter = new THREE.Group();
  const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(23, 1.1, 10, 48), obsidianMat);
  haloOuter.add(outerTorus);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.4, 1.6), goldTrimMat);
    fin.position.set(Math.cos(a) * 24.5, Math.sin(a) * 24.5, 0);
    fin.rotation.z = a - Math.PI / 2;
    haloOuter.add(fin);
  }
  haloOuter.position.set(0, 1.5, -9);
  root.add(haloOuter);

  const haloInner = new THREE.Group();
  const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(16.5, 0.6, 8, 36), solarEmissiveMat);
  haloInner.add(innerTorus);
  haloInner.position.set(0, 1.5, -7);
  root.add(haloInner);

  // 4 Destructible Wing Rail-Turrets
  const turretCoords: [number, number, number][] = [
    [-20, -2.5, 7.2],
    [20, -2.5, 7.2],
    [-35, 1.4, 3.8],
    [35, 1.4, 3.8],
  ];
  const turretNodes: THREE.Group[] = [];
  for (const [tx, ty, tz] of turretCoords) {
    const tNode = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.0, 2.4, 8), gunmetalMat.clone());
    tNode.add(base);

    const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 6.2, 8), obsidianMat.clone());
    barrelL.rotation.x = Math.PI / 2;
    barrelL.position.set(-0.9, 0, 3.2);
    tNode.add(barrelL);

    const barrelR = barrelL.clone();
    barrelR.position.x = 0.9;
    tNode.add(barrelR);

    const lens = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5a36 }));
    lens.position.set(0, 0.3, 2.1);
    tNode.add(lens);

    tNode.position.set(tx, ty, tz);
    root.add(tNode);
    turretNodes.push(tNode);
  }

  // 2 Dorsal Shield Capacitor Pylons
  const pylonNodes: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pNode = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 7.4, 3.8), gunmetalMat.clone());
    pNode.add(housing);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(2.2, 0),
      new THREE.MeshBasicMaterial({ color: 0x62e8ff })
    );
    crystal.position.set(0, 4.4, 0);
    pNode.add(crystal);

    pNode.position.set(side * 12.5, 8.2, 3.5);
    root.add(pNode);
    pylonNodes.push(pNode);
  }

  // Exposed Incandescent Core Solar Reactor
  const coreMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(5.2, 2),
    new THREE.MeshBasicMaterial({ color: 0xffd275 })
  );
  coreMesh.position.set(0, 0, 12.5);
  root.add(coreMesh);

  const coreLight = new THREE.PointLight(0xffa442, 12, 95, 1.4);
  coreLight.position.set(0, 0, 18);
  root.add(coreLight);

  // Articulated Armor Iris Petals protecting the Core in Phase 1
  const irisPetals: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.2, 1.5), obsidianMat);
    petal.position.set(Math.cos(a) * 3.8, Math.sin(a) * 3.8, 15.8);
    petal.rotation.z = a;
    root.add(petal);
    irisPetals.push(petal);
  }

  // Translucent Hexagonal Energy Barrier Dome over the Core
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(8.8, 24, 18),
    new THREE.MeshBasicMaterial({
      map: textures.hexShieldMap,
      color: 0x6ee7ff,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  shieldDome.position.set(0, 0, 13.5);
  root.add(shieldDome);

  // Orbital Hyper-Beam Charge Orb + Volumetric Sweeping Laser Cylinder
  const laserChargeOrb = new THREE.Mesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  laserChargeOrb.position.set(0, 0, 17.5);
  laserChargeOrb.visible = false;
  root.add(laserChargeOrb);

  const beamGeo = new THREE.CylinderGeometry(3.4, 4.8, 320, 16, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 160);
  const laserBeam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xff6229,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  laserBeam.position.set(0, 0, 17.5);
  laserBeam.visible = false;
  root.add(laserBeam);

  const coreBeamGeo = new THREE.CylinderGeometry(1.35, 1.8, 320, 12);
  coreBeamGeo.rotateX(Math.PI / 2);
  coreBeamGeo.translate(0, 0, 160);
  const laserCoreLine = new THREE.Mesh(
    coreBeamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xfff8db,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  laserBeam.add(laserCoreLine);

  // Secondary Cross-Sweeping Orbital Beam for Stage 10 Phase 3 Supernova!
  const laserBeam2 = laserBeam.clone();
  laserBeam2.visible = false;
  root.add(laserBeam2);

  return {
    root,
    haloOuter,
    haloInner,
    haloInnerMesh: innerTorus,
    turretNodes,
    pylonNodes,
    shieldDome,
    irisPetals,
    coreMesh,
    coreLight,
    laserBeam,
    laserBeam2,
    laserChargeOrb,
    laserCoreLine,
  };
}

export function createStrikerModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const hullMat = makeHullMaterial(0x1e2025, textures, 0.34, 0.78);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf0a63b,
    emissive: 0x663608,
    emissiveIntensity: 0.45,
    roughness: 0.32,
    metalness: 0.8,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffbe55 });

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.95, 6.2, 6), hullMat);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.15, 0.46, 1.0);
  g.add(body);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 1.6), hullMat);
    wing.position.set(side * 2.4, 0, -0.3);
    wing.rotation.y = side * 0.35;
    g.add(wing);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.1, 0.35), goldMat);
    trim.position.set(side * 2.4, 0.12, 0.25);
    trim.rotation.y = side * 0.35;
    g.add(trim);
  }

  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 1.5), glowMat);
  visor.position.set(0, 0.32, 0.6);
  g.add(visor);

  const exhaust = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.4, 8), glowMat);
  exhaust.rotation.x = -Math.PI / 2;
  exhaust.position.set(0, 0, -4.1);
  g.add(exhaust);

  return g;
}

export function createPhantomModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const stealthMat = new THREE.MeshStandardMaterial({
    color: 0x1a2838,
    map: textures.hullMap,
    roughness: 0.25,
    metalness: 0.88,
    transparent: true,
    opacity: 0.92,
  });
  const cyanMat = new THREE.MeshBasicMaterial({
    color: 0x62f2ff,
    transparent: true,
    opacity: 0.88,
  });

  // Faceted stealth diamond wing silhouette
  const wing = new THREE.Mesh(new THREE.ConeGeometry(4.8, 6.2, 4), stealthMat);
  wing.rotation.x = Math.PI / 2;
  wing.rotation.z = Math.PI / 4;
  wing.scale.set(1.25, 0.16, 1.0);
  g.add(wing);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 5.2), stealthMat);
  g.add(spine);

  const sensor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.6), cyanMat);
  sensor.position.set(0, 0.25, 1.4);
  g.add(sensor);

  g.userData.cloakMats = [stealthMat, cyanMat];
  return g;
}

export function createBastionModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const armorMat = makeHullMaterial(0x303b45, textures, 0.42, 0.78);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x4db8cc,
    emissive: 0x184f5c,
    emissiveIntensity: 0.5,
    roughness: 0.35,
    metalness: 0.7,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x6ee7ff });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.2, 13.5), armorMat);
  g.add(hull);

  for (const side of [-1, 1]) {
    const prow = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 8.5), armorMat);
    prow.position.set(side * 4.5, 0, 2.2);
    g.add(prow);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 7.2), trimMat);
    rail.position.set(side * 4.5, 1.4, 2.5);
    g.add(rail);

    const thruster = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.5, 8), glowMat);
    thruster.rotation.x = -Math.PI / 2;
    thruster.position.set(side * 3.6, 0, -9.2);
    g.add(thruster);
  }

  // Translucent regenerating Hex Shield Dome
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(8.4, 18, 14),
    new THREE.MeshBasicMaterial({
      map: textures.hexShieldMap,
      color: 0x6ee7ff,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  g.add(shieldMesh);
  g.userData.shieldMesh = shieldMesh;

  return g;
}

export function createPylonTurretModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const monoMat = makeHullMaterial(0x282b33, textures, 0.45, 0.78);
  const redGlow = new THREE.MeshBasicMaterial({ color: 0xff4b38 });
  const amberGlow = new THREE.MeshBasicMaterial({ color: 0xffb347 });

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 16, 6), monoMat);
  g.add(spire);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.55, 8, 24), monoMat);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), redGlow);
  core.position.z = 1.6;
  g.add(core);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const node = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 3.2), amberGlow);
    node.position.set(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 1.2);
    g.add(node);
  }

  g.userData.spinRing = ring;
  return g;
}

export function createRivalAceModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const obsidianMat = makeHullMaterial(0x16181e, textures, 0.28, 0.84);
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xe63a2e,
    emissive: 0x73120c,
    emissiveIntensity: 0.6,
    roughness: 0.3,
    metalness: 0.65,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff4c38 });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.3, 8.2, 6), obsidianMat);
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(1.2, 0.48, 1.0);
  nose.position.z = 2.6;
  g.add(nose);

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 7.6), obsidianMat);
  fuselage.position.z = -1.4;
  g.add(fuselage);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), glowMat);
  canopy.scale.set(0.85, 0.45, 2.2);
  canopy.position.set(0, 0.68, 1.2);
  g.add(canopy);

  for (const side of [-1, 1]) {
    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 2.6), obsidianMat);
    mainWing.position.set(side * 4.5, 0.05, -0.8);
    mainWing.rotation.y = side * -0.34;
    g.add(mainWing);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.14, 0.42), crimsonMat);
    blade.position.set(side * 4.6, 0.18, 0.35);
    blade.rotation.y = side * -0.34;
    g.add(blade);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 2.2), crimsonMat);
    tail.position.set(side * 2.1, 1.25, -3.9);
    tail.rotation.z = side * 0.38;
    g.add(tail);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.68, 5.2, 10), glowMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side * 1.1, -0.05, -7.2);
    g.add(flame);
  }

  return g;
}

export function createWhiteFangModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const pearlMat = makeHullMaterial(0xeae7e1, textures, 0.26, 0.78);
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0x5ce1e6,
    emissive: 0x165f6e,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.7,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x8ef7ff });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.2, 9.2, 6), pearlMat);
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(1.1, 0.44, 1.0);
  nose.position.z = 2.9;
  g.add(nose);

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.05, 7.6), pearlMat);
  fuselage.position.z = -1.4;
  g.add(fuselage);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), glowMat);
  canopy.scale.set(0.82, 0.42, 2.2);
  canopy.position.set(0, 0.65, 1.2);
  g.add(canopy);

  for (const side of [-1, 1]) {
    // Swept scissor-wing sniper frame + long forward rail-lances
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.18, 2.1), pearlMat);
    wing.position.set(side * 4.6, 0.05, -0.4);
    wing.rotation.y = side * 0.32;
    g.add(wing);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 7.4), iceMat);
    rail.position.set(side * 2.1, -0.15, 2.8);
    g.add(rail);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 2.1), iceMat);
    tail.position.set(side * 1.9, 1.2, -3.8);
    tail.rotation.z = side * -0.42;
    g.add(tail);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.62, 5.4, 10), glowMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side * 1.0, -0.05, -7.2);
    g.add(flame);
  }

  return g;
}

export function createFrostLancerModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const glacialMat = makeHullMaterial(0xdbe8f2, textures, 0.28, 0.76);
  const slateMat = makeHullMaterial(0x283c4f, textures, 0.38, 0.82);
  const cryoGlow = new THREE.MeshBasicMaterial({ color: 0x7ef2ff });

  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.88, 7.2, 6), glacialMat);
  needle.rotation.x = Math.PI / 2;
  needle.scale.set(1.05, 0.44, 1.0);
  needle.position.z = 0.8;
  g.add(needle);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 1.5), slateMat);
    wing.position.set(side * 2.5, 0, -0.5);
    wing.rotation.y = side * -0.42;
    g.add(wing);

    // Twin forward cryo-rail needles
    const lance = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 5.6), glacialMat);
    lance.position.set(side * 1.45, -0.1, 1.8);
    g.add(lance);

    const coil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 4.2), cryoGlow);
    coil.position.set(side * 1.45, 0.05, 2.0);
    g.add(coil);

    const exhaust = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.2, 8), cryoGlow);
    exhaust.rotation.x = -Math.PI / 2;
    exhaust.position.set(side * 0.9, 0, -4.4);
    g.add(exhaust);
  }

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 1.6), cryoGlow);
  visor.position.set(0, 0.3, 0.9);
  g.add(visor);

  return g;
}

export function createCarrierModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const hullMat = makeHullMaterial(0x2c323b, textures, 0.42, 0.78);
  const deckMat = makeHullMaterial(0x414852, textures, 0.48, 0.65);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd99634,
    emissive: 0x522e08,
    emissiveIntensity: 0.4,
    roughness: 0.35,
    metalness: 0.74,
  });
  const bayGlow = new THREE.MeshBasicMaterial({ color: 0x69e2ff });
  const engineGlow = new THREE.MeshBasicMaterial({ color: 0xffa43b });

  // Twin armored catamaran flight decks
  for (const side of [-1, 1]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, 34), deckMat);
    deck.position.set(side * 7.8, 0.6, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // Runway stripe trim
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 30), goldMat);
    strip.position.set(side * 7.8, 1.88, 0);
    g.add(strip);

    // Outrigger armor hull
    const flank = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, 24), hullMat);
    flank.position.set(side * 12.2, -0.4, -2);
    g.add(flank);

    // Twin capital thrusters per deck
    for (const dx of [-1.8, 1.8]) {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.65, 4.8, 10), hullMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(side * 7.8 + dx, -0.2, -18.5);
      g.add(nozzle);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(1.25, 6.2, 8), engineGlow);
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(side * 7.8 + dx, -0.2, -23.6);
      g.add(flame);
    }
  }

  // Central bridge spine + illuminated drone hangar bay
  const spine = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.4, 26), hullMat);
  spine.position.set(0, -0.6, -1.5);
  g.add(spine);

  const hangarBay = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.2, 2.2), bayGlow);
  hangarBay.position.set(0, -0.8, 11.8);
  g.add(hangarBay);

  // Command island tower on starboard deck
  const island = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5.2, 9.4), hullMat);
  island.position.set(9.2, 4.2, -4.5);
  g.add(island);

  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.9, 0.6), bayGlow);
  bridgeGlass.position.set(9.2, 5.5, 0.4);
  g.add(bridgeGlass);

  return g;
}

export function createGoldSeraphModel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const obsidianMat = makeHullMaterial(0x1b1d24, textures, 0.28, 0.86);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4bd47,
    emissive: 0x804d0a,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.9,
  });
  const radiantGlow = new THREE.MeshBasicMaterial({ color: 0xffe994 });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.3, 9.0, 6), obsidianMat);
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(1.18, 0.45, 1.0);
  nose.position.z = 2.9;
  g.add(nose);

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.15, 7.8), goldMat);
  fuselage.position.z = -1.4;
  g.add(fuselage);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), radiantGlow);
  canopy.scale.set(0.84, 0.44, 2.25);
  canopy.position.set(0, 0.72, 1.2);
  g.add(canopy);

  // Iconic rotating Solar Seraph Halo ring mounted behind cockpit!
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.18, 8, 28), radiantGlow);
  haloRing.position.set(0, 0.8, -2.5);
  g.add(haloRing);
  g.userData.haloRing = haloRing;

  for (const side of [-1, 1]) {
    // Upper gilded wing + lower obsidian blade wing
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.18, 2.3), goldMat);
    upperWing.position.set(side * 4.8, 0.55, -0.5);
    upperWing.rotation.y = side * -0.32;
    upperWing.rotation.z = side * 0.16;
    g.add(upperWing);

    const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 1.8), obsidianMat);
    lowerWing.position.set(side * 4.0, -0.45, -1.1);
    lowerWing.rotation.y = side * -0.26;
    lowerWing.rotation.z = side * -0.18;
    g.add(lowerWing);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 2.2), goldMat);
    tail.position.set(side * 2.0, 1.35, -3.9);
    tail.rotation.z = side * 0.4;
    g.add(tail);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.7, 5.6, 10), radiantGlow);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side * 1.05, -0.05, -7.4);
    g.add(flame);
  }

  return g;
}

