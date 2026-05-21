# 🍽️ Rekap Makanan — Dokumentasi

Bot Telegram untuk mencatat kebiasaan makan dan minum harian ke Google Sheets.

## 📋 Deskripsi

Bot ini memungkinkan kamu mencatat setiap makanan dan minuman yang dikonsumsi melalui Telegram. Data disimpan otomatis ke Google Sheets lengkap dengan tanggal, jam, jenis, nama, dan kategori makanan/minuman. Selain mencatat, bot juga menyediakan fitur **riwayat** dengan filter berdasarkan rentang waktu, jenis, dan kategori.

## ⚙️ Konfigurasi

Sebelum menggunakan bot, isi variabel berikut di bagian atas file `rekap-makanan.js`:

| Variabel | Deskripsi | Contoh |
|----------|-----------|--------|
| `BOT_TOKEN` | Token bot Telegram dari [@BotFather](https://t.me/BotFather) | `123456789:ABCdefGHI...` |
| `SHEET_NAME` | Nama sheet di Google Spreadsheet | `Rekap Makan` |
| `SHEET_ID` | ID Google Spreadsheet (dari URL) | `1b4BmTK...` |
| `WEB_APP_URL` | URL Web App setelah deploy Apps Script | `https://script.google.com/macros/s/.../exec` |

### Cara Mendapatkan Sheet ID

Buka Google Spreadsheet kamu, lihat URL-nya:
```
https://docs.google.com/spreadsheets/d/{SHEET_ID_DISINI}/edit
```

## 🚀 Setup & Deploy

1. Buka [Google Apps Script](https://script.google.com) → buat project baru
2. Copy-paste seluruh isi `rekap-makanan.js` ke editor
3. Isi bagian **KONFIGURASI** dengan credential kamu
4. Klik **Deploy** → **New deployment**
5. Pilih type: **Web app**
6. Set *Execute as*: **Me** dan *Who has access*: **Anyone**
7. Klik **Deploy**, copy URL yang muncul dan paste ke `WEB_APP_URL`
8. Jalankan fungsi `setWebhook()` sekali dari editor untuk mendaftarkan webhook

## 📊 Struktur Google Sheets

Bot akan otomatis membuat sheet `Rekap Makan` jika belum ada, dengan kolom:

| Kolom | Deskripsi | Contoh |
|-------|-----------|--------|
| Timestamp | Waktu pencatatan otomatis | `2026-05-21T07:30:00` |
| Tanggal | Tanggal konsumsi | `21/05/2026` |
| Jam | Jam konsumsi | `13.00` |
| Jenis | Makanan atau Minuman | `Makanan` |
| Nama | Nama makanan/minuman | `Nasi Goreng` |
| Kategori | Kategori makanan/minuman | `Fast Food` |

## 🗂️ Kategori

### Makanan
| Pilihan | Kategori |
|---------|----------|
| a | Makanan Sehat |
| b | Tinggi Kolesterol |
| c | Fast Food |
| d | Ultra Process Food |
| e | Manis |
| f | Lainnya |

### Minuman
| Pilihan | Kategori |
|---------|----------|
| a | Kopi / Teh |
| b | Jus / Smoothie |
| c | Minuman Manis |
| d | Air Putih |
| e | Lainnya |

## 💬 Alur Percakapan

### Catat Makan/Minum

```
User: /start
Bot:  👋 Halo! Mau rekap apa?
      a. Catat makan / minum
      b. Lihat riwayat

User: a
Bot:  Mau catat apa?
      a. Makanan
      b. Minuman

User: a
Bot:  🍽️ Makan apa?

User: Nasi Goreng
Bot:  Kapan makan Nasi Goreng?
      a. Hari ini
      b. Kemarin
      c. Kemarin lusa
      d. 3 hari lalu
      Atau ketik tanggal: 19/05 atau 19/05/2025

User: a
Bot:  📅 Oke, 21/05/2026.
      🕐 Jam berapa? (contoh: 13.00)

User: 13.00
Bot:  🏷️ Masuk kategori apa?
      a. Makanan Sehat
      b. Tinggi Kolesterol
      c. Fast Food
      d. Ultra Process Food
      e. Manis
      f. Lainnya

User: c
Bot:  ✅ Tersimpan!
      🍽️ Makanan: Nasi Goreng
      📅 21/05/2026  🕐 13.00
      🏷️ Fast Food
```

### Lihat Riwayat

```
User: /start → b (Lihat riwayat)
Bot:  📅 Pilih rentang waktu:
      a. Hari ini  b. Minggu ini  c. Bulan ini  d. Semua

→ Filter jenis (Semua / Makanan / Minuman)
→ Filter kategori
→ Tampilkan rekap
```

## 📅 Format Tanggal

Bot menerima input tanggal dalam berbagai format:

| Input | Hasil |
|-------|-------|
| `hari ini` / `a` | Tanggal hari ini |
| `kemarin` / `b` | Tanggal kemarin |
| `kemarin lusa` / `c` | 2 hari lalu |
| `3 hari lalu` / `d` | 3 hari lalu |
| `19/05` | 19/05/{tahun sekarang} |
| `19/05/2026` | 19/05/2026 |

## 🏗️ Arsitektur

```
Telegram → Webhook (doPost) → processMessage() → State Machine
                                                       ↓
                                              saveToSheet() → Google Sheets
```

Bot menggunakan pola **state machine** yang disimpan di `PropertiesService` untuk melacak posisi user dalam alur percakapan. Setiap chat ID memiliki state terpisah.

### Fungsi Utama

| Fungsi | Deskripsi |
|--------|-----------|
| `doPost(e)` | Entry point webhook dari Telegram |
| `processMessage(chatId, text)` | State machine utama |
| `saveToSheet(data)` | Simpan data ke Google Sheets |
| `getRiwayat(filter)` | Ambil & filter riwayat dari Sheets |
| `parseTanggal(input)` | Parse format tanggal fleksibel |
| `getKategoriPrompt(jenis)` | Tampilkan pilihan kategori |
| `getKategoriMap(jenis)` | Mapping huruf → nama kategori |
| `sendMessage(chatId, text)` | Kirim pesan ke Telegram |
| `setWebhook()` | Daftarkan webhook (jalankan 1x) |
| `getState / setState / clearState` | Kelola state per chat ID |
