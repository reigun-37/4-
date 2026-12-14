// 게임 시계 (ms). 소리가 켜져 있으면 오디오 재생 시각(AudioContext.currentTime)을 기준으로 하고,
// 소리 잠금이 풀리기 전에는 화면 시계(performance.now)로 대신 흐른다.
// 기준이 바뀌는 순간에도 시간이 튀지 않게 이어 붙인다.
//
// 소리 지연 보정 (Day 17): latencyMs = 이 폰에서 소리가 귀에 닿기까지 늦는 시간 (보정 화면 ?calib=1에서 잼).
//  - 게임 시각(now)은 그만큼 늦게 흐른다 → 노트가 판정선에 닿는 모습·판정 기준이 "들리는 소리"에 맞춰짐
//  - 소리는 게임 시각 그대로 예약(toAudioTime)하면 latencyMs 뒤에 들리므로, 들리는 순간 = 화면의 그 순간
//  - 소리를 예약할 때 "아직 늦지 않았는지"는 soundNow()(= now + latencyMs)로 따진다
//
// 일시정지 (Day 22): pause()하면 게임 시각이 마지막 프레임 시각에서 멈추고, resume()하면 멈춘 자리부터 다시 흐른다.
// 멈춰 있던 시간(pausedTotal)만큼 빼서 계산하므로 노트·판정·소리 예약이 모두 함께 멈췄다 이어진다.
//
// 매끄럽게 (Day 59): 아이폰은 소리 시계(currentTime)가 몇 ms씩 뚝뚝 넘어가서, 그대로 쓰면 노트가 미세하게 떨린다.
// 소리 시계는 "막 넘어간 순간"이 가장 정확하므로, (소리 시각 − 화면 시각) 차이의 윗선을 기억해 두고
// 화면 시계(performance.now) + 그 차이로 시각을 낸다. 차이는 아주 천천히(driftPerSec) 내려가 두 시계가 벌어지는 것도 따라가고,
// snapMs보다 크게 어긋나면(소리가 멈췄다 다시 등) 바로 소리 시계로 맞춘다.
// 터치 시각 (Day 59): eventNow(e)는 폰이 터치를 늦게 알려 준 만큼(e.timeStamp 기준) 앞당긴 게임 시각.
// 판정 보정 (Day 62): judgeMs만큼 더 앞당김 → 늘 늦게 치는 손 버릇을 판정에서만 맞춤 (소리·노트 위치는 그대로).

import { config } from '../config.js';

export class GameClock {
  constructor(audio) {
    this.audio = audio;
    this.useAudio = null;
    this.offset = 0;
    this.last = 0;
    this.latencyMs = 0;
    this.judgeMs = 0;     // 판정 보정 (Day 62): 터치 시각만 이만큼 앞당김 (+면 늦게 쳐도 맞게)
    this.paused = false;
    this.pauseCont = 0;   // 멈춘 순간의 이어 붙인 시각
    this.pausedTotal = 0; // 지금까지 멈춰 있던 시간 합 (ms)
    this.gap = null;      // 매끄럽게: 소리 시각 − 화면 시각 (ms)의 윗선
    this.gapAt = 0;
  }

  // 소리 시각(ms)을 화면 시계로 매끄럽게 (Day 59)
  audioMs() {
    const a = this.audio.now() * 1000;
    const c = config.clock;
    if (!c?.smooth) return a;
    const p = performance.now();
    const g = a - p;
    if (this.gap === null || g > this.gap || g < this.gap - c.snapMs) this.gap = g;
    else this.gap = Math.max(g, this.gap - Math.max(0, p - this.gapAt) * c.driftPerSec / 1000);
    this.gapAt = p;
    return p + this.gap;
  }

  // 터치 이벤트가 실제로 일어난 순간의 게임 시각 (Day 59). 폰이 늦게 알려 준 만큼 앞당김
  eventNow(e) {
    const t = this.now() - this.judgeMs; // 판정 보정 (Day 62)
    const c = config.input;
    if (!c?.eventTime || !e || !(e.timeStamp > 0)) return t;
    const delay = performance.now() - e.timeStamp;
    return delay > 0 && delay < c.maxDelayMs ? t - delay : t;
  }

  now() {
    const useAudio = this.audio.ready;
    const raw = useAudio ? this.audioMs() : performance.now();
    if (useAudio !== this.useAudio) {
      this.offset = (this.useAudio === null ? 0 : this.last) - raw;
      this.useAudio = useAudio;
    }
    this.last = raw + this.offset;
    return (this.paused ? this.pauseCont : this.last) - this.pausedTotal - this.latencyMs;
  }

  // 일시정지: 마지막으로 잰 시각(마지막 프레임)에서 멈춤. 화면이 멈췄다 돌아온 경우에도 그동안의 노트를 놓치지 않게
  pause() {
    if (this.paused) return;
    this.paused = true;
    this.pauseCont = this.last;
  }

  resume() {
    if (!this.paused) return;
    this.now();
    this.paused = false;
    this.pausedTotal += this.last - this.pauseCont;
  }

  // 소리 예약 기준 시각: 지금 예약하면 들리는 순간의 게임 시각 (Day 17)
  soundNow() {
    return this.now() + this.latencyMs;
  }

  // 게임 시각(ms) → 오디오 시각(초). 소리를 정확한 순간에 예약할 때 쓴다.
  toAudioTime(ms) {
    return this.useAudio ? (ms + this.pausedTotal - this.offset) / 1000 : null;
  }
}
