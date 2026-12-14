// 설정 저장·읽기 (Day 20, 임시). 이 폰(브라우저)에 저장된다. 설정 화면은 settings.html (Day 52, 옛 메뉴 js/menu.js는 없앰).
// Day 23 설정 화면에서 더 깔끔하게 다시 만든다. 지연 보정값은 따로 js/game/latency.js에 저장.
//  - glow: 빛 번짐 켜기
//  - speed: 노트 속도 (Day 23, 숫자식. 기본 5.0, 0.1~15.0, 0.01 단위(Day 50, 처음엔 0.1 단위). 도달 시간 = 3500 ÷ 속도 ms)
//  - musicVolume, sfxVolume: 음악·효과음 크기 0~100 (Day 23, %. 음악은 곡이 들어오면 적용)
//  - laneStripes, laneLights: 레인 구분 보조 (Day 23, 바닥 줄무늬·노트 레인 빛, 기본 꺼짐. 4면에 적용)
//  - timingBar: 타이밍 막대 (Day 60, 판정 글자 아래 친 타이밍 표시, 기본 꺼짐)
//  - sparks: 빛 조각 (Day 67, Perfect·Great로 맞히면 판정선에서 금빛 조각이 튐, 기본 켜짐)

import { config } from './config.js';

const KEY = 'rhythm4.settings';
export const DEFAULTS = {
  glow: true, speed: config.speed.default,
  musicVolume: 100, sfxVolume: 100,
  laneStripes: config.laneStripes, laneLights: config.laneLights,
  timingBar: false, // 타이밍 막대 (Day 60, 기본 꺼짐)
  sparks: true, // 빛 조각 (Day 67, 기본 켜짐)
};

// 노트 속도 → 도달 시간 (ms)
export function speedToTravelMs(speed) {
  return Math.round(config.speed.travelPerSpeed / speed);
}

export function loadSettings() {
  try {
    const s = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    delete s.travelMs; // Day 20~22에 저장한 도달 시간은 숫자식 속도(Day 23)로 바뀌어 안 씀
    delete s.theme; // 테마는 Day 53에 없앰
    return s;
  } catch (e) {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 저장 못 하면 이번만 */ }
}
