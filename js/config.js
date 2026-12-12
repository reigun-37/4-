// 게임 설정값. 숫자는 코드에 직접 쓰지 말고 여기서 관리한다 (계획서 3장 설계 원칙 5).

// 버전 글자는 index.html의 <meta name="build">에서 읽는다 (새 버전 자동 불러오기와 같은 값을 쓰도록).
export const VERSION = document.querySelector('meta[name="build"]')?.content ?? '?';

export const config = {
  // 판정 기준 (ms). Day 3에서 사용.
  judge: { perfect: 50, great: 100, good: 150 },
  // 노트 도달 시간 (ms): 중앙에서 판정선까지 걸리는 시간. 범위 500~1500, 기본 700.
  // 주소 뒤에 ?travel=500 처럼 붙이면 그 값으로 바로 시험해 볼 수 있다.
  noteTravelMs: 700,
  // 판정선을 지난 노트가 더 날아가다 사라지는 시간 (ms). Day 3부터는 Miss 처리와 함께 쓴다.
  notePassMs: 120,
  // 데모 모드 (Day 2 확인용): 박자에 맞춰 노트를 계속 만든다
  demo: { bpm: 120, stepBeats: 0.5, chordChance: 0.15, hitSound: false },
  // 원근 깊이: 클수록 중앙에서 더 작게 생겨 가까워질수록 급하게 커짐 (설계 원칙 3)
  perspectiveDepth: 8,
  // 노트 두께 (판정선 도착 시, px)
  noteThickness: 14,
  // 레인 구분 보조 (기본 꺼짐, Day 23 설정 화면에서 켜고 끌 수 있게 연결)
  laneStripes: false, // 바닥 줄무늬: 레인을 하나 걸러 아주 연하게 칠함
  laneLights: false,  // 노트 레인 빛: 노트가 날아가는 레인을 그 면 색으로 은은하게 밝힘
  // 소리 지연 보정 (ms). Day 17에서 사용.
  audioOffsetMs: 0,
};

// 화면 배치 값 (Day 9에 data/layout.json으로 옮긴다).
export const layoutConfig = {
  // 면별 레인 개수 (모서리 칸은 두 면이 함께 쓰므로 서로 다른 키는 16개)
  lanes: { top: 4, bottom: 4, left: 6, right: 6 },
  // 안전 영역(노치·홈 바) 바깥에 추가로 두는 여백 (px)
  edgeMargin: 16,
  // 화면 끝 → 판정선 거리: 화면 짧은 변 대비 비율
  lineInset: 0.10,
  // 누르는 칸이 판정선 안쪽으로 더 들어오는 길이: 화면 짧은 변 대비 비율
  touchInward: 0.06,
  // 판정선 굵기 (px)
  lineWidth: 3,
  // 중앙 생성 영역 반지름: 화면 짧은 변 대비 비율
  spawnRadius: 0.06,
  // 화면 가장자리 색 띠 두께 (px)
  edgeBar: 6,
  // 면별 색
  colors: { top: '#ff5c7a', bottom: '#4fd1ff', left: '#ffd166', right: '#7cf29c' },
};
