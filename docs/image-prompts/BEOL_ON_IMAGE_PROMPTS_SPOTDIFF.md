# BEOL:ON 달라진 그림 찾기 이미지 프롬프트 (23장)

새 게임 **달라진 그림 찾기**에 필요한 이미지다. 문제 11개(연습 1 + 본게임 10라운드) × 그림 2장(처음 그림 A, 달라진 그림 B) + 커버 1장 = **23장**.
생성한 이미지는 표의 **파일 경로 그대로** `packages/client/public/assets/` 아래에 저장한다.
아직 없는 문제는 게임이 코드로 그린 도형 그림으로 대신 진행하므로, 일부만 넣어도 된다.

```
저장 예:  packages/client/public/assets/games/spot-diff/r01-a.png  (처음 그림)
          packages/client/public/assets/games/spot-diff/r01-b.png  (달라진 그림)
확인:     npm run assets:check
```

> `BEOL_ON_IMAGE_PROMPTS_TABLE.md`의 테이블 이미지 3장과 함께 넘겨주면 한 번에 적용한다.

---

## 0. 가장 중요한 규칙: B는 반드시 A를 "편집"해서 만든다

1. **A(처음 그림)를 먼저 생성**한다.
2. **B는 새로 생성하지 말고**, 방금 만든 A 이미지를 첨부(또는 같은 대화에서 이어서)한 뒤 아래 **B 편집 프롬프트**로 "이 부분만 바꿔 줘"라고 요청한다.
3. B를 받으면 A와 나란히 놓고 **표에 적힌 곳만 바뀌었는지** 확인한다. 다른 곳(사람 자세, 배경 무늬, 색감, 구도)이 함께 바뀌었으면 다시 요청한다.
   - 의도하지 않은 차이가 있으면 참가자가 "여기도 달라요!" 하고 눌러도 정답이 아니어서 혼란이 생긴다.
4. A와 B는 **같은 크기(1536×1024 가로)**여야 한다.
5. 이미지를 넣으면 개발 쪽에서 두 그림을 **픽셀 단위로 비교해 정답 위치를 자동으로 다시 맞추고**, 의도하지 않은 차이가 있으면 알려 준다. 그래서 위치가 표의 설명과 조금 달라도 괜찮다.

### 화면에서 보이는 방식
- 게임 화면 가운데에 가로 약 650~900px로 크게 나온다. 참가자가 마우스로 **달라진 곳을 클릭**한다.
- 바뀌는 물건은 **그림 높이의 10% 이상 크기**로, 한눈에 구분되는 크기여야 한다. 너무 작은 차이(작은 점, 가는 선)는 피한다.
- 바뀌는 물건끼리는 서로 **떨어져** 있어야 한다(같은 곳에 두 개 몰리지 않게).

---

## 1. 공통 스타일 프롬프트 (새 대화 첫 메시지로 붙여 넣기)

```
You are the illustrator for "BEOL:ON", an original team-building party game. In this conversation you will draw "spot the difference" puzzle scenes.
Style for every scene:
- Bright, cheerful, clean cartoon illustration (flat shading with soft highlights), like a high-quality children's picture book or casual mobile game. Warm, friendly, not dark.
- Many clearly separated, medium-to-large objects with bold outlines and distinct, saturated colors, so small changes are fair to find.
- When the original mascot BEFPING appears: a rounded, chubby brown otter (#8a5a36 fur), cream cheeks and muzzle, black button eyes, short rounded ears, grey hoodie, friendly face.
- Landscape 3:2 (1536x1024), full scene to all edges (not transparent), no frame, no border.
- ABSOLUTELY NO text, letters, numbers, logos, signs with writing, or watermarks anywhere in the image.
- 100% original; no real brands, no real people, no existing characters.
When I later ask you to EDIT an image, keep EVERYTHING pixel-identical (composition, camera, every object, colors, lighting, line style) except the exact changes I list.
Reply "ready".
```

---

## 2. 커버 (1장)

