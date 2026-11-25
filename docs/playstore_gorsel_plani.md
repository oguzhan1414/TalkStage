# Play Store görselleri: hikâye seti (kalıcı plan)

Karar (2026-11-25): mağaza görselleri **hikâye yönünde**. Bristol, kadro ve Mivo, sıcak lavanta ışık. Referanslar: `playstore_promo/store/tr/00-karsilama-mivo-ve-kadro.png` (stil kilidi) ve `01-bugun-v5-bristol.png` (düzen kilidi).

## Üç katman (değişmez kural)
1. **Sahne (yapay zekâ, yazısız, telefonsuz):** her görsel için bir arka plan resmi. 5 dilde ortak.
2. **Telefon (gerçek ekran görüntüsü):** uygulamanın o dildeki gerçek ekranı, telefon çerçevesinde, ortada. Uydurma arayüz yok (Play kuralı: ekran görüntüleri gerçek deneyimi göstermeli).
3. **Başlık (kodla, her dil):** logo + iki satır başlık, vurgulanan kısım sarı fırça şeridin üstünde.

Uygulama değişirse sadece 2. katman yenilenir.

## Ölçüler
- Telefon ekran görüntüleri: **1080 × 1920 (9:16)**, PNG, 8 adet.
- Öne çıkan grafik: **1024 × 500**, yazı ve telefon yok, sadece sahne + logo (Play üstüne kendi düğmelerini koyar).
- Sahnelerde güvenli alanlar: üst %28 başlığa (sakin gökyüzü / kemer), orta %55 telefona (arkası sade, telefonun kenarlarından karakterler taşabilir), alt %10 sakin.

## Görsel kimlik (her sahnede aynı)
- Bristol tuğla kemeri üstte çerçeve gibi; sıcak gün batımı, lavanta-şeftali gökyüzü; alta doğru lavanta zemin (sarı kesikli yol çizgisi gibi küçük motifler).
- Karakterler: uygulamadaki düz 2D kadro (Maya mercan kazak, Leo yeşil kapüşonlu, Rosa kırmızı önlük, Tom sarı tişört, Mr Patel indigo/kahve hırka ve gözlük, Ana teal ceket) ve **Mivo: kıvırcık saç, mor perçem, mor ceket, boynunda sarı kulaklık**. Referans olarak her üretimde `mobile/assets/images/cast/lineup.webp` ve `mobile/assets/images/auth/login_hero.webp` eklenir.
- Başlık yazı tipi: Plus Jakarta Sans ExtraBold, koyu mor-siyah (#1E1442), vurgulu kısım sarı fırça (#FFD15C) üstünde.

## Hikâye akışı (8 görsel)
| # | Başlık (TR) | Gerçek ekran | Sahne |
|---|---|---|---|
| 1 | Mivo ile **konuşarak** İngilizce öğren | yok (kadro + 5 bayrak) | Kafenin önünde tüm kadro, Mivo ortada el sallıyor ("Hello!") |
| 2 | İngilizceye **hikâyeyle** başla | Bugün (bilet + yol) | Bristol tren garı, Maya bavulla geliyor, Leo karşılıyor |
| 3 | Her bölüm **5 dakika** | Ders içi (kelime kartları / soru) | Maya pencere kenarında kartpostal okuyor, kelime kartları havada |
| 4 | Mivo seni **dinler**, hatanı söyler | Mivo ile sesli oda | Mivo mikrofonla, ses dalgaları, kafe içi, Rosa arkada |
| 5 | Şehri gez, **her yerde konuş** | Sahneler haritası | Bristol sokakları, iğneler, Leo bisikletle |
| 6 | Kelimelerin **sandığında** birikir | Kelimeler (sandık + halka) | Tom parlayan bir sandığı açıyor, kelime kartları uçuyor |
| 7 | **Hatalarından** öğren | Hata Defterim | Mr Patel gözlükle defter tutuyor, sıcak oda |
| 8 | Her gün biraz, **her gün ileri** | Profil / Gelişimim (seri, rozet) | Tüm kadro kutlama, konfeti, Ana fotoğraf çekiyor |

Öne çıkan grafik: 1. görselin geniş hâli (kadro + Mivo, logo), yazısız.

## Diller
TR, EN, ES, PT, DE. Sahneler ortak; başlıklar ve ekran görüntüleri her dilde ayrı (40 görsel kodla üretilir). Başlık çevirileri `docs/magaza_metinleri.md` ile aynı tonla yazılır.

## Üretim sırası
1. 8 sahneyi + öne çıkan grafiği üret (prompts aşağıda), `playstore_promo/scenes/` altına `01.png`…`08.png`, `feature.png`.
2. Telefonda her dil için 7 ekran görüntüsü al (2–8 numaralı satırlar), `playstore_promo/shots/<dil>/02.png`…`08.png`.
3. Birleştirici betik (yazılacak) sahne + ekran + başlığı birleştirip `playstore_promo/store/<dil>/` altına yazar.

## Sahne promptları
Ortak stil (her promptun başına):
```
Vertical 9:16 illustration, 1080x1920, for a mobile app store screenshot background. Warm flat 2D animated-film style matching the attached character references exactly (same faces, hair, clothes). A red-brick Bristol archway frames the top of the image like a window; warm sunset sky in peach and lavender. The top 28% is calm (sky and arch only, no characters, no objects) because a headline goes there. The centre 55% must stay simple and soft behind where a phone will be placed in the middle (about 60% of the width); characters stand at the left and right edges and may overlap the phone's sides. The ground at the bottom is soft lavender with a subtle yellow dashed path. No text, no letters, no logos, no phone, no UI.
```
1. `Scene: a cosy café terrace with wisteria and string lights; the whole cast gathered at marble tables, Mivo in the centre front waving with a small blank speech bubble. (Here the centre can be full: this image has no phone.)`
2. `Scene: Bristol Temple Meads-style train station with a purple train; left: Maya arriving with a suitcase and Leo greeting her; right: Rosa smiling and Mr Patel looking on.`
3. `Scene: a warm room by a big window; left: Maya sitting with a postcard and a notebook; floating blank word cards and small stars around; right: Leo with a mug.`
4. `Scene: inside a lively café; left: Mivo holding a retro microphone with soft sound waves; right: Rosa behind the counter laughing.`
5. `Scene: colourful Bristol streets from above-angle, little map pins on buildings (café, airport, market); left: Leo on a bicycle; right: Ana walking with a notebook.`
6. `Scene: a cosy attic; left: Tom opening a glowing treasure chest with blank word cards flying out; right: Maya cheering.`
7. `Scene: a warm study with bookshelves; right: Mr Patel with round glasses writing in a notebook, a cup of tea; left: Maya leaning in to read.`
8. `Scene: a celebration in the café: confetti, balloons, a small trophy; left: Ana taking a photo; right: Tom jumping and Rosa clapping; Mivo high-fiving at the bottom left.`

Öne çıkan grafik: `Horizontal 1024x500 version of scene 1: the cast at the café terrace, Mivo waving on the right third, calm space on the left third for the logo. No text.`
