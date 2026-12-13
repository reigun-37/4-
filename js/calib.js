// 소리 지연 보정 화면 (Day 17). 주소 뒤 ?calib=1 로 연다. 설정 화면(Day 23)이 생기면 그쪽으로 옮긴다.
//
// 재는 법: intervalMs 간격으로 삑 소리를 beeps번 울리고, 들리는 순간에 화면 아무 데나 탭한다.
//  - 탭 시각 - 가장 가까운 삑 예약 시각 = 소리가 늦게 들리는 시간 + 사람 반응 차이
//  - 처음 warmup번은 연습으로 빼고, 나머지의 평균(5ms 단위)을 보정값으로 폰에 저장
//  - 화면에는 삑에 맞춘 깜빡임을 넣지 않는다 (눈으로 맞추면 소리 지연을 못 잼)
// 보정값은 게임 시계(js/game/clock.js)의 latencyMs로 들어가 판정과 노트 위치를 함께 옮긴다.

import { VERSION, config } from './config.js';
import { AudioEngine } from './audio/audio.js';
import { loadLatency, saveLatency } from './game/latency.js';

const cfg = config.calib;
const audio = new AudioEngine();

document.getElementById('game').style.display = 'none';
const root = document.createElement('div');
root.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;box-sizing:border-box;color:#dfe6f2;font-family:system-ui,sans-serif;text-align:center;';
root.innerHTML = `
  <div style="font-size:22px;font-weight:bold">소리 지연 보정</div>
  <div id="guide" style="font-size:15px;line-height:1.6;opacity:.8">시작을 누르면 삑 소리가 ${cfg.beeps}번 울려요.<br>소리가 <b>들리는 순간</b> 화면 아무 데나 탭하세요.<br>처음 ${cfg.warmup}번은 연습이에요. 이어폰을 쓸 거면 끼고 재요.</div>
  <div id="count" style="font-size:44px;font-weight:bold;min-height:56px"></div>
  <button id="start" style="font-size:20px;padding:14px 40px;border-radius:12px;border:none;background:#4fd1ff;color:#0b0d14;font-weight:bold">시작</button>
  <div id="result" style="font-size:17px;min-height:24px"></div>
  <div style="display:flex;align-items:center;gap:14px;font-size:17px">
    <button id="minus" style="font-size:18px;width:56px;height:44px;border-radius:10px;border:1px solid #556;background:#1a1f2b;color:#dfe6f2">−5</button>
    <div>보정값 <b id="value"></b></div>
    <button id="plus" style="font-size:18px;width:56px;height:44px;border-radius:10px;border:1px solid #556;background:#1a1f2b;color:#dfe6f2">+5</button>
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

let beepTimes = null; // 삑 예약 시각 (오디오 시각, ms)
let taps = [];

$('start').addEventListener('click', async (e) => {
  e.stopPropagation();
  await audio.unlock();
  const t0 = audio.now() * 1000 + cfg.leadMs;
  beepTimes = Array.from({ length: cfg.beeps }, (_, i) => t0 + i * cfg.intervalMs);
  beepTimes.forEach((t, i) => audio.beep(i < cfg.warmup ? cfg.accentFreq : cfg.freq, cfg.durationSec, t / 1000, cfg.volume));
  taps = [];
  $('start').style.visibility = 'hidden';
  $('result').textContent = '';
  $('count').textContent = '준비';
  // 마지막 삑 뒤 조금 기다렸다 계산
  setTimeout(finish, cfg.leadMs + cfg.beeps * cfg.intervalMs + 400);
});

// 탭: 누른 순간(pointerdown)의 오디오 시각. 이벤트가 처리되기까지 걸린 시간만큼 앞으로 당겨 정확하게
root.addEventListener('pointerdown', (e) => {
  if (!beepTimes || e.target.tagName === 'BUTTON' || e.target.tagName === 'A') return;
  const handlerDelay = Math.max(0, performance.now() - e.timeStamp);
  const t = audio.now() * 1000 - (handlerDelay < 100 ? handlerDelay : 0);
  // 가장 가까운 삑
  let best = 0;
  for (let i = 1; i < beepTimes.length; i++) if (Math.abs(t - beepTimes[i]) < Math.abs(t - beepTimes[best])) best = i;
  const diff = t - beepTimes[best];
  if (Math.abs(diff) > cfg.intervalMs / 2) return;
  taps.push({ i: best, diff });
  $('count').textContent = `${best + 1} / ${cfg.beeps}`;
});

function finish() {
  $('start').style.visibility = 'visible';
  $('start').textContent = '다시 재기';
  $('count').textContent = '';
  // 같은 삑에 여러 번 탭했으면 첫 번째만, 연습 삑은 빼기
  const seen = new Set();
  const used = taps.filter((t) => t.i >= cfg.warmup && !seen.has(t.i) && seen.add(t.i));
  beepTimes = null;
  const need = Math.ceil((cfg.beeps - cfg.warmup) / 2);
  if (used.length < need) {
    $('result').textContent = `탭이 ${used.length}번뿐이라 못 쟀어요. 다시 해 주세요 (${need}번 이상).`;
    return;
  }
  const avg = used.reduce((s, t) => s + t.diff, 0) / used.length;
  value = saveLatency(avg);
  $('result').textContent = `${used.length}번 평균: 소리가 ${Math.abs(Math.round(avg))}ms ${avg >= 0 ? '늦게' : '일찍'} 들려요 → 저장했어요`;
  show();
}
