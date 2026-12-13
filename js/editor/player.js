// 곡 재생 (Day 29 에디터).
//  - 1배 속도: Web Audio로 재생해서 재생 위치를 오디오 시계로 정확히 안다.
//  - 느리게(0.75배, 0.5배): 음 높이가 그대로이도록 브라우저의 오디오 요소(preservesPitch)로 재생한다 (Day 29 보완).
//    이때 위치는 오디오 요소의 시간으로 읽는다 (1배보다 아주 조금 덜 정확하지만 듣고 확인하는 용도라 충분).
// 메트로놈: 재생 중 박자선마다 클릭(마디 첫 박은 높은 소리)을 조금 미리 예약해 둔다 (editor.js).

export class Player {
  constructor(ctx) {
    this.ctx = ctx;
    this.buffer = null;
    this.url = null; // 느리게 재생용 음원 주소 (원본 파일, 또는 시험 비트를 wav로 바꾼 것)
    this.el = null; // 느리게 재생 중인 오디오 요소
    this.src = null;
    this.playing = false;
    this.rate = 1;
    this.pausedAt = 0; // 멈춘 위치(초)
    this.startCtx = 0; // 재생을 시작한 오디오 시각
    this.startPos = 0; // 재생을 시작한 곡 위치
    this.onEnd = null;
    this.fallback = 60; // 음악을 아직 안 열었을 때 움직일 수 있는 길이(초) (Day 30: 음악 없이도 노트 보기·고치기)
  }

  get duration() {
    return this.buffer ? this.buffer.duration : this.fallback;
  }

  // 지금 곡 위치(초)
  get pos() {
    if (!this.playing) return this.pausedAt;
    if (this.el) return Math.min(this.duration, this.el.currentTime);
    return Math.min(this.duration, this.startPos + (this.ctx.currentTime - this.startCtx) * this.rate);
  }

  // blob: 원본 파일 (없으면 buffer를 wav로 만들어 씀)
  setBuffer(buf, blob = null) {
    this.stop();
    this.buffer = buf;
    this.pausedAt = 0;
    if (this.url) URL.revokeObjectURL(this.url);
    this.blob = blob ?? toWav(buf); // 게임에서 해보기(Day 31)에도 넘김
    this.url = URL.createObjectURL(this.blob);
  }

  play() {
    if (!this.buffer || !this.ctx || this.playing) return;
    if (this.pausedAt >= this.duration - 0.01) this.pausedAt = 0;
    this.playing = true;
    if (this.rate !== 1) return this.playSlow();
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.connect(this.ctx.destination);
    this.startCtx = this.ctx.currentTime + 0.03;
    this.startPos = this.pausedAt;
    src.start(this.startCtx, this.pausedAt);
    src.onended = () => {
      if (this.src !== src) return;
      this.finish();
    };
    this.src = src;
  }

  playSlow() {
    const el = new Audio(this.url);
    el.preservesPitch = true;
    el.webkitPreservesPitch = true;
    el.mozPreservesPitch = true;
    el.playbackRate = this.rate;
    el.currentTime = this.pausedAt;
    el.onended = () => { if (this.el === el) this.finish(); };
    this.el = el;
    el.play().catch(() => { if (this.el === el) { this.el = null; this.playing = false; } });
  }

  finish() {
    this.playing = false;
    this.pausedAt = this.duration;
    this.src = null;
    this.el = null;
    this.onEnd?.();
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
    if (this.el) {
      this.el.pause();
      this.el = null;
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

  // 곡 위치 sec초가 울릴 오디오 시각 (메트로놈 예약용)
  ctxTimeOf(sec) {
    if (this.el) return this.ctx.currentTime + (sec - this.pos) / this.rate;
    return this.startCtx + (sec - this.startPos) / this.rate;
  }
}

// AudioBuffer → wav 파일 (16비트). 시험 비트를 느리게 재생할 때 씀
function toWav(buf) {
  const ch = buf.numberOfChannels, rate = buf.sampleRate, n = buf.length;
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    const v = Math.max(-1, Math.min(1, data[c][i]));
    out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    o += 2;
  }
  return new Blob([out], { type: 'audio/wav' });
}
