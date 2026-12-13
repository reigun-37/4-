// 파형 (Day 29 에디터): 음원을 작은 칸(config.editor.waveBlockSec초)으로 나눠 칸마다 가장 큰 소리 크기를 미리 계산해 둔다.
// 그릴 때는 화면 한 줄에 들어가는 칸들 중 가장 큰 값을 쓴다.

export function makePeaks(buffer, blockSec) {
  const rate = buffer.sampleRate;
  const block = Math.max(1, Math.round(rate * blockSec));
  const n = Math.ceil(buffer.length / block);
  const peaks = new Float32Array(n);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < n; i++) {
      let m = peaks[i];
      const end = Math.min(d.length, (i + 1) * block);
      for (let j = i * block; j < end; j++) {
        const v = d[j] < 0 ? -d[j] : d[j];
        if (v > m) m = v;
      }
      peaks[i] = m;
    }
  }
  // 가장 큰 소리를 1로 맞춤 (작게 녹음된 곡도 잘 보이게)
  let top = 0;
  for (let i = 0; i < n; i++) if (peaks[i] > top) top = peaks[i];
  if (top > 0) for (let i = 0; i < n; i++) peaks[i] /= top;
  return { peaks, blockSec: block / rate };
}

// t0~t1초 사이 가장 큰 값 (0~1)
export function peakBetween(w, t0, t1) {
  const a = Math.max(0, Math.floor(t0 / w.blockSec));
  const b = Math.min(w.peaks.length - 1, Math.ceil(t1 / w.blockSec));
  let m = 0;
  for (let i = a; i <= b; i++) if (w.peaks[i] > m) m = w.peaks[i];
  return m;
}
