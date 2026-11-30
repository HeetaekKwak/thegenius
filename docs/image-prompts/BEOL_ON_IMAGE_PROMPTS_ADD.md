# BEOL:ON 추가 이미지 생성 프롬프트 (v4 게임풍 UI용, 12장)

v4에서 화면을 "캐주얼 모바일 게임 로비" 스타일로 바꾸면서 **베프핑 표정 10장 + 연출용 2장**이 추가로 필요하다.
기존 41장(`BEOL_ON_IMAGE_PROMPTS.md`)은 그대로 쓴다. 이 문서의 12장만 새로 만들면 된다.

생성한 이미지는 표의 **파일 경로 그대로** `packages/client/public/assets/` 아래에 저장한다. 저장하고 새로고침하면 바로 반영된다.
아직 없는 이미지 자리에는 게임이 대체 그래픽(🦦 이모지 + 표정 배지, CSS 빛줄기)을 보여 주므로, 한 장씩 넣어도 된다.

```
저장 예:  packages/client/public/assets/mascot/cheer.png
확인:     npm run assets:check   ← 빠진 파일 목록 (전체 53장)
```

---

## 0. 꼭 지킬 것

- **글자, 숫자, 말풍선을 이미지에 넣지 않는다.** 대사 말풍선은 게임이 코드로 그린다.
- **배경은 투명(PNG)**, 그림자와 바깥 광채도 넣지 않는다.
- **10장 모두 같은 캐릭터, 같은 크기, 같은 위치**로 만든다. 표정이 바뀌어도 캐릭터가 화면에서 튀지 않아야 한다.
  - 캐릭터가 캔버스 높이의 약 **88%**를 차지하고 가로 가운데, 발끝이 아래쪽 6% 지점.
  - **상반신 + 손이 보이는 구도**(허리 위). 손동작이 표정을 설명한다.
