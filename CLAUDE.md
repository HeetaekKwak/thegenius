# BEOL:ON 코딩 규칙

- 기획: `docs/GAME_PLAN.md`(초기안), 이미지 목록: `packages/client/src/assets/manifest.json` + `docs/image-prompts/`, 결정 기록: `docs/decisions.md`
- TypeScript `strict`. `any` 금지 (게임 레지스트리의 이질 타입은 `AnyGameModule`로 처리)
- 클라이언트 → 서버 메시지는 모두 `packages/core/src/protocol.ts`의 zod 스키마로 검증
- 게임 로직(`packages/core/src/games/*.ts`)은 순수 함수. `Date.now()`, `Math.random()` 금지 — `ctx.now`, `ctx.rng` 사용
- 모든 게임 모듈은 다음 테스트를 가진다: 정상 진행 / 불법 행동 거부 / 타임아웃 / 동점 처리 / `getView` 비밀 정보 비노출
- 게임 추가 = `GameModule` 1개 작성 → `games/index.ts` 등록 → 클라이언트 `games/index.tsx`에 View 등록. 엔진 수정 금지
- 이미지는 반드시 `<Asset id="...">`로 참조하고 대체 그래픽(fallback)을 제공. 새 이미지는 manifest와 `docs/image-prompts/`에 같이 추가
- 방송 프로그램명, 고유 게임명, 출연자명을 코드, 주석, 에셋, UI 어디에도 쓰지 않는다
- UI는 game-ui-ux 원칙을 따른다: 키보드 단축키(`useHotkeys`)와 안내(`KeyHint`), 색만으로 정보 전달 금지, 정보 텍스트 대비 4.5:1, 1280×720·2560×1080·휴대폰에서 넘침 없음
- 규칙이 애매하면 `docs/decisions.md`에 기록
- 명령: `npm run dev` (개발), `npm test` (테스트), `npm run typecheck`, `npm run assets:check`, `npm run smoke`·`npm run rehearsal` (테스트 서버 3002에 접속)
