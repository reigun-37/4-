// 진입점. 게임 상태(로직)와 렌더러(그리기)를 연결만 한다.

import { VERSION } from './config.js';
import { AudioEngine } from './audio/audio.js';
import { Canvas2DRenderer } from './render/canvas2d.js';

const canvas = document.getElementById('game');
const renderer = new Canvas2DRenderer(canvas);
const audio = new AudioEngine();

// 게임 상태: 그리기 코드와 분리해서 보관
const state = {
  version: VERSION,
  message: '화면을 터치하면 소리가 나요',
  taps: 0,
  pulse: 0,
};

// 화면 반응은 누르는 순간(pointerdown)에 바로
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  state.taps += 1;
  state.pulse = 1;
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
  state.message = '소리가 들리면 준비 완료!';
}

window.addEventListener('resize', () => renderer.resize());

let last = performance.now();
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  state.pulse = Math.max(0, state.pulse - dt * 2);
  state.audioState = audio.state;
  renderer.draw(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
