// 채보 에디터 (Day 29: 에디터 1). editor.html에서 연다.
// 지금 할 수 있는 것: 음악 파일 열기(이 기기 안에서만, 어디에도 올라가지 않음)·시험 비트, 재생·멈춤·느리게,
// 파형과 박자선·마디선 보기, BPM·오프셋 맞추기, 박자 두드리기로 BPM 재기, 메트로놈, 곡 중간 BPM 바꾸기.
// 노트 놓기·저장은 Day 30부터.

import { config, VERSION } from '../config.js';
import { AudioEngine } from '../audio/audio.js';
import { Tempo } from './tempo.js';
import { makePeaks } from './wave.js';
import { Player } from './player.js';
import { makeTestBeat } from './testbeat.js';
import { drawTimeline, fmtBpm } from './draw.js';

const E = config.editor;
const BPB = config.metronome.beatsPerBar; // 1마디 = 4박 (연습 모드와 같음)
const $ = (id) => document.getElementById(id);

const audio = new AudioEngine();
let player = null;
let tempo = new Tempo(0, E.defaultBpm);
let wave = null;
let zoom = E.zoom.default;
let metro = false;
let rateIdx = 0;
let taps = [];
let tapBpm = null;

$('ver').textContent = `TURNBEAT 채보 에디터 · ${VERSION}`;

// ---- 소리 켜기 (버튼을 누를 때) ----
async function ensureAudio() {
  await audio.unlock();
  if (!player) {
    player = new Player(audio.ctx);
    player.onEnd = () => updatePlayBtn();
  }
}

// ---- 음악 열기 ----
$('openBtn').addEventListener('click', () => { ensureAudio(); });
$('fileIn').addEventListener('change', async (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  await ensureAudio();
  info(`불러오는 중… ${f.name}`);
  try {
    const data = await f.arrayBuffer();
    const buf = await new Promise((ok, no) => audio.ctx.decodeAudioData(data, ok, no));
    loadBuffer(buf, f.name);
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

function loadBuffer(buf, name) {
  player.setBuffer(buf);
  wave = makePeaks(buf, E.waveBlockSec);
  tempo = new Tempo(0, E.defaultBpm);
  info(`${name} · ${fmtTime(buf.duration)}`);
  syncInputs();
  updatePlayBtn();
}

function info(t) { $('info').textContent = t; }
const HINT = $('hint').textContent;

// ---- 아래 탭 (BPM·오프셋 / 두드리기 / BPM 바꾸기) ----
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
  document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('hide', p.id !== t.dataset.tab));
}));
// − + 버튼이 움직이는 크기 (BPM .01·.1·1, 오프셋 1·10ms)
const step = { bpm: 1, off: 10 };
document.querySelectorAll('.steps').forEach((g) => g.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
  g.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  step[g.dataset.for] = Number(b.dataset.v);
})));

// ---- 재생 ----
function togglePlay() {
  if (!player?.buffer) return;
  if (player.playing) player.pause();
  else { player.play(); resetMetro(); }
  updatePlayBtn();
}
$('playBtn').addEventListener('click', async () => { await ensureAudio(); togglePlay(); });
$('homeBtn').addEventListener('click', () => { if (player) { player.seek(0); resetMetro(); } });
$('rateBtn').addEventListener('click', () => {
  rateIdx = (rateIdx + 1) % E.rates.length;
  $('rateBtn').textContent = `${E.rates[rateIdx]}x`;
  $('rateBtn').classList.toggle('on', rateIdx !== 0);
  if (player) { player.setRate(E.rates[rateIdx]); resetMetro(); }
});
$('metroBtn').addEventListener('click', async () => {
  await ensureAudio();
  metro = !metro;
  $('metroBtn').classList.toggle('on', metro);
  resetMetro();
});
function updatePlayBtn() {
  $('playBtn').textContent = player?.playing ? '❚❚' : '▶';
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); togglePlay(); }
});

// 재생 위치 막대
let seeking = false;
$('seek').addEventListener('input', () => {
  if (!player?.buffer) return;
  seeking = true;
  player.seek((Number($('seek').value) / 1000) * player.duration);
  resetMetro();
});
$('seek').addEventListener('change', () => { seeking = false; });

