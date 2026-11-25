# Play Store görselleri: hikâye seti (kalıcı plan)

Karar (2026-11-25): mağaza görselleri **hikâye yönünde** ve **tamamı görsel aracında** üretilir: sahne, karakterler, telefon ve yazılar tek görselde. Her görsel bir **kullanıcı sorunu → Spekvia çözümü** söyler (ASO: arayan kişinin derdini ilk bakışta tanısın). Telefonun içine **gerçek ekran görüntüsü** konur (referans olarak verilir, araç arayüzü yeniden çizmez). Son kontrolü Claude yapar (aşağıdaki kontrol listesi).

Stil referansları: `playstore_promo/store/tr/00-karsilama-mivo-ve-kadro.png` (stil kilidi), `01-bugun-v5-bristol.png` (düzen kilidi).

## Ölçüler
- Telefon ekran görüntüleri: **1080 × 1920 (9:16)**, PNG, 8 adet.
- Öne çıkan grafik: **1024 × 500**.

## Her görselde aynı düzen
1. **Üst %25: başlık bloğu.** Küçük `spekvia` logosu en üstte ortada. Altında 2 satır başlık: 1. satır soru/dert (koyu, orta boy), 2. satır çözüm (çok büyük, kalın, kelimelerden biri sarı fırça şeridin üstünde). Altında bir satır küçük beyaz hap içinde alt yazı.
2. **Orta %60: telefon.** Ortada, hafif sağa dönük modern bir telefon (ince mor kenarlı çerçeve); ekranı **ekteki gerçek ekran görüntüsünün birebir aynısı**.
3. **Kenarlar: karakterler.** 1–3 karakter telefonun iki yanında, kenarlarına taşarak; telefonun ekranını kapatmaz.
4. **Zemin:** Bristol tuğla kemeri üstte çerçeve gibi, sıcak lavanta-şeftali gün batımı; alt kısım lavanta zemin, ince sarı kesikli yol motifi.

## Görsel kimlik
- Karakterler uygulamadaki düz 2D kadro: Maya (mercan kazak, sırt çantası), Leo (yeşil kapüşonlu), Rosa (kırmızı önlük, saç topuz), Tom (sarı tişört, çocuk), Mr Patel (gözlük, hırka, yaşlı), Ana (teal ceket, küt koyu saç). **Mivo:** kıvırcık saç, mor perçem, mor ceket, boynunda sarı kulaklık.
- Başlık yazısı: yuvarlak, çok kalın bir sans-serif (Plus Jakarta Sans ExtraBold benzeri), renk koyu mor-siyah `#1E1442`, beyaz ince kontur; vurgulu kelime sarı fırça şerit `#FFD15C` üstünde.
- Her üretimde referans olarak ekle: `mobile/assets/images/cast/lineup.webp`, `mobile/assets/images/auth/login_hero.webp`, o slaydın ekran görüntüsü, stil için `00-karsilama-mivo-ve-kadro.png`.

## Ortak prompt (her slaydın başına)
```
Vertical 9:16 app store screenshot, 1080x1920, premium and eye-catching. Warm flat 2D animated-film illustration matching the attached character references exactly (same faces, hair, clothes; Mivo = curly hair with a purple streak, purple jacket, yellow headphones around the neck). A red-brick Bristol archway frames the top like a window, warm peach-lavender sunset sky; soft lavender ground with a thin yellow dashed path at the bottom.
Layout: top 25% = headline block, centred: a small "spekvia" logo at the very top, then the two headline lines exactly as written below (very bold rounded sans-serif, dark purple-black #1E1442 with a thin white outline; the highlighted word sits on a yellow brush-stroke band #FFD15C), then the subline in a small white rounded pill. Middle 60% = a modern smartphone, centred, turned very slightly to the right, thin purple frame; its screen shows the attached app screenshot EXACTLY as it is (do not redraw, translate, crop or change any part of the app UI). Characters stand at the left and right edges, overlapping the phone's sides but never covering its screen.
Text must be spelled exactly as given, including Turkish letters (ç, ğ, ı, İ, ö, ş, ü). No other text anywhere.
```

## 8 görsel

