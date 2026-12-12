// 게임 설정값. 숫자는 코드에 직접 쓰지 말고 여기서 관리한다 (계획서 3장 설계 원칙 5).

export const VERSION = 'Day 0 (소리 수정)';

export const config = {
  // 판정 기준 (ms). Day 3에서 사용.
  judge: { perfect: 50, great: 100, good: 150 },
  // 노트 도달 시간 (ms). Day 2에서 사용.
  noteTravelMs: 900,
  // 소리 지연 보정 (ms). Day 17에서 사용.
  audioOffsetMs: 0,
};
