# Sosyal medya Mivo'su: görsel promptları

Uygulamadaki Mivo değişmez. Bu sade "doodle" Mivo yalnızca Instagram/Reels hikâye dizisi içindir. Görsel araçta üretilen sonuç **tasarım referansıdır**; onaylanınca karakter Remotion'da parça parça SVG olarak (göz, kaş, ağız, kollar, bacaklar ayrı) yeniden çizilip canlandırılır.

Sıra: önce Prompt 1. Beğenilen sonuç Prompt 2 ve 3'te referans görsel olarak eklenir. Araç referans görsel kabul ediyorsa Prompt 1'e de uygulamadaki Mivo (`landing/public/assets/mivo/wave.webp`) kimlik referansı olarak eklenir.

## Prompt 1: ana tasarım

```
Original cartoon character design for a social media comic series, simplified "doodle" style. A friendly teenage language buddy named Mivo, gender-neutral.

Style: flat 2D, thick uniform dark navy ink outline (#1B1647) around every shape, flat colours with no gradients, no texture, no 3D, at most one flat shadow tone. Very simple shapes, readable at small phone size. Big round head (about 40% of total height), small bean-shaped body, thin simple arms and legs drawn as soft lines, small hands with four fingers.

Face: minimal. Two small solid dark oval eyes with a tiny white highlight, short expressive eyebrows, small simple nose line, a confident friendly half-smile with a hint of mischief. Warm medium-brown skin (#C98B5E).

Identity details that must stay: a big cloud of dark brown curly hair (#4A2E1F) drawn as a few chunky curls, with ONE bold indigo-blue streak (#5546F5) sweeping over the forehead; yellow headphones (#FFCB3D) with dark ear cups resting around the neck; a short indigo bomber jacket (#4F46E5) forming the bean body, cream t-shirt (#FFF1D6) visible in the opening; dark grey trousers (#3A3F4B); small navy sneakers with white soles.

Pose: standing front view, full body, relaxed, one hand on hip, the other giving a small wave. Soft flat grey ground shadow ellipse under the feet.

Background: plain flat cream (#FFF7E6), nothing else. Centered, full body visible with margin around it. No text, no logo, no frame, no watermark.

Must be an original design, not resembling any existing cartoon or meme character.
```

## Prompt 2: dönüş ve ifade sayfası (Prompt 1'in sonucu referans olarak eklenir)

```
Character model sheet of the exact same character from the reference image, same simplified doodle style, same thick navy ink outline, same colours, same proportions. Plain flat cream background (#FFF7E6), no text, no labels.

Top row, full body, evenly spaced, same height: front view, three-quarter view, side profile view, back view (indigo hair streak visible from behind).

Bottom row, head and shoulders, evenly spaced: 1) happy smile, 2) laughing with eyes closed, 3) surprised with open round mouth and raised eyebrows, 4) thinking with one finger on chin and eyes looking up, 5) listening with one hand cupped behind the ear, 6) explaining with an open palm held out and a raised eyebrow.

Keep every detail consistent across all views: curly hair cloud with one indigo streak, yellow headphones around the neck, indigo bomber jacket, cream t-shirt.
```

## Prompt 3: ağız şekilleri ve eller (konuşma animasyonu için, Prompt 1'in sonucu referans olarak eklenir)

```
Animation reference sheet for the same character from the reference image, same doodle style and navy ink outline, plain flat cream background (#FFF7E6), no text, no labels, every item separated with generous empty space.

Row 1: the character's face only (no hair change), front view, showing 8 mouth shapes for lip sync: closed smile, closed neutral (M/B/P), slightly open (small talk), wide open (A), wide smile with teeth (E/I), round O, small round U, lower lip under top teeth (F/V).

Row 2: 6 hand poses drawn alone, same size, same skin tone and outline: open palm, pointing finger, thumbs up, waving hand, fist, hand cupped as if holding a phone.

Row 3: 4 eyebrow and eye combinations on the same face: normal, both brows raised, one brow raised, eyes half closed (unimpressed).
```

## Onaylanan Mivo (2026-11-13)

`brand/social/mivo/`: `mivo-doodle-main.png` (ana tasarım), `mivo-doodle-sheet.png` (dönüş + ifadeler), `mivo-doodle-mouths-hands.png` (8 ağız, 6 el, kaş/göz). Bütün diğer karakterler bu stile bağlanır.

## Kadro

Her karakter için: `mivo-doodle-main.png` stil referansı olarak eklenir, aşağıdaki prompt kullanılır. Beğenilen sonuç ardından Prompt 2 (dönüş + ifade sayfası) ile referans verilerek genişletilir. Ağız/el sayfası (Prompt 3) her karakter için gerekmez; Mivo'nun ağız şekilleri her karakterin rengine uyarlanır. Kimlikler uygulamadaki kadrodan (`mobile/assets/images/cast/`) alındı. Sonuçlar `brand/social/<karakter>/` altına kaydedilir.

