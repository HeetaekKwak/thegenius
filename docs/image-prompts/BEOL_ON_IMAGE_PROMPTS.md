# BEOL:ON 이미지 생성 프롬프트 (GPT 이미지 생성용, v3 UI 기준)

게임에 쓰이는 **이미지 41장 전체**의 생성 프롬프트다. v3 화면에서 각 이미지가 **실제로 어떤 크기와 방식으로 그려지는지**에 맞춰 작성했다.
생성한 이미지는 아래 표의 **파일 경로 그대로** `packages/client/public/assets/` 아래에 저장하면 게임이 자동으로 읽어 쓴다. 저장한 뒤 브라우저를 새로고침하면 바로 반영된다.
아직 없는 이미지 자리에는 게임이 코드로 그린 대체 그래픽이 나오므로, 한 장씩 천천히 넣어도 된다.

```
저장 예:  packages/client/public/assets/games/shadow-bid/tile-black.png
확인:     npm run assets:check   ← 빠진 파일 목록이 출력됨
```

---

**확정 브랜드:** BEOL:ON · ONE TEAM. GAME ON.

**확정 콘셉트:** B안 — 블랙 & 샴페인 골드 전략 클럽. 베프핑 캐릭터는 커버 등 캐릭터 일러스트에만 활용하고, 배경과 카드 숫자 영역은 비운다. 팀 색상 및 게임 기능 색상은 원본 유지. 슬로건은 UI에서 별도로 표시하며 작은 로고에는 글자를 추가하지 않는다.

## 0. 사용 방법 (GPT에게 이렇게 요청)

1. GPT 대화 첫 메시지에 **[1. 공통 스타일 프롬프트]** 전체를 붙여 넣는다.
2. 그다음 **[2. 개별 이미지 프롬프트]**를 하나씩 붙여 넣으며 생성한다. 같은 대화 안에서 만들어야 화풍이 통일된다.
   - "같은 디자인으로"라고 이어지는 프롬프트(메달 2·3, 엠블럼 2~6, 카드 뒷면 등)는 **기준 이미지 바로 다음에** 요청한다.
3. 🔲 표시 이미지는 **PNG 투명 배경**으로 받는다.
4. 받은 파일 이름을 표의 경로에 맞게 바꿔서 저장한다.
5. 저장한 뒤 **[3. 넣은 뒤 화면에서 확인할 것]**을 따라 실제 화면에서 점검한다.

### 게임이 정상 동작하려면 꼭 지킬 것
- **이미지 안에 글자나 숫자를 넣지 않는다.** 카드와 타일 숫자, `?` 표시, 남은 장수, 팀 이름, 게임 제목은 모두 코드가 위에 그린다. 로고만 예외다.
- **숫자가 올라가는 카드와 타일은 가운데를 비워 둔다.** 앞면뿐 아니라 **뒷면도** 마찬가지다. Debt Auction 뒷면에는 남은 장수가, Blind Card 뒷면에는 `?`가 올라간다.
- **카드와 타일은 캔버스를 가득 채운다(여백 없음).** 코드가 2:3 상자에 그대로 맞춰 넣으므로, 여백이 있으면 카드가 작아 보이고 선택 테두리가 어긋난다.
- **그림자를 이미지에 넣지 않는다.** 선택이나 승리 표시는 코드가 이미지 윤곽을 따라 빛나는 테두리로 그린다. 그림자가 들어가 있으면 테두리가 그림자까지 감싼다.
- **아이콘과 엠블럼은 아주 작게 보인다(12~36px).** 굵은 실루엣과 단순한 형태가 가장 중요하다.
- 크기는 표의 비율(1024×1024 정사각형, 1024×1536 세로, 1536×1024 가로)로 생성한다. 픽셀 수가 조금 달라도 비율만 맞으면 된다.
- 방송 프로그램, 실존 브랜드, 실존 인물을 닮게 만들지 않는다. 오리지널 디자인이어야 한다.

---

