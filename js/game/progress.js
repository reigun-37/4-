// 진행 상황 (Day 51). 폰에 저장(localStorage, config.progress.key). 그리기는 모른다.
//  1회차(phase 0): 곡을 깰 때마다 빛 1개 → 빛 lightsPerShard(5)개 = 구 조각 1개 → 조각 shards(20)개면 합체 컷씬 뒤 2회차
//  2회차(phase 1): SSS 1번 = 정화 1% → purMax(100)%면 엔딩(ended)
//  둘 다 같은 곡 반복도 셈. 실패·자동 플레이·연습·튜토리얼은 안 셈
//  빛은 곡이 끝날 때 바로 더하지 않고 fall(내려올 빛)에 쌓아 둠 → 메인 신전이 하나씩 내려 보내며 applyFall로 더함
//  회랑 벽화(Vol): Vol마다 깬 서로 다른 곡 목록. per곡마다 벽화 조각 1개. 회랑이 아직 안 보여 준 조각은 연출로 보여 줌(volShown)

const empty = () => ({ phase: 0, ended: false, lights: 0, shards: 0, pur: 0, fall: 0, volSongs: {}, volShown: {} });

export function loadProgress(cfg) {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(cfg.key) || '{}') }; } catch (e) { return empty(); }
}
export function saveProgress(cfg, p) {
  try { localStorage.setItem(cfg.key, JSON.stringify(p)); } catch (e) { /* 저장 못 하면 이번만 */ }
}

// 곡이 끝났을 때. play = { songId, vol, rank, failed, auto, practice, tutorial }
// 돌려줌: { light: 빛기둥을 쏠지(이번 판이 셈에 들어갔는지), newVolSong: 벽화에 새로 센 곡인지 }
export function onSongEnd(p, play) {
  const out = { light: false, newVolSong: false };
  if (play.failed || play.auto || play.practice || play.tutorial) return out;
  if (!p.ended && (p.phase === 0 || play.rank === 'SSS')) { p.fall++; out.light = true; }
  if (play.vol) {
    const list = (p.volSongs[play.vol] ||= []);
    if (!list.includes(play.songId)) { list.push(play.songId); out.newVolSong = true; }
  }
  return out;
}

// 메인 신전에서 빛 하나가 구에 닿을 때. 돌려줌: { shard: 조각이 생김, merge: 조각을 다 모음(합체 컷씬), pur: 지금 정화 %, end: 정화 끝(엔딩 컷씬) }
export function applyFall(cfg, p) {
  if (p.fall <= 0) return null;
  p.fall--;
  if (p.phase === 0) {
    if (p.shards >= cfg.shards) return { merge: true };
    p.lights++;
    if (p.lights < cfg.lightsPerShard) return { lights: p.lights };
    p.lights = 0; p.shards++;
    return { shard: true, merge: p.shards >= cfg.shards };
  }
  if (p.ended) return null;
  p.pur = Math.min(cfg.purMax, p.pur + 1);
  return { pur: p.pur, end: p.pur >= cfg.purMax };
}

// 합체 컷씬을 본 뒤 2회차로 / 엔딩 컷씬을 본 뒤
export function toPhase1(p) { p.phase = 1; p.pur = 0; p.lights = 0; p.fall = 0; }
export function toEnded(p) { p.ended = true; p.pur = 100; p.fall = 0; }

// Vol 벽화: 지금 조각 수 (vols = data/vols.json)
export function volPieces(vols, vol, p) {
  const v = vols.vols.find((x) => x.id === vol);
  if (!v) return 0;
  return Math.min(vols.pieces, Math.floor((p.volSongs[vol]?.length || 0) / v.per));
}
// 회랑이 아직 안 보여 준 새 조각: [{ vol, from, to }]. 보여 준 뒤 markVolShown
export function newVolPieces(vols, p) {
  return vols.vols.map((v) => ({ vol: v.id, from: p.volShown[v.id] || 0, to: volPieces(vols, v.id, p) })).filter((x) => x.to > x.from);
}
export function markVolShown(vols, p) {
  for (const v of vols.vols) p.volShown[v.id] = volPieces(vols, v.id, p);
}
