// 채보 읽기 (Day 4). 채보 파일(JSON)을 읽어 게임이 쓰는 노트 목록 { key, time(ms) }으로 바꾼다.
// 형식 설명은 docs/chart-format.md 참고.
//
// 시간 단위: 채보는 박자 단위로 적는다 (Day 4 결정).
//  - "unit": "beat" → 노트마다 "beat"(박자), 채보의 "bpm"과 "offset"(초)으로 초를 계산
//  - "unit": "sec"  → 노트마다 "time"(초). 테스트·비교용으로 읽기만 남겨 둠
// 면·레인:
//  - "side": "top" | "bottom" | "left" | "right", "lane": 1부터 (모서리 칸은 빼고 센다)
//      상·하는 왼쪽→오른쪽, 좌·우는 위→아래 순서
//  - "side": "corner", "lane": 1 좌상 / 2 우상 / 3 좌하 / 4 우하
// 종류("type"): 지금은 "tap"만. 속성("attr"): 나중 기믹용 빈 칸 (있어도 지금은 무시)

const SIDES = ['top', 'bottom', 'left', 'right'];
const CORNERS = { 1: 'TL', 2: 'TR', 3: 'BL', 4: 'BR' };
const SIDE_KO = { top: '상단', bottom: '하단', left: '좌측', right: '우측', corner: '모서리' };

// 채보 파일을 내려받아 확인한다. 문제가 있으면 쉬운 한국어 오류를 던진다.
export async function loadChart(url) {
  let text;
  try {
    const res = await fetch(url, { cache: 'no-cache' }); // 고친 채보가 바로 반영되도록
    if (!res.ok) throw new Error(res.status);
    text = await res.text();
  } catch (e) {
    throw new Error(`채보 파일을 못 찾음 (${url})`);
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error('채보 파일 글자 오류 (쉼표·괄호·따옴표 확인)');
  }
  return checkChart(data);
}

function checkChart(data) {
  const unit = data.unit === 'beat' ? 'beat' : 'sec';
  if (unit === 'beat' && !(data.bpm > 0)) throw new Error('박자 단위 채보에는 bpm 숫자가 필요함');
  if (!Array.isArray(data.notes)) throw new Error('notes 목록이 없음');
  const offset = Number(data.offset) || 0;
  const notes = data.notes.map((n, i) => {
    const where = `${i + 1}번째 노트`;
    const t = unit === 'beat' ? n.beat : n.time;
    if (typeof t !== 'number') throw new Error(`${where}: ${unit === 'beat' ? 'beat' : 'time'} 숫자가 없음`);
    const sec = unit === 'beat' ? offset + (t * 60) / data.bpm : t;
    if (n.side !== 'corner' && !SIDES.includes(n.side)) throw new Error(`${where}: side 이름 오류 (${n.side})`);
    if (!Number.isInteger(n.lane)) throw new Error(`${where}: lane 숫자가 없음`);
    const type = n.type ?? 'tap';
    if (type !== 'tap') throw new Error(`${where}: 지금은 tap 노트만 됨`);
    return { time: sec * 1000, side: n.side, lane: n.lane, type, attr: n.attr ?? null };
  });
  notes.sort((a, b) => a.time - b.time);
  return {
    title: data.title ?? '',
    name: data.chart ?? '',
    difficulty: data.difficulty ?? null,
    unit,
    bpm: data.bpm ?? null,
    notes,
    end: notes.length ? notes[notes.length - 1].time : 0,
  };
}

// 채보의 면·레인을 화면 배치(layout)의 키 번호로 바꾼다.
// 면별 레인 목록(layout.lanes[side])은 양 끝이 모서리 칸이라, 채보 레인 1번 = 목록의 두 번째 칸.
export function chartKey(layout, side, lane) {
  if (side === 'corner') {
    const k = layout.keys.findIndex((key) => key.id === CORNERS[lane]);
    if (k < 0) throw new Error(`모서리 번호는 1~4 (${lane})`);
    return k;
  }
  const list = layout.lanes[side];
  const inner = list.length - 2;
  if (lane < 1 || lane > inner) throw new Error(`${SIDE_KO[side]} 레인은 1~${inner} (${lane})`);
  return layout.keys.indexOf(list[lane]);
}
