# CLAUDE.md — 4면 수렴형 리듬게임

전체 계획서: [docs/plan.md](docs/plan.md) (v7). 이 파일은 작업할 때 꼭 지킬 내용만 요약한다. 충돌하면 계획서가 우선이고, 계획이 바뀌면 둘 다 고친다.

## 게임 한 줄 요약

중앙에서 생성된 노트가 상·하·좌·우 4면의 판정선으로 퍼지는 모바일 터치 리듬게임. 활성 면이 바뀌면 플레이어가 폰을 직접 돌려 잡는다.

## 확정 사항

- 키 구성: 상단 4, 하단 4, 좌측 6, 우측 6 (격자처럼 각 면 레인 폭 균일). 모서리 칸은 두 면 공유 키(하단 1번 = 좌측 6번 등)라 서로 다른 키는 16개. 모서리 키 노트는 두 면 끝 레인을 이은 ㄱ·ㄴ 모양 한 노트이고, 어느 면 소속도 아닌 모서리 키 하나의 노트다 (두 면 노트가 겹친 것이 아님. 채보에도 모서리 키 하나로 적음). 키는 판정선으로 표시하고, 판정선 4개는 화면 가장자리 가까이에서 네모를 이룸. 엄지 2개 플레이 기준으로 채보 제작
- 입력: 탭, 홀드(롱노트). 슬라이드 노트 없음
- 가로 6키 모드 (Day 12~13): 폰을 가로로 눕혀(전원 버튼 위) 아래쪽 6키 한 면만. 사다리꼴 레인(Day 54부터 4면과 같은 유리 그림: 금빛 레인 바닥 번갈아, 하얀 유리 판정선 하나, 구는 오른쪽 위 모서리), 4면과 같은 원근·판정 규칙. 채보는 따로(곡당 6키 채보 최대 10개). 레이저는 그 레인을 직선으로 채우는 연출. 우선 `?mode=6`, 나중에 모드 선택
- 노트 연출: 판정선과 나란한 납작한 막대(모서리는 ㄱ·ㄴ 막대). 중앙에서 작게 생성 → 판정선에 가까울수록 커지고 빨라지는 원근
- 폰 회전: 자이로 미사용. OS 자동 회전은 회전 잠금 안내로 대응
- 기믹: 변속, 워프, (정지는 Day 46 보완 2에 없앰) (역주행 보류), 배니시, 어페어, 원근 변화, 레인 위치 교환, 함정 노트, 탭→롱 / 롱→탭 변환, 레이저 노트(상↔하, 좌↔우), 롱노트 틱 조정. 필드 회전·판정선 이동·화면 분할은 1차 범위 밖
- 음원: Suno·Stable Audio 유료 플랜으로 만든 오리지널 곡만 내장 (Stable Audio는 Day 69 추가, 홍섬 님 승인)
- 게임 이름: TURNBEAT (Day 18)
- UI 대개편 (Day 50 결정·시험 화면 완성): 세계관 「무너진 신전의 신성한 구」(유리구슬·고대 모자이크·금빛, 2회차 오염은 보랏빛). 메뉴 화면은 모두 가로. 옛 테마 3개(네온 사이버·신스웨이브·밤하늘)는 없애고 이 그림 하나로(Day 53에 정리함, 색은 config.look). 시험 화면(title·temple·hall·levels·select·beam·result·pause·settings.html)을 Day 51~58에 실제 게임에 합친다 (계획서 5장 8주차)
- 4면도 가로로 시작 (Day 50, Day 57 적용): 폰을 가로로(전원 버튼 위) 들고 시작, 첫 면은 세로 기준 왼쪽 면(6칸). 가운데 글자·구·안내는 면이 바뀌어도 가로 고정. 채보 첫 면은 왼쪽(docs/chart-guide.md 1-2). 앱 화면은 가로 고정(Day 58)
- 진행 (Day 50): 1회차 깰 때마다 빛 1개, 빛 5개 = 조각 1개, 조각 20개면 2회차. 2회차 SSS 1번 = 정화 1%. 둘 다 같은 곡 반복도 셈. 회랑 벽화는 서로 다른 곡으로만 셈(Vol.1 5곡, Vol.2~6 3곡마다 조각 1개). 실패·자동·연습·튜토리얼은 안 셈
- 개발자 모드 (Day 52): 주소 뒤 `?dev=1`이면 켜짐(폰에 기억), `?dev=0`이면 끔. 켜면 예전 시험 화면 그대로(시험 버튼·컷씬 버튼·예시 곡, 게임은 게임 화면 시험 beam.html). 꺼져 있으면 정식(진짜 진행 상황·곡·기록, 실제 게임)
- 목적: 취미·학습·포트폴리오 (수익화 없음)
- 순서: 웹 → PWA → (필요 시) 앱