## 1. 공통 스타일 프롬프트 (가장 먼저 붙여 넣기)

```
You are the art director for "BEOL:ON", an original online team strategy party game played in a web browser on PCs and phones.
All images I request in this conversation must share ONE consistent art style:

- Theme: a luxurious original art-deco underground strategy club for BEOL FAB team building; refined black, charcoal, champagne gold, warm brass light, friendly and mysterious, not horror or gambling advertising. In character illustrations use the original BEFPING mascot: rounded brown otter, cream cheeks and muzzle, black button eyes, short rounded ears, grey hoodie, friendly expressive face; keep existing identity, no real people.
- The game UI is dark: page background #0b0f1a, panels #111827, lines #1f2937. Primary visual accent: champagne gold #d9ad62 and warm highlights #fff0b9. Secondary functional accents: violet #8b5cf6, cyan #22d3ee, gold #fbbf24. Preserve all specified team, shape, and gameplay colors exactly. Every asset must stand out clearly against those dark backgrounds.
- Rendering: premium semi-flat 3D with restrained metallic art-deco bevels, soft warm studio lighting, subtle rim light, smooth gradients, crisp edges, minimal noise and fine detail. Premium game UI asset quality.
- Readability first: many assets are shown very small (12–36 px). Use bold, simple silhouettes, strong value contrast and few details. Avoid thin lines and tiny ornaments.
- NO baked drop shadows, NO outer glow halos spreading onto the background, NO frames or boxes around the subject. The game draws its own highlight around the image outline.
- ABSOLUTELY NO text, letters, numbers, symbols that look like text, watermarks or signatures unless I explicitly ask for it.
- Must be 100% original — do not imitate any existing TV show, game, brand, logo or real person.
- When I say "transparent background", output a PNG with a fully transparent background (real alpha, not a checkerboard pattern).
- When I say "full-bleed", the object must fill the whole canvas edge to edge with no margin.

Reply "ready" and wait for my individual image requests.
```

---

## 2. 개별 이미지 프롬프트

> 표기: **파일 경로** · 비율 · 🔲 = 투명 배경 · **화면 크기** = v3 UI에서 실제로 보이는 크기

### 2-1. 브랜드와 배경 (3장)

| 파일 경로 | 비율 | 투명 | 화면에서 쓰이는 곳 |
|---|---|---|---|
| `brand/logo.png` | 1536×1024 | 🔲 | 홈(높이 96px), 로비와 리그 화면(48px), **게임 중 상단 바(36px)** |
| `brand/bg-lobby.png` | 1536×1024 | | 홈과 로비 전체 배경. 화면 크기에 맞게 잘라 채우고 55~75% 어둡게 덮음 |
| `brand/bg-match.png` | 1536×1024 | | 게임 진행 화면 전체 배경. 같은 방식으로 표시 |

> 배경은 1280×720(16:9), 2560×1080(21:9 울트라와이드), **세로 휴대폰(393×851)**에서 모두 **가운데 기준으로 잘려** 보인다. 휴대폰에서는 가운데 3분의 1 폭만 남는다. 그래서 특정 주인공 대상이 없는 **이음매 없는 공간감**으로 만든다.

**brand/logo.png**
```
Game logo for "BEOL:ON". The word "BEOL:ON" in very bold, heavy, geometric futuristic display lettering (this is the ONLY image allowed to contain text — spell it exactly B-E-O-L-:-O-N, one line). Keep both O letters legible; optionally use a simple power-button motif in the second O only. Fill: warm champagne-gold metallic bevel, dark charcoal accents and a thin bright edge so it reads on a near-black background. The logo must stay legible when the whole image is only 36 px tall: thick strokes, wide letter spacing, no thin details, no small decorations. The lettering spans almost the full width of the canvas (about 92%), vertically centered, no glow halo. Landscape 3:2, transparent background.
```
> 💡 저장하기 전에 위아래 투명 여백을 잘라 내면(가로로 긴 띠 모양) 상단 바에서 로고가 훨씬 크게 보인다. 잘라도 코드에는 문제가 없다.

