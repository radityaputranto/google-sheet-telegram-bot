# 🤖 Google Sheet Telegram Bot

Kumpulan bot Telegram berbasis **Google Apps Script** yang terintegrasi dengan **Google Sheets** untuk pencatatan data harian secara otomatis.

## 📦 Daftar Bot

| Bot | File | Deskripsi |
|-----|------|-----------|
| Rekap Makan | `rekap-makanan.js` | Mencatat kebiasaan makan & minum harian beserta kategorinya |
| Rekap Kosakata | `rekap-kosakata.js` | Mencatat kosakata baru dengan bantuan AI untuk generate contoh kalimat & arti |

## ⚙️ Teknologi

- **Google Apps Script** — Runtime & hosting (gratis)
- **Telegram Bot API** — Interface chat
- **Google Sheets** — Database penyimpanan
- **Groq AI (Llama 3.3)** — Generate contoh kalimat & arti kata *(khusus bot kosakata)*

## 🚀 Cara Pakai

### Prasyarat

1. Akun Google
2. Bot Telegram (buat via [@BotFather](https://t.me/BotFather))
3. Google Spreadsheet baru
4. *(Opsional)* Groq API Key dari [console.groq.com](https://console.groq.com) — untuk bot kosakata

### Langkah Setup

1. Buka [Google Apps Script](https://script.google.com) dan buat project baru
2. Copy-paste isi file `.js` yang diinginkan ke editor
3. Isi bagian **KONFIGURASI** di baris paling atas dengan credential kamu
4. Deploy atau setup trigger sesuai dokumentasi masing-masing bot

> 📖 Dokumentasi lengkap tiap bot ada di folder [`docs/`](./docs/)

## 📁 Struktur Project

```
google-sheet-telegram-bot/
├── README.md
├── rekap-makanan.js      # Bot rekap makan & minum
├── rekap-kosakata.js     # Bot rekap kosakata + AI
└── docs/
    ├── rekap-makanan.md  # Dokumentasi bot rekap makan
    └── rekap-kosakata.md # Dokumentasi bot rekap kosakata
```

## 📄 Lisensi

Project ini bersifat open-source untuk keperluan personal dan edukasi.
