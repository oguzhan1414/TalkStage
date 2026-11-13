# Sosyal seri: "A Day with Mivo"

Onaylandı 2026-11-13. Instagram/Reels/TikTok için ana seri. Karakterler: `brand/social/` (doodle kadro), promptlar: `docs/sosyal_mivo_promptlari.md`. Üretim: `social/` (Remotion).

## Kurallar
- **Dil:** video tamamen İngilizce (replikler, ekran yazıları, kelime etiketleri). Türkçe yok.
- **Ses:** ilk sürüm sessiz; yalnız ses efektleri. Replikler konuşma balonu ve kelime kelime vurgulanan altyazı olarak görünür. Seslendirmeyi kullanıcı sonradan verir, zamanlama sese yeniden oturtulur.
- **Görseller:** her videonun sahne görsellerini kullanıcı kendi görsel aracında üretir; listeyi ve promptları her video için biz veririz. Hareket, kamera, geçiş, efekt, etiket ve altyazı Remotion'da eklenir.
- **İlk 3 saniye:** her zaman bu videonun sorunu ya da komik anı ve ekranda kısa bir soru. Özet yok.
- **Devamlılık:** köşede saat etiketi ("07:00 · Wake up"). Her video kendi içinde kapanır; son 2 saniyede yeni bir şey açılır ve "Next: 08:00 · Breakfast" yazar. Önceki videoyu izlemeden anlaşılır.
- **Soru:** Mivo her videoda izleyiciye basit bir İngilizce soru sorar ("Write in English! 👇").
- **Kadro:** yalnızca günün içinde doğal olarak karşılaşılınca (kahvaltıda Rosa ve Tom, posta kutusunda Bay Patel, parkta Leo, otobüste Maya, iş yerinde Ana). Her videoda herkes yok.
- **Dünya:** Mivo, Bristol'da Rosa'nın kafesinin üstündeki küçük çatı katı dairesinde yaşar.
- **Uygulama:** reklam gibi değil. Mivo'nun telefonunda arada Spekvia bildirimi; her 3–4 videoda bir kapanış kartında "Practice speaking with Mivo · Spekvia".
- **Seviye:** A1–A2. Kısa cümleler, şimdiki/geniş zaman, her videoda 4–6 yeni kalıp.
- **Format:** 9:16, 20–30 sn.

## Üretim ilkeleri (2026-11-13, video 01 taslağından sonra)
Video 01'in ilk taslağı 8 üretilmiş sabit görselden kuruldu ve durağan, uzun hissettirdi: resim değişiyor ama karakter hiç oynamıyor. Bundan sonra:
- **Karakterler koddan (SVG) çizilir ve gerçekten oynar:** kol kalkar, ağız açılır, fırça ileri geri gider, yürür. Kullanıcının görsel aracı yalnız boş mekânlar (oda, banyo, kafe) için kullanılır; mekân arka plan, karakter ve hareketli eşyalar SVG.
- **Önce ses:** kullanıcı seslendirmeyi ElevenLabs'te üretir; kelime zamanları ses dosyasından Whisper ile çıkarılır. Her animasyon anı bir kelimeye bağlanır (elle saniye yazılmaz), hareket kelimeden 0–3 kare önce başlar. Ses gelene kadar taslak okuma hızıyla kurulur.
- **Ölçü:** saniyede ~2 kelime; konuşma videonun %60–75'i, gerisi nefes. Fazla kelime yerine kısaltılır, ses hızlandırılmaz.
- **Sakinlik:** her an ekranda tek fikir; söylenmeyen şey ekranda olmaz. Kamera en az ~0,7 sn yumuşak süzülür; sahneler bir nesne üzerinden bağlanır (saat → ayna gibi), hazır sayfa geçişleri yok. Önemli anda 1–2 sn durmak serbest (3 sn'yi geçmez). Daha çok hareket iyileştirmez, kalabalıklaştırır.
- **Yazı az:** büyük yazı yalnız ilk soruda ve sondaki soruda; etiket işini bitirince gider. Altyazı en az ~50 px, güvenli alanda (y ≈ 230–1560).
- **Önce tek sahne:** yeni bir çizim dili ya da karakter hareketi önce kısa bir sahneyle (3 kare) onaylatılır, sonra video tamamlanır.
- **Kontrol:** render sonrası kare panosu (`ffmpeg -vf "fps=48/SÜRE,scale=240:-2,tile=8x6"`): ilk/son kare dolu mu, yazı kırpılıyor ya da bir şeyin üstüne biniyor mu, sessiz izlenince anlaşılıyor mu. Ses ve görüntü uyumunu yalnız kullanıcı dinleyerek kontrol edebilir.
- **Lisans notu:** Remotion bireyler ve en çok 3 çalışanlı şirketler için ücretsiz; ekip büyürse şirket lisansı gerekir.

## Gün 1

| # | Saat | Konu | Kalıplar | İlk 3 sn | Soru | Açık kalan |
|---|---|---|---|---|---|---|
| 1 | 07:00 | Wake up | wake up, get up, yawn, wash my hands, brush my teeth, I look tired | Çalan alarm, yastığa gömülü Mivo: "What do you say first in the morning?" | What time do you wake up? | Telefon titrer: Rosa "Breakfast? ☕" |
| 2 | 07:30 | Get dressed | put on, take off, Where is my…?, It's under/on/in | Tek çorapla zıplayan Mivo: "Where is my sock?!" | What do you wear today? | Kapıda kedi, ağzında çorap |
| 3 | 08:00 | Breakfast at Rosa's | Can I have…?, please, How much is it?, Here you are | Mivo kafeye dalar, Tom önünü keser: "Password?" | What do you eat for breakfast? | Tezgâhta adı yazmayan bir kartpostal |
| 4 | 09:00 | Rainy street | It's raining, umbrella, Turn left/right, Excuse me | Su birikintisine basan Mivo, ıslak çorap | What's the weather like today? | Otobüs durağında kayıp gibi bakan Maya |
| 5 | 12:30 | Supermarket | some/any, a bottle of, How many…?, I need… | Boş buzdolabı, yankı yapan "Hello?" | What's on your shopping list? | Kasada kart çalışmıyor |
| 6 | 17:00 | Park with Leo | I like / I love / I don't like, play the guitar, Can you…? | Leo'nun sahte gitar solosu, kuşlar kaçar | What do you like doing after work? | Leo: "Party tonight?" |
| 7 | 19:00 | Cooking dinner | cut, boil, It smells…, too much / not enough | Mutfaktan duman, duman alarmı | Can you cook? What? | Kapı çalar: misafir |
| 8 | 22:30 | Bedtime | go to bed, set the alarm, Good night, I'm sleepy | Mivo yorgun, telefonda 2% şarj | What time do you go to bed? | Alarm 07:00'ye kurulur. "Day 2: tomorrow" |

## Kelime yan serisi (günden bağımsız)
1. **What's in Mivo's fridge?** Eşyalar teker teker çıkar (milk, eggs, cheese, butter, tomatoes, juice, yogurt, lemon). Sonda: "Which one is missing?"
2. **Mivo's bathroom shelf:** toothbrush, toothpaste, soap, towel, shampoo, comb, mirror, hairdryer.
3. **What's in Mivo's bag?** phone, keys, wallet, headphones, charger, notebook, pen, water bottle.

## Bölümler
Her bölümün senaryosu, görsel listesi, promptları ve durumu kendi klasöründe: `social/series/a-day-with-mivo/video-NN/` (durum tablosu: `README.md`). Bu dosya serinin kurallarını tutar.