**brand/bg-lobby.png**
```
Seamless wide background for a game lobby: the inside of a dark, luxurious underground arena hall — soft champagne-gold spotlight haze, repeated elegant art-deco arches, brass trim, dark velvet seating fading into darkness and a very subtle gold floor grid; no logos, no UI panels. No single focal object: the image will be center-cropped to 16:9, 21:9 and a tall phone portrait, so atmosphere must be spread evenly and continue to all edges. The middle area stays darker and low-detail because UI panels sit on top. Moderate brightness (the game darkens it further with an overlay). Landscape 3:2, no characters, no text.
```

**brand/bg-match.png**
```
Seamless wide background for in-game screens: abstract dark navy (#0b0f1a) space with a very subtle large hexagon grid, soft restrained warm gold light from the corners with faint violet accents, a few gentle out-of-focus bokeh particles. Very low contrast and low detail everywhere — it sits behind busy game panels, cards and chat, so it must be calm and never distracting. Even texture to all edges, no focal point (it is center-cropped to 16:9, 21:9 and phone portrait). Landscape 3:2, no text.
```

### 2-2. 공용 UI 아이콘 (8장, 모두 1024×1024 🔲)

> 아이콘은 글자 옆에 붙어 **12~32px**로 보인다(트로피만 최종 우승 화면에서 160px). **캔버스의 약 90%를 채우고**, 굵은 실루엣에 밝은 테두리를 둘러 어두운 패널 위에서도 보이게 한다.

| 파일 경로 | 화면 크기 | 프롬프트 |
|---|---|---|
| `ui/crown.png` | 12px (팀원 목록의 팀장 표시) | `Game UI icon: a simple crown with three rounded points, solid bright gold (#fbbf24) with a single violet gem in the center, thick bold silhouette that reads at 12 px, subtle light bevel, no fine engraving. Fills about 90% of the canvas. Square, transparent background.` |
| `ui/chip.png` | 14~26px (칩, 팟, 쌓인 칩) | `Game UI icon: a single game chip seen from the front with a slight tilt, deep violet (#7c3aed) body, thick cyan (#22d3ee) edge notches and a bright ring in the center, no numbers or symbols. Strong contrast so it reads at 14 px next to text. Fills about 90% of the canvas. Square, transparent background.` |
| `ui/point.png` | 16px (누적 승점) | `Game UI icon: a bold five-pointed faceted crystal star representing victory points, bright gold core with a few cyan facets, thick simple shape that reads at 16 px. Fills about 90% of the canvas. Square, transparent background.` |
| `ui/trophy.png` | 160px (최종 우승), 28px (리그 제목) | `Game UI illustration: a sleek modern trophy cup with two handles and a glowing crystal orb on top, polished gold body with violet accents, a few small sparkles close to the cup (not spreading out). Clear iconic silhouette that still reads at 28 px but looks rich at 160 px. Fills about 85% of the canvas. Square, transparent background.` |
| `ui/medal-1.png` | 32px (결과 화면 순위) | `Game UI icon: a round medal hanging from a short V-shaped ribbon, GOLD finish, a simple abstract laurel ring engraved on the disc, center of the disc plain. Bold shape that reads at 32 px. No numbers or text. Fills about 90% of the canvas. Square, transparent background.` |
| `ui/medal-2.png` | 32px | `Exactly the same medal design and ribbon as the gold one, but SILVER finish (cool light grey, clearly brighter than bronze). Square, transparent background.` |
| `ui/medal-3.png` | 32px | `Exactly the same medal design and ribbon as the gold one, but BRONZE finish (warm copper brown, clearly different from gold). Square, transparent background.` |
| `ui/bot.png` | 12~42px (봇 플레이어, 기록전 컴퓨터 팀) | `Game UI avatar: a cute minimalist robot head, rounded square shape, light grey metal (#cbd5e1) with a glowing cyan visor and two simple eyes, small antenna, friendly. Must stay clearly visible when placed on a medium grey circle (#334155) at 12 px — use a bright outline and strong contrast. Fills about 90% of the canvas. Square, transparent background.` |

