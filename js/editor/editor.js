// 채보 에디터. editor.html에서 연다.
// Day 29: 음악 파일 열기(이 기기 안에서만, 어디에도 올라가지 않음)·시험 비트, 재생·멈춤·느리게(음 높이 유지),
//   파형(켜기/끄기, 기본 꺼짐)과 박자선·마디선 보기, BPM·오프셋 맞추기, 메트로놈, 곡 중간 BPM 바꾸기.
// Day 30: 면·칸 격자에 노트 놓기(톡 = 놓기·지우기, 꾹 누른 채 끌기 = 롱노트), 비트 나누기(4~64비트),
//   4면은 가장자리 띠를 눌러 면 바꾸기(고른 면이 아래에 오도록 돌려 본 모양), 가로 6키 채보,
//   폰에 자동 저장, 파일로 저장·불러오기, "게임에서 해보기"(음악 없이 메트로놈, 자동 플레이로 보기).
// Day 31: 실시간 녹음(재생 중 아래 버튼 줄을 두드리면 그 칸에 노트, 길게 = 롱노트, 지연 보정 반영), 되돌리기,
//   음악과 함께 게임에서 해보기(음악은 폰 안 저장소에 잠깐 보관), 지금 위치부터 해보기.
// Day 32: "속성" 분류. 노트를 톡 하면 선택, 탭 노트는 함정·레이저(모서리는 레이저 불가), 롱노트는 탭→롱·롱→탭과 틱 간격.
//   채보 노트의 "attr"("trap" | "laser" | "tapToLong" | "longToTap")와 "tick"(박)으로 저장. 틱은 게임에 바로 반영
// 아래 분류 버튼(박자·노트·속성·파일)을 누르면 그 분류의 버튼만 보인다. 나중에 노트 속성·기믹·채보 정보 분류를 더한다.

import { config, layoutFiles, VERSION } from '../config.js';
import { AudioEngine } from '../audio/audio.js';
import { Tempo, tempoFromChart } from '../chart/tempo.js';
import { readJson } from '../game/layout.js';
import { saveEditorMusic, loadEditorMusic, decodeMusic } from '../audio/music.js';
import { loadLatency } from '../game/latency.js';
import { makePeaks } from './wave.js';
import { Player } from './player.js';
import { makeTestBeat } from './testbeat.js';
import { drawTimeline, areaOf, fmtBpm } from './draw.js';

const E = config.editor;
const BPB = config.metronome.beatsPerBar; // 1마디 = 4박 (연습 모드와 같음)
const SIDE_KO = { top: '상단', bottom: '하단', left: '좌측', right: '우측' };
const $ = (id) => document.getElementById(id);

const audio = new AudioEngine();
const player = new Player(null);
player.onEnd = () => updatePlayBtn();
let tempo = new Tempo(0, E.defaultBpm);
let wave = null;
let zoom = E.zoom.default;
let metro = false;
let rateIdx = 0;
let showWave = E.showWave;
const latencyMs = loadLatency(); // 게임 설정에서 잰 소리 지연 보정 (녹음 타이밍에 반영)

// 채보 내용
let doc = { mode: 4, notes: [], meta: {} }; // meta: 파일에 있던 다른 칸(제목·난이도 등)은 그대로 보관
let face = 'bottom';
let grid = E.defaultGrid;

// 면·칸 수 (data/layout.json), 색 (테마 a)
let lanes = { top: 4, bottom: 4, left: 6, right: 6 };
let sideColor = { top: '#ff2bd6', bottom: '#00f0ff', left: '#ffe600', right: '#39ff88' };
let sixColors = ['#00f0ff', '#ff2bd6'];
let sixLanes = 6;

$('ver').textContent = `TURNBEAT 채보 에디터 · ${VERSION}`;

// ---- 칸 목록: 고른 면을 "아래쪽에 오게 폰을 돌렸을 때" 왼쪽→오른쪽 순서 ----
//  하단: 좌하 모서리, 1, 2, 우하 모서리 / 상단: 우상, 2, 1, 좌상 / 좌측: 좌상, 1~4, 좌하 / 우측: 우하, 4~1, 우상
//  모서리 칸은 두 면에 같이 보이고, 어느 면에서 놓아도 같은 모서리 노트 (side "corner", lane 1 좌상·2 우상·3 좌하·4 우하)
function columns() {
  if (doc.mode === 6) return Array.from({ length: sixLanes }, (_, i) => ({ side: 'six', lane: i + 1 }));
  const inner = (n) => Array.from({ length: n - 2 }, (_, i) => i + 1);
  const L = (side, list) => list.map((lane) => ({ side, lane }));
  const c = (lane) => ({ side: 'corner', lane });
  if (face === 'bottom') return [c(3), ...L('bottom', inner(lanes.bottom)), c(4)];
  if (face === 'top') return [c(2), ...L('top', inner(lanes.top).reverse()), c(1)];
  if (face === 'left') return [c(1), ...L('left', inner(lanes.left)), c(3)];
  return [c(4), ...L('right', inner(lanes.right).reverse()), c(2)];
}
let cols = columns();
const keyOf = (n) => `${n.side}:${n.lane}`;
function colIndex(n) {
  return cols.findIndex((c) => c.side === n.side && c.lane === n.lane);
}
function colorOf(n, ci) {
  if (n.side === 'six') return sixColors[(n.lane - 1) % sixColors.length];
  if (n.side === 'corner') return '#e8ecff';
  return sideColor[n.side] ?? '#fff';
}

