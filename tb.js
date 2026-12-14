// 메뉴 화면 공통 (Day 52). 타이틀·신전·회랑·난이도의 방·곡 선택·설정이 맨 먼저 읽는다.
//  1) 개발자 모드 스위치: 주소 뒤 ?dev=1 이면 켜고 ?dev=0 이면 끔 (폰에 기억, rhythm4.dev)
//     개발자 모드 = 시험 버튼·컷씬 버튼·예시(가짜) 곡이 있는 예전 시험 화면 그대로. 꺼져 있으면 정식 화면
//  2) 정식 화면이면 주소의 진행 값(phase·count·clears·pur·ended)을 폰에 저장된 진짜 진행 상황으로 바꿔 넣음
//     (각 화면은 주소의 이 값으로 배경 신전·유리 빛 색·구 모양을 정함)
//  진행 상황 저장 자리·모양은 js/game/progress.js, js/config.js의 progress.key와 같다
'use strict';
(function () {
  const DEV_KEY = 'rhythm4.dev', PROGRESS_KEY = 'rhythm4.progress';
  const q = new URLSearchParams(location.search);
  try {
    if (q.get('dev') === '1') localStorage.setItem(DEV_KEY, '1');
    else if (q.get('dev') === '0') localStorage.removeItem(DEV_KEY);
  } catch (e) { /* 저장 못 하면 이번만 */ }
  let dev = false;
  try { dev = localStorage.getItem(DEV_KEY) === '1'; } catch (e) { /* 정식 */ }
  window.TB_DEV = dev;
  // Day 65: 정식이면 버전 글자(.ver)를 숨김 (버전은 설정 → 정보 탭에만). 개발자 모드는 그대로 보임
  document.documentElement.classList.toggle('tbdev', dev);
  if (!dev) { const st = document.createElement('style'); st.textContent = 'html:not(.tbdev) .ver { display: none !important; }'; (document.head || document.documentElement).appendChild(st); }
  // 인터넷 없이 실행·최신 파일 먼저 받기 (sw.js, Day 58 보완): 첫 화면이 타이틀이라 여기서도 등록
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) { /* 없음 */ }
  let p = {};
  try { p = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') || {}; } catch (e) { p = {}; }
  p = { phase: 0, ended: false, lights: 0, shards: 0, pur: 0, fall: 0, volSongs: {}, volShown: {}, ...p };
  window.TB_PROGRESS = p;
  const had = q.has('dev');
  q.delete('dev');
  if (!dev) {
    q.delete('gain'); // 시험용 "깬 판 수"는 정식에서 안 씀 (빛은 진행 상황의 fall)
    q.set('phase', p.phase === 1 ? '1' : '0');
    q.set('count', String(p.shards));
    q.set('clears', String(p.lights));
    q.set('pur', (p.pur / 100).toFixed(2));
    q.set('ended', p.ended ? '1' : '0');
  } else if (!had) return;
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
})();
// 버전 글자 (Day 52): data-build 칸에 index.html의 build 값(예: Day 52)을 넣음 → 폰에서 새 버전이 왔는지 확인
addEventListener('DOMContentLoaded', () => {
  const els = document.querySelectorAll('[data-build]');
  if (!els.length) return;
  fetch('index.html', { cache: 'no-cache' }).then((r) => r.text()).then((h) => {
    const m = h.match(/<meta name="build" content="([^"]*)"/);
    if (m) els.forEach((e) => { e.textContent = m[1] + (window.TB_DEV ? ' · 개발자' : ''); });
  }).catch(() => {});
});

// 조작 안내 (Day 65): data-hint="이름"인 글자는 그 조작을 한 번 해 보기 전까지만 보임. 해 본 뒤엔 data-short 글자로 바뀜(없으면 숨김)
//  화면에서 그 조작을 하면 TB_HINT_DONE('이름') → 폰에 기억(tb.hint.이름). 개발자 모드는 늘 보임
window.TB_HINT_DONE = (name) => { try { localStorage.setItem('tb.hint.' + name, '1'); } catch (e) { /* 이번만 */ } };
addEventListener('DOMContentLoaded', () => {
  if (window.TB_DEV) return;
  document.querySelectorAll('[data-hint]').forEach((el) => {
    let done = false;
    try { done = localStorage.getItem('tb.hint.' + el.dataset.hint) === '1'; } catch (e) { /* 보임 */ }
    if (!done) return;
    if (el.dataset.short != null) el.textContent = el.dataset.short; else el.style.display = 'none';
  });
});
