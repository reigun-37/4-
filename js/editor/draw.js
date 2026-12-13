// 에디터 타임라인 그리기 (Day 29). 그리기만 담당한다.
// 시간은 아래→위로 흐른다 (위쪽이 앞으로 나올 부분). 재생 위치 줄은 아래에서 playheadAt 높이에 고정.
// 가운데: 파형. 가로줄: 박자선(연하게)·마디선(진하게, 마디 번호). 주황 줄: BPM 바뀌는 점.

import { peakBetween } from './wave.js';

export function drawTimeline(cv, st) {
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#0b0d14';
  g.fillRect(0, 0, w, h);

  const { pos, zoom, tempo, wave, duration, playheadAt, beatsPerBar } = st;
  const py = h * (1 - playheadAt);
  const yOf = (t) => py - (t - pos) * zoom;
  const tTop = pos + py / zoom;
  const tBot = pos - (h - py) / zoom;

  // 곡 범위 밖은 어둡게
  const y0 = yOf(0), yEnd = yOf(duration);
  g.fillStyle = '#05060a';
  if (y0 < h) g.fillRect(0, y0, w, h - y0);
  if (duration > 0 && yEnd > 0) g.fillRect(0, 0, w, yEnd);

  // 파형
  if (wave) {
    const cx = w / 2, half = w * 0.42;
    g.fillStyle = 'rgba(63,150,255,0.45)';
    const step = 1;
    for (let y = 0; y < h; y += step) {
      const ta = pos + (py - y - step) / zoom, tb = pos + (py - y) / zoom;
      if (tb < 0 || ta > duration) continue;
      const a = peakBetween(wave, ta, tb) * half;
      if (a > 0.3) g.fillRect(cx - a, y, a * 2, step);
    }
  }

  // 박자선·마디선
  g.font = '11px sans-serif';
  g.textBaseline = 'bottom';
  const bA = Math.floor(tempo.secToBeat(tBot)), bB = Math.ceil(tempo.secToBeat(tTop));
  // 너무 촘촘하면 박자선은 빼고 마디선만
  const showBeats = (bB - bA) < h / 6;
  for (let b = bA; b <= bB; b++) {
    const bar = ((b % beatsPerBar) + beatsPerBar) % beatsPerBar === 0;
    if (!bar && !showBeats) continue;
    const y = Math.round(yOf(tempo.beatToSec(b))) + 0.5;
    if (y < -2 || y > h + 2) continue;
    g.strokeStyle = bar ? 'rgba(63,210,255,0.9)' : 'rgba(200,210,255,0.28)';
    g.lineWidth = bar ? 1.5 : 1;
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    if (bar) {
      g.fillStyle = 'rgba(63,210,255,0.9)';
      g.fillText(String(Math.floor(b / beatsPerBar) + 1), 4, y - 2);
    }
  }

  // BPM 바뀌는 점
  g.textAlign = 'right';
  tempo.points.forEach((p, i) => {
    const y = yOf(tempo.beatToSec(p.beat));
    if (y < -20 || y > h + 20) return;
    g.strokeStyle = '#ffa53c';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(w * 0.55, y); g.lineTo(w, y); g.stroke();
    g.fillStyle = '#ffa53c';
    g.fillText(`BPM ${fmtBpm(p.bpm)}${i === 0 ? '' : ''}`, w - 4, y - 2);
  });
  g.textAlign = 'left';

  // 재생 위치 줄
  g.strokeStyle = '#ff4d6d';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, py); g.lineTo(w, py); g.stroke();

  if (!st.loaded) {
    g.fillStyle = '#6f7ea8';
    g.textAlign = 'center';
    g.font = '14px sans-serif';
    g.fillText('위에서 음악을 열어 주세요', w / 2, h * 0.4);
    g.textAlign = 'left';
  }
}

export function fmtBpm(v) {
  return (Math.round(v * 100) / 100).toString();
}