// ---- 시작: 설정 파일 읽기, 자동 저장 불러오기 ----
(async () => {
  try {
    const lay = await readJson(layoutFiles.main);
    if (lay.lanes) lanes = lay.lanes;
  } catch (e) { /* 기본값 */ }
  try {
    const lay6 = await readJson(layoutFiles.six);
    if (Number.isInteger(lay6.lanes)) sixLanes = lay6.lanes;
  } catch (e) { /* 기본값 */ }
  try {
    const th = await readJson(config.themeFile);
    const t = th.themes?.a;
    if (t?.sides) sideColor = t.sides;
    if (t?.six) sixColors = t.six;
  } catch (e) { /* 기본값 */ }
  const had = loadDraft();
  refreshAll();
  // 마지막에 연 음악도 폰 안 저장소에서 다시 꺼냄 (Day 31)
  let back = false;
  try {
    const blob = await loadEditorMusic();
    if (blob) {
      const buf = await decodeMusic(blob);
      player.setBuffer(buf, blob);
      wave = makePeaks(buf, E.waveBlockSec);
      back = true;
      info(`${musicName || '지난 음악'} · ${fmtTime(buf.duration)}`);
      refreshAll();
    }
  } catch (e) { /* 없으면 그냥 */ }
  if (had && !back) info('이전 작업을 불러왔어요 · 음악은 다시 열어 주세요');
})();

// ---- 소리 켜기 (버튼을 누를 때) ----
async function ensureAudio() {
  await audio.unlock();
  player.ctx = audio.ctx;
}

// ---- 음악 열기 (BPM·노트는 그대로 두고 음악만 바꿈) ----
$('openBtn').addEventListener('click', () => { ensureAudio(); });
$('fileIn').addEventListener('change', async (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  await ensureAudio();
  info(`불러오는 중… ${f.name}`);
  try {
    const data = await f.arrayBuffer();
    const buf = await new Promise((ok, no) => audio.ctx.decodeAudioData(data, ok, no));
    loadBuffer(buf, f.name, f);
    $('hint').textContent = HINT;
  } catch (e) {
    info('이 파일은 열 수 없어요 (mp3·wav·m4a 파일인지 확인)');
  }
  ev.target.value = '';
});

$('testBtn').addEventListener('click', async () => {
  await ensureAudio();
  loadBuffer(makeTestBeat(audio.ctx, E.testBeat), '시험 비트');
  $('hint').textContent = `정답: BPM ${E.testBeat.bpm}, 오프셋 ${Math.round(E.testBeat.offsetSec * 1000)}ms`;
});

let musicName = '';
function loadBuffer(buf, name, blob = null) {
  player.setBuffer(buf, blob);
  musicName = name;
  saveEditorMusic(player.blob).catch(() => {}); // 새로고침·게임에서 돌아와도 음악이 남게 (Day 31)
  saveDraft();
  wave = makePeaks(buf, E.waveBlockSec);
  info(`${name} · ${fmtTime(buf.duration)}`);
  syncInputs();
  updatePlayBtn();
}

function info(t) { $('info').textContent = t; }
const HINT = $('hint').textContent;

// ---- 아래 분류 버튼 (박자 / 노트 / 파일) ----
let tabNow = 't2';
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
  document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('hide', p.id !== t.dataset.tab));
  tabNow = t.dataset.tab;
  if (tabNow !== 't4') { sel = null; }
  refreshAttr();
}));
const attrMode = () => tabNow === 't4';
// − + 버튼이 움직이는 크기 (BPM .01·.1·1, 오프셋 1·10ms)
const step = { bpm: 1, off: 10 };
document.querySelectorAll('.steps').forEach((g) => g.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
  g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  step[g.dataset.for] = Number(b.dataset.v);
})));