- 화면에서는 **84px(게임 중 왼쪽 아래)부터 200px(홈 화면)**으로 보인다. 84px에서도 표정이 읽히도록 **눈, 입, 손동작을 크고 단순하게** 그린다.
- 캐릭터는 어두운 배경(#0b0f1a~#111827) 위에 놓인다. 밝은 테두리광(rim light)을 살짝 넣어 배경과 분리한다.

---

## 1. 공통 스타일 프롬프트 (새 대화 첫 메시지로 붙여 넣기)

```
You are the character artist for "BEOL:ON", an original online team strategy party game (black & champagne-gold strategy club theme).
All images in this conversation show the SAME original mascot, "BEFPING":
- a rounded, chubby brown otter (warm brown #8a5a36 fur), cream-colored cheeks and muzzle (#f3e2c7), small black button eyes with a white highlight, short rounded ears, a tiny dark nose
- wearing a soft grey hoodie (#9ca3af) with the hood down
- friendly, expressive, cute — premium mobile-game mascot quality, semi-flat 3D, soft warm studio lighting, subtle champagne-gold rim light (#d9ad62) so it separates from a near-black background
Rules for every image:
- waist-up framing, character centered, occupying about 88% of the canvas height, same scale and position in every image
- big, simple, readable facial expressions and hand gestures (must read at 84 px)
- transparent background PNG (real alpha), no drop shadow, no glow halo spreading outward, no floor, no frame
- ABSOLUTELY NO text, letters, numbers, speech bubbles or symbols that look like text
- 100% original: do not resemble any existing character, brand, mascot or real person
Reply "ready" and wait for my requests.
```

---

## 2. 베프핑 표정 (10장, 모두 1024×1024 🔲 투명)

> 각 프롬프트 앞에 "Same BEFPING mascot, same framing and scale as before."가 붙어 있다. 같은 대화 안에서 순서대로 요청한다.

| 파일 경로 | 쓰이는 곳 | 프롬프트 |
|---|---|---|
| `mascot/idle.png` | 홈 화면(200px), 로비에서 팀을 고르기 전 | `Same BEFPING mascot, same framing and scale as before. Default friendly pose: big warm smile, one paw raised waving hello, the other paw relaxed. Square 1:1, transparent background.` |
| `mascot/guide.png` | 📖 게임 설명 화면 (게임 한 줄 설명을 말해 줌) | `Same BEFPING mascot, same framing and scale as before. Explaining pose: confident smile, one paw raised with index finger pointing up like a teacher giving a tip, the other paw holding a small blank card. Square 1:1, transparent background.` |
| `mascot/think.png` | 게임 중 다른 팀을 기다릴 때 | `Same BEFPING mascot, same framing and scale as before. Thinking pose: eyes looking up and to the side, slight pout, one paw on the chin, the other arm folded. Square 1:1, transparent background.` |
| `mascot/turn.png` | 게임 중 우리 팀이 결정할 차례 | `Same BEFPING mascot, same framing and scale as before. "Your turn!" pose: excited wide eyes, open smile, leaning slightly forward and pointing straight at the viewer with one paw. Square 1:1, transparent background.` |
| `mascot/cheer.png` | 우리 팀이 이겼을 때, 결과 상위권 | `Same BEFPING mascot, same framing and scale as before. Cheering pose: eyes closed in happy arcs, very big open smile, both paws raised in fists above the head in celebration. Square 1:1, transparent background.` |
| `mascot/sad.png` | 우리 팀이 졌을 때, 결과 하위권 | `Same BEFPING mascot, same framing and scale as before. Disappointed but cute pose: droopy eyes, small wobbly frown, one small tear drop at the corner of an eye, shoulders slumped, paws clasped in front. Not too gloomy — still friendly. Square 1:1, transparent background.` |
| `mascot/surprise.png` | 남은 시간 5초 이하 | `Same BEFPING mascot, same framing and scale as before. Surprised pose: eyes wide open, mouth in a small round "O", both paws on the cheeks, ears perked up, a couple of tiny sweat drops near the head. Square 1:1, transparent background.` |
| `mascot/ready.png` | 연습이 끝나고 본게임 직전 | `Same BEFPING mascot, same framing and scale as before. Determined "let's go" pose: confident grin, eyebrows set, one paw making a fist pump at chest height, the other paw on the hip, hood strings fluttering slightly. Square 1:1, transparent background.` |
| `mascot/celebrate.png` | 최종 우승 화면 (우리 팀 우승) | `Same BEFPING mascot, same framing and scale as before. Champion pose: ecstatic joyful face with sparkling eyes, holding a small golden trophy cup (no text, no numbers on it) high with both paws, a few tiny gold sparkles close around the trophy only. Square 1:1, transparent background.` |
| `mascot/wait.png` | 로비에서 팀을 고른 뒤 시작을 기다릴 때 | `Same BEFPING mascot, same framing and scale as before. Relaxed waiting pose: calm content smile with half-closed eyes, holding a small warm mug with both paws, slight steam above the mug. Square 1:1, transparent background.` |

> 💡 10장을 다 만든 뒤 나란히 놓고 **크기와 머리 위치가 같은지** 확인한다. 다르면 다시 생성하거나 캔버스 여백을 맞춰 자른다. 게임에서 표정이 바뀔 때 캐릭터가 커졌다 작아지면 어색하다.

---

## 3. 연출용 이미지 (2장)

| 파일 경로 | 비율 | 쓰이는 곳 | 프롬프트 |
|---|---|---|---|
| `fx/rays.png` | 1024×1024 🔲 | 최종 우승 트로피 뒤에서 천천히 회전하는 빛줄기 (340px) | `Radial light burst for a game victory screen: 16 soft tapered rays of warm champagne-gold light (#fff0b9 to #d9ad62) radiating from the exact center, rays fading to fully transparent toward the edges, a soft bright glow in the center. Perfectly rotationally symmetric so it can spin. No objects, no text. Square 1:1, transparent background.` |
| `ui/podium.png` | 1536×1024 🔲 | (예비) 최종 시상대 배경. 지금은 코드로 그린 시상대를 쓰고, 이 이미지는 다음 개선 때 사용 | `A three-step winners' podium seen straight-on: center block tallest, left block medium, right block lowest, made of polished black marble with champagne-gold trim and art-deco edges. The front faces of the blocks are plain and EMPTY (numbers will be drawn by code). No trophies, no characters, no text. Landscape 3:2, transparent background.` |

---

## 4. (참고) 배경음악 BGM 파일 — GPT로는 만들 수 없음

효과음은 코드로 합성해서 이미 나온다(버튼, 정답/오답, 카운트다운, 순위 발표, 우승). BGM은 **mp3 파일을 아래 경로에 넣으면** 자동으로 재생된다. 기본값은 꺼짐이고, 각자 상단의 **🎵 BGM** 버튼으로 켠다.

| 파일 경로 | 쓰이는 화면 | 분위기 |
|---|---|---|
| `audio/bgm-lobby.mp3` | 홈, 로비 | 밝고 여유로운 라운지 재즈, 루프 1~2분 |
| `audio/bgm-game.mp3` | 설명, 연습, 본게임 | 긴장감 있지만 시끄럽지 않은 미니멀 비트, 루프 |
| `audio/bgm-result.mp3` | 결과, 최종 우승 | 경쾌하고 축하하는 분위기, 짧은 루프 |

- 구하는 방법: 저작권 걱정이 없는 무료 음원 사이트(예: YouTube 오디오 보관함), 또는 음악 생성 AI로 만든 음원. **사내 행사라도 라이선스가 허용하는 음원만** 쓴다.
- 파일 크기는 곡당 3MB 이하를 권장한다(같은 와이파이로 여러 명이 동시에 받음).

---

## 5. 체크리스트 (추가 12장)

```
mascot/   idle.png, guide.png, think.png, turn.png, cheer.png, sad.png, surprise.png, ready.png, celebrate.png, wait.png
fx/       rays.png
ui/       podium.png
(선택) audio/  bgm-lobby.mp3, bgm-game.mp3, bgm-result.mp3
```
