// 화면 배치 계산 (그리기와 분리된 순수 계산).
// 화면 크기와 안전 영역을 받아 중앙 생성 영역, 4면 판정선, 키(터치 칸)를 돌려준다.
//
// 구조: 화면 가장자리를 따라 키 줄이 네모 테두리처럼 둘러싼다.
//  - 상·하 판정선은 가로로 화면 끝까지, 좌·우 판정선은 세로로 화면 끝까지 그어져 모서리에서 겹친다.
//  - 모서리 칸은 두 면이 함께 쓰는 키다 (예: 하단 1번 = 좌측 8번). 그래서 서로 다른 키는 모두 20개.
//  - 두께 모드: 'thin' = 키 줄 두께를 화면 짧은 변의 일정 비율로, 'grid' = 화면을 가로 4 × 세로 8칸으로 나눈 격자.

const SIDES = ['top', 'bottom', 'left', 'right'];

export function computeLayout(w, h, safe, cfg, mode = 'thin') {
  const short = Math.min(w, h);
  const m = cfg.edgeMargin;
  const L = safe.left + m;
  const T = safe.top + m;
  const R = w - safe.right - m;
  const B = h - safe.bottom - m;

  // 상·하 키 줄의 높이(bandH)와 좌·우 키 줄의 폭(bandW)
  let bandH, bandW;
  if (mode === 'grid') {
    bandH = (B - T) / cfg.lanes.left;   // 세로 8칸 중 1칸
    bandW = (R - L) / cfg.lanes.bottom; // 가로 4칸 중 1칸
  } else {
    bandH = bandW = Math.round(short * cfg.keyDepth);
  }

  // 판정선: 키 줄의 안쪽(중앙을 향한) 가장자리. 화면 끝에서 끝까지.
  const lines = {
    top:    { x1: L, y1: T + bandH, x2: R, y2: T + bandH },
    bottom: { x1: L, y1: B - bandH, x2: R, y2: B - bandH },
    left:   { x1: L + bandW, y1: T, x2: L + bandW, y2: B },
    right:  { x1: R - bandW, y1: T, x2: R - bandW, y2: B },
  };

  // 한 면의 레인 경계: 양 끝 레인은 모서리 칸(옆 면 줄 두께), 가운데 레인은 남은 길이를 똑같이 나눔
  const splits = (start, end, corner, n) => {
    const out = [start, start + corner];
    const inner = (end - start - 2 * corner) / (n - 2);
    for (let i = 1; i < n - 2; i++) out.push(start + corner + inner * i);
    out.push(end - corner, end);
    return out;
  };
  const xs = splits(L, R, bandW, cfg.lanes.bottom); // 상·하 공통
  const ys = splits(T, B, bandH, cfg.lanes.left);   // 좌·우 공통

  // 키(터치 칸) 만들기. 모서리 칸은 하나의 키를 두 면이 함께 가진다.
  const keyMap = new Map();
  const getKey = (id, rect) => {
    if (!keyMap.has(id)) keyMap.set(id, { id, ...rect, lanes: [] });
    return keyMap.get(id);
  };
  const lanes = { top: [], bottom: [], left: [], right: [] };
  const nH = cfg.lanes.bottom;
  const nV = cfg.lanes.left;
  for (let i = 0; i < nH; i++) {
    const x = xs[i], kw = xs[i + 1] - xs[i];
    const corner = i === 0 ? 'L' : i === nH - 1 ? 'R' : null;
    const top = getKey(corner ? `T${corner}` : `top:${i}`, { x, y: T, w: kw, h: bandH });
    const bot = getKey(corner ? `B${corner}` : `bottom:${i}`, { x, y: B - bandH, w: kw, h: bandH });
    top.lanes.push({ side: 'top', lane: i });
    bot.lanes.push({ side: 'bottom', lane: i });
    lanes.top.push(top);
    lanes.bottom.push(bot);
  }
  for (let i = 0; i < nV; i++) {
    const y = ys[i], kh = ys[i + 1] - ys[i];
    const corner = i === 0 ? 'T' : i === nV - 1 ? 'B' : null;
    const left = getKey(corner ? `${corner}L` : `left:${i}`, { x: L, y, w: bandW, h: kh });
    const right = getKey(corner ? `${corner}R` : `right:${i}`, { x: R - bandW, y, w: bandW, h: kh });
    left.lanes.push({ side: 'left', lane: i });
    right.lanes.push({ side: 'right', lane: i });
    lanes.left.push(left);
    lanes.right.push(right);
  }

  return {
    width: w,
    height: h,
    mode,
    frame: { L, T, R, B },
    center: { x: w / 2, y: h / 2, r: short * cfg.spawnRadius },
    lines,
    lanes,                       // 면별 레인 순서대로의 키 (모서리 키는 두 면에 같은 객체로 들어 있음)
    keys: [...keyMap.values()],  // 서로 다른 키 전체 (20개)
  };
}

// 화면 좌표가 어느 키 위인지 찾기. 없으면 null.
export function hitKey(layout, x, y) {
  for (const k of layout.keys) {
    if (x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) return k;
  }
  return null;
}

export { SIDES };
