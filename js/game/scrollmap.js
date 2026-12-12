// 스크롤 맵: 시간(ms) → 스크롤 위치(ms 단위)로 바꾸는 함수.
// 노트 화면 위치는 "노트 시각의 스크롤 위치 - 지금 스크롤 위치"로만 계산한다 (설계 원칙 4).
// 판정 시각은 채보의 시간값 그대로 쓰고, 이 맵은 화면 위치(연출)에만 쓴다.
//
// 구간 목록 [{ time, speed }]: time(ms)부터 speed 배속으로 흐른다.
//  - speed 1 = 보통, 2 = 두 배 빠름, 0 = 정지, 음수 = 역주행 (Day 37 기믹에서 사용)
//  - 지금(Day 2)은 구간이 하나(배속 1)뿐이라 스크롤 위치 = 시간.

export class ScrollMap {
  constructor(segments = [{ time: 0, speed: 1 }]) {
    this.setSegments(segments);
  }

  setSegments(segments) {
    const segs = [...segments].sort((a, b) => a.time - b.time);
    // 각 구간 시작점의 스크롤 위치를 미리 쌓아 둔다 (첫 구간 시작점 = 0)
    let pos = 0;
    this.segs = segs.map((s, i) => {
      if (i > 0) pos += (s.time - segs[i - 1].time) * segs[i - 1].speed;
      return { time: s.time, speed: s.speed, pos };
    });
  }

  // 시간 t(ms)의 스크롤 위치. 첫 구간보다 앞은 첫 구간 배속으로 거꾸로 잰다
  pos(t) {
    const segs = this.segs;
    let i = segs.length - 1;
    while (i > 0 && segs[i].time > t) i--;
    return segs[i].pos + (t - segs[i].time) * segs[i].speed;
  }
}
