// 키 반응음 (Day 9에 main.js에서 분리). 판정과 상관없이 같은 소리 (config.hitSound에서 바꿈).

export class HitSound {
  constructor(audio, clock, cfg) {
    this.audio = audio;
    this.clock = clock;
    this.cfg = cfg;
  }

  // 손으로 누를 때: 소리 잠금을 풀고 바로 소리
  tap() {
    const { audio } = this;
    const p = audio.unlock();
    const { freq, durationSec, volume } = this.cfg;
    const play = () => audio.beep(freq, durationSec, null, volume);
    if (audio.ready) {
      play();
    } else {
      p.then(play).catch(() => {});
    }
  }

  // 자동 플레이: 노트 시각(게임 시각 ms)에 맞춰 오디오에 예약 (손으로 칠 때와 같은 소리)
  at(ms) {
    const { freq, durationSec, volume } = this.cfg;
    this.audio.beep(freq, durationSec, this.clock.toAudioTime(ms), volume);
  }
}