## 기술 결정 (Day 0)

- 빌드 도구 없음. 순수 JavaScript (ES 모듈, `<script type="module">`). npm 패키지 쓰지 않음
- 렌더링: Canvas 2D, 원근은 직접 투영 계산. 렌더러는 `js/render/`에 분리해 나중에 WebGL 렌더러로 교체 가능하게
- 오디오: Web Audio API. 게임 시계는 오디오 재생 시각(`AudioContext.currentTime`) 기준
- 모바일 우선. 모든 확인은 호스팅된 주소를 실제 폰에서 열어서 한다
- 호스팅: GitHub Pages (저장소 루트를 그대로 배포, `.nojekyll` 유지)

## 작업 규칙

- 사용자는 개발 경험이 거의 없다. 코드는 Claude가 쓰고, 사용자는 폰으로 플레이 테스트와 피드백을 한다
- 사용자에게 설명할 때는 짧고 쉬운 한국어로, 사용자가 할 일은 한 단계씩 안내
- 하루에 목표 하나. 계획서 5장의 Day 순서를 따른다
- 작업이 끝나면 커밋하고 커밋 메시지에 일차를 적는다 (예: `Day 5 자동 플레이 봇`)
- 화면 아래쪽 버전 표시(`index.html`의 `<meta name="build">`, `js/config.js`의 `VERSION`이 이 값을 읽음)를 그날 Day로 바꿔서, 폰에서 새 버전이 반영됐는지 바로 알 수 있게 한다. 이 값이 바뀌어야 폰이 새 버전을 자동으로 불러온다
- 새 JS·CSS 파일을 만들면 `index.html`의 `FILES` 목록에 추가한다 (새 버전 자동 불러오기 대상). 게임에 쓰는 새 파일(JS·JSON 등)은 `sw.js`의 `CORE` 목록에도 추가한다 (인터넷 없이 실행, Day 46)
- 7일 단위 점검일(Day 7, 14, 21 …)은 밀리지 않게 유지

## 핵심 설계 원칙 (처음부터 지킬 것)

1. 데이터 분리: 면·레인 설정, 채보, 기믹은 코드가 아닌 데이터(JSON)로 관리
2. 기믹 타임라인: "몇 초에 어떤 효과"를 이벤트 목록으로 관리
3. 원근·카메라 값(기울기, 소실점 등)은 변수로 관리
4. 게임 로직과 화면 그리기 분리. 노트 위치는 시간의 함수(스크롤 맵)로 계산해 변속·정지·워프·역주행 지원
5. 판정 시간 기준과 소리 지연 보정값은 설정 변수(`js/config.js`)로 관리
6. 점수·콤보 등 글자 UI는 화면 중앙에 연하게(낮은 불투명도)
7. 면 전환 안전 구간·롱노트 중 면 전환 금지는 게임이 강제하지 않고 채보 제작 지침으로 관리 (전환 예고 연출 없음)
- 판정 시각은 채보의 시간값으로만 정하고, 화면 위치는 연출로 따로 계산한다 (기믹이 판정을 흔들지 않게)

## 게임 규칙 기본값 (모두 설정 변수, 테스트로 조정)

