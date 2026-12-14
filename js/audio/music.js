// 곡 음악 재생 (Day 31). 에디터의 "게임에서 해보기"와, Day 69부터 진짜 곡(songs.json "music" 파일)에서 쓴다.
//  - 채보 0초 = 게임 시각 startAt. 곡의 shiftSec초 지점이 채보 0초에 들리게 맞춤 ("지금 위치부터 해보기"용)
//  - 소리 예약은 메트로놈과 같이 게임 시계(clock.toAudioTime)로 해서, 지연 보정·노트·판정과 박자가 같이 맞음
//  - 일시정지하면 멈추고, 이어하기 하면 그 자리부터 다시 (resume)
// 에디터가 연 음악 파일은 폰 안 저장소(IndexedDB)에 잠깐 보관해서 게임 화면으로 넘긴다 (saveEditorMusic / loadEditorMusic)

export class MusicTrack {
  constructor(audio, clock, volume = 1) {
    this.audio = audio;
    this.clock = clock;
    this.volume = volume;
    this.buffer = null;
    this.shiftSec = 0;
    this.src = null;
    this.startAt = 0;
  }

  // 채보 0초(게임 시각 startAt)에 맞춰 처음부터
  start(startAt, now) {
    this.startAt = startAt;
    this.resume(now);
  }

  // 게임 시각 now 근처부터 이어서 재생
  resume(now) {
    this.stop();
    const ctx = this.audio.ctx;
    if (!this.buffer || !ctx) return;
    // 게임 시각 g에 들려야 할 곡 위치(초) = (g - startAt)/1000 + shiftSec
    let g = now + 60;
    let p = (g - this.startAt) / 1000 + this.shiftSec;
    if (p < 0) { g -= p * 1000; p = 0; }
    if (p >= this.buffer.duration) return;
    const at = this.clock.toAudioTime(g);
    if (at === null) return;
    const src = ctx.createBufferSource();
    src.buffer = this.buffer;
    const gain = ctx.createGain();
    gain.gain.value = this.volume;
    src.connect(gain).connect(ctx.destination);
    src.start(Math.max(at, ctx.currentTime), p);
    this.src = src;
    this.gain = gain;
  }

  // 곡이 끝날 때 (Day 69): sec초 동안 스르륵 작아지며 멈춤
  fadeOut(sec = 1.5) {
    const ctx = this.audio.ctx, src = this.src, g = this.gain;
    if (!src || !ctx || !g) return;
    const t = ctx.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + sec);
    try { src.stop(t + sec + 0.05); } catch (e) { /* 이미 끝남 */ }
    this.src = null;
  }

  stop() {
    if (this.src) {
      try { this.src.stop(); } catch (e) { /* 이미 끝남 */ }
      this.src = null;
    }
  }
}

// ---- 에디터 음악 보관 (IndexedDB) ----
const DB = 'turnbeat-editor', STORE = 'files', KEY = 'music';

function openDb() {
  return new Promise((ok, no) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
}

export async function saveEditorMusic(blob) {
  const db = await openDb();
  await new Promise((ok, no) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(blob, KEY);
    tx.oncomplete = ok;
    tx.onerror = () => no(tx.error);
  });
  db.close();
}

export async function loadEditorMusic() {
  const db = await openDb();
  const blob = await new Promise((ok, no) => {
    const req = db.transaction(STORE).objectStore(STORE).get(KEY);
    req.onsuccess = () => ok(req.result ?? null);
    req.onerror = () => no(req.error);
  });
  db.close();
  return blob;
}

// 음악 파일 → AudioBuffer. 소리를 켜기 전에도 풀 수 있게 오프라인 오디오로 해독
export async function decodeMusic(blob) {
  const data = await blob.arrayBuffer();
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new Off(2, 1, 44100);
  return new Promise((ok, no) => ctx.decodeAudioData(data, ok, no));
}