### 2-3. 팀 엠블럼 (6장, 모두 1024×1024 🔲)

> 팀 이름 글자 바로 왼쪽에 **대부분 18px**(최대 56px)로 붙어 나온다. 글자는 팀 색으로 칠해지므로 **엠블럼 색은 아래 팀 색과 정확히 같아야** 한다.
> 색 구분이 어려운 참가자도 있으므로(색만으로 정보를 전달하지 않는 원칙) **6개 상징은 흑백으로 봐도 실루엣이 서로 달라야** 한다.
> 팀 7개 이상은 없다(최대 6팀). 시프트 기록전의 컴퓨터 팀은 엠블럼 대신 봇 아이콘을 쓴다.

공통 틀(1번을 먼저 만들고, 2~6번은 "same badge style"로 이어서 요청):

| 파일 경로 | 팀 색 | 프롬프트 |
|---|---|---|
| `teams/emblem-1.png` | 레드 #f43f5e | `Team emblem: a simple rounded shield badge filled with CRIMSON RED (#f43f5e), a thick light rim, and ONE bold white central symbol: a phoenix wing. Very simple flat-3D shapes so it reads at 18 px; the symbol fills about 60% of the shield. The shield fills about 92% of the canvas. No text. Square, transparent background.` |
| `teams/emblem-2.png` | 블루 #3b82f6 | `Same badge style, shape and rim. Fill ROYAL BLUE (#3b82f6), bold white central symbol: a trident. No text. Square, transparent background.` |
| `teams/emblem-3.png` | 그린 #22c55e | `Same badge style, shape and rim. Fill EMERALD GREEN (#22c55e), bold white central symbol: a single leaf. No text. Square, transparent background.` |
| `teams/emblem-4.png` | 옐로 #eab308 | `Same badge style, shape and rim. Fill GOLDEN YELLOW (#eab308), bold dark navy (#0b0f1a) central symbol: a lightning bolt (dark symbol for contrast on yellow). No text. Square, transparent background.` |
| `teams/emblem-5.png` | 퍼플 #a855f7 | `Same badge style, shape and rim. Fill VIOLET PURPLE (#a855f7), bold white central symbol: a crescent moon. No text. Square, transparent background.` |
| `teams/emblem-6.png` | 오렌지 #f97316 | `Same badge style, shape and rim. Fill BRIGHT ORANGE (#f97316), bold white central symbol: a fox head. No text. Square, transparent background.` |

### 2-4. 게임 커버 (5장, 모두 1536×1024)

> **v3 UI에서 커버가 보이는 방식 (가장 중요):**
> - 📖 게임 설명 화면 맨 위에 **높이 192px의 가로로 긴 띠**로 나온다. PC에서는 약 1024×192(5:1), 휴대폰에서는 약 360×192.
> - 이미지는 **가운데 기준으로 잘린다.** 위아래가 많이 잘리고, 휴대폰에서는 좌우도 잘린다.
> - 띠 아래쪽은 코드가 검게 그라데이션으로 덮고, **왼쪽 아래에 게임 이름과 "GAME 1/5" 글자**를 올린다.
> - 로비의 게임 목록에서는 48×32px 썸네일로도 나온다.
>
> 따라서 **핵심 대상은 세로 가운데 띠(위에서 35~65% 높이)와 가로 가운데 절반 안에** 모은다. 위아래 가장자리에는 잘려도 되는 배경만 둔다.

커버 공통 꼬리말(각 프롬프트 끝에 이미 포함됨):
`IMPORTANT COMPOSITION: the image will be shown as a very wide strip (about 5:1) center-cropped from this 3:2 canvas, and on phones also cropped at the sides. Keep ALL key subject matter inside the horizontal middle band (from 35% to 65% of the height) and mostly within the central half of the width. The top and bottom 30% are only dark atmospheric background. Bold, simple, high-contrast shapes that still read as a 48×32 px thumbnail. Landscape 3:2, no text, no numbers.`

