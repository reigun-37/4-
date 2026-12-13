// 곡 재생 (Day 29 에디터). Web Audio로 재생해서 재생 위치를 오디오 시계로 정확히 안다.
// 느리게 재생(0.75배, 0.5배)은 음 높이도 같이 낮아진다 (박자 확인용이라 그대로 둠).
// 메트로놈: 재생 중 박자선마다 클릭(마디 첫 박은 높은 소리)을 조금 미리 예약해 둔다.

export class Player {
  constructor(ctx) {
    this.ctx = ctx;
    this.buffer = null;
    this.src = null;
    this.playing = false;
    this.rate = 1;
    this.pausedAt = 0; // 멈춘 위치(초)
    this.startCtx = 0; // 재생을 시작한 오디오 시각
    this.startPos = 0; // 재생을 시작한 곡 위치
    this.onEnd = null;
  }

  get duration() {
    return this.buffer ? this.buffer.duration : 0;
  }

  // 지금 곡 위치(초)
  get pos() {
    if (!this.playing) return this.pausedAt;
    return Math.min(this.duration, this.startPos + (this.ctx.currentTime - this.startCtx) * this.rate);
  }

  setBuffer(buf) {
    this.stop();
    this.buffer = buf;
    this.pausedAt = 0;
  }

  play() {
    if (!this.buffer || this.playing) return;
    if (this.pausedAt >= this.duration - 0.01) this.pausedAt = 0;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.playbackRate.value = this.rate;
    src.connect(this.ctx.destination);
    this.startCtx = this.ctx.currentTime + 0.03;
    this.startPos = this.pausedAt;
    src.start(this.startCtx, this.pausedAt);
    src.onended = () => {
      if (this.src !== src) return;
      this.playing = false;
      this.pausedAt = this.duration;
      this.src = null;
      this.onEnd?.();
    };
    this.src = src;
    this.playing = true;
  }

  pause() {
    if (!this.playing) return;
    this.pausedAt = this.pos;
    this.stop();
  }

  stop() {
    if (this.src) {
      const s = this.src;
      this.src = null;
      try { s.stop(); } catch (e) { /* 이미 끝남 */ }
    }
    this.playing = false;
  }

  seek(sec) {
    const was = this.playing;
    this.pause();
    this.pausedAt = Math.max(0, Math.min(this.duration, sec));
    if (was) this.play();
  }

  setRate(r) {
    const was = this.playing;
    this.pause();
    this.rate = r;
    if (was) this.play();
  }

  // 곡 위치 sec초가 울릴 오디오 시각
  ctxTimeOf(sec) {
    return this.startCtx + (sec - this.startPos) / this.rate;
  }
}
