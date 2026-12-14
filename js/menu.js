// 메뉴 화면 (Day 20, 임시 시안 겸 실제로 눌러 볼 수 있는 화면). 주소 뒤에 아무것도 없을 때 열린다.
// 화면: 시작(모드 고르기) → 곡 선택 / 설정 / 지연 보정 / 크레딧 (결과 화면 시안은 Day 24에 실제 결과 화면이 생겨서 지움)
// Day 25: 곡 선택은 곡 목록(songs/songs.json)을 읽고, 채보마다 최고 기록을 간략하게 보여 줌.
// 게임은 ./?play=1&song=…&chart=…(&mode=6)(&auto=1) 로 연다 (js/main.js).

import { VERSION, config } from './config.js';
import { loadSettings, saveSettings, DEFAULTS, speedToTravelMs } from './settings.js';
import { loadLatency, saveLatency } from './game/latency.js';
import { AudioEngine } from './audio/audio.js';

import { loadSongs } from './game/songs.js';
import { loadRecords, recordId } from './game/records.js';
import { barInfo } from './game/practice.js';

// 곡 목록 (Day 25): songs/songs.json에서 읽음. 지금은 "시험 곡" 하나에 시험 채보 4개
let songs = [];
let songsError = '';
try { songs = await loadSongs(config.songsFile); } catch (e) { songsError = e.message; }

// 게임 시작 (Day 22): 페이지를 새로 열지 않고 이 화면에서 바로 게임으로 바꾼다.
// 곡을 누른 순간 소리를 켜 두어야(폰 브라우저 규칙) 게임 화면이 열리자마자 소리가 나고 자동으로 시작할 수 있다.
function startGame(q) {
  new AudioEngine().unlock().catch(() => {}); // 켠 소리는 window.__tbAudioCtx로 게임에 넘어감
  history.pushState(null, '', './?' + q.toString());
  root.remove();
  style.remove();
  document.body.style.background = '';
  document.body.style.touchAction = '';
  document.getElementById('game').style.display = '';
  import('./main.js');
}
// 게임 중 브라우저 뒤로 가기 → 메뉴를 새로 연다
window.addEventListener('popstate', () => location.reload());

const settings = loadSettings();
// 설정 화면의 << < > >> 버튼 (Day 23). up이면 > >>, 아니면 << <
function step(key, big, small, up = false) {
  const b = (d, t) => `<button class="sm st" data-step="${key}" data-d="${d}">${t}</button>`;
  return up ? b(small, '›') + b(big, '»') : b(-big, '«') + b(-small, '‹');
}
let themes = {};
try {
  themes = (await (await fetch(config.themeFile, { cache: 'no-cache' })).json()).themes;
} catch (e) { /* 테마를 못 읽으면 기본 색 */ }
const theme = () => themes[settings.theme] ?? themes.a ?? { background: ['#05010d', '#0a0420'], sides: { top: '#ff2bd6', bottom: '#00f0ff', left: '#ffe600', right: '#39ff88' } };
const MODE_KEY = 'rhythm4.mode';
let mode = localStorage.getItem(MODE_KEY) === '6' ? 6 : 4;
let auto = false;
let practice = false; // 연습 모드 (Day 27): 켜고 채보를 누르면 구간 고르기 화면

document.getElementById('game').style.display = 'none';
document.body.style.touchAction = 'pan-y'; // 메뉴는 위아래로 밀어 볼 수 있게 (게임 화면은 막아 둠)
const root = document.createElement('div');
document.body.appendChild(root);
const style = document.createElement('style');
document.head.appendChild(style);