// ---- 재생 ----
function togglePlay() {
  if (!player.buffer) return;
  if (player.playing) player.pause();
  else { player.play(); resetMetro(); }
  updatePlayBtn();
}
$('playBtn').addEventListener('click', async () => { await ensureAudio(); togglePlay(); });
$('homeBtn').addEventListener('click', () => { player.seek(0); resetMetro(); });
$('rateBtn').addEventListener('click', () => {
  rateIdx = (rateIdx + 1) % E.rates.length;
  $('rateBtn').textContent = `${E.rates[rateIdx]}x`;
  $('rateBtn').classList.toggle('on', rateIdx !== 0);
  player.setRate(E.rates[rateIdx]);
  resetMetro();
});
$('metroBtn').addEventListener('click', async () => {
  await ensureAudio();
  metro = !metro;
  $('metroBtn').classList.toggle('on', metro);
  resetMetro();
});
// 파형 켜기/끄기 (Day 29 보완, 기본 꺼짐)
$('waveBtn').classList.toggle('on', showWave);
$('waveBtn').addEventListener('click', () => {
  showWave = !showWave;
  $('waveBtn').classList.toggle('on', showWave);
});
function updatePlayBtn() {
  $('playBtn').textContent = player.playing ? '❚❚' : '▶';
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); togglePlay(); }
});

// 재생 위치 막대
let seeking = false;
$('seek').addEventListener('input', () => {
  seeking = true;
  player.seek((Number($('seek').value) / 1000) * player.duration);
  resetMetro();
});
$('seek').addEventListener('change', () => { seeking = false; });

// ---- 타임라인 터치 ----
//  톡(짧게, 안 움직임): 노트 놓기·지우기 / 가장자리 띠 톡: 그 면으로
//  그냥 끌기: 위치 이동 / 꾹(holdMs) 누른 채 끌기: 롱노트 (누른 곳 = 시작, 뗀 곳 = 끝)
//  두 손가락: 확대·축소 (노트북은 마우스 휠, Ctrl+휠 확대)
const cv = $('tl');
let touchSt = null; // { id, x, y, pos, t0, kind: 'wait'|'drag'|'long', cell, timer }
let preview = null;
const fingers = new Map();
let pinch = null;

function geom() {
  const w = cv.clientWidth, h = cv.clientHeight;
  return { w, h, A: areaOf(w, h, { mode: doc.mode, edgePx: E.edgePx, cols }), py: h * (1 - E.playheadAt) };
}
// 화면 좌표 → 칸 번호와 (비트 나누기에 맞춘) 박자
function cellAt(x, y) {
  const { A, py } = geom();
  if (x < A.x0 || x >= A.x1 || y < A.top || y >= A.bottom) return null;
  const ci = Math.floor((x - A.x0) / A.colW);
  const t = player.pos + (py - y) / zoom;
  return { ci, beat: snap(tempo.secToBeat(t)) };
}
function snap(b) {
  const div = gridDiv();
  return Math.round(Math.round(b * div) / div * 1e6) / 1e6;
}
function gridDiv() { return (E.grids.find((g) => g[0] === grid) ?? [16, 4])[1]; }
function edgeAt(x, y) {
  if (doc.mode !== 4) return null;
  const { w, h } = geom();
  const ep = E.edgePx;
  if (y < ep) return 'top';
  if (y >= h - ep) return 'bottom';
  if (x < ep) return 'left';
  if (x >= w - ep) return 'right';
  return null;
}

