// 데모 모드: 채보 없이 박자에 맞춰 노트를 계속 만든다 (Day 2~3 확인용, Day 4부터는 채보 데이터로).
// chordEvery번째 노트마다 동시 노트 2개.
// 노트는 { key(layout.keys 번호), time(판정선 도착 시각, ms) } 만 가진다.

export class DemoSpawner {
  constructor(cfg) {
    this.cfg = cfg;
    this.nextTime = null;
    this.lastKey = -1;
    this.count = 0;
  }

  // now 이후 lookAheadMs 안에 도착할 노트를 만들어 돌려준다
  update(now, lookAheadMs, keyCount) {
    const { bpm, stepBeats, chordEvery } = this.cfg;
    const step = (60000 / bpm) * stepBeats;
    if (this.nextTime === null) this.nextTime = now + lookAheadMs;
    const out = [];
    while (this.nextTime <= now + lookAheadMs) {
      this.count++;
      const n = chordEvery && this.count % chordEvery === 0 ? 2 : 1;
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
    this.count = 0;
  }
}