- 판정: Perfect ±50ms(100%), Great ±100ms(70%), Good ±150ms(40%), Bad ±200ms(10%, 콤보 끊김), Miss(콤보 끊김). Perfect 외에는 빠름·느림 표시
- 점수: 100만 점 만점, 1,000,000 × (판정 비율 합 ÷ 전체 노트 수)를 마지막에 반올림. 콤보 보너스 없음
- 롱노트: 시작은 탭 판정, 틱(기본 1/4박, 채보 `tick`으로 노트마다 조정)마다 유지 확인, 뗀 뒤 150ms 안에 다시 누르면 유지 인정(키 밖으로 미끄러지면 뗀 것), 끝점 ±150ms 안에 떼는 타이밍으로 판정(계속 누르고 있으면 끝 Miss), 시작이나 중간을 놓쳐도 끝점 전에 다시 잡으면 그때부터 틱 인정. 틱마다 판정 글자 표시. 시작+틱+끝을 각각 콤보·점수 1개로 셈
- 게이지 50% 시작: Perfect +1.5, Great +0.75, Good 0, Bad -5, Miss -9, 함정 -8, 롱노트 틱 Miss -2. 0%면 실패
- 랭크: SSS 전부 Perfect, S 95%+, A 90%+, B 80%+, C 70%+, D 그 미만, 실패 F
- 노트 속도 (Day 23): 숫자식 0.1~15.0 (0.01 단위 — Day 50에 0.1에서 바꿈, 곡 시작 전 확인에서 ±1·±0.1·±0.01, 기본 5.0 = 도달 700ms, 도달 시간 = 3500 ÷ 속도 ms), 지연 보정 ±300ms (5ms 단위)
- 곡당 채보 최대 10개, 난이도 1~100 (화면에는 ÷10, 0.1~10.0. Day 50)

자세한 규칙(특수 노트, 일시정지, 설정, 튜토리얼)은 계획서 6장 참고.

## 파일 구조

현재 (Day 58):

