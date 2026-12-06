# Geometry Dash 웹 버전

기본 진입점 `/play/geometry-dash`에서 원본 스타일의 메인 메뉴를 연다. 22개 기본 레벨, 아이콘 선택, 설정과 연습 모드를 제공하는 비공식 WebGL2 엔진을 사용한다. Dash와 Deadlocked 전용 실행 경로도 유지한다.

- 독립 테스트 서버: `python3 -m http.server 5196 --bind 127.0.0.1 --directory public/play`
- 게임 주소: `http://localhost:5196/geometry-dash/index.html`
- 조작: Space, 위쪽 방향키, W, 클릭 또는 터치. Esc 일시정지. 연습 모드에서 Z 체크포인트 추가, X 삭제.
- 기록과 아이콘, 설정은 현재 브라우저의 localStorage에 저장한다. 원작 계정과 연동하지 않는다.
- 전체 배포 파일은 118,904,282바이트다. 첫 메뉴에서 이를 전부 다운로드하지 않으며 필요한 리소스를 로드한다.
- 원본 레벨 데이터, 그림, 음악과 엔진 JS는 고정 upstream 파일을 수정하지 않고 포함했다. `dash/provenance.json`에 3,203개 파일의 SHA-256과 원본 Git blob SHA-1, 22개 맵의 오브젝트 수와 압축 해제 해시를 기록했다.
- 비공식 엔진의 물리와 일부 효과는 원작과 다를 수 있다. 원작 온라인 서비스, 고급 트리거 편집, The Tower 등 전체 상용 게임 기능을 재현한 것은 아니다. 메뉴에 표시되는 일부 버튼은 비활성이다. 일반 모드 22개 전체 완주는 미검증이다.

출처와 허용 범위는 [DASH.md](DASH.md)와 변경하지 않은 [upstream README](../../public/play/geometry-dash/dash/engine/README.md)에 기록했다. 기존 자체 제작 Neon Run은 `/play/geometry-dash/neon-run.html`에 보존했다.

검증 명령:

```sh
node --test games/geometry-dash/*.test.mjs
node games/geometry-dash/full-browser-check.mjs
node games/geometry-dash/dash-browser-check.mjs
DASH_TEST_URL=http://localhost:5196/geometry-dash/deadlocked/index.html node games/geometry-dash/dash-browser-check.mjs
```

브라우저 검사는 Chrome과 `tools/node_modules/playwright`가 필요하다. `PLAYWRIGHT_PATH`로 설치 위치를 지정할 수 있다. `GD_TEST_URL`, `GD_SCREENSHOTS`는 전체 게임 검사의 주소와 캡처 위치다. 검사에서 사용하는 `manual=1`은 upstream의 테스트 도구이며 일반 실행에는 적용하지 않는다.

엔진은 일부 레벨에서 선택적인 두 번째 바닥 이미지(`groundSquare_01/02/04/05_2_001-hd.png`)를 요청한 뒤, 없으면 `null`로 처리한다. 고정 upstream에도 없는 파일이므로 임의 이미지를 만들지 않았다. 브라우저 검사는 이 4개 파일의 예상된 404만 따로 기록하며 그 외 HTTP 오류는 실패로 처리한다.

## 맵 만들기

메인 메뉴 오른쪽 공구 버튼을 누르면 `My Levels`가 열린다. `NEW`로 맵을 만들고 아래 팔레트에서 블록, 가시, 점프 링, 포털, 장식을 고른 뒤 격자에 배치한다. 원본 스프라이트와 30단위 격자를 사용하며 802개 오브젝트를 제공한다.

