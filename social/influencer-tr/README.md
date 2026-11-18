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
