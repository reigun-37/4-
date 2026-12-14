// 터치 입력 (Day 9에 main.js에서 분리). 손가락 → 키 찾기, 누름·뗌을 채보 진행(ChartPlay)에 알린다.
//
// 지금 누르고 있는 손가락 (Day 6): 손가락 번호(pointerId) → 처음 누른 키 id.
// 손가락마다 따로 기억하므로 여러 손가락을 동시에 눌러도 각각 판정된다.
// 누른 채 옆 키로 미끄러져도 처음 키만 눌린 것으로 본다 (손가락 이동은 무시. 슬라이드 노트 없음).
// 키 칸은 서로 겹치지 않아서, 경계를 눌러도 손가락 중심점이 들어간 키 하나만 눌린다.

import { hitResultButton } from '../game/result.js';
import { hitKey, landView, uiLayout } from '../game/layout.js';

// deps: { canvas, state(layout·pressed·pulse), play, clock, hitSound, audio, autoMode, pause, onPauseButton }
//  pause: 일시정지 상태 (js/game/pause.js), onPauseButton(id): 일시정지 화면 버튼을 눌렀을 때 (Day 22)
//  onResultButton(id): 결과 화면 버튼을 눌렀을 때 (Day 24)
// 돌려주는 값: { heldKeys() 지금 누르고 있는 키 id 목록 (키 불빛 유지용), releaseAll() 모두 뗀 것으로 }
//  tutorial, onGuideButton(id): 튜토리얼 안내가 떠 있을 때 그 버튼만 받음 (Day 26)
export function setupTouch({ canvas, state, play, clock, hitSound, audio, autoMode, pause, onPauseButton, onResultButton, onPauseHold, tutorial, onGuideButton }) {
  const held = new Map();

  // 터치 위치를 배치 좌표로. 가로 6키 모드(Day 12)는 그림을 눕혀 그리므로 좌표도 돌린다
  function localPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    return state.layout.toLocal ? state.layout.toLocal(x, y) : { x, y };
  }

  // 손을 떼면 롱노트 판정 (Day 8). 같은 키를 다른 손가락이 아직 누르고 있으면 뗀 것으로 보지 않음
  function releasePointer(pointerId, e) {
    const id = held.get(pointerId);
    held.delete(pointerId);
    if (id === undefined || autoMode) return;
    if ([...held.values()].includes(id)) return;
    const k = state.layout.keys.findIndex((key) => key.id === id);
    if (k >= 0) play.release(k, clock.eventNow(e)); // 뗀 순간 (Day 59)
  }
  const release = (e) => { pause.endHold(e.pointerId); releasePointer(e.pointerId, e); };
  const releaseAll = () => { for (const p of [...held.keys()]) releasePointer(p); };
  window.addEventListener('pointerup', release);
  // 롱노트를 누른 채 손가락이 그 키 밖으로 미끄러지면 뗀 것으로 본다 (Day 8).
  // 롱노트를 누르고 있지 않을 때는 예전처럼 미끄러짐을 무시한다 (Day 6).
  window.addEventListener('pointermove', (e) => {
    // 일시정지 버튼을 누른 채 밖으로 미끄러지면 취소 (Day 22)
    if (pause.hold?.pointerId === e.pointerId) {
      const p = localPoint(e);
      if (!pause.isOnTarget(state.layout, p.x, p.y)) pause.endHold(e.pointerId);
      return;
    }
    const id = held.get(e.pointerId);
    if (id === undefined || autoMode) return;
    const k = state.layout.keys.findIndex((key) => key.id === id);
    if (!play.isHolding(k)) return;
    const p = localPoint(e);
    const hit = hitKey(state.swapLayout ?? state.layout, p.x, p.y); // 레인 교환(Day 40) 중이면 옮겨진 칸
    if (!hit || hit.id !== id) releasePointer(e.pointerId, e);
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
    // 튜토리얼 안내 중 (Day 26): 안내 버튼만 받음
    // 4면 세로 화면이면 안내·결과 버튼은 눕힌 좌표로 (Day 57)
    const land = landView(state.layout);
    const q = land ? land.toLocal(p.x, p.y) : p;
    if (tutorial?.showing) {
      const b = tutorial.hitButton(uiLayout(state.layout), q.x, q.y);
      if (b) { audio.unlock().catch(() => {}); hitSound.tap(); onGuideButton(b.id); }
      return;
    }
    // 일시정지 중 (Day 22): 일시정지 화면 버튼만 받음. 3·2·1 세는 동안은 아무것도 안 받음
    if (pause.active) {
      if (pause.mode === 'menu') {
        const b = pause.hitButton(state.layout, p.x, p.y);
        if (b) { audio.unlock().catch(() => {}); onPauseButton(b.id); }
      }
      return;
    }
    // 결과 화면 (Day 24): 버튼만 받음
    if (play.status === 'done' && !play.opts.demoMode) {
      const b = hitResultButton(state.resultButtons, q.x, q.y);
      if (b) { audio.unlock().catch(() => {}); hitSound.tap(); onResultButton(b.id); }
      return;
    }
    // 플레이 중 일시정지 자리(4면 가운데 원, 6키 모서리 버튼)를 누르면 길게 누르기 시작 (Day 22)
    // 원근 변화(Day 39)로 가운데 원이 옮겨져 있으면 옮겨진 자리를 누름
    const padLayout = state.vp && !state.layout.six ? { ...state.layout, center: { ...state.layout.center, x: state.vp.x, y: state.vp.y } } : state.layout;
    if (play.status === 'playing' && pause.isOnTarget(padLayout, p.x, p.y)) {
      pause.startHold(e.pointerId);
      state.pulse = 1;
      onPauseHold(); // 바로 멈추는 설정이면 여기서 멈춤 (Day 22 보완)
      return;
    }
    const hit = hitKey(state.swapLayout ?? state.layout, p.x, p.y); // 레인 교환(Day 40) 중이면 옮겨진 칸
    if (hit) {
      state.pressed[hit.id] = 1;
      held.set(e.pointerId, hit.id);
      if (autoMode) { hitSound.tap(); return; } // 자동 플레이 중에는 손으로 누른 키는 판정하지 않음
      play.press(state.layout.keys.indexOf(hit), clock.eventNow(e)); // 손가락이 닿은 순간 (Day 59)
    } else {
      // 가운데 원(손가락 크기만큼 여유)을 누를 때만 데모 멈춤/다시 시작, 채보가 끝난 뒤 다시 시작
      const c = padLayout.center;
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

  return { heldKeys: () => held.values(), releaseAll };
}
