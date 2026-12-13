// 스크롤 맵: 시간(ms) → 스크롤 위치(ms 단위)로 바꾸는 함수.
// 노트 화면 위치는 "노트 시각의 스크롤 위치 - 지금 스크롤 위치"로만 계산한다 (설계 원칙 4).
// 판정 시각은 채보의 시간값 그대로 쓰고, 이 맵은 화면 위치(연출)에만 쓴다.
//
// 점 목록 [{ time, speed }]: 그 시각의 배속. 두 점 사이는 배속이 곧게(직선으로) 바뀐다 (Day 36: 변속이 0.5초 동안 자연스럽게)
//  - speed 1 = 보통, 2 = 두 배 빠름, 0 = 정지, 음수 = 역주행
//  - 첫 점보다 앞, 마지막 점보다 뒤는 그 점의 배속 그대로
//  - 배속을 뚝 바꾸고 싶으면 같은 시각에 점 두 개를 넣는다
//  - 점이 하나(배속 1)뿐이면 스크롤 위치 = 시간

export class ScrollMap {
  constructor(points = [{ time: 0, speed: 1 }]) {
    this.setPoints(points);
  }

  setPoints(points) {
    const pts = [...points].sort((a, b) => a.time - b.time);
    // 각 점의 스크롤 위치를 미리 쌓아 둔다 (첫 점 = 첫 점의 시각). 두 점 사이 거리 = 시간 × 평균 배속
    let pos = pts[0].time;
    this.pts = pts.map((p, i) => {
      if (i > 0) pos += ((p.time - pts[i - 1].time) * (p.speed + pts[i - 1].speed)) / 2;
      return { time: p.time, speed: p.speed, pos };
    });
  }

  // 시간 t(ms)의 스크롤 위치
  pos(t) {
    const p = this.pts;
    if (t <= p[0].time) return p[0].pos + (t - p[0].time) * p[0].speed;
    // t보다 앞에 있는 마지막 점 찾기 (반씩 나눠 찾기, 점이 많아도 빠르게)
    let lo = 0, hi = p.length - 1;
    if (t >= p[hi].time) return p[hi].pos + (t - p[hi].time) * p[hi].speed;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (p[mid].time <= t) lo = mid; else hi = mid;
    }
    const a = p[lo], b = p[hi];
    const dt = t - a.time;
    const v = b.time > a.time ? a.speed + ((b.speed - a.speed) * dt) / (b.time - a.time) : a.speed;
    return a.pos + (dt * (a.speed + v)) / 2;
  }
}
