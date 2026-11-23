# Konuş · şehir haritası görselleri

Konuş sekmesinin ana ekranı bir şehir haritası: sahneler haritadaki yerlerde duruyor, her aşama ayrı bir mahalle.
Bu dosya 3 mahalle görseli için. Uygulama görsellerin üstüne kendi iğnelerini (sahne resmi, ad, yıldızlar)
koyuyor; o yüzden **görselde yazı, iğne, etiket olmayacak**, yalnızca yerler.

## Hepsi için ortak kurallar

- **Boyut:** 1170 × 2532 px (telefon ekranı oranı, dikey). WebP ya da PNG.
- **Bakış:** Hafif izometrik, yukarıdan, sade düz 2D çizim. Kelime Odaları'ndaki küçük oda çizimleriyle aynı aile:
  yumuşak gölgeler, yuvarlak köşeler, temiz şekiller, doku yok.
- **Renk:** Açık, pastel ve sıcak: krem zemin (#EEF1E8 civarı), yeşil parklar, açık mavi su, beyaz yollar,
  binalarda şeftali / nane / lavanta / açık sarı tonlar. Uygulamanın gri-beyaz arayüzüyle uyumlu, çok doygun değil.
- **Yazı yok:** Tabela, harf, sayı, logo yok (uygulama 5 dilde, yazıyı biz koyuyoruz).
- **İnsan yok ya da çok küçük:** Sahnelerin karakterlerini biz gösteriyoruz.
- **Boş bırakılacak alanlar:**
  - **Üst %14:** Sade (gökyüzü, ağaç tepeleri ya da düz zemin); başlık ve düğmeler orada duruyor.
  - **Alt %24:** Sade (park, su, çimen); "Bugünün konuşması" kartı ve alt menü orada duruyor.
- **Yerlerin konumu:** Aşağıdaki listedeki her yer, verilen konumda (ekran genişliğinin ve yüksekliğinin yüzdesi
  olarak) **tek bir belirgin bina ya da mekân** olmalı. İğne o noktanın tam üstüne konacak. Her yerin çevresinde
  biraz boşluk olsun, binalar birbirine yapışmasın.

## 1 · Şehir Merkezi (Başlangıç aşaması, A1)

Bristol'un canlı merkezi: kırmızı tuğla binalar, dar sokaklar, küçük bir meydan, bir tren istasyonu.

| Yer | Sahne | Konum (x %, y %) | Nasıl görünsün |
| :-- | :-- | :-- | :-- |
| Kafe | Kafede tanışma ve kahve | 22, 26 | Tenteli küçük köşe kafe, önünde iki masa |
| Apartman | Yeni komşuyla tanışma | 72, 22 | 3-4 katlı, renkli kapılı sıra evler |
| Kavşak ve metro girişi | Sokakta adres sorma | 50, 38 | Yaya geçitli kavşak, yer altı girişi |
| Süpermarket | Süpermarket ve kasa | 80, 44 | Geniş vitrinli market, önünde alışveriş arabaları |
| Burgerci | Fast-food sipariş | 24, 50 | Parlak renkli küçük fast-food dükkânı |
| Otel | Otelde check-in | 62, 60 | Saçaklı girişli, 4-5 katlı otel |
| Tren istasyonu | Tren bileti alma | 20, 68 | Saatli, cam çatılı küçük istasyon |
| Havalimanı otobüsü / terminal | Havalimanında check-in | 82, 72 | Uçak siluetli küçük terminal binası, önünde otobüs |

## 2 · Liman (Orta aşaması, A2)

Nehir kıyısında liman mahallesi: rıhtım, tekneler, restoranlar, dükkânlar, küçük bir klinik.

| Yer | Sahne | Konum (x %, y %) | Nasıl görünsün |
| :-- | :-- | :-- | :-- |
| İtalyan restoranı | Restoranda akşam yemeği | 24, 24 | Rıhtıma bakan, dış masalı restoran |
| Taksi durağı | Taksi yolculuğu | 56, 20 | Birkaç siyah taksinin beklediği durak |
| Butik | Butikte kıyafet alışverişi | 80, 30 | Vitrininde kıyafetler olan şık dükkân |
| Spor salonu | Spor salonunda antrenman | 28, 44 | Büyük camlı modern spor salonu |
| Klinik | Doktor muayenesi | 70, 46 | Beyaz, yeşil haçsız sade sağlık binası |
| Ofis | İş yerinde kahve molası | 46, 58 | Cam cepheli, alt katı kafeli ofis binası |
| Araç kiralama | Araba kiralama | 18, 68 | Önünde 2-3 araba park etmiş küçük ofis |
| Seyahat acentesi | İstanbul şehir turu | 80, 66 | Vitrininde dünya haritası / küre olan dükkân |

## 3 · Üniversite ve İş Bölgesi (İleri aşaması, B1 ve üstü)

Yeşil kampüs, yüksek ofis kuleleri, bir bit pazarı meydanı ve teraslı binalar.

| Yer | Sahne | Konum (x %, y %) | Nasıl görünsün |
| :-- | :-- | :-- | :-- |
| Bit pazarı | Bit pazarında pazarlık | 24, 26 | Tenteli tezgâhların olduğu açık meydan |
| Teras bar | Teras barda tanışma | 72, 22 | Çatısında ışıklı teras olan bina |
| Telefon dükkânı | SIM kart alma | 46, 42 | Küçük, modern elektronik dükkânı |
| Kiralık daire | Daire görme | 22, 60 | Balkonlu yeni apartman |
| İş kulesi | İş mülakatı | 72, 58 | Cam cepheli yüksek ofis kulesi |

## Kilitli mahalle görünümü

Ayrıca görsel gerekmiyor: kilitli mahalleyi uygulama aynı görselin üstüne yarı saydam bir "sis" koyarak gösteriyor.

## Teslim

Dosya adları: `map_merkez.webp`, `map_liman.webp`, `map_universite.webp`. Hazır olunca bana ver, `mobile/assets/images/map/`
altına koyup iğneleri bu konumlara yerleştiririm. Konumlar biraz kayarsa sorun değil, iğneleri görsele göre ayarlarım.
