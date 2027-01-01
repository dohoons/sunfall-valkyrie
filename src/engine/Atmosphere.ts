import * as THREE from 'three';
import type { BiomeId } from '../game/types';

interface AtmospherePalette {
  zenith: THREE.Color;
  midSky: THREE.Color;
  horizon: THREE.Color;
  sunColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  eclipse: number;
  aurora: number;
  stars: number;
  lightning: 'none' | 'cyan' | 'crimson';
}

const BIOME_PALETTES: Record<BiomeId, AtmospherePalette> = {
  canyon: {
    zenith: new THREE.Color('#132238'),
    midSky: new THREE.Color('#5a4649'),
    horizon: new THREE.Color('#e89954'),
    sunColor: new THREE.Color('#fff2c6'),
    fogColor: new THREE.Color('#cc844c'),
    fogDensity: 0.0017,
    sunIntensity: 3.1,
    hemiSky: new THREE.Color('#9db9db'),
    hemiGround: new THREE.Color('#94542f'),
    eclipse: 0,
    aurora: 0,
    stars: 0,
    lightning: 'none',
  },
  caldera: {
    zenith: new THREE.Color('#120c10'),
    midSky: new THREE.Color('#5c251d'),
    horizon: new THREE.Color('#f06429'),
    sunColor: new THREE.Color('#ffbd70'),
    fogColor: new THREE.Color('#9c4022'),
    fogDensity: 0.00195,
    sunIntensity: 3.35,
    hemiSky: new THREE.Color('#a66b60'),
    hemiGround: new THREE.Color('#7a2410'),
    eclipse: 0,
    aurora: 0,
    stars: 0,
    lightning: 'none',
  },
  cloudsea: {
    zenith: new THREE.Color('#12365e'),
    midSky: new THREE.Color('#4d7da6'),
    horizon: new THREE.Color('#f5cfa0'),
    sunColor: new THREE.Color('#fff9e6'),
    fogColor: new THREE.Color('#d9be9c'),
    fogDensity: 0.00145,
    sunIntensity: 3.45,
    hemiSky: new THREE.Color('#c2dcf5'),
    hemiGround: new THREE.Color('#c4a482'),
    eclipse: 0,
    aurora: 0,
    stars: 0,
    lightning: 'none',
  },
  orbital: {
    zenith: new THREE.Color('#0a1324'),
    midSky: new THREE.Color('#273b56'),
    horizon: new THREE.Color('#d48454'),
    sunColor: new THREE.Color('#ffe0a8'),
    fogColor: new THREE.Color('#665864'),
    fogDensity: 0.00175,
    sunIntensity: 3.0,
    hemiSky: new THREE.Color('#7ca3cc'),
    hemiGround: new THREE.Color('#4a3c42'),
    eclipse: 0.25,
    aurora: 0,
    stars: 0.35,
    lightning: 'none',
  },
  eclipse: {
    zenith: new THREE.Color('#08090f'),
    midSky: new THREE.Color('#451619'),
    horizon: new THREE.Color('#dc4722'),
    sunColor: new THREE.Color('#ff964d'),
    fogColor: new THREE.Color('#782819'),
    fogDensity: 0.00205,
    sunIntensity: 3.6,
    hemiSky: new THREE.Color('#8f4a45'),
    hemiGround: new THREE.Color('#571e12'),
    eclipse: 1.0,
    aurora: 0,
    stars: 0.3,
    lightning: 'none',
  },
  night: {
    zenith: new THREE.Color('#050912'),
    midSky: new THREE.Color('#0e1c30'),
    horizon: new THREE.Color('#294561'),
    sunColor: new THREE.Color('#a8d0ff'),
    fogColor: new THREE.Color('#132236'),
    fogDensity: 0.00215,
    sunIntensity: 1.65,
    hemiSky: new THREE.Color('#4c76a8'),
    hemiGround: new THREE.Color('#1a2433'),
    eclipse: 0,
    aurora: 0,
    stars: 0.75,
    lightning: 'none',
  },
  ionstorm: {
    zenith: new THREE.Color('#07171f'),
    midSky: new THREE.Color('#16404d'),
    horizon: new THREE.Color('#4ba8a8'),
    sunColor: new THREE.Color('#c9fff8'),
    fogColor: new THREE.Color('#245963'),
    fogDensity: 0.00205,
    sunIntensity: 2.55,
    hemiSky: new THREE.Color('#7fd4d4'),
    hemiGround: new THREE.Color('#1e3d42'),
    eclipse: 0,
    aurora: 0,
    stars: 0,
    lightning: 'cyan',
  },
  trench: {
    zenith: new THREE.Color('#0b0c10'),
    midSky: new THREE.Color('#301a16'),
    horizon: new THREE.Color('#d96626'),
    sunColor: new THREE.Color('#ffb866'),
    fogColor: new THREE.Color('#5c2b1a'),
    fogDensity: 0.0022,
    sunIntensity: 3.2,
    hemiSky: new THREE.Color('#8c5b4a'),
    hemiGround: new THREE.Color('#662612'),
    eclipse: 0.65,
    aurora: 0,
    stars: 0.2,
    lightning: 'none',
  },
  glacier: {
    zenith: new THREE.Color('#0d2640'),
    midSky: new THREE.Color('#5e90b5'),
    horizon: new THREE.Color('#dff2ff'),
    sunColor: new THREE.Color('#f7fcff'),
    fogColor: new THREE.Color('#b0d2e8'),
    fogDensity: 0.00155,
    sunIntensity: 3.3,
    hemiSky: new THREE.Color('#d8f0ff'),
    hemiGround: new THREE.Color('#7ba5c2'),
    eclipse: 0,
    aurora: 0.15,
    stars: 0,
    lightning: 'none',
  },
  aurora: {
    zenith: new THREE.Color('#030914'),
    midSky: new THREE.Color('#0c2930'),
    horizon: new THREE.Color('#2d756e'),
    sunColor: new THREE.Color('#9efff0'),
    fogColor: new THREE.Color('#143338'),
    fogDensity: 0.0019,
    sunIntensity: 1.9,
    hemiSky: new THREE.Color('#52ccb8'),
    hemiGround: new THREE.Color('#162b30'),
    eclipse: 0,
    aurora: 1.0,
    stars: 0.9,
    lightning: 'none',
  },
  stratosphere: {
    zenith: new THREE.Color('#020308'),
    midSky: new THREE.Color('#09142b'),
    horizon: new THREE.Color('#3a7ec4'),
    sunColor: new THREE.Color('#fff5e0'),
    fogColor: new THREE.Color('#102342'),
    fogDensity: 0.00135,
    sunIntensity: 3.55,
    hemiSky: new THREE.Color('#6ca8e8'),
    hemiGround: new THREE.Color('#121e33'),
    eclipse: 0.4,
    aurora: 0,
    stars: 1.0,
    lightning: 'none',
  },
  crimsonstorm: {
    zenith: new THREE.Color('#0f0407'),
    midSky: new THREE.Color('#521218'),
    horizon: new THREE.Color('#f24829'),
    sunColor: new THREE.Color('#ffaa66'),
    fogColor: new THREE.Color('#6e1b14'),
    fogDensity: 0.0022,
    sunIntensity: 3.45,
    hemiSky: new THREE.Color('#b54b43'),
    hemiGround: new THREE.Color('#4d100c'),
    eclipse: 0.85,
    aurora: 0,
    stars: 0,
    lightning: 'crimson',
  },
};

const SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uTime;
  uniform float uEclipse;
  uniform float uAurora;
  uniform float uStars;
  uniform float uFlash;
  uniform vec3 uFlashColor;
  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.2, 1.0);

    float lowerBand = smoothstep(-0.08, 0.22, h);
    float upperBand = smoothstep(0.14, 0.78, h);
    vec3 sky = mix(uHorizon * 0.72, uHorizon, smoothstep(-0.18, 0.02, h));
    sky = mix(sky, uMidSky, lowerBand);
    sky = mix(sky, uZenith, upperBand);

    // Starfield for Night, Aurora & Stratosphere edge-of-space!
    if (uStars > 0.02 && dir.y > 0.06) {
      vec2 starGrid = floor(dir.xz / (dir.y + 0.35) * 180.0);
      float s = hash(starGrid);
      float twinkle = 0.7 + 0.3 * sin(uTime * 3.0 + s * 60.0);
      float starMask = smoothstep(0.992, 0.999, s) * smoothstep(0.06, 0.32, dir.y);
      sky += vec3(0.88, 0.94, 1.0) * starMask * twinkle * uStars * 1.4;
    }

    // Rippling Emerald-Teal Aurora Curtains!
    if (uAurora > 0.02 && dir.y > 0.04) {
      vec2 aUv = vec2(dir.x * 3.2, dir.z * 1.8);
      float wave = sin(aUv.x * 3.5 + uTime * 0.45 + fbm(aUv + uTime * 0.12) * 3.0);
      float ribbon = exp(-abs(dir.y - 0.28 - wave * 0.08) * 10.5);
      float verticalStreaks = smoothstep(0.35, 0.85, fbm(vec2(dir.x * 16.0 + uTime * 0.25, dir.y * 2.5)));
      vec3 aCol = mix(vec3(0.12, 0.95, 0.68), vec3(0.28, 0.82, 1.0), smoothstep(0.18, 0.45, dir.y));
      sky += aCol * ribbon * verticalStreaks * uAurora * 0.95;
    }

    // High-altitude windswept cirrus clouds
    if (dir.y > 0.015) {
      vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.45;
      cloudUv.y -= uTime * 0.045;
      cloudUv.x += uTime * 0.012;
      float c = fbm(cloudUv * vec2(1.1, 2.2));
      float cloudMask = smoothstep(0.47, 0.78, c) * smoothstep(0.015, 0.18, dir.y) * smoothstep(0.92, 0.22, dir.y);
      vec3 cloudLit = mix(uMidSky * 1.15, uSunColor * 0.92, clamp(dot(dir, uSunDir) * 0.5 + 0.55, 0.0, 1.0));
      sky = mix(sky, cloudLit, cloudMask * (0.48 - uStars * 0.22));
    }

    // Mie forward-scattered solar glow & corona
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float wideHaze = pow(sunDot, 7.0) * 0.28;
    float tightGlow = pow(sunDot, 64.0) * 0.65;
    float disk = smoothstep(0.9974, 0.9991, sunDot);

    float eclipseCore = smoothstep(0.9980, 0.9992, sunDot) * uEclipse;
    vec3 sunFinal = uSunColor * (wideHaze + tightGlow) + uSunColor * 1.9 * disk * (1.0 - eclipseCore * 0.92);
    float ring = smoothstep(0.9962, 0.9978, sunDot) * (1.0 - smoothstep(0.9980, 0.9990, sunDot));
    sunFinal += vec3(1.0, 0.45, 0.18) * ring * 2.4 * uEclipse;

    sky += sunFinal;

    // Warm horizon dust/atmosphere band
    float dustBand = exp(-abs(dir.y) * 14.0) * 0.28;
    sky = mix(sky, uHorizon * 1.04, dustBand);

    // Ion Storm / Crimson Superstorm lightning flash
    sky += uFlashColor * uFlash * 0.44;

    gl_FragColor = vec4(sky, 1.0);
  }
