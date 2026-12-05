# DASH - 변신의 공장

Geometry Dash의 22번 레벨 Dash에서 변신 아이디어를 참고한 비공식 웹 게임이다. 원본 레벨 데이터, 텍스처, 음악을 사용하지 않았다. 원작의 장애물 배치, 구간 길이, 물리 동작을 그대로 복제한 버전이 아니다.

- Next.js: `/play/geometry-dash/dash`
- 독립 서버: 저장소 루트에서 `python3 -m http.server 5196 --bind 127.0.0.1 --directory public/play`, 이후 `http://localhost:5196/geometry-dash/dash/index.html`
- 기존 Neon Run 상단의 `DASH 변신 코스` 버튼으로도 들어간다.
- 스페이스, 위쪽 방향키, W, 클릭, 터치로 조작한다. 화면 아래에 현재 변신에 맞는 설명을 표시한다.
- R: 체크포인트 재도전, P 또는 Esc: 일시정지. 탭 전환 시 자동 일시정지한다.
- 90초, 10개 구간에 큐브, 스파이더, 비행선, 스윙, 공, 로봇, 웨이브가 등장한다. 3개의 코인을 수집할 수 있다.
- 연습 모드는 시작 구간을 고를 수 있고 구간마다 체크포인트를 저장한다. 일반 최고 진행률과 분리된다. 코인은 일반 모드를 완주한 경우에만 기록에 저장한다.
- 음악은 Web Audio로 합성한 독자적인 140 BPM 반주다. 원곡은 포함하지 않는다. 소리 버튼을 눌러 켠다.
- 기기에서 동작 줄이기를 설정하면 화면 회전과 궤적 효과를 끈다.

검증:

```sh
node --test games/geometry-dash/core.test.mjs games/geometry-dash/dash.test.mjs
node games/geometry-dash/dash-browser-check.mjs
```

브라우저 검사는 위 독립 서버와 `tools/node_modules/playwright` 및 Chrome이 필요하다. `DASH_TEST_URL`, `DASH_SCREENSHOTS`, `PLAYWRIGHT_PATH`로 주소, 캡처 경로, Playwright 모듈 경로를 바꿀 수 있다.

단위 검사는 실제 `press`, `release`, `tick`으로 가능한 입력 경로를 탐색해 일반 모드 전체와 코인 3개를 완주할 수 있는지 확인한다. 브라우저 검사는 조작, 10개 연습 구간, 체크포인트, 모바일 터치, 저장소 차단, 화면 전환을 확인한다. 완료 화면 검사만 짧은 코스를 응답 fixture로 사용한다.

참고: [원작 Dash 플레이 영상](https://www.youtube.com/watch?v=_MJWnyPTmDQ), [공식 위키 Dash 설명](https://geometrydash.wiki.gg/wiki/Dash).