cv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  cv.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e.clientY);
  // 재생 중 톡은 멈추지 않고 노트만 놓음 (Day 30 보완). 끌기·두 손가락일 때만 멈춤
  if (fingers.size === 2) {
    if (player.playing) { player.pause(); updatePlayBtn(); }
    const [a, b] = [...fingers.values()];
    pinch = { d: Math.max(20, Math.abs(a - b)), zoom };
    if (touchSt) clearTimeout(touchSt.timer);
    touchSt = null;
    preview = null;
    return;
  }
  if (fingers.size > 2) return;
  const r = cv.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  const st = { id: e.pointerId, x, y, pos: player.pos, kind: 'wait', edge: edgeAt(x, y), cell: cellAt(x, y) };
  // 꾹 누르기: 칸 위에서 holdMs 동안 안 움직이면 롱노트 시작
  if (st.cell && st.cell.beat >= 0 && !attrMode()) {
    st.timer = setTimeout(() => {
      if (touchSt !== st || st.kind !== 'wait') return;
      st.kind = 'long';
      navigator.vibrate?.(15);
      preview = { ...cols[st.cell.ci], beat: st.cell.beat, end: st.cell.beat, type: 'long', ci: st.cell.ci };
    }, E.holdMs);
  }
  touchSt = st;
});
cv.addEventListener('pointermove', (e) => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, e.clientY);
  if (pinch && fingers.size >= 2) {
    const [a, b] = [...fingers.values()];
    setZoom(pinch.zoom * (Math.max(20, Math.abs(a - b)) / pinch.d));
    return;
  }
  const st = touchSt;
  if (!st || e.pointerId !== st.id) return;
  const r = cv.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  if (st.kind === 'wait' && Math.hypot(x - st.x, y - st.y) > E.moveTol) {
    st.kind = 'drag';
    clearTimeout(st.timer);
    if (player.playing) { player.pause(); updatePlayBtn(); }
    st.pos = player.pos;
    st.y = y;
  }
  if (st.kind === 'drag') player.seek(st.pos + (y - st.y) / zoom);
  if (st.kind === 'long') {
    const { py } = geom();
    const b = snap(tempo.secToBeat(player.pos + (py - y) / zoom));
    preview.end = Math.max(st.cell.beat, b);
  }
});
function endTouch(e) {
  fingers.delete(e.pointerId);
  if (fingers.size < 2) pinch = null;
  const st = touchSt;
  if (!st || e.pointerId !== st.id) return;
  clearTimeout(st.timer);
  touchSt = null;
  if (e.type === 'pointercancel') { preview = null; return; }
  if (st.kind === 'wait') {
    if (st.edge) setFace(st.edge);
    else if (st.cell && attrMode()) { sel = noteNear(st.cell.ci, st.y); refreshAttr(); }
    else if (st.cell) toggleTap(st.cell, st.y);
  } else if (st.kind === 'long') {
    if (preview && preview.end > preview.beat) addLong(st.cell.ci, preview.beat, preview.end);
    preview = null;
  }
}
cv.addEventListener('pointerup', endTouch);
cv.addEventListener('pointercancel', endTouch);
cv.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (e.ctrlKey) setZoom(zoom * (e.deltaY < 0 ? E.zoom.step : 1 / E.zoom.step));
  else player.seek(player.pos - e.deltaY / zoom);
}, { passive: false });
function setZoom(z) { zoom = Math.min(E.zoom.max, Math.max(E.zoom.min, z)); }

// ---- 노트 놓기·지우기 ----
// y 근처(손가락 크기)에 이 칸의 노트가 있으면 그 노트 (롱노트는 몸통 어디든)
function noteNear(ci, y) {
  const { py } = geom();
  const yB = (b) => py - (tempo.beatToSec(b) - player.pos) * zoom;
  const key = keyOf(cols[ci]);
  const tol = 14;
  let best = null, bestD = Infinity;
  for (const n of doc.notes) {
    if (keyOf(n) !== key) continue;
    const ys = yB(n.beat);
    const ye = n.type === 'long' ? yB(n.end) : ys;
    const d = y > ys ? y - ys : y < ye ? ye - y : 0;
    if (d <= tol && d < bestD) { best = n; bestD = d; }
  }
  return best;
}
function toggleTap(cell, y) {
  const hit = noteNear(cell.ci, y);
  if (hit || cell.beat >= 0) remember();
  if (hit) {
    doc.notes.splice(doc.notes.indexOf(hit), 1);
  } else {
    if (cell.beat < 0) return;
    doc.notes.push({ beat: cell.beat, ...cols[cell.ci], type: 'tap' });
  }
  changed();
}
// 롱노트: 같은 칸에서 겹치는 노트는 지움 (게임이 같은 칸 겹침을 오류로 봄)
function addLong(ci, b0, b1) {
  remember();
  const key = keyOf(cols[ci]);
  doc.notes = doc.notes.filter((n) => keyOf(n) !== key || (n.type === 'long' ? n.end : n.beat) < b0 - 1e-6 || n.beat > b1 + 1e-6);
  doc.notes.push({ beat: b0, ...cols[ci], type: 'long', end: b1 });
  changed();
}

function setFace(f) {
  face = f;
  cols = columns();
  changed(false);
}

