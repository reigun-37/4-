// 게임 시계 (ms). 소리가 켜져 있으면 오디오 재생 시각(AudioContext.currentTime)을 기준으로 하고,
// 소리 잠금이 풀리기 전에는 화면 시계(performance.now)로 대신 흐른다.
// 기준이 바뀌는 순간에도 시간이 튀지 않게 이어 붙인다.
//
// 소리 지연 보정 (Day 17): latencyMs = 이 폰에서 소리가 귀에 닿기까지 늦는 시간 (보정 화면 ?calib=1에서 잼).
//  - 게임 시각(now)은 그만큼 늦게 흐른다 → 노트가 판정선에 닿는 모습·판정 기준이 "들리는 소리"에 맞춰짐
//  - 소리는 게임 시각 그대로 예약(toAudioTime)하면 latencyMs 뒤에 들리므로, 들리는 순간 = 화면의 그 순간
//  - 소리를 예약할 때 "아직 늦지 않았는지"는 soundNow()(= now + latencyMs)로 따진다

export class GameClock {
  constructor(audio) {
    this.audio = audio;
    this.useAudio = null;
    this.offset = 0;
    this.last = 0;
    this.latencyMs = 0;
  }

  now() {
    const useAudio = this.audio.ready;
    const raw = useAudio ? this.audio.now() * 1000 : performance.now();
    if (useAudio !== this.useAudio) {
      this.offset = (this.useAudio === null ? 0 : this.last) - raw;
      this.useAudio = useAudio;
    }
    this.last = raw + this.offset;
    return this.last - this.latencyMs;
  }

  // 소리 예약 기준 시각: 지금 예약하면 들리는 순간의 게임 시각 (Day 17)
  soundNow() {
    return this.now() + this.latencyMs;
  }

  // 게임 시각(ms) → 오디오 시각(초). 소리를 정확한 순간에 예약할 때 쓴다.
  toAudioTime(ms) {
    return this.useAudio ? (ms - this.offset) / 1000 : null;
  }
}
