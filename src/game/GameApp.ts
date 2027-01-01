import * as THREE from 'three';
import {
  ARMORY_ITEMS,
  CHASSIS_CONFIGS,
  FLIGHT_BOUNDS,
  SERAPHIM_UNLOCK_COST,
  WORLD_CONFIG,
} from './config';
import {
  CAMPAIGN_STAGES,
  CHAPTER_META,
  getChapterForStage,
  getStageDef,
  type CampaignStageDef,
} from './stages';
import type {
  ArmoryKey,
  BiomeId,
  ChassisConfig,
  ChassisId,
  GameMode,
  GameSettings,
  GameState,
  SaveRecord,
  Targetable,
  UpgradeOption,
} from './types';
import { createProceduralTextures, type ProceduralTextures } from '../engine/Textures';
import { AtmosphereSystem } from '../engine/Atmosphere';
import { CanyonWorld } from '../engine/World';
import { PostFXPipeline } from '../engine/PostFX';
import { createPlayerCraft, type PlayerCraftRig } from '../engine/Models';
import { VFXSystem } from '../engine/VFX';
import { AudioEngine } from '../engine/AudioEngine';
import { CombatSystem } from './Combat';
import {
  BossPartTarget,
  EnemyDirector,
  StandardEnemy,
  type BossVariant,
  type StandardEnemyKind,
} from './Enemies';
import { TacticalHUDCanvas } from './HUDCanvas';

const STORAGE_KEY = 'sunfall_valkyrie_record_v2';

const UPGRADE_POOL: UpgradeOption[] = [
  {
    id: 'weapon_overclock',
    code: 'MOD-01 // OVERCLOCK',
    title: '트윈 화력 오버클럭',
    description: '주무장 데미지 +24%, 연사 속도 +14% 영구 증가',
    accent: 'amber',
  },
  {
    id: 'extra_locks',
    code: 'MOD-02 // SWARM POD',
    title: '스웜 확장 락온 포드',
    description: '멀티 락온 미사일 최대 탄수 +2발 확장 및 재장전 속도 +22%',
    accent: 'ice',
  },
  {
    id: 'thermite_missiles',
    code: 'MOD-03 // THERMITE',
    title: '고열 유도 탄두',
    description: '호밍 미사일 데미지 +36% 증폭 및 폭발 충격파 강화',
    accent: 'vermilion',
  },
  {
    id: 'aegis_matrix',
    code: 'MOD-04 // AEGIS',
    title: '이지스 쉴드 증폭기',
    description: '최대 쉴드 +40, 재생 속도 +35% 및 선체 30% 긴급 수복',
    accent: 'ice',
  },
  {
    id: 'phase_capacitor',
    code: 'MOD-05 // OVERDRIVE',
    title: '위상 커패시터',
    description: '회피 롤 쿨다운 -25%, 오버드라이브 충전 속도 +35%',
    accent: 'amber',
  },
  {
    id: 'emergency_repair',
    code: 'MOD-06 // NANITE',
    title: '긴급 나나이트 완전 수복',
    description: '선체·쉴드 100% 완전 복구 및 오버드라이브 +50% 충전',
    accent: 'amber',
  },
  {
    id: 'twin_nova',
    code: 'MOD-07 // SOLAR AMP',
    title: '솔라 노바 증폭 코어',
    description: '솔라 노바 EMP 화력 +55% 및 발동 시 쉴드 50% 즉시 회복',
    accent: 'vermilion',
  },
  {
    id: 'afterburner_turbo',
    code: 'MOD-08 // TURBO',
    title: '애프터버너 터보 튜닝',
    description: '기체 기동 속도 +14%, 부스트 회복 속도 +35% 증가',
    accent: 'ice',
  },
  {
    id: 'hull_plating',
    code: 'MOD-09 // TITANIUM',
    title: '강화 티타늄 선체 장갑',
    description: '최대 선체 내구도 +35 영구 증가 및 선체 +45 즉시 수복',
    accent: 'amber',
  },
];

interface OrbitalMeteor {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  life: number;
  trailTimer: number;
}

export class GameApp {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTextures;
  private readonly atmosphere: AtmosphereSystem;
  private readonly world: CanyonWorld;
  private readonly postfx: PostFXPipeline;
  private readonly vfx: VFXSystem;
  private readonly audio: AudioEngine;
  private readonly combat: CombatSystem;
  private readonly enemies: EnemyDirector;
  private readonly hudCanvas: TacticalHUDCanvas;

  private playerRig!: PlayerCraftRig;
  private chassisId: ChassisId = 'solaris';
  private chassis: ChassisConfig = CHASSIS_CONFIGS.solaris;

  private mode: GameMode = 'campaign';
  private state: GameState = 'title';
  private selectedChapter: 1 | 2 | 3 | 4 = 1;
  private selectedStartStage = 1;
  private currentStageNum = 1;
  private currentStageDef: CampaignStageDef = CAMPAIGN_STAGES[0];
  private stageBossSpawned = false;
  private unlockedStage = 1;
  private stageRanks: Record<number, string> = {};
  private endlessWave = 1;
  private bossRushStage = 0; // 0..6 (7-Boss Ultimate Rush)

  // Persistent Hangar Economy & Permanent Armory Upgrades
  private credits = 0;
  private sortieCreditsEarned = 0;
  private armoryLevels: Record<ArmoryKey, number> = {
    weapon: 0,
    missile: 0,
    hull: 0,
    shield: 0,
    thruster: 0,
    reactor: 0,
  };
  private seraphimUnlocked = false;
  private armoryOpen = false;

  // Live Run Upgrade Modifiers (preserved on Checkpoint Retry!)
  private primaryDamageMult = 1;
  private fireRateMult = 1;
  private missileDamageMult = 1;
  private missileReloadMult = 1;
  private bonusLocks = 0;
  private bonusShield = 0;
  private bonusHull = 0;
  private shieldRegenMult = 1;
  private rollCooldownMult = 1;
  private overdriveGainMult = 1;
  private novaDamageMult = 1;
  private novaHealsShield = false;
  private moveSpeedMult = 1;
  private boostRegenMult = 1;
  private upgradeLevels: Record<string, number> = {};
  private currentUpgradeChoices: UpgradeOption[] = [];
  private pendingNextAction: (() => void) | null = null;

  // Player kinematic & combat state
  private readonly playerPos = new THREE.Vector3(0, 4, 0);
  private readonly playerVel = new THREE.Vector3();
  private bankAngle = 0;
  private pitchAngle = 0;
  private hull = 100;
  private shield = 100;
  private shieldDelayTimer = 0;
  private boostEnergy = 100;
  private boostFactor = 0;
  private overdriveGauge = 0;

  // Weapon & Lock-on state
  private fireCooldown = 0;
  private gunSideToggle = false;
  private isFiringPrimary = false;
  private isPaintingLocks = false;
  private lockedTargets: Targetable[] = [];
  private missileAmmo = 6;
  private missileReloadTimer = 0;
  private lockScanCooldown = 0;

  // Barrel Roll & Bullet-Time Overdrive
  private rollTimer = 0;
  private rollDuration = 0.44;
  private rollDir = 1;
  private rollCooldown = 0;
  private lastTapKey = '';
  private lastTapTime = 0;
  private bulletTimeRemaining = 0;
  private hitstopTimer = 0;

  // Stage Hazards: Orbital Debris Meteors & Laser Barrier Gates
  private readonly meteors: OrbitalMeteor[] = [];
  private readonly meteorGeo = new THREE.DodecahedronGeometry(2.2, 0);
  private meteorSpawnTimer = 1.4;
  private laserGateTimer = 3.2;

  // Camera & PostFX juice
  private launchTransition = 0;
  private shakeIntensity = 0;
  private chromaPulse = 0;
  private damageFlash = 0;
  private hitMarkerAlpha = 0;
  private killMarkerAlpha = 0;

  // Campaign telemetry & score
  private score = 0;
  private kills = 0;
  private stageKills = 0;
  private stageGoal = 14;
  private combo = 1.0;
  private maxCombo = 1.0;
  private comboTimer = 0;
  private perfectDodges = 0;
  private sortieSeconds = 0;
  private waveSpawnTimer = 0;

  // Input state
  private readonly keys = new Set<string>();
  private pointerNdcX = 0;
  private pointerNdcY = 0;
  private aimScreenX = window.innerWidth * 0.5;
  private aimScreenY = window.innerHeight * 0.5;

  // Mobile / Touch Virtual Flight Jog & Deadlock-Proof Action Pad state
  private touchModeSetting: 'auto' | 'on' | 'off' = 'auto';
  private touchControlsEnabled = false;
  private jogPointerId: number | null = null;
  private jogCenterX = 0;
  private jogCenterY = 0;
  private jogX = 0;
  private jogY = 0;
  private touchFiring = false;
  private touchAutoFire = false;
  private touchBoosting = false;
  private readonly touchResetCallbacks: Array<() => void> = [];

  // Settings & timing
  private readonly settings: GameSettings = {
    quality: 'ultra',
    volume: 0.75,
    muted: false,
    invertY: false,
  };
  private lastTimestamp = 0;
  private elapsed = 0;
  private rafId = 0;

  // UI timers
  private commsTimeout = 0;
  private bannerTimeout = 0;

