// Web Audio API 래퍼. 게임 시계(재생 시각)의 기준이 된다.
// 모바일 브라우저는 사용자의 첫 터치 이후에만 소리를 낼 수 있어서 unlock()을 터치 때 호출한다.

export class AudioEngine {
  constructor() {
    // 메뉴에서 곡을 누를 때 이미 소리를 켜 두었으면 그것을 이어서 씀 (Day 22: 게임 화면이 열리자마자 소리)
    this.ctx = window.__tbAudioCtx ?? null;
    // 틀(app.html, Day 64) 안이면 틀의 소리를 같이 씀 → 앱을 켜고 한 번 눌렀으면 게임에서 또 누를 필요 없음
    if (!this.ctx) { try { if (window.parent !== window && window.parent.__tbAudioCtx) this.ctx = window.__tbAudioCtx = window.parent.__tbAudioCtx; } catch (e) { /* 못 씀 */ } }
  }

  // 터치(touchend/click 등 사용자 동작) 안에서 불러야 한다.
  unlock() {
    if (!this.ctx) {
      // iPhone: 무음 스위치가 켜져 있어도 소리가 나도록 '재생' 모드로 설정 (Safari 16.4+)
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
      } catch (e) { /* 지원 안 하면 무시 */ }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      window.__tbAudioCtx = this.ctx;
    }
    if (this.ctx.state !== 'running') {
      // iOS 예전 버전: 아주 짧은 무음을 한 번 재생해야 소리가 풀린다
      const buf = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
      return this.ctx.resume();
    }
    return Promise.resolve();
  }

  get state() {
    return this.ctx ? this.ctx.state : '없음';
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  // 현재 오디오 시각 (초)
  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  // 짧은 비프음. 소리 출력 확인용, 데모 모드에서는 노트 도착 소리.
  // when: 소리를 낼 오디오 시각(초). 없으면 바로.
  beep(freq = 880, durationSec = 0.08, when = null, volume = 0.3) {
    if (!this.ctx || volume <= 0) return; // 효과음 크기 0%면 소리 없음 (Day 23)
    const t = Math.max(when ?? 0, this.ctx.currentTime);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + durationSec);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + durationSec);
  }
}
