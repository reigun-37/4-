// 최고 기록 (Day 25). 채보마다 최고 점수·최고 랭크·풀콤보 여부를 이 폰(브라우저)에 저장한다.
//  - 자동 플레이 결과는 넣지 않음, 실패(F)한 판도 넣지 않음 (성공한 판만)
//  - 세 가지는 따로따로 가장 좋은 값을 남김 (점수는 최고 점수, 랭크는 최고 랭크, 풀콤보는 한 번이라도 했으면)
//  - 풀콤보: 콤보가 한 번도 안 끊김 (최대 콤보 = 전체 판정 수)
// 곡 선택 화면에는 간략하게만 보여 준다 (나중 UI 대개편 때 기록 표시를 다시 고려)

const KEY = 'rhythm4.records';
const RANK_ORDER = ['SSS', 'S', 'A', 'B', 'C', 'D'];

export const recordId = (songId, chartId) => `${songId}/${chartId}`;

export function loadRecords() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch (e) { return {}; }
}

// 한 판 결과를 기록에 반영. 바뀌었으면 true
export function saveRecord(id, { score, rank, fullCombo }) {
  const all = loadRecords();
  const old = all[id];
  const better = (a, b) => (RANK_ORDER.indexOf(a) < RANK_ORDER.indexOf(b) ? a : b);
  const rec = old
    ? { score: Math.max(old.score, score), rank: better(rank, old.rank), fc: old.fc || fullCombo }
    : { score, rank, fc: fullCombo };
  all[id] = rec;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { return false; }
  return true;
}
