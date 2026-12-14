// 가로 6키 모드 배치 계산 (Day 12). 4면 배치(js/game/layout.js)와 같은 모양의 값을 돌려줘서
// 판정·채보 진행·터치 코드를 그대로 쓸 수 있게 한다. 설정값은 data/layout6.json.
//
// 화면 돌리기: 폰을 가로로 눕혀(전원 버튼이 위, 폰 윗부분이 왼쪽) 든다. 자동 회전을 꺼 두면 화면은 세로 그대로라서
// 게임이 그림을 옆으로 눕혀 그린다. 이 파일의 좌표는 모두 "눕혀 든 화면" 기준이다 (가로 = 폰 긴 변).
//  - 세로 화면 좌표 (px, py) → 눕힌 화면 좌표 (x, y): x = py, y = 세로 폭 - px
//  - 자동 회전이 켜져 있어 브라우저가 이미 가로 화면이면 돌리지 않는다
//
// 모양: 아래쪽 판정선에 6레인. 레인은 위쪽 끝(topInset)에서 판정선 폭의 topRatio만큼 좁게 시작하는 사다리꼴.
// 노트 원근: 소실점(화면 위 바깥)을 향해 줄어드는 비율 s로 그린다. s는 4면과 같은 식 1 / (1 + D·(1-t)),
// 다만 D는 위쪽 끝에서 s = topRatio가 되도록 정한다 (D = 1/topRatio - 1).

import { readJson } from './layout.js';

export async function loadLayout6(url) {
  const cfg = await readJson(url);
  if (!Number.isInteger(cfg.lanes) || cfg.lanes < 1) throw new Error('lanes는 1 이상의 정수');
  if (!/^#[0-9a-fA-F]{6}$/.test(cfg.color ?? '')) throw new Error('color는 #4fd1ff 같은 색 코드');
  for (const k of ['fieldWidth', 'topRatio', 'topInset', 'lineInset', 'touchInward', 'lineWidth', 'edgeMargin', 'spawnRadius', 'edgeBar', 'judgeBoxScale', 'edgeTouch']) {
    if (typeof cfg[k] !== 'number' || cfg[k] < 0) throw new Error(`${k}는 0 이상의 숫자`);
  }
  if (!(cfg.topRatio > 0 && cfg.topRatio < 1)) throw new Error('topRatio는 0보다 크고 1보다 작은 숫자 (위쪽 폭 ÷ 아래쪽 폭)');
  if (cfg.fieldWidth > 1) throw new Error('fieldWidth는 1 이하 (화면 폭에서 레인이 차지하는 비율)');
  return cfg;
}

// pw, ph: 실제(세로) 화면 크기. safe: 세로 화면 기준 안전 영역
export function computeLayout6(pw, ph, safe, cfg) {
  const rotated = ph > pw; // 세로 화면이면 그림을 눕힌다
  const w = rotated ? ph : pw;
  const h = rotated ? pw : ph;
  // 눕히면 세로 화면의 위(노치)는 왼쪽, 아래(홈 바)는 오른쪽, 오른쪽은 위, 왼쪽은 아래가 된다
  const s = rotated ? { left: safe.top, right: safe.bottom, top: safe.right, bottom: safe.left } : safe;
  const short = Math.min(w, h);
  const m = cfg.edgeMargin;
  const L = s.left + m, R = w - s.right - m, T = s.top + m, B = h - s.bottom - m;

  const inset = Math.round(short * cfg.lineInset);
  const depth = inset + Math.round(short * cfg.touchInward);
  const judgeY = B - inset;                        // 판정선 높이
  const spawnY = T + Math.round(short * cfg.topInset); // 레인 위쪽 끝 (노트 생성 위치)
  const cx = (L + R) / 2;
  const fieldW = (R - L) * cfg.fieldWidth;
  const x1 = cx - fieldW / 2, x2 = cx + fieldW / 2;
  const n = cfg.lanes;
  const xs = Array.from({ length: n + 1 }, (_, i) => x1 + (fieldW * i) / n);
  // 소실점: 판정선 → 소실점 거리를 topRatio배 하면 위쪽 끝이 되도록
  const r0 = cfg.topRatio;
  const vanish = { x: cx, y: (spawnY - r0 * judgeY) / (1 - r0) };

  // 키(누르는 칸): 판정선 위 레인 폭 그대로, 화면 아래 끝 ~ 판정선 안쪽 조금까지
  const keys = xs.slice(0, -1).map((x, i) => ({ id: `six:${i}`, x, y: B - depth, w: xs[i + 1] - x, h: depth + (h - B), lanes: [{ side: 'bottom', lane: i }] }));
  // 가운데 원 (시작·멈춤): 레인 한가운데
  const center = { x: cx, y: spawnY + (judgeY - spawnY) * 0.45, r: short * cfg.spawnRadius };

  return {
    six: true,
    rotated,
    pw, ph,
    width: w,
    height: h,
    frame: { L, T, R, B },
    judgeY, spawnY, xs, vanish,
    perspective: 1 / r0 - 1,   // 원근 깊이 D
    center,
    lines: { bottom: { x1, y1: judgeY, x2, y2: judgeY } },
    lanes: { bottom: keys },
    keys,
    edgeTouch: (fieldW / n) * cfg.edgeTouch, // 양 끝 칸 바깥으로 더 눌리는 폭 (px)
    // 세로 화면 터치 좌표 → 눕힌 화면 좌표
    toLocal: rotated ? (px, py) => ({ x: py, y: pw - px }) : (px, py) => ({ x: px, y: py }),
  };
}
