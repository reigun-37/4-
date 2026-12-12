// 진입점. 게임 상태(로직)와 렌더러(그리기)를 연결만 한다.

import { VERSION, config, layoutConfig } from './config.js';
import { AudioEngine } from './audio/audio.js';
import { Canvas2DRenderer } from './render/canvas2d.js';
import { computeLayout, hitKey } from './game/layout.js';
import { TestNoteSpawner } from './game/testNotes.js';

const canvas = document.getElementById('game');
const probe = document.getElementById('safe-probe');
const renderer = new Canvas2DRenderer(canvas);
const audio = new AudioEngine();

// 게임 상태: 그리기 코드와 분리해서 보관
const state = {
  version: VERSION,
  message: '판정선 바깥쪽을 눌러 보세요',
  pulse: 0,
  pressed: {},          // 키 id → 눌림 밝기(0~1)
  safe: { top: 0, right: 0, bottom: 0, left: 0 },
  layout: null,
  style: layoutConfig,
  notes: [],            // [임시 테스트] { key(layout.keys 번호), t(0~1), fade }
  perspectiveDepth: config.perspectiveDepth,
  // [비교 테스트] 레인 구분 방법: 주소 끝 ?lane=1~4 (0 = 없음)
  //  1 바닥 줄무늬, 2 판정선 눈금, 3 노트 레인 빛, 4 레인 색 번갈아
  laneAid: Number(new URLSearchParams(location.search).get('lane')) || 0,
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

// [임시 테스트] 노트 생성기
const spawner = new TestNoteSpawner(
  { travelMs: config.noteTravelMs, ...config.testNote },
  state.layout.keys.length,
);
window.addEventListener('orientationchange', () => setTimeout(relayout, 200));

// 화면 반응은 누르는 순간(pointerdown)에 바로
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const hit = hitKey(state.layout, e.clientX - rect.left, e.clientY - rect.top);
  if (hit) {
    state.pressed[hit.id] = 1;
  } else {
    state.pulse = 1;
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
  if (audio.ready) {
    audio.beep();
  } else {
    p.then(() => audio.beep()).catch(() => {});
  }
}

let last = performance.now();
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  state.pulse = Math.max(0, state.pulse - dt * 2);
  for (const k of Object.keys(state.pressed)) {
    state.pressed[k] = Math.max(0, state.pressed[k] - dt * 4);
  }
  state.notes = spawner.update(now);
  state.audioState = audio.state;
  renderer.draw(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
