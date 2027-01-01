import type { BiomeId } from './types';
import type { StandardEnemyKind, BossVariant } from './Enemies';

export type StageMissionKind =
  | 'intercept'
  | 'convoy'
  | 'carrier_hunt'
  | 'ace_duel'
  | 'laser_gauntlet'
  | 'fortress_boss'
  | 'stealth_raid'
  | 'ion_storm'
  | 'twin_aces'
  | 'ghost_squadron'
  | 'trinity_aces'
  | 'trench_run';

export type StageBossKey =
  | 'black_viper'
  | 'twin_aces'
  | 'ghost_squadron'
  | 'trinity_aces'
  | BossVariant;

export interface ChapterMeta {
  chapter: 1 | 2 | 3 | 4;
  code: string;
  name: string;
  rangeLabel: string;
  stageStart: number;
  stageEnd: number;
}

export const CHAPTER_META: ChapterMeta[] = [
  {
    chapter: 1,
    code: 'CH.1',
    name: '서막: 붉은 하늘',
    rangeLabel: '01–05',
    stageStart: 1,
    stageEnd: 5,
  },
  {
    chapter: 2,
    code: 'CH.2',
    name: '반격: 이온 폭풍',
    rangeLabel: '06–10',
    stageStart: 6,
    stageEnd: 10,
  },
  {
    chapter: 3,
    code: 'CH.3',
    name: '극지: 성층권 공습',
    rangeLabel: '11–15',
    stageStart: 11,
    stageEnd: 15,
  },
  {
    chapter: 4,
    code: 'CH.4',
    name: '종말: 최후의 일식',
    rangeLabel: '16–20',
    stageStart: 16,
    stageEnd: 20,
  },
];

export interface CampaignStageDef {
  stage: number; // 1..20
  chapter: 1 | 2 | 3 | 4;
  code: string;
  title: string;
  koreanTitle: string;
  subtitle: string;
  biome: BiomeId;
  missionKind: StageMissionKind;
  music: 'combat' | 'boss';
  goalCount: number;
  maxConcurrent: number;
  hpScale: number;
  spawnInterval: number;
  enemyPool: StandardEnemyKind[];
  priorityKind?: StandardEnemyKind;
  priorityGoalOnly?: boolean;
  hasMeteors?: boolean;
  hasLaserGates?: boolean;
  bossAfterKills?: StageBossKey;
  directBoss?: StageBossKey;
  clearCredits: number;
  introSpeaker: string;
  introComms: string;
  clearComms: string;
}

