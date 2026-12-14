// 화면 배치 계산 (그리기와 분리된 순수 계산).
// 화면 크기와 안전 영역을 받아 중앙 생성 영역, 4면 판정선, 키(터치 칸)를 돌려준다.
//
// 구조: 화면 가장자리를 따라 키 줄이 네모 테두리처럼 둘러싼다.
//  - 레인은 격자: 상·하는 화면 폭을 4등분, 좌·우는 화면 높이를 6등분 (모든 레인 폭이 같음).
//  - 판정선은 화면 가장자리 가까이(lineInset)에 있고, 네 판정선이 모서리에서 만나 네모를 이룬다.
//  - 누르는 칸은 화면 끝 ~ 판정선 안쪽 조금(touchInward)까지.
//  - 모서리 칸은 두 면이 함께 쓰는 키다 (예: 하단 1번 = 좌측 6번). 그래서 서로 다른 키는 모두 16개.
//
// 배치 숫자(레인 수, 판정선 위치, 면 색 등)는 data/layout.json에서 읽는다 (Day 9, loadLayout).

const SIDES = ['top', 'bottom', 'left', 'right'];

export function computeLayout(w, h, safe, cfg) {
  const short = Math.min(w, h);
  const m = cfg.edgeMargin;
  const L = safe.left + m;
  const T = safe.top + m;
  const R = w - safe.right - m;
  const B = h - safe.bottom - m;

  const inset = Math.round(short * cfg.lineInset);           // 화면 끝 → 판정선 거리
  const depth = inset + Math.round(short * cfg.touchInward); // 누르는 칸 깊이

  // 판정선: 서로 만나는 교차점에서 교차점까지 (교차점 바깥으로 삐져나가지 않음)
  const lx = L + inset, rx = R - inset, ty = T + inset, by = B - inset;
  const lines = {
    top:    { x1: lx, y1: ty, x2: rx, y2: ty },
    bottom: { x1: lx, y1: by, x2: rx, y2: by },
    left:   { x1: lx, y1: ty, x2: lx, y2: by },
    right:  { x1: rx, y1: ty, x2: rx, y2: by },
  };

  // 격자 레인 경계
  const nH = cfg.lanes.bottom;
  const nV = cfg.lanes.left;
  const xs = Array.from({ length: nH + 1 }, (_, i) => L + ((R - L) * i) / nH);
  const ys = Array.from({ length: nV + 1 }, (_, i) => T + ((B - T) * i) / nV);

  // 키(누르는 칸). 모서리 칸은 하나의 키를 두 면이 함께 가진다.
  const cw = Math.max(xs[1] - xs[0], depth); // 모서리 칸 폭
  const ch = Math.max(ys[1] - ys[0], depth); // 모서리 칸 높이
  const corners = {
    TL: { id: 'TL', x: L, y: T, w: cw, h: ch, lanes: [] },
    TR: { id: 'TR', x: R - cw, y: T, w: cw, h: ch, lanes: [] },
    BL: { id: 'BL', x: L, y: B - ch, w: cw, h: ch, lanes: [] },
    BR: { id: 'BR', x: R - cw, y: B - ch, w: cw, h: ch, lanes: [] },
  };
  const lanes = { top: [], bottom: [], left: [], right: [] };
  const add = (side, i, key) => { key.lanes.push({ side, lane: i }); lanes[side].push(key); };
  for (let i = 0; i < nH; i++) {
    const x = xs[i], kw = xs[i + 1] - xs[i];
    const c = i === 0 ? 'L' : i === nH - 1 ? 'R' : null;
    add('top', i, c ? corners[`T${c}`] : { id: `top:${i}`, x, y: T, w: kw, h: depth, lanes: [] });
    add('bottom', i, c ? corners[`B${c}`] : { id: `bottom:${i}`, x, y: B - depth, w: kw, h: depth, lanes: [] });
  }
  for (let i = 0; i < nV; i++) {
    const y = ys[i], kh = ys[i + 1] - ys[i];
    const c = i === 0 ? 'T' : i === nV - 1 ? 'B' : null;
    add('left', i, c ? corners[`${c}L`] : { id: `left:${i}`, x: L, y, w: depth, h: kh, lanes: [] });
    add('right', i, c ? corners[`${c}R`] : { id: `right:${i}`, x: R - depth, y, w: depth, h: kh, lanes: [] });
  }
  const keys = [...new Set(Object.values(lanes).flat())];

  return {
    width: w,
    height: h,
    frame: { L, T, R, B },
    grid: { xs, ys },            // 레인 경계 좌표 (판정선 위 레인 경계 = 원근선 끝점)
    center: { x: w / 2, y: h / 2, r: short * cfg.spawnRadius },
    lines,
    lanes,                       // 면별 레인 순서대로의 키 (모서리 키는 두 면에 같은 객체로 들어 있음)
    keys,                        // 서로 다른 키 전체 (16개)
    // 칸 밖 터치 보정 (Day 62 보완, 홍섬 님 결정): 그림은 그대로 두고 누르는 자리만 넓힘
    //  - 바깥: 화면 끝(노치·홈 바 자리·여백)을 눌러도 가장 가까운 칸으로
    //  - 안쪽: 칸보다 touchMore(짧은 변 비율)만큼 더 가운데 쪽을 눌러도 그 칸으로
    touchMore: Math.round(short * (cfg.touchMore ?? 0)),
  };
}

