// 게임 시계 (ms). 소리가 켜져 있으면 오디오 재생 시각(AudioContext.currentTime)을 기준으로 하고,
// 소리 잠금이 풀리기 전에는 화면 시계(performance.now)로 대신 흐른다.
// 기준이 바뀌는 순간에도 시간이 튀지 않게 이어 붙인다.

export class GameClock {
  constructor(audio) {
    this.audio = audio;
    this.useAudio = null;
    this.offset = 0;
    this.last = 0;
  }

  now() {
    const useAudio = this.audio.ready;
    const raw = useAudio ? this.audio.now() * 1000 : performance.now();
    if (useAudio !== this.useAudio) {
      this.offset = (this.useAudio === null ? 0 : this.last) - raw;
      this.useAudio = useAudio;
    }
    this.last = raw + this.offset;
    return this.last;
  }

  // 게임 시각(ms) → 오디오 시각(초). 소리를 정확한 순간에 예약할 때 쓴다.
  toAudioTime(ms) {
    return this.useAudio ? (ms - this.offset) / 1000 : null;
  }
}