  // Reusable scratch vectors
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpAimWorld = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly aimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 150);

  private readonly dom: {
    webglCanvas: HTMLCanvasElement;
    hudCanvas: HTMLCanvasElement;
    letterboxTop: HTMLElement;
    letterboxBottom: HTMLElement;
    commsBar: HTMLElement;
    commsSpeaker: HTMLElement;
    commsText: HTMLElement;
    phaseBanner: HTMLElement;
    phaseEyebrow: HTMLElement;
    phaseTitle: HTMLElement;
    phaseSubtitle: HTMLElement;
    bossHud: HTMLElement;
    bossCode: HTMLElement;
    bossName: HTMLElement;
    bossSubsystems: HTMLElement;
    bossBarFill: HTMLElement;
    bossBarDelay: HTMLElement;
    flightHud: HTMLElement;
    hudScore: HTMLElement;
    hudCredits: HTMLElement;
    hudSector: HTMLElement;
    hudObjective: HTMLElement;
    hudComboWrap: HTMLElement;
    hudComboMult: HTMLElement;
    hudComboRank: HTMLElement;
    hudComboBar: HTMLElement;
    hudMach: HTMLElement;
    hudShieldVal: HTMLElement;
    hudShieldBar: HTMLElement;
    hudHullVal: HTMLElement;
    hudHullBar: HTMLElement;
    hudOverdriveVal: HTMLElement;
    hudOverdriveBar: HTMLElement;
    hudMissileSlots: HTMLElement;
    hudBoostBar: HTMLElement;
    btnHudAudio: HTMLButtonElement;
    btnHudPause: HTMLButtonElement;
    touchControls: HTMLElement;
    touchJogZone: HTMLElement;
    touchJogBase: HTMLElement;
    touchJogPuck: HTMLElement;
    tbtnFire: HTMLButtonElement;
    tbtnLock: HTMLButtonElement;
    tbtnLockSub: HTMLElement;
    tbtnRoll: HTMLButtonElement;
    tbtnRollSub: HTMLElement;
    tbtnBoost: HTMLButtonElement;
    tbtnAuto: HTMLButtonElement;
    tbtnAutoSub: HTMLElement;
    tbtnNova: HTMLButtonElement;
    tbtnNovaSub: HTMLElement;
    titleScreen: HTMLElement;
    btnOpenArmory: HTMLButtonElement;
    hangarCredits: HTMLElement;
    bestRecordBox: HTMLElement;
    bestRecordVal: HTMLElement;
    btnTitleAudio: HTMLButtonElement;
    chassisCards: NodeListOf<HTMLButtonElement>;
    chassisSeraphimCard: HTMLButtonElement;
    seraphimRoleTag: HTMLElement;
    seraphimDescText: HTMLElement;
    stageSelectorWrap: HTMLElement;
    chapterTabs: HTMLElement;
    stageGrid: HTMLElement;
    selectedStageInfo: HTMLElement;
    modeBtns: NodeListOf<HTMLButtonElement>;
    launchMainText: HTMLElement;
    launchSubText: HTMLElement;
    specFirepower: HTMLElement;
    specAgility: HTMLElement;
    specArmor: HTMLElement;
    specLock: HTMLElement;
    btnLaunch: HTMLButtonElement;
    armoryModal: HTMLElement;
    armoryCreditsVal: HTMLElement;
    armoryGrid: HTMLElement;
    armorySeraphimSub: HTMLElement;
    btnUnlockSeraphim: HTMLButtonElement;
    btnCloseArmory: HTMLButtonElement;
    upgradeModal: HTMLElement;
    upgradeEyebrow: HTMLElement;
    upgradeCards: HTMLElement;
    pauseModal: HTMLElement;
    settingQuality: HTMLSelectElement;
    settingTouchMode: HTMLSelectElement;
    settingVolume: HTMLInputElement;
    settingInvertY: HTMLInputElement;
    btnResume: HTMLButtonElement;
    btnRestartPause: HTMLButtonElement;
    btnHangarPause: HTMLButtonElement;
    debriefModal: HTMLElement;
    debriefEyebrow: HTMLElement;
    debriefTitle: HTMLElement;
    debriefSubtitle: HTMLElement;
    debriefRank: HTMLElement;
    statScore: HTMLElement;
    statKills: HTMLElement;
    statCombo: HTMLElement;
    statDodges: HTMLElement;
    statTime: HTMLElement;
    statChassis: HTMLElement;
    debriefCreditsVal: HTMLElement;
    btnRetryStage: HTMLButtonElement;
    btnEndless: HTMLButtonElement;
    btnReplay: HTMLButtonElement;
    btnDebriefHangar: HTMLButtonElement;
  };

  constructor() {
    this.dom = this.bindDom();

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.dom.webglCanvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 2200);
    this.camera.position.set(14, 9, 18);

    this.textures = createProceduralTextures();
    this.atmosphere = new AtmosphereSystem(this.scene, this.textures.glowSprite);
    this.world = new CanyonWorld(this.scene, this.textures);
    this.postfx = new PostFXPipeline(this.renderer, this.scene, this.camera);
    this.vfx = new VFXSystem(this.scene, this.textures);
    this.audio = new AudioEngine();
    this.combat = new CombatSystem(this.scene, this.vfx);
    this.enemies = new EnemyDirector(this.scene, this.textures, this.vfx, this.audio, this.combat);
    this.hudCanvas = new TacticalHUDCanvas(this.dom.hudCanvas);

    this.loadBestRecord();
    this.selectedChapter = getChapterForStage(this.selectedStartStage);
    this.syncHangarEconomyUi();
    this.selectChassis('solaris');
    this.renderStageSelector();
    this.selectMode('campaign');
    this.setLetterbox('active');

    this.bindEvents();
    this.refreshTouchControlsVisibility(this.detectTouchCapable());
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private detectTouchCapable(): boolean {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      'ontouchstart' in window
    );
  }

  private refreshTouchControlsVisibility(detectedTouch?: boolean): void {
    const enabled =
      this.touchModeSetting === 'on'
        ? true
        : this.touchModeSetting === 'off'
          ? false
          : Boolean(detectedTouch ?? this.detectTouchCapable());

    this.touchControlsEnabled = enabled;
    document.body.classList.toggle('touch-mode', enabled);
    this.dom.touchControls.classList.toggle('hidden', !enabled);
    if (!enabled) {
      this.resetTouchInputs();
    }
  }

  private resetTouchInputs(): void {
    this.jogPointerId = null;
    this.jogX = 0;
    this.jogY = 0;
    this.touchFiring = false;
    this.touchBoosting = false;
    this.dom.touchJogBase.classList.remove('active');
    this.dom.touchJogPuck.style.transform = 'translate3d(0px, 0px, 0px)';
    for (const resetBtn of this.touchResetCallbacks) {
      resetBtn();
    }
    this.dom.tbtnFire.classList.remove('pressed');
    this.dom.tbtnLock.classList.remove('pressed');
    this.dom.tbtnBoost.classList.remove('pressed');
  }

  private getEffectiveMaxLocks(): number {
    return Math.min(14, this.chassis.maxLocks + this.bonusLocks);
  }

  private getEffectiveMaxShield(): number {
    return this.chassis.maxShield + this.bonusShield;
  }

  private getEffectiveMaxHull(): number {
    return this.chassis.maxHull + this.bonusHull;
  }

  private getEffectiveRollCooldown(): number {
    return Math.max(0.45, this.chassis.rollCooldown * this.rollCooldownMult);
  }

  private applyBiome(biome: BiomeId): void {
    this.atmosphere.setBiome(biome);
    this.world.setBiome(biome);
  }

  private bindDom() {
    const get = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
    return {
      webglCanvas: get<HTMLCanvasElement>('webgl-canvas'),
      hudCanvas: get<HTMLCanvasElement>('hud-canvas'),
      letterboxTop: get('letterbox-top'),
      letterboxBottom: get('letterbox-bottom'),
      commsBar: get('comms-bar'),
      commsSpeaker: get('comms-speaker'),
      commsText: get('comms-text'),
      phaseBanner: get('phase-banner'),
      phaseEyebrow: get('phase-eyebrow'),
      phaseTitle: get('phase-title'),
      phaseSubtitle: get('phase-subtitle'),
      bossHud: get('boss-hud'),
      bossCode: get('boss-code'),
      bossName: get('boss-name'),
      bossSubsystems: get('boss-subsystems'),
      bossBarFill: get('boss-bar-fill'),
      bossBarDelay: get('boss-bar-delay'),
      flightHud: get('flight-hud'),
      hudScore: get('hud-score'),
      hudCredits: get('hud-credits'),
      hudSector: get('hud-sector'),
      hudObjective: get('hud-objective'),
      hudComboWrap: get('hud-combo-wrap'),
      hudComboMult: get('hud-combo-mult'),
      hudComboRank: get('hud-combo-rank'),
      hudComboBar: get('hud-combo-bar'),
      hudMach: get('hud-mach'),
      hudShieldVal: get('hud-shield-val'),
      hudShieldBar: get('hud-shield-bar'),
      hudHullVal: get('hud-hull-val'),
      hudHullBar: get('hud-hull-bar'),
      hudOverdriveVal: get('hud-overdrive-val'),
      hudOverdriveBar: get('hud-overdrive-bar'),
      hudMissileSlots: get('hud-missile-slots'),
      hudBoostBar: get('hud-boost-bar'),
      btnHudAudio: get<HTMLButtonElement>('btn-hud-audio'),
      btnHudPause: get<HTMLButtonElement>('btn-hud-pause'),
      touchControls: get('touch-controls'),
      touchJogZone: get('touch-jog-zone'),
      touchJogBase: get('touch-jog-base'),
      touchJogPuck: get('touch-jog-puck'),
      tbtnFire: get<HTMLButtonElement>('tbtn-fire'),
      tbtnLock: get<HTMLButtonElement>('tbtn-lock'),
      tbtnLockSub: get('tbtn-lock-sub'),
      tbtnRoll: get<HTMLButtonElement>('tbtn-roll'),
      tbtnRollSub: get('tbtn-roll-sub'),
      tbtnBoost: get<HTMLButtonElement>('tbtn-boost'),
      tbtnAuto: get<HTMLButtonElement>('tbtn-auto'),
      tbtnAutoSub: get('tbtn-auto-sub'),
      tbtnNova: get<HTMLButtonElement>('tbtn-nova'),
      tbtnNovaSub: get('tbtn-nova-sub'),
      titleScreen: get('title-screen'),
      btnOpenArmory: get<HTMLButtonElement>('btn-open-armory'),
      hangarCredits: get('hangar-credits'),
      bestRecordBox: get('best-record-box'),
      bestRecordVal: get('best-record-val'),
      btnTitleAudio: get<HTMLButtonElement>('btn-title-audio'),
      chassisCards: document.querySelectorAll<HTMLButtonElement>('.chassis-card'),
      chassisSeraphimCard: get<HTMLButtonElement>('chassis-seraphim-card'),
      seraphimRoleTag: get('seraphim-role-tag'),
      seraphimDescText: get('seraphim-desc-text'),
      stageSelectorWrap: get('stage-selector-wrap'),
      chapterTabs: get('chapter-tabs'),
      stageGrid: get('stage-grid'),
      selectedStageInfo: get('selected-stage-info'),
      modeBtns: document.querySelectorAll<HTMLButtonElement>('.mode-btn'),
      launchMainText: get('launch-main-text'),
      launchSubText: get('launch-sub-text'),
      specFirepower: get('spec-firepower'),
      specAgility: get('spec-agility'),
      specArmor: get('spec-armor'),
      specLock: get('spec-lock'),
      btnLaunch: get<HTMLButtonElement>('btn-launch'),
      armoryModal: get('armory-modal'),
      armoryCreditsVal: get('armory-credits-val'),
      armoryGrid: get('armory-grid'),
      armorySeraphimSub: get('armory-seraphim-sub'),
      btnUnlockSeraphim: get<HTMLButtonElement>('btn-unlock-seraphim'),
      btnCloseArmory: get<HTMLButtonElement>('btn-close-armory'),
      upgradeModal: get('upgrade-modal'),
      upgradeEyebrow: get('upgrade-eyebrow'),
      upgradeCards: get('upgrade-cards'),
      pauseModal: get('pause-modal'),
      settingQuality: get<HTMLSelectElement>('setting-quality'),
      settingTouchMode: get<HTMLSelectElement>('setting-touch-mode'),
      settingVolume: get<HTMLInputElement>('setting-volume'),
      settingInvertY: get<HTMLInputElement>('setting-invert-y'),
      btnResume: get<HTMLButtonElement>('btn-resume'),
      btnRestartPause: get<HTMLButtonElement>('btn-restart-pause'),
      btnHangarPause: get<HTMLButtonElement>('btn-hangar-pause'),
      debriefModal: get('debrief-modal'),
      debriefEyebrow: get('debrief-eyebrow'),
      debriefTitle: get('debrief-title'),
      debriefSubtitle: get('debrief-subtitle'),
      debriefRank: get('debrief-rank'),
      statScore: get('stat-score'),
      statKills: get('stat-kills'),
      statCombo: get('stat-combo'),
      statDodges: get('stat-dodges'),
      statTime: get('stat-time'),
      statChassis: get('stat-chassis'),
      debriefCreditsVal: get('debrief-credits-val'),
      btnRetryStage: get<HTMLButtonElement>('btn-retry-stage'),
      btnEndless: get<HTMLButtonElement>('btn-endless'),
      btnReplay: get<HTMLButtonElement>('btn-replay'),
      btnDebriefHangar: get<HTMLButtonElement>('btn-debrief-hangar'),
    };
  }

  private syncHangarEconomyUi(): void {
    this.dom.hangarCredits.textContent = `${this.credits.toLocaleString()} CR`;
    this.dom.chassisSeraphimCard.classList.toggle('locked', !this.seraphimUnlocked);
    this.dom.seraphimRoleTag.textContent = this.seraphimUnlocked ? 'APEX PROTOTYPE' : 'LOCKED · ST.10';
    this.dom.seraphimDescText.textContent = this.seraphimUnlocked
      ? CHASSIS_CONFIGS.seraphim.description
      : `STAGE 10 돌파 또는 무기고(${SERAPHIM_UNLOCK_COST.toLocaleString()} CR) 해금 · 10연장 락온`;
  }

  private openArmoryModal(): void {
    this.armoryOpen = true;
    this.renderArmoryModal();
    this.dom.armoryModal.classList.remove('hidden');
  }

  private closeArmoryModal(): void {
    this.armoryOpen = false;
    this.dom.armoryModal.classList.add('hidden');
    this.syncHangarEconomyUi();
  }

  private renderArmoryModal(): void {
    this.dom.armoryCreditsVal.textContent = `${this.credits.toLocaleString()} CR`;
    this.dom.armoryGrid.innerHTML = '';

    for (const item of ARMORY_ITEMS) {
      const lv = this.armoryLevels[item.key] ?? 0;
      const isMax = lv >= item.maxLevel;
      const cost = item.baseCost + lv * item.costStep;
      const canAfford = !isMax && this.credits >= cost;

      const card = document.createElement('div');
      card.className = 'armory-card';

      let pipsHtml = '';
      for (let i = 0; i < item.maxLevel; i++) {
        pipsHtml += `<div class="armory-pip${i < lv ? ' filled' : ''}"></div>`;
      }

      card.innerHTML = `
        <div>
          <div class="armory-card-top">
            <span class="armory-code">${item.code}</span>
            <span class="armory-lv">LV.${lv} / ${item.maxLevel}</span>
          </div>
          <div class="armory-name">${item.name}</div>
          <div class="armory-effect">${item.effectText}</div>
        </div>
        <div class="armory-pips">${pipsHtml}</div>
      `;

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'armory-buy-btn';
      buyBtn.disabled = !canAfford;
      buyBtn.textContent = isMax ? 'MAX LEVEL' : `강화 · ${cost.toLocaleString()} CR`;
      buyBtn.addEventListener('click', () => {
        if (isMax || this.credits < cost) return;
        this.audio.unlock();
        this.credits -= cost;
        this.armoryLevels[item.key] = lv + 1;
        this.audio.playPerfectDodge();
        this.persistProgress();
        this.syncHangarEconomyUi();
        this.renderArmoryModal();
      });
      card.appendChild(buyBtn);
      this.dom.armoryGrid.appendChild(card);
    }

    if (this.seraphimUnlocked) {
      this.dom.armorySeraphimSub.textContent = '출격 인가 완료! 격납고에서 VF-X0 SERAPHIM을 선택해 출격할 수 있습니다.';
      this.dom.btnUnlockSeraphim.disabled = true;
      this.dom.btnUnlockSeraphim.textContent = 'UNLOCKED';
    } else {
      this.dom.armorySeraphimSub.textContent =
        '관통 솔라 레일랜스 · 10연장 하이퍼 락온 · STAGE 10 클리어 시 무료 해금 또는 크레딧 조기 해금';
      this.dom.btnUnlockSeraphim.disabled = this.credits < SERAPHIM_UNLOCK_COST;
      this.dom.btnUnlockSeraphim.textContent = `${SERAPHIM_UNLOCK_COST.toLocaleString()} CR 해금`;
    }
  }

  private renderStageSelector(): void {
    // 1. Render 4 Chapter Tabs
    this.dom.chapterTabs.innerHTML = '';
    for (const ch of CHAPTER_META) {
      const chUnlocked = this.unlockedStage >= ch.stageStart;
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.role = 'tab';
      tab.className = `chapter-tab${this.selectedChapter === ch.chapter ? ' active' : ''}${chUnlocked ? '' : ' locked'}`;
      tab.setAttribute('aria-selected', String(this.selectedChapter === ch.chapter));
      tab.innerHTML = `
        <span class="chapter-tab-code">${ch.code} · ${ch.rangeLabel}${chUnlocked ? '' : ' 🔒'}</span>
        <span class="chapter-tab-name">${ch.name}</span>
      `;
      tab.addEventListener('click', () => {
        this.audio.unlock();
        this.selectedChapter = ch.chapter;
        this.audio.playLockPing(ch.chapter + 1);
        this.renderStageSelector();
      });
      this.dom.chapterTabs.appendChild(tab);
    }

    // 2. Render 5 Stage Pills for active Chapter
    this.dom.stageGrid.innerHTML = '';
    const chapterStages = CAMPAIGN_STAGES.filter((s) => s.chapter === this.selectedChapter);
    for (const st of chapterStages) {
      const unlocked = st.stage <= this.unlockedStage;
      const isBoss = Boolean(st.directBoss || st.bossAfterKills);
      const rank = this.stageRanks[st.stage];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `stage-pill${st.stage === this.selectedStartStage ? ' active' : ''}${isBoss ? ' boss-stage' : ''}`;
      btn.disabled = !unlocked;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(st.stage === this.selectedStartStage));
      btn.innerHTML = `
        <span class="stage-num">${String(st.stage).padStart(2, '0')}${rank ? `·${rank}` : unlocked ? '' : '🔒'}</span>
        <span class="stage-mini">${st.koreanTitle}</span>
      `;
      btn.addEventListener('click', () => {
        if (!unlocked) return;
        this.audio.unlock();
        this.selectedStartStage = st.stage;
        this.applyBiome(st.biome);
        this.audio.playLockPing(Math.min(8, (st.stage % 6) + 2));
        this.renderStageSelector();
        this.updateLaunchLabels();
      });
      this.dom.stageGrid.appendChild(btn);
    }

    const activeSt = getStageDef(this.selectedStartStage);
    this.dom.selectedStageInfo.textContent = `CH.${activeSt.chapter} · ${String(activeSt.stage).padStart(2, '0')} ${activeSt.koreanTitle}`;
  }

  private updateLaunchLabels(): void {
    if (this.mode === 'campaign') {
      const st = getStageDef(this.selectedStartStage);
      this.dom.launchMainText.textContent =
        this.selectedStartStage === 1 ? '캠페인 출격 개시' : `STAGE ${String(st.stage).padStart(2, '0')} 출격`;
      this.dom.launchSubText.textContent = `20-STAGE // ${st.title}`;
    } else if (this.mode === 'boss_rush') {
      this.dom.launchMainText.textContent = '보스 러시 출격';
      this.dom.launchSubText.textContent = '7-BOSS GAUNTLET';
    } else {
      this.dom.launchMainText.textContent = '무한 에이스전 출격';
      this.dom.launchSubText.textContent = 'ENDLESS OVERDRIVE';
    }
  }

  private bindEvents(): void {
    const handleViewportResize = () => {
      const w = window.visualViewport?.width ?? window.innerWidth;
      const h = window.visualViewport?.height ?? window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.postfx.setSize(w, h);
      this.hudCanvas.resize(w, h);
    };
    window.addEventListener('resize', handleViewportResize);
    window.visualViewport?.addEventListener('resize', handleViewportResize);

    this.dom.btnOpenArmory.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playLockPing(4);
      this.openArmoryModal();
    });
    this.dom.btnCloseArmory.addEventListener('click', () => {
      this.audio.playLockPing(2);
      this.closeArmoryModal();
    });
    this.dom.btnUnlockSeraphim.addEventListener('click', () => {
      if (this.seraphimUnlocked || this.credits < SERAPHIM_UNLOCK_COST) return;
      this.audio.unlock();
      this.credits -= SERAPHIM_UNLOCK_COST;
      this.seraphimUnlocked = true;
      this.audio.playSolarNova();
      this.persistProgress();
      this.syncHangarEconomyUi();
      this.selectChassis('seraphim');
      this.renderArmoryModal();
    });

    this.dom.chassisCards.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        const id = btn.dataset.chassis as ChassisId;
        if (id === 'seraphim' && !this.seraphimUnlocked) {
          this.audio.playLockPing(1);
          this.openArmoryModal();
          return;
        }
        if (id && CHASSIS_CONFIGS[id]) {
          this.selectChassis(id);
          this.audio.playLockPing(3);
        }
      });
    });

    this.dom.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        const m = btn.dataset.mode as GameMode;
        if (m) {
          this.selectMode(m);
          this.audio.playLockPing(5);
        }
      });
    });

    this.dom.btnLaunch.addEventListener('click', () => {
      this.audio.unlock();
      this.startSortie(this.mode, this.mode === 'campaign' ? this.selectedStartStage : 1, false);
    });

    const toggleMute = () => {
      this.audio.unlock();
      this.settings.muted = !this.settings.muted;
      this.audio.setMuted(this.settings.muted);
      this.syncAudioButtons();
    };
    this.dom.btnTitleAudio.addEventListener('click', toggleMute);
    this.dom.btnHudAudio.addEventListener('click', toggleMute);

    this.dom.btnHudPause.addEventListener('click', () => this.togglePause());
    this.dom.btnResume.addEventListener('click', () => this.togglePause(false));
    this.dom.btnRestartPause.addEventListener('click', () => {
      this.dom.pauseModal.classList.add('hidden');
      this.startSortie(this.mode, this.currentStageNum, this.mode === 'campaign');
    });
    this.dom.btnHangarPause.addEventListener('click', () => this.returnToHangar());

    this.dom.btnRetryStage.addEventListener('click', () => {
      this.dom.debriefModal.classList.add('hidden');
      this.startSortie(this.mode, this.currentStageNum, true);
    });
    this.dom.btnEndless.addEventListener('click', () => {
      this.dom.debriefModal.classList.add('hidden');
      this.startSortie('endless', 1, false);
    });
    this.dom.btnReplay.addEventListener('click', () => {
      this.dom.debriefModal.classList.add('hidden');
      this.selectedStartStage = 1;
      this.startSortie('campaign', 1, false);
    });
    this.dom.btnDebriefHangar.addEventListener('click', () => this.returnToHangar());

    this.dom.settingQuality.addEventListener('change', () => {
      const q = this.dom.settingQuality.value === 'high' ? 'high' : 'ultra';
      this.settings.quality = q;
      this.postfx.setQuality(q);
      this.vfx.setQuality(q);
    });
    this.dom.settingTouchMode.addEventListener('change', () => {
      const v = this.dom.settingTouchMode.value;
      this.touchModeSetting = v === 'on' || v === 'off' ? v : 'auto';
      this.refreshTouchControlsVisibility();
    });
    this.dom.settingVolume.addEventListener('input', () => {
      this.settings.volume = Number(this.dom.settingVolume.value) / 100;
      this.audio.setVolume(this.settings.volume);
    });
    this.dom.settingInvertY.addEventListener('change', () => {
      this.settings.invertY = this.dom.settingInvertY.checked;
    });

    // Multi-touch Virtual Flight Jog (Left Thumb)
    const updateJogFromPointer = (clientX: number, clientY: number) => {
      const maxR = 44;
      const dx = clientX - this.jogCenterX;
      const dy = clientY - this.jogCenterY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
      const px = Math.cos(angle) * clamped;
      const py = Math.sin(angle) * clamped;
      this.dom.touchJogPuck.style.transform = `translate3d(${px}px, ${py}px, 0px)`;
      this.jogX = px / maxR;
      const rawUp = -(py / maxR);
      this.jogY = this.settings.invertY ? -rawUp : rawUp;
    };

    const isCombatInputAllowed = () => this.state === 'playing' || this.state === 'launching';

    this.dom.touchJogZone.addEventListener('pointerdown', (e) => {
      if (!isCombatInputAllowed()) return;
      e.preventDefault();
      e.stopPropagation();
      this.audio.unlock();
      this.jogPointerId = e.pointerId;
      try {
        this.dom.touchJogZone.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      const rect = this.dom.touchJogBase.getBoundingClientRect();
      this.jogCenterX = rect.left + rect.width * 0.5;
      this.jogCenterY = rect.top + rect.height * 0.5;
      this.dom.touchJogBase.classList.add('active');
      updateJogFromPointer(e.clientX, e.clientY);
    });

    this.dom.touchJogZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.jogPointerId) return;
      e.preventDefault();
      updateJogFromPointer(e.clientX, e.clientY);
    });

    const releaseJog = (e: PointerEvent) => {
      if (e.pointerId !== this.jogPointerId) return;
      this.jogPointerId = null;
      this.jogX = 0;
      this.jogY = 0;
      this.dom.touchJogBase.classList.remove('active');
      this.dom.touchJogPuck.style.transform = 'translate3d(0px, 0px, 0px)';
    };
    this.dom.touchJogZone.addEventListener('pointerup', releaseJog);
    this.dom.touchJogZone.addEventListener('pointercancel', releaseJog);
    this.dom.touchJogZone.addEventListener('lostpointercapture', releaseJog);
    window.addEventListener('pointerup', releaseJog);
    window.addEventListener('pointercancel', releaseJog);

    // Deadlock-proof Multi-Touch Tactical Action Buttons (Right Thumb)
    const bindHoldButton = (
      btn: HTMLButtonElement,
      onDown: () => void,
      onUp: () => void,
      allowDuringLaunch = false
    ) => {
      const activePointers = new Set<number>();

      const clearAllPointers = () => {
        if (activePointers.size === 0) return;
        activePointers.clear();
        btn.classList.remove('pressed');
      };
      this.touchResetCallbacks.push(clearAllPointers);

      btn.addEventListener('pointerdown', (e) => {
        const allowed = allowDuringLaunch ? isCombatInputAllowed() : this.state === 'playing';
        if (!allowed) return;
        e.preventDefault();
        e.stopPropagation();
        this.audio.unlock();
        const wasEmpty = activePointers.size === 0;
        activePointers.add(e.pointerId);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        btn.classList.add('pressed');
        if (wasEmpty) onDown();
      });

      const end = (e: PointerEvent) => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.delete(e.pointerId);
        if (activePointers.size === 0) {
          btn.classList.remove('pressed');
          onUp();
        }
      };

      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointercancel', end);
      btn.addEventListener('lostpointercapture', end);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    };

    bindHoldButton(
      this.dom.tbtnFire,
      () => {
        this.touchFiring = true;
      },
      () => {
        this.touchFiring = false;
      },
      true
    );

    bindHoldButton(
      this.dom.tbtnLock,
      () => {
        this.beginLockPainting();
      },
      () => {
        if (this.isPaintingLocks) this.releaseMissileSalvo();
      },
      false
    );

    bindHoldButton(
      this.dom.tbtnBoost,
      () => {
        this.touchBoosting = true;
      },
      () => {
        this.touchBoosting = false;
      },
      true
    );

    this.dom.tbtnRoll.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      e.preventDefault();
      e.stopPropagation();
      this.audio.unlock();
      const dir = this.jogX < -0.15 ? 1 : -1;
      this.triggerBarrelRoll(dir);
    });

    this.dom.tbtnNova.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      e.preventDefault();
      e.stopPropagation();
      this.audio.unlock();
      this.triggerSolarNova();
    });

    this.dom.tbtnAuto.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.audio.unlock();
      this.touchAutoFire = !this.touchAutoFire;
      this.dom.tbtnAuto.classList.toggle('active', this.touchAutoFire);
      this.dom.tbtnAuto.setAttribute('aria-pressed', String(this.touchAutoFire));
      this.dom.tbtnAutoSub.textContent = this.touchAutoFire ? 'ON' : 'OFF';
      this.audio.playLockPing(this.touchAutoFire ? 4 : 2);
    });

    window.addEventListener('blur', () => {
      this.isFiringPrimary = false;
      if (this.isPaintingLocks) this.releaseMissileSalvo();
      this.resetTouchInputs();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.isFiringPrimary = false;
        this.resetTouchInputs();
      }
    });

    // Desktop Mouse Controls
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (this.touchModeSetting === 'auto' && !this.touchControlsEnabled) {
          this.refreshTouchControlsVisibility(true);
        }
        return;
      }
      if (this.touchControlsEnabled) return;
      this.aimScreenX = e.clientX;
      this.aimScreenY = e.clientY;
      this.pointerNdcX = (e.clientX / window.innerWidth) * 2 - 1;
      const rawY = -(e.clientY / window.innerHeight) * 2 + 1;
      this.pointerNdcY = this.settings.invertY ? -rawY : rawY;
    });

    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        if (this.touchModeSetting === 'auto' && !this.touchControlsEnabled) {
          this.refreshTouchControlsVisibility(true);
        }
        return;
      }
      if (this.state !== 'playing' || this.touchControlsEnabled) return;
      if ((e.target as HTMLElement).closest('button')) return;
      this.audio.unlock();
      if (e.button === 0) {
        this.isFiringPrimary = true;
      } else if (e.button === 2) {
        this.beginLockPainting();
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0) {
        this.isFiringPrimary = false;
      } else if (e.button === 2 && this.isPaintingLocks) {
        this.releaseMissileSalvo();
      }
    });

    window.addEventListener('contextmenu', (e) => {
      if (this.state === 'playing') e.preventDefault();
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;

      if (this.state === 'upgrading') {
        if (code === 'Digit1' && this.currentUpgradeChoices[0]) {
          this.applyUpgradeChoice(this.currentUpgradeChoices[0]);
        } else if (code === 'Digit2' && this.currentUpgradeChoices[1]) {
          this.applyUpgradeChoice(this.currentUpgradeChoices[1]);
        } else if (code === 'Digit3' && this.currentUpgradeChoices[2]) {
          this.applyUpgradeChoice(this.currentUpgradeChoices[2]);
        }
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (this.armoryOpen) {
          this.closeArmoryModal();
          return;
        }
        if (this.state === 'playing' || this.state === 'paused') {
          this.togglePause();
        }
        return;
      }

      if (code === 'KeyM') {
        toggleMute();
        return;
      }

      if (this.state === 'title' && !this.armoryOpen && (code === 'Enter' || code === 'Space')) {
        e.preventDefault();
        this.audio.unlock();
        this.startSortie(this.mode, this.mode === 'campaign' ? this.selectedStartStage : 1, false);
        return;
      }

      if (this.state !== 'playing') return;
      if (code === 'Space') e.preventDefault();

      if (!e.repeat) {
        if (code === 'KeyQ' || code === 'KeyC') {
          const dir = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : -1;
          this.triggerBarrelRoll(dir);
        } else if (code === 'KeyA' || code === 'KeyD') {
          const now = performance.now();
          if (this.lastTapKey === code && now - this.lastTapTime < 260) {
            this.triggerBarrelRoll(code === 'KeyA' ? 1 : -1);
            this.lastTapKey = '';
          } else {
            this.lastTapKey = code;
            this.lastTapTime = now;
          }
        } else if (code === 'KeyE') {
          this.beginLockPainting();
        } else if (code === 'KeyF') {
          this.triggerSolarNova();
        }
      }

      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      this.keys.delete(code);
      if (code === 'KeyE' && this.isPaintingLocks) {
        this.releaseMissileSalvo();
      }
    });
  }

  private selectMode(mode: GameMode): void {
    this.mode = mode;
    this.dom.modeBtns.forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
    this.dom.stageSelectorWrap.classList.toggle('hidden', mode !== 'campaign');
    if (mode === 'campaign') {
      this.applyBiome(getStageDef(this.selectedStartStage).biome);
    } else if (mode === 'boss_rush') {
      this.applyBiome('eclipse');
    } else {
      this.applyBiome('aurora');
    }
    this.updateLaunchLabels();
  }

  private selectChassis(id: ChassisId): void {
    this.chassisId = id;
    this.chassis = CHASSIS_CONFIGS[id];

    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    this.playerRig = createPlayerCraft(this.chassis, this.textures);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);

    this.playerRig.leftWingtip.getWorldPosition(this.tmpVecA);
    this.playerRig.rightWingtip.getWorldPosition(this.tmpVecB);
    this.vfx.resetRibbons(this.tmpVecA, this.tmpVecB);

    this.dom.chassisCards.forEach((card) => {
      const active = card.dataset.chassis === id;
      card.classList.toggle('active', active);
      card.setAttribute('aria-checked', String(active));
    });
    this.dom.specFirepower.style.width = `${this.chassis.stats.firepower}%`;
    this.dom.specAgility.style.width = `${this.chassis.stats.agility}%`;
    this.dom.specArmor.style.width = `${this.chassis.stats.armor}%`;
    this.dom.specLock.style.width = `${this.chassis.stats.lock}%`;

    this.rebuildMissileSlots();
  }

  private rebuildMissileSlots(): void {
    this.dom.hudMissileSlots.innerHTML = '';
    const count = this.getEffectiveMaxLocks();
    for (let i = 0; i < count; i++) {
      const pip = document.createElement('div');
      pip.className = 'missile-pip ready';
      this.dom.hudMissileSlots.appendChild(pip);
    }
  }

  private clearMeteors(): void {
    for (const m of this.meteors) this.scene.remove(m.mesh);
    this.meteors.length = 0;
  }

  private applyArmoryBonuses(): void {
    const wLv = this.armoryLevels.weapon ?? 0;
    const mLv = this.armoryLevels.missile ?? 0;
    const hLv = this.armoryLevels.hull ?? 0;
    const sLv = this.armoryLevels.shield ?? 0;
    const tLv = this.armoryLevels.thruster ?? 0;
    const rLv = this.armoryLevels.reactor ?? 0;

    this.primaryDamageMult *= 1 + wLv * 0.1;
    this.missileDamageMult *= 1 + mLv * 0.12;
    this.bonusLocks += (mLv >= 3 ? 1 : 0) + (mLv >= 5 ? 1 : 0);
    this.bonusHull += hLv * 18;
    this.bonusShield += sLv * 20;
    this.shieldRegenMult *= 1 + sLv * 0.1;
    this.moveSpeedMult *= 1 + tLv * 0.05;
    this.rollCooldownMult *= Math.max(0.65, 1 - tLv * 0.06);
    this.overdriveGainMult *= 1 + rLv * 0.12;
    this.novaDamageMult *= 1 + rLv * 0.15;
  }

  private resetRunUpgrades(): void {
    this.primaryDamageMult = 1;
    this.fireRateMult = 1;
    this.missileDamageMult = 1;
    this.missileReloadMult = 1;
    this.bonusLocks = 0;
    this.bonusShield = 0;
    this.bonusHull = 0;
    this.shieldRegenMult = 1;
    this.rollCooldownMult = 1;
    this.overdriveGainMult = 1;
    this.novaDamageMult = 1;
    this.novaHealsShield = false;
    this.moveSpeedMult = 1;
    this.boostRegenMult = 1;
    this.upgradeLevels = {};
    this.applyArmoryBonuses();
    this.rebuildMissileSlots();
  }

  private grantStarterScalingForStage(stageNum: number): void {
    const tiers = Math.max(0, stageNum - 1);
    if (tiers <= 0) return;
    this.primaryDamageMult *= 1 + Math.min(1.6, tiers * 0.09);
    this.missileDamageMult *= 1 + Math.min(1.8, tiers * 0.1);
    this.bonusLocks += Math.min(4, Math.floor(tiers / 4));
    this.bonusShield += Math.min(160, tiers * 9);
    this.bonusHull += Math.min(140, tiers * 8);
    this.rebuildMissileSlots();
  }

  private startSortie(mode: GameMode, startStage: number, keepUpgrades: boolean): void {
    this.mode = mode;
    this.armoryOpen = false;
    this.dom.armoryModal.classList.add('hidden');
    this.combat.clearAll();
    this.enemies.clearAll();
    this.clearMeteors();
    this.hudCanvas.clear();
    this.pendingNextAction = null;

    if (!keepUpgrades) {
      this.resetRunUpgrades();
      this.score = 0;
      this.kills = 0;
      this.sortieCreditsEarned = 0;
      this.maxCombo = 1.0;
      this.perfectDodges = 0;
      this.sortieSeconds = 0;
      if (mode === 'campaign' && startStage > 1) {
        this.grantStarterScalingForStage(startStage);
      }
    }

    this.state = 'launching';
    this.launchTransition = 0;
    this.endlessWave = 1;
    if (!keepUpgrades) {
      this.bossRushStage = 0;
    }

    this.playerPos.set(0, 4, 0);
    this.playerVel.set(0, 0, 0);
    this.bankAngle = 0;
    this.pitchAngle = 0;
    this.hull = this.getEffectiveMaxHull();
    this.shield = this.getEffectiveMaxShield();
    this.shieldDelayTimer = 0;
    this.boostEnergy = 100;
    this.boostFactor = 0.6;
    this.overdriveGauge = Math.max(25, this.overdriveGauge);

    this.missileAmmo = this.getEffectiveMaxLocks();
    this.missileReloadTimer = 0;
    this.lockedTargets = [];
    this.isPaintingLocks = false;
    this.isFiringPrimary = false;
    this.resetTouchInputs();
    this.rollTimer = 0;
    this.rollCooldown = 0;
    this.bulletTimeRemaining = 0;
    this.hitstopTimer = 0;
    this.combo = 1.0;
    this.comboTimer = 0;

    this.dom.titleScreen.classList.add('hidden');
    this.dom.pauseModal.classList.add('hidden');
    this.dom.upgradeModal.classList.add('hidden');
    this.dom.debriefModal.classList.add('hidden');
    this.dom.bossHud.classList.add('hidden');
    this.dom.flightHud.classList.remove('hidden');
    this.setLetterbox('none');

    this.audio.playBarrelRoll();
    this.vfx.spawnMachCone(this.playerPos, this.chassis.palette.engine);

    if (mode === 'boss_rush') {
      this.currentStageNum = 1;
      this.launchBossRushStage(keepUpgrades ? this.bossRushStage : 0);
    } else if (mode === 'endless') {
      this.currentStageNum = 1;
      this.stageKills = 0;
      this.stageGoal = 12;
      this.waveSpawnTimer = 0.6;
      this.applyBiome('canyon');
      this.audio.setMusicMode('combat');
      this.showPhaseBanner('ACE OVERDRIVE', 'ENDLESS SORTIE', '12종 바이옴과 7대 보스가 무한 순환하는 에이스 전장에 돌입했다');
      this.showComms('ORACLE // AWACS', `${this.chassis.code} ${this.chassis.name}, 무한 에이스 전장 투입 완료.`);
    } else {
      this.beginCampaignStage(startStage);
    }

    this.syncHudDom();
  }

  private beginCampaignStage(stageNum: number): void {
    const def = getStageDef(stageNum);
    this.currentStageNum = def.stage;
    this.currentStageDef = def;
    this.stageKills = 0;
    this.stageGoal = def.goalCount;
    this.stageBossSpawned = false;
    this.waveSpawnTimer = 0.65;
    this.laserGateTimer = 2.6;
    this.meteorSpawnTimer = 1.2;

    this.enemies.clearAll();
    this.combat.clearEnemyFire();
    this.clearMeteors();
    this.dom.bossHud.classList.add('hidden');

    this.applyBiome(def.biome);
    this.audio.setMusicMode(def.music);

    // Unlock checkpoint as soon as reached
    if (def.stage > this.unlockedStage) {
      this.unlockedStage = def.stage;
      this.persistProgress();
    }

    if (def.directBoss) {
      this.stageBossSpawned = true;
      this.spawnBossByKey(def.directBoss, def.hpScale);
    } else {
      this.showPhaseBanner(def.code, def.title, def.subtitle, def.hasLaserGates || def.hasMeteors);
      const commsMsg =
        def.stage === 1 && this.touchControlsEnabled
          ? '작전 선폴 개시. 좌측 터치 조그로 기동하고 우측 FIRE / LOCK / ROLL 버튼으로 붉은 협곡 선봉 편대를 격멸하라!'
          : def.introComms;
      this.showComms(def.introSpeaker, commsMsg, 5200);
    }

    this.syncHudDom();
  }

  private spawnBossByKey(
    bossKey: 'black_viper' | 'twin_aces' | 'ghost_squadron' | 'trinity_aces' | BossVariant,
    hpScale: number
  ): void {
    if (bossKey === 'black_viper') {
      this.spawnSingleRivalAce(hpScale);
    } else if (bossKey === 'twin_aces') {
      this.spawnTwinAces(hpScale);
    } else if (bossKey === 'ghost_squadron') {
      this.spawnGhostSquadron(hpScale);
    } else if (bossKey === 'trinity_aces') {
      this.spawnTrinityAces(hpScale);
    } else {
      this.spawnFortressBoss(bossKey, hpScale);
    }
  }

  private launchBossRushStage(stage: number): void {
    this.bossRushStage = stage;
    this.enemies.clearAll();
    this.combat.clearEnemyFire();
    this.clearMeteors();
    this.stageBossSpawned = true;
    this.audio.setMusicMode('boss');

    if (stage === 0) {
      this.applyBiome('cloudsea');
      this.spawnSingleRivalAce(1.0);
    } else if (stage === 1) {
      this.applyBiome('eclipse');
      this.spawnFortressBoss('helios', 1.08);
    } else if (stage === 2) {
      this.applyBiome('caldera');
      this.spawnTwinAces(1.18);
    } else if (stage === 3) {
      this.applyBiome('aurora');
      this.spawnGhostSquadron(1.3);
    } else if (stage === 4) {
      this.applyBiome('stratosphere');
      this.spawnFortressBoss('archon', 1.38);
    } else if (stage === 5) {
      this.applyBiome('aurora');
      this.spawnTrinityAces(1.45);
    } else {
      this.applyBiome('eclipse');
      this.spawnFortressBoss('leviathan', 1.52);
    }
  }

  private spawnSingleRivalAce(hpScale: number): void {
    this.enemies.spawnEnemy('rival_ace', 0, 9, -112, hpScale);
    this.dom.bossCode.textContent = 'BOSS I // ACE DUEL';
    this.dom.bossName.textContent = 'BLACK VIPER';
    this.dom.bossHud.classList.remove('hidden');
    this.showPhaseBanner('BOSS I // ACE DUEL', 'BLACK VIPER', '초고속 라이벌 에이스 발키리를 격추하라', true);
    this.showComms('BLACK VIPER // RIVAL', '네가 소문의 신형 발키리인가? 고고도 운해에서 진짜 에이스가 누구인지 겨뤄보자!');
  }

  private spawnTwinAces(hpScale: number): void {
    this.enemies.spawnEnemy('rival_ace', -22, 10, -110, hpScale);
    this.enemies.spawnEnemy('white_fang', 22, 8, -118, hpScale);
    this.dom.bossCode.textContent = 'BOSS III // TWIN VANGUARD';
    this.dom.bossName.textContent = 'BLACK VIPER & WHITE FANG';
    this.dom.bossHud.classList.remove('hidden');
    this.showPhaseBanner('BOSS III // TWIN ACES', 'BLACK VIPER & WHITE FANG', '쌍둥이 에이스 발키리의 협공을 돌파해 모두 격추하라', true);
    this.showComms('WHITE FANG // RIVAL', '블랙 바이퍼, 좌측은 맡기지. 내 레일랜스 사선에 들어온 이상 빠져나갈 수 없다!');
  }

  private spawnGhostSquadron(hpScale: number): void {
    const spots: [number, number, number, string][] = [
      [-24, 12, -108, 'GHOST-01'],
      [0, 6, -120, 'GHOST-02'],
      [24, 12, -108, 'GHOST-03'],
    ];
    for (const [x, y, z, name] of spots) {
      this.enemies.spawnEnemy('phantom', x, y, z, hpScale, {
        name,
        isMiniBoss: true,
        hpMult: 5.4,
        scoreValue: 4200,
      });
    }
    this.dom.bossCode.textContent = 'BOSS V // SPECTRE WING';
    this.dom.bossName.textContent = 'GHOST SQUADRON (3 ACES)';
    this.dom.bossHud.classList.remove('hidden');
    this.showPhaseBanner('BOSS V // AURORA NIGHT', 'GHOST SQUADRON', '은신 클로킹 정예 스텔스 편대 3기를 모두 격추하라', true);
    this.showComms('GHOST-01 // SPECTRE', '에메랄드 오로라 속에서 우리 셋을 모두 추적할 수 있을까? 유령 편대, 은신 교전 개시!');
  }

  private spawnTrinityAces(hpScale: number): void {
    this.enemies.spawnEnemy('rival_ace', -26, 9, -112, hpScale * 0.92);
    this.enemies.spawnEnemy('white_fang', 26, 9, -116, hpScale * 0.92);
    this.enemies.spawnEnemy('gold_seraph', 0, 14, -104, hpScale);
    this.dom.bossCode.textContent = 'BOSS VII // APEX VANGUARD';
    this.dom.bossName.textContent = 'TRINITY ACES';
    this.dom.bossHud.classList.remove('hidden');
    this.showPhaseBanner(
      'BOSS VII // TRINITY ACES',
      'VIPER · FANG · GOLD SERAPH',
      '황금 지휘기 골드 세라프와 최강 3인조 발키리 편대를 격파하라',
      true
    );
    this.showComms('GOLD SERAPH // SUPREME ACE', '블랙 바이퍼, 화이트 팽—집결하라! 황금의 세라프가 창공의 유일한 지배자임을 보여주겠다!');
  }

  private spawnFortressBoss(variant: BossVariant, hpScale: number): void {
    this.setLetterbox('boss-cinematic');
    window.setTimeout(() => {
      if (this.state === 'playing') this.setLetterbox('none');
    }, 2600);

    this.enemies.boss.spawn(hpScale, variant);
    this.dom.bossHud.classList.remove('hidden');

    if (variant === 'leviathan') {
      this.dom.bossCode.textContent = 'FINAL BOSS // APEX-OMEGA';
      this.dom.bossName.textContent = 'SOLARIS LEVIATHAN';
      this.showPhaseBanner('FINAL BOSS // STAGE 20', 'SOLARIS LEVIATHAN', '3페이즈 최종 궤도 요새를 격침하고 작전 선폴을 완수하라', true);
      this.showComms('ORACLE // AWACS', '진 최종 기함 솔라리스 리바이어던 강하! 3단계 폭주 시 쌍발 교차 궤도 빔에 대비하라!');
    } else if (variant === 'archon') {
      this.dom.bossCode.textContent = 'BOSS VI // SKY CITADEL';
      this.dom.bossName.textContent = 'ARCHON CITADEL';
      this.showPhaseBanner('BOSS VI // STAGE 15', 'SKY CITADEL: ARCHON', '플라즈마 빔과 스텔스 호위기를 전개하는 성층권 지휘 요새를 격침하라', true);
      this.showComms('ORACLE // AWACS', '성층권 공중 지휘 요새 아르콘 포착! 상단 쉴드 파일런 2기를 파괴해 푸른 플라즈마 코어를 노출시켜라!');
    } else if (variant === 'helios_mk2') {
      this.dom.bossCode.textContent = 'BOSS IV // COLOSSUS-MK2';
      this.dom.bossName.textContent = 'HELIOS REAPER MK-II';
      this.showPhaseBanner('BOSS IV // STAGE 10', 'HELIOS REAPER MK-II', '개량 요새를 격침하고 최상위 기체 VF-X0 SERAPHIM을 해금하라', true);
      this.showComms('ORACLE // AWACS', '개량형 궤도 요새 헬리오스 리퍼 MK-II 포착! 격파 즉시 최상위 기체 VF-X0 출격이 인가된다!');
    } else {
      this.dom.bossCode.textContent = 'BOSS II // COLOSSUS-09';
      this.dom.bossName.textContent = 'HELIOS REAPER';
      this.showPhaseBanner('BOSS II // STAGE 05', 'HELIOS REAPER', '양측 쉴드 파일런 2기를 파괴해 중앙 솔라 코어를 노출시켜라', true);
      this.showComms('ORACLE // AWACS', '초대형 궤도 요새 헬리오스 리퍼 포착! 먼저 상단 쉴드 파일런 2기를 파괴해 방어막을 해제하라.');
    }
  }

  private openUpgradeSelection(eyebrow: string, onComplete: () => void): void {
    this.state = 'upgrading';
    this.isFiringPrimary = false;
    this.isPaintingLocks = false;
    this.lockedTargets = [];
    this.resetTouchInputs();
    this.combat.clearEnemyFire();
    this.enemies.clearHazards();
    this.pendingNextAction = onComplete;

    // Pick 3 unique random upgrades from the expanded 9-module pool
    const shuffled = [...UPGRADE_POOL].sort(() => Math.random() - 0.5);
    this.currentUpgradeChoices = shuffled.slice(0, 3);

    this.dom.upgradeEyebrow.textContent = eyebrow;
    this.dom.upgradeCards.innerHTML = '';

    this.currentUpgradeChoices.forEach((opt, idx) => {
      const nextLv = (this.upgradeLevels[opt.id] ?? 0) + 1;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `upgrade-card accent-${opt.accent}`;
      btn.innerHTML = `
        <span class="upgrade-key">[KEY ${idx + 1}] · ${opt.code} · LV.${nextLv}</span>
        <span class="upgrade-name">${opt.title}</span>
        <span class="upgrade-desc">${opt.description}</span>
      `;
      btn.addEventListener('click', () => this.applyUpgradeChoice(opt));
      this.dom.upgradeCards.appendChild(btn);
    });

    this.audio.playLockPing(6);
    this.dom.upgradeModal.classList.remove('hidden');
  }

  private applyUpgradeChoice(opt: UpgradeOption): void {
    if (this.state !== 'upgrading') return;
    this.audio.playPerfectDodge();
    this.upgradeLevels[opt.id] = (this.upgradeLevels[opt.id] ?? 0) + 1;

    if (opt.id === 'weapon_overclock') {
      this.primaryDamageMult *= 1.24;
      this.fireRateMult *= 1.14;
    } else if (opt.id === 'extra_locks') {
      this.bonusLocks += 2;
      this.missileReloadMult *= 0.78;
      this.rebuildMissileSlots();
      this.missileAmmo = this.getEffectiveMaxLocks();
    } else if (opt.id === 'thermite_missiles') {
      this.missileDamageMult *= 1.36;
    } else if (opt.id === 'aegis_matrix') {
      this.bonusShield += 40;
      this.shieldRegenMult *= 1.35;
      this.shield = this.getEffectiveMaxShield();
      this.hull = Math.min(this.getEffectiveMaxHull(), this.hull + Math.round(this.getEffectiveMaxHull() * 0.3));
    } else if (opt.id === 'phase_capacitor') {
      this.rollCooldownMult *= 0.75;
      this.overdriveGainMult *= 1.35;
    } else if (opt.id === 'emergency_repair') {
      this.hull = this.getEffectiveMaxHull();
      this.shield = this.getEffectiveMaxShield();
      this.overdriveGauge = Math.min(100, this.overdriveGauge + 50);
    } else if (opt.id === 'twin_nova') {
      this.novaDamageMult *= 1.55;
      this.novaHealsShield = true;
    } else if (opt.id === 'afterburner_turbo') {
      this.moveSpeedMult *= 1.14;
      this.boostRegenMult *= 1.35;
    } else if (opt.id === 'hull_plating') {
      this.bonusHull += 35;
      this.hull = Math.min(this.getEffectiveMaxHull(), this.hull + 45);
    }

    this.hudCanvas.pushCallout(`UPGRADE LV.${this.upgradeLevels[opt.id]}`, '#7ef2ff', opt.title);
    this.dom.upgradeModal.classList.add('hidden');
    this.state = 'playing';
    this.lastTimestamp = performance.now();

    const next = this.pendingNextAction;
    this.pendingNextAction = null;
    if (next) next();
    this.syncHudDom();
  }

  private returnToHangar(): void {
    this.combat.clearAll();
    this.enemies.clearAll();
    this.clearMeteors();
    this.hudCanvas.clear();
    this.resetTouchInputs();
    this.state = 'title';
    this.armoryOpen = false;
    this.selectedChapter = getChapterForStage(this.selectedStartStage);
    this.applyBiome(getStageDef(this.selectedStartStage).biome);
    this.audio.setMusicMode('title');
    this.playerPos.set(0, 4, 0);
    this.bankAngle = 0;
    this.pitchAngle = 0;
    this.dom.flightHud.classList.add('hidden');
    this.dom.bossHud.classList.add('hidden');
    this.dom.pauseModal.classList.add('hidden');
    this.dom.armoryModal.classList.add('hidden');
    this.dom.upgradeModal.classList.add('hidden');
    this.dom.debriefModal.classList.add('hidden');
    this.dom.commsBar.classList.add('hidden');
    this.dom.titleScreen.classList.remove('hidden');
    this.setLetterbox('active');
    this.loadBestRecord();
    this.syncHangarEconomyUi();
    this.renderStageSelector();
    this.updateLaunchLabels();
  }

  private togglePause(force?: boolean): void {
    const shouldPause = force ?? this.state === 'playing';
    if (shouldPause && this.state === 'playing') {
      this.state = 'paused';
      this.isFiringPrimary = false;
      this.isPaintingLocks = false;
      this.lockedTargets = [];
      this.resetTouchInputs();
      this.dom.pauseModal.classList.remove('hidden');
    } else if (!shouldPause && this.state === 'paused') {
      this.state = 'playing';
      this.dom.pauseModal.classList.add('hidden');
      this.lastTimestamp = performance.now();
    }
  }

  private setLetterbox(mode: 'none' | 'active' | 'boss-cinematic'): void {
    this.dom.letterboxTop.classList.remove('active', 'boss-cinematic');
    this.dom.letterboxBottom.classList.remove('active', 'boss-cinematic');
    if (mode !== 'none') {
      this.dom.letterboxTop.classList.add(mode);
      this.dom.letterboxBottom.classList.add(mode);
    }
  }

  private showComms(speaker: string, message: string, durationMs = 4800): void {
    this.dom.commsSpeaker.textContent = speaker;
    this.dom.commsText.textContent = message;
    this.dom.commsBar.classList.remove('hidden');
    this.audio.playCommsChirp();
    window.clearTimeout(this.commsTimeout);
    this.commsTimeout = window.setTimeout(() => {
      this.dom.commsBar.classList.add('hidden');
    }, durationMs);
  }

  private showPhaseBanner(eyebrow: string, title: string, subtitle: string, alert = false): void {
    this.dom.phaseEyebrow.textContent = eyebrow;
    this.dom.phaseTitle.textContent = title;
    this.dom.phaseSubtitle.textContent = subtitle;
    this.dom.phaseBanner.classList.toggle('alert', alert);
    this.dom.phaseBanner.classList.remove('hidden');
    window.clearTimeout(this.bannerTimeout);
    this.bannerTimeout = window.setTimeout(() => {
      this.dom.phaseBanner.classList.add('hidden');
    }, 3200);
  }

  private beginLockPainting(): void {
    if (this.missileAmmo <= 0) return;
    this.isPaintingLocks = true;
    this.lockedTargets = [];
    this.scanForLocks();
  }

  private scanForLocks(): void {
    const maxAllowed = Math.min(this.missileAmmo, this.getEffectiveMaxLocks());
    if (this.lockedTargets.length >= maxAllowed) return;

    const all = this.enemies.getAllTargets();
    const lockRadius = this.touchControlsEnabled ? 235 : 160;
    let bestCandidate: Targetable | null = null;
    let bestScore = Infinity;

    const vw = window.visualViewport?.width ?? window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;

    for (const t of all) {
      if (!t.alive || t.invulnerable) continue;
      t.getWorldPosition(this.tmpVecA);
      this.tmpVecA.project(this.camera);
      if (this.tmpVecA.z >= 1) continue;

      const sx = (this.tmpVecA.x * 0.5 + 0.5) * vw;
      const sy = (-this.tmpVecA.y * 0.5 + 0.5) * vh;
      const d = Math.hypot(sx - this.aimScreenX, sy - this.aimScreenY);
      if (d > lockRadius) continue;

      const existing = this.lockedTargets.filter((lt) => lt.id === t.id).length;
      const score = d + existing * 110;
      if (score < bestScore) {
        bestScore = score;
        bestCandidate = t;
      }
    }

    if (bestCandidate) {
      this.lockedTargets.push(bestCandidate);
      this.audio.playLockPing(this.lockedTargets.length);
      this.lockScanCooldown = 0.08;
    }
  }

  private releaseMissileSalvo(): void {
    this.isPaintingLocks = false;

    if (this.lockedTargets.length === 0 && this.missileAmmo > 0) {
      const candidates = this.enemies.getAllTargets().filter((t) => t.alive && !t.invulnerable);
      if (candidates.length > 0) {
        const count = Math.min(this.missileAmmo, Math.max(1, Math.min(4, candidates.length)));
        for (let i = 0; i < count; i++) {
          this.lockedTargets.push(candidates[i % candidates.length]);
        }
      }
    }

    if (this.lockedTargets.length === 0) return;

    const total = this.lockedTargets.length;
    this.audio.playMissileSalvo(total);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);

    const missileDmg = Math.round(this.chassis.missileDamage * this.missileDamageMult);
    this.lockedTargets.forEach((target, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      const origin = this.playerPos.clone().add(new THREE.Vector3(side * 2.8, -0.6, -1));
      this.combat.spawnHomingMissile(origin, target, missileDmg, idx, total);
    });

    if (total >= 5) {
      this.hudCanvas.pushCallout(`SALVO LAUNCH // x${total}`, '#7ef2ff');
    }

    this.missileAmmo = Math.max(0, this.missileAmmo - total);
    this.lockedTargets = [];
  }

  private triggerBarrelRoll(dir: number): void {
    if (this.rollCooldown > 0 || this.rollTimer > 0) return;
    this.rollDir = dir;
    this.rollTimer = this.rollDuration;
    this.rollCooldown = this.getEffectiveRollCooldown();
    this.audio.playBarrelRoll();
    this.vfx.spawnMachCone(this.playerPos, 0x9cf5ff);
  }

  private triggerPerfectDodge(pos: THREE.Vector3): void {
    if (this.bulletTimeRemaining > 0.25) return;
    this.perfectDodges++;
    this.bulletTimeRemaining = 1.45;
    this.chromaPulse = 1.0;
    this.overdriveGauge = Math.min(100, this.overdriveGauge + 26 * this.overdriveGainMult);
    this.missileAmmo = this.getEffectiveMaxLocks();
    this.addScore(500);
    this.earnCredits(80);
    this.audio.playPerfectDodge();
    this.vfx.spawnShockwave(pos, 1.5, 22, 0.42, 0x7ef2ff);
    this.hudCanvas.pushCallout('PERFECT DODGE', '#7ef2ff', 'OVERDRIVE BULLET-TIME · 미사일 즉시 장전');
  }

  private triggerSolarNova(): void {
    if (this.overdriveGauge < 100) return;
    this.overdriveGauge = 0;
    this.chromaPulse = 1.3;
    this.shakeIntensity = 1.8;
    this.hitstopTimer = 0.05;

    if (this.novaHealsShield) {
      this.shield = Math.min(this.getEffectiveMaxShield(), this.shield + Math.round(this.getEffectiveMaxShield() * 0.5));
    }

    this.vfx.spawnSolarNovaWave(this.playerPos);
    this.audio.playSolarNova();
    this.combat.clearEnemyFire();
    this.hudCanvas.pushCallout('SOLAR NOVA UNLEASHED', '#ffe08a', '전 구역 적 탄막 소거 및 EMP 타격');

    const dmg = Math.round(270 * this.novaDamageMult);
    const targets = [...this.enemies.getAllTargets()];
    for (const t of targets) {
      if (!t.alive || t.invulnerable) continue;
      t.getWorldPosition(this.tmpVecA);
      this.applyTargetDamage(t, dmg, this.tmpVecA.clone(), true);
    }
  }

  private addScore(basePoints: number): void {
    this.score += Math.round(basePoints * this.combo);
    this.combo = Math.min(8.0, Number((this.combo + 0.25).toFixed(2)));
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = 5.4;
  }

  private earnCredits(amount: number): void {
    if (amount <= 0) return;
    const rounded = Math.round(amount);
    this.credits += rounded;
    this.sortieCreditsEarned += rounded;
  }

  private handleCarrierDeployDrone(carrierPos: THREE.Vector3): void {
    if (this.enemies.enemies.length >= 7) return;
    const kind: StandardEnemyKind = Math.random() < 0.45 ? 'striker' : 'wasp';
    const laneX = THREE.MathUtils.clamp(carrierPos.x + (Math.random() - 0.5) * 28, -36, 36);
    const laneY = THREE.MathUtils.clamp(carrierPos.y - 2 + (Math.random() - 0.5) * 8, 2, 18);
    const laneZ = Math.min(-96, carrierPos.z + 24);
    const hpScale = this.mode === 'campaign' ? this.currentStageDef.hpScale * 0.85 : 1 + this.endlessWave * 0.12;
    const drone = this.enemies.spawnEnemy(kind, laneX, laneY, laneZ, hpScale);
    drone.mesh.position.set(carrierPos.x, carrierPos.y - 1.5, carrierPos.z + 12);
    this.vfx.spawnShockwave(drone.mesh.position, 1.5, 11, 0.35, 0x69e2ff);
  }

  private handlePickupCollected(kind: 'repair' | 'overclock', pos: THREE.Vector3): void {
    this.audio.playLockPing(7);
    this.vfx.spawnShockwave(pos, 1.2, 12, 0.35, kind === 'repair' ? 0x54e89a : 0x69e2ff);
    if (kind === 'repair') {
      const maxH = this.getEffectiveMaxHull();
      this.hull = Math.min(maxH, this.hull + Math.round(maxH * 0.28));
      this.shield = this.getEffectiveMaxShield();
      this.hudCanvas.pushCallout('REPAIR NANITES', '#54e89a', '선체 +28% · 쉴드 완전 충전');
    } else {
      this.overdriveGauge = Math.min(100, this.overdriveGauge + 35);
      this.missileAmmo = this.getEffectiveMaxLocks();
      this.hudCanvas.pushCallout('OVERCLOCK CORE', '#7ef2ff', '오버드라이브 +35% · 미사일 풀 장전');
    }
  }

  private applyTargetDamage(
    target: Targetable,
    damage: number,
    impactPos: THREE.Vector3,
    isHeavy: boolean
  ): void {
    if (!target.alive) return;

    if (target.invulnerable) {
      this.vfx.spawnHitSparks(impactPos, 0x69d9e8, 4);
      return;
    }

    // Bastion Shielded Frigate absorbs shieldHp first!
    if (target instanceof StandardEnemy && target.shieldHp > 0) {
      const shieldDmg = isHeavy ? damage * 1.45 : damage;
      target.shieldHp -= shieldDmg;
      target.hitFlash = 1;
      this.hitMarkerAlpha = 1.0;
      this.vfx.spawnHitSparks(impactPos, 0x69d9e8, isHeavy ? 10 : 5);
      if (target.shieldHp <= 0) {
        target.shieldHp = 0;
        target.getWorldPosition(this.tmpVecA);
        this.vfx.spawnShockwave(this.tmpVecA, 2.5, 22, 0.45, 0x6ee7ff);
        this.audio.playLockPing(6);
        this.hudCanvas.pushCallout('BASTION SHIELD BROKEN', '#6ee7ff');
      }
      return;
    }

    target.hp -= damage;
    target.hitFlash = 1;
    this.hitMarkerAlpha = 1.0;
    this.vfx.spawnHitSparks(impactPos, isHeavy ? 0xffa43b : 0xffe49e, isHeavy ? 9 : 4);

    if (target.hp <= 0) {
      this.killMarkerAlpha = 1.0;
      this.kills++;
      const isRival =
        target.archetype === 'rival_ace' ||
        target.archetype === 'white_fang' ||
        target.archetype === 'gold_seraph' ||
        (target instanceof StandardEnemy && target.isMiniBoss);
      const odGain = (target.isBossPart ? 18 : isRival ? 28 : 9) * this.overdriveGainMult;
      this.overdriveGauge = Math.min(100, this.overdriveGauge + odGain);
      this.addScore(target.scoreValue);
      this.earnCredits(Math.max(25, Math.round(target.scoreValue * 0.12)));

      if (target instanceof BossPartTarget) {
        this.hitstopTimer = 0.045;
        this.shakeIntensity = Math.max(this.shakeIntensity, 1.35);
        this.chromaPulse = Math.max(this.chromaPulse, 0.75);
        target.getWorldPosition(this.tmpVecA);
        if (target.archetype !== 'boss_core') {
          this.enemies.spawnPickup(this.tmpVecA.clone(), Math.random() < 0.5 ? 'repair' : 'overclock');
        }
        this.hudCanvas.pushCallout(`${target.name} DESTROYED`, '#ffcf70', `+${Math.round(target.scoreValue * this.combo)}`);
        this.enemies.boss.handlePartDestroyed(target, this.getBossCallbacks());
      } else if (target instanceof StandardEnemy) {
        const expScale =
          target.archetype === 'carrier'
            ? 2.75
            : target.archetype === 'cruiser' || target.archetype === 'bastion'
              ? 2.2
              : isRival
                ? 2.6
                : target.archetype === 'pylon_turret'
                  ? 2.0
                  : target.archetype === 'hornet' ||
                      target.archetype === 'striker' ||
                      target.archetype === 'frost_lancer' ||
                      target.archetype === 'phantom'
                    ? 1.35
                    : 0.95;

        const expColor =
          target.archetype === 'gold_seraph'
            ? 0xffe484
            : target.archetype === 'white_fang' || target.archetype === 'frost_lancer'
              ? 0x8ef7ff
              : target.archetype === 'phantom' && target.isMiniBoss
                ? 0x56f5c8
                : 0xff9b38;

        target.getWorldPosition(this.tmpVecA);
        this.vfx.spawnExplosion(this.tmpVecA, expScale, expColor);
        this.audio.playExplosion(expScale);
        this.shakeIntensity = Math.max(this.shakeIntensity, expScale * 0.46);

        // Tactical Battle Drops
        if (
          target.archetype === 'striker' ||
          target.archetype === 'frost_lancer' ||
          target.archetype === 'phantom' ||
          target.archetype === 'bastion' ||
          target.archetype === 'cruiser' ||
          target.archetype === 'carrier' ||
          target.archetype === 'pylon_turret' ||
          isRival
        ) {
          const dropKind = this.hull < this.getEffectiveMaxHull() * 0.74 ? 'repair' : 'overclock';
          this.enemies.spawnPickup(this.tmpVecA.clone(), dropKind);
        }

        if (target.archetype === 'cruiser' || target.archetype === 'carrier' || target.archetype === 'pylon_turret') {
          this.hitstopTimer = 0.042;
          this.chromaPulse = Math.max(this.chromaPulse, 0.58);
          this.hudCanvas.pushCallout(`${target.name} DESTROYED`, '#ffcf70', `+${Math.round(target.scoreValue * this.combo)}`);
        } else if (isRival) {
          this.hitstopTimer = 0.06;
          this.chromaPulse = 1.0;
          this.hudCanvas.pushCallout(`${target.name} SHOT DOWN`, '#ffcf70', `+${Math.round(target.scoreValue * this.combo)}`);
        }

        const arch = target.archetype;
        this.enemies.removeEnemy(target);

        if (isRival) {
          this.handleRivalAceDefeated(arch);
        } else {
          // Priority-objective stages only count the priority target toward stageGoal!
          const countsTowardGoal =
            this.mode !== 'campaign' ||
            !this.currentStageDef.priorityGoalOnly ||
            arch === this.currentStageDef.priorityKind;

          if (countsTowardGoal) {
            this.stageKills++;
            this.checkStageProgression();
          }
        }
      }
    }
  }

  private handleRivalAceDefeated(defeatedKind: string): void {
    const remainingAces = this.enemies.getRivalAces();
    if (remainingAces.length > 0) {
      const survivor = remainingAces[0];
      if (survivor.isMiniBoss && survivor.archetype === 'phantom') {
        this.showComms(
          `${survivor.name} // SPECTRE`,
          remainingAces.length === 2
            ? '고스트 1기 피격! 오로라 은신 교란 출력을 최대로 높여라!'
            : '내 동료들을 전부... 절대 놓치지 않겠다!'
        );
      } else if (survivor.archetype === 'gold_seraph') {
        this.showComms(
          'GOLD SERAPH // SUPREME ACE',
          '호위 에이스가 떨어져도 상관없다. 황금의 날개로 직접 끝장내주마!'
        );
      } else {
        const speaker = survivor.archetype === 'white_fang' ? 'WHITE FANG // RIVAL' : 'BLACK VIPER // RIVAL';
        this.showComms(
          speaker,
          defeatedKind === 'rival_ace'
            ? '블랙 바이퍼가 당했다고?! 용서하지 않겠다, 최대 출력으로 끝장내주마!'
            : '동료가 당했다! 젠장... 내가 직접 네 날개를 꺾어놓겠다!'
        );
      }
      return;
    }

    this.dom.bossHud.classList.add('hidden');

    if (this.mode === 'boss_rush') {
      this.earnCredits(1500 + this.bossRushStage * 450);
      this.persistProgress();
      const nextStage = this.bossRushStage + 1;
      this.openUpgradeSelection(`BOSS RUSH ${this.bossRushStage + 1}/7 CLEARED`, () => {
        this.launchBossRushStage(nextStage);
      });
      return;
    }

    if (this.mode === 'endless') {
      this.earnCredits(1200 + this.endlessWave * 250);
      this.persistProgress();
      this.endlessWave++;
      this.openUpgradeSelection(`ACE WAVE ${this.endlessWave - 1} CLEARED`, () => {
        this.stageKills = 0;
        this.waveSpawnTimer = 0.8;
        const biomes: BiomeId[] = [
          'canyon',
          'caldera',
          'cloudsea',
          'orbital',
          'night',
          'ionstorm',
          'trench',
          'glacier',
          'aurora',
          'stratosphere',
          'crimsonstorm',
          'eclipse',
        ];
        this.applyBiome(biomes[(this.endlessWave - 1) % biomes.length]);
        this.audio.setMusicMode('combat');
      });
      return;
    }

    // Campaign Rival / Squadron Ace stage cleared!
    this.completeCurrentCampaignStage();
  }

  private completeCurrentCampaignStage(): void {
    const def = this.currentStageDef;
    const rank = this.computeStageRank();
    const prevRank = this.stageRanks[def.stage];
    const order = ['D', 'C', 'B', 'A', 'S'];
    if (!prevRank || order.indexOf(rank) > order.indexOf(prevRank)) {
      this.stageRanks[def.stage] = rank;
    }
    if (def.stage < CAMPAIGN_STAGES.length && def.stage + 1 > this.unlockedStage) {
      this.unlockedStage = def.stage + 1;
    }

    const rankBonusMult = rank === 'S' ? 1.3 : rank === 'A' ? 1.15 : rank === 'B' ? 1.0 : 0.9;
    const rewardCr = Math.round(def.clearCredits * rankBonusMult);
    this.earnCredits(rewardCr);

    let seraphimNotice = '';
    if (def.stage >= 10 && !this.seraphimUnlocked) {
      this.seraphimUnlocked = true;
      seraphimNotice = ' · ★ VF-X0 SERAPHIM 해금!';
      this.hudCanvas.pushCallout('VF-X0 SERAPHIM UNLOCKED!', '#ffe484', '격납고에서 최상위 기체 출격 가능');
    }

    this.persistProgress();
    this.showComms('ORACLE // AWACS', def.clearComms, 4800);

    if (def.stage >= CAMPAIGN_STAGES.length) {
      this.finishSortie(true);
      return;
    }

    const nextStageNum = def.stage + 1;
    const nextDef = getStageDef(nextStageNum);
    this.openUpgradeSelection(
      `STAGE ${String(def.stage).padStart(2, '0')} CLEARED (RANK ${rank} · +${rewardCr.toLocaleString()} CR)${seraphimNotice} → ${nextDef.koreanTitle}`,
      () => {
        this.beginCampaignStage(nextStageNum);
      }
    );
  }

  private computeStageRank(): string {
    const hullRatio = this.hull / this.getEffectiveMaxHull();
    if (hullRatio >= 0.72) return 'S';
    if (hullRatio >= 0.48) return 'A';
    if (hullRatio >= 0.25) return 'B';
    return 'C';
  }

  private applyPlayerDamage(damage: number, impactPos: THREE.Vector3): void {
    if (this.state !== 'playing') return;
    this.shieldDelayTimer = this.chassis.shieldRegenDelay;
    this.damageFlash = 1.0;
    this.shakeIntensity = Math.max(this.shakeIntensity, 1.15);
    this.chromaPulse = Math.max(this.chromaPulse, 0.65);

    const hadShield = this.shield > 0;
    if (this.shield >= damage) {
      this.shield -= damage;
    } else {
      const rem = damage - this.shield;
      this.shield = 0;
      this.hull = Math.max(0, this.hull - rem);
    }

    this.vfx.spawnHitSparks(impactPos, hadShield ? 0x69d9e8 : 0xff5238, 10);
    this.audio.playPlayerHit(hadShield);

    if (this.hull <= 0) {
      this.vfx.spawnExplosion(this.playerPos, 2.5, 0xff5a2b);
      this.audio.playExplosion(2.2);
      this.finishSortie(false);
    }
  }

  private getBossCallbacks() {
    return {
      onPhase2: (variant: BossVariant) => {
        this.shakeIntensity = 1.6;
        this.chromaPulse = 0.9;
        const name =
          variant === 'leviathan'
            ? '솔라리스 리바이어던'
            : variant === 'archon'
              ? '성층권 요새 아르콘'
              : variant === 'helios_mk2'
                ? '헬리오스 리퍼 MK-II'
                : '헬리오스 리퍼';
        this.showPhaseBanner('WARNING // PHASE II', 'SOLAR OVERCHARGE', `${name}이 출력 제한을 해제하고 호위 편대를 전개했다!`, true);
        this.showComms('ORACLE // AWACS', '경고! 보스 리액터 출력 급상승! 광역 궤도 레이저를 회피 롤(Q/ROLL)로 돌파하라!');
      },
      onPhase3: () => {
        this.shakeIntensity = 2.0;
        this.chromaPulse = 1.25;
        this.showPhaseBanner('CRITICAL // PHASE III', 'SUPERNOVA OVERDRIVE', '쌍발 교차 궤도 빔 가동! 최후의 일격을 가하라!', true);
        this.showComms('ORACLE // AWACS', '경고! 솔라리스 리바이어던 임계점 돌파! 교차하는 쌍발 궤도 레이저를 회피하며 코어를 파괴하라!');
      },
      onShieldBroken: () => {
        this.shakeIntensity = 1.4;
        this.hudCanvas.pushCallout('CORE SHIELD SHATTERED', '#7ef2ff', '중앙 솔라 코어가 노출되었다!');
        this.showComms('ORACLE // AWACS', '방어막 파일런 파괴 확인! 지금이다, 중앙 솔라 코어에 화력을 집중하라!');
      },
      onLaserCharge: (dualBeam: boolean) => {
        this.hudCanvas.pushCallout(
          dualBeam ? 'DUAL CROSS-BEAM CHARGING' : 'ORBITAL BEAM CHARGING',
          '#ff5a36',
          '측면 기동 또는 회피 롤 준비!'
        );
      },
      onLaserHitPlayer: (dmg: number, pos: THREE.Vector3) => this.applyPlayerDamage(dmg, pos),
      onLaserPerfectDodge: (pos: THREE.Vector3) => this.triggerPerfectDodge(pos),
      onSummonEscorts: (variant: BossVariant) => {
        if (this.enemies.enemies.length >= 2) return;
        const leftKind: StandardEnemyKind =
          variant === 'archon'
            ? 'phantom'
            : variant === 'leviathan'
              ? 'frost_lancer'
              : variant === 'helios_mk2'
                ? 'striker'
                : 'wasp';
        const rightKind: StandardEnemyKind =
          variant === 'archon'
            ? 'frost_lancer'
            : variant === 'leviathan'
              ? 'striker'
              : leftKind;
        const scale = variant === 'leviathan' ? 1.35 : variant === 'archon' ? 1.25 : variant === 'helios_mk2' ? 1.15 : 0.92;
        this.enemies.spawnEnemy(leftKind, -28, 12, -118, scale);
        this.enemies.spawnEnemy(rightKind, 28, 12, -118, scale);
        this.hudCanvas.pushCallout(variant === 'helios' ? 'ESCORT DRONES DEPLOYED' : 'ELITE ESCORTS DEPLOYED', '#ffcf70');
      },
      onBossDefeated: (_variant: BossVariant) => {
        this.dom.bossHud.classList.add('hidden');
        for (const e of [...this.enemies.enemies]) {
          this.vfx.spawnExplosion(e.mesh.position, 0.9, 0xffa43b);
          this.enemies.removeEnemy(e);
        }

        if (this.mode === 'boss_rush') {
          this.earnCredits(1800 + this.bossRushStage * 550);
          this.persistProgress();
          if (this.bossRushStage < 6) {
            const nextStage = this.bossRushStage + 1;
            this.openUpgradeSelection(`BOSS RUSH ${this.bossRushStage + 1}/7 CLEARED`, () => {
              this.launchBossRushStage(nextStage);
            });
          } else {
            this.finishSortie(true);
          }
          return;
        }

        if (this.mode === 'endless') {
          this.earnCredits(1500 + this.endlessWave * 300);
          this.persistProgress();
          this.endlessWave++;
          this.openUpgradeSelection(`BOSS DEFEATED // WAVE ${this.endlessWave}`, () => {
            this.stageKills = 0;
            const biomes: BiomeId[] = [
              'canyon',
              'caldera',
              'cloudsea',
              'orbital',
              'night',
              'ionstorm',
              'trench',
              'glacier',
              'aurora',
              'stratosphere',
              'crimsonstorm',
              'eclipse',
            ];
            this.applyBiome(biomes[(this.endlessWave - 1) % biomes.length]);
            this.audio.setMusicMode('combat');
            this.waveSpawnTimer = 0.8;
            this.showComms('ORACLE // AWACS', `보스 격파! 에이스 무한 웨이브 ${this.endlessWave}로 돌입한다.`);
          });
          return;
        }

        this.completeCurrentCampaignStage();
      },
    };
  }

  private checkStageProgression(): void {
    if (this.mode === 'boss_rush') return;

    if (this.mode === 'endless') {
      if (this.stageKills >= this.stageGoal && !this.enemies.boss.active && this.enemies.getRivalAces().length === 0) {
        this.stageKills = 0;
        const cycle = (this.endlessWave - 1) % 7;
        const scale = 1 + this.endlessWave * 0.14;
        this.audio.setMusicMode('boss');
        if (cycle === 0) {
          this.spawnSingleRivalAce(scale);
        } else if (cycle === 1) {
          this.applyBiome('eclipse');
          this.spawnFortressBoss('helios', scale);
        } else if (cycle === 2) {
          this.applyBiome('caldera');
          this.spawnTwinAces(scale);
        } else if (cycle === 3) {
          this.applyBiome('aurora');
          this.spawnGhostSquadron(scale);
        } else if (cycle === 4) {
          this.applyBiome('stratosphere');
          this.spawnFortressBoss('archon', scale);
        } else if (cycle === 5) {
          this.applyBiome('aurora');
          this.spawnTrinityAces(scale);
        } else {
          this.applyBiome('eclipse');
          this.spawnFortressBoss('leviathan', scale);
        }
      }
      return;
    }

    // 20-STAGE CAMPAIGN PROGRESSION
    if (this.stageKills >= this.stageGoal) {
      const def = this.currentStageDef;
      if (def.bossAfterKills && !this.stageBossSpawned) {
        this.stageBossSpawned = true;
        for (const e of [...this.enemies.enemies]) {
          this.vfx.spawnExplosion(e.mesh.position, 0.85, 0xffa43b);
          this.enemies.removeEnemy(e);
        }
        this.audio.setMusicMode('boss');
        this.spawnBossByKey(def.bossAfterKills, def.hpScale);
      } else if (!this.stageBossSpawned) {
        for (const e of [...this.enemies.enemies]) {
          this.vfx.spawnExplosion(e.mesh.position, 0.9, 0xffa43b);
          this.enemies.removeEnemy(e);
        }
        this.completeCurrentCampaignStage();
      }
    }
  }

  private updateCampaignDirector(dt: number): void {
    // Laser Barrier Gates in Stages 4, 9, 14, 17
    const laserActive = this.mode === 'campaign' && Boolean(this.currentStageDef.hasLaserGates) && !this.stageBossSpawned;
    if (laserActive) {
      this.laserGateTimer -= dt;
      if (this.laserGateTimer <= 0) {
        this.laserGateTimer = this.currentStageNum >= 14 ? 2.85 : this.currentStageNum >= 9 ? 3.1 : 3.55;
        this.enemies.spawnLaserGate();
      }
    }

    // Never spawn normal waves during Boss or Rival Ace duels
    if (this.enemies.boss.active || this.enemies.getRivalAces().length > 0) return;
    if (this.mode === 'boss_rush') return;

    const activeCount = this.enemies.enemies.length;

    // Zero-downtime watchdog: never leave the sky empty!
    if (activeCount === 0 && this.waveSpawnTimer > 0.55) {
      this.waveSpawnTimer = 0.55;
    }

    this.waveSpawnTimer -= dt;
    if (this.waveSpawnTimer > 0) return;

    if (this.mode === 'endless') {
      const remaining = Math.max(0, this.stageGoal - this.stageKills - activeCount);
      if (activeCount < 5 && remaining > 0) {
        const scale = 1 + (this.endlessWave - 1) * 0.14;
        const pool: StandardEnemyKind[] = [
          'wasp',
          'hornet',
          'striker',
          'frost_lancer',
          'phantom',
          'bastion',
          'cruiser',
          'carrier',
        ];
        const spawnCount = Math.min(remaining, 3);
        for (let i = 0; i < spawnCount; i++) {
          let kind = pool[Math.floor(Math.random() * pool.length)];
          if (
            (kind === 'cruiser' || kind === 'carrier') &&
            this.enemies.enemies.some((e) => e.archetype === 'cruiser' || e.archetype === 'carrier')
          ) {
            kind = 'frost_lancer';
          }
          this.enemies.spawnEnemy(
            kind,
            (i - (spawnCount - 1) * 0.5) * 26 + (Math.random() - 0.5) * 10,
            3 + Math.random() * 14,
            -110 - Math.random() * 48,
            scale
          );
        }
      }
      this.waveSpawnTimer = Math.max(1.2, 2.05 - this.endlessWave * 0.08);
      return;
    }

    // Handcrafted 20-Stage Campaign Spawner (Zero-Deadlock Priority + Standard Logic!)
    const def = this.currentStageDef;
    if (this.stageBossSpawned) return;

    if (def.priorityGoalOnly && def.priorityKind) {
      const priorityKind = def.priorityKind;
      const livePriority = this.enemies.enemies.filter((e) => e.archetype === priorityKind).length;
      const remainingPriority = this.stageGoal - this.stageKills - livePriority;

      const isCapital = priorityKind === 'cruiser' || priorityKind === 'carrier';
      const maxLivePriority = isCapital ? 1 : 2;
      if (remainingPriority > 0 && livePriority < maxLivePriority) {
        const laneX = isCapital
          ? (Math.random() - 0.5) * 18
          : (livePriority === 0 ? -18 : 18) + (Math.random() - 0.5) * 10;
        const laneY = isCapital ? 11 : 5 + Math.random() * 10;
        const laneZ = priorityKind === 'carrier' ? -156 : priorityKind === 'cruiser' ? -144 : -132 - Math.random() * 24;
        this.enemies.spawnEnemy(priorityKind, laneX, laneY, laneZ, def.hpScale);
      }

      const currentTotal = this.enemies.enemies.length;
      if (currentTotal < def.maxConcurrent && remainingPriority + livePriority > 0) {
        const escortsNeeded = Math.min(2, def.maxConcurrent - currentTotal);
        for (let i = 0; i < escortsNeeded; i++) {
          const kind = def.enemyPool[Math.floor(Math.random() * def.enemyPool.length)];
          this.enemies.spawnEnemy(
            kind,
            (i === 0 ? -24 : 24) + (Math.random() - 0.5) * 8,
            4 + Math.random() * 12,
            -108 - i * 18,
            def.hpScale
          );
        }
      }
      this.waveSpawnTimer = def.spawnInterval;
      return;
    }

    // Standard elimination stage
    const remaining = this.stageGoal - this.stageKills - activeCount;
    if (activeCount < def.maxConcurrent && remaining > 0) {
      const spawnCount = Math.min(remaining, Math.min(3, def.maxConcurrent - activeCount));
      for (let i = 0; i < spawnCount; i++) {
        let kind = def.enemyPool[Math.floor(Math.random() * def.enemyPool.length)];
        // Avoid spawning 2 Capital Ships (Cruiser/Carrier) simultaneously
        if (
          (kind === 'cruiser' || kind === 'carrier') &&
          this.enemies.enemies.some((e) => e.archetype === 'cruiser' || e.archetype === 'carrier')
        ) {
          kind = this.currentStageNum >= 11 ? 'frost_lancer' : 'striker';
        }
        const isCapital = kind === 'cruiser' || kind === 'carrier';
        const laneX =
          spawnCount === 1
            ? (Math.random() - 0.5) * 28
            : (i - (spawnCount - 1) * 0.5) * 24 + (Math.random() - 0.5) * 8;
        const laneY = isCapital ? 10.5 : 3 + Math.random() * 14;
        const laneZ = kind === 'carrier' ? -156 : kind === 'cruiser' ? -148 : -112 - Math.random() * 44;
        this.enemies.spawnEnemy(kind, laneX, laneY, laneZ, def.hpScale);
      }
    }
    this.waveSpawnTimer = def.spawnInterval;
  }

  private updateOrbitalMeteors(dt: number): void {
    const activeStorm =
      this.state === 'playing' &&
      ((this.mode === 'campaign' && Boolean(this.currentStageDef.hasMeteors)) ||
        (this.mode === 'boss_rush' && this.bossRushStage === 6));

    if (activeStorm) {
      this.meteorSpawnTimer -= dt;
      if (this.meteorSpawnTimer <= 0) {
        this.meteorSpawnTimer = this.currentStageNum === 20 || this.currentStageNum === 10 ? 1.15 : 0.88;
        const mat = new THREE.MeshStandardMaterial({
          color: 0x2a1d19,
          emissive: 0xff6b2b,
          emissiveIntensity: 2.2,
          roughness: 0.7,
        });
        const mesh = new THREE.Mesh(this.meteorGeo, mat);
        const startX = (Math.random() - 0.5) * 160;
        mesh.position.set(startX, 95 + Math.random() * 35, -240 - Math.random() * 140);
        mesh.scale.setScalar(0.8 + Math.random() * 1.4);
        this.scene.add(mesh);
        this.meteors.push({
          mesh,
          vel: new THREE.Vector3((Math.random() - 0.5) * 28, -56 - Math.random() * 24, 125),
          age: 0,
          life: 3.2,
          trailTimer: 0,
        });
      }
    }

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.age += dt;
      m.mesh.position.addScaledVector(m.vel, dt);
      m.mesh.rotation.x += dt * 3;
      m.mesh.rotation.y += dt * 2.4;

      m.trailTimer += dt;
      if (m.trailTimer >= 0.04) {
        m.trailTimer = 0;
        this.vfx.spawnSprite({
          pos: m.mesh.position,
          color: 0xff8a3d,
          life: 0.36,
          startScale: 4.5,
          endScale: 0.8,
          opacity: 0.65,
        });
      }

      if (m.age >= m.life || m.mesh.position.y < -28) {
        if (m.mesh.position.y < -26) {
          this.vfx.spawnExplosion(m.mesh.position, 1.1, 0xff7b33);
        }
        this.scene.remove(m.mesh);
        this.meteors.splice(i, 1);
      }
    }
  }

  private finishSortie(victory: boolean): void {
    this.state = victory ? 'victory' : 'defeat';
    this.isFiringPrimary = false;
    this.isPaintingLocks = false;
    this.lockedTargets = [];
    this.resetTouchInputs();
    this.hudCanvas.clear();
    this.dom.flightHud.classList.add('hidden');
    this.dom.bossHud.classList.add('hidden');
    this.dom.upgradeModal.classList.add('hidden');
    this.setLetterbox('active');

    if (victory) {
      this.audio.setMusicMode('victory');
      this.addScore(25000);
      this.earnCredits(this.mode === 'boss_rush' ? 6000 : 5000);
    }

    const rank = this.computeRank(victory);
    this.persistProgress(rank);

    this.dom.debriefEyebrow.textContent = victory ? 'OPERATION SUNFALL COMPLETE' : 'SIGNAL LOST // KIA';
    this.dom.debriefTitle.textContent = victory
      ? this.mode === 'boss_rush'
        ? '보스 러시 7연전 완전 제패'
        : '20스테이지 작전 선폴 완전 제패'
      : `STAGE ${String(this.currentStageNum).padStart(2, '0')} 작전 중단`;
    this.dom.debriefSubtitle.textContent = victory
      ? '4개 챕터·12종 전장·7대 보스를 모두 돌파하고 황혼의 창공을 완전히 해방했습니다!'
      : '기체가 대파되었지만 획득한 크레딧과 전술 강화는 유지됩니다. 체크포인트 재도전 또는 격납고에서 기체를 영구 강화하세요!';
    this.dom.debriefRank.textContent = rank;

    this.dom.statScore.textContent = this.score.toLocaleString();
    this.dom.statKills.textContent = `${this.kills}`;
    this.dom.statCombo.textContent = `x${this.maxCombo.toFixed(1)}`;
    this.dom.statDodges.textContent = `${this.perfectDodges}`;
    this.dom.statTime.textContent =
      this.mode === 'campaign'
        ? `STAGE ${String(this.currentStageNum).padStart(2, '0')} / 20`
        : this.mode === 'boss_rush'
          ? `BOSS ${this.bossRushStage + 1} / 7`
          : `WAVE ${this.endlessWave}`;
    this.dom.statChassis.textContent = `${this.chassis.code} ${this.chassis.name}`;
    this.dom.debriefCreditsVal.textContent = `+${this.sortieCreditsEarned.toLocaleString()} CR (보유 ${this.credits.toLocaleString()} CR)`;

    // Show Checkpoint Retry prominently on Defeat; show Endless on Victory!
    this.dom.btnRetryStage.style.display = !victory && this.mode !== 'endless' ? '' : 'none';
    this.dom.btnRetryStage.textContent =
      this.mode === 'boss_rush'
        ? `BOSS ${this.bossRushStage + 1} 재도전`
        : `STAGE ${String(this.currentStageNum).padStart(2, '0')} 체크포인트 재도전`;
    this.dom.btnEndless.style.display = victory ? '' : 'none';

    this.dom.debriefModal.classList.remove('hidden');
  }

  private computeRank(victory: boolean): string {
    if (!victory) return this.score > 40000 ? 'B' : this.score > 16000 ? 'C' : 'D';
    if (this.score >= 160000 && this.hull >= this.getEffectiveMaxHull() * 0.45) return 'S';
    if (this.score >= 95000) return 'A';
    if (this.score >= 52000) return 'B';
    return 'C';
  }

  private loadBestRecord(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('sunfall_valkyrie_record_v1');
      if (!raw) return;
      const rec = JSON.parse(raw) as SaveRecord;
      if (rec) {
        if (rec.unlockedStage && rec.unlockedStage >= 1) {
          this.unlockedStage = Math.min(CAMPAIGN_STAGES.length, rec.unlockedStage);
        }
        if (rec.stageRanks) {
          this.stageRanks = { ...rec.stageRanks };
        }
        if (typeof rec.credits === 'number' && Number.isFinite(rec.credits) && rec.credits >= 0) {
          this.credits = Math.floor(rec.credits);
        }
        if (rec.armoryLevels) {
          const keys: ArmoryKey[] = ['weapon', 'missile', 'hull', 'shield', 'thruster', 'reactor'];
          for (const k of keys) {
            const v = rec.armoryLevels[k];
            if (typeof v === 'number' && Number.isFinite(v)) {
              this.armoryLevels[k] = Math.max(0, Math.min(5, Math.floor(v)));
            }
          }
        }
        if (rec.seraphimUnlocked || this.unlockedStage >= 11) {
          this.seraphimUnlocked = true;
        }
        if (rec.bestScore > 0) {
          this.dom.bestRecordBox.classList.remove('hidden');
          this.dom.bestRecordVal.textContent = `RANK ${rec.bestRank} · ${rec.bestScore.toLocaleString()} (${rec.bestChassis})`;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  private persistProgress(rank?: string): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const prev = raw ? (JSON.parse(raw) as SaveRecord) : null;
      const bestScore = Math.max(prev?.bestScore ?? 0, this.score);
      const bestRank = this.score >= (prev?.bestScore ?? 0) && rank ? rank : (prev?.bestRank ?? 'C');
      const bestChassis = this.score >= (prev?.bestScore ?? 0) ? this.chassis.name : (prev?.bestChassis ?? this.chassis.name);

      const next: SaveRecord = {
        bestScore,
        bestRank,
        bestChassis,
        unlockedStage: Math.max(prev?.unlockedStage ?? 1, this.unlockedStage),
        stageRanks: { ...(prev?.stageRanks ?? {}), ...this.stageRanks },
        credits: this.credits,
        armoryLevels: { ...this.armoryLevels },
        seraphimUnlocked: this.seraphimUnlocked || Boolean(prev?.seraphimUnlocked),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  private syncAudioButtons(): void {
    this.dom.btnTitleAudio.textContent = this.settings.muted ? '사운드 꺼짐' : '사운드 켜짐';
    this.dom.btnHudAudio.textContent = this.settings.muted ? 'SFX OFF' : 'SFX ON';
  }

  private syncHudDom(): void {
    this.dom.hudScore.textContent = this.score.toLocaleString().padStart(7, '0');
    this.dom.hudCredits.textContent = `${this.credits.toLocaleString()} CR`;

    if (this.mode === 'boss_rush') {
      this.dom.hudSector.textContent = `BOSS RUSH ${this.bossRushStage + 1}/7`;
    } else if (this.mode === 'endless') {
      this.dom.hudSector.textContent = `ACE WAVE ${String(this.endlessWave).padStart(2, '0')}`;
    } else {
      this.dom.hudSector.textContent = `CH.${this.currentStageDef.chapter} · ST.${String(this.currentStageNum).padStart(2, '0')}/20`;
    }

    const rivals = this.enemies.getRivalAces();
    if (this.enemies.boss.active) {
      const v = this.enemies.boss.variant;
      this.dom.hudObjective.textContent =
        v === 'leviathan'
          ? this.enemies.boss.phase3
            ? 'SOLARIS LEVIATHAN [PHASE 3]'
            : 'SOLARIS LEVIATHAN 격파'
          : v === 'archon'
            ? 'ARCHON CITADEL 격파'
            : v === 'helios_mk2'
              ? 'HELIOS REAPER MK-II 격파'
              : 'HELIOS REAPER 격파';
      const ratio = this.enemies.boss.getTotalHpRatio() * 100;
      this.dom.bossBarFill.style.width = `${ratio}%`;
      this.dom.bossBarDelay.style.width = `${ratio}%`;
      const turrets = this.enemies.boss.getAliveTurretCount();
      const pylons = this.enemies.boss.getAlivePylonCount();
      this.dom.bossSubsystems.textContent =
        pylons > 0
          ? `TURRETS ${turrets}/4 · SHIELD PYLONS ${pylons}/2`
          : this.enemies.boss.phase3
            ? 'SUPERNOVA PHASE III · DUAL CROSS-BEAM'
            : `TURRETS ${turrets}/4 · CORE EXPOSED`;
    } else if (rivals.length > 0) {
      const curHp = rivals.reduce((acc, r) => acc + Math.max(0, r.hp), 0);
      const maxHp = rivals.reduce((acc, r) => acc + r.maxHp, 0);
      const ratio = maxHp > 0 ? (curHp / maxHp) * 100 : 0;
      this.dom.bossBarFill.style.width = `${ratio}%`;
      this.dom.bossBarDelay.style.width = `${ratio}%`;
      const isGhost = rivals.every((r) => r.isMiniBoss && r.archetype === 'phantom');
      this.dom.hudObjective.textContent =
        rivals.length > 1
          ? isGhost
            ? `고스트 스텔스 편대 ${rivals.length}기 격추`
            : `정예 에이스 편대 ${rivals.length}기 격추`
          : `${rivals[0].name} 격추`;
      this.dom.bossSubsystems.textContent =
        rivals.length > 1
          ? `${isGhost ? 'SPECTRE WING' : 'ACE FORMATION'} · ${rivals.length} REMAINING`
          : 'FINAL ACE DUEL · OVERDRIVE';
    } else if (this.mode === 'endless') {
      this.dom.hudObjective.textContent = `다음 보스까지 ${Math.max(0, this.stageGoal - this.stageKills)}기`;
    } else {
      const def = this.currentStageDef;
      const done = Math.min(this.stageKills, this.stageGoal);
      if (def.missionKind === 'convoy') {
        this.dom.hudObjective.textContent = `스카이 크루저 격침 ${done} / ${this.stageGoal}`;
      } else if (def.missionKind === 'carrier_hunt') {
        this.dom.hudObjective.textContent = `발할라 공중항모 격침 ${done} / ${this.stageGoal}`;
      } else if (def.missionKind === 'laser_gauntlet') {
        this.dom.hudObjective.textContent = `궤도 방어 포탑 파괴 ${done} / ${this.stageGoal}`;
      } else {
        this.dom.hudObjective.textContent = `${def.koreanTitle} ${done} / ${this.stageGoal}`;
      }
    }

    if (this.combo > 1.05 && this.comboTimer > 0) {
      this.dom.hudComboWrap.classList.remove('hidden');
      this.dom.hudComboMult.textContent = `x${this.combo.toFixed(1)}`;
      this.dom.hudComboRank.textContent =
        this.combo >= 5 ? 'VALKYRIE ACE' : this.combo >= 3 ? 'DOMINATING' : 'STREAK';
      this.dom.hudComboBar.style.width = `${(this.comboTimer / 5.4) * 100}%`;
    } else {
      this.dom.hudComboWrap.classList.add('hidden');
    }

    const mach = 1.38 + this.boostFactor * 0.92 + Math.sin(this.elapsed * 3) * 0.02;
    this.dom.hudMach.textContent = mach.toFixed(2);

    const maxShield = this.getEffectiveMaxShield();
    const maxHull = this.getEffectiveMaxHull();
    const shieldPct = Math.round((this.shield / maxShield) * 100);
    const hullPct = Math.round((this.hull / maxHull) * 100);
    const odPct = Math.round(this.overdriveGauge);

    this.dom.hudShieldVal.textContent = `${shieldPct}%`;
    this.dom.hudShieldBar.style.width = `${shieldPct}%`;

    this.dom.hudHullVal.textContent = `${hullPct}%`;
    this.dom.hudHullBar.style.width = `${hullPct}%`;
    this.dom.hudHullBar.classList.toggle('critical', hullPct <= 30);

    this.dom.hudOverdriveVal.textContent = odPct >= 100 ? 'READY [F]' : `${odPct}%`;
    this.dom.hudOverdriveBar.style.width = `${odPct}%`;
    this.dom.hudOverdriveBar.classList.toggle('ready', odPct >= 100);

    this.dom.hudBoostBar.style.width = `${Math.round(this.boostEnergy)}%`;

    const pips = this.dom.hudMissileSlots.children;
    for (let i = 0; i < pips.length; i++) {
      const pip = pips[i] as HTMLElement;
      const isLocked = i < this.lockedTargets.length;
      const isReady = i < this.missileAmmo;
      pip.classList.toggle('locked', isLocked);
      pip.classList.toggle('ready', isReady && !isLocked);
    }

    if (this.touchControlsEnabled) {
      this.dom.tbtnLockSub.textContent =
        this.isPaintingLocks && this.lockedTargets.length > 0
          ? `LOCK ${this.lockedTargets.length}`
          : `${this.missileAmmo}발`;

      const rollCooling = this.rollCooldown > 0.05;
      this.dom.tbtnRoll.classList.toggle('cooling', rollCooling);
      this.dom.tbtnRollSub.textContent = rollCooling ? `${this.rollCooldown.toFixed(1)}s` : '회피';

      const novaReady = odPct >= 100;
      this.dom.tbtnNova.classList.toggle('ready', novaReady);
      this.dom.tbtnNovaSub.textContent = novaReady ? '발동!' : `${odPct}%`;
    }
  }

  private updatePlayerAndWeapons(dt: number, rawDt: number): void {
    const wantsBoost =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchBoosting) &&
      this.boostEnergy > 4;
    if (wantsBoost) {
      if (this.boostFactor < 0.25) {
        this.vfx.spawnMachCone(this.playerPos, this.chassis.palette.engine);
      }
      this.boostEnergy = Math.max(0, this.boostEnergy - this.chassis.boostDrain * rawDt);
      this.boostFactor = THREE.MathUtils.lerp(this.boostFactor, 1, Math.min(1, rawDt * 7));
    } else {
      this.boostEnergy = Math.min(100, this.boostEnergy + this.chassis.boostRegen * this.boostRegenMult * rawDt);
      this.boostFactor = THREE.MathUtils.lerp(this.boostFactor, 0, Math.min(1, rawDt * 5));
    }

    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY -= 1;

    const speedMult = (1 + this.boostFactor * 0.35 + (this.rollTimer > 0 ? 0.55 : 0)) * this.moveSpeedMult;
    let desiredVx: number;
    let desiredVy: number;

    if (this.touchControlsEnabled) {
      const stickX = Math.abs(this.jogX) > 0.06 ? this.jogX : moveX;
      const stickY = Math.abs(this.jogY) > 0.06 ? this.jogY : moveY;
      desiredVx = stickX * this.chassis.moveSpeed * 1.12 * speedMult;
      desiredVy = stickY * this.chassis.moveSpeed * 0.94 * speedMult;
    } else {
      const mouseTargetX = this.pointerNdcX * FLIGHT_BOUNDS.maxX * 0.72;
      const mouseTargetY = THREE.MathUtils.clamp(
        4 + this.pointerNdcY * 18,
        FLIGHT_BOUNDS.minY + 2,
        FLIGHT_BOUNDS.maxY - 2
      );
      desiredVx =
        moveX !== 0
          ? moveX * this.chassis.moveSpeed * speedMult
          : (mouseTargetX - this.playerPos.x) * 3.1;
      desiredVy =
        moveY !== 0
          ? moveY * this.chassis.moveSpeed * 0.85 * speedMult
          : (mouseTargetY - this.playerPos.y) * 3.1;
    }

    this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, desiredVx, Math.min(1, rawDt * 8.5));
    this.playerVel.y = THREE.MathUtils.lerp(this.playerVel.y, desiredVy, Math.min(1, rawDt * 8.5));

    if (this.rollTimer > 0) {
      this.playerVel.x += -this.rollDir * 44 * rawDt * 8;
    }

    this.playerPos.x = THREE.MathUtils.clamp(
      this.playerPos.x + this.playerVel.x * rawDt,
      -FLIGHT_BOUNDS.maxX,
      FLIGHT_BOUNDS.maxX
    );
    this.playerPos.y = THREE.MathUtils.clamp(
      this.playerPos.y + this.playerVel.y * rawDt,
      FLIGHT_BOUNDS.minY,
      FLIGHT_BOUNDS.maxY
    );

    this.rollCooldown = Math.max(0, this.rollCooldown - rawDt);
    let rollSpin = 0;
    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - rawDt);
      const p = 1 - this.rollTimer / this.rollDuration;
      rollSpin = this.rollDir * Math.PI * 2 * (1 - Math.pow(1 - p, 2));
    }

    const targetBank = THREE.MathUtils.clamp(-this.playerVel.x * 0.017, -0.78, 0.78);
    const targetPitch = THREE.MathUtils.clamp(this.playerVel.y * 0.013, -0.42, 0.42);
    this.bankAngle = THREE.MathUtils.lerp(this.bankAngle, targetBank, Math.min(1, rawDt * 9));
    this.pitchAngle = THREE.MathUtils.lerp(this.pitchAngle, targetPitch, Math.min(1, rawDt * 9));

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.body.rotation.set(this.pitchAngle, -this.playerVel.x * 0.0035, this.bankAngle + rollSpin);
    this.playerRig.leftAileron.rotation.x = this.pitchAngle * 0.8 + this.bankAngle * 0.6;
    this.playerRig.rightAileron.rotation.x = this.pitchAngle * 0.8 - this.bankAngle * 0.6;

    if (this.touchControlsEnabled) {
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      this.tmpVecA.set(
        this.playerPos.x + this.jogX * 14,
        this.playerPos.y + this.jogY * 10 + 0.8,
        -140
      );
      this.tmpVecA.project(this.camera);
      const targetScreenX = THREE.MathUtils.clamp((this.tmpVecA.x * 0.5 + 0.5) * vw, vw * 0.14, vw * 0.86);
      const targetScreenY = THREE.MathUtils.clamp((-this.tmpVecA.y * 0.5 + 0.5) * vh, vh * 0.14, vh * 0.74);
      this.aimScreenX = THREE.MathUtils.lerp(this.aimScreenX, targetScreenX, Math.min(1, rawDt * 12));
      this.aimScreenY = THREE.MathUtils.lerp(this.aimScreenY, targetScreenY, Math.min(1, rawDt * 12));
      this.pointerNdcX = (this.aimScreenX / vw) * 2 - 1;
      this.pointerNdcY = -(this.aimScreenY / vh) * 2 + 1;
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - rawDt);
    const wantsFire =
      this.isFiringPrimary ||
      this.keys.has('Space') ||
      this.touchFiring ||
      (this.touchControlsEnabled && this.touchAutoFire);
    if (wantsFire) {
      for (const barrel of this.playerRig.rotaryBarrels) {
        barrel.rotation.z += rawDt * 28;
      }
      if (this.fireCooldown <= 0) {
        this.fireCooldown = 1 / (this.chassis.fireRate * this.fireRateMult);
        this.firePrimaryWeapon();
      }
    }

    if (this.isPaintingLocks) {
      this.lockScanCooldown -= rawDt;
      if (this.lockScanCooldown <= 0) {
        this.scanForLocks();
      }
    }
    const maxLocks = this.getEffectiveMaxLocks();
    if (this.missileAmmo < maxLocks && !this.isPaintingLocks) {
      this.missileReloadTimer += rawDt;
      const reloadStep = (this.chassis.missileReloadSec * this.missileReloadMult) / maxLocks * 2.2;
      if (this.missileReloadTimer >= reloadStep) {
        this.missileReloadTimer = 0;
        this.missileAmmo++;
      }
    }

    const maxShield = this.getEffectiveMaxShield();
    if (this.shieldDelayTimer > 0) {
      this.shieldDelayTimer -= rawDt;
    } else if (this.shield < maxShield) {
      const regenBoost = (1 + this.boostFactor * 0.5) * this.shieldRegenMult;
      this.shield = Math.min(maxShield, this.shield + this.chassis.shieldRegenRate * regenBoost * rawDt);
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1.0;
    }
  }

  private firePrimaryWeapon(): void {
    const vw = window.visualViewport?.width ?? window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const rawNdcX = (this.aimScreenX / vw) * 2 - 1;
    const rawNdcY = -(this.aimScreenY / vh) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(rawNdcX, rawNdcY), this.camera);
    this.raycaster.ray.intersectPlane(this.aimPlane, this.tmpAimWorld);

    let bestSnap: THREE.Vector3 | null = null;
    let bestDistPx = this.touchControlsEnabled ? 125 : 58;
    for (const t of this.enemies.getAllTargets()) {
      if (!t.alive) continue;
      t.getWorldPosition(this.tmpVecA);
      this.tmpVecB.copy(this.tmpVecA).project(this.camera);
      if (this.tmpVecB.z >= 1) continue;
      const sx = (this.tmpVecB.x * 0.5 + 0.5) * vw;
      const sy = (-this.tmpVecB.y * 0.5 + 0.5) * vh;
      const d = Math.hypot(sx - this.aimScreenX, sy - this.aimScreenY);
      if (d < bestDistPx) {
        bestDistPx = d;
        bestSnap = this.tmpVecA.clone();
      }
    }

    const aimTarget = bestSnap ?? this.tmpAimWorld;
    const dmg = Math.round(this.chassis.primaryDamage * this.primaryDamageMult);

    if (this.chassis.primaryKind === 'raillance') {
      for (const muzzle of [this.playerRig.muzzleLeft, this.playerRig.muzzleRight]) {
        muzzle.getWorldPosition(this.tmpVecA);
        const dir = aimTarget.clone().sub(this.tmpVecA).normalize();
        this.combat.spawnPlayerBolt(this.tmpVecA, dir, this.chassis.primarySpeed, dmg, this.chassis.primaryColor, true);
        this.vfx.spawnMuzzleFlash(this.tmpVecA, this.chassis.primaryColor);
      }
    } else {
      this.gunSideToggle = !this.gunSideToggle;
      const muzzle = this.gunSideToggle ? this.playerRig.muzzleLeft : this.playerRig.muzzleRight;
      muzzle.getWorldPosition(this.tmpVecA);
      const dir = aimTarget.clone().sub(this.tmpVecA).normalize();
      this.combat.spawnPlayerBolt(this.tmpVecA, dir, this.chassis.primarySpeed, dmg, this.chassis.primaryColor, false);
      this.vfx.spawnMuzzleFlash(this.tmpVecA, this.chassis.primaryColor);
    }

    this.audio.playGun(this.chassis.primaryKind);
  }

  private updateThrustersAndRibbons(dt: number, scrollSpeed: number): void {
    const flicker = 0.88 + Math.sin(this.elapsed * 58) * 0.14;
    const scaleZ = (0.95 + this.boostFactor * 1.45) * flicker;
    const scaleXY = 0.92 + this.boostFactor * 0.38;

    for (const cone of this.playerRig.thrusterCones) {
      cone.scale.set(scaleXY, scaleXY, scaleZ);
    }
    for (const ring of this.playerRig.thrusterRings) {
      ring.scale.setScalar(0.95 + this.boostFactor * 0.55 + Math.sin(this.elapsed * 42) * 0.08);
    }
    this.playerRig.engineLight.intensity = 3.6 + this.boostFactor * 5.2;

    this.playerRig.leftWingtip.getWorldPosition(this.tmpVecA);
    this.playerRig.rightWingtip.getWorldPosition(this.tmpVecB);
    const ribbonIntensity = Math.min(1, Math.abs(this.bankAngle) * 1.2 + this.boostFactor * 0.95);
    this.vfx.updateWingRibbons(dt, scrollSpeed, this.tmpVecA, this.tmpVecB, ribbonIntensity);
  }

  private updateCamera(rawDt: number): void {
    if (this.state === 'title' || this.state === 'victory' || this.state === 'defeat') {
      const orbitAngle = this.elapsed * 0.24;
      const radius = 15.5;
      const camX = Math.sin(orbitAngle) * radius + 4;
      const camY = 7.4 + Math.sin(this.elapsed * 0.5) * 1.4;
      const camZ = Math.cos(orbitAngle) * radius * 0.65 + 9.5;
      this.camera.position.lerp(this.tmpVecA.set(camX, camY, camZ), Math.min(1, rawDt * 2.5));
      this.camera.lookAt(this.playerPos.x, this.playerPos.y + 0.6, this.playerPos.z - 5);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 54, Math.min(1, rawDt * 3));
      this.camera.updateProjectionMatrix();
      return;
    }

    const desiredCamX = this.playerPos.x * 0.62;
    const desiredCamY = this.playerPos.y * 0.68 + 5.4;
    const desiredCamZ = 20.5 + this.boostFactor * 2.4;

    const lerpK = this.state === 'launching' ? 4.2 : 7.5;
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, desiredCamX, Math.min(1, rawDt * lerpK));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, desiredCamY, Math.min(1, rawDt * lerpK));
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, desiredCamZ, Math.min(1, rawDt * lerpK));

    if (this.shakeIntensity > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * 1.6;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 1.6;
      this.shakeIntensity *= Math.exp(-rawDt * 8.5);
    }

    const lookLeadX = this.touchControlsEnabled ? this.jogX * 12 : this.pointerNdcX * 14;
    const lookLeadY = this.touchControlsEnabled ? this.jogY * 6 : this.pointerNdcY * 7;
    const lookX = this.playerPos.x * 0.85 + lookLeadX;
    const lookY = this.playerPos.y * 0.85 + lookLeadY;
    this.camera.lookAt(lookX, lookY, -95);
    this.camera.rotation.z += -this.bankAngle * 0.09;

    const targetFov = 62 + this.boostFactor * 19 + (this.bulletTimeRemaining > 0 ? -5 : 0);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, rawDt * 6));
    this.camera.updateProjectionMatrix();
  }

  private readonly loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (this.state === 'paused') {
      this.postfx.render();
      return;
    }

    if (this.state === 'upgrading') {
      const slowDt = rawDt * 0.14;
      this.elapsed += slowDt;
      this.world.update(slowDt, this.elapsed, WORLD_CONFIG.baseScrollSpeed, 0);
      this.atmosphere.update(rawDt, this.elapsed, this.camera.position);
      this.postfx.updateUniforms(this.elapsed, 0, 0, 0.55, 0);
      this.postfx.render();
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.postfx.render();
      return;
    }

    let timeScale = 1.0;
    if (this.bulletTimeRemaining > 0) {
      this.bulletTimeRemaining = Math.max(0, this.bulletTimeRemaining - rawDt);
      timeScale = 0.34;
    }
    const simDt = rawDt * timeScale;
    this.elapsed += rawDt;

    const scrollSpeed = THREE.MathUtils.lerp(
      WORLD_CONFIG.baseScrollSpeed,
      WORLD_CONFIG.boostScrollSpeed,
      this.boostFactor
    );

    if (this.state === 'title' || this.state === 'victory' || this.state === 'defeat') {
      this.playerPos.x = Math.sin(this.elapsed * 0.65) * 6.5;
      this.playerPos.y = 4.5 + Math.cos(this.elapsed * 0.85) * 1.8;
      this.bankAngle = -Math.cos(this.elapsed * 0.65) * 0.28;
      this.pitchAngle = -Math.sin(this.elapsed * 0.85) * 0.08;
      this.boostFactor = 0.18;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.body.rotation.set(this.pitchAngle, 0, this.bankAngle);
    } else if (this.state === 'launching') {
      this.launchTransition += rawDt;
      this.boostFactor = Math.max(0, 1 - this.launchTransition * 0.7);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.body.rotation.set(0, 0, Math.sin(this.launchTransition * 4) * 0.1);
      if (this.launchTransition >= 1.05) {
        this.state = 'playing';
      }
    } else if (this.state === 'playing') {
      this.sortieSeconds += rawDt;
      this.updatePlayerAndWeapons(simDt, rawDt);
      this.updateCampaignDirector(simDt);
      this.updateOrbitalMeteors(simDt);

      const isRolling = this.rollTimer > 0;
      this.enemies.update(
        simDt,
        scrollSpeed,
        this.playerPos,
        isRolling,
        isRolling,
        this.getBossCallbacks(),
        (kind, pos) => this.handlePickupCollected(kind, pos),
        (dmg, pos) => this.applyPlayerDamage(dmg, pos),
        (pos) => this.triggerPerfectDodge(pos),
        (carrierPos) => this.handleCarrierDeployDrone(carrierPos)
      );
      this.combat.update(
        simDt,
        this.enemies.getAllTargets(),
        this.playerPos,
        isRolling,
        isRolling,
        (t, dmg, pos, heavy) => this.applyTargetDamage(t, dmg, pos, heavy),
        (dmg, pos) => this.applyPlayerDamage(dmg, pos),
        (pos) => this.triggerPerfectDodge(pos)
      );

      this.syncHudDom();
    }

    this.world.update(simDt, this.elapsed, scrollSpeed, this.boostFactor);
    this.atmosphere.update(rawDt, this.elapsed, this.camera.position);
    this.updateThrustersAndRibbons(simDt, scrollSpeed);
    this.vfx.update(simDt, scrollSpeed);
    this.updateCamera(rawDt);
    this.audio.update(rawDt, this.boostFactor, this.state === 'playing', timeScale);

    this.chromaPulse = Math.max(0, this.chromaPulse - rawDt * 2.2);
    this.damageFlash = Math.max(0, this.damageFlash - rawDt * 2.8);
    this.hitMarkerAlpha = Math.max(0, this.hitMarkerAlpha - rawDt * 6.5);
    this.killMarkerAlpha = Math.max(0, this.killMarkerAlpha - rawDt * 3.4);

    const odVisual = this.bulletTimeRemaining > 0 ? Math.min(1, this.bulletTimeRemaining * 2.2) : 0;
    this.postfx.updateUniforms(this.elapsed, this.boostFactor, this.chromaPulse, odVisual, this.damageFlash);
    this.postfx.render();

    this.hudCanvas.render(rawDt, this.elapsed, {
      active: this.state === 'playing',
      camera: this.camera,
      aimX: this.aimScreenX,
      aimY: this.aimScreenY,
      bankAngle: this.bankAngle,
      pitchAngle: this.pitchAngle,
      isLocking: this.isPaintingLocks,
      lockRadiusPx: this.touchControlsEnabled ? 235 : 160,
      lockedTargets: this.lockedTargets,
      allTargets: this.enemies.getAllTargets(),
      hitMarkerAlpha: this.hitMarkerAlpha,
      killMarkerAlpha: this.killMarkerAlpha,
      overdriveActive: this.bulletTimeRemaining > 0,
      rollCooldownRatio: this.rollCooldown / this.getEffectiveRollCooldown(),
    });
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
  }
}