// 화면 좌표가 어느 키 위인지 찾기. 없으면 null.
export function hitKey(layout, x, y) {
  for (const k of layout.keys) {
    if (x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) return k;
  }
  // 6키 양 끝 칸은 바깥쪽으로 조금 더 눌림 (Day 56, layout6.json edgeTouch). 그림은 그대로
  if (layout.touchMore != null && layout.frame) return hitKeyLoose(layout, x, y);
  const e = layout.edgeTouch || 0;
  if (e > 0) {
    let best = null, gap = e;
    for (const k of layout.keys) {
      if (y < k.y || y >= k.y + k.h) continue;
      const d = x < k.x ? k.x - x : x >= k.x + k.w ? x - (k.x + k.w) + 1e-9 : 0;
      if (d > 0 && d <= gap) { best = k; gap = d; }
    }
    return best;
  }
  return null;
}

// 4면 칸 밖 터치 (Day 62 보완): 어느 칸에도 안 들어간 터치만 다시 찾음 (칸 안 터치는 예전과 똑같음)
//  1) 판 바깥(화면 끝 쪽)이면 판 안으로 끌어당겨 찾기
//  2) 그래도 없으면(판정선보다 가운데 쪽) 가장 가까운 화면 끝 방향으로 touchMore만큼 옮겨 찾기
function hitKeyLoose(layout, x, y) {
  const { L, T, R, B } = layout.frame;
  const inside = (px, py) => layout.keys.find((k) => px >= k.x && px < k.x + k.w && py >= k.y && py < k.y + k.h) || null;
  const cx = Math.max(L, Math.min(R - 0.01, x)), cy = Math.max(T, Math.min(B - 0.01, y));
  let k = inside(cx, cy);
  if (k || !layout.touchMore) return k;
  const m = layout.touchMore;
  const d = [[cx - L, -m, 0], [R - cx, m, 0], [cy - T, 0, -m], [B - cy, 0, m]].sort((a, b) => a[0] - b[0])[0];
  return inside(cx + d[1], cy + d[2]);
}

// 4면 가로 보기 (Day 57): 폰을 가로로(전원 버튼 위) 들고 하므로, 세로 화면이면 가운데 글자·구·빛기둥·결과·안내를
// 눕힌 방향으로 그린다. 눕힌 좌표 (x, y) → 화면 (pw − y, x). 6키·가로 화면이면 null
export function landView(layout) {
  if (!layout || layout.six || layout.width >= layout.height) return null;
  const pw = layout.width;
  return {
    pw,
    // 눕힌 배치: 폭·높이를 바꾸고 가운데 점도 눕힌 좌표로
    view: (l) => ({ ...l, width: l.height, height: l.width, center: { ...l.center, x: l.center.y, y: pw - l.center.x } }),
    toLocal: (px, py) => ({ x: py, y: pw - px }),
    apply: (ctx) => { ctx.translate(pw, 0); ctx.rotate(Math.PI / 2); },
  };
}

// 버튼 위치를 잡을 배치 (Day 57): 4면 세로 화면이면 눕힌 배치, 아니면 그대로
export function uiLayout(layout) {
  const land = landView(layout);
  return land ? land.view(layout) : layout;
}

export { SIDES };

// 배치 설정 파일 읽기 (Day 9). 문제가 있으면 쉬운 한국어 오류를 던진다.
// overrideUrl: 시험 배치 파일. 기본 파일 위에 거기 적은 값만 덮어쓴다 (lanes, colors는 면별로).
export async function loadLayout(url, overrideUrl = null) {
  const cfg = await readJson(url);
  if (overrideUrl) {
    const over = await readJson(overrideUrl);
    for (const [k, v] of Object.entries(over)) {
      cfg[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...cfg[k], ...v } : v;
    }
  }
  checkLayout(cfg);
  return cfg;
}

export async function readJson(url) {
  let text;
  try {
    const res = await fetch(url, { cache: 'no-cache' }); // 고친 설정이 바로 반영되도록
    if (!res.ok) throw new Error(res.status);
    text = await res.text();
  } catch (e) {
    throw new Error(`배치 파일을 못 찾음 (${url})`);
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`배치 파일 글자 오류 (${url}: 쉼표·괄호·따옴표 확인)`);
  }
}

function checkLayout(cfg) {
  const ko = { top: '상단', bottom: '하단', left: '좌측', right: '우측' };
  for (const side of SIDES) {
    const n = cfg.lanes?.[side];
    if (!Number.isInteger(n) || n < 3) throw new Error(`lanes의 ${side}(${ko[side]})는 3 이상의 정수 (모서리 2칸 포함)`);
    if (!/^#[0-9a-fA-F]{6}$/.test(cfg.colors?.[side] ?? '')) throw new Error(`colors의 ${side}(${ko[side]})는 #ff5c7a 같은 색 코드`);
  }
  // 레인이 격자라서 마주 보는 면은 칸 수가 같아야 한다
  if (cfg.lanes.top !== cfg.lanes.bottom) throw new Error('lanes의 top과 bottom은 같은 수여야 함');
  if (cfg.lanes.left !== cfg.lanes.right) throw new Error('lanes의 left와 right는 같은 수여야 함');
  for (const k of ['lineInset', 'touchInward', 'lineWidth', 'edgeMargin', 'spawnRadius', 'edgeBar']) {
    if (typeof cfg[k] !== 'number' || cfg[k] < 0) throw new Error(`${k}는 0 이상의 숫자`);
  }
}
