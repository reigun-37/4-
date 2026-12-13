// 채보 읽기 (Day 4). 채보 파일(JSON)을 읽어 게임이 쓰는 노트 목록 { key, time(ms) }으로 바꾼다.
// 형식 설명은 docs/chart-format.md 참고.
//
// 시간 단위: 채보는 박자 단위로 적는다 (Day 4 결정).
//  - "unit": "beat" → 노트마다 "beat"(박자), 채보의 "bpm"과 "offset"(초)으로 초를 계산
//      곡 중간에 BPM이 바뀌면 "bpms": [{ "beat": 0, "bpm": 128 }, { "beat": 64, "bpm": 140 }] (Day 30, 에디터가 적음)
//  - "unit": "sec"  → 노트마다 "time"(초). 테스트·비교용으로 읽기만 남겨 둠
// 면·레인:
//  - "side": "top" | "bottom" | "left" | "right", "lane": 1부터 (모서리 칸은 빼고 센다)
//      상·하는 왼쪽→오른쪽, 좌·우는 위→아래 순서
//  - "side": "corner", "lane": 1 좌상 / 2 우상 / 3 좌하 / 4 우하
//  - "side": "six", "lane": 1~6 (왼쪽부터) → 가로 6키 모드(?mode=6) 채보 (Day 13). 4면 채보와 섞어 쓰지 않음
// "metronome": true → 채보가 진행되는 동안 박자마다 클릭 소리 (박자 단위 채보만, Day 11)
// 종류("type"): "tap"(탭), "long"(롱노트, Day 8). 속성("attr"): 나중 기믹용 빈 칸 (있어도 지금은 무시)
// 롱노트 칸 (Day 8):
//  - "end": 끝 박자 (초 단위 채보는 "endTime" 초). 시작보다 뒤여야 함
//  - "tick": 틱 간격(박자). 없으면 config.longNote.tickBeats(기본 1/4박). 에디터(Day 32)에서 노트마다 정함
//      초 단위 채보에서는 틱 간격도 초로 적는다
// 튜토리얼 안내 (Day 26, 없어도 됨):
//  - "guides": [{ "beat": 4, "text": "안내 글자" }] → 그 박자의 노트가 반쯤 왔을 때 게임을 잠깐 멈추고 안내. "\n"은 줄바꿈
//  - "endText": 마지막에 보여 줄 안내 글자
// 기믹 구간 (Day 33 에디터, Day 36부터 게임 동작, 없어도 됨):
//  - "gimmicks": [{ "type": "speed", "beat": 16, "end": 32, "x": 2 }] → 16박부터 32박까지 2배속 (초 단위 채보는 "time"·"endTime")
//      종류와 강도 칸은 docs/chart-format.md "기믹 구간". 실제 효과는 js/game/timeline.js

import { tempoFromChart } from './tempo.js';

const SIDES = ['top', 'bottom', 'left', 'right'];
const CORNERS = { 1: 'TL', 2: 'TR', 3: 'BL', 4: 'BR' };
const GIMMICKS = ['speed', 'stop', 'warp', 'vanish', 'appear', 'perspective', 'swap'];
const SIDE_KO = { top: '상단', bottom: '하단', left: '좌측', right: '우측', corner: '모서리', six: '6키' };

// 채보 파일을 내려받아 확인한다. 문제가 있으면 쉬운 한국어 오류를 던진다.
export async function loadChart(url, defaultTickBeats = 0.25) {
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
  return checkChart(data, defaultTickBeats);
}

// 이미 읽어 둔 채보 내용(JSON 객체)을 확인한다 (Day 30: 에디터의 "게임에서 해보기"는 파일 대신 폰에 저장된 채보를 씀)
export function parseChart(data, defaultTickBeats = 0.25) {
  if (!data || typeof data !== 'object') throw new Error('에디터 채보가 없음 (에디터에서 다시 눌러 주세요)');
  return checkChart(data, defaultTickBeats);
}

