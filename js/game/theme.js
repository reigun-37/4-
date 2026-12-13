// 화면 테마 읽기 (Day 19). 값은 data/themes.json.
//  - background: 위·아래 두 색 그라데이션 / sides: 면 색 (layout.json의 colors 대신 씀) / center: 가운데 원 색
//  - glow: 빛 번짐 크기(px, 0이면 끔) / rings: 원근 네모 줄 진하기(0이면 없음) / stars: 별 개수
//  - sun: 가운데 은은한 빛 { color, alpha(진하기), radius(화면 짧은 변 비율) }, 없으면 null
// 가로 6키 모드는 sides.bottom 한 색만 쓴다 (레인마다 색을 바꾸면 어지러워서)

import { readJson } from './layout.js';

export async function loadTheme(url, id) {
  const data = await readJson(url);
  const key = data.themes?.[id] ? id : data.default;
  const t = data.themes?.[key];
  if (!t) throw new Error(`테마 ${key}가 없음`);
  const color = (v, name) => { if (!/^#[0-9a-fA-F]{6}$/.test(v ?? '')) throw new Error(`테마 ${key}의 ${name} 색 코드 오류`); };
  t.background?.forEach((c, i) => color(c, `background ${i + 1}`));
  for (const s of ['top', 'bottom', 'left', 'right']) color(t.sides?.[s], `sides.${s}`);
  color(t.center, 'center');
  return { id: key, ...t };
}