function applyTheme() {
  const t = theme();
  const [c1, c2] = [t.sides.bottom, t.sides.top];
  document.body.style.background = `linear-gradient(${t.background[0]}, ${t.background[1] ?? t.background[0]})`;
  const glow = settings.glow ? 1 : 0;
  style.textContent = `
    .m{position:fixed;inset:0;overflow-y:auto;touch-action:pan-y;display:flex;flex-direction:column;align-items:center;gap:14px;padding:calc(28px + env(safe-area-inset-top)) 22px calc(24px + env(safe-area-inset-bottom));box-sizing:border-box;color:#e6f0ff;font-family:system-ui,sans-serif;text-align:center}
    .logo{font-family:'TBDisplay',system-ui;font-size:38px;font-weight:900;letter-spacing:3px;color:#fff;text-shadow:0 0 ${10 * glow}px ${c1},0 0 ${26 * glow}px ${c2};margin-top:8vh}
    .tag{font-size:13px;opacity:.6;letter-spacing:2px}
    .h{font-size:22px;font-weight:800;color:#fff;text-shadow:0 0 ${8 * glow}px ${c1}}
    .back{align-self:flex-start;font-size:16px;color:${c1};background:none;border:none;padding:4px 0}
    .btn{width:100%;max-width:320px;padding:15px;border-radius:14px;border:2px solid ${c1};background:rgba(255,255,255,.04);color:#fff;font-size:18px;font-weight:700;box-shadow:0 0 ${12 * glow}px ${c1}55 inset,0 0 ${10 * glow}px ${c1}66}
    .btn.sub{border-color:rgba(255,255,255,.25);box-shadow:none;font-weight:600;font-size:16px}
    .seg{display:flex;width:100%;max-width:320px;border-radius:14px;overflow:hidden;border:2px solid ${c2}}
    .seg button{flex:1;padding:12px;font-size:17px;font-weight:700;border:none;background:transparent;color:#cfd8ea}
    .seg button.on{background:${c2};color:#0b0d14}
    .card{width:100%;max-width:340px;display:flex;align-items:center;gap:12px;padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);text-align:left;color:#fff}
    .card .t{font-size:17px;font-weight:700}.card .s{font-size:12px;opacity:.6;margin-top:3px}
    .chip{font-family:'TBDisplay',system-ui;min-width:54px;padding:6px 8px;border-radius:10px;font-weight:800;font-size:15px;text-align:center;color:#0b0d14;background:${c1};box-shadow:0 0 ${8 * glow}px ${c1}}
    .row{width:100%;max-width:340px;display:flex;align-items:center;justify-content:space-between;padding:12px 4px;border-bottom:1px solid rgba(255,255,255,.1);font-size:16px}
    .row>span{text-align:left}
    .row .ctl{display:flex;align-items:center;gap:8px}
    .sm.st{min-width:34px;padding:0 6px;font-size:18px}
    .sm{min-width:44px;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.06);color:#fff;font-size:16px;padding:0 10px}
    .sm.on{border-color:${c1};background:${c1};color:#0b0d14;font-weight:700}
    .note{font-size:12px;opacity:.5;line-height:1.6;max-width:340px}
    .ver{font-size:11px;opacity:.3;margin-top:auto}
    .rank{font-family:'TBDisplay',system-ui;font-size:72px;font-weight:900;color:#fff;text-shadow:0 0 ${14 * glow}px ${c1},0 0 ${30 * glow}px ${c2}}
    .big{font-family:'TBDisplay',system-ui;font-size:30px;font-weight:800;letter-spacing:2px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;font-size:15px;max-width:300px;width:100%;text-align:left}
    .grid b{float:right}
    a{color:${c1}}`;
}

const html = (s) => { root.innerHTML = s; root.className = 'm'; root.scrollTop = 0; };
const on = (sel, fn) => root.querySelectorAll(sel).forEach((el) => el.addEventListener('click', fn));
const ver = `<div class="ver">${VERSION}</div>`;
const backBtn = '<button class="back" data-go="start">‹ 뒤로</button>';
const go = (name) => screens[name]();

// 크레딧의 곡 목록 (Day 25): songs.json에서 "suno": true인 곡마다 제목과 "Suno 사용"이 자동으로 나옴
const songCredits = () => songs.filter((s) => s.suno).map((s) => `<div class="row"><span>${s.title}</span><b>Suno 사용</b></div>`).join('');

