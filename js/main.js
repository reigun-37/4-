// 진입점. 각 부분을 만들어 연결하고, 매 프레임 순서대로 부른다 (Day 9에 파일을 나눔).
//  - 배치 설정 읽기: js/game/layout.js (값은 data/layout.json)
//  - 터치 입력: js/input/touch.js
//  - 채보 진행(판정·자동 플레이·데모): js/game/play.js
//  - 화면 표시 정보 만들기: js/game/view.js
//  - 그리기: js/render/canvas2d.js

import { VERSION, config, layoutFiles } from './config.js';
import { AudioEngine } from './audio/audio.js';
import { HitSound } from './audio/hitsound.js';
import { Canvas2DRenderer } from './render/canvas2d.js';
import { Canvas2DSixRenderer } from './render/canvas2d-six.js';
import { computeLayout6, loadLayout6 } from './game/layout6.js';
import { computeLayout, loadLayout, uiLayout } from './game/layout.js';
import { GameClock } from './game/clock.js';
import { ChartPlay } from './game/play.js';
import { updateView, statusText, resultText } from './game/view.js';
import { setupTouch } from './input/touch.js';
import { PauseControl } from './game/pause.js';
import { resultButtons, RESULT_ITEMS, PRACTICE_ITEMS } from './game/result.js';
import { loadLatency, loadJudgeOffset } from './game/latency.js';
import { loadProgress, saveProgress, onSongEnd } from './game/progress.js';
import { createPauseMenu } from './ui/pausemenu.js';
import { loadSettings, speedToTravelMs } from './settings.js';
import { loadSongs, findChart } from './game/songs.js';
import { MusicTrack, loadEditorMusic, decodeMusic } from './audio/music.js';
import { recordId, saveRecord, loadRecords } from './game/records.js';
import { Tutorial } from './game/tutorial.js';

const canvas = document.getElementById('game');
const probe = document.getElementById('safe-probe');
const audio = new AudioEngine();
const clock = new GameClock(audio);
let devMode = false; try { devMode = localStorage.getItem('rhythm4.dev') === '1'; } catch (e) { /* 정식 */ }
clock.latencyMs = loadLatency(); // 소리 지연 보정 (Day 17, ?calib=1에서 잰 값)
clock.judgeMs = loadJudgeOffset(); // 판정 보정 (Day 62, 설정 → 플레이)

