# SUNFALL: VALKYRIE

시네마틱 3D 초음속 공중전 액션 게임 — Three.js · TypeScript · Custom GLSL Shaders · Procedural Web Audio

- **Live Demo**: https://valkyrie-sortie.cloud.run

## 주요 특징

- **4개 챕터 · 20스테이지 캠페인**
  - CH.1 서막: 붉은 하늘 (`01–05`) — 협곡 초계, 크루저 호송대, `BLACK VIPER`, 궤도 방어 포탑, `HELIOS REAPER`
  - CH.2 반격: 이온 폭풍 (`06–10`) — 야간 스텔스 `PHANTOM-9`, `BASTION` 쉴드 프리깃, 쌍둥이 에이스, 열핵 트렌치, `HELIOS REAPER MK-II`
  - CH.3 극지: 성층권 공습 (`11–15`) — 빙하 협곡 `FROST LANCER`, 드론 사출 항모 `CARRIER VALHALLA`, 오로라 유령 편대 `GHOST SQUADRON`, 성층권 복합 방어망, `SKY CITADEL: ARCHON`
  - CH.4 종말: 최후의 일식 (`16–20`) — 진홍 초폭풍 대반격, 지옥 트렌치, 삼위일체 에이스 `TRINITY ACES`, 최후의 방어선, 3페이즈 최종 보스 `SOLARIS LEVIATHAN`
- **12종 전장 바이옴**: `canyon`, `caldera`, `cloudsea`, `orbital`, `eclipse`, `night`, `ionstorm`, `trench`, `glacier`, `aurora`, `stratosphere`, `crimsonstorm`
- **4종 발키리 기체**: `VF-09 SOLARIS`, `VX-14 RONIN`, `VA-02 TITAN`, 해금 전용 `VF-X0 SERAPHIM` (Stage 10 클리어 또는 무기고 `25,000 CR`)
- **영구 격납고 무기고 (`ARMORY`)**: 전투 크레딧(`CR`)으로 주무장·미사일·선체·쉴드·추진체·리액터(LV.0→LV.5) 영구 강화 (`localStorage` 저장)
- **보스 러시 7연전 & 12바이옴 무한전**
- **모바일 최적화**: 가상 터치 조그(`FLIGHT JOG`), 멀티 터치 6버튼 액션 패드(`FIRE`, `AUTO`, `LOCK`, `ROLL`, `BOOST`, `NOVA`), `100dvh` 뷰포트 및 스크롤 지원

## 조작법

### PC
- **마우스 / WASD**: 조준 및 회피 기동
- **좌클릭 / Space**: 주무장 사격
- **우클릭 / E**: 멀티 락온 미사일 (홀드 후 발사)
- **Q / 더블 탭 A·D**: 회피 롤 (퍼펙트 회피 시 불릿타임)
- **Shift**: 애프터버너 부스트
- **F**: 솔라 노바 EMP

### 모바일
- **좌측 터치 조그**: 기체 이동 및 조준
- **우측 액션 패드**: `FIRE`, `AUTO`, `LOCK`, `ROLL`, `BOOST`, `NOVA`

## 로컬 실행

```bash
npm install
npm run dev
```

프로덕션 빌드 및 실행:

```bash
npm run build
npm start
```

기본 포트 `8080`에서 정적 서버(`server.js`)가 실행됩니다.