// ---- 타임라인 끌어서 움직이기 (재생 중이면 멈춤) ----
const cv = $('tl');
// 손가락 하나: 끌어서 이동 / 두 손가락: 벌리고 오므려 확대·축소 (노트북은 마우스 휠)
let drag = null;
const fingers = new Map();
let pinch = null;
cv.addEventListener('pointerdown', (e) => {
  if (!player?.buffer) return;
  if (player.playing) { player.pause(); updatePlayBtn(); }
  cv.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e.clientY);
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()];
    pinch = { d: Math.max(20, Math.abs(a - b)), zoom };
    drag = null;
  } else if (fingers.size === 1) {
    drag = { y: e.clientY, pos: player.pos, id: e.pointerId };
  }
});
cv.addEventListener('pointermove', (e) => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, e.clientY);
  if (pinch && fingers.size >= 2) {
    const [a, b] = [...fingers.values()];
    setZoom(pinch.zoom * (Math.max(20, Math.abs(a - b)) / pinch.d));
  } else if (drag && e.pointerId === drag.id) {
    player.seek(drag.pos + (e.clientY - drag.y) / zoom);
  }
});
const endDrag = (e) => {
  fingers.delete(e.pointerId);
  if (fingers.size < 2) pinch = null;
  if (drag && e.pointerId === drag.id) drag = null;
};
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', endDrag);
cv.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (e.ctrlKey) setZoom(zoom * (e.deltaY < 0 ? E.zoom.step : 1 / E.zoom.step));
  else if (player?.buffer) player.seek(player.pos - e.deltaY / zoom);
}, { passive: false });
function setZoom(z) { zoom = Math.min(E.zoom.max, Math.max(E.zoom.min, z)); }

// ---- BPM·오프셋 ----
// BPM 버튼은 재생 위치가 있는 구간의 BPM을 바꾼다 (곡 중간 BPM 바꿈이 없으면 곡 전체)
function curIndex() {
  return tempo.indexAtBeat(tempo.secToBeat(player ? player.pos : 0));
}
function setBpm(v) {
  if (!(v > 0)) return syncInputs();
  tempo.points[curIndex()].bpm = Math.min(999, Math.max(10, Math.round(v * 100) / 100));
  resetMetro();
  syncInputs();
}
function setOffset(ms) {
  if (!Number.isFinite(ms)) return syncInputs();
  tempo.offset = Math.round(ms) / 1000;
  resetMetro();
  syncInputs();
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
  if (n === 1) $('ptList').textContent = '지금은 곡 전체가 BPM 하나예요. 템포가 바뀌는 곳에 재생 위치를 두고 아래를 누르세요.';
  else tempo.points.forEach((q, k) => {
    const d = document.createElement('span');
    d.className = 'pt' + (k === i ? ' cur' : '');
    d.textContent = `${barText(q.beat)} · ${fmtBpm(q.bpm)}`;
    $('ptList').appendChild(d);
  });
}
function barText(beat) {
  return `${Math.floor(beat / BPB) + 1}마디 ${(beat % BPB) + 1}박`;
}

// ---- 곡 중간 BPM 바꾸기 ----
$('addPt').addEventListener('click', () => {
  if (!player?.buffer) return;
  const b = Math.round(tempo.secToBeat(player.pos)); // 가장 가까운 박자에
  if (!tempo.addPoint(b, tempo.points[curIndex()].bpm)) {
    $('ptList').textContent = '여기에는 넣을 수 없어요 (첫 박이거나 이미 있음)';
    return;
  }
  player.seek(tempo.beatToSec(b));
  resetMetro();
  syncInputs();
});
$('delPt').addEventListener('click', () => {
  tempo.removePoint(curIndex());
  resetMetro();
  syncInputs();
});

// ---- 박자 두드리기 ----
$('tapBtn').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const now = performance.now() / 1000;
  if (taps.length && now - taps[taps.length - 1] > E.tapResetSec) taps = [];
  taps.push(now);
  if (taps.length > E.tapMax) taps.shift();
  if (taps.length >= 2) {
    tapBpm = (60 * (taps.length - 1)) / (taps[taps.length - 1] - taps[0]);
    $('tapText').textContent = `${tapBpm.toFixed(2)}  (${taps.length})`;
    $('tapUse').disabled = false;
  } else {
    $('tapText').textContent = '…';
  }
});
$('tapUse').addEventListener('click', () => { if (tapBpm) setBpm(tapBpm); });

// ---- 메트로놈 (박자선마다 클릭, 마디 첫 박은 높은 소리) ----
let nextBeat = 0;
let clicks = [];
function resetMetro() {
  clicks.forEach((o) => { try { o.stop(); } catch (e) { /* 끝남 */ } });
  clicks = [];
  if (player) nextBeat = Math.ceil(tempo.secToBeat(player.pos) - 1e-6);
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
  if (!metro || !player?.playing) return;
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
  const pos = player ? player.pos : 0;
  const dur = player ? player.duration : 0;
  drawTimeline(cv, { pos, zoom, tempo, wave, duration: dur, playheadAt: E.playheadAt, beatsPerBar: BPB });
  if (player?.buffer) {
    const b = tempo.secToBeat(pos);
    const fb = Math.floor(b + 1e-6);
    $('posTime').textContent = fmtTime(pos);
    $('posBar').textContent = `${fb >= 0 ? barText(fb) : '첫 박 전'}  ·  전체 ${fmtTime(dur)}`;
    if (!seeking) $('seek').value = String(dur ? Math.round((pos / dur) * 1000) : 0);
    if (curIndex() !== shownIndex) syncInputs();
  }
  if (player && !player.playing) updatePlayBtn();
  requestAnimationFrame(frame);
}
syncInputs();
requestAnimationFrame(frame);

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(2).padStart(5, '0')}`;
}