// 주소 뒤에 붙이는 시험 옵션
const params = new URLSearchParams(location.search);
// 노트 도달 시간: ?travel=500 처럼 붙이면 그 값(500~1500)으로 시험
document.fonts?.load("bold 16px 'TBDisplay'").catch(() => {}); // 영문·숫자 글꼴 미리 불러오기 (Day 21)
const settings = loadSettings(); // 메뉴 설정 (Day 20). 주소 뒤 시험 옵션이 있으면 그쪽이 먼저
// 효과음 크기 (Day 23): 키 소리·메트로놈 소리에 곱함
const sfx = settings.sfxVolume / 100;
const hitSound = new HitSound(audio, clock, { volume: config.hitSound.volume * sfx, perfect: config.hitSound.perfect * sfx, beam: config.hitSound.beam * sfx });
config.metronome = { ...config.metronome, volume: config.metronome.volume * sfx };
const travelParam = Number(params.get('travel'));
const opts = {
  // 노트 속도 (Day 23): 설정의 숫자식 속도로 도달 시간을 정함. ?travel=500 시험 옵션이 있으면 그쪽이 먼저
  travelMs: travelParam >= 200 && travelParam <= 35000 ? travelParam : speedToTravelMs(settings.speed),
  // ?demo=1 이면 예전 무작위 데모 모드 (Day 4)
  demoMode: params.get('demo') === '1',
  // 자동 플레이 (Day 5): ?auto=1 이면 컴퓨터가 정확한 시각에 대신 친다
  autoMode: false,
  // 롱노트 틱 판정 글자 (Day 8): 기본은 틱마다 글자. ?tick=combo 면 콤보만 올리고 놓쳤을 때만 MISS (비교용)
  tickText: params.get('tick') !== 'combo',
  // 시험 배치 (Day 9): ?layout=test 면 data/layout-test.json 값으로 (지금은 좌우 8칸)
  testLayout: params.get('layout') === 'test',
};
// 가로 6키 모드 (Day 12): ?mode=6. Day 13부터 6키 시험 채보로 열림 (&demo=1이면 무작위 데모)
opts.sixMode = params.get('mode') === '6';
opts.autoMode = !opts.demoMode && params.get('auto') === '1';
// 튜토리얼 (Day 26): ?tutorial=1 (6키는 &mode=6). 안내 때 잠깐 멈춤, 실패 없음, 기록 안 남김
opts.tutorial = !opts.demoMode && params.get('tutorial') === '1';
// 에디터 채보 해보기 (Day 30): ?play=1&editor=1 (6키는 &mode=6). 에디터가 폰에 저장해 둔 채보(config.editor.testKey)를 엶.
//  기록 안 남김, 나가기·곡 선택 버튼은 에디터로 돌아감
opts.editorTest = !opts.demoMode && !opts.tutorial && params.get('editor') === '1';
// 연습 모드 (Day 27): ?practice=1&from=시작마디&to=끝마디. 고른 구간만, 실패 없음, 기록 안 남김
if (!opts.demoMode && !opts.tutorial && params.get('practice') === '1') {
  const from = Math.max(1, Math.floor(Number(params.get('from')) || 1));
  opts.practice = { from, to: Math.max(from, Math.floor(Number(params.get('to')) || from)) };
}
const renderer = opts.sixMode ? new Canvas2DSixRenderer(canvas) : new Canvas2DRenderer(canvas);
// 어떤 채보를 열지 (Day 25): 곡 목록(songs/songs.json)에서 ?song=곡&chart=채보 로 찾음.
// 없으면 시험 곡(test)의 기본 채보 (4면 beat, 6키 six). 예전 주소 ?chart=long, ?chart=turn 도 그대로 열림
const songId = params.get('song') ?? 'test';
const chartId = params.get('chart') ?? (opts.sixMode ? 'six' : 'beat');
let chartUrl = null;
let songMeta = { song: '', chart: '', lv: 0, vol: null }; // 일시정지·결과 화면에 보일 곡 정보 (Day 55)

// 화면에 그릴 정보: 그리기 코드와 분리해서 보관
const state = {
  version: VERSION,
  dev: devMode, // 개발자 모드면 화면 아래 개발용 글씨(안내·버전·크기·fps)를 보여 줌 (Day 65)
  latencyMs: clock.latencyMs, // 화면 아래 작은 글자로 표시 (Day 17)
  message: '',
  pulse: 0,
  pressed: {},          // 키 id → 눌림 밝기(0~1)
  safe: { top: 0, right: 0, bottom: 0, left: 0 },
  layout: null,
  style: null,          // data/layout.json 내용 (면 색, 판정선 굵기 등)
  notes: [],            // 그릴 노트 { key(layout.keys 번호), t(0=중앙, 1=판정선), fade }
  flashes: [],          // 판정선 번쩍임 { key, a(0~1) }
  hud: null,            // 가운데 글자 { judge, timing, alpha, combo, score }
  perspectiveDepth: config.perspectiveDepth,
  laneStripes: settings.laneStripes, // 레인 구분 보조 (Day 23 설정, 기본 꺼짐)
  laneLights: settings.laneLights,
  timingBar: settings.timingBar, // 타이밍 막대 (Day 60)
  sparksOn: settings.sparks, sparksCfg: config.sparks, // 빛 조각 (Day 67, 설정에서 끄기)
  noteThickness: config.noteThickness,
  longBodyAlpha: config.longNote.bodyAlpha,
  gaugeBar: config.gaugeBar, // 게이지 막대 색·크기 (Day 24 보완)
  timingCfg: config.timing.bar, perfectMs: config.judge[0].ms, // 타이밍 막대 (Day 60)
};

