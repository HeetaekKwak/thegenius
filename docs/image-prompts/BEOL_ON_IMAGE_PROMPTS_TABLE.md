# BEOL:ON 테이블 연출용 추가 이미지 (2장)

게임 화면을 "테이블형 애니메이션"으로 바꾸면서 2장이 새로 필요하다 (흑백전 타일 뒷면은 블록을 코드로 그리게 되어 삭제). 기존 53장은 그대로 쓴다.
생성한 이미지는 표의 **파일 경로 그대로** `packages/client/public/assets/` 아래에 저장한다. 저장하고 새로고침하면 바로 반영된다.
아직 없는 이미지는 게임이 CSS로 그린 대체 그래픽(검은 펠트 타원 + 금테, 칩 아이콘 더미, 금테 물음표 카드)을 보여 주므로 급하지 않다.

```
저장 예:  packages/client/public/assets/table/felt.png
확인:     npm run assets:check   ← 전체 56장
```

---

## 0. 사용 방법

1. GPT 새 대화 첫 메시지에 `BEOL_ON_IMAGE_PROMPTS.md`의 **[1. 공통 스타일 프롬프트]**를 붙여 넣는다.
2. 아래 프롬프트를 하나씩 붙여 넣는다.
3. **글자, 숫자, 그림자, 바깥 광채 없이** 만든다. 숫자와 칩 수는 게임 코드가 위에 그린다.

---

## 1. 이미지 목록

| 파일 경로 | 비율 | 투명 | 화면에서 쓰이는 곳 |
|---|---|---|---|
| `table/felt.png` | 1536×1024 | 🔲 | 모든 게임의 가운데 테이블 상판. 약 600×400px로 늘려 그림. 둘레에 팀 좌석 명패가 놓이고, 가운데에 카드·칩·금고가 올라감 |
| `table/chip-pile.png` | 1024×1024 | 🔲 | 테이블 가운데 팟(쌓인 칩) 52~64px, 이긴 팀 쪽으로 날아가는 칩 더미 |

---

## 2. 프롬프트

**table/felt.png**
```
Top-down view of an oval game table top for a luxury black & champagne-gold strategy club: deep charcoal-black felt surface (#121a17 to #0b100e, very subtle warm-green undertone) with a soft lighter area in the center, framed by a polished champagne-gold rim (#d9ad62 with #fff0b9 highlights) and a thin dark-brass inner line, simple art-deco corner flourishes on the rim only. The oval fills the ENTIRE canvas edge to edge (full-bleed, touching all four sides), perfectly symmetric. The felt surface itself must be calm and plain — cards, chips and text will be placed on top by code. Seen exactly from above, no perspective, no objects, no cards, no chips, no text, no shadow outside the oval. Landscape 3:2, transparent background outside the oval.
```

**table/chip-pile.png**
```
Game UI illustration: a small neat pile of 6–8 game chips stacked in two or three short towers, deep violet chips (#7c3aed) with cyan edge notches (#22d3ee) and a few champagne-gold chips mixed in, seen from a slight high angle. Bold simple shapes that still read at 52 px. No numbers, no symbols, no text, no drop shadow, no glow halo. Centered, filling about 85% of the canvas. Square 1:1, transparent background.
```

---

## 3. 넣은 뒤 확인

- 각 게임 화면 가운데 테이블: 상판 테두리가 잘리지 않고, 좌석 명패와 카드가 상판 위에서 잘 읽히는가
- 흑백전: 팀이 타일을 내면 **뒷면**이 좌석에서 테이블로 날아오고, 공개 때 뒤집혀 검정/흰 타일이 나오는가. 뒷면만 보고 색을 알 수 없는가
- 내 카드만 몰라 / 빚 떠넘기기: 가운데 칩 더미가 52px에서도 칩으로 보이는가
- `npm run assets:check` → 56/56
