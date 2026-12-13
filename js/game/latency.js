// 소리 지연 보정값 저장·읽기 (Day 17). 값은 이 폰(브라우저)에 저장되어 다음에 열어도 남는다.
// 설정 화면(Day 23)이 생기면 거기서도 이 함수들을 쓴다.

import { config } from '../config.js';

const KEY = 'rhythm4.latencyMs';

// ±rangeMs 안, stepMs 단위로 맞춤
export function clampLatency(ms) {
  const { rangeMs, stepMs } = config.latency;
  const v = Math.round((Number(ms) || 0) / stepMs) * stepMs;
  return Math.max(-rangeMs, Math.min(rangeMs, v)) || 0;
}

export function loadLatency() {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? config.audioOffsetMs : clampLatency(v);
  } catch (e) {
    return config.audioOffsetMs;
  }
}

export function saveLatency(ms) {
  const v = clampLatency(ms);
  try { localStorage.setItem(KEY, String(v)); } catch (e) { /* 저장 못 하면 이번만 적용 */ }
  return v;
}
