// 아이폰 홈 화면 웹앱 화면 크기 맞추기 (Day 58 보완).
// 홈 화면 웹앱(상태 표시줄 비침)에서는 아이폰이 화면 높이를 실제보다 작게 알려 주는 경우가 있어,
// 메뉴 화면이 한쪽으로 쏠리고 반대쪽에 검은 띠가 생긴다. 그래서 홈 화면 웹앱일 때만 화면 크기를 기기 화면 크기로 고쳐 쓴다.
// 사파리·크롬·안드로이드에서는 아무것도 하지 않는다. 메뉴 화면(tb.js 앞)과 게임(index.html)이 맨 먼저 읽는다.
'use strict';
(function () {
  if (navigator.standalone !== true || !window.screen) return;
  var real = { w: Object.getOwnPropertyDescriptor(window, 'innerWidth'), h: Object.getOwnPropertyDescriptor(window, 'innerHeight') };
  function raw(k) { try { return real[k] && real[k].get ? real[k].get.call(window) : 0; } catch (e) { return 0; } }
  function full() {
    var a = screen.width, b = screen.height, s = Math.min(a, b), l = Math.max(a, b);
    var portrait = raw('h') >= raw('w');
    return portrait ? [s, l] : [l, s];
  }
  try {
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: function () { return full()[0]; } });
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: function () { return full()[1]; } });
  } catch (e) { return; }
  var root = document.documentElement;
  function size() {
    var f = full();
    root.style.setProperty('--tbw', f[0] + 'px');
    root.style.setProperty('--tbh', f[1] + 'px');
  }
  root.classList.add('tbfit');
  var st = document.createElement('style');
  st.textContent = 'html.tbfit, html.tbfit body, html.tbfit #game { width: var(--tbw) !important; height: var(--tbh) !important; }';
  (document.head || root).appendChild(st);
  size();
  window.addEventListener('resize', size);
  window.addEventListener('orientationchange', function () { setTimeout(size, 200); });
})();
