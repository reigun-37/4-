// Web Audio API 래퍼. 게임 시계(재생 시각)의 기준이 된다.
// 모바일 브라우저는 사용자의 첫 터치 이후에만 소리를 낼 수 있어서 unlock()을 터치 때 호출한다.

export class AudioEngine {
  constructor() {
    this.ctx = null;
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  // 현재 오디오 시각 (초)
  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  // 짧은 비프음. Day 0에서는 소리 출력 확인용.
  beep(freq = 880, durationSec = 0.08) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + durationSec);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + durationSec);
  }
}
