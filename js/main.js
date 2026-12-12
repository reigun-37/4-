// 진입점. 게임 상태(로직)와 렌더러(그리기)를 연결만 한다.

import { VERSION, config, layoutConfig } from './config.js';
import { AudioEngine } from './audio/audio.js';
import { Canvas2DRenderer } from './render/canvas2d.js';
import { computeLayout, hitKey } from './game/layout.js';
import { ScrollMap } from './game/scrollmap.js';
import { GameClock } from './game/clock.js';
import { DemoSpawner } from './game/demo.js';
import { Judge } from './game/judge.js';
import { loadChart, chartKey } from './chart/chart.js';
import { AutoPlayer } from './game/autoplay.js';

const canvas = document.getElementById('game');
const probe = document.getElementById('safe-probe');
const renderer = new Canvas2DRenderer(canvas);
const audio = new AudioEngine();
const clock = new GameClock(audio);

// 노트 도달 시간: 주소에 ?travel=500 처럼 붙이면 그 값(500~1500)으로 시험
const travelParam = Number(new URLSearchParams(location.search).get('travel'));
const travelMs = travelParam >= 500 && travelParam <= 1500 ? travelParam : config.noteTravelMs;

// 채보 (Day 4). 주소 뒤 ?demo=1 이면 예전 무작위 데모 모드
const params = new URLSearchParams(location.search);
const chartUrl = config.testChart;
const demoMode = params.get('demo') === '1';
// 자동 플레이 (Day 5): 주소 뒤 ?auto=1 이면 컴퓨터가 정확한 시각에 대신 친다
const autoMode = !demoMode && params.get('auto') === '1';
const bot = new AutoPlayer(config.autoplay);

// 게임 로직 쪽 노트 목록 (판정 시각만 가짐). 화면 위치는 매 프레임 스크롤 맵으로 계산한다.
const game = {
  notes: [],                  // { key, time, judged(판정 이름, 없으면 아직) }
  judge: new Judge(config),   // 판정·콤보·점수
  flashes: [],                // 맞힌 노트 번쩍임 { key, at }
  scroll: new ScrollMap(),    // 지금은 배속 1 하나. Day 37에 변속·정지 구간이 들어온다
  demo: new DemoSpawner(config.demo),
  demoOn: demoMode,
  chart: null,                // 읽은 채보 (loadChart 결과)
  chartError: '',             // 채보 파일 문제 (화면에 보여 줌)
  play: 'loading',            // 채보 진행: loading | ready | playing | done | error
  startAt: 0,                 // 채보 0초가 되는 게임 시각 (ms)
};

// 채보 파일 읽기. 면·레인 번호가 화면 배치와 맞는지도 미리 확인한다.
if (!demoMode) {
  loadChart(chartUrl).then((chart) => {
    for (const [i, n] of chart.notes.entries()) {
      try { chartKey(state.layout, n.side, n.lane); } catch (e) { throw new Error(`${i + 1}번째 노트(시간순): ${e.message}`); }
    }
    game.chart = chart;
    game.play = 'ready';
  }).catch((e) => {
    game.chartError = e.message;
    game.play = 'error';
  });
}

// 채보 시작: 지금부터 config.chartLeadMs 뒤가 채보의 0초
function startChart(now) {
  const c = game.chart;
  game.startAt = now + config.chartLeadMs;
  game.notes = c.notes.map((n) => ({ key: chartKey(state.layout, n.side, n.lane), time: game.startAt + n.time }));
  game.judge.reset();
  game.judge.setTotal(game.notes.length);
  game.flashes = [];
  game.play = 'playing';
}

function stopChart() {
  game.notes = [];
  game.play = 'ready';
}

// 게임 상태: 그리기 코드와 분리해서 보관
const state = {
  version: VERSION,
  message: '',
  pulse: 0,
  pressed: {},          // 키 id → 눌림 밝기(0~1)
  safe: { top: 0, right: 0, bottom: 0, left: 0 },
  layout: null,
  style: layoutConfig,
  notes: [],            // 그릴 노트 { key(layout.keys 번호), t(0=중앙, 1=판정선), fade }
  flashes: [],          // 판정선 번쩍임 { key, a(0~1) }
  hud: null,            // 가운데 글자 { judge, timing, alpha, combo, score }
  perspectiveDepth: config.perspectiveDepth,
  laneStripes: config.laneStripes,
  laneLights: config.laneLights,
  noteThickness: config.noteThickness,
};


// CSS의 env(safe-area-inset-*) 값을 읽어 온다 (노치·홈 바 영역)
function readSafeArea() {
  const cs = getComputedStyle(probe);
  const px = (v) => Math.round(parseFloat(v) || 0);
  return {
    top: px(cs.paddingTop),
    right: px(cs.paddingRight),
    bottom: px(cs.paddingBottom),
    left: px(cs.paddingLeft),
  };
}