### 1 · Kanca (telefonsuz)
- Sorun → çözüm: "Gramer biliyorum ama konuşamıyorum" → konuşarak öğren.
- ASO: İngilizce konuşma, İngilizce öğren, yapay zekâ.
- Ekran görüntüsü: **yok**.
- Yazılar: 1. satır `Gramer biliyor ama` · 2. satır `konuşamıyor musun?` (vurgu: **konuşamıyor**) · alt yazı `Mivo ile konuşarak İngilizce öğren` · altında 5 bayrak (TR, UK, ES, BR, DE).
- Sahne prompt: `No phone in this image. A café terrace with wisteria and string lights; the whole cast at marble tables, Mivo in the centre front waving with a speech bubble that says "Hello!". The five round flags sit in a row under the subline.`

### 2 · Mivo ile sesli konuşma
- Sorun → çözüm: "Pratik yapacak kimsem yok" → Mivo seninle konuşur, hatanı anında söyler.
- ASO: konuşma pratiği, speaking, yapay zekâ ile İngilizce.
- **Çekilecek ekran:** Bugün → sağ alttaki Mivo → "Serbest sohbet" (ya da bir ünitenin Mivo provası). Bir cümleyi bilerek küçük bir hatayla söyle (ör. "I go to cinema yesterday") ve Mivo'nun düzeltme kartı ekrandayken ekran görüntüsü al.
- Yazılar: `Pratik yapacak kimsen yok mu?` · `Mivo seninle konuşur` (vurgu: **konuşur**) · alt yazı `Sesli pratik · hatana anında düzeltme`.
- Sahne prompt: `Inside a lively café. Left: Mivo holding a retro microphone with soft sound waves. Right: Rosa behind the counter, laughing.`

### 3 · Hikâyeyle ders yolu
- Sorun → çözüm: "Nereden başlayacağımı bilmiyorum" → A1'den C2'ye hikâyeli yol.
- ASO: A1'den C2'ye, İngilizce dersleri, başlangıç.
- **Çekilecek ekran:** Bugün sekmesi, en üst: sayaç satırı, ünite bileti ve yolun ilk 2–3 kutusu görünsün (en az biri yıldızlı, biri "Devam" etiketli).
- Yazılar: `Nereden başlayacağını bilmiyor musun?` · `Hikâyeyle başla` (vurgu: **Hikâyeyle**) · alt yazı `A1'den C2'ye adım adım ders yolu`.
- Sahne prompt: `A Bristol train station with a purple train. Left: Maya arriving with a suitcase, Leo greeting her. Right: Mr Patel smiling.`

### 4 · Kısa dersler
- Sorun → çözüm: "Vaktim yok" → günde 10 dakika yeter.
- ASO: günde 10 dakika, kısa ders, kelime, gramer.
- **Çekilecek ekran:** Bir dersin içi: kelime kartlarının resimli olduğu adım (ya da çoktan seçmeli soru), üstteki kısım çizgisi görünsün.
- Yazılar: `Vaktin mi yok?` · `Günde 10 dakika yeter` (vurgu: **10 dakika**) · alt yazı `Kelime · dil bilgisi · pratik tek bölümde`.
- Sahne prompt: `A warm room by a big window. Left: Maya sitting with a postcard and a cup of tea, a small clock nearby. Right: blank floating word cards and little stars.`

### 5 · Gerçek hayat sahneleri
- Sorun → çözüm: "Gerçek hayatta ne diyeceğimi bilemiyorum" → kafe, havalimanı, iş görüşmesi sahneleri.
- ASO: günlük konuşma, seyahat İngilizcesi, iş İngilizcesi.
- **Çekilecek ekran:** Sahneler sekmesi, şehir haritası: birkaç iğne ve bölge çipleri görünsün.
- Yazılar: `Gerçek hayatta ne diyeceğini` · `şimdiden prova et` (vurgu: **prova et**) · alt yazı `Kafe, havalimanı, iş görüşmesi ve dahası`.
- Sahne prompt: `Colourful Bristol streets. Left: Leo on a bicycle. Right: Ana walking with a notebook, a small airplane in the sky.`