| 파일 경로 | 프롬프트 |
|---|---|
| `games/shadow-bid/cover.png` | `Key art for a hidden-number bidding game: on a dark velvet table, a single horizontal row of nine tall rectangular tiles seen from the side at eye level, alternating glossy BLACK and pearly WHITE, their faces turned away from the viewer; a warm champagne-gold spotlight from above, restrained cyan rim light. IMPORTANT COMPOSITION: the image will be shown as a very wide strip (about 5:1) center-cropped from this 3:2 canvas, and on phones also cropped at the sides. Keep ALL key subject matter inside the horizontal middle band (from 35% to 65% of the height) and mostly within the central half of the width. The top and bottom 30% are only dark atmospheric background. Bold, simple, high-contrast shapes that still read as a 48×32 px thumbnail. Landscape 3:2, no text, no numbers.` |
| `games/debt-auction/cover.png` | `Key art for a "negative card auction" game: a single glowing card with a crimson red edge floating in the center, with a horizontal trail of violet game chips sliding toward it across a dark table from both sides; mysterious yet friendly strategy-club mood, warm gold and crimson lighting. IMPORTANT COMPOSITION: the image will be shown as a very wide strip (about 5:1) center-cropped from this 3:2 canvas, and on phones also cropped at the sides. Keep ALL key subject matter inside the horizontal middle band (from 35% to 65% of the height) and mostly within the central half of the width. The top and bottom 30% are only dark atmospheric background. Bold, simple, high-contrast shapes that still read as a 48×32 px thumbnail. Landscape 3:2, no text, no numbers.` |
| `games/triad-hunt/cover.png` | `Key art for a pattern-matching puzzle game: a single horizontal row of floating glowing cards in slight perspective, each showing one simple bold shape (circle, triangle or square) in red (#ff4d6d), cyan (#22d3ee) or amber (#fbbf24); three of the cards in the center are connected by bright light beams. IMPORTANT COMPOSITION: the image will be shown as a very wide strip (about 5:1) center-cropped from this 3:2 canvas, and on phones also cropped at the sides. Keep ALL key subject matter inside the horizontal middle band (from 35% to 65% of the height) and mostly within the central half of the width. The top and bottom 30% are only dark atmospheric background. Bold, simple, high-contrast shapes that still read as a 48×32 px thumbnail. Landscape 3:2, no text, no numbers.` |
| `games/trust-fund/cover.png` | `Key art for a trust and betrayal investment game: a futuristic glass vault in the center filled with glowing violet chips, several small BEFPING otter paws with different colored hoodie sleeves reaching toward it horizontally from the left and right — some offering chips, one hiding chips behind its back. IMPORTANT COMPOSITION: the image will be shown as a very wide strip (about 5:1) center-cropped from this 3:2 canvas, and on phones also cropped at the sides. Keep ALL key subject matter inside the horizontal middle band (from 35% to 65% of the height) and mostly within the central half of the width. The top and bottom 30% are only dark atmospheric background. Bold, simple, high-contrast shapes that still read as a 48×32 px thumbnail. Landscape 3:2, no text, no numbers, no faces.` |
| `games/blind-card/cover.png` | `Key art for a blind card betting game: a row of original BEFPING brown otter mascots wearing grey hoodies, seen from the chest up around a dark table, each holding a single glowing blank card against their own forehead facing outward, so everyone sees the others' cards but not their own; violet and cyan rim light. IMPORTANT COMPOSITION: the image will be shown as a very wide strip (about 5:1) center-cropped from this 3:2 canvas, and on phones also cropped at the sides. Keep ALL key subject matter inside the horizontal middle band (from 35% to 65% of the height) and mostly within the central half of the width. The top and bottom 30% are only dark atmospheric background. Bold, simple, high-contrast shapes that still read as a 48×32 px thumbnail. Landscape 3:2, no text, no numbers on cards, no real human faces; original mascot faces only.` |