function relayout() {
  renderer.resize();
  state.safe = readSafeArea();
  state.layout = computeLayout(renderer.width, renderer.height, state.safe, layoutConfig);
}
relayout();
window.addEventListener('resize', relayout);

window.addEventListener('orientationchange', () => setTimeout(relayout, 200));

// 지금 누르고 있는 손가락 (Day 6): 손가락 번호(pointerId) → 처음 누른 키 id.
// 손가락마다 따로 기억하므로 여러 손가락을 동시에 눌러도 각각 판정된다.
// 누른 채 옆 키로 미끄러져도 처음 키만 눌린 것으로 본다 (손가락 이동은 무시. 슬라이드 노트 없음).
// 키 칸은 서로 겹치지 않아서, 경계를 눌러도 손가락 중심점이 들어간 키 하나만 눌린다.
const held = new Map();
function release(e) { held.delete(e.pointerId); }
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
// 다른 앱으로 나가거나 화면이 가려지면 누르고 있던 것을 모두 뗀 것으로
window.addEventListener('blur', () => held.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) held.clear(); });

// 터치 보호 (Day 6): 길게 누르기 메뉴, 글자 선택, 두 손가락 확대(아이폰) 막기. 스크롤·확대 기본 차단은 css/style.css
for (const type of ['contextmenu', 'selectstart', 'gesturestart', 'gesturechange', 'dblclick']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

// 화면 반응은 누르는 순간(pointerdown)에 바로
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const hit = hitKey(state.layout, e.clientX - rect.left, e.clientY - rect.top);
  if (hit) {
    state.pressed[hit.id] = 1;
    held.set(e.pointerId, hit.id);
    if (autoMode) { tryBeep(); return; } // 자동 플레이 중에는 손으로 누른 키는 판정하지 않음
    const now = clock.now();
    const note = game.judge.press(game.notes, state.layout.keys.indexOf(hit), now);
    if (note) game.flashes.push({ key: note.key, at: now });
  } else {
    // 가운데 원(손가락 크기만큼 여유)을 누를 때만 데모 멈춤/다시 시작
    const c = state.layout.center;
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (Math.hypot(x - c.x, y - c.y) > Math.max(c.r * 1.5, 36)) { tryBeep(); return; }
    state.pulse = 1;
    if (demoMode) {
      // (이미 나온 노트는 끝까지 날아가고, 새 노트만 멈춤)
      game.demoOn = !game.demoOn;
      game.demo.reset();
    } else if (game.play === 'ready' || game.play === 'done') {
      startChart(clock.now());
    } else if (game.play === 'playing') {
      stopChart();
    }
  }
  tryBeep();
});

// iPhone Safari는 손을 뗄 때(touchend)만 소리 잠금 해제를 허용하는 경우가 있어 한 번 더 시도
canvas.addEventListener('touchend', (e) => {
  e.preventDefault();
  if (!audio.ready) tryBeep();
}, { passive: false });

function tryBeep() {
  const p = audio.unlock();
  // 키 반응음: 판정과 상관없이 같은 소리 (config.hitSound에서 바꿈)
  const { freq, durationSec, volume } = config.hitSound;
  const play = () => audio.beep(freq, durationSec, null, volume);
  if (audio.ready) {
    play();
  } else {
    p.then(play).catch(() => {});
  }
}

// 자동 플레이 타격음: 노트 시각에 맞춰 오디오에 예약 (손으로 칠 때와 같은 소리)
function scheduleHitSound(n) {
  const { freq, durationSec, volume } = config.hitSound;
  audio.beep(freq, durationSec, clock.toAudioTime(n.time), volume);
}

