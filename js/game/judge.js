// 판정과 점수 (Day 3). 그리기와 분리된 순수 로직.
// 판정 시각은 노트의 time(채보 시간값)으로만 정한다. 화면 위치(스크롤 맵)는 판정에 쓰지 않는다.
//
// 점수 = 만점 × (판정 비율의 합 ÷ 전체 노트 수), 반올림.
//  - 전체 노트 수를 모르는 데모에서는 "지금까지 판정된 노트 수"로 나눈다 (지금까지의 실력 그대로 환산).
//  - 채보가 생기면(Day 4) setTotal(노트 수)로 전체 수를 알려 주면 된다.
//  - 나눗셈 결과를 마지막에 한 번만 반올림하므로 노트 수가 몇 개든 전부 Perfect면 정확히 만점이다.
//
// 롱노트 (Day 8). 노트 하나를 "시작 + 틱마다 1개 + 끝"으로 세어 콤보·점수에 넣는다 (unitCount).
//  - 시작: 탭과 같은 판정
//  - 시작을 놓쳐도(Miss) 끝점 전에 늦게라도 누르면 그때부터 틱을 인정. 안 누르고 지나간 틱은 Miss
//  - 틱: 틱 시각에 누르고 있으면 Perfect(콤보 +1), 아니면 Miss
//  - 이탈 허용: 뗀 뒤 regrabMs 안에 다시 누르면 계속 누른 것으로 본다
//    (누른 채 손가락이 키 밖으로 미끄러져도 뗀 것으로 본다. js/input/touch.js에서 처리)
//  - 끝: 끝점 ±endMs 안에 떼면 떼는 타이밍으로 Perfect·Great·Good (빠름·느림 표시)
//        그보다 일찍 떼고 이탈 허용 시간 안에 못 잡으면, 다시 잡을 때까지 지나가는 틱은 Miss
//        (끝점 전에 다시 누르면 그때부터 틱 인정. 끝점까지 안 잡으면 끝도 Miss)
//        끝점 + endMs가 지나도록 계속 누르고 있으면 끝은 Miss (끝날 때 떼야 함)
//  - 틱 판정 글자: 틱마다 PERFECT·MISS 글자를 띄움 (Day 8 결정). showTickText를 끄면 놓쳤을 때만 MISS

export class Judge {
  constructor(cfg) {
    this.cfg = cfg;
    this.windows = cfg.judge;                       // 좁은 것부터
    this.maxWindow = this.windows[this.windows.length - 1].ms;
    this.long = cfg.longNote;
    this.showTickText = true;
    this.reset();
  }

  reset() {
    this.total = null;      // 전체 노트 수 (모르면 null)
    this.judged = 0;        // 판정된 노트 수
    this.ratioSum = 0;      // 판정 비율의 합
    this.combo = 0;
    this.maxCombo = 0;
    this.gauge = 50;        // 게이지 (%). 0%가 되면 실패 (Day 24)
    this.failed = false;    // 게이지가 한 번이라도 0%가 됐는지. 실패해도 곡은 끝까지 하고, 게이지는 다시 차지 않음
    this.counts = {};       // 판정별 개수
    this.fast = 0;
    this.slow = 0;
    this.last = null;       // 마지막 판정 { name, timing('fast'|'slow'|null), at }
    this.hits = [];         // 탭·롱노트 시작을 친 타이밍 { diff(ms, 음수 = 빠름), at } (Day 60 결과 평균·타이밍 막대)
  }

  setTotal(n) { this.total = n; }

  // 친 타이밍 평균 (ms, 음수 = 빠름). 너무 벗어난 것(Bad)은 빼고 셈 (Day 60)
  timingStats() {
    const lim = this.windows[this.windows.length - 2].ms;
    const d = this.hits.map((h) => h.diff).filter((x) => Math.abs(x) <= lim);
    if (!d.length) return { n: 0, avg: 0 };
    return { n: d.length, avg: d.reduce((a, b) => a + b, 0) / d.length };
  }

  // 노트 목록의 판정 개수 (롱노트 = 시작 + 틱 수 + 끝)
  static unitCount(notes) {
    return notes.reduce((sum, n) => sum + (n.trap ? 0 : n.type === 'long' ? 2 + n.ticks.length : 1), 0); // 함정은 안 셈 (Day 41)
  }