### 2-5. 흑백전 블록

> 이미지 없음. 흑백전 블록은 코드(CSS)로 그린다 (`docs/decisions.md` 60번).

### 2-6. Debt Auction 카드 (2장, 1024×1536 🔲)

> 앞면 가운데에는 코드가 **밝은 빨간색 `−숫자`**를 크게 쓴다. **뒷면(덱 더미) 가운데에도 흰색으로 남은 장수 숫자**가 올라간다. 둘 다 가운데를 비워야 한다.

| 파일 경로 | 프롬프트 |
|---|---|
| `games/debt-auction/card-front.png` | `Front face of a playing card seen perfectly straight-on, rounded corners, full-bleed: the card fills the entire canvas edge to edge. Dark charcoal (#18181b) card with a crimson red (#f43f5e) glowing border and small warning-stripe ornaments only in the four corners. The large center area (about 70%) is plain, flat and dark so a big light-red negative number overlaid by code is perfectly readable. No shadow. Portrait 2:3, transparent background outside the rounded corners, no text, no numbers.` |
| `games/debt-auction/card-back.png` | `Back face of the same card design, full-bleed: deep charcoal with a symmetric crimson and violet interlocking chevron pattern around the edges only, and a small padlock motif near the top. The CENTER (about 50% of the card) must be a calm, plain dark area with no pattern, because a white number showing the remaining deck count is overlaid there by code. No shadow. Portrait 2:3, transparent background outside the rounded corners, no text, no numbers.` |

### 2-7. Triad Hunt 카드 부품 (12장)

> 코드가 **배경 1장 + 도형 1개**를 합성해 27종 카드를 만든다. 카드는 PC에서 폭 **약 100~130px**, 찾은 기록에서는 **40×56px**까지 작아진다.
> - 배경은 2:3 카드 영역에 **꽉 채워 잘라 넣고**, 모서리는 코드가 둥글게 깎는다. 그래서 **사각형 그대로, 가장자리까지 무늬를 채운다.**
> - 도형은 카드 가운데에 **카드 크기의 60%로 줄여서** 올라간다. 그래서 도형 이미지는 캔버스를 **거의 가득(약 88%)** 채워야 한다.
> - 카드 왼쪽 위에는 단축키 번호표가, 아래쪽에는 (🎨 색 이름 켤 때) 글자 띠가 올라간다. 무늬는 그 아래가 가려도 구분되어야 한다.
> - 세 속성이 **한눈에, 작게 보여도** 구분되는 것이 가장 중요하다. 배경 무늬는 은은하게, 도형은 선명하게.
>   - 배경 3종: 0 = 단색, 1 = 사선 줄무늬, 2 = 점 무늬
>   - 모양 3종: 0 = 원, 1 = 삼각형, 2 = 사각형
>   - 색 3종(화면 이름): 0 = 빨강 #ff4d6d, 1 = 하늘 #22d3ee, 2 = 노랑 #fbbf24

**카드 배경 (1024×1536, 투명 아님)**

| 파일 경로 | 프롬프트 |
|---|---|
| `games/triad-hunt/card-bg-0.png` | `A full-bleed rectangular card surface texture filling the entire canvas edge to edge (square corners — the game rounds them), SOLID smooth dark slate (#1e293b) with a very subtle top-to-bottom gradient and a thin light-grey (#64748b) inner border line. No pattern at all. Low contrast so a bright shape on top stands out. Portrait 2:3, no text.` |
| `games/triad-hunt/card-bg-1.png` | `Same full-bleed card surface and border, but covered with clearly visible DIAGONAL STRIPES at 45°: about 8 wide stripes across the card width, alternating dark slate (#1e293b) and lighter slate (#334155). Neutral grey-blue tones only, no other color. The stripes must still be recognizable when the card is only 40 px wide, but stay calm enough that a bright shape on top stands out. Portrait 2:3, no text.` |
| `games/triad-hunt/card-bg-2.png` | `Same full-bleed card surface and border, but covered with a clearly visible regular DOT GRID: about 6 columns × 9 rows of round dots in light slate (#64748b) on dark slate (#1e293b). Neutral grey-blue tones only, no other color. The dots must still be recognizable when the card is only 40 px wide, but stay calm enough that a bright shape on top stands out. Portrait 2:3, no text.` |