// 노트 만들기·지우기, 그리고 화면용 진행도(t) 계산
function updateNotes(now) {
  if (game.demoOn && state.layout) {
    for (const n of game.demo.update(now, travelMs + 300, state.layout.keys.length)) {
      game.notes.push(n);
      // 노트가 판정선에 닿는 순간 소리 (타이밍 느낌 확인용)
      const at = clock.toAudioTime(n.time + config.audioOffsetMs);
      if (config.demo.hitSound && at !== null) audio.beep(660, 0.05, at, 0.12);
    }
  }
  // 자동 플레이: 노트 시각에 맞춰 대신 누름 (판정은 노트 시각 그대로 → 늦음 0ms)
  if (autoMode && game.play === 'playing') {
    bot.update(game.notes, now, scheduleHitSound, (n) => {
      const key = state.layout.keys[n.key];
      if (key) state.pressed[key.id] = 1;
      const hit = game.judge.press(game.notes, n.key, n.time);
      if (hit) game.flashes.push({ key: hit.key, at: n.time });
    });
  }
  // 판정 범위를 지난 노트는 Miss
  game.judge.update(game.notes, now);
  // 채보 끝: 마지막 노트가 지나고 1초 뒤
  if (game.play === 'playing' && now > game.startAt + game.chart.end + 1000) game.play = 'done';
  // 맞힌 노트는 바로 지우고, 놓친 노트는 판정선을 지나 notePassMs 동안 흐려지다 지움
  game.notes = game.notes.filter((n) => !n.judged || (n.judged === 'Miss' && n.time + config.notePassMs > now));
  game.flashes = game.flashes.filter((f) => now - f.at < config.hitFlashMs);
  state.flashes = game.flashes.map((f) => ({ key: f.key, a: 1 - (now - f.at) / config.hitFlashMs }));

  const sNow = game.scroll.pos(now);
  state.notes = [];
  for (const n of game.notes) {
    // 남은 스크롤 거리 / 도달 시간 → 0(중앙) ~ 1(판정선), 판정선을 지나면 1보다 큼
    const t = 1 - (game.scroll.pos(n.time) - sNow) / travelMs;
    if (t < 0) continue; // 아직 생성 전
    const over = (now - n.time) / config.notePassMs;
    const fade = over > 0 ? Math.max(0, 1 - over) * 0.6 : Math.min(1, t * 8);
    state.notes.push({ key: n.key, t, fade });
  }
  // 먼(작은) 노트부터 그려서 가까운 노트가 위에 오게
  state.notes.sort((a, b) => a.t - b.t);

  // 가운데 글자: 판정(잠깐 보였다 사라짐), 빠름·느림, 콤보, 점수
  const j = game.judge;
  const age = j.last ? now - j.last.at : Infinity;
  state.hud = {
    judge: age < config.judgeTextMs ? j.last.name : null,
    timing: age < config.judgeTextMs ? j.last.timing : null,
    alpha: age < config.judgeTextMs ? 1 - Math.max(0, age - config.judgeTextMs * 0.5) / (config.judgeTextMs * 0.5) : 0,
    pop: Math.max(0, 1 - age / 120),   // 판정 직후 살짝 커졌다 돌아옴
    combo: j.combo,
    score: j.score,
  };
}

// 화면 아래 안내 글자
function statusText() {
  if (demoMode) {
    return (game.demoOn ? '데모 중 · 가운데 누르면 멈춤' : '데모 멈춤 · 가운데 누르면 시작') + ` · ${travelMs / 1000}초`;
  }
  const c = game.chart;
  const name = c ? `${c.name} · 난이도 ${c.difficulty}` : '';
  const auto = autoMode ? '자동 플레이 · ' : '';
  switch (game.play) {
    case 'loading': return '채보 불러오는 중…';
    case 'error': return `채보 오류: ${game.chartError}`;
    case 'ready': return `${auto}${name} · 가운데 누르면 시작`;
    case 'playing': return `${auto}${name} · 가운데 누르면 멈춤`;
    case 'done': {
      const j = game.judge;
      return `${auto}끝! 최대 콤보 ${j.maxCombo} · 가운데 누르면 다시`;
    }
  }
  return '';
}

// 채보가 끝났을 때 가운데 위쪽에 띄우는 결과 (Day 5)
function resultText() {
  const j = game.judge;
  const names = [...config.judge.map((w) => w.name), config.miss.name];
  const allPerfect = j.total > 0 && (j.counts.Perfect || 0) === j.total;
  return {
    title: allPerfect ? 'ALL PERFECT' : 'RESULT',
    good: allPerfect,
    line: names.map((n) => `${n} ${j.counts[n] || 0}`).join(' · '),
    detail: `점수 ${j.score.toLocaleString()} · 최대 콤보 ${j.maxCombo}/${j.total} · 빠름 ${j.fast} · 느림 ${j.slow}`,
  };
}

let last = performance.now();
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  state.pulse = Math.max(0, state.pulse - dt * 2);
  for (const k of Object.keys(state.pressed)) {
    state.pressed[k] = Math.max(0, state.pressed[k] - dt * 4);
  }
  // 누르고 있는 키는 뗄 때까지 계속 밝게 (뗀 뒤에는 위처럼 서서히 꺼짐)
  for (const id of held.values()) state.pressed[id] = 1;
  updateNotes(clock.now());
  state.audioState = audio.state;
  state.message = statusText();
  state.result = autoMode && game.play === 'done' ? resultText() : null; // 결과는 자동 플레이에서만 (일반 플레이 화면은 그대로)
  renderer.draw(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