function checkChart(data, defaultTickBeats) {
  const unit = data.unit === 'beat' ? 'beat' : 'sec';
  const tempo = unit === 'beat' ? tempoFromChart(data) : null; // 박자 → 초 (BPM 바뀌는 곡 포함, Day 30)
  const beatSec = (b) => tempo.beatToSec(b);
  if (!Array.isArray(data.notes)) throw new Error('notes 목록이 없음');
  const offset = Number(data.offset) || 0;
  const notes = data.notes.map((n, i) => {
    const where = `${i + 1}번째 노트`;
    const t = unit === 'beat' ? n.beat : n.time;
    if (typeof t !== 'number') throw new Error(`${where}: ${unit === 'beat' ? 'beat' : 'time'} 숫자가 없음`);
    const sec = unit === 'beat' ? beatSec(t) : t;
    if (n.side !== 'corner' && n.side !== 'six' && !SIDES.includes(n.side)) throw new Error(`${where}: side 이름 오류 (${n.side})`);
    if (!Number.isInteger(n.lane)) throw new Error(`${where}: lane 숫자가 없음`);
    const type = n.type ?? 'tap';
    if (type !== 'tap' && type !== 'long') throw new Error(`${where}: type은 tap 또는 long (${type})`);
    const out = { time: sec * 1000, side: n.side, lane: n.lane, type, attr: n.attr ?? null };
    if (n.attr === 'stop' && n.at != null) {
      // 정지 노트 (Day 46 보완): 기다릴 자리 at (오는 길 %, 10~90)
      if (!(typeof n.at === 'number' && n.at > 0 && n.at < 100)) throw new Error(`${where}: 정지 at은 0~100 사이 숫자`);
      out.at = n.at;
    }
    if (type === 'long') {
      const e = unit === 'beat' ? n.end : n.endTime;
      const eName = unit === 'beat' ? 'end' : 'endTime';
      if (typeof e !== 'number') throw new Error(`${where}: 롱노트에 ${eName} 숫자가 없음`);
      if (e <= t) throw new Error(`${where}: 롱노트 ${eName}가 시작보다 뒤여야 함`);
      const tick = n.tick ?? (unit === 'beat' ? defaultTickBeats : (defaultTickBeats * 60) / (data.bpm || 120));
      if (!(typeof tick === 'number' && tick > 0)) throw new Error(`${where}: tick은 0보다 큰 숫자`);
      const toMs = (v) => (unit === 'beat' ? beatSec(v) : v) * 1000;
      out.endTime = toMs(e);
      out.tick = tick;
      // 틱 시각: 시작부터 tick 간격마다, 끝점 전까지 (끝점과 겹치는 틱은 끝 판정이 대신함)
      out.ticks = [];
      for (let k = 1; t + k * tick < e - 1e-6; k++) out.ticks.push(toMs(t + k * tick));
    }
    return out;
  });
  notes.sort((a, b) => a.time - b.time);
  const guides = (Array.isArray(data.guides) ? data.guides : []).map((g, i) => {
    const t = unit === 'beat' ? g.beat : g.time;
    if (typeof t !== 'number' || typeof g.text !== 'string') throw new Error(`${i + 1}번째 안내: 박자 숫자나 text가 없음`);
    return { time: (unit === 'beat' ? beatSec(t) : t) * 1000, text: g.text };
  }).sort((a, b) => a.time - b.time);
  const gimmicks = (Array.isArray(data.gimmicks) ? data.gimmicks : []).map((g, i) => {
    const where = `${i + 1}번째 기믹`;
    if (!GIMMICKS.includes(g.type)) throw new Error(`${where}: type 이름 오류 (${g.type})`);
    const a = unit === 'beat' ? g.beat : g.time;
    const b = unit === 'beat' ? g.end : g.endTime;
    if (typeof a !== 'number' || typeof b !== 'number') throw new Error(`${where}: 시작·끝 숫자가 없음`);
    if (b <= a) throw new Error(`${where}: 끝이 시작보다 뒤여야 함`);
    if (g.type === 'speed' && !(typeof g.x === 'number' && g.x > 0)) throw new Error(`${where}: 변속 x는 0보다 큰 숫자`);
    const { beat, end, time, endTime, ...rest } = g;
    const toMs = (v) => (unit === 'beat' ? beatSec(v) : v) * 1000;
    const out = { ...rest, time: toMs(a), endTime: toMs(b) };
    if (g.type === 'warp') {
      // 워프 (Day 37): grid비트마다 한 칸(4비트 = 1박, 8비트 = 반 박 …), 구간 시작부터 칸 경계 시각(ms) 목록. 초 단위 채보는 bpm으로
      if (!(typeof g.grid === 'number' && g.grid > 0)) throw new Error(`${where}: 워프 grid는 0보다 큰 숫자`);
      if (!(typeof g.hold === 'number' && g.hold >= 0 && g.hold <= 100)) throw new Error(`${where}: 워프 hold는 0~100`);
      const step = unit === 'beat' ? 4 / g.grid : ((4 / g.grid) * 60) / (data.bpm || 120);
      out.cells = [];
      for (let k = 0; a + k * step < b - 1e-6; k++) out.cells.push(toMs(a + k * step));
      out.cells.push(out.endTime);
    }
    return out;
  }).sort((a, b) => a.time - b.time);
  return {
    gimmicks,                              // 기믹 구간 (Day 36) [{ type, time, endTime(ms), ...강도 }]
    guides,                                // 튜토리얼 안내 (Day 26)
    endText: typeof data.endText === 'string' ? data.endText : '',
    title: data.title ?? '',
    name: data.chart ?? '',
    difficulty: data.difficulty ?? null,
    unit,
    bpm: data.bpm ?? null,
    offset,
    // b박의 채보 시각(ms) (메트로놈·연습 모드 구간용, Day 30부터 BPM 바뀌는 곡도 맞게)
    beatMs: (b) => (tempo ? tempo.beatToSec(b) : offset + (b * 60) / (data.bpm || 120)) * 1000,
    metronome: unit === 'beat' && data.metronome === true, // 메트로놈 클릭 (Day 11 면 전환 시험용)
    notes,
    end: notes.reduce((m, n) => Math.max(m, n.endTime ?? n.time), 0),
  };
}

// 채보의 면·레인을 화면 배치(layout)의 키 번호로 바꾼다.
// 면별 레인 목록(layout.lanes[side])은 양 끝이 모서리 칸이라, 채보 레인 1번 = 목록의 두 번째 칸.
export function chartKey(layout, side, lane) {
  // 가로 6키 모드 (Day 13): 6키 채보는 6키 화면에서만, 4면 채보는 4면 화면에서만
  if (layout.six || side === 'six') {
    if (!layout.six) throw new Error('6키 채보는 주소 뒤 ?mode=6 으로 열어야 함');
    if (side !== 'six') throw new Error(`6키 모드에서는 side가 six여야 함 (${side})`);
    if (!Number.isInteger(lane) || lane < 1 || lane > layout.keys.length) throw new Error(`6키 레인은 1~${layout.keys.length} (${lane})`);
    return lane - 1;
  }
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