// ---- 노트 속성 (Day 32) ----
let sel = null; // 고른 노트 (doc.notes 안의 객체)
const ATTR_KO = { trap: '함정', laser: '레이저', tapToLong: '탭→롱', longToTap: '롱→탭' };
const ATTR_HELP = {
  trap: '함정: 누르면 콤보가 끊기고 감점. 안 누르면 아무 일 없음',
  laser: '레이저: 판정은 탭과 같고, 누르면 반대편까지 빛줄기 연출 (6키는 그 레인 끝까지)',
  tapToLong: '탭→롱: 탭처럼 보이다가 누르면 롱노트로 바뀜. 끝까지 눌러야 함',
  longToTap: '롱→탭: 롱노트처럼 보이지만 누르는 순간 끝남',
};
function chip(row, label, on, fn, disabled = false) {
  const b = document.createElement('button');
  b.textContent = label;
  b.classList.toggle('on', on);
  b.disabled = disabled;
  b.addEventListener('click', fn);
  row.appendChild(b);
}
function refreshAttr() {
  if (sel && !doc.notes.includes(sel)) sel = null;
  const ar = $('attrRow'), tr = $('tickRow');
  ar.innerHTML = ''; tr.innerHTML = '';
  if (!sel) {
    $('selInfo').textContent = '노트를 톡 해서 고르세요';
    $('attrHelp').textContent = '';
    return;
  }
  const where = sel.side === 'corner' ? '모서리' : sel.side === 'six' ? '6키' : SIDE_KO[sel.side];
  $('selInfo').textContent = `${where} ${sel.lane}번 · ${barText(sel.beat)} · ${sel.type === 'long' ? '롱노트' : '탭 노트'}`;
  const set = (a) => () => {
    remember();
    if (!a || sel.attr === a) delete sel.attr; else sel.attr = a;
    changed();
  };
  chip(ar, '속성 없음', !sel.attr, set(null));
  if (sel.type === 'long') {
    chip(ar, '탭→롱', sel.attr === 'tapToLong', set('tapToLong'));
    chip(ar, '롱→탭', sel.attr === 'longToTap', set('longToTap'));
    const cur = sel.tick ?? config.longNote.tickBeats;
    for (const [name, div] of E.ticks) {
      const v = 1 / div;
      chip(tr, `틱 ${name}비트`, Math.abs(cur - v) < 1e-6, () => {
        remember();
        if (Math.abs(v - config.longNote.tickBeats) < 1e-9) delete sel.tick; else sel.tick = Math.round(v * 1e6) / 1e6;
        changed();
      });
    }
  } else {
    chip(ar, '함정', sel.attr === 'trap', set('trap'));
    chip(ar, '레이저', sel.attr === 'laser', set('laser'), sel.side === 'corner');
  }
  $('attrHelp').textContent = sel.attr ? ATTR_HELP[sel.attr] : (sel.side === 'corner' && sel.type !== 'long' ? '모서리 노트는 레이저를 쓸 수 없어요' : '');
}

// ---- 되돌리기 (Day 31): 바꾸기 직전 모습을 쌓아 두고 하나씩 꺼냄 ----
const history = [];
function remember() {
  history.push(JSON.stringify({ notes: doc.notes, mode: doc.mode, meta: doc.meta, tempo: tempo.toChart() }));
  if (history.length > E.undoMax) history.shift();
  $('undoBtn').disabled = false;
}
$('undoBtn').addEventListener('click', () => {
  const s = history.pop();
  $('undoBtn').disabled = !history.length;
  if (!s) return;
  const d = JSON.parse(s);
  doc = { mode: d.mode, notes: d.notes, meta: d.meta };
  tempo = tempoFromChart(d.tempo);
  cols = columns();
  resetMetro();
  changed(false);
});

// ---- 실시간 녹음 (Day 31) ----
// 녹음을 켜면 타임라인 아래에 지금 칸과 같은 폭의 버튼 줄. 재생 중에 두드리면 그 순간(지연 보정만큼 당김)을
// 고른 비트 줄에 붙여 노트로. recHoldMs보다 길게 누르면 누른 길이만큼 롱노트
let recording = false;
const recDown = new Map(); // 손가락 → { ci, t0, down, btn }
$('recBtn').addEventListener('click', () => {
  recording = !recording;
  $('recBtn').classList.toggle('on', recording);
  $('recBtn').textContent = recording ? '■ 녹음 끄기' : '● 녹음';
  $('pads').classList.toggle('hide', !recording);
  layoutPads();
  refreshAttr();
});
function recTime() {
  return player.pos - (latencyMs / 1000) * player.rate;
}
function layoutPads() {
  const pads = $('pads');
  if (!recording) return;
  pads.innerHTML = '';
  pads.style.bottom = `${doc.mode === 4 ? E.edgePx : 0}px`;
  const { A } = geom();
  cols.forEach((c, i) => {
    const b = document.createElement('button');
    b.style.left = `${A.x0 + i * A.colW + 3}px`;
    b.style.width = `${A.colW - 6}px`;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      if (!player.playing) { $('noteInfo').textContent = '▶ 재생 중에 두드려 주세요'; return; }
      b.classList.add('hit');
      recDown.set(e.pointerId, { ci: i, t0: recTime(), down: performance.now(), btn: b });
    });
    const up = (e) => {
      const r = recDown.get(e.pointerId);
      if (!r) return;
      recDown.delete(e.pointerId);
      r.btn.classList.remove('hit');
      const b0 = snap(tempo.secToBeat(r.t0));
      const b1 = snap(tempo.secToBeat(recTime()));
      if (performance.now() - r.down >= E.recHoldMs && b1 > b0) addLong(r.ci, b0, b1);
      else recTap(r.ci, b0);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    pads.appendChild(b);
  });
}
window.addEventListener('resize', () => setTimeout(layoutPads, 100));
// 녹음 탭: 같은 칸 같은 박자에 이미 있거나 롱노트 안이면 그대로 둠
function recTap(ci, b) {
  if (b < 0) return;
  const key = keyOf(cols[ci]);
  const busy = doc.notes.some((n) => keyOf(n) === key && (Math.abs(n.beat - b) < 1e-6 || (n.type === 'long' && b > n.beat && b <= n.end + 1e-6)));
  if (busy) return;
  remember();
  doc.notes.push({ beat: b, ...cols[ci], type: 'tap' });
  changed();
}