### 6 · Kelimeler kalıcı
- Sorun → çözüm: "Kelimeleri hemen unutuyorum" → akıllı tekrar.
- ASO: kelime ezberleme, kelime öğren, tekrar.
- **Çekilecek ekran:** Kelimeler sekmesi: ortada sandık ve renkli halka, altında 4 kutu (sandıkta en az 20–30 kelime olsun ki halka dolu görünsün).
- Yazılar: `Kelimeleri unutuyor musun?` · `Sandığında kalıcı olsun` (vurgu: **kalıcı**) · alt yazı `Akıllı tekrar, tam unutmak üzereyken`.
- Sahne prompt: `A cosy attic. Left: Tom opening a glowing treasure chest, blank word cards flying out. Right: Maya cheering.`

### 7 · Hata defteri
- Sorun → çözüm: "Hata yapmaktan korkuyorum" → hatalar not edilir, birlikte düzeltilir.
- ASO: gramer hataları, İngilizce düzeltme.
- **Çekilecek ekran:** Profil → Hata Defterim: üstteki mor kart ve altında 2–3 hata kartı (biri açılmış, kırmızı/yeşil düzeltme görünür).
- Yazılar: `Hata yapmaktan korkma` · `Her hata bir ders` (vurgu: **ders**) · alt yazı `Mivo hatalarını not eder, birlikte düzeltirsiniz`.
- Sahne prompt: `A warm study with bookshelves. Right: Mr Patel with round glasses writing in a notebook, a cup of tea. Left: Maya leaning in to read.`

### 8 · İlerleme
- Sorun → çözüm: "Motivasyonum hemen düşüyor" → seri, rozet, gelişim.
- ASO: günlük hedef, seri, ilerleme.
- **Çekilecek ekran:** Profil sekmesi en üst (avatar, altın dostluk halkası, 4 sayı) ya da Profil → Gelişimim (bu hafta). Seri en az birkaç gün olsun.
- Yazılar: `Her gün biraz,` · `her gün ileri` (vurgu: **ileri**) · alt yazı `Seri, rozetler ve gelişim takibi`.
- Sahne prompt: `A celebration in the café: confetti, balloons, a small trophy. Left: Ana taking a photo. Right: Tom jumping, Rosa clapping. Mivo high-fiving at the bottom left.`

### Öne çıkan grafik (1024 × 500)
- Yazılar: `spekvia` logosu + `Mivo ile konuşarak İngilizce öğren`.
- Prompt: `Horizontal 1024x500. The cast at the café terrace, Mivo waving on the right third. The left third is calm sky: the "spekvia" logo and the line "Mivo ile konuşarak İngilizce öğren" (bold rounded sans-serif, dark purple-black, one word "konuşarak" on a yellow brush band). No phone.`

## Ekran görüntüsü alma kuralları
- Uygulama dili Türkçe, telefonun bildirimleri temiz, pil dolu görünsün (gerekirse durum çubuğunu ben kırparım).
- Gerçek bir hesapla, birkaç gün kullanılmış hâli (boş ekran olmasın).
- Kayıt: `playstore_promo/shots/tr/02.png` … `08.png` (numara = görsel numarası).
- Bitmiş görseller: `playstore_promo/store/tr/01.png` … `08.png`, `feature.png`.

## Son kontrol (Claude)
1. Ölçü 1080×1920 (feature 1024×500), PNG, 8 MB altı.
2. Yazılar harfi harfine bu dosyadakiyle aynı; Türkçe karakterler doğru; başka yazı yok.
3. Telefonun içi ekteki ekran görüntüsünün aynısı (arayüz uydurma değil, metinler okunur, yanlış/İngilizce yazı yok).
4. Karakterler kadroyla aynı (yüz, saç, kıyafet), Mivo doğru; ellerde/yüzlerde bozukluk yok.
5. Başlık alanı ve telefon ekranı karakterlerle kapanmamış.
6. Seti yan yana koyunca aynı aile gibi duruyor (kemer, renk, yazı tipi, logo yeri).
7. Vaatler gerçek: uygulamada olmayan özellik, sayı ya da "ücretsiz/en iyi" iddiası yok.

## Diğer diller
TR seti onaylanınca EN, ES, PT, DE için yazılar bu dosyaya eklenir; ekran görüntüleri o dilde yeniden alınır, sahneler aynı kalır.
