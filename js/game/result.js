// 결과 화면 (Day 24). 그리기와 판정은 모른다. 랭크 계산과 버튼 위치만 맡는다.
//  - 채보가 끝나면 화면 위에 결과를 덮어 보여 줌 (그리기: js/render/canvas2d.js drawResult)
//  - 버튼: 다시 하기(같은 채보 처음부터), 곡 선택(메뉴의 곡 선택 화면으로)
// 좌표는 모두 배치 좌표 (가로 6키는 눕혀 든 화면 기준)

export const RESULT_ITEMS = [
  { id: 'retry', label: '다시 하기' },
  { id: 'songs', label: '곡 선택' },
];

// 랭크: 실패면 F, 전부 Perfect면 SSS, 아니면 정확도(%)로 S·A·B·C·D (config.rank)
export function rankOf(j, acc, cfg) {
  if (j.failed) return cfg.fail;
  if (j.total > 0 && (j.counts.Perfect || 0) === j.total) return cfg.allPerfect;
  return cfg.steps.find((s) => acc >= s.min)?.name ?? cfg.below;
}

// 결과 화면 버튼 위치. 세로 화면은 아래쪽에 위아래로, 가로 화면(6키)은 오른쪽 아래에 나란히
export function resultButtons(layout) {
  const { width: w, height: h } = layout;
  const short = Math.min(w, h);
  const bh = Math.max(44, short * 0.1);
  const gap = bh * 0.25;
  if (w > h) {
    const bw = Math.min(w * 0.2, 200);
    const y = h * 0.86 - bh;
    const x0 = w * 0.75 - bw - gap / 2;
    return RESULT_ITEMS.map((it, i) => ({ ...it, x: x0 + i * (bw + gap), y, w: bw, h: bh }));
  }
  const bw = Math.min(w * 0.7, 300);
  const y0 = h * 0.9 - 2 * bh - gap;
  return RESULT_ITEMS.map((it, i) => ({ ...it, x: w / 2 - bw / 2, y: y0 + i * (bh + gap), w: bw, h: bh }));
}

export function hitResultButton(layout, x, y) {
  return resultButtons(layout).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
}