  get score() {
    const div = this.total ?? this.judged;
    return div > 0 ? Math.max(0, Math.round((this.cfg.maxScore * this.ratioSum) / div)) : 0; // 함정 감점으로 0 밑으로는 안 감
  }

  // key 키를 now(ms)에 눌렀을 때. notes에서 아직 판정 안 된 그 키의 노트 중 범위 안의 가장 이른 것을 판정한다 (Day 61).
  // 판정한 노트를 돌려주고, 범위 안에 노트가 없으면 null (헛누름: 아무 일 없음).
  press(notes, key, now) {
    for (const n of notes) {
      if (n.type !== 'long' || n.key !== key) continue;
      // 롱노트를 뗐다가 이탈 허용 시간 안에 다시 누르면 다시 잡은 것으로
      if (n.hold === 'released' && now - n.releasedAt <= this.long.regrabMs) {
        n.hold = 'holding';
        return null;
      }
      // 시작을 놓쳤거나 중간에 놓친 롱노트를 끝점 전에 다시 잡음 → 이제부터 틱 인정
      if (n.hold === 'missed' && now < n.endTime) {
        n.hold = 'holding';
        return n;
      }
    }
    let best = null;
    for (const n of notes) {
      if (n.key !== key || n.judged || n.trap) continue;
      // 판정 범위 안 노트 중 가장 이른 것부터 (Day 61: 예전엔 가장 가까운 것 → 연타에서 앞 노트를 늦게 치면 뒤 노트를 먹고 앞 노트가 Miss)
      if (Math.abs(now - n.time) <= this.maxWindow && (!best || n.time < best.time)) best = n;
    }
    // 함정 (Day 41): 진짜 노트가 범위에 없을 때, 함정 시각 ± trap.ms 안에 누르면 밟은 것
    if (!best) {
      const t = this.cfg.trap;
      const trap = notes.find((n) => n.trap && !n.judged && n.key === key && Math.abs(now - n.time) <= t.ms);
      if (trap) this.stepTrap(trap, now);
      return null;
    }
    const diff = now - best.time;                       // 음수 = 빠름, 양수 = 느림
    this.hits.push({ diff, at: now });
    const w = this.windows.find((x) => Math.abs(diff) <= x.ms);
    const timing = w === this.windows[0] ? null : diff < 0 ? 'fast' : 'slow';
    this.apply(best, w, timing, now);
    if (best.type === 'long') {
      best.hold = 'holding';   // 시작을 쳤으면 누르고 있는 중
      best.tickIdx = 0;
    }
    return best;
  }

  // key 키에서 손을 뗐을 때 (롱노트만 영향)
  release(notes, key, now) {
    for (const n of notes) {
      if (n.type !== 'long' || n.key !== key || n.hold !== 'holding') continue;
      const diff = now - n.endTime;      // 음수 = 빠름, 양수 = 느림
      if (Math.abs(diff) <= this.long.endMs) {
        // 끝점 근처에서 뗌 → 떼는 타이밍으로 판정
        const w = this.windows.find((x) => Math.abs(diff) <= x.ms);
        const timing = w === this.windows[0] ? null : diff < 0 ? 'fast' : 'slow';
        this.finishLong(n, w, timing, now);
      } else {
        n.hold = 'released';             // 너무 일찍 뗌 → 이탈 허용 시간 동안 기다림
        n.releasedAt = now;
      }
    }
  }

  // 롱노트 끝 처리. w: 끝 판정 (없으면 Miss). 성공이면 남은 틱도 성공, Miss면 남은 틱도 Miss
  finishLong(n, w, timing, now) {
    const ok = !!w;
    while (n.tickIdx < n.ticks.length) {
      this.applyTick(n, ok, now);
    }
    this.apply(n, w || this.cfg.miss, timing, now, true);
    n.hold = ok ? 'done' : 'broken';
  }

  applyTick(n, ok, now) {
    n.tickIdx++;
    const w = ok ? this.windows[0] : { ...this.cfg.miss, gauge: this.long.tickMissGauge };
    this.apply(n, w, null, now, true, ok && !this.showTickText);
  }

