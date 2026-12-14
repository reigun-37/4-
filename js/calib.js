// 소리 지연 보정 화면 (Day 17, 보완: 아르케아식). 주소 뒤 ?calib=1 로 연다. 설정 화면(Day 23)이 생기면 그쪽으로 옮긴다.
//
// 재는 법: rounds번 반복한다. 한 번에 삑 소리를 clicks번(intervalMs 간격) 들려주고,
// 그다음 박자에 다른 소리(띡)가 날 때 플레이어가 탭한다 (Day 17 보완: 똑똑똑띡). 그 뒤 restBeats박 쉬고 다음 번.
//  - 탭 시각 - 소리 없는 박자의 예약 시각 = 소리가 늦게 들리는 시간 (박자를 들은 대로 다음 박을 치므로)
//  - tapWindowMs 안의 첫 탭만 인정. 인정된 탭들의 평균(5ms 단위)을 보정값으로 폰에 저장
//  - 박자 동그라미 4개 (Day 17 보완): 1~3번은 삑 예약 시각에 켜지고, 4번(탭할 박자)은 미리 켜지지 않고
//    탭했을 때만 채워진다 (4번을 눈으로 보고 치면 소리 지연을 못 재므로). 위쪽 작은 점은 몇 번째인지
// 보정값은 게임 시계(js/game/clock.js)의 latencyMs로 들어가 판정과 노트 위치를 함께 옮긴다.

import { VERSION, config } from './config.js';
import { AudioEngine } from './audio/audio.js';
import { loadLatency, saveLatency } from './game/latency.js';
import { GameClock } from './game/clock.js';

const cfg = config.calib;
const audio = new AudioEngine();
const smooth = new GameClock(audio); // 게임과 같은 매끄러운 소리 시계 (Day 59)
const roundBeats = cfg.clicks + 1 + cfg.restBeats; // 한 번에 걸리는 박자 수

document.getElementById('game').style.display = 'none';
const root = document.createElement('div');
root.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;box-sizing:border-box;color:#dfe6f2;font-family:system-ui,sans-serif;text-align:center;';
const btn = 'font-size:18px;width:56px;height:44px;border-radius:10px;border:1px solid #556;background:#1a1f2b;color:#dfe6f2';
root.innerHTML = `
  <div style="font-size:22px;font-weight:bold">소리 지연 보정</div>
  <div id="guide" style="font-size:15px;line-height:1.7;opacity:.85;text-align:left;max-width:340px">
    <b>하는 법</b><br>
    1. 시작을 누르면 "똑 · 똑 · 똑 · 띡" 소리가 나요<br>
    2. 네 번째 <b>띡</b>(노란 점선 동그라미)에 맞춰 화면 아무 데나 탭하세요<br>
    3. 이걸 ${cfg.rounds}번 반복해요. 끝나면 평균을 저장해요<br>
    <span style="opacity:.7">동그라미보다 소리에 맞춰 치는 게 더 정확해요. 이어폰을 쓸 거면 끼고 재요.</span>
  </div>
  <div id="rounds" style="display:flex;gap:8px;min-height:12px"></div>
  <div id="beats" style="display:flex;gap:18px;align-items:center;min-height:56px"></div>
  <button id="start" style="font-size:20px;padding:14px 40px;border-radius:12px;border:none;background:#4fd1ff;color:#0b0d14;font-weight:bold">시작</button>
  <div id="result" style="font-size:16px;min-height:24px;line-height:1.6"></div>
  <div style="display:flex;align-items:center;gap:14px;font-size:17px">
    <button id="minus" style="${btn}">−5</button>
    <div>보정값 <b id="value"></b></div>
    <button id="plus" style="${btn}">+5</button>
  </div>
  <div style="font-size:13px;opacity:.6;line-height:1.6">+는 "소리가 늦게 들림", −는 "소리가 일찍 들림"이에요.<br>값은 이 폰에 저장되고 게임에 바로 적용돼요.</div>
  <div style="display:flex;gap:18px;font-size:15px"><a href="settings.html" style="color:#4fd1ff">설정으로</a></div>
  <div style="font-size:12px;opacity:.35">${VERSION}</div>`;
document.body.appendChild(root);

const $ = (id) => root.querySelector('#' + id);

// 박자 동그라미 4개와 몇 번째인지 점
const beatEls = Array.from({ length: cfg.clicks + 1 }, (_, i) => {
  const el = document.createElement('div');
  const last = i === cfg.clicks;
  el.style.cssText = `width:${last ? 46 : 38}px;height:${last ? 46 : 38}px;border-radius:50%;box-sizing:border-box;border:3px ${last ? 'dashed' : 'solid'} ${last ? '#ffd166' : '#4fd1ff'};transition:background .06s;`;
  $('beats').appendChild(el);
  return el;
});
const roundEls = Array.from({ length: cfg.rounds }, () => {
  const el = document.createElement('div');
  el.style.cssText = 'width:10px;height:10px;border-radius:50%;background:#2a3142;';
  $('rounds').appendChild(el);
  return el;
});
const resetBeats = () => beatEls.forEach((el, i) => { el.style.background = 'transparent'; el.style.transform = ''; el.textContent = ''; });
resetBeats();

