# Geometry Dash - Dash 원본 맵

공식 22번 Dash의 맵 데이터를 그대로 불러오는 비공식 웹 재현이다. 이전에 만든 독자 코스와 합성 반주는 제거했다. 맵 좌표나 장애물을 따로 생성하거나 재배치하지 않는다. 맵 파일과 엔진, 그림, 음악은 고정된 공개 demo 배포본에서 바이트 변경 없이 가져왔다.

실행: `/play/geometry-dash/dash`. 기존 Neon Run 소개 아래의 `원본 맵: DASH`로도 들어간다.

```sh
python3 -m http.server 5196 --bind 127.0.0.1 --directory public/play
# http://localhost:5196/geometry-dash/dash/index.html
```

시작하기를 누르면 Dash를 직접 연다. 스페이스, 위쪽 방향키, W, 클릭, 터치로 조작한다. Esc는 일시정지다. 연습 모드에서는 Z로 체크포인트를 놓고 X로 지운다. 재시작과 일반/연습 전환은 상단 버튼으로도 할 수 있다. WebGL 2가 필요하며 전체 배포 파일은 118,904,282바이트이며 첫 실행에는 필요한 리소스만 로드한다. 필요한 파일은 로컬에 포함되어 게임 중 외부 엔진 서버에 의존하지 않는다.

## 원본 보존 근거

- 배포본: [skornuta/geometry-web-dash-demo](https://github.com/skornuta/geometry-web-dash-demo), 커밋 `79216d9f9a1ce4ae13517d5185ee8f0a9be80717`.
- `engine/assets/levels/22.txt`: 216,173바이트, SHA-256 `b2942b6d99e3be6011e8d3855fa7bcec8c045e816ea4ca28da95510752aa265a`.
- Base64와 gzip을 해제한 데이터: 1,561,450바이트, SHA-256 `d7b34e7d923be19a697f6231ebc3c2dd16b33a3fce6bdc6eab340ff15a1930a7`.
- 오브젝트 18,329개, 코인 3개, x 범위 -15에서 23,745. 모든 오브젝트의 좌표, 속성과 트리거를 원본 문자열 그대로 보존한다.
- 브라우저 엔진에서 `objects=18329`, `skippedArt=0`, `unknownIds=[]`를 검사한다. 그리지 않는 트리거/편집기용 오브젝트는 별도 계산된다.
- `provenance.json`은 포함한 모든 배포 파일의 바이트 수와 SHA-256을 기록한다. 엔진 JS와 원본 index도 수정하지 않았다. Dash 선택은 바깥 래퍼의 `?level=22`로 처리한다.

## 출처와 한계

원본 맵을 사용하는 것과 엔진 동작 전체가 동일한 것은 구분한다. 이 엔진은 비공식 웹 재구현이며 물리, 카메라와 일부 효과의 원작 대비 차이는 남을 수 있다. 원작 플레이 영상과 전 구간을 프레임 단위로 비교한 것은 아니다. 일반 모드 전체 완주는 이번 변경에서 검증하지 않았다.

배포본 README의 `Make your own copy`에 fork 후 Pages로 복제하는 절차가 명시되어 있다. 해당 README를 `engine/README.md`에 그대로 보존했다. 표준 LICENSE 파일이 없으므로 MIT 같은 별도 라이선스를 붙이지 않는다. Geometry Dash의 레벨, 그림, 음악과 효과음은 RobTop Games AB 및 각 제작자에게 속한다. [공식 게임](https://store.steampowered.com/app/322170/Geometry_Dash/).

검증:

```sh
node --test games/geometry-dash/core.test.mjs games/geometry-dash/dash.test.mjs
node games/geometry-dash/dash-browser-check.mjs
```

브라우저 검사는 위 독립 서버, `tools/node_modules/playwright`, Chrome이 필요하다. `DASH_TEST_URL`, `DASH_SCREENSHOTS`, `PLAYWRIGHT_PATH`로 주소, 캡처 경로, Playwright 경로를 바꿀 수 있다. 엔진의 `manual=1` 도구 인터페이스는 테스트에서만 사용하며, 일반 플레이에는 적용하지 않는다.

## Deadlocked 원본 맵

공식 20번 Deadlocked도 같은 엔진으로 실행한다. `/play/geometry-dash/deadlocked` 또는 독립 서버의 `/geometry-dash/deadlocked/index.html`에서 시작한다. 기존 코스 목록과 Dash 시작 화면에서도 들어갈 수 있다.

- 원본 오브젝트 19,494개, 코인 3개, 최대 x=35,295.
- 압축 맵 140,677바이트, SHA-256 `3084f80e992a7420b2292e0e7b8e1bb294d60993d98d3ef7d39088ed87f43679`.
- 해제 데이터 739,125바이트, SHA-256 `1acacff961e584117a7016d6cd23af61e42f52df72dafb782bd6cc4b7c9b4a70`.
- Dash와 같은 고정 upstream 커밋에서 맵, 원곡, 배경과 바닥 이미지 5개, 총 1,874,233바이트를 추가했다. 공통 엔진과 기존 에셋을 재사용한다.
- 재시작, 일반/연습 전환, 체크포인트, 전체 화면을 지원한다. 비공식 엔진의 물리와 일부 효과 차이는 Dash와 동일하게 적용된다. 일반 모드 전체 완주는 이번 변경에서 검증하지 않았다.

```sh
node --test games/geometry-dash/core.test.mjs games/geometry-dash/dash.test.mjs games/geometry-dash/deadlocked.test.mjs
DASH_TEST_URL=http://localhost:5196/geometry-dash/deadlocked/index.html node games/geometry-dash/dash-browser-check.mjs
```

브라우저 검사는 레벨에 맞는 원본 오브젝트 개수, 시작/중간/끝 좌표의 화면 로드, 키보드, 원곡, 연습 모드와 모바일 터치를 확인한다.
