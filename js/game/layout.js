// 화면 배치 계산 (그리기와 분리된 순수 계산).
// 화면 크기와 안전 영역을 받아 중앙 생성 영역, 4면 키 영역, 각 키의 사각형을 돌려준다.

export function computeLayout(w, h, safe, cfg) {
  const short = Math.min(w, h);
  const m = cfg.edgeMargin;
  // 키를 놓을 수 있는 안쪽 사각형 (안전 영역 + 여백 안쪽)
  const L = safe.left + m;
  const T = safe.top + m;
  const R = w - safe.right - m;
  const B = h - safe.bottom - m;
  const d = Math.round(short * cfg.keyDepth);

  // 상·하 키 영역은 좌우 키 영역 사이, 좌·우 키 영역은 상하 키 영역 사이에 놓아 서로 겹치지 않게 한다
  const areas = {
    top:    { x: L + d, y: T,     w: R - L - 2 * d, h: d },
    bottom: { x: L + d, y: B - d, w: R - L - 2 * d, h: d },
    left:   { x: L,     y: T + d, w: d, h: B - T - 2 * d },
    right:  { x: R - d, y: T + d, w: d, h: B - T - 2 * d },
  };

  const keys = {};
  for (const side of Object.keys(areas)) {
    const a = areas[side];
    const n = cfg.lanes[side];
    const horizontal = side === 'top' || side === 'bottom';
    keys[side] = [];
    for (let i = 0; i < n; i++) {
      keys[side].push(horizontal
        ? { x: a.x + (a.w * i) / n, y: a.y, w: a.w / n, h: a.h }
        : { x: a.x, y: a.y + (a.h * i) / n, w: a.w, h: a.h / n });
    }
  }

  return {
    width: w,
    height: h,
    center: { x: w / 2, y: h / 2, r: short * cfg.spawnRadius },
    areas,
    keys,
  };
}

// 화면 좌표가 어느 키 위인지 찾기. 없으면 null.
export function hitKey(layout, x, y, sides) {
  for (const side of sides) {
    const list = layout.keys[side];
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      if (x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) return { side, lane: i };
    }
  }
  return null;
}
