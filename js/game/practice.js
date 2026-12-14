// 연습 모드 (Day 27). 채보의 한 구간(마디 단위)만 골라서 친다. 그리기와 판정은 모른다.
//  - 곡 선택(select.html)의 시작 전 확인에서 "연습"을 누르면 시작·끝 마디 고르기 (Day 52. 처음엔 옛 메뉴 js/menu.js)
//  - 게임은 ?play=1&song=…&chart=…&practice=1&from=시작마디&to=끝마디 로 연다
//  - 실패 없음, 기록 안 남김. 구간이 끝나면 정확도·판정별 개수와 메인 메뉴·다시 하기·구간 다시 고르기
// 마디 = 4박 (config.practice.beatsPerBar). 1마디 = 0박~4박 전. 곡 중간에 BPM이 바뀌어도(bpms, Day 30) 마디는 박자 수로 셈
import { tempoFromChart } from '../chart/tempo.js';

// 메뉴용: 채보 파일(JSON 그대로)에서 전체 마디 수, 구간의 노트 수와 시간(초)
export function barInfo(raw, from, to, beatsPerBar) {
  const notes = Array.isArray(raw.notes) ? raw.notes : [];
  const last = notes.reduce((m, n) => Math.max(m, n.end ?? n.beat ?? 0), 0);
  const bars = Math.floor(last / beatsPerBar) + 1;
  const b0 = (from - 1) * beatsPerBar, b1 = to * beatsPerBar;
  const count = notes.filter((n) => n.beat >= b0 && n.beat < b1).length;
  const tempo = tempoFromChart(raw);
  const sec = (b) => tempo.beatToSec(b);
  return { bars, count, startSec: sec(b0), endSec: sec(b1) };
}

// 게임용: 읽은 채보(loadChart 결과)에서 from~to 마디에 시작하는 노트만 남기고, 구간 시작이 채보 0초가 되게 당긴다.
// 구간 안에서 시작한 롱노트는 끝까지 그대로 둔다. 메트로놈도 같이 당겨져 박자가 맞음
export function cutSection(chart, from, to, beatsPerBar) {
  const ms = (beat) => chart.beatMs(beat);
  const t0 = ms((from - 1) * beatsPerBar), t1 = ms(to * beatsPerBar);
  const eps = 1;
  const notes = chart.notes.filter((n) => n.time >= t0 - eps && n.time < t1 - eps).map((n) => {
    const out = { ...n, time: n.time - t0 };
    if (n.type === 'long') Object.assign(out, { endTime: n.endTime - t0, ticks: n.ticks.map((t) => t - t0) });
    return out;
  });
  // 기믹 (Day 36): 구간과 겹치는 것만 남기고 같이 당김 (구간 앞에서 시작한 기믹은 구간 시작부터 걸려 있음)
  const gimmicks = (chart.gimmicks ?? []).filter((g) => g.endTime > t0 && g.time < t1)
    .map((g) => ({ ...g, time: g.time - t0, endTime: g.endTime - t0, ...(g.cells && { cells: g.cells.map((t) => t - t0) }) }));
  return {
    ...chart,
    gimmicks,
    offset: chart.offset - t0 / 1000,
    beatMs: (b) => chart.beatMs(b) - t0,
    notes,
    end: notes.reduce((m, n) => Math.max(m, n.endTime ?? n.time), 0),
  };
}
