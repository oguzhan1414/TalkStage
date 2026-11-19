# Zeynep · İngilizce günlüğü (study vlog serisi)

Onaylandı 2026-11-18. Örnek: `social/influencer-tr/final/zeynep-gun-01.mp4`, şablon: `social/src/influencer-tr/ZeynepGun.tsx` (her bölüm tek bir `Episode` nesnesi).

## Klasörler (yalnızca Zeynep; ana kanal `social/out/`, yabancı influencer `social/influencer-en/`)
- `kayitlar/gun-NN/` ham günlük kayıtlar (git dışı)
- `referans/` beğenilen örnek videolar (git dışı)
- `cikti/` ham render'lar, `cikti/denemeler/` reddedilen ilk denemeler (git dışı)
- `final/` paylaşılacak videolar, ses -14 LUFS (git dışı)
- Remotion medyası: `social/public/influencer-tr/`; kod: `social/src/influencer-tr/`
- Render: `npm run zeynep:render`, ses: `npm run zeynep:master`

## Fikir
Zeynep (22, üniversite öğrencisi, bej kapüşonlu, dağınık topuz) her akşam dağınık odasında Spekvia ile İngilizce çalışıyor. Seri, uygulamanın A1→C2 yolunu gün gün izliyor: "gün 1 · A1", "gün 2"… Uygulama kayıtları, defterdeki kelimeler ve süreler **gerçek**: her gün gerçekten çalışan kişi kaydı alıyor. AI yalnızca odanın ambiyansını ve Zeynep'in kısa anlarını taşıyor.