// 배치 설정 파일 읽기 (Day 9). 문제가 있으면 화면에 오류만 보여 주고 멈춘다.
try {
  state.style = opts.sixMode
    ? await loadLayout6(layoutFiles.six)
    : await loadLayout(layoutFiles.main, opts.testLayout ? layoutFiles.test : null);
} catch (e) {
  state.fatal = `배치 설정 오류: ${e.message}`;
}
// 화면 색 (Day 53): 테마 3개를 없애고 하나(config.look). 4면은 유리 그림. ?glow=0 이면 빛 번짐 끄기 (폰이 무거울 때 비교용)
state.look = config.look;
state.glowOn = params.has('glow') ? params.get('glow') !== '0' : settings.glow;
if (!state.fatal) {
  if (opts.sixMode) { state.style.color = state.look.six[0]; state.style.laneColors = state.look.six; }
  else state.style.colors = { ...state.look.sides };
}
// 가운데 구 (Day 53): 폰에 저장된 진행 상황대로 assets/orb 그림 (조각 2개마다·정화 10%마다 바뀜). 조각 0~1개면 그림 없이 빛만
state.orb = orbName(loadProgress(config.progress));
function orbName(p) {
  if (p.ended || (p.phase === 1 && p.pur >= 100)) return 'full';
  if (p.phase === 1) return 'pur-' + String(Math.min(90, Math.floor(p.pur / 10) * 10)).padStart(3, '0');
  return p.shards < 2 ? null : 'shard-' + String(Math.min(20, Math.floor(p.shards / 2) * 2)).padStart(2, '0');
}

if (opts.tutorial) chartUrl = opts.sixMode ? config.tutorial.six : config.tutorial.four;
else if (opts.editorTest) {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(config.editor.testKey) || 'null'); } catch (e) { /* 아래에서 오류로 보여 줌 */ }
  chartUrl = { data };
} else if (!state.fatal && !opts.demoMode) {
  try {
    const found = findChart(await loadSongs(config.songsFile), songId, chartId);
    if (!found) throw new Error(`곡 ${songId}에 채보 ${chartId}가 없음`);
    chartUrl = found.url;
    songMeta = { song: found.song.title, chart: found.chart.name, lv: found.chart.level, vol: found.song.vol ?? null };
    if (found.song.music) songMeta.music = `${found.song.folder}/${found.song.music}`; // 진짜 곡 음악 (Day 69)
    if (typeof found.song.lead === 'number') songMeta.lead = found.song.lead; // 곡 첫 소리 시각 (Day 69 보완)
  } catch (e) {
    state.fatal = `곡 목록 오류: ${e.message}`;
  }
}
// 음악 (Day 31): 에디터에서 음악을 연 채로 "게임에서 해보기"를 누르면, 폰 안에 보관한 그 음악을 채보에 맞춰 틂
//  "musicShift": 곡의 몇 초 지점이 채보 0초인지 ("지금 위치부터 해보기"). 음악을 다 풀 때까지 시작을 기다림
let music = null;
if (opts.editorTest && chartUrl?.data?.music) {
  music = new MusicTrack(audio, clock, settings.musicVolume / 100);
  music.shiftSec = Number(chartUrl.data.musicShift) || 0;
  loadEditorMusic().then((b) => (b ? decodeMusic(b) : null)).then((buf) => { music.buffer = buf; })
    .catch(() => { /* 음악 없이 진행 */ }).finally(() => { music.ready = true; });
} else if (songMeta.music && !opts.demoMode) {
  // 진짜 곡 (Day 69): 곡 폴더의 음악 파일. 다 받아서 풀 때까지 시작을 기다림 (못 받으면 음악 없이)
  music = new MusicTrack(audio, clock, settings.musicVolume / 100);
  fetch(songMeta.music).then((r) => { if (!r.ok) throw new Error(); return r.blob(); }).then(decodeMusic).then((buf) => {
    music.buffer = buf;
    // 폰마다 음악 파일을 풀 때 앞에 붙는 빈 소리 길이가 다를 수 있음 (Day 69 보완): 채보를 만든 때의 첫 소리 시각(lead)과
    //  이 폰에서 푼 첫 소리 시각의 차이만큼 음악을 옮겨서 박자를 맞춤 (±0.2초 안만)
    if (songMeta.lead != null) { const d = firstSoundSec(buf) - songMeta.lead; if (Math.abs(d) < 0.2) music.decodeShift = d; }
  })
    .catch(() => { /* 음악 없이 진행 */ }).finally(() => { music.ready = true; });
}

// 음악의 첫 소리 시각(초): 가장 큰 소리의 1%를 처음 넘는 곳 (Day 69 보완, songs.json "lead"와 같은 방법)
function firstSoundSec(buf) {
  const d = buf.getChannelData(0);
  let m = 0;
  for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > m) m = v; }
  const th = m * 0.01;
  let k = 0;
  while (k < d.length && Math.abs(d[k]) <= th) k++;
  return k / buf.sampleRate;
}

