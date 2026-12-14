// 게임 설정값. 숫자는 코드에 직접 쓰지 말고 여기서 관리한다 (계획서 3장 설계 원칙 5).

// 버전 글자는 index.html의 <meta name="build">에서 읽는다 (새 버전 자동 불러오기와 같은 값을 쓰도록).
export const VERSION = document.querySelector('meta[name="build"]')?.content ?? '?';

export const config = {
  // 판정 (Day 3). 노트 시각과 누른 시각의 차이(ms)로 정한다. 순서대로 좁은 것부터.
  //  ms: 이 범위 안이면 그 판정 / ratio: 점수 비율 / combo: 콤보 유지(true)·끊김(false) / gauge: 게이지 변화(%p, Day 24)
  //  Bad 범위보다 늦으면 Miss. Bad 범위보다 일찍 누르면 아무 판정 없음(헛누름).
  judge: [
    { name: 'Perfect', ms: 50,  ratio: 1.0, combo: true,  gauge: 1.5 },
    { name: 'Great',   ms: 100, ratio: 0.7, combo: true,  gauge: 0.75 },
    { name: 'Good',    ms: 150, ratio: 0.4, combo: true,  gauge: 0 },
    { name: 'Bad',     ms: 200, ratio: 0.1, combo: false, gauge: -5 },
  ],
  miss: { name: 'Miss', ratio: 0, combo: false, gauge: -9 },
  // 함정 노트 (Day 41): 노트 시각 ± ms 안에 누르면 밟은 것(Bad 범위까지). 노트 1개 만점만큼 감점, 콤보 끊김, 게이지 변화, 가운데 글자.
  //  안 누르면 아무 일 없음. 색(어두운 빨강)과 X 표시
  trap: { ms: 200, gauge: -8, name: 'Trap', color: '#b0142e' },
  // 레이저 노트 (Day 43): 맞히면(Miss 빼고) ms 동안 반대편 판정선까지 빛줄기(가로 6키는 레인 위쪽 끝까지), 진하기 alpha. 노트는 하얀 빛 테두리
  laser: { ms: 200, alpha: 0.75 },
  // 게이지 (Day 24): 시작 50%, 판정마다 위 gauge 값만큼 변함(0~100%). 0%가 되면 실패(곡은 끝까지 하고, 게이지는 다시 안 참)
  //  Day 24 보완: 회복은 조금 줄이고(Perfect +2→1.5, Great +1→0.75) Bad·Miss는 더 깎이게(Bad -3→-5, Miss -6→-9)
//  화면 가운데 아래 얇은 막대로 표시: 찬 곳은 금빛, 닳은 곳은 어두운 보랏빛 (gaugeBar, Day 53. 처음엔 파랑·빨강)
  gaugeBar: { fill: '#ffd896', empty: '#4a2a7a', fillAlpha: 0.85, emptyAlpha: 0.6, width: 0.4, thick: 0.012 },
  // 랭크 (Day 24): 정확도(%) 기준. 전부 Perfect면 allPerfect, 실패면 fail
  rank: { allPerfect: 'SSS', fail: 'F', steps: [{ name: 'S', min: 95 }, { name: 'A', min: 90 }, { name: 'B', min: 80 }, { name: 'C', min: 70 }], below: 'D' },
  // 롱노트 (Day 8)
  //  tickBeats: 틱 기본 간격(박자). 채보에서 노트마다 "tick"으로 바꿀 수 있음 (에디터 Day 32)
  //  regrabMs: 뗀 뒤 이만큼 안에 다시 누르면 계속 누른 것으로 봄
  //  endMs: 끝점 ± 이 범위 안에 떼면 성공. 끝점 + endMs가 지나도록 누르고 있으면 끝은 Miss
  //  tickMissGauge: 틱 Miss 게이지 변화 (Day 24)
  //  bodyAlpha: 롱노트 띠 진하기 (0~1)
  longNote: { tickBeats: 0.25, regrabMs: 150, endMs: 150, tickMissGauge: -2, bodyAlpha: 0.32 },
  // 곡 목록 파일 (Day 25): 곡과 채보 파일은 여기에 적는다. 시험 채보 4개는 "시험 곡"(songs/test)
  //  (예전 longChart·turnChart·sixChart·testChart 칸은 이 파일로 옮김)
  songsFile: 'songs/songs.json',
  // 튜토리얼 (Day 26): 메뉴 아래 "튜토리얼" 버튼 (?tutorial=1). 안내 박자의 노트가 freezeAt(0.5 = 반쯤) 왔을 때 잠깐 멈춤
  // 연습 모드 (Day 27): 구간은 마디 단위 (1마디 = beatsPerBar박). 구간 고르기 « » 버튼은 bigStep마디씩
  practice: { beatsPerBar: 4, bigStep: 4 },
  tutorial: { freezeAt: 0.5, four: 'songs/tutorial/tutorial-4.json', six: 'songs/tutorial/tutorial-6.json' },
  // 화면 색 (Day 53): 테마 3개(data/themes.json)를 없애고 하나로. 4면은 유리 그림(js/render/glass.js)이라 면 색을 안 씀
  //  glow: 빛 번짐 크기(px, 설정에서 끄면 0) / 아래 sides·six는 에디터가 면·레인을 구분하는 옛 색(예전 테마 a). 게임은 4면·6키 모두 유리 그림(Day 54)
  look: {
    id: 'temple', glow: 16, background: ['#05010d', '#0a0420'], stars: 0, sun: null, center: '#00f0ff',
    sides: { top: '#ff2bd6', bottom: '#00f0ff', left: '#ffe600', right: '#39ff88' },
    six: ['#00f0ff', '#ff2bd6'],
  },
  // 메트로놈 클릭 (채보에 "metronome": true일 때). 마디 첫 박(4박마다)은 높은 소리
  metronome: { freq: 1200, accentFreq: 1800, durationSec: 0.03, volume: 0.15, beatsPerBar: 4 },
  // 점수 만점. 점수 = 만점 × (판정 비율의 합 ÷ 전체 노트 수), 마지막에 반올림 → 전부 Perfect면 정확히 만점
  maxScore: 1000000,
  // 판정 글자가 화면에 남는 시간 (ms)
  judgeTextMs: 600,
  // 맞힌 노트가 판정선에서 번쩍이는 시간 (ms)
  hitFlashMs: 180,
  // 빛 조각 (Day 67): Perfect·Great로 맞히면 판정선에서 금빛 유리 조각이 튐. 롱노트 중간 틱·Good·Bad는 안 튐
  //  ms 사라지는 시간, n 조각 수, speed 튀는 거리(판정선 두께 배수), size 조각 크기(판정선 두께 배수)
  // 곡 시작 카드 (Day 68): 곡이 시작될 때 가운데에 곡 제목·채보 카드. 첫 노트가 가운데에서 나오기 전에 사라짐
  //  inMs 나타나는 시간, outMs 사라지는 시간, maxMs 가장 오래 보이는 시간, minMs 가장 짧게 보이는 시간
  titleCard: { inMs: 250, outMs: 400, maxMs: 2600, minMs: 900 },
  sparks: { ms: 450, perfect: { n: 10, speed: 6, size: 0.7 }, great: { n: 6, speed: 4, size: 0.5 } },
  // 키 반응음 (누를 때마다). 나중에 다른 소리(파일 등)로 바꿀 때 여기만 고친다.
  // 키 소리 (Day 62 보완 2: 손뼉 K5, Perfect 반짝 P1, 빛기둥 천사 화음 B7 — js/audio/sfx.js). 크기 배율, 설정의 효과음 크기를 곱함
  hitSound: { volume: 1, perfect: 1, beam: 1 },
  // 노트 도달 시간 (ms): 중앙에서 판정선까지 걸리는 시간. 범위 500~1500, 기본 700.
  // 주소 뒤에 ?travel=500 처럼 붙이면 그 값으로 바로 시험해 볼 수 있다.
  noteTravelMs: 700,
  // 노트 속도 (Day 23): 설정 화면에서는 숫자로 고른다. 클수록 빠름. 도달 시간 = travelPerSpeed ÷ 속도
  //  기본 5.0 = 700ms, 범위 0.1(35초) ~ 15.0(약 0.23초), 0.1 단위
  speed: { default: 5.0, min: 0.1, max: 15.0, travelPerSpeed: 3500 },
  // 놓친 노트가 판정선을 지나 더 날아가며 흐려지는 시간 (ms). Bad 범위(200)보다 길어야 끝까지 보인다.
  notePassMs: 300,
  // 채보를 시작한 뒤 채보 0초가 될 때까지 기다리는 시간 (ms). Day 22: 게임 화면이 열리면 자동 시작, 2초 뒤부터 노트
  chartLeadMs: 2000,
  // 데모 모드 (주소 뒤 ?demo=1): 박자에 맞춰 노트를 계속 만든다 (Day 3: 0.5초 간격, 10번째마다 동시 노트 2개)
  demo: { bpm: 120, stepBeats: 1, chordEvery: 10, hitSound: false },
  // 원근 깊이: 클수록 중앙에서 더 작게 생겨 가까워질수록 급하게 커짐 (설계 원칙 3)
  perspectiveDepth: 8,
  // 노트 두께 (판정선 도착 시, px)
  noteThickness: 14,
  // 레인 구분 보조 (기본 꺼짐, Day 23 설정 화면에서 켜고 끌 수 있게 연결)
  laneStripes: false, // 바닥 줄무늬: 레인을 하나 걸러 아주 연하게 칠함
  laneLights: false,  // 노트 레인 빛: 노트가 날아가는 레인을 그 면 색으로 은은하게 밝힘
  // 자동 플레이 (주소 뒤 ?auto=1, Day 5). soundLeadMs: 타격음을 이만큼 먼저 오디오에 예약 (프레임 지연으로 소리가 늦지 않게)
  autoplay: { soundLeadMs: 100 },
  // 소리 지연 보정 기본값 (ms). 보정 화면(?calib=1, Day 17)에서 잰 값이 폰에 저장되어 있으면 그 값을 쓴다
  audioOffsetMs: 0,
  // 소리 지연 보정 (Day 17): 범위 ±rangeMs, stepMs 단위
  latency: { rangeMs: 300, stepMs: 5 },
  // 판정 보정 (Day 62): 소리·노트 위치는 그대로 두고 판정만 옮김(손 버릇용). +면 늦게 쳐도 맞게. 범위 ±rangeMs, stepMs 단위
  judgeOffset: { rangeMs: 150, stepMs: 5 },
  // 정밀도 (Day 59)
  //  input.eventTime: 판정에 "손가락이 닿은 순간"(터치 이벤트 시각)을 씀. 폰이 터치를 늦게 알려 줘도 그만큼 앞당김
  //  input.maxDelayMs: 알림이 이보다 늦으면(폰이 잠깐 멈춤 등) 믿지 않고 알림 받은 순간으로
  //  clock.smooth: 아이폰처럼 소리 시계가 계단처럼 뚝뚝 넘어가도 화면 시계로 매끄럽게 이어 줌 (노트 떨림 줄이기)
  //  clock.snapMs: 소리 시계와 이보다 크게 어긋나면(소리가 멈췄다 다시 등) 바로 소리 시계로 맞춤
  //  clock.driftPerSec: 두 시계가 아주 조금씩 벌어지는 것을 따라가는 속도(1초에 ms)
  input: { eventTime: true, maxDelayMs: 100 },
  // 내 타이밍 (Day 60): 결과 화면 평균은 minHits개 넘게 쳤을 때, 평균이 tipMs 넘게 치우치면 보정 추천(stepMs 단위)
  //  타이밍 막대(설정 → 화면, 기본 끔): 판정 글자 아래 가로 막대. 친 자리에 짧은 금(showMs 동안 서서히 사라짐), 막대 폭 = ±Bad 범위
  timing: { minHits: 20, tipMs: 10, bar: { showMs: 2000, width: 0.34, alpha: 0.5 } },
  clock: { smooth: true, snapMs: 40, driftPerSec: 2 },
  // 보정 화면 (?calib=1, Day 17 보완): rounds번 반복. 한 번에 intervalMs 간격으로 삑 clicks번 들려주고,
  // 그다음 박자(다른 소리 targetFreq, 똑똑똑띡)에 탭. 사이에 restBeats박 쉼. tapWindowMs 안의 탭만 인정. 평균을 보정값으로
  // 기믹 (Day 36, js/game/timeline.js): 변속이 시작·끝날 때 이 시간(ms) 동안 자연스럽게 바뀜(0이면 뚝. Day 37에 0.5초 → 1.5초),
  //  바뀌는 동안 스크롤 맵에 점을 찍는 간격(ms). 정지·워프는 뚝 (Day 37)
  //  배니시·어페어(Day 38)가 사라지고 나타나는 데 걸리는 시간(ms, 노트가 이만큼 날아가는 동안 스르륵)
  //  원근 변화(Day 39) 기울기 100%일 때 소실점이 판정선 쪽으로 옮겨 가는 비율 (4면: 가운데 → 위 판정선 거리, 6키: 소실점 → 판정선 거리)
  //  레인 교환(Day 40)이 미끄러지듯 바뀌는 시간(ms)
  gimmick: { rampMs: 1500, sampleMs: 50, fadeMs: 100, tiltScale: 0.6, swapMs: 500 },
  // 일시정지 (Day 22): holdMs 동안 길게 눌러야 멈춤(0이면 누르는 순간 바로, Day 22 보완), 이어하기 전 countdownSec초 세기,
  // gapMs 넘게 화면이 멈췄다 돌아오면 자동 일시정지
  pause: { holdMs: 0, countdownSec: 3, gapMs: 500 },
  // 진행 (Day 50 결정, Day 51 저장): 1회차 빛 lightsPerShard개 = 구 조각 1개, 조각 shards개면 2회차. 2회차 SSS 1번 = 정화 1% (purMax에서 엔딩)
  //  Vol 벽화 정보(조각 수·몇 곡마다 조각)는 data/vols.json
  progress: { key: 'rhythm4.progress', lightsPerShard: 5, shards: 20, purMax: 100, vols: 'data/vols.json' },
  // 채보 에디터 (Day 29, editor.html): 화면 1초당 px(zoom, 손가락 두 개 대신 ± 버튼으로 바꿈), 재생 위치 줄 높이(아래에서 비율),
  //  느리게 재생 배율, 메트로놈 미리 예약 시간(초), 파형 처음에 보이기(showWave, 기본 꺼짐, ♩ 옆 〰 버튼),
  //  시험 비트(정답 BPM·오프셋을 일부러 기본값 120·0과 다르게), 파형 계산 칸 크기(초)
  editor: {
    zoom: { default: 220, min: 40, max: 1200, step: 1.4 },
    playheadAt: 0.22,
    rates: [1, 0.75, 0.5],
    metroLeadSec: 0.15,
    showWave: false,
    defaultBpm: 120,
    testBeat: { bpm: 128, offsetSec: 0.37, lengthSec: 40 },
    waveBlockSec: 0.004,
    // Day 30: 비트 나누기(이름, 1박을 몇 칸으로), 기본 16비트. 꾹 누르기(ms, 이만큼 누른 채 끌면 롱노트), 톡·끌기 구분(px)
    grids: [[4, 1], [8, 2], [12, 3], [16, 4], [24, 6], [32, 8], [48, 12], [64, 16]],
    defaultGrid: 16,
    holdMs: 300, moveTol: 9,
    edgePx: 26, // 4면: 타임라인 가장자리 띠(누르면 그 면으로)
    draftKey: 'tb.editor.draft', // 편집 중 자동 저장 (폰 안)
    testKey: 'tb.editorChart',   // "게임에서 해보기"로 게임에 넘기는 채보
    // Day 31: 녹음 버튼을 이만큼(ms) 넘게 누르고 있으면 롱노트, 되돌리기 최대 횟수, "지금 위치부터 해보기"는 이만큼(초) 앞부터 음악
    recHoldMs: 250, undoMax: 100, testLeadSec: 1,
    // Day 32: 롱노트 틱 간격 고르기 (비트 이름, 1박을 몇 칸으로). 기본(config.longNote.tickBeats = 1/4박 = 16비트)이면 채보에 안 적음
    ticks: [[4, 1], [8, 2], [12, 3], [16, 4], [24, 6], [32, 8]],
    // Day 33: 곡당 채보 수(4면·6키 따로), 기믹 종류 (채보 "gimmicks": [{ type, beat, end, ...강도 }]. 게임 동작은 Day 36~)
    //  params: 강도 칸 { key, opts(고를 값), unit(글자), def(기본) }. 역주행은 보류라 없음
    maxCharts: 10,
    // 기믹 시험 (Day 34): BPM, 전체 마디 수, 기믹을 켤 마디(from~to, 1부터), 노트 간격(박)
    gimTest: { bpm: 120, bars: 16, from: 5, to: 12, step: 0.5 },
    // 자동 채보 (Day 47, js/editor/autochart.js): 난이도(level)별 값. 표 사이 난이도는 곧게 이어서 계산
    //  nps 초당 노트 수(센 곳 기준, 조용한 마디는 줄어듦), gap 노트 사이 최소 간격(초), chord 동시 노트 확률,
    //  long 롱노트 확률(빈 곳에서), safe 면 전환 앞뒤로 비우는 시간(초)
    //  faceBars [난이도 이하, 몇 마디마다 면 전환], jackLevel 이 난이도부터 같은 칸 연타 허용, oppositeLevel 이 난이도부터 반대 면(180도) 전환
    auto: {
      table: {
        level: [1, 30, 40, 50, 60, 70, 85, 95, 98, 100],
        nps:   [1.0, 2.2, 2.9, 3.6, 4.5, 5.5, 7.5, 9.5, 11, 12.5],
        gap:   [0.5, 0.28, 0.22, 0.18, 0.15, 0.12, 0.09, 0.075, 0.065, 0.06],
        chord: [0, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.28, 0.3],
        long:  [0.15, 0.3, 0.3, 0.3, 0.28, 0.25, 0.22, 0.2, 0.18, 0.15],
        safe:  [1.8, 1.5, 1.4, 1.3, 1.2, 1.1, 1.0, 0.9, 0.8, 0.75],
      },
      faceBars: [[30, 16], [70, 8], [97, 4], [100, 2]],
      jackLevel: 80, oppositeLevel: 40,
      // 곡 앞 startSec초·끝 endSec초는 비움, 소리 크기가 quietBar보다 작은 마디는 비움, 박 세기 minStrength 미만 자리는 안 씀,
      //  동시 노트는 세기 chordStrength 이상, jackSec초 안에는 같은 칸 피함, alternateSec초보다 빠르면 손을 번갈아,
      //  롱노트는 longMinSec초 이상이고 그동안 소리 크기가 longLoud 이상일 때
      startSec: 1.0, endSec: 0.3, quietBar: 0.12, minStrength: 0.1, chordStrength: 0.55,
      jackSec: 0.3, alternateSec: 0.25, longMinSec: 0.6, longLoud: 0.35,
      // 롱노트 늘리기 (Day 69 보완 2, 홍섬 님: 채보마다 10~15%): 난이도 level에 따라 전체 노트 중 롱노트 비율 share,
      //  같은 손 다음 노트와 gapBeats박 띄움, 최대 maxBeats박, minSec초보다 짧으면 안 바꿈
      longShare: { level: [1, 100], share: [0.15, 0.1], gapBeats: 0.5, maxBeats: 4, minSec: 0.4 },
      // 기믹·속성 (Day 48). unlock: 이 난이도부터 basic 변속·원근·레이저, sight 배니시·어페어, convert 함정·탭↔롱 변환,
      //  hard 워프·레인 교환, random 무작위 레인 교환(4면), overlap 기믹 두 개 겹침
      //  table: rate 4마디마다 기믹을 넣을 확률(소리가 확 세지는 곳은 항상), laser 센 박 노트가 레이저가 될 확률,
      //  trap 4마디마다 함정 수, fake 롱노트 자리 탭이 롱→탭이 될 확률, t2l 롱노트가 탭→롱이 될 확률
      //  riseBy 앞 4마디보다 소리 크기가 이만큼 커지면 "세지는 곳", quiet 이보다 작으면 "조용한 곳"
      //  trapClear 함정 앞뒤로 다른 노트가 없어야 하는 시간(초), trapKeyClear 같은 칸 노트가 없어야 하는 시간(초)
      gim: {
        unlock: { basic: 31, sight: 51, convert: 51, hard: 71, random: 85, overlap: 95 },
        table: {
          level: [1, 30, 31, 50, 51, 70, 85, 95, 100],
          rate:  [0, 0, 0.2, 0.35, 0.35, 0.5, 0.6, 0.75, 0.9],
          laser: [0, 0, 0.03, 0.04, 0.04, 0.05, 0.06, 0.07, 0.08],
          trap:  [0, 0, 0, 0, 0.5, 1, 1.5, 2.5, 4],
          fake:  [0, 0, 0, 0, 0.15, 0.2, 0.22, 0.25, 0.3],
          t2l:   [0, 0, 0, 0, 0.2, 0.3, 0.4, 0.45, 0.5],
        },
        riseBy: 0.2, quiet: 0.45, trapClear: 0.12, trapKeyClear: 0.35,
      },
    },
    gimmicks: {
      speed:       { ko: '변속', color: '#ffa53c', params: [{ key: 'x', opts: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2.0, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 4.0], unit: '배', def: 2 }] },
      warp:        { ko: '워프', color: '#c77dff', params: [{ key: 'grid', opts: [4, 8, 12, 16], unit: '비트마다', def: 8 }, { key: 'hold', opts: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], unit: '% 멈춤', def: 70 }] },
      vanish:      { ko: '배니시', color: '#ff5c7a', params: [{ key: 'at', opts: [10, 20, 30, 40, 50, 60, 70, 80, 90], unit: '% 지점에서 사라짐', def: 50 }] },
      appear:      { ko: '어페어', color: '#39ff88', params: [{ key: 'at', opts: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95], unit: '% 지점에서 나타남', def: 50 }] },
      perspective: { ko: '원근 변화', color: '#ffe600', params: [{ key: 'tilt', opts: [-100, -90, -80, -70, -60, -50, -40, -30, -20, -10, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], unit: '% 기울기', def: 30 }] },
      swap:        { ko: '레인 교환', color: '#ff2bd6', params: [{ key: 'side', opts: ['all', 'bottom', 'top', 'left', 'right'], unit: '', def: 'all' }, { key: 'how', opts: ['flip', 'random'], unit: '', def: 'flip' }] },
    },
  },
  calib: { rounds: 4, clicks: 3, intervalMs: 500, restBeats: 3, leadMs: 1500, tapWindowMs: 300, freq: 1000, targetFreq: 2000, durationSec: 0.05, volume: 0.35 },
};

// 화면 배치 (면별 레인 수, 판정선 위치, 면 색 등)는 Day 9부터 data/layout.json에 있다.
// 고치는 법: docs/layout-guide.md
export const layoutFiles = {
  main: 'data/layout.json',       // 평소 배치
  test: 'data/layout-test.json',  // 시험 배치 (주소 뒤 ?layout=test). main 위에 이 파일에 적은 값만 덮어씀
  six: 'data/layout6.json',       // 가로 6키 모드 (주소 뒤 ?mode=6, Day 12)
};