// 매 프레임: 지금 몇 번째의 몇 번째 삑까지 울렸는지 보고 동그라미 켜기 (4번은 탭할 때만)
let lastRound = -1;
function tick() {
  if (!targets) return;
  const now = smooth.audioMs();
  const r = targets.findIndex((t) => now < t + (cfg.restBeats + 0.5) * cfg.intervalMs);
  if (r < 0) { requestAnimationFrame(tick); return; }
  if (r !== lastRound) { resetBeats(); lastRound = r; }
  roundEls.forEach((el, i) => { el.style.background = i < r ? '#4fd1ff' : i === r ? '#dfe6f2' : '#2a3142'; });
  const base = targets[r] - cfg.clicks * cfg.intervalMs;
  for (let i = 0; i < cfg.clicks; i++) {
    const on = now >= base + i * cfg.intervalMs;
    beatEls[i].style.background = on ? '#4fd1ff' : 'transparent';
    beatEls[i].style.transform = on && now < base + i * cfg.intervalMs + 90 ? 'scale(1.15)' : '';
  }
  requestAnimationFrame(tick);
}
let value = loadLatency();
const show = () => { $('value').textContent = `${value}ms`; };
show();
$('minus').addEventListener('click', () => { value = saveLatency(value - config.latency.stepMs); show(); });
$('plus').addEventListener('click', () => { value = saveLatency(value + config.latency.stepMs); show(); });

let targets = null; // 번마다 탭해야 하는 박자의 예약 시각 (오디오 시각, ms)
let taps = [];       // 번마다 첫 탭의 차이(ms), 없으면 null

$('start').addEventListener('click', async (e) => {
  e.stopPropagation();
  await audio.unlock();
  const t0 = audio.now() * 1000 + cfg.leadMs;
  targets = [];
  for (let r = 0; r < cfg.rounds; r++) {
    const base = t0 + r * roundBeats * cfg.intervalMs;
    for (let i = 0; i < cfg.clicks; i++) audio.beep(cfg.freq, cfg.durationSec, (base + i * cfg.intervalMs) / 1000, cfg.volume);
    targets.push(base + cfg.clicks * cfg.intervalMs);
    audio.beep(cfg.targetFreq, cfg.durationSec, targets[r] / 1000, cfg.volume); // 탭할 박자: 다른 소리
  }
  taps = targets.map(() => null);
  $('start').style.visibility = 'hidden';
  $('guide').style.opacity = '.35';
  $('result').textContent = '';
  lastRound = -1;
  resetBeats();
  requestAnimationFrame(tick);
  setTimeout(finish, cfg.leadMs + cfg.rounds * roundBeats * cfg.intervalMs);
});

// 탭: 누른 순간(pointerdown)의 오디오 시각. 이벤트가 처리되기까지 걸린 시간만큼 앞으로 당겨 정확하게
root.addEventListener('pointerdown', (e) => {
  if (!targets || e.target.tagName === 'BUTTON' || e.target.tagName === 'A') return;
  const handlerDelay = Math.max(0, performance.now() - e.timeStamp);
  const t = smooth.audioMs() - (handlerDelay < config.input.maxDelayMs ? handlerDelay : 0);
  targets.forEach((target, r) => {
    const diff = t - target;
    if (taps[r] === null && Math.abs(diff) <= cfg.tapWindowMs) {
      taps[r] = diff;
      // 탭했을 때만 4번 동그라미를 채움
      const el = beatEls[cfg.clicks];
      el.style.background = '#ffd166';
      el.style.transform = 'scale(1.15)';
      setTimeout(() => { el.style.transform = ''; }, 90);
    }
  });
});

function finish() {
  targets = null;
  $('start').style.visibility = 'visible';
  $('start').textContent = '다시 재기';
  $('guide').style.opacity = '.85';
  resetBeats();
  roundEls.forEach((el) => { el.style.background = '#4fd1ff'; });
  const used = taps.filter((d) => d !== null);
  const each = taps.map((d) => (d === null ? '–' : `${Math.round(d)}`)).join(' / ');
  const need = Math.ceil(cfg.rounds / 2);
  if (used.length < need) {
    $('result').innerHTML = `탭이 ${used.length}번만 잡혀서 못 쟀어요. 다시 해 주세요.<br><span style="opacity:.6">번마다: ${each}ms</span>`;
    return;
  }
  const avg = used.reduce((s, d) => s + d, 0) / used.length;
  value = saveLatency(avg);
  $('result').innerHTML = `평균: 소리가 ${Math.abs(Math.round(avg))}ms ${avg >= 0 ? '늦게' : '일찍'} 들려요 → 저장했어요<br><span style="opacity:.6">번마다: ${each}ms</span>`;
  show();
}
