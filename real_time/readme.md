rt_jitter.exe
Bu uygulama, gerçek zamanlı jitter trasesi çizerek biofeedback ses terapisine imkan verir. Düşük değerler sesin kaliteli, yüksek değerler bozuk olduğunu gösterir. Kullanıcı uygulamayı kullanarak ses çıkarma davranışı ile çıkan sesin kalitesi arasındaki ilişkiyi öğrenir, tekrarlayan çalışmalarla kaliteli ses çıkarma davranışı alışkanlığa dönüştürülür.
Uygulamanın çalışması için bilgisayara bir mikrofon bağlanmalı ve default olarak seçilmelidir.
Ayarlar:
	•	F0 Min: Analize dahil edilmesi istenen en küçük temel frekans değeri
	•	F0 Max: Analize dahil edilmesi istenen en küçük temel frekans değeri
	•	Update ms: Ölçüm tekrarlama aralığı
	•	Süre (s): Grafik penceresinde görünen trase uzunluğu
	•	dB Eşiği: Uygulama başlatıldıktan sonra bu değerin mikrofon hassasiyetine göre değiştirilmesi gerekir. Düşük değer hassasiyeti artırır ama parazite neden olur, yüksek değer ise mikrofondan gelen sinyalin algılanmasını zorlaştırır.
	•	Jitter Y Max: Y eksenindeki maksimum değer
	•	Pencere: Ölçüm yapılan segmentin uzunluğu

Ayarlar değiştirilip uygula dendiğinde aynı klasöre config.json adlı bir dosya oluşur. Default ayarlar bu dosya üzerinde de yapılabilir.