// 비트 나누기 고르기 (4비트 = 1박에 1칸 … 64비트 = 1박에 16칸)
function buildGridRow() {
  const row = $('gridRow');
  row.innerHTML = '';
  for (const [name] of E.grids) {
    const b = document.createElement('button');
    b.textContent = `${name}비트`;
    b.classList.toggle('on', name === grid);
    b.addEventListener('click', () => { grid = name; buildGridRow(); saveDraft(); });
    row.appendChild(b);
  }
}

// ---- BPM·오프셋 ----
// BPM 버튼은 재생 위치가 있는 구간의 BPM을 바꾼다 (곡 중간 BPM 바꿈이 없으면 곡 전체)
function curIndex() {
  return tempo.indexAtBeat(tempo.secToBeat(player.pos));
}
function setBpm(v) {
  if (!(v > 0)) return syncInputs();
  remember();
  tempo.points[curIndex()].bpm = Math.min(999, Math.max(10, Math.round(v * 100) / 100));
  resetMetro();
  changed(false);
}
function setOffset(ms) {
  if (!Number.isFinite(ms)) return syncInputs();
  remember();
  tempo.offset = Math.round(ms) / 1000;
  resetMetro();
  changed(false);
}
document.querySelectorAll('[data-bpm]').forEach((b) => b.addEventListener('click', () => {
  setBpm(tempo.points[curIndex()].bpm + Math.sign(Number(b.dataset.bpm)) * step.bpm);
}));
document.querySelectorAll('[data-off]').forEach((b) => b.addEventListener('click', () => {
  setOffset(Math.round(tempo.offset * 1000) + Math.sign(Number(b.dataset.off)) * step.off);
}));
$('bpmIn').addEventListener('change', () => setBpm(parseFloat($('bpmIn').value)));
$('offIn').addEventListener('change', () => setOffset(parseFloat($('offIn').value)));

let shownIndex = -1;
function syncInputs() {
  const i = curIndex();
  shownIndex = i;
  const p = tempo.points[i];
  if (document.activeElement !== $('bpmIn')) $('bpmIn').value = fmtBpm(p.bpm);
  if (document.activeElement !== $('offIn')) $('offIn').value = String(Math.round(tempo.offset * 1000));
  const n = tempo.points.length;
  $('bpmLabel').textContent = n > 1 ? `BPM ${i + 1}/${n}` : 'BPM';
  $('delPt').disabled = i === 0;
  $('ptList').innerHTML = '';
  if (n > 1) tempo.points.forEach((q, k) => {
    const d = document.createElement('span');
    d.className = 'pt' + (k === i ? ' cur' : '');
    d.textContent = `${barText(q.beat)} · ${fmtBpm(q.bpm)}`;
    $('ptList').appendChild(d);
  });
}
function barText(beat) {
  const b = Math.floor(beat + 1e-6);
  return `${Math.floor(b / BPB) + 1}마디 ${(((b % BPB) + BPB) % BPB) + 1}박`;
}

// ---- 곡 중간 BPM 바꾸기 ----
$('addPt').addEventListener('click', () => {
  const b = Math.round(tempo.secToBeat(player.pos)); // 가장 가까운 박자에
  remember();
  if (!tempo.addPoint(b, tempo.points[curIndex()].bpm)) {
    history.pop();
    $('ptList').textContent = '여기에는 넣을 수 없어요 (첫 박이거나 이미 있음)';
    return;
  }
  player.seek(tempo.beatToSec(b));
  resetMetro();
  changed(false);
});
$('delPt').addEventListener('click', () => {
  remember();
  tempo.removePoint(curIndex());
  resetMetro();
  changed(false);
});

