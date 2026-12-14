// 서비스 워커 (Day 46 PWA): 인터넷 없이도 게임이 켜지게 파일을 폰에 보관한다.
//  - 인터넷이 되면 항상 서버의 최신 파일을 먼저 받고(그때 보관본도 바꿈), 안 되면 보관본을 쓴다
//    → 새 버전 자동 불러오기(index.html의 build·FILES)는 지금처럼 그대로 동작
//  - 처음 설치될 때 기본 파일을 한꺼번에 받아 둔다. 그 밖의 파일도 한 번 열리면 보관됨
//  - 이 파일 맨 위 CACHE 이름은 바꿀 필요 없음 (파일마다 최신으로 덮어씀)

const CACHE = 'turnbeat-v1';
const CORE = [
  './',
  'index.html',
  'app.html',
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
  'js/audio/audio.js', 'js/audio/hitsound.js', 'js/audio/sfx.js', 'js/audio/music.js',
  'js/render/canvas2d.js', 'js/render/glass.js', 'js/render/beam.js', 'js/ui/pausemenu.js', 'js/render/canvas2d-six.js',
  'js/input/touch.js',
  'js/chart/chart.js', 'js/chart/tempo.js',
  'js/game/layout.js', 'js/game/layout6.js', 'js/game/scrollmap.js', 'js/game/timeline.js', 'js/game/swap.js',
  'js/game/clock.js', 'js/game/demo.js', 'js/game/judge.js', 'js/game/autoplay.js', 'js/game/play.js', 'js/game/view.js',
  'js/game/latency.js', 'js/game/pause.js', 'js/game/result.js', 'js/game/songs.js',
  'js/game/records.js', 'js/game/tutorial.js', 'js/game/practice.js', 'js/game/progress.js',
  // 새 화면 (Day 52)
  'title.html', 'temple.html', 'hall.html', 'levels.html', 'select.html', 'settings.html', 'result.html', 'fonts/Cinzel.woff2', 'tb.js', 'menusound.js', 'vols.js', 'fit.js',
  'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  // 그림 (Day 58, 약 12MB): 구·신전·수녀·벽화 모자이크. 처음 설치 때 한 번 받음
  'assets/mosaic/lv/0.jpg', 'assets/mosaic/lv/1.jpg', 'assets/mosaic/lv/10.jpg', 'assets/mosaic/lv/2.jpg', 'assets/mosaic/lv/3.jpg', 'assets/mosaic/lv/4.jpg', 'assets/mosaic/lv/5.jpg', 'assets/mosaic/lv/6.jpg', 'assets/mosaic/lv/7.jpg', 'assets/mosaic/lv/8.jpg', 'assets/mosaic/lv/9.jpg', 'assets/mosaic/lv/LV.jpg',
  'assets/mosaic/vol1/k00.jpg', 'assets/mosaic/vol1/k01.jpg', 'assets/mosaic/vol1/k02.jpg', 'assets/mosaic/vol1/k03.jpg', 'assets/mosaic/vol1/k04.jpg', 'assets/mosaic/vol1/k05.jpg', 'assets/mosaic/vol1/k06.jpg', 'assets/mosaic/vol1/k07.jpg', 'assets/mosaic/vol1/k08.jpg', 'assets/mosaic/vol1/k09.jpg', 'assets/mosaic/vol1/k10.jpg',
  'assets/mosaic/vol2/k00.jpg', 'assets/mosaic/vol2/k01.jpg', 'assets/mosaic/vol2/k02.jpg', 'assets/mosaic/vol2/k03.jpg', 'assets/mosaic/vol2/k04.jpg', 'assets/mosaic/vol2/k05.jpg', 'assets/mosaic/vol2/k06.jpg', 'assets/mosaic/vol2/k07.jpg', 'assets/mosaic/vol2/k08.jpg', 'assets/mosaic/vol2/k09.jpg', 'assets/mosaic/vol2/k10.jpg',
  'assets/mosaic/vol3/k00.jpg', 'assets/mosaic/vol3/k01.jpg', 'assets/mosaic/vol3/k02.jpg', 'assets/mosaic/vol3/k03.jpg', 'assets/mosaic/vol3/k04.jpg', 'assets/mosaic/vol3/k05.jpg', 'assets/mosaic/vol3/k06.jpg', 'assets/mosaic/vol3/k07.jpg', 'assets/mosaic/vol3/k08.jpg', 'assets/mosaic/vol3/k09.jpg', 'assets/mosaic/vol3/k10.jpg',
  'assets/mosaic/vol4/k00.jpg', 'assets/mosaic/vol4/k01.jpg', 'assets/mosaic/vol4/k02.jpg', 'assets/mosaic/vol4/k03.jpg', 'assets/mosaic/vol4/k04.jpg', 'assets/mosaic/vol4/k05.jpg', 'assets/mosaic/vol4/k06.jpg', 'assets/mosaic/vol4/k07.jpg', 'assets/mosaic/vol4/k08.jpg', 'assets/mosaic/vol4/k09.jpg', 'assets/mosaic/vol4/k10.jpg',
  'assets/mosaic/vol5/k00.jpg', 'assets/mosaic/vol5/k01.jpg', 'assets/mosaic/vol5/k02.jpg', 'assets/mosaic/vol5/k03.jpg', 'assets/mosaic/vol5/k04.jpg', 'assets/mosaic/vol5/k05.jpg', 'assets/mosaic/vol5/k06.jpg', 'assets/mosaic/vol5/k07.jpg', 'assets/mosaic/vol5/k08.jpg', 'assets/mosaic/vol5/k09.jpg', 'assets/mosaic/vol5/k10.jpg',
  'assets/mosaic/vol6/k00.jpg', 'assets/mosaic/vol6/k01.jpg', 'assets/mosaic/vol6/k02.jpg', 'assets/mosaic/vol6/k03.jpg', 'assets/mosaic/vol6/k04.jpg', 'assets/mosaic/vol6/k05.jpg', 'assets/mosaic/vol6/k06.jpg', 'assets/mosaic/vol6/k07.jpg', 'assets/mosaic/vol6/k08.jpg', 'assets/mosaic/vol6/k09.jpg', 'assets/mosaic/vol6/k10.jpg',
  'assets/nun/nun.png',
  'assets/orb/full.png', 'assets/orb/pur-000.png', 'assets/orb/pur-010.png', 'assets/orb/pur-020.png', 'assets/orb/pur-030.png', 'assets/orb/pur-040.png', 'assets/orb/pur-050.png', 'assets/orb/pur-060.png', 'assets/orb/pur-070.png', 'assets/orb/pur-080.png', 'assets/orb/pur-090.png', 'assets/orb/shard-02.png', 'assets/orb/shard-04.png', 'assets/orb/shard-06.png', 'assets/orb/shard-08.png', 'assets/orb/shard-10.png', 'assets/orb/shard-12.png', 'assets/orb/shard-14.png', 'assets/orb/shard-16.png', 'assets/orb/shard-18.png', 'assets/orb/shard-20.png',
  'assets/temple/dark-1.jpg', 'assets/temple/dark-2.jpg', 'assets/temple/dark-3.jpg', 'assets/temple/dawn.jpg', 'assets/temple/layer-floor.png', 'assets/temple/layer-rubble.png', 'assets/temple/layer-sky.jpg', 'assets/temple/layer-temple.png', 'assets/temple/night.jpg', 'assets/temple/restored.jpg',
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
      // 폰·브라우저가 잠시 들고 있는 예전 파일(GitHub Pages는 10분) 대신 서버에 꼭 다시 확인 (Day 62 보완 4: 메뉴 화면이 늦게 바뀌던 것)
      const fresh = req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' });
      const res = await fetch(fresh);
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
