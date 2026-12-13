// 소리 지연 보정 화면 (Day 17, 보완: 아르케아식). 주소 뒤 ?calib=1 로 연다. 설정 화면(Day 23)이 생기면 그쪽으로 옮긴다.
//
// 재는 법: rounds번 반복한다. 한 번에 삑 소리를 clicks번(intervalMs 간격) 들려주고,
// 그다음 박자에는 소리 없이 플레이어가 탭한다. 그 뒤 restBeats박 쉬고 다음 번.
//  - 탭 시각 - 소리 없는 박자의 예약 시각 = 소리가 늦게 들리는 시간 (박자를 들은 대로 다음 박을 치므로)
//  - tapWindowMs 안의 첫 탭만 인정. 인정된 탭들의 평균(5ms 단위)을 보정값으로 폰에 저장
//  - 화면에는 박자에 맞춘 깜빡임·글자를 넣지 않는다 (눈으로 맞추면 소리 지연을 못 잼)
// 보정값은 게임 시계(js/game/clock.js)의 latencyMs로 들어가 판정과 노트 위치를 함께 옮긴다.

import { VERSION, config } from './config.js';
import { AudioEngine } from './audio/audio.js';
import { loadLatency, saveLatency } from './game/latency.js';

const cfg = config.calib;
const audio = new AudioEngine();
const roundBeats = cfg.clicks + 1 + cfg.restBeats; // 한 번에 걸리는 박자 수

document.getElementById('game').style.display = 'none';
const root = document.createElement('div');
root.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;box-sizing:border-box;color:#dfe6f2;font-family:system-ui,sans-serif;text-align:center;';
const btn = 'font-size:18px;width:56px;height:44px;border-radius:10px;border:1px solid #556;background:#1a1f2b;color:#dfe6f2';
root.innerHTML = `
  <div style="font-size:22px;font-weight:bold">소리 지연 보정</div>
  <div id="guide" style="font-size:15px;line-height:1.7;opacity:.85;text-align:left;max-width:340px">
    <b>하는 법</b><br>
    1. 시작을 누르면 "삑 · 삑 · 삑" 세 번 울려요<br>
    2. 같은 박자로 <b>네 번째 박자</b>에 화면 아무 데나 탭하세요 (네 번째는 소리가 안 나요)<br>
    3. 이걸 ${cfg.rounds}번 반복해요. 끝나면 평균을 저장해요<br>
    <span style="opacity:.7">화면 말고 소리만 듣고 치세요. 이어폰을 쓸 거면 끼고 재요.</span>
  </div>
  <div id="count" style="font-size:40px;font-weight:bold;min-height:50px"></div>
  <button id="start" style="font-size:20px;padding:14px 40px;border-radius:12px;border:none;background:#4fd1ff;color:#0b0d14;font-weight:bold">시작</button>
  <div id="result" style="font-size:16px;min-height:24px;line-height:1.6"></div>
  <div style="display:flex;align-items:center;gap:14px;font-size:17px">
    <button id="minus" style="${btn}">−5</button>
    <div>보정값 <b id="value"></b></div>
    <button id="plus" style="${btn}">+5</button>
  </div>
  <div style="font-size:13px;opacity:.6;line-height:1.6">+는 "소리가 늦게 들림", −는 "소리가 일찍 들림"이에요.<br>값은 이 폰에 저장되고 게임에 바로 적용돼요.</div>
  <div style="display:flex;gap:18px;font-size:15px"><a href="./" style="color:#4fd1ff">4면 게임으로</a><a href="./?mode=6" style="color:#4fd1ff">6키로</a></div>
  <div style="font-size:12px;opacity:.35">${VERSION}</div>`;
document.body.appendChild(root);

const $ = (id) => root.querySelector('#' + id);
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
  }
  taps = targets.map(() => null);
  $('start').style.visibility = 'hidden';
  $('guide').style.opacity = '.35';
  $('result').textContent = '';
  // 몇 번째인지 표시 (박자와 상관없는 때에 바꿈: 각 번 시작 0.25초 전)
  targets.forEach((t, r) => {
    const at = t - cfg.clicks * cfg.intervalMs - 250 - audio.now() * 1000;
    setTimeout(() => { $('count').textContent = `${r + 1} / ${cfg.rounds}`; }, Math.max(0, at));
  });
  setTimeout(finish, cfg.leadMs + cfg.rounds * roundBeats * cfg.intervalMs);
});

// 탭: 누른 순간(pointerdown)의 오디오 시각. 이벤트가 처리되기까지 걸린 시간만큼 앞으로 당겨 정확하게
root.addEventListener('pointerdown', (e) => {
  if (!targets || e.target.tagName === 'BUTTON' || e.target.tagName === 'A') return;
  const handlerDelay = Math.max(0, performance.now() - e.timeStamp);
  const t = audio.now() * 1000 - (handlerDelay < 100 ? handlerDelay : 0);
  targets.forEach((target, r) => {
    const diff = t - target;
    if (taps[r] === null && Math.abs(diff) <= cfg.tapWindowMs) taps[r] = diff;
  });
});

function finish() {
  targets = null;
  $('start').style.visibility = 'visible';
  $('start').textContent = '다시 재기';
  $('guide').style.opacity = '.85';
  $('count').textContent = '';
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
