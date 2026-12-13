// 설정 저장·읽기 (Day 20, 임시). 이 폰(브라우저)에 저장된다. 설정 화면은 메뉴(js/menu.js) 안에 있다.
// Day 23 설정 화면에서 더 깔끔하게 다시 만든다. 지연 보정값은 따로 js/game/latency.js에 저장.
//  - theme: 'a' | 'b' | 'd' (data/themes.json)
//  - glow: 빛 번짐 켜기
//  - travelMs: 노트 도달 시간 (500~1500, 100 단위)

import { config } from './config.js';

const KEY = 'rhythm4.settings';
export const DEFAULTS = { theme: 'a', glow: true, travelMs: config.noteTravelMs };

export function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch (e) {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 저장 못 하면 이번만 */ }
}