```
index.html            게임 첫 페이지 (새 버전 자동 불러오기 포함)
css/style.css         전체 화면, 터치 기본 동작 차단
js/main.js            진입점: 각 부분을 만들어 연결하고 매 프레임 순서대로 부름
js/input/touch.js     터치 입력: 손가락→키, 누름·뗌·미끄러짐, 터치 보호 (Day 9 분리)
js/game/pause.js      일시정지와 재개 (Day 22): 4면 가운데·6키 모서리 버튼 누르면 바로, 이어하기 3·2·1, 처음부터 다시, 나가기
js/game/result.js     결과 화면 (Day 24): 랭크 계산(SSS·S~D, 실패 F), 다시 하기·곡 선택 버튼 위치
js/game/songs.js      곡 목록 읽기·확인 (Day 25): songs/songs.json, 곡당 채보 최대 10개, 난이도 1~100. 주소 ?song=…&chart=… 로 채보 파일 찾기
js/game/records.js    최고 기록 (Day 25): 채보마다 최고 점수·랭크·풀콤보를 폰에 저장. 자동 플레이·실패한 판은 안 넣음
js/game/tutorial.js   튜토리얼 (Day 26): 안내 박자의 노트가 반쯤 오면 멈추고 안내(계속·건너뛰기), 끝 안내(다시 하기·메뉴로). 실패 없음, 기록 안 남김. 메뉴 아래 버튼(?tutorial=1, 6키는 &mode=6)
js/game/progress.js   진행 상황 (Day 51): 빛·구 조각·정화·내려올 빛(fall)·Vol마다 깬 서로 다른 곡. 폰에 저장(config.progress). 곡 끝 onSongEnd, 신전에서 빛 하나 applyFall, 회랑 새 조각 newVolPieces
data/vols.json        곡 묶음 Vol 6개 (Day 51): 이름, 곡 수, 몇 곡마다 벽화 조각 1개(per), 무료/유료(free, 아직 안 씀)
js/game/practice.js   연습 모드 (Day 27): 마디(4박) 단위 구간 계산, 고른 구간만 남겨 앞당기기. ?practice=1&from=…&to=…. 실패 없음, 기록 안 남김, 끝 화면 메인 메뉴·다시 하기·구간 다시 고르기
songs/tutorial/       튜토리얼 채보 tutorial-4.json(4면: 탭·롱노트·폰 돌려 잡기)·tutorial-6.json(6키: 탭·롱노트). "guides"·"endText" 칸 (Day 26)
songs/songs.json      곡 목록 (Day 25): Vol.1 첫 곡 5개(songs/v1-01~05, Day 69, Stable Audio)와 "시험 곡"(songs/test). 곡마다 "music"(음악 파일)·"preview"([시작 초, 길이 초] 곡 선택 미리듣기)·"source"(만든 도구)
js/game/play.js       채보 진행: 채보 읽기·시작·멈춤, 판정 연결, 자동 플레이, 데모 노트 (Day 9 분리)
js/game/view.js       화면 표시 정보: 노트 진행도, 가운데 글자, 안내 글자, 결과 (Day 9 분리)
js/audio/hitsound.js  키 반응음 (Day 9 분리). Day 62 보완 2: 손뼉·Perfect 반짝·빛기둥 천사 화음
js/audio/sfx.js       효과음 만들기 (Day 62 보완 2, 파일 없이 Web Audio): clap·sparkle·angel
menusound.js          메뉴 화면 소리 (Day 62 보완 2·3): 유리 버튼 소리, 구역별 배경음(타이틀 밤의 신전·신전 성가 숨결·회랑 오르골·곡 선택 빛의 회랑), 떠날 때 fadeOut, 다시 오면 흐른 시간만큼 이어서. 메뉴 화면 7개가 tb.js 다음에 읽음
js/config.js          설정값 (판정 기준, 도달 시간, 지연 보정, 버전)
js/audio/audio.js     Web Audio 래퍼 (터치 시 잠금 해제, 비프음)
js/audio/music.js     곡 음악 재생 MusicTrack (Day 31): 채보 0초에 맞춰 게임 시계로 예약, 일시정지·이어하기. 에디터 음악 보관(IndexedDB)·해독. 지금은 에디터 해보기(채보 "music": true, "musicShift")에서만
js/render/canvas2d.js Canvas 2D 렌더러 (그리기만 담당). Day 53부터 4면은 유리 그림: 하얀 유리 판정선, 금빛 유리 노트·롱노트 관·레이저, 가운데 구(진행 상황 그림 assets/orb, 조각 0~1개면 빛만)
js/render/beam.js     곡 끝 빛기둥 LightBeam (Day 55, 시험 beam.html에서 옮김): 구가 눌렸다가 빛줄기·불꽃
js/ui/pausemenu.js    일시정지 유리판 (Day 55): 가로 고정, 곡·채보·진행 막대, 이어하기·처음부터 다시·나가기
js/render/glass.js    유리 그리기 도구 (Day 53, Day 50 시험 glassnotes.js에서 옮김): 노트 막대·롱노트 관·레이저 빛줄기·판정선 관·맞힌 빛
js/game/layout.js     배치 설정 읽기·확인 + 화면 배치 계산 (중앙 생성 영역, 판정선, 격자 레인, 모서리 공유 키). 4면 가로 보기 landView·uiLayout (Day 57: 세로 화면이면 구·가운데 글자·빛기둥·안내·결과를 눕혀 그리고 버튼도 눕힌 좌표로)
data/layout.json      면·레인 설정: 레인 수 4/4/6/6, 판정선 위치, 면 색 (Day 9)
data/layout-test.json 시험 배치(?layout=test): layout.json 위에 덮어쓸 값만 (지금 좌우 8칸)
data/layout6.json     가로 6키 모드(?mode=6) 배치: 레인 수, 색, 사다리꼴 위쪽 폭 비율(topRatio) 등 (Day 12). 양 끝 칸 바깥 터치 edgeTouch(레인 폭 비율, Day 56)
js/game/layout6.js    가로 6키 배치 계산 (눕혀 든 화면 좌표, 터치 좌표 돌리기) (Day 12)
js/render/canvas2d-six.js 가로 6키 렌더러 (4면 렌더러를 이어받아 사다리꼴 레인·노트만 따로) (Day 12). Day 54 유리 그림, 판정 네모 칸·아래 색 띠 없앰, 구는 오른쪽 위 모서리(일시정지 자리)
js/calib.js           소리 지연 보정 화면(?calib=1): 똑똑똑 듣고 4번째 띡에 탭 × 4번, 평균을 폰에 저장, −5/+5 (Day 17, 아르케아식)
js/game/latency.js    지연 보정값 저장·읽기(localStorage, ±300ms·5ms 단위). 게임 시계 latencyMs로 판정·노트 위치를 함께 옮김 (Day 17)
title.html 등 새 화면 (Day 50 시험 → Day 52 연결): title(첫 화면)→temple(메인 신전)→hall(회랑, Vol 벽화)/levels(난이도의 방)→select(곡 선택, 시작 전 속도·연습 마디)→index.html?play=1(실제 게임). settings.html 설정. result.html은 Day 55부터 실제 결과(?real=1, 게임이 sessionStorage tb.result에 넣음). beam·pause.html은 시험(개발자 모드)
app.html              틀 (Day 64): 앱을 켜는 동안 계속 켜져 있고 안쪽(iframe)에서 메뉴·게임 화면만 바뀜 → 메뉴 음악 안 끊김, 소리 허용 터치 한 번. 노치 자리를 안쪽에 알려 줌(TB_SHELL.safe). 바깥에서 index.html·title.html을 열면 여기로(?shell=0이면 예전처럼)
fit.js                아이폰 홈 화면 웹앱 화면 크기 맞추기 (Day 58 보완): 웹앱일 때만 innerWidth·innerHeight와 화면 높이를 기기 화면 크기로. 메뉴 화면·게임이 맨 먼저 읽음
tb.js                 새 화면 공통 (Day 52): 개발자 모드 스위치(?dev=1/0, rhythm4.dev), 정식이면 진짜 진행 상황을 주소(phase·count·clears·pur·ended)에 넣음, 버전 글자(data-build)
vols.js               Vol·곡 데이터 (Day 52): 정식은 data/vols.json·songs.json·진행 상황·최고 기록, 개발자 모드는 예시 곡. 다 읽으면 window.TB_READY
js/settings.js        설정 저장·읽기(localStorage, Day 20 임시, Day 23 추가): 빛 번짐·노트 속도(숫자식)·음악/효과음 크기·레인 구분 보조. 주소 뒤 시험 옵션이 있으면 그쪽이 먼저
js/game/scrollmap.js  스크롤 맵: 시간 → 노트 화면 위치 (배속 점 목록, 점 사이는 배속이 곧게 바뀜)
js/game/timeline.js   기믹 타임라인 (Day 36): 채보 gimmicks → 노트 위치 pos(t) = 워프로 시각 고치기 → 스크롤 맵. 변속(시작·끝 1.5초 자연스럽게, 겹치면 곱함)·정지(뚝, 예전 채보만. 에디터에서는 Day 46 보완 2에 없앰)·워프(멈췄다 순간이동, Day 37), 배니시·어페어(노트별 보이는 범위 sight, Day 38, 그리기 값은 view.js), 원근 변화(tiltAt → view.js가 옮긴 소실점 state.vp, 렌더러는 노트·원근선만 그 점으로, Day 39), 레인 교환(swapsAt, Day 40), 지금 걸린 기믹 목록
js/game/swap.js       레인 교환 (Day 40): 걸린 교환으로 키(누르는 칸·노트 레인)를 옮긴 배치를 만듦(state.swapLayout). 그리기·터치가 같이 씀. 뒤집기·무작위, 모서리 칸 제외, 6키는 뒤집기만
js/game/clock.js      게임 시계 (오디오 재생 시각 기준, 소리 켜기 전엔 화면 시계)
js/game/demo.js       데모 모드(?demo=1): 박자에 맞춰 노트를 계속 만듦 (0.5초 간격, 10번째마다 동시 노트)
js/game/judge.js      판정·콤보·점수·게이지 계산 (그리기와 분리). 함정(Day 41): 진짜 노트가 없을 때 ±200ms 안에 누르면 밟음(stepTrap), 전체 수에 안 셈
js/game/autoplay.js   자동 플레이(?auto=1): 노트 시각에 정확히 대신 누름 (회귀 테스트용, 전부 Perfect여야 정상)
js/chart/chart.js     채보 읽기: JSON → 노트 목록, 박자 단위(초 단위도 읽기 가능), 곡 중간 BPM(bpms, Day 30), 오류 안내. parseChart = 에디터에서 온 채보
songs/test/           테스트 채보 (chart-beat.json, 박자 단위. 채보 시간은 박자 단위로 확정)
                      chart-long.json 롱노트 시험 채보 (?chart=long)
                      chart-turn.json 면 전환 시험 채보 (?chart=turn, Day 11)
                      chart-six.json 가로 6키 시험 채보 (?mode=6, side "six" lane 1~6, Day 13)
docs/chart-format.md  채보 파일 형식 설명
docs/chart-guide.md   채보 쉬운 가이드 (사용자용, 폰에서 고치는 법 포함)
docs/layout-guide.md  배치 설정 쉬운 가이드 (사용자용, 코드 파일 역할 표 포함)
docs/plan.md          전체 개발 계획서
docs/versions.md      Day별 버전 목록 (Day 끝날 때 한 줄 추가)
docs/issues.md        불편한 점 목록 (점검일·플레이 테스트에서 나온 것, 나중에 고칠 것) (Day 14)
editor.html           채보 에디터 (Day 29~, 주소 /editor.html로만 엶). 새 버전 자동 불러오기는 이 파일 안 FILES 목록 (에디터 파일을 만들면 추가)
css/editor.css        에디터 화면 (폰 세로: 위 타임라인·아래 조절판, 가로: 왼쪽·오른쪽)
js/editor/editor.js   에디터 본체 (Day 29): 음악 열기·시험 비트, 재생·느리게(음 높이 유지), 파형 켜기/끄기(기본 꺼짐), 끌어서 이동·두 손가락 확대, 메트로놈, BPM·오프셋, 곡 중간 BPM 바꾸기
                      (Day 30) 아래 분류 버튼 박자·노트·파일. 면·칸 격자에 톡 = 노트 놓기·지우기, 꾹 눌러 끌기 = 롱노트, 가장자리 띠로 면 바꾸기(고른 면을 아래로 돌려 본 순서), 4~64비트, 4면/6키, 폰에 자동 저장(config.editor.draftKey), 파일 저장·불러오기, 게임에서 해보기(config.editor.testKey → ?play=1&editor=1)
                      (Day 32) 속성 분류: 노트 톡 = 선택, 함정·레이저(탭)·탭→롱·롱→탭(롱노트), 틱 간격 → 노트 attr·tick
                      (Day 33) 채보 분류(곡 제목, 4면·6키 채보 각 10개, 이름·난이도), 기믹 분류(7종 구간·강도 → 채보 gimmicks), 곡 묶음 저장·불러오기
                      (Day 34) 기믹 시험: 곡 없이 메트로놈·자동 노트로 고른 기믹만 보기(config.editor.gimTest, 켜짐/꺼짐, 자동·직접)
                      (Day 31) 실시간 녹음(녹음 버튼 줄, 지연 보정, 길게 = 롱노트), 되돌리기, 연 음악 폰에 보관, 음악과 함께 해보기·지금 위치부터
js/chart/tempo.js     박자↔초 (offset + BPM 바뀌는 점 목록, 채보 "bpms"). 에디터와 게임 채보 읽기가 함께 씀 (Day 29 만들고 Day 30 옮김)
js/editor/wave.js     파형 미리 계산
js/editor/player.js   곡 재생 (1배는 오디오 시계 기준, 느리게는 음 높이 유지하는 오디오 요소)
js/editor/testbeat.js 시험 비트 만들기 (config.editor.testBeat의 정답 BPM·오프셋)
js/editor/autochart.js 자동 채보 (Day 47): 음악 분석(소리 튀어나오는 세기·크기), 오프셋 찾기, 난이도별 노트 놓기(config.editor.auto), 난이도별 기믹·함정·레이저·탭↔롱 변환(Day 48, config.editor.auto.gim, 켜짐/꺼짐). 에디터 채보 분류 "자동 4면/6키 만들기"
js/editor/draw.js     에디터 타임라인 그리기 (아래→위로 흐름, 칸×박자 격자, 노트·롱노트, 다른 면 노트 표시, 면 띠, 파형, BPM 바뀌는 점)
fonts/                영문·숫자 글꼴 Orbitron(Day 21, OFL 라이선스 파일 포함). css의 TBDisplay 이름으로 로고·판정 글자·콤보·점수에만. 한글은 기본 글꼴
manifest.webmanifest  앱처럼 설치 (Day 46 PWA): 이름 TURNBEAT, 전체 화면, 가로 고정(Day 58, 화면이 가로면 4면 판은 눕혀 그림: main.js relayout screenRot), 아이콘
sw.js                 서비스 워커 (Day 46): 인터넷이 되면 최신 파일 먼저(보관본도 바꿈), 안 되면 보관본. 처음 설치 때 CORE 목록을 받아 둠 (Day 58부터 그림 assets 약 12MB 포함)
icons/                앱 아이콘 (Day 46, Day 58 새 그림): 192·512·maskable 512·apple-touch-icon 180. 밤의 무너진 신전 제단 위에서 빛나는 구와 하늘로 솟는 빛기둥 (시안 A, 홍섬 님 선택)
.nojekyll             GitHub Pages가 파일을 그대로 배포하도록
```

앞으로 추가될 구조 (계획서 기준, 해당 Day에 만든다):

```
songs/<곡>/           음원 + chart*.json (곡 1개 = 폴더 1개)
```