**도형 (1024×1024 🔲)**: 9장 모두 같은 틀에 [SHAPE]과 [COLOR]만 바꾼다.

```
A single bold solid [SHAPE], filled with flat [COLOR] with a slightly brighter thin rim and a subtle soft highlight, simple flat-3D game icon. Perfectly centered and filling about 88% of the canvas. Solid color, no gradient to other hues, no glow halo outside the shape, no shadow. Square, transparent background, no text.
```

| 파일 경로 | [SHAPE] | [COLOR] |
|---|---|---|
| `games/triad-hunt/shape-0-0.png` | CIRCLE | crimson red (#ff4d6d) |
| `games/triad-hunt/shape-0-1.png` | CIRCLE | cyan (#22d3ee) |
| `games/triad-hunt/shape-0-2.png` | CIRCLE | amber yellow (#fbbf24) |
| `games/triad-hunt/shape-1-0.png` | equilateral TRIANGLE pointing up | crimson red (#ff4d6d) |
| `games/triad-hunt/shape-1-1.png` | equilateral TRIANGLE pointing up | cyan (#22d3ee) |
| `games/triad-hunt/shape-1-2.png` | equilateral TRIANGLE pointing up | amber yellow (#fbbf24) |
| `games/triad-hunt/shape-2-0.png` | SQUARE (sharp corners) | crimson red (#ff4d6d) |
| `games/triad-hunt/shape-2-1.png` | SQUARE (sharp corners) | cyan (#22d3ee) |
| `games/triad-hunt/shape-2-2.png` | SQUARE (sharp corners) | amber yellow (#fbbf24) |

> 💡 9장의 크기와 위치가 들쭉날쭉하면 카드마다 도형 크기가 달라 보인다. 크기가 다른 것은 다시 생성하거나 여백을 맞춰 자른다.

### 2-8. Trust Fund (1장, 1024×1024 🔲)

> 투자 화면 왼쪽에 **160×160px**로 나오고, 아래에 "공동 기금" 글자가 붙는다.

| 파일 경로 | 프롬프트 |
|---|---|
| `games/trust-fund/vault.png` | `A futuristic transparent glass vault, cylindrical, with a glowing violet core and a pile of violet game chips inside, cyan light rings around the base, slight heroic low angle. Clear readable silhouette at 160 px, fills about 88% of the canvas, no glow spreading outside the object, no shadow. Square, transparent background, no text, no numbers.` |

### 2-9. Blind Card 카드 (2장, 1024×1536 🔲)

> **96×144px**로 나온다. 앞면 가운데에는 **거의 검정 숫자**(10만 빨강)가 올라가고, **뒷면 가운데에는 하늘색 `?`**가 올라간다. 공개될 때 카드가 뒤집히는 애니메이션이 있으므로 앞뒷면의 모양과 크기가 같아야 한다.

| 파일 경로 | 프롬프트 |
|---|---|
| `games/blind-card/card-front.png` | `Front face of a playing card seen perfectly straight-on, rounded corners, full-bleed: the card fills the entire canvas edge to edge. Warm ivory white (#fef3c7 to #fde68a subtle gradient) with a thin gold (#f59e0b) border and tiny cyan geometric ornaments only in the four corners. The large center area (about 70%) is plain and light so a big near-black or red number overlaid by code is perfectly readable. No shadow. Portrait 2:3, transparent background outside the rounded corners, no text, no numbers.` |
| `games/blind-card/card-back.png` | `Back face of the same card, identical shape and size, full-bleed: deep violet (#4c1d95 to #1e1b4b) with a fine cyan line-art border and a symmetric pattern of small stylized closed eyes around the EDGES only. The CENTER (about 50%) is a calm, plain dark violet area, because a large light-cyan question mark is overlaid there by code. No shadow. Portrait 2:3, transparent background outside the rounded corners, no text, no question mark.` |

---

## 3. 넣은 뒤 화면에서 확인할 것

`npm run dev` 또는 `npm start` 실행 → 이미지 저장 → 새로고침 → 아래 화면을 직접 본다.

| 확인 위치 | 볼 것 |
|---|---|
| 게임 중 상단 바(로고 36px) | 로고 글자가 읽히는가. 작으면 위아래 투명 여백을 잘라 낸다 |
| 📖 게임 설명 화면 맨 위 커버 | 핵심 그림이 띠 안에 보이는가. 게임 이름 글자와 겹쳐도 읽히는가. 휴대폰 폭에서도 확인 |
| 팀원 목록(왕관 12px), 점수판(엠블럼 18px) | 실루엣이 뭉개지지 않는가. 팀 이름 글자 색과 엠블럼 색이 같은가 |
| 🎨 색 이름 버튼을 켜고 끈 Triad Hunt 화면 | 단색/줄무늬/점무늬, 원/삼각/사각이 작은 카드(찾은 기록)에서도 구분되는가 |
| 카드와 타일 선택 | 숫자가 잘 읽히는가. 선택 테두리가 카드 윤곽에 딱 붙는가(여백이나 그림자가 없어야 함) |
| Debt Auction 덱, Blind Card 뒷면 | 가운데 숫자와 `?`가 무늬에 묻히지 않는가 |
| 1280×720 / 2560×1080 / 휴대폰 세로 | 배경이 어색하게 잘리지 않는가. 글자가 배경에 묻히지 않는가 |

---

## 4. 전체 체크리스트 (41장)

```
brand/            logo.png, bg-lobby.png, bg-match.png
ui/               crown.png, chip.png, point.png, trophy.png, medal-1.png, medal-2.png, medal-3.png, bot.png
teams/            emblem-1.png … emblem-6.png
games/shadow-bid/     cover.png
games/debt-auction/   cover.png, card-front.png, card-back.png
games/triad-hunt/     cover.png, card-bg-0.png, card-bg-1.png, card-bg-2.png, shape-0-0.png … shape-2-2.png (9장)
games/trust-fund/     cover.png, vault.png
games/blind-card/     cover.png, card-front.png, card-back.png
```

전체 목록의 원본은 `packages/client/src/assets/manifest.json`이다. 이미지를 추가하거나 바꿀 때는 이 문서와 manifest를 함께 수정한다.

### v3에서 바뀐 점 (이전 프롬프트로 이미 만든 이미지가 있다면)
| 이미지 | 이전 | v3 | 다시 만들어야 하나 |
|---|---|---|---|
| 게임 커버 5장 | "아래 3분의 1을 비움" | 화면에서 위아래가 잘리므로 **가운데 띠에 핵심 대상** | **예.** 지금 구도로는 핵심이 잘림 |
| Debt Auction 뒷면 | 가운데 자물쇠 | 가운데에 남은 장수 숫자가 올라가므로 **가운데 비움** | **예** |
| Blind Card 뒷면 | 가운데 감은 눈 | 가운데에 `?`가 올라가므로 **가운데 비움** | **예** |
| 카드와 타일 6장 | 여백 10% | **가득 채움, 그림자 없음** | 여백이 크면 예 |
| 아이콘과 엠블럼 | 여백 10%, 장식 | **90% 채움, 12~18px에서 읽히는 굵은 형태** | 작게 봐서 뭉개지면 예 |
| Triad 배경과 도형 | 둥근 카드, 도형 60% | 배경은 **사각 꽉 채움**, 도형은 **88% 채움** | 도형이 작게 보이면 예 |
| 로고 | 여백 10% | 폭 92%, 36px에서 읽히는 굵은 글자 | 상단 바에서 안 읽히면 예 |
