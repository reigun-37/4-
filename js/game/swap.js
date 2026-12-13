// 레인 교환 (Day 40). 레인이 서로 자리를 바꾸는 기믹. 누르는 칸도 같이 옮겨 가서 "보이는 곳 = 누르는 곳".
//  - 판정은 그대로: 노트는 원래 키의 노트이고, 그 키가 화면의 다른 자리로 옮겨 갈 뿐이다
//  - 모서리 칸(두 면이 같이 쓰는 키)은 섞지 않는다. 섞는 건 각 면의 안쪽 칸만
//  - how: 'flip' 뒤집기(좌우·위아래), 'random' 무작위(같은 채보는 매번 같은 섞임). 가로 6키는 뒤집기만
//  - side: 'all'(4면 각각) | 'bottom' | 'top' | 'left' | 'right'. 가로 6키는 'all'(6칸 전체)
//  - 바뀔 때 swapMs(0.5초) 동안 미끄러지듯 옮겨 가고, 구간이 끝나면 swapMs 동안 원래 자리로 (level, js/game/timeline.js)
// 화면 배치(layout)를 프레임마다 "옮겨진 배치"로 바꿔서, 그리기와 터치가 같은 배치를 쓰게 한다.

const SIDES = ['top', 'bottom', 'left', 'right'];

// 기믹 g가 면 하나의 안쪽 칸 n개를 어떻게 섞는지: perm[i] = i번째 칸이 옮겨 갈 자리
function permFor(g, n, side) {
  const idx = Array.from({ length: n }, (_, i) => i);
  if (g.how !== 'random') return idx.map((i) => n - 1 - i);
  // 무작위: 기믹 시작 시각(채보 기준)과 면으로 정해지는 섞임 → 같은 채보는 매번 같게. 제자리에 남는 칸이 없도록 몇 번 다시 섞음
  let seed = (Math.round(g.chartTime ?? 0) * 31 + SIDES.indexOf(side) * 7919 + 12345) >>> 0;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let best = idx;
  for (let tries = 0; tries < 20; tries++) {
    const p = [...idx];
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    best = p;
    if (p.every((v, i) => v !== i)) break;
  }
  return best;
}

// active: 지금 걸린 레인 교환 [{ g, level }]. 없으면 layout 그대로
export function swapLayout(layout, active) {
  if (!active.length) return layout;
  // 키마다 옮겨 간 칸 수(소수 포함, 미끄러지는 중이면 중간값)
  const shift = new Map();
  const sides = layout.six ? ['bottom'] : SIDES;
  for (const side of sides) {
    const list = layout.lanes[side];
    const inner = layout.six ? list : list.slice(1, -1); // 모서리 칸 빼기
    const n = inner.length;
    if (n < 2) continue;
    // 키 → 지금 들어 있는 칸 번호 (여러 기믹이 겹치면 차례로 섞음)
    const slot = new Map(inner.map((k, i) => [k, i]));
    const pos = new Map(inner.map((k, i) => [k, i]));
    for (const { g, level } of active) {
      if (!layout.six && g.side !== 'all' && g.side !== side) continue;
      const perm = permFor(layout.six ? { ...g, how: 'flip' } : g, n, side);
      for (const k of inner) {
        const from = slot.get(k), to = perm[from];
        pos.set(k, pos.get(k) + (to - from) * level);
        slot.set(k, to);
      }
    }
    for (const k of inner) {
      const d = pos.get(k) - inner.indexOf(k);
      if (Math.abs(d) > 1e-6) shift.set(k, { side, d });
    }
  }
  if (!shift.size) return layout;
  // 옮겨진 키 만들기: 누르는 칸 위치와 레인 번호(소수)를 칸 수만큼 밀기 (격자라 칸 폭이 모두 같음)
  const moved = new Map();
  for (const k of layout.keys) {
    const s = shift.get(k);
    if (!s) { moved.set(k, k); continue; }
    if (layout.six) {
      moved.set(k, { ...k, x: k.x + s.d * k.w, lanes: k.lanes.map((l) => ({ ...l, lane: l.lane + s.d })) });
    } else {
      const horiz = s.side === 'top' || s.side === 'bottom';
      moved.set(k, {
        ...k,
        x: k.x + (horiz ? s.d * k.w : 0),
        y: k.y + (horiz ? 0 : s.d * k.h),
        lanes: k.lanes.map((l) => ({ ...l, lane: l.lane + s.d })),
      });
    }
  }
  const lanes = {};
  for (const [side, list] of Object.entries(layout.lanes)) lanes[side] = list.map((k) => moved.get(k));
  return { ...layout, keys: layout.keys.map((k) => moved.get(k)), lanes };
}
