import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { QualityTier } from '../game/types';

const CINEMATIC_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uBoost: { value: 0 },
    uChroma: { value: 0 },
    uOverdrive: { value: 0 },
    uDamage: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uBoost;
    uniform float uChroma;
    uniform float uOverdrive;
    uniform float uDamage;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);

      // Subtle radial chromatic aberration during explosions, boost & bullet-time
      float ca = (uChroma * 0.011 + uBoost * 0.0032) * smoothstep(0.12, 0.85, dist);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + dir * ca).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - dir * ca).b;

      // Directional radial speed blur streaks at screen periphery during Afterburner Boost
      if (uBoost > 0.05) {
        float streakMask = smoothstep(0.28, 0.82, dist) * uBoost;
        vec3 blur =
          texture2D(tDiffuse, vUv - dir * 0.008 * streakMask).rgb * 0.5 +
          texture2D(tDiffuse, vUv - dir * 0.017 * streakMask).rgb * 0.5;
        col = mix(col, blur, streakMask * 0.36);
      }

      // Bullet-time Overdrive color grade: crisp cool-gold cinema shift
      if (uOverdrive > 0.01) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 graded = mix(vec3(lum) * vec3(0.88, 0.98, 1.12), col * vec3(1.06, 1.02, 0.96), 0.62);
        col = mix(col, graded, uOverdrive * 0.68);
      }

      // Dynamic cinema vignette
      float vig = smoothstep(0.95, 0.25, dist);
      col *= mix(1.0, vig, 0.34 + uBoost * 0.18 + uOverdrive * 0.16);

      // Damage crimson rim flash
      if (uDamage > 0.005) {
        float edge = smoothstep(0.28, 0.82, dist);
        col = mix(col, vec3(0.92, 0.16, 0.1), edge * uDamage * 0.68);
      }

      // Ultra-fine cinema grain
      float grain = (rand(vUv + fract(uTime)) - 0.5) * 0.022;
      col += grain;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostFXPipeline {
  public readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly cinematicPass: ShaderPass;
  private quality: QualityTier = 'ultra';

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const size = new THREE.Vector2();
    renderer.getSize(size);

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(size, 0.38, 0.42, 0.84);
    this.composer.addPass(this.bloomPass);

    this.cinematicPass = new ShaderPass(CINEMATIC_SHADER);
    this.composer.addPass(this.cinematicPass);

    this.composer.addPass(new OutputPass());
  }

  public setQuality(quality: QualityTier): void {
    this.quality = quality;
    this.bloomPass.strength = quality === 'ultra' ? 0.38 : 0.24;
    this.bloomPass.radius = quality === 'ultra' ? 0.42 : 0.26;
  }

  public setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  public updateUniforms(
    elapsed: number,
    boost: number,
    chroma: number,
    overdrive: number,
    damage: number
  ): void {
    this.cinematicPass.uniforms.uTime.value = elapsed;
    this.cinematicPass.uniforms.uBoost.value = boost;
    this.cinematicPass.uniforms.uChroma.value = chroma;
    this.cinematicPass.uniforms.uOverdrive.value = overdrive;
    this.cinematicPass.uniforms.uDamage.value = damage;
  }

  public render(): void {
    this.composer.render();
  }

  public getQuality(): QualityTier {
    return this.quality;
  }
}