const screens = {
  start() {
    html(`
      <div class="logo">TURNBEAT</div>
      <div class="tag">폰을 돌려 잡는 4면 리듬게임</div>
      <div style="height:4vh"></div>
      <div class="seg"><button data-mode="4" class="${mode === 4 ? 'on' : ''}">4면</button><button data-mode="6" class="${mode === 6 ? 'on' : ''}">가로 6키</button></div>
      <div class="note">${mode === 6 ? '6키: 폰을 전원 버튼이 위로 가게 눕혀서 해요' : '4면: 노트가 오는 면에 맞춰 폰을 돌려 잡아요'}</div>
      <button class="btn" data-go="songs">곡 선택</button>
      <button class="btn sub" data-go="settings">설정</button>
      <button class="btn sub" data-calib>소리 지연 보정</button>
      <button class="btn sub" data-go="credits">크레딧</button>
      <button class="btn sub" data-tutorial>튜토리얼 (${mode === 6 ? '가로 6키' : '4면'})</button>
      ${ver}`);
    on('[data-mode]', (e) => { mode = Number(e.currentTarget.dataset.mode); localStorage.setItem(MODE_KEY, String(mode)); go('start'); });
    on('[data-go]', (e) => go(e.currentTarget.dataset.go));
    on('[data-calib]', () => { location.href = './?calib=1'; });
    // 튜토리얼 (Day 26, 위치는 임시. 나중 UI 대개편 때 다시 배치): 고른 모드(4면/6키)의 튜토리얼
    on('[data-tutorial]', () => {
      const q = new URLSearchParams({ play: '1', tutorial: '1' });
      if (mode === 6) q.set('mode', '6');
      startGame(q);
    });
  },

  songs() {
    const recs = loadRecords();
    const fmt = (n) => String(n).padStart(7, '0').replace(/\B(?=(\d{3})+$)/g, ',');
    // 최고 기록 한 줄 (Day 25, 간략하게): 점수 · 랭크 · 풀콤보
    const best = (r) => r ? `최고 ${fmt(r.score)} · ${r.rank}${r.fc ? ' · 풀콤보' : ''}` : '기록 없음';
    const list = songs.map((song) => {
      const charts = song.charts.filter((c) => c.mode === mode);
      if (!charts.length) return '';
      return `<div class="h" style="font-size:17px;align-self:center">${song.title}</div>` + charts.map((c) => `
      <button class="card" data-song="${song.id}" data-chart="${c.id}">
        <div class="chip">Lv.${c.level}</div>
        <div><div class="t">${c.name}</div><div class="s">${c.sub} · BPM ${c.bpm} · ${c.sec}초</div><div class="s">${best(recs[recordId(song.id, c.id)])}</div></div>
      </button>`).join('');
    }).join('');
    html(`
      ${backBtn}
      <div class="h">곡 선택 · ${mode === 6 ? '가로 6키' : '4면'}</div>
      <div class="note">${songsError ? `곡 목록 오류: ${songsError}` : '아직 곡이 없어서 시험 곡만 있어요. 곡이 들어오면 여기에 곡과 채보(최대 10개)가 나와요.'}</div>
      ${list}
      <div class="row"><span>자동 플레이로 보기</span><div class="ctl"><button class="sm ${auto ? 'on' : ''}" data-auto>${auto ? '켜짐' : '꺼짐'}</button></div></div>
      <div class="row"><span>연습 모드 <span style="display:block;opacity:.5;font-size:12px">구간을 골라 연습 (실패 없음, 기록 안 남음)</span></span><div class="ctl"><button class="sm ${practice ? 'on' : ''}" data-practice>${practice ? '켜짐' : '꺼짐'}</button></div></div>
      <div class="note">곡을 누르면 2초 뒤 시작해요. 게임 중 일시정지는 4면은 가운데 원, 6키는 오른쪽 위 버튼을 눌러요. 최고 기록은 직접 쳐서 성공한 판만 남아요.</div>
      ${ver}`);
    on('[data-go]', (e) => go(e.currentTarget.dataset.go));
    on('[data-auto]', () => { auto = !auto; go('songs'); });
    on('[data-practice]', () => { practice = !practice; go('songs'); });
    on('[data-chart]', (e) => {
      const { song, chart } = e.currentTarget.dataset;
      if (practice) { screens.practice({ song, chart }); return; }
      const q = new URLSearchParams({ play: '1', song, chart });
      if (mode === 6) q.set('mode', '6');
      if (auto) q.set('auto', '1');
      startGame(q);
    });
  },

  // 연습 모드 구간 고르기 (Day 27): 시작·끝 마디를 « ‹ › »로 (‹ › 1마디, « » config.practice.bigStep마디)
  async practice(sel) {
    const song = songs.find((s) => s.id === sel.song);
    const c = song?.charts.find((x) => x.id === sel.chart);
    if (!c) { go('songs'); return; }
    let raw;
    try { raw = await (await fetch(`${song.folder}/${c.file}`, { cache: 'no-cache' })).json(); } catch (e) { raw = null; }
    const { beatsPerBar, bigStep } = config.practice;
    if (!raw || !(raw.bpm > 0)) {
      html(`<button class="back" data-go="songs">‹ 뒤로</button><div class="h">연습 모드</div><div class="note">이 채보는 연습 모드를 쓸 수 없어요 (박자 단위 채보만).</div>${ver}`);
      on('[data-go]', (e) => go(e.currentTarget.dataset.go));
      return;
    }
    const bars = barInfo(raw, 1, 1, beatsPerBar).bars;
    let from = Math.min(bars, Math.max(1, sel.from ?? 1));
    let to = Math.min(bars, Math.max(from, sel.to ?? bars));
    const t = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
    const draw = () => {
      const info = barInfo(raw, from, to, beatsPerBar);
      html(`
        <button class="back" data-go="songs">‹ 뒤로</button>
        <div class="h">연습 모드 · ${mode === 6 ? '가로 6키' : '4면'}</div>
        <div class="note">${song.title} · ${c.name} (전체 ${bars}마디)</div>
        <div class="row"><span>시작 마디</span><div class="ctl">${step('from', bigStep, 1)}<b style="min-width:42px">${from}</b>${step('from', bigStep, 1, true)}</div></div>
        <div class="row"><span>끝 마디</span><div class="ctl">${step('to', bigStep, 1)}<b style="min-width:42px">${to}</b>${step('to', bigStep, 1, true)}</div></div>
        <div class="note">${from}~${to}마디 · ${t(info.startSec)}~${t(info.endSec)} · 노트 ${info.count}개${info.count ? '' : '<br>이 구간에는 노트가 없어요'}</div>
        <button class="btn" data-start ${info.count ? '' : 'disabled style="opacity:.4"'}>연습 시작</button>
        <div class="row"><span>자동 플레이로 보기</span><div class="ctl"><button class="sm ${auto ? 'on' : ''}" data-auto>${auto ? '켜짐' : '꺼짐'}</button></div></div>
        <div class="note">1마디 = ${beatsPerBar}박. ‹ › 1마디씩, « » ${bigStep}마디씩. 실패 없음, 기록 안 남음.</div>
        ${ver}`);
      on('[data-go]', (e) => go(e.currentTarget.dataset.go));
      on('[data-auto]', () => { auto = !auto; draw(); });
      on('[data-step]', (e) => {
        const { step: key, d } = e.currentTarget.dataset;
        if (key === 'from') { from = Math.min(bars, Math.max(1, from + Number(d))); to = Math.max(to, from); }
        else { to = Math.min(bars, Math.max(1, to + Number(d))); from = Math.min(from, to); }
        draw();
      });
      on('[data-start]', () => {
        if (!info.count) return;
        const q = new URLSearchParams({ play: '1', song: song.id, chart: c.id, practice: '1', from: String(from), to: String(to) });
        if (mode === 6) q.set('mode', '6');
        if (auto) q.set('auto', '1');
        startGame(q);
      });
    };
    draw();
  },

  settings() {
    const lat = loadLatency();
    const themeBtns = Object.entries(themes).map(([id, t]) => `
      <button class="sm ${settings.theme === id ? 'on' : ''}" data-theme="${id}" style="display:flex;align-items:center;gap:6px">
        <span style="width:12px;height:12px;border-radius:50%;background:${t.sides.bottom};box-shadow:0 0 6px ${t.sides.bottom}"></span>${t.name}</button>`).join('');
    html(`
      ${backBtn}
      <div class="h">설정</div>
      <div class="row" style="flex-direction:column;align-items:flex-start;gap:10px"><span>테마</span><div class="ctl" style="flex-wrap:wrap">${themeBtns}</div></div>
      <div class="row"><span>빛 번짐 <span style="opacity:.5;font-size:12px">(버벅이면 끄기)</span></span><div class="ctl"><button class="sm ${settings.glow ? 'on' : ''}" data-glow>${settings.glow ? '켜짐' : '꺼짐'}</button></div></div>
      <div class="row"><span>노트 속도 <span style="display:block;opacity:.5;font-size:12px">클수록 빠름</span></span><div class="ctl">${step('speed', '1', '0.1')}<b style="min-width:42px">${settings.speed.toFixed(2)}</b>${step('speed', '1', '0.1', true)}</div></div>
      <div class="row"><span>음악 크기</span><div class="ctl">${step('musicVolume', 10, 1)}<b style="min-width:42px">${settings.musicVolume}%</b>${step('musicVolume', 10, 1, true)}</div></div>
      <div class="row"><span>효과음 크기 <span style="display:block;opacity:.5;font-size:12px">키 소리·메트로놈</span></span><div class="ctl">${step('sfxVolume', 10, 1)}<b style="min-width:42px">${settings.sfxVolume}%</b>${step('sfxVolume', 10, 1, true)}</div></div>
      <div class="row"><span>바닥 줄무늬 <span style="opacity:.5;font-size:12px">(레인 구분)</span></span><div class="ctl"><button class="sm ${settings.laneStripes ? 'on' : ''}" data-flag="laneStripes">${settings.laneStripes ? '켜짐' : '꺼짐'}</button></div></div>
      <div class="row"><span>노트 레인 빛 <span style="opacity:.5;font-size:12px">(레인 구분)</span></span><div class="ctl"><button class="sm ${settings.laneLights ? 'on' : ''}" data-flag="laneLights">${settings.laneLights ? '켜짐' : '꺼짐'}</button></div></div>
      <div class="row"><span>소리 지연 보정</span><div class="ctl"><button class="sm" data-lat="-5">−5</button><b>${lat}ms</b><button class="sm" data-lat="5">+5</button></div></div>
      <button class="btn sub" data-calib>지연 보정 자동으로 재기</button>
      <button class="btn sub" data-reset style="opacity:.7">기본값으로 (보정값 빼고)</button>
      <div class="note">노트 속도 ${config.speed.min.toFixed(1)}~${config.speed.max.toFixed(1)} (지금 ${(speedToTravelMs(settings.speed) / 1000).toFixed(2)}초 만에 도착). 음악 크기는 곡이 들어오면 적용돼요. 레인 구분은 4면에만. 설정은 이 폰에 저장돼요.</div>
      ${ver}`);
    const save = () => { saveSettings(settings); applyTheme(); go('settings'); };
    on('[data-go]', (e) => go(e.currentTarget.dataset.go));
    on('[data-theme]', (e) => { settings.theme = e.currentTarget.dataset.theme; save(); });
    on('[data-glow]', () => { settings.glow = !settings.glow; save(); });
    // << < 값 > >> (Day 23): 큰 걸음·작은 걸음
    on('[data-step]', (e) => {
      const { step: key, d } = e.currentTarget.dataset;
      if (key === 'speed') {
        const v = Math.round((settings.speed + Number(d)) * 100) / 100; // 0.01 단위 (Day 50)
        settings.speed = Math.min(config.speed.max, Math.max(config.speed.min, v));
      } else {
        settings[key] = Math.min(100, Math.max(0, settings[key] + Number(d)));
      }
      save();
    });
    on('[data-flag]', (e) => { const k = e.currentTarget.dataset.flag; settings[k] = !settings[k]; save(); });
    on('[data-lat]', (e) => { saveLatency(loadLatency() + Number(e.currentTarget.dataset.lat)); go('settings'); });
    on('[data-calib]', () => { location.href = './?calib=1'; });
    on('[data-reset]', () => { Object.assign(settings, DEFAULTS); save(); });
  },

  credits() {
    html(`
      ${backBtn}
      <div class="logo" style="font-size:34px;margin-top:4vh">TURNBEAT</div>
      <div class="row"><span>기획·플레이 테스트</span><b>제작자</b></div>
      <div class="row"><span>음악</span><b>Suno로 만든 오리지널 곡</b></div>
      <div class="row"><span>코드</span><b>Claude와 함께</b></div>
      ${songCredits()}
      <div class="note">곡이 들어오면 곡마다 제목과 "Suno 사용"을 적어요. 제작자 이름은 원하실 때 넣을게요.</div>
      ${ver}`);
    on('[data-go]', (e) => go(e.currentTarget.dataset.go));
  },
};

applyTheme();
// 결과 화면에서 "곡 선택"을 누르고 왔으면 곡 선택 화면부터 (Day 24)
// 연습 모드 끝 화면에서 "구간 다시 고르기"를 누르고 왔으면 그 채보의 구간 고르기 화면부터 (Day 27)
const first = sessionStorage.getItem('tb.menu');
sessionStorage.removeItem('tb.menu');
if (first === 'practice') {
  let sel = null;
  try { sel = JSON.parse(sessionStorage.getItem('tb.practice')); } catch (e) { /* 없으면 곡 선택 */ }
  practice = true;
  if (sel) screens.practice(sel); else go('songs');
} else go(first === 'songs' ? 'songs' : 'start');
