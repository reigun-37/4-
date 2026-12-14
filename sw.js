// 서비스 워커 (Day 46 PWA): 인터넷 없이도 게임이 켜지게 파일을 폰에 보관한다.
//  - 인터넷이 되면 항상 서버의 최신 파일을 먼저 받고(그때 보관본도 바꿈), 안 되면 보관본을 쓴다
//    → 새 버전 자동 불러오기(index.html의 build·FILES)는 지금처럼 그대로 동작
//  - 처음 설치될 때 기본 파일을 한꺼번에 받아 둔다. 그 밖의 파일도 한 번 열리면 보관됨
//  - 이 파일 맨 위 CACHE 이름은 바꿀 필요 없음 (파일마다 최신으로 덮어씀)

const CACHE = 'turnbeat-v1';
const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'fonts/Orbitron.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'data/layout.json',
  'data/layout-test.json',
  'data/layout6.json',
  'data/vols.json',
  'songs/songs.json',
  'songs/test/chart-beat.json',
  'songs/test/chart-long.json',
  'songs/test/chart-turn.json',
  'songs/test/chart-six.json',
  'songs/tutorial/tutorial-4.json',
  'songs/tutorial/tutorial-6.json',
  'js/main.js', 'js/config.js', 'js/settings.js', 'js/calib.js',
  'js/audio/audio.js', 'js/audio/hitsound.js', 'js/audio/music.js',
  'js/render/canvas2d.js', 'js/render/glass.js', 'js/render/beam.js', 'js/ui/pausemenu.js', 'js/render/canvas2d-six.js',
  'js/input/touch.js',
  'js/chart/chart.js', 'js/chart/tempo.js',
  'js/game/layout.js', 'js/game/layout6.js', 'js/game/scrollmap.js', 'js/game/timeline.js', 'js/game/swap.js',
  'js/game/clock.js', 'js/game/demo.js', 'js/game/judge.js', 'js/game/autoplay.js', 'js/game/play.js', 'js/game/view.js',
  'js/game/latency.js', 'js/game/pause.js', 'js/game/result.js', 'js/game/songs.js',
  'js/game/records.js', 'js/game/tutorial.js', 'js/game/practice.js', 'js/game/progress.js',
  // 새 화면 (Day 52). 그림(assets)은 Day 58에 넣음
  'title.html', 'temple.html', 'hall.html', 'levels.html', 'select.html', 'settings.html', 'result.html', 'fonts/Cinzel.woff2', 'tb.js', 'vols.js',
];

self.addEventListener('install', (e) => {
  // 하나가 없어도 나머지는 받도록 하나씩
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((f) => c.add(new Request(f, { cache: 'no-cache' })).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    } catch (err) {
      // 인터넷이 안 됨 → 보관본. 주소 뒤 ?play=1 같은 글자는 무시하고 찾음 (같은 파일)
      const hit = (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true }));
      if (hit) return hit;
      if (req.mode === 'navigate') return (await caches.match('./')) || Response.error();
      throw err;
    }
  })());
});