  // 판정 범위를 지나도록 안 눌린 노트를 Miss 처리. Miss가 된 노트 목록을 돌려준다.
  // 롱노트는 틱·끝도 여기서 시간에 맞춰 판정한다.
  // tickHit(note, tickTime): 틱 성공 때마다 불러 줌 (번쩍임용)
  update(notes, now, tickHit = () => {}) {
    const missed = [];
    for (const n of notes) {
      // 함정 (Day 41): 안 밟고 지나가면 아무 판정 없이 끝
      if (n.trap) {
        if (!n.judged && now - n.time > this.cfg.trap.ms) n.judged = 'pass';
        continue;
      }
      if (!n.judged && now - n.time > this.maxWindow) {
        this.apply(n, this.cfg.miss, null, now);
        missed.push(n);
        if (n.type === 'long') n.hold = 'missed';   // 시작을 놓침 → 늦게라도 잡을 수 있게 기다림
        continue;
      }
      if (n.type !== 'long') continue;
      if (n.hold === 'missed') {
        // 안 누르고 있는 동안 지나간 틱은 Miss, 끝점까지 안 잡으면 끝도 Miss
        while (n.tickIdx < n.ticks.length && n.ticks[n.tickIdx] <= now) this.applyTick(n, false, now);
        if (now >= n.endTime) this.finishLong(n, null, null, now);
        continue;
      }
      if (!(n.hold === 'holding' || n.hold === 'released')) continue;
      // 틱: 지난 틱부터 차례로
      while (n.tickIdx < n.ticks.length && n.ticks[n.tickIdx] <= now) {
        const tt = n.ticks[n.tickIdx];
        const heldThen = n.hold === 'holding' || tt < n.releasedAt;
        if (!heldThen) break;   // 뗀 뒤의 틱: 다시 잡는지 이탈 허용 시간 동안 기다림
        this.applyTick(n, true, now);
        tickHit(n, tt);
      }
      // 뗀 채로 이탈 허용 시간이 지나면 → 다시 잡을 때까지 기다림 (지나가는 틱은 Miss)
      if (n.hold === 'released' && now - n.releasedAt > this.long.regrabMs) n.hold = 'missed';
      // 끝점 + endMs가 지나도록 계속 누르고 있으면 → 끝 Miss (틱은 다 성공한 상태)
      else if (n.hold === 'holding' && now > n.endTime + this.long.endMs) this.finishLong(n, null, null, now);
    }
    return missed;
  }

  // 함정을 밟음 (Day 41): 노트 1개 만점만큼 감점, 콤보 끊김, 게이지 감소, 가운데 글자 TRAP
  stepTrap(n, now) {
    const t = this.cfg.trap;
    n.judged = 'Trap';
    this.ratioSum -= 1;
    this.counts.Trap = (this.counts.Trap || 0) + 1;
    this.combo = 0;
    if (!this.failed) this.gauge = Math.min(100, Math.max(0, this.gauge + t.gauge));
    if (this.gauge <= 0 && !this.noFail) this.failed = true;
    this.last = { name: t.name, timing: null, at: now };
  }

  // part: 롱노트의 틱·끝 판정이면 true (노트 자체의 judged는 시작 판정 그대로 둠)
  // quiet: 판정 글자를 띄우지 않음 (틱 성공 기본값)
  apply(note, w, timing, now, part = false, quiet = false) {
    if (!part) note.judged = w.name;
    this.judged++;
    this.ratioSum += w.ratio;
    this.counts[w.name] = (this.counts[w.name] || 0) + 1;
    this.combo = w.combo ? this.combo + 1 : 0;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    // 게이지 (Day 24): 실패한 뒤에는 0%에서 다시 차지 않음
    if (!this.failed) this.gauge = Math.min(100, Math.max(0, this.gauge + w.gauge));
    if (this.gauge <= 0 && !this.noFail) this.failed = true; // 튜토리얼(Day 26)은 실패 없음 (noFail)
    if (timing === 'fast') this.fast++;
    if (timing === 'slow') this.slow++;
    if (!quiet) this.last = { name: w.name, timing, at: now };
  }
}
