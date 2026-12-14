// 곡 목록 읽기 (Day 25). 곡 목록은 songs/songs.json (곡 1개 = 폴더 1개, 곡당 채보 최대 10개).
// 메뉴(곡 선택·크레딧)와 게임(어떤 채보 파일을 열지) 둘 다 이 파일로 읽는다.
//  곡: id, title(제목), folder(폴더), vol(곡 묶음 Vol 번호 1~6, data/vols.json. Day 51), suno(true면 크레딧에 "Suno 사용"으로 나옴), charts(채보 목록)
//  채보: id, file(폴더 안 파일 이름), mode(4면이면 4, 가로 6키면 6), name, sub(설명), level(난이도 1~100), bpm, sec(길이 초)

export const MAX_CHARTS = 10;

export async function loadSongs(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url} 파일을 못 읽음`);
  const data = await res.json();
  if (!Array.isArray(data.songs)) throw new Error('songs 목록이 없음');
  for (const s of data.songs) {
    if (!s.id || !Array.isArray(s.charts)) throw new Error(`곡 ${s.title ?? s.id ?? '?'}: id나 charts가 없음`);
    if (s.vol != null && !(Number.isInteger(s.vol) && s.vol >= 1)) throw new Error(`곡 ${s.title}: vol은 1 이상 정수`);
    if (s.charts.length > MAX_CHARTS) throw new Error(`곡 ${s.title}: 채보는 최대 ${MAX_CHARTS}개`);
    for (const c of s.charts) {
      if (!(Number.isInteger(c.level) && c.level >= 1 && c.level <= 100)) throw new Error(`곡 ${s.title} 채보 ${c.name ?? c.id}: 난이도는 1~100 정수`);
    }
  }
  return data.songs;
}

// 주소의 곡·채보 id로 채보 파일 주소 찾기. 없으면 null
export function findChart(songs, songId, chartId) {
  const song = songs.find((s) => s.id === songId);
  const chart = song?.charts.find((c) => c.id === chartId);
  return chart ? { song, chart, url: `${song.folder}/${chart.file}` } : null;
}
