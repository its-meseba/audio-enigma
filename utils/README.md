# Audio Enigma - Çalıştırma Kılavuzu

Bu klasör, Audio Enigma uygulamasını çalıştırmak için gerekli araçları içerir.

## 🚀 Hızlı Başlangıç

### Opsiyon 1: Yerel Geliştirme Ortamı

```bash
# Uygulamayı başlat
./utils/run.sh
```

### Opsiyon 2: Docker ile Çalıştırma

```bash
# Docker ile başlat
./utils/run-docker.sh
```

## 📋 Gereksinimler

### Yerel Geliştirme için:
- **Python 3.8+**
- **Node.js 18+**
- **npm**
- **Mikrofon erişimi**

### Docker için:
- **Docker**
- **Docker Compose**

## 🛠️ Detaylı Kurulum

### 1. Yerel Kurulum

```bash
# 1. Proje klasörüne git
cd audio-enigma

# 2. Python sanal ortamı oluştur
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
# venv\Scripts\activate     # Windows

# 3. Python bağımlılıklarını yükle
cd real_time/python
pip install -r requirements_api.txt

# 4. Node.js bağımlılıklarını yükle
cd ../..
npm install

# 5. Uygulamayı başlat
./utils/run.sh
```

### 2. Docker Kurulumu

```bash
# 1. Proje klasörüne git
cd audio-enigma

# 2. Docker ile başlat
./utils/run-docker.sh
```

## 📊 Servisler

| Servis | Port | URL | Açıklama |
|--------|------|-----|----------|
| FastAPI Backend | 4001 | http://localhost:4001 | API sunucusu |
| Next.js Frontend | 3000 | http://localhost:3000 | Web arayüzü |
| API Dokümantasyonu | 4001 | http://localhost:4001/docs | Swagger UI |

## 🔧 Yapılandırma

### Ses Ayarları
- **Örnekleme Oranı**: 11025 Hz (orijinal rt_jitter.py ile uyumlu)
- **Blok Boyutu**: 128 örnek
- **Aubio Buffer**: 256 örnek
- **Aubio Hop**: 128 örnek

### Jitter Analizi
- **F0 Min**: 80 Hz
- **F0 Max**: 400 Hz
- **dB Eşiği**: -60 dB
- **Pencere Boyutu**: 20 örnek

## 🐛 Sorun Giderme

### Yaygın Problemler

1. **Port Kullanımda Hatası**
   ```bash
   # Portları kontrol et
   lsof -i :3000
   lsof -i :4001
   
   # İşlemleri sonlandır
   kill -9 <PID>
   ```

2. **Mikrofon Erişimi Reddedildi**
   - Tarayıcı ayarlarından mikrofon iznini etkinleştirin
   - HTTPS veya localhost kullandığınızdan emin olun

3. **Python Bağımlılık Hatası**
   ```bash
   # Aubio yükleme sorunu (Ubuntu/Debian)
   sudo apt-get install libaubio-dev libaubio5
   
   # macOS için
   brew install aubio
   ```

4. **Node.js Modül Hatası**
   ```bash
   # Node modüllerini temizle ve yeniden yükle
   rm -rf node_modules package-lock.json
   npm install
   ```

### Debug Modu

Web arayüzünde "Debug Panelini Göster" butonuna tıklayarak:
- Bağlantı durumunu
- Ses verisi akışını
- Hata mesajlarını
- Performans metriklerini görebilirsiniz

## 📈 Performans İpuçları

1. **Düşük Gecikme için**:
   - Mikrofon kalitesini artırın
   - Arka plan gürültüsünü azaltın
   - dB eşiğini uygun değere ayarlayın

2. **Daha İyi Jitter Analizi için**:
   - Sabit bir sesle konuşun
   - Mikrofona yakın mesafede olun
   - F0 min/max değerlerini ses tonunuza göre ayarlayın

## 🔍 Loglar

### Yerel Geliştirme
- **Backend logları**: Terminal çıktısında
- **Frontend logları**: Tarayıcı geliştirici konsolunda

### Docker
```bash
# Tüm servislerin loglarını göster
docker-compose logs -f

# Sadece backend logları
docker-compose logs -f audio-enigma-api

# Sadece frontend logları
docker-compose logs -f audio-enigma-web
```

## 📝 Notlar

- Uygulama gerçek zamanlı ses işleme yapar
- İlk çalıştırmada bağımlılık yüklemeleri zaman alabilir
- Mikrofon kalitesi analiz doğruluğunu etkiler
- Tarayıcı uyumluluğu için Chrome/Firefox önerilir

## 🆘 Yardım

Sorun yaşıyorsanız:
1. Bu dosyadaki sorun giderme bölümünü kontrol edin
2. Debug panelini aktifleştirin
3. Logları inceleyin
4. Gerekirse servisleri yeniden başlatın

```bash
# Servisleri yeniden başlat
./utils/run.sh  # veya ./utils/run-docker.sh
```
