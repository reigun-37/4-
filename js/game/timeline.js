// 기믹 타임라인 (Day 36). 채보의 기믹 구간 목록("gimmicks")을 읽어 시간에 맞게 효과를 낸다.
//  - 판정 시각은 채보 시간값 그대로. 기믹은 화면 연출(노트 위치·보이기 등)만 바꾼다 (설계 원칙)
//  - 기믹은 화면 전체(4면 모두, 가로 6키도)에 걸린다
//  - 여러 기믹이 겹치면 같이 걸린다. 변속끼리 겹치면 배속을 곱한다 (2배 안에 2배 = 4배)
//
// 노트 화면 위치 = pos(노트 시각) - pos(지금). pos는 "워프로 시각 고치기 → 스크롤 맵(변속·정지)" 순서
//  - 변속 speed (Day 36): 구간이 시작되면 rampMs(1.5초) 동안 그 배속으로 자연스럽게 바뀌고, 끝나면 다시 rampMs 동안 보통 속도로
//  - 정지 stop (Day 37): 구간 동안 배속 0 (뚝 멈추고 뚝 다시 흐름). 구간 안에 있는 노트는 판정선에 멈춰 있게 되므로 채보에서는 피함
//  - 워프 warp (Day 37): 칸(grid비트)마다 처음 hold%는 멈춰 있다가, 멈춘 만큼 순간이동한 뒤 나머지는 보통으로 흐름
//  - 배니시 vanish·어페어 appear (Day 38): 판정 시각이 구간 안인 노트가 오는 길의 at% 지점에서 스르륵 사라짐·나타남 (sight, 그리기는 view.js)
//  - 원근 변화 perspective (Day 39): 소실점을 위아래로 옮김 (tiltAt, 1.5초 동안 자연스럽게. 소실점 좌표는 view.js)
//  - 레인 교환 swap (Day 40): 각 면 안쪽 칸을 뒤집거나 무작위로 섞음, 누르는 칸도 같이 (swapsAt, 0.5초 동안 미끄러지듯. 배치는 swap.js)

import { ScrollMap } from './scrollmap.js';

const EPS = 1e-6;

export class GimmickTimeline {
  // gimmicks: 채보에서 읽은 구간 [{ type, time(ms), endTime(ms), ...강도 }] (채보 0초 기준)
  // startAt: 채보 0초가 되는 게임 시각(ms)
  constructor(gimmicks = [], startAt = 0, cfg = {}) {
    this.cfg = cfg;
    this.list = gimmicks.map((g) => ({
      ...g,
      chartTime: g.time,                 // 채보 기준 시각 (레인 교환 무작위 섞임을 매번 같게, Day 40)
      time: startAt + g.time,
      endTime: startAt + g.endTime,
      ...(g.cells && { cells: g.cells.map((t) => startAt + t) }),
    }));
    this.warps = this.list.filter((g) => g.type === 'warp');
    this.scroll = new ScrollMap(this.speedPoints());
  }

  // 시각 t의 스크롤 위치 (노트 화면 위치 계산에 씀)
  pos(t) {
    return this.scroll.pos(this.warpTime(t));
  }