export const CAMPAIGN_STAGES: CampaignStageDef[] = [
  // =========================================================
  // CHAPTER 1 (STAGES 01–05) : OPERATION SUNFALL
  // =========================================================
  {
    stage: 1,
    chapter: 1,
    code: 'CH.1 // STAGE 01',
    title: 'RED CANYON INTERCEPT',
    koreanTitle: '붉은 협곡 초계',
    subtitle: '황혼의 사막 협곡에 침투한 적 선봉 요격 편대를 격멸하라',
    biome: 'canyon',
    missionKind: 'intercept',
    music: 'combat',
    goalCount: 14,
    maxConcurrent: 4,
    hpScale: 1.0,
    spawnInterval: 1.95,
    enemyPool: ['wasp', 'wasp', 'hornet', 'striker'],
    clearCredits: 900,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '작전 선폴 개시. 붉은 협곡 상공의 적 선봉 편대 14기를 격멸해 진격로를 확보하라.',
    clearComms: '선봉 편대 소탕 완료. 화산 칼데라 방면에서 대형 수송 함대가 포착되었다.',
  },
  {
    stage: 2,
    chapter: 1,
    code: 'CH.1 // STAGE 02',
    title: 'ASHEN CALDERA CONVOY',
    koreanTitle: '화산재 함대 섬멸',
    subtitle: '화산 협곡을 통과하는 중장갑 에이지스 크루저 3척을 격침하라',
    biome: 'caldera',
    missionKind: 'convoy',
    music: 'combat',
    goalCount: 3,
    maxConcurrent: 4,
    hpScale: 1.05,
    spawnInterval: 2.1,
    enemyPool: ['wasp', 'hornet', 'striker'],
    priorityKind: 'cruiser',
    priorityGoalOnly: true,
    clearCredits: 1100,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '목표 변경! 에이지스급 스카이 크루저 3척이 칼데라를 돌파 중이다. 호위기를 제치고 크루저를 격침하라!',
    clearComms: '적 보급 함대 전멸 확인! 고고도 운해 상공에서 고속 단일 열원이 접근 중이다.',
  },
  {
    stage: 3,
    chapter: 1,
    code: 'CH.1 // STAGE 03',
    title: 'CLOUD SEA DUEL',
    koreanTitle: '창공의 결투',
    subtitle: '정예 호위 편대를 뚫고 라이벌 에이스 『BLACK VIPER』를 격추하라',
    biome: 'cloudsea',
    missionKind: 'ace_duel',
    music: 'combat',
    goalCount: 8,
    maxConcurrent: 4,
    hpScale: 1.12,
    spawnInterval: 1.85,
    enemyPool: ['striker', 'wasp', 'hornet'],
    bossAfterKills: 'black_viper',
    clearCredits: 1400,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '운해 상공 진입 완료! 적 친위 편대 8기를 돌파하면 라이벌 에이스 블랙 바이퍼가 직접 나설 것이다.',
    clearComms: '블랙 바이퍼 격퇴 확인! 이제 파괴된 궤도 링의 외곽 방어망을 돌파한다.',
  },
  {
    stage: 4,
    chapter: 1,
    code: 'CH.1 // STAGE 04',
    title: 'ORBITAL LASER GAUNTLET',
    koreanTitle: '궤도 방어망 돌파',
    subtitle: '스위프 레이저 방벽을 회피하며 궤도 방어 포탑 6기를 파괴하라',
    biome: 'orbital',
    missionKind: 'laser_gauntlet',
    music: 'combat',
    goalCount: 6,
    maxConcurrent: 4,
    hpScale: 1.18,
    spawnInterval: 2.0,
    enemyPool: ['wasp', 'striker', 'hornet'],
    priorityKind: 'pylon_turret',
    priorityGoalOnly: true,
    hasLaserGates: true,
    clearCredits: 1450,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '경고! 전방에 고출력 궤도 레이저 방벽 가동! 열린 틈으로 통과하거나 회피 롤로 뚫고 방어 포탑 6기를 파괴하라.',
    clearComms: '외곽 방어망 해제 완료! 거대 일식 너머로 초대형 궤도 요새가 모습을 드러냈다!',
  },
  {
    stage: 5,
    chapter: 1,
    code: 'CH.1 BOSS // STAGE 05',
    title: 'COLOSSUS-09: HELIOS REAPER',
    koreanTitle: '거대 요새 강습',
    subtitle: '88m 궤도 요새 헬리오스 리퍼의 방어막을 깨고 솔라 코어를 파괴하라',
    biome: 'eclipse',
    missionKind: 'fortress_boss',
    music: 'boss',
    goalCount: 1,
    maxConcurrent: 3,
    hpScale: 1.12,
    spawnInterval: 3.0,
    enemyPool: ['wasp'],
    directBoss: 'helios',
    clearCredits: 2200,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '챕터 1 결전! 헬리오스 리퍼 상단의 쉴드 파일런 2기를 먼저 파괴해야 중앙 솔라 코어에 타격이 들어간다!',
    clearComms: '헬리오스 리퍼 격침! 전황이 뒤집혔다. 야간 강습으로 제2전선 적 본진 레이더망에 침투한다.',
  },

  // =========================================================
  // CHAPTER 2 (STAGES 06–10) : SHADOW COUNTERSTRIKE
  // =========================================================
  {
    stage: 6,
    chapter: 2,
    code: 'CH.2 // STAGE 06',
    title: 'MIDNIGHT STEALTH RAID',
    koreanTitle: '야간 스텔스 침투',
    subtitle: '대공 서치라이트 아래 은신하는 팬텀-9 스텔스 편대를 섬멸하라',
    biome: 'night',
    missionKind: 'stealth_raid',
    music: 'combat',
    goalCount: 16,
    maxConcurrent: 5,
    hpScale: 1.22,
    spawnInterval: 1.85,
    enemyPool: ['phantom', 'phantom', 'striker', 'cruiser'],
    clearCredits: 1650,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '챕터 2 개시! 신형 은신기 팬텀-9은 주기적으로 클로킹한다. 멀티 락온과 집중 사격으로 은신을 무력화하라!',
    clearComms: '야간 스텔스 부대 괴멸! 적 중부 방어선인 이온 폭풍 회랑으로 진입한다.',
  },
  {
    stage: 7,
    chapter: 2,
    code: 'CH.2 // STAGE 07',
    title: 'ION STORM FRONT',
    koreanTitle: '이온 폭풍 요격전',
    subtitle: '번개가 몰아치는 이온 폭풍 속에서 쉴드 프리깃 함대를 돌파하라',
    biome: 'ionstorm',
    missionKind: 'ion_storm',
    music: 'combat',
    goalCount: 18,
    maxConcurrent: 5,
    hpScale: 1.28,
    spawnInterval: 1.8,
    enemyPool: ['bastion', 'bastion', 'phantom', 'striker', 'hornet'],
    clearCredits: 1850,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '이온 폭풍 경보! 중장갑 바스티온 프리깃은 헥스 방어막을 전개한다. 멀티 락온 일제 사격으로 쉴드를 깨뜨려라!',
    clearComms: '이온 폭풍 돌파 완료! 전방에 쌍둥이 에이스 편대가 요격 태세를 갖췄다!',
  },
  {
    stage: 8,
    chapter: 2,
    code: 'CH.2 // STAGE 08',
    title: 'CRIMSON VANGUARD: TWIN ACES',
    koreanTitle: '쌍둥이 에이스 결전',
    subtitle: '강화된 『BLACK VIPER MK-II』와 저격기 『WHITE FANG』 협공을 격파하라',
    biome: 'caldera',
    missionKind: 'twin_aces',
    music: 'boss',
    goalCount: 2,
    maxConcurrent: 2,
    hpScale: 1.24,
    spawnInterval: 3.0,
    enemyPool: ['striker'],
    directBoss: 'twin_aces',
    clearCredits: 2400,
    introSpeaker: 'BLACK VIPER // RIVAL',
    introComms: '다시 만났군! 이번엔 내 파트너 화이트 팽과 함께다. 두 대의 발키리를 동시에 상대할 수 있을까?!',
    clearComms: '믿을 수 없군... 두 에이스를 모두 돌파하다니... 열핵 트렌치 방어선이 열렸다!',
  },
  {
    stage: 9,
    chapter: 2,
    code: 'CH.2 // STAGE 09',
    title: 'THERMAL CORE TRENCH',
    koreanTitle: '열핵 트렌치 돌파',
    subtitle: '유성 폭격과 레이저 방벽을 뚫고 황실 친위 함대 18기를 돌파하라',
    biome: 'trench',
    missionKind: 'trench_run',
    music: 'combat',
    goalCount: 18,
    maxConcurrent: 5,
    hpScale: 1.34,
    spawnInterval: 1.75,
    enemyPool: ['bastion', 'phantom', 'striker', 'cruiser'],
    hasMeteors: true,
    hasLaserGates: true,
    clearCredits: 2150,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '열핵 트렌치 진입! 낙하하는 궤도 파편과 레이저 방벽, 친위대 함대가 총동원되었다. 끝까지 돌파하라!',
    clearComms: '열핵 트렌치 돌파 성공! 개량형 요새 헬리오스 리퍼 MK-II가 긴급 발진했다!',
  },
  {
    stage: 10,
    chapter: 2,
    code: 'CH.2 BOSS // STAGE 10',
    title: 'COLOSSUS-MK2: HELIOS REAPER MK-II',
    koreanTitle: '개량 요새 결전',
    subtitle: '강화 장갑과 폭주 화력을 갖춘 헬리오스 리퍼 MK-II를 격침하라 (클리어 시 VF-X0 해금)',
    biome: 'eclipse',
    missionKind: 'fortress_boss',
    music: 'boss',
    goalCount: 1,
    maxConcurrent: 4,
    hpScale: 1.32,
    spawnInterval: 3.0,
    enemyPool: ['striker'],
    hasMeteors: true,
    directBoss: 'helios_mk2',
    clearCredits: 3600,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '챕터 2 최종 결전! 헬리오스 리퍼 MK-II는 고속 궤도 빔과 정예 스트라이커 호위대를 전개한다. 돌파하면 신형기 VF-X0가 인가된다!',
    clearComms: '헬리오스 리퍼 MK-II 완전 격침! 최상위 기체 【VF-X0 SERAPHIM】 출격 승인 완료! 극지 전선으로 이동한다!',
  },

  // =========================================================
  // CHAPTER 3 (STAGES 11–15) : POLAR STRATOSPHERE
  // =========================================================
  {
    stage: 11,
    chapter: 3,
    code: 'CH.3 // STAGE 11',
    title: 'GLACIER CANYON PURSUIT',
    koreanTitle: '빙하 협곡 추격전',
    subtitle: '극지 빙하 협곡을 고속 침투하는 신형 크라이오 편대 『FROST LANCER』를 격멸하라',
    biome: 'glacier',
    missionKind: 'intercept',
    music: 'combat',
    goalCount: 20,
    maxConcurrent: 5,
    hpScale: 1.42,
    spawnInterval: 1.72,
    enemyPool: ['frost_lancer', 'frost_lancer', 'striker', 'bastion', 'hornet'],
    clearCredits: 2400,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '챕터 3 극지 공역 돌입! 신형 극초음속기 프로스트 랜서는 고속 3연발 냉각탄을 사격한다. 회피 기동에 집중하라!',
    clearComms: '빙하 선봉대 격멸! 전방 극지 항로에 드론을 쏟아내는 초대형 공중 항모 함대가 나타났다!',
  },
  {
    stage: 12,
    chapter: 3,
    code: 'CH.3 // STAGE 12',
    title: 'VALHALLA SUPER-CARRIER ARMADA',
    koreanTitle: '초대형 항공모함 격침',
    subtitle: '무인 드론을 끊임없이 사출하는 초중량 항모 『CARRIER VALHALLA』 3척을 격침하라',
    biome: 'glacier',
    missionKind: 'carrier_hunt',
    music: 'combat',
    goalCount: 3,
    maxConcurrent: 6,
    hpScale: 1.45,
    spawnInterval: 2.05,
    enemyPool: ['frost_lancer', 'striker', 'phantom'],
    priorityKind: 'carrier',
    priorityGoalOnly: true,
    clearCredits: 2700,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '긴급 목표! 쌍동선 공중 항모 발할라 3척이 드론을 연속 사출 중이다. 드론이 불어나기 전에 항모 본체를 집중 타격하라!',
    clearComms: '발할라 항모 함대 전멸! 오로라가 타오르는 극야 상공에서 미확인 스텔스 에이스 신호 3기가 포착되었다!',
  },
  {
    stage: 13,
    chapter: 3,
    code: 'CH.3 // STAGE 13',
    title: 'AURORA NIGHT: GHOST SQUADRON',
    koreanTitle: '오로라 유령 에이스 편대',
    subtitle: '에메랄드 오로라 밤하늘 아래 은신 기동하는 정예 『GHOST SQUADRON』 3기를 전멸시켜라',
    biome: 'aurora',
    missionKind: 'ghost_squadron',
    music: 'boss',
    goalCount: 3,
    maxConcurrent: 3,
    hpScale: 1.48,
    spawnInterval: 3.0,
    enemyPool: ['phantom'],
    directBoss: 'ghost_squadron',
    clearCredits: 3200,
    introSpeaker: 'GHOST-01 // SPECTRE',
    introComms: '오로라의 장막 속에서 우리 셋을 모두 추적할 수 있을까? 유령 편대, 은신 교전 개시!',
    clearComms: '고스트 편대 전멸 확인! 이제 성층권 궤도 요새 아르콘으로 향하는 공허 방어망을 돌파한다!',
  },
  {
    stage: 14,
    chapter: 3,
    code: 'CH.3 // STAGE 14',
    title: 'STRATOSPHERE VOID GAUNTLET',
    koreanTitle: '성층권 공허 방어망',
    subtitle: '성층권 유성우와 레이저 방벽을 뚫고 방어 포탑 8기를 완전히 파괴하라',
    biome: 'stratosphere',
    missionKind: 'laser_gauntlet',
    music: 'combat',
    goalCount: 8,
    maxConcurrent: 5,
    hpScale: 1.54,
    spawnInterval: 1.9,
    enemyPool: ['frost_lancer', 'phantom', 'bastion'],
    priorityKind: 'pylon_turret',
    priorityGoalOnly: true,
    hasLaserGates: true,
    hasMeteors: true,
    clearCredits: 2950,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '고도 48km 성층권 진입! 궤도 파편과 레이저 방벽이 동시 작동한다. 8기의 방어 파일런을 무력화하라!',
    clearComms: '성층권 외곽 방어선 붕괴! 전방 별빛 너머에서 공중 지휘 요새 『ARCHON』이 포문을 열었다!',
  },
  {
    stage: 15,
    chapter: 3,
    code: 'CH.3 BOSS // STAGE 15',
    title: 'SKY CITADEL: ARCHON',
    koreanTitle: '성층권 공중요새 아르콘',
    subtitle: '푸른 플라즈마 빔과 은신 호위기를 전개하는 성층권 요새 아르콘을 격침하라',
    biome: 'stratosphere',
    missionKind: 'fortress_boss',
    music: 'boss',
    goalCount: 1,
    maxConcurrent: 4,
    hpScale: 1.56,
    spawnInterval: 3.0,
    enemyPool: ['phantom', 'frost_lancer'],
    directBoss: 'archon',
    clearCredits: 4200,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '챕터 3 결전! 공중 지휘 요새 아르콘은 고속 플라즈마 빔과 스텔스 호위기를 투하한다. 파일런부터 신속히 파괴하라!',
    clearComms: '아르콘 격침! 이제 제국 최후의 심장부인 챕터 4 진홍 초폭풍 전선으로 총공격을 개시한다!',
  },

  // =========================================================
  // CHAPTER 4 (STAGES 16–20) : APEX ECLIPSE
  // =========================================================
  {
    stage: 16,
    chapter: 4,
    code: 'CH.4 // STAGE 16',
    title: 'CRIMSON SUPERSTORM COUNTER',
    koreanTitle: '진홍 초폭풍 대반격',
    subtitle: '붉은 번개가 내리치는 초폭풍 한가운데서 적 정예 요격 함대 24기를 돌파하라',
    biome: 'crimsonstorm',
    missionKind: 'ion_storm',
    music: 'combat',
    goalCount: 24,
    maxConcurrent: 6,
    hpScale: 1.64,
    spawnInterval: 1.62,
    enemyPool: ['bastion', 'frost_lancer', 'phantom', 'cruiser', 'striker'],
    clearCredits: 3200,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '최종 챕터 개시! 진홍 초폭풍 속에 적 정예 함대가 총집결했다. 24기를 돌파해 최후의 트렌치로 돌진하라!',
    clearComms: '초폭풍 돌파 완료! 지옥 트렌치 내부에 중무장 순양함 4척과 방어망이 포진해 있다!',
  },
  {
    stage: 17,
    chapter: 4,
    code: 'CH.4 // STAGE 17',
    title: 'DEATH TRENCH OVERDRIVE',
    koreanTitle: '지옥 트렌치 함대 격파',
    subtitle: '유성과 레이저 방벽이 교차하는 트렌치에서 중순양함 4척을 격침하라',
    biome: 'trench',
    missionKind: 'convoy',
    music: 'combat',
    goalCount: 4,
    maxConcurrent: 5,
    hpScale: 1.7,
    spawnInterval: 1.85,
    enemyPool: ['frost_lancer', 'phantom', 'bastion'],
    priorityKind: 'cruiser',
    priorityGoalOnly: true,
    hasLaserGates: true,
    hasMeteors: true,
    clearCredits: 3500,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '지옥 트렌치 진입! 궤도 레이저와 유성을 피하며 호위 함대의 중순양함 4척을 모두 침몰시켜라!',
    clearComms: '트렌치 함대 전멸! 오로라 상공에서 황금빛 후광을 두른 3인조 최강 에이스 편대가 강하한다!',
  },
  {
    stage: 18,
    chapter: 4,
    code: 'CH.4 // STAGE 18',
    title: 'APEX VANGUARD: TRINITY ACES',
    koreanTitle: '삼위일체 에이스 결전',
    subtitle: '『BLACK VIPER』·『WHITE FANG』·황금 지휘기 『GOLD SERAPH』 3대 에이스를 격파하라',
    biome: 'aurora',
    missionKind: 'trinity_aces',
    music: 'boss',
    goalCount: 3,
    maxConcurrent: 3,
    hpScale: 1.62,
    spawnInterval: 3.0,
    enemyPool: ['frost_lancer'],
    directBoss: 'trinity_aces',
    clearCredits: 4600,
    introSpeaker: 'GOLD SERAPH // SUPREME ACE',
    introComms: '블랙 바이퍼, 화이트 팽—전원 집결하라! 황금의 세라프가 이 창공의 유일한 지배자임을 보여주겠다!',
    clearComms: '삼위일체 에이스 편대 전원 격추!! 이제 최종 기함으로 향하는 마지막 방어선만 남았다!',
  },
  {
    stage: 19,
    chapter: 4,
    code: 'CH.4 // STAGE 19',
    title: 'LAST BASTION OF HELIOS',
    koreanTitle: '헬리오스 최후의 방어선',
    subtitle: '공중 항모와 바스티온, 크라이오 편대가 총동원된 최후의 결사대 26기를 격파하라',
    biome: 'crimsonstorm',
    missionKind: 'trench_run',
    music: 'combat',
    goalCount: 26,
    maxConcurrent: 6,
    hpScale: 1.78,
    spawnInterval: 1.55,
    enemyPool: ['carrier', 'bastion', 'frost_lancer', 'phantom', 'cruiser'],
    hasMeteors: true,
    clearCredits: 4100,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '최종 방어선 돌입! 항모와 순양함까지 모두 투입된 적의 최후 저항이다. 솔라 노바와 멀티 락온으로 전장을 제압하라!',
    clearComms: '최후 방어선 완전 돌파! 일식 한가운데서 진 최종 기함 『SOLARIS LEVIATHAN』이 깨어났다!',
  },
  {
    stage: 20,
    chapter: 4,
    code: 'FINAL STAGE 20 / 20',
    title: 'APEX-OMEGA: SOLARIS LEVIATHAN',
    koreanTitle: '진 최종전: 종말의 태양',
    subtitle: '3페이즈 쌍발 교차 빔 최종 기함 솔라리스 리바이어던을 격침하고 작전 선폴을 완수하라',
    biome: 'eclipse',
    missionKind: 'fortress_boss',
    music: 'boss',
    goalCount: 1,
    maxConcurrent: 4,
    hpScale: 1.75,
    spawnInterval: 3.0,
    enemyPool: ['frost_lancer', 'striker'],
    hasMeteors: true,
    directBoss: 'leviathan',
    clearCredits: 7500,
    introSpeaker: 'ORACLE // AWACS',
    introComms: '작전 선폴 최종 결전! 솔라리스 리바이어던은 3단계 폭주 시 쌍발 교차 궤도 레이저를 전개한다. 모든 화력을 쏟아부어라!',
    clearComms: '솔라리스 리바이어던 완전 붕괴 확인!! 20스테이지 작전 선폴 대성공! 전설의 귀환을 환영한다, 발키리 에이스!',
  },
];

export function getStageDef(stageNum: number): CampaignStageDef {
  const idx = Math.max(0, Math.min(CAMPAIGN_STAGES.length - 1, stageNum - 1));
  return CAMPAIGN_STAGES[idx];
}

export function getChapterForStage(stageNum: number): 1 | 2 | 3 | 4 {
  return getStageDef(stageNum).chapter;
}
