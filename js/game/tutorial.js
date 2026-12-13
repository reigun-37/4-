// 튜토리얼 (Day 26). 그리기와 판정은 모른다. 안내를 띄울 때와 버튼 위치만 관리한다.
//  - 메뉴 아래쪽 "튜토리얼" 버튼으로 연다 (?play=1&tutorial=1, 6키는 &mode=6). 처음 켤 때 자동으로 나오지는 않음
//  - 채보의 "guides"(안내) 박자에 있는 노트가 반쯤 왔을 때 게임을 잠깐 멈추고 안내 글자를 보여 줌
//    (첫 탭 노트, 첫 롱노트, 4면은 폰 돌려 잡기). "계속"을 누르면 3·2·1 뒤 이어서, "건너뛰기"는 메뉴로
//  - 끝나면 채보의 "endText"(저전력 모드 안내 포함)와 다시 하기·메뉴로 버튼
//  - 실패 없음(게이지가 0%가 돼도 FAIL 아님), 최고 기록 안 남김
// 좌표는 모두 배치 좌표 (가로 6키는 눕혀 든 화면 기준)

export const GUIDE_ITEMS = [
  { id: 'continue', label: '계속' },
  { id: 'skip', label: '건너뛰기' },
];
export const END_ITEMS = [
  { id: 'retry', label: '다시 하기' },
  { id: 'menu', label: '메뉴로' },
];

export class Tutorial {
  constructor(cfg) {
    this.cfg = cfg;     // config.tutorial { freezeAt }
    this.reset();
  }

  reset() {
    this.next = 0;      // 다음에 띄울 안내 번호
    this.showing = null; // 지금 보이는 안내 { text, end }
  }

  // 매 프레임: 안내 박자의 노트가 freezeAt(0.5 = 반쯤)만큼 왔으면 멈출 안내를 돌려줌 (없으면 null)
  due(guides, startAt, now, travelMs) {
    const g = guides[this.next];
    if (!g || this.showing) return null;
    if (now < startAt + g.time - travelMs * (1 - this.cfg.freezeAt)) return null;
    this.next++;
    this.showing = { text: g.text, end: false };
    return this.showing;
  }

  showEnd(text) { if (!this.showing) this.showing = { text, end: true }; }
  hide() { this.showing = null; }

  // 버튼 위치: 화면 아래쪽에 나란히 (가로 화면은 좀 더 좁게)
  buttons(layout) {
    if (!this.showing) return null;
    const items = this.showing.end ? END_ITEMS : GUIDE_ITEMS;
    const { width: w, height: h } = layout;
    const short = Math.min(w, h);
    const bh = Math.max(44, short * 0.1);
    const gap = bh * 0.3;
    const bw = Math.min((w > h ? w * 0.4 : w * 0.8) / 2, 160);
    const x0 = w / 2 - bw - gap / 2;
    const y = (w > h ? h * 0.78 : h * 0.66) - bh / 2;
    return items.map((it, i) => ({ ...it, x: x0 + i * (bw + gap), y, w: bw, h: bh }));
  }

  hitButton(layout, x, y) {
    return (this.buttons(layout) ?? []).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
  }
}