  // 워프: 칸 [a, b)의 처음 hold% 동안은 시각을 a에 묶어 둠 → 그동안 멈춰 있다가, 묶임이 풀리는 순간 제자리로 순간이동
  warpTime(t) {
    for (const g of this.warps) {
      if (t < g.time || t >= g.endTime) continue;
      const c = g.cells;
      let lo = 0, hi = c.length - 1; // t가 들어 있는 칸 찾기 (c[lo] <= t < c[hi])
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (c[mid] <= t) lo = mid; else hi = mid;
      }
      const a = c[lo], b = c[hi];
      if (t < a + ((b - a) * g.hold) / 100) t = a;
    }
    return t;
  }

  // 배니시·어페어 (Day 38): 판정 시각이 구간 안에 있는 노트에 걸림. 오는 길(진행도 0 = 중앙, 1 = 판정선)의 몇 지점에서
  //  사라지는지(vanish)·나타나는지(appear). 여러 개가 겹치면 가장 먼저 사라지는 곳·가장 늦게 나타나는 곳
  //  둘 다 없으면 null
  sight(noteTime) {
    let vanish = Infinity, appear = -Infinity;
    for (const g of this.list) {
      if (noteTime < g.time || noteTime >= g.endTime) continue;
      if (g.type === 'vanish') vanish = Math.min(vanish, g.at / 100);
      else if (g.type === 'appear') appear = Math.max(appear, g.at / 100);
    }
    return vanish === Infinity && appear === -Infinity ? null : { vanish, appear };
  }

  // 지금 걸려 있는 기믹 목록 (Day 38~ 다른 기믹이 쓸 것). level: 0(안 걸림)~1(완전히 걸림)
  active(now) {
    return this.list.map((g) => ({ g, level: this.level(g, now) })).filter((a) => a.level > 0);
  }

  // 구간 g가 시각 t에 얼마나 걸려 있는지 (0~1). 변속은 시작 뒤 rampMs 동안 0→1, 끝난 뒤 rampMs 동안 1→0, 나머지는 뚝
  // 구간이 rampMs보다 짧으면 끝까지 다 오르지 못한 채로 내려온다
  level(g, t) {
    const r = g.type === 'speed' || g.type === 'perspective' ? this.cfg.rampMs ?? 0 : g.type === 'swap' ? this.cfg.swapMs ?? 0 : 0;
    const up = r > 0 ? (t - g.time) / r : t >= g.time ? 1 : 0;
    const down = r > 0 ? 1 - (t - g.endTime) / r : t < g.endTime ? 1 : 0;
    return Math.max(0, Math.min(1, up, down));
  }

  // 원근 변화 (Day 39): 지금 기울기 (−0.5 ~ 0.5 …). 변속처럼 rampMs 동안 자연스럽게 바뀌고, 겹치면 더함
  //  + = 소실점(노트가 나오는 점)이 위로, − = 아래로. 판정선·누르는 칸은 그대로 (그리기만 바뀜)
  tiltAt(t) {
    let s = 0;
    for (const g of this.list) if (g.type === 'perspective') s += (g.tilt / 100) * this.level(g, t);
    return s;
  }

  // 레인 교환 (Day 40): 지금 걸린 것 [{ g, level }] (시작 순서). 옮겨진 배치는 js/game/swap.js
  swapsAt(t) {
    return this.list.filter((g) => g.type === 'swap').map((g) => ({ g, level: this.level(g, t) })).filter((a) => a.level > 0);
  }

  // 시각 t의 배속: 변속은 1 → x로 바뀌는 값을 곱하고, 정지 중이면 0
  speedAt(t) {
    let s = 1;
    for (const g of this.list) {
      if (g.type === 'speed') s *= 1 + (g.x - 1) * this.level(g, t);
      else if (g.type === 'stop' && this.level(g, t) > 0) s = 0;
    }
    return s;
  }

  // 스크롤 맵 점 목록: 배속이 바뀌는 시각마다 점. 자연스럽게 바뀌는 동안(rampMs)은 촘촘하게 (겹친 변속의 곱도 매끄럽게),
  // 뚝 바뀌는 곳은 바로 앞에 점을 하나 더 찍어 바뀌기 전 값을 남김
  speedPoints() {
    const step = this.cfg.sampleMs ?? 50;
    const times = new Set([0]);
    for (const g of this.list) {
      if (g.type !== 'speed' && g.type !== 'stop') continue;
      const r = g.type === 'speed' ? this.cfg.rampMs ?? 0 : 0;
      for (const t0 of [g.time, g.endTime]) {
        times.add(t0);
        if (r > 0) {
          for (let d = step; d < r; d += step) times.add(t0 + d);
          times.add(t0 + r);
        } else {
          times.add(t0 - EPS);
        }
      }
    }
    return [...times].sort((a, b) => a - b).map((t) => ({ time: t, speed: this.speedAt(t) }));
  }
}
