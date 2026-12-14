import { rankOf } from './result.js';
import { swapLayout } from './swap.js';

// 화면 표시 정보 만들기 (Day 9에 main.js에서 분리).
// 게임 상태(ChartPlay)를 읽어서 렌더러가 그릴 값(state)으로 바꾼다. 판정·점수는 바꾸지 않는다.
//  - 노트 진행도 t (0=중앙, 1=판정선): 스크롤 맵으로 계산 (변속·정지 기믹이 판정을 흔들지 않게)
//  - 판정선 번쩍임, 가운데 글자(판정·콤보·점수), 아래 안내 글자, 끝난 뒤 결과

export function updateView(state, play, now, config, opts) {
  // 롱노트 틱 번쩍임(soft)은 누르고 있는 동안 계속 나오므로 연하게
  // 레이저 발사 (Day 43): 0.2초 동안 진하게 시작해서 사라짐
  state.lasers = (play.lasers ?? []).map((l) => ({ key: l.key, a: Math.max(0, 1 - (now - l.at) / config.laser.ms) * config.laser.alpha }));
  // 빛 조각 (Day 67): k = 0(막 튐)~1(사라짐). 설정에서 끄면 없음
  state.sparks = state.sparksOn === false ? [] : (play.sparks ?? []).filter((f) => now >= f.at).map((f) => ({ key: f.key, k: (now - f.at) / config.sparks.ms, big: f.big, seed: f.seed }));
  state.flashes = play.flashes.map((f) => ({ key: f.key, a: (1 - (now - f.at) / config.hitFlashMs) * (f.soft ? 0.35 : 1) }));

  const { travelMs } = opts;
  const sNow = play.scroll.pos(now);
  state.notes = [];
  // 남은 스크롤 거리 / 도달 시간 → 0(중앙) ~ 1(판정선), 판정선을 지나면 1보다 큼
  const progress = (time) => 1 - (play.scroll.pos(time) - sNow) / travelMs;
  // 배니시·어페어 (Day 38): 진행도 p에서 보이는 정도 (0~1). 사라지는 지점 바로 앞 fadeMs만큼 스르륵 사라지고,
  //  나타나는 지점부터 fadeMs만큼 스르륵 나타남
  const fw = (config.gimmick?.fadeMs ?? 0) / travelMs;
  const seen = (sight, p) => {
    if (!sight) return 1;
    const v = fw > 0 ? (sight.vanish - p) / fw : p < sight.vanish ? 1 : 0;
    const a = fw > 0 ? (p - sight.appear) / fw : p >= sight.appear ? 1 : 0;
    return Math.max(0, Math.min(1, v, a));
  };
  const tl = play.timeline;
  // 원근 변화 (Day 39): 기울기만큼 소실점을 위아래로 옮긴 자리 (그리기만 바뀌고 판정선·누르는 칸은 그대로). 기울기 0이면 null
  //  4면: 가운데 점이 위 판정선 쪽으로, 가로 6키: 소실점이 판정선에서 멀어지는 쪽으로 (기울기 × tiltScale × 판정선까지 거리)
  const tilt = tl?.tiltAt(now) ?? 0;
  state.vp = null;
  // 레인 교환 (Day 40): 키(누르는 칸·노트 레인)를 옮긴 배치. 그리기와 터치가 같이 씀. 안 걸려 있으면 null
  state.swapLayout = null;
  if (tl && state.layout) {
    const L2 = swapLayout(state.layout, tl.swapsAt(now));
    if (L2 !== state.layout) state.swapLayout = L2;
  }
  if (tilt && state.layout) {
    const L = state.layout, k = tilt * (config.gimmick?.tiltScale ?? 0.6);
    if (L.six) state.vp = { x: L.vanish.x, y: L.vanish.y - k * (L.judgeY - L.vanish.y) };
    else state.vp = { x: L.center.x, y: L.center.y - k * (L.center.y - L.lines.top.y1) };
  }
  for (const n of play.notes) {
    let t = progress(n.time);
    if (t < 0) continue; // 아직 생성 전
    const sight = tl?.sight(n.time) ?? null;
    if (n.type === 'long') {
      // 롱노트: 시작(머리)~끝(꼬리) 사이를 띠로. 누르는 동안 머리는 판정선에 붙어 있음
      const active = n.hold === 'holding' || n.hold === 'released';
      const broken = n.hold === 'broken' || n.hold === 'missed';
      const maxT = 1 + config.notePassMs / travelMs; // 실패한 롱노트 머리가 너무 멀리 가지 않게
      t = active ? Math.min(t, 1) : Math.min(t, maxT);
      const tEnd = Math.max(0, progress(n.endTime));
      const over = (now - n.endTime) / config.notePassMs;
      let fade = Math.min(1, t * 8);
      if (broken) fade = 0.35 * (over > 0 ? Math.max(0, 1 - over) : 1);
      const out = { key: n.key, t, tEnd, fade, long: true, holding: n.hold === 'holding' };
      // 탭→롱 (Day 41): 한 번이라도 누르기 전에는 탭처럼 (몸통·꼬리 숨김)
      if (n.tapToLong) {
        if (n.hold === 'holding' || n.hold === 'released') n.revealed = true;
        if (!n.revealed) { out.bodyT = 0; out.bodyTEnd = 1; out.tailFade = 0; }
      }
      if (sight && !(n.tapToLong && !n.revealed)) {
        // 머리·꼬리는 각자 자리에서 스르륵, 몸통은 보이는 범위(나타나는 지점 ~ 사라지는 지점)만 잘라서
        out.headFade = seen(sight, t);
        out.tailFade = seen(sight, tEnd);
        out.bodyT = Math.min(t, sight.vanish);
        out.bodyTEnd = Math.max(tEnd, sight.appear);
      }
      state.notes.push(out);
      continue;
    }
    const over = (now - n.time) / config.notePassMs;
    const fade = over > 0 ? Math.max(0, 1 - over) * 0.6 : Math.min(1, t * 8);
    const out = { key: n.key, t, fade: fade * seen(sight, t) };
    if (n.trap) out.trap = config.trap.color;
    if (n.laser) out.laser = true; // 레이저 (Day 43): 하얀 빛 테두리 // 함정 (Day 41): 어두운 빨강 + X (렌더러가 이 색으로)
    // 롱→탭 (Day 41): 누르기 전에는 롱노트처럼 몸통·꼬리를 그림 (판정은 탭 하나)
    if (n.fakeEnd != null && !n.judged) {
      Object.assign(out, { long: true, tEnd: Math.max(0, progress(n.fakeEnd)), holding: false });
      if (sight) Object.assign(out, { fade, headFade: seen(sight, t), tailFade: seen(sight, out.tEnd), bodyT: Math.min(t, sight.vanish), bodyTEnd: Math.max(out.tEnd, sight.appear) });
    }
    state.notes.push(out);
  }
  // 먼(작은) 노트부터 그려서 가까운 노트가 위에 오게
  state.notes.sort((a, b) => a.t - b.t);

  // 가운데 글자: 판정(잠깐 보였다 사라짐), 빠름·느림, 콤보, 점수
  const j = play.judge;
  const age = j.last ? now - j.last.at : Infinity;
  state.hud = {
    judge: age < config.judgeTextMs ? j.last.name : null,
    timing: age < config.judgeTextMs ? j.last.timing : null,
    alpha: age < config.judgeTextMs ? 1 - Math.max(0, age - config.judgeTextMs * 0.5) / (config.judgeTextMs * 0.5) : 0,
    pop: Math.max(0, 1 - age / 120),   // 판정 직후 살짝 커졌다 돌아옴
    combo: j.combo,
    score: j.score,
    gauge: j.gauge,          // 게이지 막대 (Day 24)
    // 타이밍 막대 (Day 60, 설정에서 켰을 때): 최근 친 타이밍 { diff, fade(1→0) }
    hits: state.timingBar ? j.hits.filter((h) => now - h.at < config.timing.bar.showMs && now >= h.at).map((h) => ({ diff: h.diff, fade: 1 - (now - h.at) / config.timing.bar.showMs })) : null,
    hitRange: j.windows[j.windows.length - 1].ms,
    failed: j.failed,
  };
}

