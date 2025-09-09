# Audio Enigma - Gerçek Zamanlı Ses Jitter Analizi

![MIT License](https://img.shields.io/badge/license-MIT-blue) [![TypeScript](https://badgen.net/badge/icon/typescript?icon=typescript&label)](https://typescriptlang.org) ![ESLint](https://img.shields.io/badge/code%20style-eslint-brightgreen)

**Audio Enigma**, ses biofeedback terapisi için gerçek zamanlı ses jitter analizi ve görsel geri bildirim sağlayan modern bir web uygulamasıdır. Ses kalitesi değerlendirmesi ve ses terapisi uygulamaları için tasarlanmıştır.

![Audio Enigma Screenshot](public/images/screenshot1.png)

![Audio Enigma Dark Mode](public/images/screenshot2.png)

## 🎯 Özellikler

- **Gerçek Zamanlı Ses Analizi**: WebSocket tabanlı anlık ses işleme
- **Jitter Hesaplama**: Ses kalitesi için hassas jitter analizi
- **Biofeedback**: Görsel geri bildirim ile ses terapisi desteği
- **Modern Arayüz**: Shadcn UI ile şık ve minimalist tasarım
- **Tema Desteği**: Açık/koyu tema ve sistem teması
- **Türkçe Arayüz**: Tamamen Türkçe kullanıcı deneyimi
- **Responsive Tasarım**: Tüm cihazlarda uyumlu

## 🛠️ Teknoloji Stack

- **Frontend**: Next.js 15, React 19, TypeScript 5
- **UI**: Shadcn UI, Tailwind CSS 4
- **Backend**: FastAPI, Python
- **Ses İşleme**: aubio, Web Audio API
- **İletişim**: WebSocket (gerçek zamanlı)
- **Tema**: next-themes (sistem/açık/koyu)

### 🛠️ ESLint Plugins

- [**@eslint/js**](https://www.npmjs.com/package/@eslint/js)
- [**typescript-eslint**](https://github.com/typescript-eslint/typescript-eslint)
- [**eslint-plugin-react**](https://github.com/jsx-eslint/eslint-plugin-react)
- [**@next/eslint-plugin-next**](https://github.com/vercel/next.js)
- [**eslint-config-prettier**](eslint-config-prettier)
- [**eslint-plugin-tailwindcss**](https://github.com/francoismassart/eslint-plugin-tailwindcss)
- [**eslint-plugin-import**](https://github.com/import-js/eslint-plugin-import)
- [**eslint-plugin-promise**](https://github.com/eslint-community/eslint-plugin-promise)

### ✨ Prettier Plugins

- [**@trivago/prettier-plugin-sort-imports**](https://github.com/trivago/prettier-plugin-sort-imports)
- [**prettier-plugin-tailwindcss**](https://github.com/tailwindlabs/prettier-plugin-tailwindcss)

### 💻 VS Code Extensions (Recommended)

To enhance development experience, install the following VS Code extensions:

- [**Auto Close Tag**](https://marketplace.visualstudio.com/items?itemName=formulahendry.auto-close-tag)
- [**Better Comments**](https://marketplace.visualstudio.com/items?itemName=aaron-bond.better-comments)
- [**DotENV**](https://marketplace.visualstudio.com/items?itemName=mikestead.dotenv)
- [**EditorConfig for VS Code**](https://marketplace.visualstudio.com/items?itemName=EditorConfig.EditorConfig)
- [**ESLint**](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
- [**formate: CSS/LESS/SCSS formatter**](https://marketplace.visualstudio.com/items?itemName=MikeBovenlander.formate)
- [**Git History**](https://marketplace.visualstudio.com/items?itemName=donjayamanne.githistory)
- [**Import Cost**](https://marketplace.visualstudio.com/items?itemName=wix.vscode-import-cost)
- [**JavaScript Booster**](https://marketplace.visualstudio.com/items?itemName=sburg.vscode-javascript-booster)
- [**npm Intellisense**](https://marketplace.visualstudio.com/items?itemName=christian-kohler.npm-intellisense)
- [**Prettier - Code formatter**](https://marketplace.visualstudio.com/items?itemName=esbenp)
- [**Todo Tree**](https://marketplace.visualstudio.com/items?itemName=Gruntfuggly.todo-tree)
- [**Turbo Console Log**](https://marketplace.visualstudio.com/items?itemName=ChakrounAnas.turbo-console-log)
- [**Package Json Upgrade**](https://marketplace.visualstudio.com/items?itemName=codeandstuff.package-json-upgrade)
- [**Visual Studio Code Commitizen Support**](https://marketplace.visualstudio.com/items?itemName=KnisterPeter.vscode-commitizen)
- [**Markdown All in One**](https://marketplace.visualstudio.com/items?itemName=yzhang.markdown-all-in-one)


## 🚀 Kurulum ve Çalıştırma

### Gereksinimler

- **Node.js**: 18.0 veya üstü
- **Python**: 3.8 veya üstü
- **Mikrofon**: Ses girişi için gerekli

### Backend Kurulumu

1. **Python API Bağımlılıklarını Yükleyin**:
    ```bash
    cd real_time/python
    pip install -r requirements_api.txt
    ```

2. **FastAPI Sunucusunu Başlatın**:
    ```bash
    python api_server.py
    ```
    Sunucu `http://localhost:4001` adresinde çalışacaktır.

### Frontend Kurulumu

1. **Bağımlılıkları Yükleyin**:
    ```bash
    npm install
    # veya
    yarn install
    ```

2. **Geliştirme Sunucusunu Başlatın**:
    ```bash
    npm run dev
    # veya
    yarn dev
    ```
    Uygulama `http://localhost:3000` adresinde çalışacaktır.

3. **Üretim İçin Derleyin**:
    ```bash
    npm run build
    npm start
    ```

## 📱 Kullanım

1. **Backend ve Frontend'i Başlatın**: Yukarıdaki kurulum adımlarını takip edin
2. **Mikrofon İzni Verin**: Tarayıcı mikrofon erişimi istediğinde izin verin
3. **Bağlantıyı Kontrol Edin**: "Bağlandı" durumunu görün
4. **Kaydı Başlatın**: Yeşil "Kaydı Başlat" butonuna tıklayın
5. **Konuşun**: Mikrofona konuşarak gerçek zamanlı analizi görün
6. **Sonuçları İzleyin**: Jitter yüzdesi ve kalite göstergelerini takip edin

## 🎨 Tema Desteği

Uygulama üç tema modunu destekler:
- **Açık Tema**: Beyaz arka plan, koyu metin
- **Koyu Tema**: Siyah arka plan, açık metin  
- **Sistem**: İşletim sistemi temasını takip eder

Sağ üst köşedeki tema değiştirici ile kolayca geçiş yapabilirsiniz.

## 📊 Jitter Değerlendirme Skalası

- **Mükemmel**: < 0.5% (Yeşil)
- **İyi**: 0.5% - 1.0% (Sarı)
- **Orta**: 1.0% - 2.0% (Turuncu)
- **Zayıf**: > 2.0% (Kırmızı)

## 🔧 Ayarlanabilir Parametreler

- **F0 Min/Max**: Temel frekans aralığı (Hz)
- **dB Eşiği**: Mikrofon hassasiyeti
- **Süre**: Grafik zaman penceresi (saniye)
- **Jitter Y Max**: Grafik ölçeklendirmesi (%)

## 📚 Daha Fazla Bilgi

Detaylı API dokümantasyonu ve uygulama rehberi için `docs/` klasörüne bakın:
- `fastapi-documentation.md`: FastAPI backend dokümantasyonu
- `nextjs-implementation-guide.md`: Uygulama rehberi ve kullanım kılavuzu

## 📄 Lisans

Bu proje MIT Lisansı altında lisanslanmıştır. Detaylar için [LICENSE](LICENSE) dosyasına bakın.

---

<p style="text-align: center;"> ❤️ ile geliştirildi </p>