// ---- 저장 ----
// 채보 파일 내용 (docs/chart-format.md 형식). 6키는 side "six"
function chartData(extra = {}) {
  const notes = [...doc.notes].sort((a, b) => a.beat - b.beat || keyOf(a).localeCompare(keyOf(b))).map((n) => {
    const { beat, side, lane, type, end, ...rest } = n;
    return type === 'long' ? { beat, side, lane, type, end, ...rest } : { beat, side, lane, type, ...rest };
  });
  return {
    title: doc.meta.title ?? '', chart: doc.meta.chart ?? '새 채보', difficulty: doc.meta.difficulty ?? 1,
    ...doc.meta, mode: doc.mode, unit: 'beat', ...tempo.toChart(), ...extra, notes,
  };
}
// 편집할 때마다 폰에 자동 저장
function saveDraft() {
  try {
    localStorage.setItem(E.draftKey, JSON.stringify({ chart: chartData(), face, grid, musicName }));
  } catch (e) { /* 저장 못 하면 이번만 */ }
}
function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(E.draftKey) || 'null');
    if (!d?.chart) return false;
    useChart(d.chart);
    if (['top', 'bottom', 'left', 'right'].includes(d.face)) face = d.face;
    if (E.grids.some((g) => g[0] === d.grid)) grid = d.grid;
    musicName = d.musicName ?? '';
    cols = columns();
    return true;
  } catch (e) {
    return false;
  }
}
// 채보 내용(JSON) → 편집 상태
function useChart(data) {
  const t = tempoFromChart(data);
  if (!Array.isArray(data.notes)) throw new Error('notes 목록이 없음');
  const { notes, bpm, bpms, offset, unit, mode, ...meta } = data;
  if (unit && unit !== 'beat') throw new Error('박자 단위(unit "beat") 채보만 열 수 있어요');
  doc = {
    mode: mode === 6 || notes.some((n) => n.side === 'six') ? 6 : 4,
    notes: notes.map((n) => ({ ...n, type: n.type ?? 'tap' })),
    meta,
  };
  delete doc.meta.metronome;
  delete doc.meta.music;
  delete doc.meta.musicShift;
  tempo = t;
}

// 바뀐 것을 화면에 반영하고 자동 저장
function changed(notesChanged = true) {
  if (notesChanged) fileStatus('');
  saveDraft();
  refreshAll();
}
function refreshAll() {
  syncInputs();
  buildGridRow();
  const last = doc.notes.reduce((m, n) => Math.max(m, n.end ?? n.beat), 0);
  player.fallback = Math.max(60, tempo.beatToSec(last) + 10);
  const here = doc.mode === 6 ? '가로 6키' : `4면 · ${SIDE_KO[face]} 면 편집 중`;
  $('noteInfo').textContent = `${here} · 노트 ${doc.notes.length}개`;
  $('edgeHelp').style.display = doc.mode === 4 ? '' : 'none';
  layoutPads();
}
function fileStatus(t) { $('fileInfo').textContent = t || '편집 내용과 마지막에 연 음악은 폰에 자동 저장돼요'; }

