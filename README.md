# BEOL:ON: 팀 대항 두뇌 게임

두뇌 게임 6종(흑백전, 빚 떠넘기기, 세쌍둥이 찾기, 믿음의 금고, 내 카드만 몰라, 달라진 그림 찾기) 중 고른 게임을 연달아 치르는 팀 대항 웹 게임이다. 운영 모드는 두 가지다.

- **🏢 오피스 대항전**: 6개 오피스 팀이 한 방에서 동시에 대결하고, 게임마다 순위 승점을 받아 합계로 우승한다.
- **⏱ 시프트 기록전**: 4개 시프트가 각자 다른 시간에 컴퓨터 팀과 같은 조건으로 플레이하고, 기록을 비교해 순위를 정한다.

게임마다 **📖 초등학생 눈높이 설명 → 🧪 모의게임 → 🎮 본게임** 순서로 진행된다. 운영 방법은 `docs/OPERATIONS.md`를 본다.

## 실행

```bash
npm install
npm run dev        # 개발 모드 → http://localhost:5173
# 또는
npm run build && npm start   # 배포 모드 → http://localhost:3001
```

- 같은 PC에서 브라우저 **탭 여러 개**를 열면 각 탭이 다른 플레이어가 된다.
- 인원이 부족하면 로비에서 호스트가 팀마다 **+ 봇**을 눌러 채운다.
- 같은 와이파이의 다른 PC는 `http://<내 PC IP>:5173`(개발) 또는 `:3001`(배포)로 접속한다.

## 이미지

- 이미지는 `packages/client/public/assets/`에 **WebP**로 있고, 목록은 `packages/client/src/assets/manifest.json`이다. `npm run assets:check`로 빠진 파일을 확인한다.
- 새 이미지를 PNG로 받았다면 같은 이름(확장자만 .png)으로 넣어도 게임이 바로 쓴다. 용량을 줄이려면 WebP로 바꿔 넣는다.
- GPT 생성 프롬프트는 `docs/image-prompts/`에 있다. 없는 이미지는 코드로 그린 대체 그래픽이 나오므로 이미지 없이도 모두 플레이할 수 있다.

## 테스트

```bash
npm test           # 게임 규칙, 숨은 정보, 기록전 공정성, 리그, 매치 시뮬레이션
npm run typecheck

# 실제 소켓 접속 E2E (운영 리그 파일을 건드리지 않도록 테스트 서버 3002에서)
PORT=3002 LEAGUE_FILE=/tmp/test-leagues.json npm start   # 다른 터미널
npm run smoke      # 오피스 흐름 + 시프트 기록 저장
npm run rehearsal  # 전체 게임 리허설 (GAMES=shadow-bid,blind-card 처럼 일부만 가능)
```

## 문서
- `docs/OPERATIONS.md`: 행사 운영 매뉴얼 (오피스/시프트, 게임별 시간)
- `docs/decisions.md`: 설계 결정 기록 (최신 규칙 변경 이력)
- `docs/GAME_PLAN.md`: 초기 기획안
- `docs/image-prompts/`: GPT 이미지 생성 프롬프트
- `CLAUDE.md`: 코딩 규칙