| 파일 경로 | 비율 | 프롬프트 |
|---|---|---|
| `games/spot-diff/cover.png` | 1536×1024 | `Key art for a memory spot-the-difference game, BEOL:ON black & champagne-gold strategy club style: two identical framed cartoon pictures side by side on a dark charcoal wall, a large champagne-gold magnifying glass hovering over the right picture with a soft glow, small sparkles. IMPORTANT COMPOSITION: keep the frames and magnifying glass inside the horizontal middle band (35%–65% of the height) and within the central half of the width; the rest is calm dark background. No text, no numbers. Landscape 3:2.` |

---

## 3. 문제 (11개 × 2장)

각 문제마다 **① A 생성 → ② A를 첨부하고 B 편집** 순서로 진행한다.

### 연습 문제 · 베프핑의 방  (`p0`, 달라진 곳 3개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/p0-a.png` |
| B 달라진 그림 | `games/spot-diff/p0-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A warm, detailed cartoon bedroom of BEFPING, a cute chubby brown otter mascot in a grey hoodie hugging a yellow star pillow on a plaid bed in the center. A round wooden wall clock on the upper-left wall. A desk on the right with a desk lamp that has a YELLOW lampshade. A round cream rug on the wooden floor in the lower middle. Bookshelf with plants on the left, window with curtains at the top right. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 3 changes: (1) Remove the round wall clock on the upper-left wall completely (show plain wall there). (2) Change the desk lamp's lampshade on the right from yellow to bright blue. (3) Add one small red-and-white ball lying on the round rug in the lower middle. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 왼쪽 위 (가로 30%, 세로 17%) | 사라짐 | 벽시계가 사라졌어요 |
| 2 | 오른쪽 위 (가로 87%, 세로 29%) | 색 바뀜 | 스탠드 갓이 노랑 → 파랑 |
| 3 | 가운데 아래 (가로 62%, 세로 88%) | 새로 생김 | 러그 위에 공이 생겼어요 |

### 라운드 1 · 사무실 책상  (`r01`, 달라진 곳 3개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r01-a.png` |
| B 달라진 그림 | `games/spot-diff/r01-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. Front view of a tidy, colorful office desk. In the center a computer monitor with a YELLOW sticky note stuck to its upper-right corner. A keyboard and mouse in front. A coffee mug with a heart pattern on the lower right of the desk. A small potted green plant (leaves only, no flowers) on the upper right. A pen holder with pencils on the left, a desk calendar (no readable text) on the far left. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 3 changes: (1) Change the sticky note on the monitor from yellow to pink. (2) Remove the coffee mug on the lower right of the desk (show plain desk surface). (3) Add one small red flower blooming on the potted plant at the upper right. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 가운데 위 (가로 56%, 세로 23%) | 색 바뀜 | 포스트잇이 노랑 → 분홍 |
| 2 | 오른쪽 아래 (가로 79%, 세로 74%) | 사라짐 | 커피 머그가 사라졌어요 |
| 3 | 오른쪽 위 (가로 85%, 세로 32%) | 새로 생김 | 화분에 빨간 꽃이 피었어요 |

### 라운드 2 · 카페 카운터  (`r02`, 달라진 곳 3개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r02-a.png` |
| B 달라진 그림 | `games/spot-diff/r02-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A warm cartoon cafe counter. Three round pendant lamps hang from the ceiling across the top. In the middle, BEFPING the brown otter mascot works as a barista wearing a GREEN apron over a grey hoodie. A glass pastry display on the right shows a plate with a CROISSANT in the center shelf. A coffee machine on the left, cups stacked on a shelf behind. No readable text anywhere. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 3 changes: (1) Remove the left-most of the three pendant lamps hanging from the ceiling (only two lamps remain). (2) Replace the croissant on the plate in the pastry display with a pink-frosted donut. (3) Change the otter barista's apron from green to red. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 왼쪽 위 (가로 15%, 세로 9%) | 사라짐 | 천장 조명 하나가 사라졌어요 |
| 2 | 오른쪽 중간 (가로 80%, 세로 52%) | 모양 바뀜 | 크루아상 → 도넛 |
| 3 | 가운데 중간 (가로 49%, 세로 57%) | 색 바뀜 | 앞치마가 초록 → 빨강 |

### 라운드 3 · 공원 피크닉  (`r03`, 달라진 곳 3개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r03-a.png` |
| B 달라진 그림 | `games/spot-diff/r03-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A sunny park picnic scene. A RED diamond-shaped kite flies in the blue sky at the upper left. A checkered picnic blanket on the grass with a wicker picnic basket whose lid is OPEN in the lower middle-right. A big tree on the right with a small blue bird sitting on a branch. Fluffy clouds, distant hills, a few flowers in the grass. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 3 changes: (1) Change the kite in the sky from red to purple. (2) Make the picnic basket's lid CLOSED instead of open. (3) Remove the small blue bird from the tree branch on the right. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 왼쪽 위 (가로 23%, 세로 18%) | 색 바뀜 | 연이 빨강 → 보라 |
| 2 | 가운데 아래 (가로 54%, 세로 69%) | 모양 바뀜 | 바구니 뚜껑이 닫혔어요 |
| 3 | 오른쪽 위 (가로 92%, 세로 33%) | 사라짐 | 나뭇가지의 새가 사라졌어요 |

### 라운드 4 · 주방  (`r04`, 달라진 곳 4개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r04-a.png` |
| B 달라진 그림 | `games/spot-diff/r04-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A bright cartoon kitchen. A stove on the left with a cooking pot that has a LID with a round knob. A fruit bowl on the counter in the lower middle-right holding three RED apples. A window at the upper right with YELLOW curtains. A white refrigerator on the far right with a plain door (no magnets). Hanging utensils on the wall, tiles on the backsplash. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 4 changes: (1) Remove the lid from the cooking pot on the stove (the pot is open). (2) Replace ONE of the three red apples in the fruit bowl with a yellow banana. (3) Change the window curtains from yellow to green. (4) Add one small star-shaped orange magnet on the refrigerator door. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 왼쪽 중간 (가로 19%, 세로 45%) | 사라짐 | 냄비 뚜껑이 사라졌어요 |
| 2 | 오른쪽 중간 (가로 65%, 세로 50%) | 모양 바뀜 | 사과 하나 → 바나나 |
| 3 | 오른쪽 위 (가로 71%, 세로 21%) | 색 바뀜 | 커튼이 노랑 → 초록 |
| 4 | 오른쪽 중간 (가로 92%, 세로 58%) | 새로 생김 | 냉장고에 자석이 붙었어요 |

### 라운드 5 · 해변  (`r05`, 달라진 곳 4개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r05-a.png` |
| B 달라진 그림 | `games/spot-diff/r05-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A sunny cartoon beach. A small white sailboat on the horizon at the upper right. A beach umbrella with RED-and-white stripes on the left. A sandcastle in the middle with a small triangular FLAG on top. Smooth sand in the foreground (lower right is empty sand). Gentle waves, a beach towel, a bucket and spade. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 4 changes: (1) Remove the white sailboat on the horizon (show plain sea). (2) Change the beach umbrella stripes from red-and-white to blue-and-white. (3) Add one small red crab on the sand in the lower right. (4) Replace the triangular flag on top of the sandcastle with a yellow star. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 오른쪽 위 (가로 76%, 세로 26%) | 사라짐 | 돛단배가 사라졌어요 |
| 2 | 왼쪽 위 (가로 24%, 세로 34%) | 색 바뀜 | 파라솔 줄무늬가 빨강 → 파랑 |
| 3 | 오른쪽 아래 (가로 85%, 세로 89%) | 새로 생김 | 모래 위에 게가 생겼어요 |
| 4 | 가운데 중간 (가로 55%, 세로 55%) | 모양 바뀜 | 모래성 깃발 → 별 |

### 라운드 6 · 도서관  (`r06`, 달라진 곳 4개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r06-a.png` |
| B 달라진 그림 | `games/spot-diff/r06-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A cozy cartoon library. Tall bookshelves along the back. A framed painting of a crescent MOON on the wall at the top center. A reading table on the left with a desk GLOBE. A stack of books on the table in the middle-right, the top book is RED. A comfy empty armchair on the right with a floor lamp beside it. No readable text on book spines. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 4 changes: (1) Remove the desk globe from the reading table on the left. (2) Change the top book of the book stack from red to green. (3) Change the painting on the wall from a crescent moon to a bright sun. (4) Add a small sleeping orange cat curled up on the armchair on the right. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 왼쪽 중간 (가로 22%, 세로 56%) | 사라짐 | 지구본이 사라졌어요 |
| 2 | 가운데 중간 (가로 51%, 세로 59%) | 색 바뀜 | 맨 위 책이 빨강 → 초록 |
| 3 | 가운데 위 (가로 49%, 세로 20%) | 모양 바뀜 | 그림 속 달 → 해 |
| 4 | 오른쪽 아래 (가로 83%, 세로 73%) | 새로 생김 | 의자에 고양이가 생겼어요 |

### 라운드 7 · 캠핑장의 밤  (`r07`, 달라진 곳 4개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r07-a.png` |
| B 달라진 그림 | `games/spot-diff/r07-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A cartoon campsite at night under a starry sky. A big FULL moon at the upper right. An ORANGE tent in the middle-left. A glowing lantern hanging from a tree branch on the far left. A campfire in the lower middle with logs around it (nobody holding anything). Pine trees, fireflies, a small river in the background. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 4 changes: (1) Remove the full moon completely from the night sky (only stars remain). (2) Change the tent color from orange to green. (3) Remove the lantern hanging from the tree branch on the far left. (4) Add a stick with a toasted marshmallow leaning over the campfire. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 오른쪽 위 (가로 83%, 세로 16%) | 사라짐 | 보름달이 사라졌어요 |
| 2 | 가운데 중간 (가로 46%, 세로 59%) | 색 바뀜 | 텐트가 주황 → 초록 |
| 3 | 왼쪽 위 (가로 11%, 세로 36%) | 사라짐 | 나무의 랜턴이 사라졌어요 |
| 4 | 오른쪽 아래 (가로 70%, 세로 74%) | 새로 생김 | 모닥불에 마시멜로가 생겼어요 |

### 라운드 8 · 회의실  (`r08`, 달라진 곳 5개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r08-a.png` |
| B 달라진 그림 | `games/spot-diff/r08-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A modern cartoon meeting room. A whiteboard on the back wall at the top center showing a simple bar chart with four bars (no text or numbers). A row of three ceiling lights at the very top, all ON. A long meeting table with a SILVER laptop on the left side and a clear water bottle on the right side. An empty corner on the far right by the window. Chairs around the table. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 5 changes: (1) Make the third bar of the bar chart on the whiteboard clearly taller. (2) Change the laptop on the left of the table from silver to black. (3) Remove the water bottle on the right side of the table. (4) Add a tall potted plant in the empty corner on the far right. (5) Turn OFF the middle ceiling light (make it dark grey, not glowing). No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 가운데 위 (가로 52%, 세로 29%) | 모양 바뀜 | 막대그래프 막대 하나가 길어졌어요 |
| 2 | 왼쪽 아래 (가로 31%, 세로 70%) | 색 바뀜 | 노트북이 은색 → 검정 |
| 3 | 오른쪽 아래 (가로 72%, 세로 69%) | 사라짐 | 물병이 사라졌어요 |
| 4 | 오른쪽 중간 (가로 93%, 세로 52%) | 새로 생김 | 구석에 화분이 생겼어요 |
| 5 | 가운데 위 (가로 50%, 세로 8%) | 색 바뀜 | 천장 조명 하나가 꺼졌어요 |

### 라운드 9 · 생일 파티  (`r09`, 달라진 곳 5개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r09-a.png` |
| B 달라진 그림 | `games/spot-diff/r09-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A cheerful cartoon birthday party. A bunch of FIVE colorful balloons at the upper left. A string of triangular bunting flags across the top. In the center a birthday cake with THREE lit candles on a table. BEFPING the brown otter mascot on the right wearing a BLUE cone party hat. A wrapped gift box with a YELLOW ribbon on the lower right. Confetti, streamers. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 5 changes: (1) Remove one balloon from the bunch at the upper left (four balloons remain). (2) Add one more lit candle on the cake (four candles in total). (3) Change the otter's party hat from blue to red. (4) Change the gift box ribbon from yellow to purple. (5) Change ONE triangular bunting flag near the middle into a round circle shape. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 왼쪽 중간 (가로 11%, 세로 40%) | 사라짐 | 풍선 하나가 사라졌어요 |
| 2 | 가운데 중간 (가로 56%, 세로 50%) | 새로 생김 | 초가 3개 → 4개 |
| 3 | 오른쪽 위 (가로 77%, 세로 30%) | 색 바뀜 | 고깔모자가 파랑 → 빨강 |
| 4 | 오른쪽 아래 (가로 87%, 세로 78%) | 색 바뀜 | 선물 리본이 노랑 → 보라 |
| 5 | 가운데 위 (가로 45%, 세로 13%) | 모양 바뀜 | 가랜드 깃발 하나가 동그라미로 |

### 라운드 10 · 야시장 거리  (`r10`, 달라진 곳 5개)

| 그림 | 파일 경로 |
|---|---|
| A 처음 그림 | `games/spot-diff/r10-a.png` |
| B 달라진 그림 | `games/spot-diff/r10-b.png` |

**① A 생성 프롬프트**
```
Spot-the-difference ORIGINAL scene. A lively cartoon night market street. A string of paper lanterns across the top, all RED. A food stall on the left with skewers grilling on a counter. Rooftops on the upper right (empty roof). In the middle, BEFPING the brown otter mascot holding a PINK cotton candy. A stall awning on the right with vertical STRIPES. Warm lights, crowds as simple silhouettes, no readable text or signs. Make every object listed clearly visible and well separated. Landscape 3:2 (1536x1024), no text.
```
**② B 편집 프롬프트** (A 이미지를 첨부하고 요청)
```
Edit the attached image. Keep EVERYTHING else exactly the same (composition, every other object, colors, lighting, style, size). Make ONLY these 5 changes: (1) Change ONE of the red paper lanterns (left of center) to green. (2) Remove the grilling skewers from the food stall counter on the left. (3) Add a small black cat sitting on the rooftop at the upper right. (4) Change the otter's cotton candy from pink to light blue. (5) Change the stall awning pattern on the right from stripes to polka dots. No other changes at all. Same size 1536x1024, no text.
```

| # | 바뀌는 곳 (대략 위치) | 종류 | 게임 화면 정답 설명 |
|---|---|---|---|
| 1 | 왼쪽 위 (가로 25%, 세로 22%) | 색 바뀜 | 등불 하나가 빨강 → 초록 |
| 2 | 왼쪽 중간 (가로 17%, 세로 56%) | 사라짐 | 꼬치가 사라졌어요 |
| 3 | 오른쪽 위 (가로 85%, 세로 11%) | 새로 생김 | 지붕 위에 고양이가 생겼어요 |
| 4 | 오른쪽 중간 (가로 63%, 세로 48%) | 색 바뀜 | 솜사탕이 분홍 → 하늘색 |
| 5 | 오른쪽 중간 (가로 84%, 세로 39%) | 모양 바뀜 | 차양 줄무늬 → 물방울무늬 |

---

## 4. 체크리스트 (23장)

```
games/spot-diff/cover.png
games/spot-diff/p0-a.png  p0-b.png      (연습)
games/spot-diff/r01-a.png  r01-b.png   (사무실 책상)
games/spot-diff/r02-a.png  r02-b.png   (카페 카운터)
games/spot-diff/r03-a.png  r03-b.png   (공원 피크닉)
games/spot-diff/r04-a.png  r04-b.png   (주방)
games/spot-diff/r05-a.png  r05-b.png   (해변)
games/spot-diff/r06-a.png  r06-b.png   (도서관)
games/spot-diff/r07-a.png  r07-b.png   (캠핑장의 밤)
games/spot-diff/r08-a.png  r08-b.png   (회의실)
games/spot-diff/r09-a.png  r09-b.png   (생일 파티)
games/spot-diff/r10-a.png  r10-b.png   (야시장 거리)
```

넣은 뒤 개발 쪽에서 할 일: 두 그림 픽셀 비교로 정답 위치 보정 → 의도하지 않은 차이 보고 → 실제 화면에서 클릭 테스트.