// 화면 아래 안내 글자
// soundReady: 소리가 켜져 있는지 (꺼져 있으면 화면을 눌러야 시작, Day 22)
export function statusText(play, opts, soundReady = true) {
  // 시험 배치(?layout=test)일 때는 앞에 표시
  const test = (opts.sixMode ? '가로 6키 · ' : '') + (opts.testLayout ? '시험 배치 · ' : '');
  if (opts.demoMode) {
    return test + (play.demoOn ? '데모 중 · 가운데 누르면 멈춤' : '데모 멈춤 · 가운데 누르면 시작') + ` · ${opts.travelMs / 1000}초`;
  }
  const c = play.chart;
  const name = c ? `${c.name} · ${opts.practice ? `연습 ${opts.practice.from}~${opts.practice.to}마디` : `난이도 ${c.difficulty}`}` : '';
  const auto = test + (opts.autoMode ? '자동 플레이 · ' : '');
  switch (play.status) {
    case 'loading': return '채보 불러오는 중…';
    case 'error': return `채보 오류: ${play.chartError}`;
    case 'ready': return soundReady ? `${auto}${name}` : `${auto}${name} · 화면을 누르면 시작`;
    case 'playing': return `${auto}${name} · ${opts.sixMode ? '오른쪽 위 버튼' : '가운데'} 누르면 일시정지`;
    case 'done': {
      const j = play.judge;
      return `${auto}끝! 최대 콤보 ${j.maxCombo}`;
    }
  }
  return '';
}

// 정확도 (%): 판정 비율의 합 ÷ 전체 노트 수 (Perfect 100%, Great 70%, Good 40%, Bad 10%, Miss 0%). 소수 첫째 자리까지
export function accuracy(j) {
  return j.total > 0 ? (Math.floor((1000 * j.ratioSum) / j.total + 1e-6) / 10).toFixed(1) : '0.0';
}

// 채보가 끝났을 때 결과 화면에 보여 줄 값 (Day 5, Day 11 정확도, Day 24 결과 화면·랭크·실패)
export function resultText(play, config, opts) {
  const j = play.judge;
  const acc = accuracy(j);
  const c = play.chart;
  return {
    title: c ? (opts.practice ? `${c.name} · 연습 ${opts.practice.from}~${opts.practice.to}마디` : `${c.name} · Lv.${c.difficulty}`) : '',
    practice: !!opts.practice,           // 연습 모드 (Day 27): 랭크·점수 대신 "연습 끝"
    auto: opts.autoMode,                 // 자동 플레이로 끝낸 결과면 "자동 플레이" 표시
    failed: j.failed,
    rank: rankOf(j, Number(acc), config.rank),
    score: String(j.score).padStart(7, '0').replace(/\B(?=(\d{3})+$)/g, ','), // 0,962,350 모양
    accuracy: acc,
    combo: `${j.maxCombo}/${j.total}`,
    counts: [...config.judge.map((w) => w.name), config.miss.name].map((n) => ({ name: n, n: j.counts[n] || 0 })),
    fast: j.fast,
    slow: j.slow,
  };
}