## Kurallar v2 (2026-11-19, kullanıcı onayladı)
1. **Mekân her zaman Zeynep'in odası.** Odanın hazır kare/klip arşivi (`public/influencer-tr/lib/`: defter a/b/c, duvar çizelgesi görsel+klip, masada telefon, yağmurlu pencere görsel+klip, üstten masa) dönüşümlü kullanılır; aynı kare arka arkaya iki bölümde olmaz.
2. **Zeynep bölüm başına en çok 2 kez görünür** (açılış + kapanış), geniş/orta açı, **yakın plan yüz yok** (gün 1'deki gülümseme yakın planı yapay durdu, çıkarıldı).
3. **Kıyafet 3 günde bir değişir, saç/detay her gün değişir** (topuz, kapüşon kafada saçlar yanlardan, at kuyruğu, açık…). Gün 1–2: bej kapüşonlu (masa). Gün 3: gri oversize sweatshirt, saç açık + kahve mandal toka, hafif makyaj, gece 01:35 yatakta (kullanıcı 2026-11-19: kıyafet değişsin, biraz makyaj, açılar ve çalışma yeri her gün farklı: masa / yatak / pencere kenarı / yer minderi…). Gardırop: gri eşofman üstü, beyaz oversize tişört + hırka, lacivert pijama, bordo sweatshirt, siyah kazak. Zeynep klipleri o gün üretilir (~14 kredi), aynı odanın karesinden başlar.
4. **Uygulama kısmı 5–7 kesit;** görünümler dönüşümlü: tam ekran kayıt (yavaş, hafif elde yaklaşma), detaya zoom, eğik kart. Kaydı fotoğraftaki telefona perspektifle oturtmak YOK (gün 2'de sahte durdu, kullanıcı reddetti). Etiketler washi bant üstünde, anlattığı şeyin yanında; ekranda el çizimi daire / dalgalı çizgi / ✓ / yıldız. Gerçek hatalar saklanmaz, sempatik not düşülür ("the'yi unuttum :)").
5. **Defter dolar:** dünün kelimeleri sol sayfada silik; ~5 günde yeni sayfa.
6. **Her bölümde duvar çizelgesine bir çarpı** + "N/30": çarpıyı Zeynep'in eli (sadece el + o günün kıyafetinin kolu) çizer. Flow klibi (~7 kredi), ilk kare = bir önceki günün çizelge klibinin son karesi (`first_frame` = önceki `gunNN-cizelge.mp4`), böylece eski çarpılar aynı kalır. Çarpıyı sonradan çizimle eklemek yok.
7. **Her 7. gün hafta özeti.**
8. **20–30 sn, müzik yok** (TikTok'ta eklenir). Bildirim perdesi, hata/tekrar ekranları, satın alma ekranı ve gün sayısıyla çelişen seri kartı kullanılmaz.
9. **Açıklama metnini ben yazarım**, sonunda yorum sorusu.

Teknik not: telefonun ekran kaydı değişken kare hızlı (VFR) olabiliyor; Remotion'a giden kopya `ffmpeg -vf fps=30 -c:v libx264 -crf 18` ile sabit 30 fps'e çevrilir (gün 2'de gerekti).

## Süreklilik (2026-11-19, gün 3 sonrası)
- **Oda haritası:** `public/influencer-tr/lib/oda-harita.jpeg`. Tek başlıklı yatak sol duvarda (üstünde ışık zinciri), yanında beyaz komodin + lamba, arka duvarda pencere + kalorifer, sağda masa, sağ duvarda yapışkan notlar + çizelge, yerde halı + gri minder. Zeynep'in her yeni görseli bunu referans alır.
- **Eşya listesi:** ince belli çay bardağı + kırmızı tabak, beyaz kablolu kulaklık, gümüş laptop, kahve mandal toka, bej yorgan, siyah tükenmez kalem.
- **Bölüm başına tek kamera:** kapanış klibi açılış klibinin son karesinden devam eder (`chain_previous`).
- **Defter:** aynı defter (c) sayfa çevirerek devam eder; dünün kelimeleri sol sayfada silik.

## Uygulama kısmı stilleri (her bölümde 2–3 tanesi)
A fosforlu kalem (`highlight` işareti + donmuş kare) · B "sen bilir misin? 👇" duraklaması · C 2×2 ızgara · D süre/hata sayacı · E yapışkan not (`sticky`). Gün 4: A + B + E.

## Tarz kuralları
- 9:16, 20–30 sn. Uygulama kısmı günün gerçek kaydından 5–8 kesit (bazıları x2–x8 hızlandırılmış, her biri el yazısı etiketli); bildirim perdesi, hata ekranları ve satın alma ekranı kullanılmaz. Sert kesmeler; flaş, geçiş efekti, reklam kartı yok.
- Yazılar küçük harf, el yazısı (Caveat), beyaz + yumuşak gölge; açık zeminde pembe + koyu kontur. Kendi kendini çizen karalama oklar, minik yıldız/kalp.
- Sabit mekân: gece, masa lambası, ışık zinciri, toplanmamış yatak, çay bardağı, defter, kablolu kulaklık.
- Sıcak, hafif grenli telefon görünümü (şablondaki `Grade`).
- Uygulama kaydı bulanık masanın üstünde hafif eğik bir ekran olarak.
- Ses: oda sesi + kayıttaki Mivo sesi + tik sesleri. Müzik yok; yüklerken TikTok'ta trend/lo-fi ses eklenir.
- Uydurma başarı iddiası yok ("3 haftada akıcı oldum" gibi). Günlükte ne oldu, o.
- Açıklama: TikTok/Instagram'da "AI tarafından oluşturuldu" anahtarı, uygulama gösterilen bölümlerde "marka içeriği"; bio'da "AI karakter".

## Bölüm iskeleti (20–30 sn)
| Süre | Çekim | Kaynak |
|---|---|---|
| 0–2,5 | Oda, masaya oturuyor + "gün N · ingilizce" + seviye | AI klip (kütüphane) |
| 2,5–4 | Üstten masa + saat | AI görsel |
| 4–11 | Günün dersi (Mivo konuşma / gramer / ipucu) + "bugün: …" etiketi | **Gerçek ekran kaydı** |
| 11–13 | Telefona gülümseme / kulaklık | AI klip |
| 13–16 | Defter: günün kelimeleri (Zeynep'in AI defteri, kelimeler gerçek); sol sayfada önceki günlerin kelimeleri silik, defter günden güne dolar | AI görsel + el yazısı |
| 16–20 | Esneme / lamba + liste tiklenir + "N dakika" | AI klip |

## Günlük teslim (her gün klasöre)
`social/influencer-tr/kayitlar/gun-NN/` içine:
1. `ders.mp4` — günün ekran kaydı: Bugün ekranından başlayıp bölümler ve kelime kaydetme bitene kadar kesmeden; medya sesi açık (Mivo duyulsun), Rahatsız Etmeyin açık (bildirim görünmesin).
Not dosyası gerekmez: kelimeler, seviye/bölüm, saat (dosya zamanı) ve süre kayıttan okunur. İsteğe bağlı: gerçek çalışma süresi farklıysa ya da etiket yapılacak küçük bir an varsa kullanıcı bunu mesajla yazar.

Defter ve oda çekilmez: tutarlılık için ikisi de Zeynep'in AI dünyasından gelir (2026-11-18 kararı). Ben: kayıttan en iyi 6–7 sn'yi seçerim, kütüphaneden oda kliplerini dönüşümlü koyarım, kelimeleri deftere yazarım, listeyi ekleyip `influencer-tr/final/zeynep-gun-NN.mp4` çıkarırım.

## AI klip kütüphanesi (tek seferlik)
Hazır: masaya oturma, telefona gülümseme, esneme (gun01-*), üstten masa, boş defter. Eklenecek (~7 kredi/klip): lambayı açma, lambayı kapatma, kulaklık takma, pencereden bakma, çay doldurma/yudum, yatağa uzanıp telefona bakma, sabah/akşam ışık farkı.