- `BUILD` 배치, `EDIT` 선택과 드래그 이동, `DELETE` 삭제. 빈 곳에서 드래그하면 여러 개를 선택한다.
- 복사, 회전, 좌우 뒤집기, 크기, 그룹 ID, 색상 채널을 편집할 수 있다.
- Space와 드래그 또는 이동 버튼으로 화면 이동, 휠 또는 +/-로 확대한다. 방향키는 선택한 오브젝트를 움직인다.
- 되돌리기와 다시 실행, Ctrl/Cmd+S 저장, Ctrl/Cmd+D 복사, Delete 삭제를 지원한다.
- 오른쪽 위 설정에서 이름과 기본 음악 22곡을 고른다. 왼쪽 위 재생 버튼으로 만든 맵을 같은 엔진에서 시험한다. 편집기로 돌아오면 배치가 유지된다.
- 브라우저에 자동 저장한다. 다른 기기와 공유하거나 기록을 백업하려면 설정에서 `.gmd`로 내보내고 다른 브라우저에서 `IMPORT`로 가져온다. 계정 동기화는 지원하지 않는다.
- 편집기는 독자 구현이다. 원작의 모든 메뉴, 고급 트리거 편집과 애니메이션 도구를 재현하지 않았다. 복합 장식은 편집 화면에서 기본 스프라이트로 표시하며 플레이에서는 엔진이 렌더링한다. 가져온 데이터의 미지원 속성은 보존한다.

오브젝트 매핑은 고정 upstream `b90dec63df7c2484a8200393d4514d3eb1b70fac`의 `web-port/src/gd/objects.ts`에서 추출했다. 이 표는 OpenGD의 GPL-3.0 데이터에서 생성되었으며 원본 표, 고지, 라이선스를 `editor/catalog-source.ts.txt`, `catalog-provenance.json`, `catalog-LICENSE.txt`에 포함했다. 원본 그림과 음악의 소유권은 RobTop Games AB에 있다.

편집기 검사: `PLAYWRIGHT_PATH=/절대경로/playwright/index.mjs node games/geometry-dash/editor-browser-check.mjs`. `GD_EDITOR_URL`로 실행 주소를, `GD_EDITOR_SHOTS`로 캡처 폴더를 지정한다.

## 기존 Neon Run 문서

# Geometry Dash · Neon Run

Geometry Dash에서 영감을 받은 독자적인 네온 점프 게임. 현재 HELL EDITION 난이도입니다. 외부 이미지·폰트·음악 없이 Canvas 2D와 Web Audio로 실행합니다.

- `http://localhost:3000/play/geometry-dash` (Next.js) 또는 아래 독립 서버.
- `python3 -m http.server 5193 --bind 127.0.0.1 --directory public/play/geometry-dash`
- 스페이스 / 위쪽 방향키 / W / 클릭 / 터치: 점프. 짧게 눌렀다 떼면 낮은 점프, 길게 누르면 높은 점프. 누르고 있으면 착지 후 연속 점프. 천장 아래에서는 낮은 점프가 필수입니다.
- R: 재도전. P / Esc: 일시정지. 탭 전환 시 자동 일시정지.
- 세 스테이지: First Light (HELL, 초당 500) / Neon Rush (ABYSS, 초당 590) / Solar Flare (NIGHTMARE, 초당 680). 3~7연속 높은 가시, 넓은 블록과 변칙 간격으로 정확한 점프가 필요합니다. 천장 가시 아래로 짧게 점프하는 구간이 추가됩니다. 일반 모드는 약 42 / 49 / 56초를 실수 없이 완주해야 합니다. 누르기 유지로는 완주할 수 없습니다.
- 연습 모드: 장애물 앞 안전한 지점에 자동 체크포인트. 일반 최고 기록과 분리됩니다.
- 최고 진행률은 스테이지별로 브라우저에 저장. 이전 쉬운 버전·극한 버전과 HELL 버전의 기록은 별도 키로 보관합니다. 저장소가 막혀도 플레이 가능.
- 소리는 버튼으로 활성화. 전체 화면 버튼 지원. 모바일 가로·세로 지원.

검증: `node --test games/geometry-dash/core.test.mjs`
브라우저 검증: 독립 서버 실행 후 `node games/geometry-dash/browser-check.mjs`.
`window.render_game_to_text()`는 상태를 읽기만 하는 검증용 인터페이스입니다.
