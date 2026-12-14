// 키 반응음 (Day 9에 main.js에서 분리). 판정과 상관없이 같은 소리.
// Day 62 보완 2 (홍섬 님 결정): 삐 소리 → 손뼉(K5). Perfect면 반짝(P1)을 살짝 얹음. 곡 끝 빛기둥은 천사 화음(B7).
// 크기는 config.hitSound(volume, perfect, beam) × 설정의 효과음 크기

import { clap, sparkle, angel } from './sfx.js';

export class HitSound {
  constructor(audio, clock, cfg) {
    this.audio = audio;
    this.clock = clock;
    this.cfg = cfg;
  }

  // 오디오가 켜져 있으면 바로, 아니면 켜진 뒤에
  run(f) {
    const { audio } = this;
    const p = audio.unlock();
    if (audio.ready) f(audio.ctx);
    else p.then(() => f(audio.ctx)).catch(() => {});
  }

  // 손으로 누를 때: 소리 잠금을 풀고 바로 소리
  tap() {
    this.run((ctx) => clap(ctx, ctx.currentTime, this.cfg.volume));
  }

  // 자동 플레이: 노트 시각(게임 시각 ms)에 맞춰 오디오에 예약 (손으로 칠 때와 같은 소리)
  at(ms) {
    const ctx = this.audio.ctx, t = this.clock.toAudioTime(ms);
    if (ctx && t !== null) clap(ctx, Math.max(t, ctx.currentTime), this.cfg.volume);
  }

  // Perfect 반짝. ms가 있으면 그 게임 시각에 예약(자동 플레이), 없으면 바로
  perfect(ms = null) {
    const ctx = this.audio.ctx;
    if (!ctx || !this.audio.ready) return;
    const t = ms === null ? null : this.clock.toAudioTime(ms);
    sparkle(ctx, Math.max(t ?? 0, ctx.currentTime), this.cfg.perfect);
  }

  // 곡 끝 빛기둥 (Day 55의 빛기둥과 함께)
  beam() {
    const ctx = this.audio.ctx;
    if (ctx && this.audio.ready) angel(ctx, ctx.currentTime + 0.02, this.cfg.beam);
  }
}
