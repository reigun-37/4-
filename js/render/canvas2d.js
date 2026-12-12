// Canvas 2D 렌더러. 화면 그리기만 담당하고 게임 로직은 모른다.
// 나중에 WebGL로 바꿀 때는 같은 메서드를 가진 다른 렌더러를 만들어 바꿔 끼운다.

export class Canvas2DRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.resize();
  }

  // 고해상도 화면(레티나)에서도 선명하게 그리도록 픽셀 비율을 반영
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // state: 게임 쪽에서 넘겨주는 그릴 정보
  draw(state) {
    const { ctx, width: w, height: h } = this;
    ctx.fillStyle = '#0b0d14';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const size = Math.min(w, h);

    // 4면 방향 표시 (상·하·좌·우 색 구분)
    const sides = [
      { color: '#ff5c7a', x: cx, y: 0, rw: size * 0.5, rh: 6 },          // 상
      { color: '#4fd1ff', x: cx, y: h - 6, rw: size * 0.5, rh: 6 },      // 하
      { color: '#ffd166', x: 0, y: cy, rw: 6, rh: size * 0.6 },          // 좌
      { color: '#7cf29c', x: w - 6, y: cy, rw: 6, rh: size * 0.6 },      // 우
    ];
    for (const s of sides) {
      ctx.fillStyle = s.color;
      if (s.rh === 6) ctx.fillRect(s.x - s.rw / 2, s.y, s.rw, s.rh);
      else ctx.fillRect(s.x, s.y - s.rh / 2, s.rw, s.rh);
    }

    // 터치할 때 퍼지는 원 (중앙에서 생성되는 느낌 확인용)
    const pulse = state.pulse;
    if (pulse > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.45 * (1 - pulse) + 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 글자 UI: 중앙에 연하게 (설계 원칙 6)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `bold ${Math.round(size * 0.08)}px system-ui, sans-serif`;
    ctx.fillText('4면 리듬게임', cx, cy - size * 0.08);

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = `${Math.round(size * 0.04)}px system-ui, sans-serif`;
    ctx.fillText(state.message, cx, cy + size * 0.02);
    ctx.fillText(`터치 ${state.taps}회`, cx, cy + size * 0.08);

    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = `${Math.round(size * 0.03)}px system-ui, sans-serif`;
    ctx.fillText(`${state.version} · ${Math.round(w)}×${Math.round(h)}`, cx, cy + size * 0.15);
    ctx.fillText(`소리: ${state.audioState}`, cx, cy + size * 0.20);
  }
}