// CSS의 env(safe-area-inset-*) 값을 읽어 온다 (노치·홈 바 영역)
function readSafeArea() {
  // 틀(app.html, Day 64) 안이면 이 화면은 노치 자리를 모르므로 틀에게 물어봄
  try { if (window.parent !== window && window.parent.TB_SHELL) return window.parent.TB_SHELL.safe(); } catch (e) { /* 직접 읽기 */ }
  const cs = getComputedStyle(probe);
  const px = (v) => Math.round(parseFloat(v) || 0);
  return {
    top: px(cs.paddingTop),
    right: px(cs.paddingRight),
    bottom: px(cs.paddingBottom),
    left: px(cs.paddingLeft),
  };
}

if (state.fatal) {
  const drawError = () => { renderer.resize(); renderer.draw(state); };
  drawError();
  window.addEventListener('resize', drawError);
} else {
  const play = new ChartPlay(config, opts, clock, audio, hitSound);
  play.onStart = (startAt, now) => {
    if (!music) return;
    if (songMeta.music) music.shiftSec = (play.cutShiftSec || 0) + (music.decodeShift || 0); // 연습 모드는 구간 시작 지점부터 (Day 69)
    music.start(startAt, now);
  };
  play.judge.noFail = opts.tutorial || !!opts.practice; // 튜토리얼(Day 26)·연습 모드(Day 27)는 실패 없음
  const tutorial = opts.tutorial ? new Tutorial(config.tutorial) : null;

  function relayout() {
    renderer.resize();
    state.safe = readSafeArea();
    const W = renderer.width, H = renderer.height;
    if (!opts.sixMode && W > H) {
      // 4면인데 화면이 가로 (Day 58: 앱 가로 고정·회전 잠금 안 함): 세로 화면처럼 계산하고 눕혀 그림.
      // 세로 기준 왼쪽 면이 화면 아래 = 폰을 전원 버튼 위로 들었을 때와 같은 모습. 세로 (x, y) → 화면 (y, H − x)
      const s = state.safe;
      const vs = { top: s.left, bottom: s.right, left: s.bottom, right: s.top };
      state.layout = { ...computeLayout(H, W, vs, state.style), screenRot: true, toLocal: (X, Y) => ({ x: H - Y, y: X }) };
    } else {
      state.layout = (opts.sixMode ? computeLayout6 : computeLayout)(W, H, state.safe, state.style);
    }
    play.layout = state.layout;
  }
  relayout();
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', () => setTimeout(relayout, 200));

  // 채보 파일 읽기 (Day 4). 데모 모드에서는 읽지 않음
  if (!opts.demoMode) play.load(chartUrl);

  // 일시정지와 재개 (Day 22)
  const pause = new PauseControl(config.pause);
  function doPause() {
    if (play.status !== 'playing' || pause.active || tutorial?.showing) return;
    clock.pause();           // 게임 시각이 마지막 프레임에서 멈춤
    music?.stop();
    touch.releaseAll();      // 누르고 있던 키는 뗀 것으로 (롱노트는 끝나기 전에 다시 잡으면 이어서 인정)
    pause.open();
    // 일시정지 유리판 (Day 55): 곡·채보·지금 어디쯤인지
    const c = play.chart;
    pauseMenu.show({ song: songMeta.song || c?.title || '', chart: songMeta.chart || c?.name || '', lv: songMeta.lv, six: opts.sixMode,
      nowSec: (clock.now() - play.startAt) / 1000, lenSec: (c?.end ?? 0) / 1000 });
  }
  const pauseMenu = createPauseMenu((id) => onPauseButton(id));
  // 나가는 곳 (Day 52): 옛 메뉴 대신 새 화면. 곡 선택(select.html)은 온 곳(Vol·난이도의 방)과 이 곡·채보를 골라 둔 채로
  function selectUrl(extra = {}) {
    const q = new URLSearchParams();
    if (params.get('vol')) q.set('vol', params.get('vol')); else if (params.has('lvf')) q.set('lvf', params.get('lvf'));
    if (opts.sixMode) q.set('mode', '6');
    q.set('pick', `${songId}/${chartId}`);
    for (const [k, v] of Object.entries(extra)) q.set(k, v);
    return 'select.html?' + q;
  }
  const leaveTo = opts.editorTest ? 'editor.html' : opts.tutorial ? 'temple.html' : null;
  // 화면을 덮는 판 (Day 55): 하얗게(빛기둥 뒤) 또는 어둡게 바뀐 뒤 다른 화면으로
  const fadeEl = document.createElement('div');
  fadeEl.style.cssText = 'position:fixed;inset:0;opacity:0;pointer-events:none;transition:opacity .6s;z-index:9';
  document.body.appendChild(fadeEl);
  function fadeTo(url, color = '#fffaf0', ms = 600) {
    fadeEl.style.background = color; fadeEl.style.opacity = 1;
    setTimeout(() => { location.href = url; }, ms);
  }

  // ---------- 곡이 끝나면 (Day 55): 진행 저장 → (빛이 쌓이는 판이면) 빛기둥 → 하얗게 → 결과 화면(result.html) ----------
  //  빛이 쌓이는 판 = 1회차 클리어, 2회차 SSS (같은 곡을 다시 깨도 셈). 실패·자동·연습은 안 셈
  //  개발자 모드(?dev=1)는 확인용으로 자동 플레이 때도 빛기둥만 보여 줌 (진행 저장은 안 함)
  //  튜토리얼은 끝 안내 그대로, 에디터 해보기는 예전 결과 화면 그대로
  const newEnd = !opts.tutorial && !opts.editorTest && !opts.demoMode;
  let ending = null;
  function finishSong() {
    const res = resultText(play, config, opts);
    const rec = recordResult(res); // 이전 최고 점수와 새 기록 여부 (Day 66)
    music?.fadeOut(1.5); // 곡 음악은 결과로 넘어가며 스르륵 꺼짐 (Day 69)
    const j = play.judge;
    const p = loadProgress(config.progress);
    const out = onSongEnd(p, { songId, vol: songMeta.vol, rank: res.rank, failed: j.failed, auto: opts.autoMode, practice: !!opts.practice, tutorial: false });
    saveProgress(config.progress, p);
    let dev = false;
    try { dev = localStorage.getItem('rhythm4.dev') === '1'; } catch (e) { /* 정식 */ }
    const devBeam = dev && opts.autoMode && !j.failed && !opts.practice && !p.ended && (p.phase === 0 || res.rank === 'SSS');
    const beam = out.light || devBeam;
    const counts = Object.fromEntries(res.counts.map((c) => [c.name, c.n]));
    const c = play.chart;
    try {
      sessionStorage.setItem('tb.result', JSON.stringify({
        song: songMeta.song || c?.title || '', chart: songMeta.chart || c?.name || '', lv: songMeta.lv || c?.difficulty || 0, six: opts.sixMode,
        rank: res.rank, score: j.score, acc: Number(res.accuracy), maxCombo: j.maxCombo, total: j.total, counts, fast: j.fast, slow: j.slow,
        timing: { ...j.timingStats(), latency: clock.latencyMs, judge: clock.judgeMs, min: config.timing.minHits, tip: config.timing.tipMs }, // 내 타이밍 평균 (Day 60)
        fc: !j.failed && j.total > 0 && j.maxCombo === j.total, rec, // FULL COMBO·NEW RECORD (Day 66)
        failed: j.failed, practice: opts.practice ?? null, auto: opts.autoMode, light: out.light,
        prog: { phase: p.phase, ended: p.ended, lights: p.lights, fall: p.fall, pur: p.pur, shards: p.shards },
        retry: 'index.html' + location.search, select: selectUrl(), reselect: opts.practice ? selectUrl({ prac: `${opts.practice.from}-${opts.practice.to}` }) : null,
      }));
    } catch (e) { /* 저장 못 하면 결과 화면이 비어 보임 */ }
    if (beam) hitSound.beam(); // 빛기둥 소리: 천사 화음 (Day 62 보완 2)
    const now = performance.now();
    const wait = beam ? (opts.sixMode ? 3000 : 2300) : 400;
    setTimeout(() => fadeTo('result.html?real=1', beam ? '#fffaf0' : '#05050f', 650), wait);
    return { beamStart: beam ? now : null };
  }
  function onPauseButton(id) {
    if (id !== 'exit') pauseMenu.hide();
    if (id === 'resume') pause.startCount();
    else if (id === 'restart') { pause.close(); clock.resume(); tutorial?.reset(); play.start(clock.now()); }
    else if (id === 'exit') fadeTo(leaveTo ?? selectUrl(), '#05050f');
  }
  // 결과 화면 버튼 (Day 24): 다시 하기 = 같은 채보 처음부터, 곡 선택 = 곡 선택 화면 (Day 52: select.html)
  function onResultButton(id) {
    if (id === 'retry') play.start(clock.now());
    else if (id === 'songs') location.href = leaveTo ?? selectUrl();
    // 연습 모드 (Day 27): 메인 메뉴(Day 52: 신전), 구간 다시 고르기(같은 채보의 연습 구간 고르기를 연 곡 선택 화면)
    else if (id === 'menu') location.href = opts.editorTest ? 'editor.html' : 'temple.html';
    else if (id === 'reselect') location.href = selectUrl({ prac: `${opts.practice.from}-${opts.practice.to}` });
  }
  // 튜토리얼 안내 버튼 (Day 26): 계속 = 3·2·1 뒤 이어서, 건너뛰기·메뉴로 = 메뉴(Day 52: 신전), 다시 하기 = 처음부터
  function onGuideButton(id) {
    if (id === 'continue') { tutorial.hide(); pause.startCount(); }
    else if (id === 'retry') { tutorial.reset(); play.start(clock.now()); }
    else location.href = 'temple.html';
  }
  // 다른 앱으로 가거나 화면이 꺼지면 자동 일시정지
  document.addEventListener('visibilitychange', () => { if (document.hidden) doPause(); });
  window.addEventListener('pagehide', doPause);

  const touch = setupTouch({ canvas, state, play, clock, hitSound, audio, autoMode: opts.autoMode, pause, onPauseButton, onResultButton, tutorial, onGuideButton, onPauseHold: () => { if (pause.holdProgress() >= 1) doPause(); } });

  // 자동 플레이가 누른 키를 밝게
  const lightKey = (k) => { const key = state.layout.keys[k]; if (key) state.pressed[key.id] = 1; };

  // 최고 기록 (Day 25): 한 판이 끝나면 한 번만 저장. 자동 플레이·실패한 판은 넣지 않음
  let recorded = false;
  //  돌려주는 값 (Day 66): { prev: 이전 최고 점수(처음이면 null), isNew: 이전보다 높으면 true }. 기록 안 남는 판은 null
  function recordResult(res) {
    if (recorded) return null;
    recorded = true;
    if (opts.autoMode || opts.tutorial || opts.practice || opts.editorTest || res.failed) return null;
    const j = play.judge;
    const id = recordId(songId, chartId);
    const old = loadRecords()[id];
    saveRecord(id, { score: j.score, rank: res.rank, fullCombo: j.total > 0 && j.maxCombo === j.total });
    const prev = old ? old.score : null;
    return { prev, isNew: prev === null || j.score > prev };
  }

  // 곡 시작 카드 (Day 68): 곡이 시작되면(처음부터 다시 포함) 가운데에 곡 제목·채보 이름·난이도(연습이면 마디).
  //  첫 노트가 가운데에서 나오기 직전에 사라짐. 튜토리얼·데모는 없음. 판정·대기 시간은 그대로
  function titleCardAt(now) {
    const C = config.titleCard, c = play.chart;
    if (opts.tutorial || opts.demoMode || !c || play.status !== 'playing') return null;
    const s0 = play.startAt - config.chartLeadMs;
    const first = c.notes.length ? play.startAt + c.notes[0].time - opts.travelMs : play.startAt;
    const end = s0 + Math.max(C.minMs, Math.min(C.maxMs, first - s0));
    if (now < s0 || now >= end) return null;
    const a = Math.min(1, (now - s0) / C.inMs, (end - now) / C.outMs);
    const name = songMeta.chart || c.name || '';
    const lv = songMeta.lv || c.difficulty || 0;
    const sub = `${opts.sixMode ? '6키' : '4면'}${name ? ' · ' + name : ''}` + (opts.practice ? ` · 연습 ${opts.practice.from}~${opts.practice.to}마디` : lv ? ` · Lv.${(lv / 10).toFixed(1)}` : '');
    return { title: songMeta.song || c.title || '', sub, a: Math.max(0, a) };
  }

  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000;
    last = now;
    // 화면이 한동안 멈췄다 돌아오면(백그라운드 등) 자동 일시정지. 시계는 멈추기 직전 프레임 시각에서 멈춘다 (Day 22)
    if (dt * 1000 > config.pause.gapMs) doPause();
    // 길게 누르기가 다 차면 일시정지, 3·2·1이 끝나면 이어하기
    if (pause.hold && pause.holdProgress() >= 1) doPause();
    if (pause.mode === 'count' && pause.countLeft() === 0) { pause.close(); clock.resume(); music?.resume(clock.now()); }
    state.pulse = Math.max(0, state.pulse - dt * 2);
    for (const k of Object.keys(state.pressed)) {
      state.pressed[k] = Math.max(0, state.pressed[k] - dt * 4);
    }
    // 누르고 있는 키는 뗄 때까지 계속 밝게 (뗀 뒤에는 위처럼 서서히 꺼짐)
    for (const id of touch.heldKeys()) state.pressed[id] = 1;
    // 자동 플레이가 롱노트를 누르고 있는 동안에도 키를 밝게
    if (opts.autoMode) for (const n of play.notes) if (n.hold === 'holding') lightKey(n.key);
    const t = clock.now();
    // 자동 시작 (Day 22): 채보를 읽고 소리가 켜져 있으면 바로 시작 → chartLeadMs(2초) 뒤부터 노트.
    // 주소로 바로 연 경우처럼 소리가 아직 잠겨 있으면 화면을 한 번 누르면(소리 켜짐) 시작
    if (play.status === 'ready' && audio.ready && !opts.demoMode && (!music || music.ready)) play.start(t);
    if (!pause.active) play.update(t, lightKey);
    // 튜토리얼 (Day 26): 안내 박자의 노트가 반쯤 오면 멈추고 안내 (자동 플레이는 멈추지 않음). 끝나면 마무리 안내
    if (tutorial) {
      if (play.status === 'playing' && !pause.active && !opts.autoMode && tutorial.due(play.chart.guides, play.startAt, t, opts.travelMs)) {
        clock.pause();
        touch.releaseAll();
      }
      if (play.status === 'done') tutorial.showEnd(play.chart.endText);
      state.guide = tutorial.showing ? { ...tutorial.showing, buttons: tutorial.buttons(uiLayout(state.layout)) } : null;
    }
    updateView(state, play, t, config, opts);
    state.titleCard = titleCardAt(t);
    state.audioState = audio.state;
    state.fps = Math.round((state.fps ?? 60) * 0.95 + (dt > 0 ? 1 / dt : 60) * 0.05); // 버벅임 확인용 (Day 20)
    state.message = statusText(play, opts, audio.ready);
    // 정식(개발자 모드 아님, Day 65): 아래 작은 글씨는 꼭 필요할 때만 (채보 오류, 불러오는 중, 소리가 잠겨 있을 때)
    state.notice = play.status === 'error' || play.status === 'loading' ? state.message : play.status === 'ready' && music && !music.ready ? '곡 불러오는 중…' : play.status === 'ready' && !audio.ready ? '화면을 누르면 시작해요' : '';
    state.pause = { mode: pause.mode, count: pause.mode === 'count' ? pause.countLeft() : 0, countLeftMs: pause.mode === 'count' ? config.pause.countdownSec * 1000 - (performance.now() - pause.countStart) : 0, buttons: pause.mode === 'menu' ? pause.buttons(state.layout) : null };
    const padLayout = state.vp && !state.layout.six ? { ...state.layout, center: { ...state.layout.center, x: state.vp.x, y: state.vp.y } } : state.layout; // 원근 변화(Day 39)
    state.pauseTarget = play.status === 'playing' && !pause.active ? { ...pause.target(padLayout), p: pause.holdProgress() } : null;
    // 끝나면 결과 화면 (Day 24): 랭크·점수·판정별 개수·버튼
    if (newEnd && play.status === 'done') {
      ending ??= finishSong();
      state.beamAt = ending.beamStart != null ? (performance.now() - ending.beamStart) / 1000 : null;
    } else { ending = null; state.beamAt = null; }
    state.result = play.status === 'done' && !tutorial && !newEnd ? resultText(play, config, opts) : null;
    state.resultButtons = state.result ? resultButtons(uiLayout(state.layout), opts.practice ? PRACTICE_ITEMS : RESULT_ITEMS) : null;
    if (state.result) recordResult(state.result); else if (play.status === 'playing') recorded = false;
    renderer.draw(state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
