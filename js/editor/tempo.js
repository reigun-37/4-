// 박자 ↔ 초 바꾸기 (Day 29 에디터). 곡 중간에 BPM이 바뀌는 곡도 다룰 수 있게 "BPM 바뀌는 점" 목록으로 관리한다.
//  offset: 0박의 시각(초). 곡이 시작하고 첫 박이 나오는 때
//  points: [{ beat, bpm }] 박자 순서. 첫 점은 항상 0박. 그 박부터 다음 점 전까지 그 BPM
//  BPM이 바뀌어도 뒤쪽 점들은 "몇 박째"가 그대로이고 시각만 따라 움직인다.
// 나중(Day 30)에 게임의 채보 읽기도 이 계산을 같이 쓴다.

export class Tempo {
  constructor(offset = 0, bpm = 120) {
    this.offset = offset;
    this.points = [{ beat: 0, bpm }];
  }

  // b박의 시각(초). 0박보다 앞(음수)은 첫 BPM으로 계산
  beatToSec(b) {
    const p = this.points;
    let t = this.offset;
    for (let i = 0; i < p.length; i++) {
      const next = p[i + 1];
      if (next && b >= next.beat) t += ((next.beat - p[i].beat) * 60) / p[i].bpm;
      else return t + ((b - p[i].beat) * 60) / p[i].bpm;
    }
    return t;
  }

  // s초가 몇 박째인지 (소수 포함)
  secToBeat(s) {
    const p = this.points;
    let t = this.offset;
    for (let i = 0; i < p.length; i++) {
      const next = p[i + 1];
      const end = next ? t + ((next.beat - p[i].beat) * 60) / p[i].bpm : Infinity;
      if (s < end) return p[i].beat + ((s - t) * p[i].bpm) / 60;
      t = end;
    }
    return 0;
  }

  // b박이 속한 구간 번호 (points의 몇 번째)
  indexAtBeat(b) {
    let k = 0;
    for (let i = 1; i < this.points.length; i++) if (b >= this.points[i].beat) k = i;
    return k;
  }

  // b박에 BPM 바뀌는 점 추가. 이미 있으면 false
  addPoint(b, bpm) {
    if (b <= 0 || this.points.some((p) => p.beat === b)) return false;
    this.points.push({ beat: b, bpm });
    this.points.sort((x, y) => x.beat - y.beat);
    return true;
  }

  removePoint(i) {
    if (i > 0 && i < this.points.length) this.points.splice(i, 1);
  }

  // 저장용 (Day 30 채보 저장에서 씀)
  toJSON() {
    return { offset: this.offset, bpms: this.points.map((p) => ({ beat: p.beat, bpm: p.bpm })) };
  }
}