`;

export class AtmosphereSystem {
  public readonly skyMesh: THREE.Mesh;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly rimLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly fog: THREE.FogExp2;
  public readonly sunDirection = new THREE.Vector3(-0.38, 0.34, -0.86).normalize();

  private readonly skyUniforms: {
    uZenith: { value: THREE.Color };
    uMidSky: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uTime: { value: number };
    uEclipse: { value: number };
    uAurora: { value: number };
    uStars: { value: number };
    uFlash: { value: number };
    uFlashColor: { value: THREE.Color };
  };

  private readonly sunShafts: THREE.Group;
  private targetBiome: BiomeId = 'canyon';
  private currentEclipse = 0;
  private currentAurora = 0;
  private currentStars = 0;
  private lightningTimer = 2.5;
  private lightningFlash = 0;

  constructor(scene: THREE.Scene, glowSprite: THREE.CanvasTexture) {
    const initial = BIOME_PALETTES.canyon;

    this.skyUniforms = {
      uZenith: { value: initial.zenith.clone() },
      uMidSky: { value: initial.midSky.clone() },
      uHorizon: { value: initial.horizon.clone() },
      uSunColor: { value: initial.sunColor.clone() },
      uSunDir: { value: this.sunDirection.clone() },
      uTime: { value: 0 },
      uEclipse: { value: 0 },
      uAurora: { value: 0 },
      uStars: { value: 0 },
      uFlash: { value: 0 },
      uFlashColor: { value: new THREE.Color('#69f0ff') },
    };

    const skyGeo = new THREE.SphereGeometry(1400, 40, 24);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.renderOrder = -10;
    scene.add(this.skyMesh);

    this.fog = new THREE.FogExp2(initial.fogColor.getHex(), initial.fogDensity);
    scene.fog = this.fog;

    this.sunLight = new THREE.DirectionalLight(initial.sunColor, initial.sunIntensity);
    this.sunLight.position.copy(this.sunDirection).multiplyScalar(180);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 420;
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7caad4, 1.15);
    this.rimLight.position.set(-55, 65, 95);
    scene.add(this.rimLight);

    this.hemiLight = new THREE.HemisphereLight(initial.hemiSky, initial.hemiGround, 0.92);
    scene.add(this.hemiLight);

    this.sunShafts = new THREE.Group();
    const shaftMat = new THREE.MeshBasicMaterial({
      map: glowSprite,
      color: 0xffc67d,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });

    for (let i = 0; i < 4; i++) {
      const w = 160 + i * 75;
      const h = 420 + i * 95;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shaftMat.clone());
      mesh.position.set(
        this.sunDirection.x * 680 + (i - 1.5) * 85,
        this.sunDirection.y * 680 - 45,
        this.sunDirection.z * 680
      );
      mesh.rotation.z = (i - 1.5) * 0.22;
      this.sunShafts.add(mesh);
    }
    scene.add(this.sunShafts);
  }

  public setBiome(biome: BiomeId): void {
    this.targetBiome = biome;
  }

  public update(dt: number, elapsed: number, cameraPos: THREE.Vector3): void {
    this.skyUniforms.uTime.value = elapsed;
    this.skyMesh.position.copy(cameraPos);
    this.sunShafts.position.set(cameraPos.x * 0.15, cameraPos.y * 0.1, cameraPos.z);

    this.sunLight.target.position.set(cameraPos.x * 0.3, 0, -45);
    this.sunLight.position
      .copy(this.sunLight.target.position)
      .addScaledVector(this.sunDirection, 180);

    const target = BIOME_PALETTES[this.targetBiome];
    const rate = Math.min(1, dt * 1.15);

    this.skyUniforms.uZenith.value.lerp(target.zenith, rate);
    this.skyUniforms.uMidSky.value.lerp(target.midSky, rate);
    this.skyUniforms.uHorizon.value.lerp(target.horizon, rate);
    this.skyUniforms.uSunColor.value.lerp(target.sunColor, rate);

    this.currentEclipse += (target.eclipse - this.currentEclipse) * Math.min(1, dt * 0.9);
    this.currentAurora += (target.aurora - this.currentAurora) * Math.min(1, dt * 0.9);
    this.currentStars += (target.stars - this.currentStars) * Math.min(1, dt * 0.9);
    this.skyUniforms.uEclipse.value = this.currentEclipse;
    this.skyUniforms.uAurora.value = this.currentAurora;
    this.skyUniforms.uStars.value = this.currentStars;

    if (target.lightning !== 'none') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 2.0 + Math.random() * 3.8;
        this.lightningFlash = 1.0;
      }
      this.skyUniforms.uFlashColor.value.set(target.lightning === 'crimson' ? '#ff6142' : '#73f2ff');
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    this.skyUniforms.uFlash.value = this.lightningFlash;

    this.fog.color.lerp(target.fogColor, rate);
    this.fog.density += (target.fogDensity - this.fog.density) * rate;
    this.sunLight.color.lerp(target.sunColor, rate);
    this.sunLight.intensity += (target.sunIntensity + this.lightningFlash * 2.6 - this.sunLight.intensity) * rate;
    this.hemiLight.color.lerp(target.hemiSky, rate);
    this.hemiLight.groundColor.lerp(target.hemiGround, rate);

    this.sunShafts.children.forEach((child, idx) => {
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.color.copy(this.skyUniforms.uHorizon.value);
      const baseOp = this.targetBiome === 'night' || this.targetBiome === 'aurora' ? 0.035 : 0.09;
      mat.opacity = baseOp + Math.sin(elapsed * 0.7 + idx * 1.4) * 0.025;
    });
  }
}