$('saveBtn').addEventListener('click', () => {
  if (!doc.notes.length) return fileStatus('노트가 하나도 없어요');
  const blob = new Blob([JSON.stringify(chartData(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  const d = new Date();
  const p2 = (v) => String(v).padStart(2, '0');
  a.download = `chart-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
  a.href = URL.createObjectURL(blob);
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  fileStatus(`저장했어요: ${a.download} (폰의 "파일" > 다운로드)`);
});
$('loadIn').addEventListener('change', async (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    remember();
    useChart(data);
    cols = columns();
    changed(false);
    fileStatus(`불러왔어요: ${f.name}`);
  } catch (e) {
    fileStatus(`열 수 없는 채보예요: ${e.message}`);
  }
  ev.target.value = '';
});
// 새 채보: 노트가 있으면 한 번 더 눌러야 지움 (실수 방지)
let newArm = null;
function newChart(mode, btn) {
  if (doc.notes.length && newArm !== btn) {
    newArm = btn;
    fileStatus('지금 노트가 모두 지워져요. 한 번 더 누르면 새로 만들어요 (먼저 저장 추천)');
    setTimeout(() => { if (newArm === btn) { newArm = null; fileStatus(''); } }, 4000);
    return;
  }
  newArm = null;
  remember();
  doc = { mode, notes: [], meta: {} };
  face = 'bottom';
  cols = columns();
  changed();
  fileStatus(mode === 6 ? '새 가로 6키 채보를 만들었어요' : '새 4면 채보를 만들었어요');
}
$('new4').addEventListener('click', () => newChart(4, 'new4'));
$('new6').addEventListener('click', () => newChart(6, 'new6'));

// 게임에서 해보기 (Day 30, Day 31 음악): 음악을 열어 두었으면 음악과 함께, 아니면 메트로놈 소리로.
//  here: 지금 재생 위치부터 (그 앞 노트는 빼고, testLeadSec초 앞부터 음악). 자동 플레이로 보기 = 전부 Perfect인지 확인용
async function testPlay(auto, here = false) {
  if (!doc.notes.length) return fileStatus('노트를 먼저 놓아 주세요');
  const data = chartData({ title: doc.meta.title || '에디터 채보' });
  let shift = 0;
  if (here) {
    const from = player.pos;
    data.notes = data.notes.filter((n) => tempo.beatToSec(n.beat) >= from - 0.02);
    if (!data.notes.length) return fileStatus('지금 위치 뒤에 노트가 없어요');
    shift = Math.max(0, from - E.testLeadSec);
    data.offset = Math.round((tempo.offset - shift) * 1e6) / 1e6; // 곡의 shift초 지점이 채보 0초
  }
  if (player.buffer) {
    fileStatus('음악 준비 중…');
    try {
      await saveEditorMusic(player.blob); // 이미 열 때 보관했지만 확실하게 한 번 더
      Object.assign(data, { music: true, musicShift: shift });
    } catch (e) {
      data.metronome = true;
    }
  } else {
    data.metronome = true;
  }
  try {
    localStorage.setItem(E.testKey, JSON.stringify(data));
  } catch (e) {
    return fileStatus('폰에 저장할 수 없어요');
  }
  location.href = `./?play=1&editor=1${doc.mode === 6 ? '&mode=6' : ''}${auto ? '&auto=1' : ''}`;
}
$('testPlay').addEventListener('click', () => testPlay(false));
$('testHere').addEventListener('click', () => testPlay(false, true));
$('testAuto').addEventListener('click', () => testPlay(true));

// ---- 메트로놈 (박자선마다 클릭, 마디 첫 박은 높은 소리) ----
let nextBeat = 0;
let clicks = [];
function resetMetro() {
  clicks.forEach((o) => { try { o.stop(); } catch (e) { /* 끝남 */ } });
  clicks = [];
  nextBeat = Math.ceil(tempo.secToBeat(player.pos) - 1e-6);
}
function click(when, accent) {
  const ctx = audio.ctx, m = config.metronome;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = accent ? m.accentFreq : m.freq;
  gain.gain.setValueAtTime(m.volume * 2, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + m.durationSec);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + m.durationSec);
  clicks.push(osc);
  if (clicks.length > 32) clicks.shift();
}
setInterval(() => {
  if (!metro || !player.playing) return;
  const pos = player.pos;
  for (let guard = 0; guard < 64; guard++) {
    const t = tempo.beatToSec(nextBeat);
    if (t > pos + E.metroLeadSec * player.rate) break;
    const when = player.ctxTimeOf(t);
    if (t >= 0 && t <= player.duration && when >= audio.ctx.currentTime - 0.005) {
      click(when, ((nextBeat % BPB) + BPB) % BPB === 0);
    }
    nextBeat++;
  }
}, 25);

// ---- 매 프레임 그리기 ----
function frame() {
  const pos = player.pos;
  const dur = player.duration;
  drawTimeline(cv, {
    pos, zoom, tempo, wave: showWave ? wave : null, loaded: !!wave, duration: dur,
    playheadAt: E.playheadAt, beatsPerBar: BPB,
    mode: doc.mode, face, cols, edgePx: E.edgePx, div: gridDiv(),
    notes: doc.notes, preview, colIndex, colorOf, sideColor, sel, defaultTick: config.longNote.tickBeats, attrKo: ATTR_KO,
  });
  const b = tempo.secToBeat(pos);
  $('posTime').textContent = fmtTime(pos);
  $('posBar').textContent = `${b >= -1e-6 ? barText(b) : '첫 박 전'}  ·  전체 ${fmtTime(dur)}`;
  if (!seeking) $('seek').value = String(dur ? Math.round((pos / dur) * 1000) : 0);
  if (curIndex() !== shownIndex) syncInputs();
  if (!player.playing) updatePlayBtn();
  requestAnimationFrame(frame);
}
syncInputs();
buildGridRow();
requestAnimationFrame(frame);

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(2).padStart(5, '0')}`;
}
