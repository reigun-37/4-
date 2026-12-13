// 자동 플레이 봇 (Day 5). 주소 뒤에 ?auto=1 을 붙이면 켜진다.
// 채보의 노트 시각(time)에 정확히 맞춰 대신 눌러 준다 → 정상이라면 모든 노트가 Perfect.
// 이후 Day마다 "고친 뒤에도 판정·박자가 그대로인지" 확인하는 회귀 테스트 도구로 쓴다.
//
// 화면 프레임은 1/60초 간격이라 프레임 시각에 누르면 최대 16ms 늦는다.
// 그래서 누른 시각을 "프레임 시각"이 아니라 "노트 시각" 그대로 판정에 넘긴다 (사람이 정확히 친 것과 같음).
// 타격음은 소리가 늦지 않도록 노트 시각보다 조금 먼저(soundLeadMs) 오디오에 예약해 둔다.

export class AutoPlayer {
  constructor(cfg) {
    this.soundLeadMs = cfg.soundLeadMs;
  }

  // notes: 게임 노트 목록, now: 지금 게임 시각(ms)
  // onSound(note): 소리를 예약할 노트 / onPress(note): 지금 누를 노트 (판정은 호출한 쪽에서 note.time으로)
  // onRelease(note): 롱노트 끝점이 되어 뗄 노트 (Day 8: 끝까지 누르고 끝점에 정확히 뗌)
  // soundNow: 소리 예약 기준 시각 (소리 지연 보정 Day 17, 없으면 now)
  update(notes, now, onSound, onPress, onRelease = () => {}, soundNow = now) {
    for (const n of notes) {
      if (n.type === 'long' && n.hold === 'holding' && n.endTime <= now) onRelease(n);
      if (n.judged || n.trap) continue; // 함정(Day 41)은 안 누름
      if (!n.autoSound && n.time - soundNow <= this.soundLeadMs) {
        n.autoSound = true;
        onSound(n);
      }
      if (n.time <= now) onPress(n);
    }
  }
}
