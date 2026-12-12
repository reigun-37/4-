// 데모 모드: 채보 없이 박자에 맞춰 노트를 계속 만든다 (Day 2 확인용, Day 4부터는 채보 데이터로).
// 노트는 { key(layout.keys 번호), time(판정선 도착 시각, ms) } 만 가진다.

export class DemoSpawner {
  constructor(cfg) {
    this.cfg = cfg;
    this.nextTime = null;
    this.lastKey = -1;
  }

  // now 이후 lookAheadMs 안에 도착할 노트를 만들어 돌려준다
  update(now, lookAheadMs, keyCount) {
    const { bpm, stepBeats, chordChance } = this.cfg;
    const step = (60000 / bpm) * stepBeats;
    if (this.nextTime === null) this.nextTime = now + lookAheadMs;
    const out = [];
    while (this.nextTime <= now + lookAheadMs) {
      const n = Math.random() < chordChance ? 2 : 1;
      const used = new Set([this.lastKey]);
      for (let i = 0; i < n; i++) {
        let k;
        do { k = Math.floor(Math.random() * keyCount); } while (used.has(k));
        used.add(k);
        out.push({ key: k, time: this.nextTime });
        this.lastKey = k;
      }
      this.nextTime += step;
    }
    return out;
  }

  reset() {
    this.nextTime = null;
  }
}