Ortak stil bloğu her promptun başında aynıdır:

```
Original cartoon character for the same social media comic series as the attached reference character. Match the reference style exactly: flat 2D doodle, the same thick uniform dark navy ink outline (#1B1647), flat colours, no gradients, no texture, no 3D, the same simple face (small solid dark dot eyes, short line eyebrows, the same small hooked nose line, a simple line mouth, soft pink cheek blush), the same big-head proportions and simple hands. Plain flat cream background (#FFF7E6), soft flat grey ground shadow, full body, front view, centered with margin, no text, no logo, no watermark. Original design, not resembling any existing cartoon character. This is a DIFFERENT character from the reference, only the style is shared.
```

### Maya
```
[ortak stil bloğu]
Character: Maya, a curious, friendly teenage girl, slightly nervous but brave. Same height as the reference character. Warm light-brown skin (#C98B5E). Messy shoulder-length dark brown hair (#4A2E1F) with a side-swept fringe and a few loose strands sticking out. Coral sweater (#F2795B), blue jeans rolled at the ankle (#5B7FB5), coral sneakers with white soles, a dark plum backpack (#4B2E4F) with both straps over the shoulders. Pose: one hand holding a backpack strap, the other giving a small shy wave, gentle smile.
```

### Leo
```
[ortak stil bloğu]
Character: Leo, a laid-back young man around twenty, tall and lanky, clearly the tallest of the cast (about 1.3 times the reference character's height, head the same size, longer body and legs). Light skin (#F0C9A8). Messy spiky dark brown hair (#3B2A20) with a tuft on top. Sleepy half-closed eyes (eyelids drawn as a line over the dot eyes) and a relaxed lopsided smirk. Green hoodie (#3FAF6B) with white drawstrings, charcoal trousers (#3A3F4B), green sneakers with white soles. Pose: both hands in the hoodie pocket, slight lean, chill.
```

### Rosa
```
[ortak stil bloğu]
Character: Rosa, a warm, loud, cheerful woman in her forties, short and round (about the reference character's height, wider body). Medium tan skin (#C68656). Dark brown-black hair (#2B1A1A) in a big round top bun with a red hair tie, two small loose strands by the ears. Big open laugh with eyes squeezed shut into happy arcs. Dark maroon top with tiny white dots (#5A1F2B), a long red apron (#E2383F) over it, dark trousers, red flat shoes. Pose: both hands on hips, laughing.
```

### Tom
```
[ortak stil bloğu]
Character: Tom, an energetic little boy about eight years old, the smallest of the cast (about 0.65 times the reference character's height, head relatively bigger). Light skin (#F2CDB0) with rosy cheeks. Spiky light-brown hair (#7A4A2A) with a big spike on top. Huge open-mouth grin. Yellow t-shirt (#FFCB3D), denim shorts (#5B7FB5), yellow sneakers with white soles, a small plaster on one knee. Pose: mid-jump, arms out, full of energy.
```

### Mr Patel
```
[ortak stil bloğu]
Character: Mr Patel, a kind, wise elderly man around seventy, slightly shorter than the reference character with a gentle stoop. Warm brown skin (#A8693F). Bald on top with white-grey hair (#D9D6D0) on the sides, bushy white eyebrows, big round dark glasses (#1B1647 frames) with the dot eyes visible inside, one smile wrinkle line. Indigo-violet cardigan (#5B4BC4) buttoned over a light lavender shirt (#E3E0F7) with collar, dark navy trousers (#2E3350), brown shoes. Pose: holding an old postcard in both hands in front of the chest, warm smile.
```

### Ana
```
[ortak stil bloğu]
Character: Ana, a calm, confident young professional woman around twenty-eight, slightly taller than the reference character. Light skin (#F3D2BE). Sleek straight black-teal bob haircut (#123A4A) with a side part, ending at the jaw. Calm confident smile, eyebrows slightly arched. Teal blazer (#1E9AA8) over a white top, dark slim trousers (#2E3350), teal ankle boots. Pose: holding a spiral notebook and a pen against the chest, standing straight.
```

### Kadro dizilişi (hepsi bitince, tüm karakterlerin ana tasarımları referans olarak eklenir)
```
Group line-up of the seven characters from the reference images, exactly as designed, same doodle style and navy outline, standing side by side on one flat ground line with soft grey shadows, correct relative heights: Tom (smallest), Rosa, Mr Patel, Maya, Mivo, Ana, Leo (tallest). Left to right: Maya, Leo, Rosa, Tom, Mivo in the middle, Mr Patel, Ana. Each in their own natural pose. Plain flat cream background (#FFF7E6), no text, no labels.
```
