# 배치 설정 가이드 (Day 9, 까먹을 때 보는 쉬운 설명)

레인 수, 판정선 위치, 면 색은 이제 **설정 파일 하나**에 모여 있어요.
게임 코드는 건드리지 않고 이 파일의 숫자만 고치면 화면 배치가 바뀌어요.

- 설정 파일: [data/layout.json](../data/layout.json)
- 시험 배치 파일: [data/layout-test.json](../data/layout-test.json) (주소 뒤 `?layout=test`로 열림)

## 1. layout.json에 들어 있는 것

| 이름 | 뜻 | 지금 값 |
|------|----|---------|
| `lanes` | 면별 레인 수 (모서리 칸 포함해서 셈) | 상 4, 하 4, 좌 6, 우 6 |
| `colors` | 면별 색 | 상 빨강, 하 하늘, 좌 노랑, 우 연두 |
| `lineInset` | 화면 끝에서 판정선까지 거리 (화면 짧은 변의 비율, 0.10 = 10%) | 0.10 |
| `touchInward` | 누르는 칸이 판정선보다 안쪽으로 더 들어오는 길이 (비율) | 0.06 |
| `lineWidth` | 판정선 굵기 (픽셀) | 3 |
| `edgeMargin` | 화면 끝(노치·홈 바 바깥)에 두는 여백 (픽셀) | 16 |
| `spawnRadius` | 가운데 원 크기 (비율) | 0.06 |
| `edgeBar` | 화면 가장자리 색 띠 두께 (픽셀) | 6 |

`"설명"` 줄은 메모라서 게임이 읽지 않아요.

### 꼭 지킬 규칙
- 레인은 격자라서 **상·하는 같은 수, 좌·우는 같은 수**여야 해요. (예: 좌 8이면 우도 8)
- 레인 수는 3 이상. 양 끝 칸은 모서리라 두 면이 같이 써요. 좌 6이면 모서리 2칸 + 가운데 4칸이에요.
- 색은 `#` 뒤에 여섯 글자 (예: `#ff5c7a`). [색 고르기](https://www.google.com/search?q=color+picker)에서 고른 값을 쓰면 돼요.
- 글자 오류(쉼표 빠짐 등)가 있으면 게임 화면 가운데에 빨간 글씨로 무엇이 틀렸는지 나와요. 그럼 그 부분만 고치면 돼요.

## 2. 폰으로 고치는 법 (GitHub 웹)

1. 폰 브라우저로 [layout.json 고치기 화면](https://github.com/reigun-37/4-/edit/main/data/layout.json)을 열어요 (로그인 필요)
2. 바꾸고 싶은 숫자만 고쳐요. 예: `"left": 6, "right": 6` → `"left": 8, "right": 8`
3. 오른쪽 위 **Commit changes** → 다시 **Commit changes**를 눌러요
4. 1~2분 뒤 [게임](https://reigun-37.github.io/4-/)을 열면 바뀐 배치가 보여요
5. 되돌리고 싶으면 원래 숫자로 다시 고치거나, Claude에게 "배치 원래대로"라고 말하면 돼요

주의: 레인 수를 바꾸면 채보에 적힌 레인 번호가 모자라거나 남을 수 있어요. 모자라면 화면에 "채보 오류"가 나와요.
그냥 모양만 보고 싶을 땐 **데모 모드**로 보면 채보와 상관없이 볼 수 있어요: [데모](https://reigun-37.github.io/4-/?demo=1)

## 3. 시험 배치 (?layout=test)

평소 설정은 그대로 두고, 다른 배치를 잠깐 보고 싶을 때 써요.
`layout-test.json`에 적은 값만 `layout.json` 위에 덮어써요. 지금은 좌우 8칸이에요.

- [시험 배치 데모](https://reigun-37.github.io/4-/?layout=test&demo=1)
- [시험 배치 자동 플레이](https://reigun-37.github.io/4-/?layout=test&auto=1)

시험 배치일 때는 화면 아래 글자 앞에 "시험 배치"가 붙어요.

## 4. 코드 파일이 하는 일 (Day 9에 나눔)

| 파일 | 하는 일 |
|------|---------|
| `js/main.js` | 진입점. 아래 부분들을 만들고, 매 프레임 순서대로 부름 |
| `js/input/touch.js` | 터치: 어느 키를 눌렀는지 찾고, 누름·뗌·미끄러짐을 알림. 길게 누르기 메뉴 등 막기 |
| `js/game/play.js` | 채보 진행: 채보 읽기, 시작·멈춤, 판정 연결, 자동 플레이, 데모 노트 |
| `js/game/view.js` | 화면 표시 정보: 노트가 지금 어디쯤인지, 가운데 글자(판정·콤보·점수), 아래 안내 글자, 결과 |
| `js/render/canvas2d.js` | 그리기만: 위 정보를 받아 화면에 그림 |
| `js/game/layout.js` | 배치 계산: layout.json을 읽어 키·판정선 위치를 계산 |
| `js/game/judge.js` | 판정·점수·콤보 (롱노트 포함) |
| `js/chart/chart.js` | 채보 파일 읽기 ([채보 가이드](chart-guide.md)) |
| `js/audio/audio.js`, `js/audio/hitsound.js` | 소리 (잠금 해제, 키 반응음) |
| `js/config.js` | 판정 범위, 도달 시간 같은 게임 규칙 숫자 |

배치(모양) 숫자는 `data/layout.json`, 게임 규칙 숫자는 `js/config.js`에 있어요.

## 가로 6키 모드 배치 (Day 12)

- 설정 파일: [data/layout6.json](../data/layout6.json) (주소 뒤 `?mode=6`으로 열림)
- 폰을 가로로 눕혀(전원 버튼이 위로) 들어요. 자동 회전을 꺼 두면 게임이 그림을 옆으로 눕혀 그려요

| 이름 | 뜻 | 지금 값 |
|------|----|---------|
| `lanes` | 레인 수 | 6 |
| `color` | 레인 색 | 하늘 `#4fd1ff` |
| `fieldWidth` | 화면 폭에서 레인이 차지하는 비율 (판정선 기준) | 0.88 |
| `topRatio` | 사다리꼴 위쪽 폭 ÷ 아래쪽 폭. 작을수록 위가 좁고 노트가 더 급하게 커짐 | 0.3 (Day 13에 0.5→0.3) |
| `lineInset` | 화면 아래 끝에서 판정 칸까지 거리 (비율). 6키는 4면보다 아래로 (Day 14에 0.10→0.05) | 0.05 |
| `topInset` | 화면 위 끝에서 레인 위쪽 끝까지 거리 (비율) | 0.04 |
| `judgeBoxScale` | 판정 칸(레인마다 긴 네모) 높이 = 노트 두께 × 이 값 (Day 13) | 1.6 |
| 나머지 | 4면과 같은 뜻 (`touchInward`, `lineWidth`, `edgeMargin`, `spawnRadius`, `edgeBar`) | 4면과 같음 |

