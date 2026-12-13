// 기믹 타임라인 (Day 36). 채보의 기믹 구간 목록("gimmicks")을 읽어 시간에 맞게 효과를 낸다.
//  - 판정 시각은 채보 시간값 그대로. 기믹은 화면 연출(노트 위치·보이기 등)만 바꾼다 (설계 원칙)
//  - 기믹은 화면 전체(4면 모두, 가로 6키도)에 걸린다
//  - 여러 기믹이 겹치면 같이 걸린다. 변속끼리 겹치면 배속을 곱한다 (2배 안에 2배 = 4배)
//
// 지금 동작하는 기믹: 변속(speed, Day 36). 구간이 시작되면 rampMs(0.5초) 동안 그 배속으로 자연스럽게 바뀌고,
//  구간이 끝나면 다시 rampMs 동안 보통 속도로 돌아온다.
// 나머지(정지·워프·배니시·어페어·원근 변화·레인 교환)는 Day 37~40에 여기에 하나씩 붙인다.

import { ScrollMap } from './scrollmap.js';

export class GimmickTimeline {
  // gimmicks: 채보에서 읽은 구간 [{ type, time(ms), endTime(ms), ...강도 }] (채보 0초 기준)
  // startAt: 채보 0초가 되는 게임 시각(ms)
  constructor(gimmicks = [], startAt = 0, cfg = {}) {
    this.cfg = cfg;
    this.list = gimmicks.map((g) => ({ ...g, time: startAt + g.time, endTime: startAt + g.endTime }));
    this.scroll = new ScrollMap(this.speedPoints());
  }

  // 지금 걸려 있는 기믹 목록 (Day 37~ 다른 기믹이 쓸 것). level: 0(안 걸림)~1(완전히 걸림)
  active(now) {
    return this.list.map((g) => ({ g, level: this.level(g, now) })).filter((a) => a.level > 0);
  }

  // 구간 g가 시각 t에 얼마나 걸려 있는지 (0~1). 시작 뒤 rampMs 동안 0→1, 끝난 뒤 rampMs 동안 1→0
  // 구간이 rampMs보다 짧으면 끝까지 다 오르지 못한 채로 내려온다
  level(g, t) {
    const r = this.cfg.rampMs ?? 0;
    const up = r > 0 ? (t - g.time) / r : t >= g.time ? 1 : 0;
    const down = r > 0 ? 1 - (t - g.endTime) / r : t < g.endTime ? 1 : 0;
    return Math.max(0, Math.min(1, up, down));
  }

  // 시각 t의 배속: 변속 구간마다 1 → x로 바뀌는 값을 곱함
  speedAt(t) {
    let s = 1;
    for (const g of this.list) {
      if (g.type === 'speed') s *= 1 + (g.x - 1) * this.level(g, t);
    }
    return s;
  }

  // 스크롤 맵 점 목록: 배속이 바뀌는 시각마다 점을 찍고, 바뀌는 동안(rampMs)은 촘촘하게 (겹친 변속의 곱도 매끄럽게)
  speedPoints() {
    const r = this.cfg.rampMs ?? 0;
    const step = this.cfg.sampleMs ?? 50;
    const times = new Set([0]);
    for (const g of this.list) {
      if (g.type !== 'speed') continue;
      for (const t0 of [g.time, g.endTime]) {
        times.add(t0);
        for (let d = step; d < r; d += step) times.add(t0 + d);
        times.add(t0 + r);
      }
    }
    const pts = [...times].sort((a, b) => a - b).map((t) => ({ time: t, speed: this.speedAt(t) }));
    // 구간 시작·끝 바로 앞은 아직 바뀌기 전 값 (rampMs가 0이면 뚝 바뀜)
    if (r === 0) {
      for (const g of this.list) {
        if (g.type !== 'speed') continue;
        for (const t0 of [g.time, g.endTime]) pts.push({ time: t0 - 1e-6, speed: this.speedAt(t0 - 1e-6) });
      }
      pts.sort((a, b) => a.time - b.time);
    }
    return pts;
  }
}
