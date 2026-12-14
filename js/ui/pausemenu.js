// 일시정지 화면 (Day 55). Day 50 시험 화면(pause.html, beam.html)의 PAUSE 유리판을 실제 게임에 붙임.
// 게임이 흐리게 비쳐 보이는 유리 위에 왼쪽 곡 정보(곡·채보·진행 막대), 오른쪽 버튼(이어하기·처음부터 다시·나가기).
// 늘 가로: 폰이 세로면 이 화면만 눕힘. 버튼을 누르면 onButton('resume' | 'restart' | 'exit')
// 그리기·버튼만 하고 게임은 모른다 (멈추기·3·2·1은 js/game/pause.js, js/main.js)

const CSS = `
@font-face { font-family: 'Cinzel'; src: url(fonts/Cinzel.woff2) format('woff2'); font-weight: 400 900; font-display: swap; }
.tbv { --glow: 255,214,150; --soft: 255,236,200; --acc: #ffe2b0; position: fixed; left: 0; top: 0; width: 100%; height: 100%; z-index: 5; display: flex; align-items: center; justify-content: center;
  color: #fff6e6; font-family: 'Noto Serif KR', 'Nanum Myeongjo', 'AppleMyungjo', serif; touch-action: none; -webkit-user-select: none; user-select: none;
  background: radial-gradient(circle at 50% 45%, rgba(var(--glow),.12), rgba(4,4,12,.72) 60%); backdrop-filter: blur(7px) saturate(.8); -webkit-backdrop-filter: blur(7px) saturate(.8);
  opacity: 0; pointer-events: none; transition: opacity .3s; transform-origin: 0 0; }
.tbv.on { opacity: 1; pointer-events: auto; }
.tbv .card { width: min(520px, 86%); display: grid; grid-template-columns: 1fr 1fr; column-gap: 26px; align-items: center; transform: scale(.94); transition: transform .35s cubic-bezier(.2,1.2,.4,1); }
.tbv.on .card { transform: none; }
.tbv .info { text-align: center; }
.tbv .pz { font-family: 'Cinzel', serif; font-size: 26px; font-weight: 700; letter-spacing: .5em; padding-left: .5em; color: transparent; background: linear-gradient(180deg, #fffaf0, rgb(var(--glow))); -webkit-background-clip: text; background-clip: text; filter: drop-shadow(0 0 10px rgba(var(--glow),.6)); }
.tbv .line { width: 60%; height: 1px; margin: 8px auto 12px; background: linear-gradient(90deg, transparent, rgba(var(--soft),.8), transparent); }
.tbv .song { font-size: 14px; font-weight: 700; letter-spacing: 1px; }
.tbv .chart { font-size: 10px; opacity: .65; margin-top: 3px; letter-spacing: 1px; }
.tbv .chart b { font-family: 'Cinzel', serif; color: var(--acc); }
.tbv .prog { margin: 12px 4px 4px; }
.tbv .bar { position: relative; height: 3px; border-radius: 2px; background: rgba(255,255,255,.15); }
.tbv .bar i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 2px; background: linear-gradient(90deg, rgba(var(--glow),.7), #fff); box-shadow: 0 0 6px rgba(var(--glow),.9); }
.tbv .bar em { position: absolute; top: 50%; width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; border-radius: 50%; background: #fff; box-shadow: 0 0 8px rgba(var(--glow),1); }
.tbv .tm { display: flex; justify-content: space-between; font-family: 'Cinzel', serif; font-size: 10px; opacity: .6; margin-top: 5px; }
.tbv .btn { display: block; text-align: center; white-space: nowrap; margin-top: 9px; padding: 11px; border-radius: 13px; font-size: 14px; font-weight: 700; letter-spacing: 3px; cursor: pointer;
  background: linear-gradient(180deg, rgba(255,250,240,.14), rgba(var(--soft),.05)); border: 1px solid rgba(var(--soft),.32); box-shadow: inset 0 1px 0 rgba(255,255,255,.3); }
.tbv .btn.main { margin-top: 0; background: linear-gradient(180deg, rgba(var(--soft),.6), rgba(var(--glow),.28)); box-shadow: 0 0 18px rgba(var(--glow),.45), inset 0 1px 0 rgba(255,255,255,.6); text-shadow: 0 0 8px rgba(var(--glow),.9); border-color: rgba(var(--soft),.8); }
.tbv .btn:active { transform: scale(.97); }
.tbv .btn.small { font-size: 12px; letter-spacing: 1px; padding: 9px; opacity: .85; }
.tbv .two { display: flex; gap: 8px; }
.tbv .two .btn { flex: 1; }
`;

const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

export function createPauseMenu(onButton) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.className = 'tbv';
  el.innerHTML = `<div class="card">
    <div class="info"><div class="pz">PAUSE</div><div class="line"></div><div class="song"></div><div class="chart"></div>
      <div class="prog"><div class="bar"><i></i><em></em></div><div class="tm"><span class="now">0:00</span><span class="len">0:00</span></div></div></div>
    <div class="acts"><div class="btn main" data-b="resume">이어하기</div>
      <div class="two"><div class="btn small" data-b="restart">처음부터 다시</div><div class="btn small" data-b="exit">나가기</div></div></div>
  </div>`;
  document.body.appendChild(el);
  el.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); onButton(b.dataset.b); }));
  // 늘 가로 (폰이 세로면 이 화면만 눕힘)
  const lay = () => {
    const rot = innerHeight > innerWidth;
    el.style.width = rot ? innerHeight + 'px' : '';
    el.style.height = rot ? innerWidth + 'px' : '';
    el.style.transform = rot ? `translateX(${innerWidth}px) rotate(90deg)` : '';
  };
  addEventListener('resize', lay); lay();
  const q = (s) => el.querySelector(s);
  return {
    // info = { song, chart(채보 이름), lv(1~100), six, nowSec, lenSec }
    show(info) {
      q('.song').textContent = info.song || '';
      q('.chart').innerHTML = `${info.six ? '6키' : '4면'}${info.chart ? ' · ' + info.chart : ''}${info.lv ? ` <b>Lv.${(info.lv / 10).toFixed(1)}</b>` : ''}`;
      const p = info.lenSec > 0 ? Math.min(1, Math.max(0, info.nowSec / info.lenSec)) : 0;
      q('.bar i').style.width = p * 100 + '%'; q('.bar em').style.left = p * 100 + '%';
      q('.now').textContent = mmss(info.nowSec); q('.len').textContent = mmss(info.lenSec);
      lay();
      el.classList.add('on');
    },
    hide() { el.classList.remove('on'); },
  };
}
