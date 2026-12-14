// 곡 묶음 Vol = 모자이크 벽화. 회랑(hall.html)·난이도의 방(levels.html)·곡 선택(select.html)이 같이 씀. tb.js 다음에 읽음
// 규칙: Vol 하나 = 조각 10개. Vol.1은 50곡 중 5곡 깰 때마다 1조각, Vol.2~6은 30곡 중 3곡마다 1조각 (채보 난이도 상관없음)
// Day 52: 정식 화면은 진짜 데이터(data/vols.json, songs/songs.json, 진행 상황, 최고 기록). 다 읽으면 window.TB_READY가 끝남
//  개발자 모드(tb.js)는 예전 시험 데이터(가짜 곡) 그대로 + Vol마다 진짜 곡을 맨 앞에
//  곡 하나 = { id, vol, t(제목), a, bpm, len, c4·c6: 채보 [난이도, 이름, 최고 점수, 랭크, 채보 id, 풀콤보], real(진짜 곡) }
'use strict';
window.VOLS = [
  { id: 1, name: '수녀의 기도', en: 'THE PRAYER', songs: 50, per: 5, cleared: 21, free: true },
  { id: 2, name: '어둠을 막아서는 빛', en: 'THE WARD', songs: 30, per: 3, cleared: 7, free: true },
  { id: 3, name: '모은 두 손', en: 'THE HANDS', songs: 30, per: 3, cleared: 0, free: true },
  { id: 4, name: '솟아오르는 빛기둥', en: 'THE PILLAR', songs: 30, per: 3, cleared: 0, free: true },
  { id: 5, name: '완전한 구슬', en: 'THE ORB', songs: 30, per: 3, cleared: 0, free: true },
  { id: 6, name: '새벽의 신전', en: 'THE DAWN', songs: 30, per: 3, cleared: 0, free: true },
];
// 시험용 (Day 50): 게임 화면 시험에서 곡을 깨면 폰에 쌓아 둠. tb.test.volCleared = Vol마다 깬 곡 수, tb.test.volPend = 회랑에서 아직 안 보여 준 새로 깬 곡 수
window.volStore = {
  get(k) { try { return JSON.parse(localStorage.getItem('tb.test.' + k) || '{}'); } catch (e) { return {}; } },
  set(k, v) { localStorage.setItem('tb.test.' + k, JSON.stringify(v)); },
};
{
  const saved = window.volStore.get('volCleared');
  for (const v of window.VOLS) if (saved[v.id] != null) v.cleared = Math.min(v.songs, saved[v.id]);
}
for (const v of window.VOLS) v.pieces = Math.min(10, Math.floor(v.cleared / v.per));

// 예시 곡 이름 만들기 (Vol마다 늘 같은 목록)
window.fakeVolSongs = function (vol) {
  const A = ['새벽의', '무너진', '빛의', '별이 내리는', '잠든', '잊힌', '고요한', '타오르는', '은빛', '부서진', '맑은', '깊은 밤의', '바람의', '마지막', '첫'];
  const B = ['기도', '제단', '잔향', '회랑', '종소리', '성가', '등불', '순례', '맹세', '찬가', '기둥', '창', '물결', '날개', '노래'];
  let s = vol.id * 9973;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const list = [];
  for (let i = 0; i < vol.songs; i++) {
    const t = A[Math.floor(r() * A.length)] + ' ' + B[Math.floor(r() * B.length)];
    const bpm = 90 + Math.floor(r() * 100), sec = 100 + Math.floor(r() * 80);
    const base = Math.floor(r() * 20) + vol.id * 4;
    const done = i < vol.cleared;   // 앞에서부터 cleared곡을 깬 것으로
    const mk = (n, names) => names.slice(0, n).map((nm, k) => {
      const lv = Math.min(100, base + k * (12 + Math.floor(r() * 15)) + 1);
      const sc = done && k === 0 ? 900000 + Math.floor(r() * 100000) : 0;
      return [lv, nm, sc, sc ? (sc >= 1000000 ? 'SSS' : sc >= 950000 ? 'S' : 'A') : '', null, sc >= 970000]; // 예시 풀콤보 (Day 66)
    });
    list.push({ vol: vol.id, t: `${t}`, a: 'Suno', bpm, len: `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`,
      c4: mk(2 + Math.floor(r() * 2), ['순례', '기도', '성전']), c6: mk(1 + Math.floor(r() * 2), ['순례', '기도']) });
  }
  return list;
};

// ---------- 진짜 곡 (Day 52) ----------
window.TB_READY = (async () => {
  let vols = null, songs = [], recs = {};
  try { recs = JSON.parse(localStorage.getItem('rhythm4.records') || '{}') || {}; } catch (e) { recs = {}; }
  try {
    const get = (u) => fetch(u, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
    [vols, { songs }] = await Promise.all([get('data/vols.json'), get('songs/songs.json')]);
  } catch (e) { window.TB_LOAD_ERROR = '곡 목록을 못 읽었어요'; }
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const ch = (s, c) => { const r = recs[`${s.id}/${c.id}`]; return [c.level, c.name, r ? r.score : 0, r ? r.rank : '', c.id, !!(r && r.fc)]; };
  window.REAL_SONGS = (songs || []).map((s) => ({
    id: s.id, vol: s.vol ?? null, t: s.title, a: s.suno ? 'Suno' : s.source || 'TURNBEAT', real: true,
    music: s.music ? `${s.folder}/${s.music}` : null, preview: s.preview || null, // 곡 음악·미리듣기 [시작 초, 길이 초] (Day 69)
    files: Object.fromEntries(s.charts.map((c) => [c.id, `${s.folder}/${c.file}`])), // 연습 모드 마디 세기용
    bpm: s.charts[0]?.bpm ?? '–', len: mmss(Math.max(0, ...s.charts.map((c) => c.sec || 0))),
    c4: s.charts.filter((c) => c.mode === 4).map((c) => ch(s, c)),
    c6: s.charts.filter((c) => c.mode === 6).map((c) => ch(s, c)),
  }));
  const realFor = (vol) => window.REAL_SONGS.filter((s) => s.vol === vol.id);
  if (window.TB_DEV) {
    window.volSongs = (vol) => [...realFor(vol), ...window.fakeVolSongs(vol)];
  } else {
    // 정식: Vol 정보는 data/vols.json, 깬 곡 수는 진행 상황(Vol마다 깬 서로 다른 곡), shownFrom = 회랑이 이미 보여 준 조각 수
    const P = window.TB_PROGRESS || { volSongs: {}, volShown: {} }, max = vols?.pieces ?? 10;
    if (vols) {
      window.VOLS = vols.vols.map((v) => {
        const cleared = (P.volSongs[v.id] || []).length;
        return { ...v, cleared, pieces: Math.min(max, Math.floor(cleared / v.per)), shownFrom: P.volShown[v.id] || 0 };
      });
    }
    window.volSongs = realFor;
  }
  // 난이도의 방: 모든 곡 (정식은 Vol이 없는 곡도)
  window.allSongs = () => (window.TB_DEV ? window.VOLS.flatMap((v) => window.volSongs(v)) : window.REAL_SONGS);
})();
