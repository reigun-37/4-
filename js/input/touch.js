// 터치 입력 (Day 9에 main.js에서 분리). 손가락 → 키 찾기, 누름·뗌을 채보 진행(ChartPlay)에 알린다.
//
// 지금 누르고 있는 손가락 (Day 6): 손가락 번호(pointerId) → 처음 누른 키 id.
// 손가락마다 따로 기억하므로 여러 손가락을 동시에 눌러도 각각 판정된다.
// 누른 채 옆 키로 미끄러져도 처음 키만 눌린 것으로 본다 (손가락 이동은 무시. 슬라이드 노트 없음).
// 키 칸은 서로 겹치지 않아서, 경계를 눌러도 손가락 중심점이 들어간 키 하나만 눌린다.

import { hitKey } from '../game/layout.js';

// deps: { canvas, state(layout·pressed·pulse), play, clock, hitSound, audio, autoMode }
// 돌려주는 값: { heldKeys() } 지금 누르고 있는 키 id 목록 (키 불빛 유지용)
export function setupTouch({ canvas, state, play, clock, hitSound, audio, autoMode }) {
  const held = new Map();

  // 터치 위치를 배치 좌표로. 가로 6키 모드(Day 12)는 그림을 눕혀 그리므로 좌표도 돌린다
  function localPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    return state.layout.toLocal ? state.layout.toLocal(x, y) : { x, y };
  }

  // 손을 떼면 롱노트 판정 (Day 8). 같은 키를 다른 손가락이 아직 누르고 있으면 뗀 것으로 보지 않음
  function releasePointer(pointerId) {
    const id = held.get(pointerId);
    held.delete(pointerId);
    if (id === undefined || autoMode) return;
    if ([...held.values()].includes(id)) return;
    const k = state.layout.keys.findIndex((key) => key.id === id);
    if (k >= 0) play.release(k, clock.now());
  }
  const release = (e) => releasePointer(e.pointerId);
  const releaseAll = () => { for (const p of [...held.keys()]) releasePointer(p); };
  window.addEventListener('pointerup', release);
  // 롱노트를 누른 채 손가락이 그 키 밖으로 미끄러지면 뗀 것으로 본다 (Day 8).
  // 롱노트를 누르고 있지 않을 때는 예전처럼 미끄러짐을 무시한다 (Day 6).
  window.addEventListener('pointermove', (e) => {
    const id = held.get(e.pointerId);
    if (id === undefined || autoMode) return;
    const k = state.layout.keys.findIndex((key) => key.id === id);
    if (!play.isHolding(k)) return;
    const p = localPoint(e);
    const hit = hitKey(state.layout, p.x, p.y);
    if (!hit || hit.id !== id) releasePointer(e.pointerId);
  });
  window.addEventListener('pointercancel', release);
  // 다른 앱으로 나가거나 화면이 가려지면 누르고 있던 것을 모두 뗀 것으로
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

  // 터치 보호 (Day 6): 길게 누르기 메뉴, 글자 선택, 두 손가락 확대(아이폰) 막기. 스크롤·확대 기본 차단은 css/style.css
  for (const type of ['contextmenu', 'selectstart', 'gesturestart', 'gesturechange', 'dblclick']) {
    document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  }

  // 화면 반응은 누르는 순간(pointerdown)에 바로
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = localPoint(e);
    const hit = hitKey(state.layout, p.x, p.y);
    if (hit) {
      state.pressed[hit.id] = 1;
      held.set(e.pointerId, hit.id);
      if (autoMode) { hitSound.tap(); return; } // 자동 플레이 중에는 손으로 누른 키는 판정하지 않음
      play.press(state.layout.keys.indexOf(hit), clock.now());
    } else {
      // 가운데 원(손가락 크기만큼 여유)을 누를 때만 데모 멈춤/다시 시작, 채보 시작/멈춤
      const c = state.layout.center;
      const { x, y } = p;
      if (Math.hypot(x - c.x, y - c.y) > Math.max(c.r * 1.5, 36)) { hitSound.tap(); return; }
      state.pulse = 1;
      play.centerPressed(clock.now());
    }
    hitSound.tap();
  });

  // iPhone Safari는 손을 뗄 때(touchend)만 소리 잠금 해제를 허용하는 경우가 있어 한 번 더 시도
  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    if (!audio.ready) hitSound.tap();
  }, { passive: false });

  return { heldKeys: () => held.values() };
}
