# 📝 Rekap Kosakata — Dokumentasi

Bot Telegram untuk mencatat kosakata baru dengan bantuan AI yang otomatis menghasilkan contoh kalimat dan arti kata.

## 📋 Deskripsi

Bot ini membantu kamu memperkaya kosakata dengan cara yang mudah — cukup kirim kata baru via Telegram, pilih kategorinya, dan AI (Groq Llama 3.3) akan otomatis generate contoh kalimat serta arti dari kata tersebut. Semua data tersimpan rapi di Google Sheets.

## ⚙️ Konfigurasi

Sebelum menggunakan bot, isi variabel berikut di bagian atas file `rekap-kosakata.js`:

| Variabel | Deskripsi | Cara Mendapatkan |
|----------|-----------|------------------|
| `BOT_TOKEN` | Token bot Telegram | Buat bot baru via [@BotFather](https://t.me/BotFather) di Telegram |
| `SPREADSHEET_ID` | ID Google Spreadsheet | Ambil dari URL: `https://docs.google.com/spreadsheets/d/{ID}/edit` |
| `GROQ_API_KEY` | API Key untuk Groq AI | Daftar gratis di [console.groq.com](https://console.groq.com) |

## 🚀 Setup & Deploy

1. Buka [Google Apps Script](https://script.google.com) → buat project baru
2. Copy-paste seluruh isi `rekap-kosakata.js` ke editor
3. Isi bagian **KONFIGURASI** dengan credential kamu
4. Siapkan Google Spreadsheet dengan sheet berikut:
   - `Utama` — Sheet utama untuk semua kata
   - `umum` — Kata kategori umum
   - `investasi dan bisnis` — Kata kategori investasi & bisnis
   - `teknologi` — Kata kategori teknologi
   - `bahasa asing` — Kata kategori bahasa asing
5. Jalankan fungsi `setupBot()` dari editor **(cukup 1x)**
6. Bot akan mulai cek pesan baru setiap 1 menit secara otomatis

> ⚠️ **Penting**: Pastikan semua nama sheet sudah dibuat di Spreadsheet sebelum mulai menggunakan bot.

## 📊 Struktur Google Sheets

### Sheet `Utama`
| Kolom | Deskripsi | Contoh |
|-------|-----------|--------|
| Waktu | Timestamp pencatatan | `21/05/2026 13:00:00` |
| Kata | Kata yang dicatat | `Resilien` |
| Jenis | Kategori kata | `umum` |
| Contoh | Contoh kalimat (dari AI) | `Dia memiliki sifat resilien...` |
| Arti | Arti kata (dari AI) | `Kemampuan untuk bangkit kembali...` |
| Deskripsi | Sumber data | `Di-generate oleh AI` |

### Sheet per Kategori (`umum`, `teknologi`, dll.)
| Kolom | Deskripsi |
|-------|-----------|
| Waktu | Timestamp pencatatan |
| Kata | Kata yang dicatat |
| Contoh | Contoh kalimat (dari AI) |
| Arti | Arti kata (dari AI) |
| Deskripsi | Sumber data |

## 🗂️ Kategori Kata

| Pilihan | Kategori |
|---------|----------|
| a | Umum |
| b | Investasi & Bisnis |
| c | Teknologi |
| d | Bahasa Asing |

## 💬 Alur Percakapan

```
User: /start
Bot:  Halo! Ketik /tambah untuk mulai merekam kata baru.
      Kirim /batal kapan saja untuk membatalkan.

User: /tambah
Bot:  📝 Langkah 1/2
      Kata apa yang ingin dicatat?

User: Resilien
Bot:  📝 Langkah 2/2
      Pilih jenis kata untuk Resilien:
      a. Umum
      b. Investasi & Bisnis
      c. Teknologi
      d. Bahasa Asing

User: a
Bot:  ⏳ Mohon tunggu, AI sedang membuat contoh kalimat dan arti...

Bot:  ✅ Data Tersimpan!
      🔤 Kata: Resilien
      📂 Kategori: umum
      📖 Contoh: Dia memiliki sifat resilien yang kuat sehingga...
      💡 Arti: Kemampuan untuk bangkit kembali dari kesulitan
```

### Perintah Bot

| Perintah | Fungsi |
|----------|--------|
| `/start` | Mulai bot / reset state |
| `/tambah` | Mulai flow tambah kata baru |
| `/batal` | Batalkan proses yang sedang berjalan |

## 🤖 Integrasi AI (Groq)

Bot menggunakan **Groq API** dengan model **Llama 3.3 70B Versatile** untuk:

- Membuat 1 contoh kalimat sesuai konteks kategori
- Memberikan arti kata secara singkat dan jelas

### Detail API
| Parameter | Nilai |
|-----------|-------|
| Endpoint | `https://api.groq.com/openai/v1/chat/completions` |
| Model | `llama-3.3-70b-versatile` |
| Temperature | `0.4` |
| Harga | **Gratis** (dengan quota) |

> 💡 Groq dipilih karena gratis, cepat, dan punya quota yang cukup besar untuk penggunaan personal.

## 🏗️ Arsitektur

```
Telegram API ←→ Polling (cekPesanBaru) ←→ State Machine (prosesPerintah)
                   ↑                              ↓
            Time Trigger               Groq AI + Google Sheets
            (setiap 1 menit)
```

Bot ini menggunakan pola **polling** (bukan webhook). Setiap 1 menit, fungsi `cekPesanBaru()` dipanggil oleh Time Trigger untuk menarik pesan baru dari Telegram API.

State percakapan disimpan menggunakan `CacheService` dengan TTL 10 menit (600 detik).

### Fungsi Utama

| Fungsi | Deskripsi |
|--------|-----------|
| `cekPesanBaru()` | Polling — cek pesan baru dari Telegram (dipanggil oleh trigger) |
| `setupBot()` | Setup awal: hapus webhook lama, pasang trigger polling **(jalankan 1x)** |
| `stopBot()` | Hentikan bot: hapus semua trigger |
| `prosesPerintah(chatId, text)` | State machine utama |
| `cariContohDanArtiAI(kata, jenis)` | Panggil Groq AI untuk generate contoh & arti |
| `simpanKeSheet(chatId, data)` | Simpan data ke Google Sheets (sheet utama + kategori) |
| `sendMessage(chatId, text)` | Kirim pesan ke Telegram |

## 🔒 Keamanan

- Bot menggunakan `LockService` untuk mencegah eksekusi `cekPesanBaru()` secara bersamaan jika trigger tumpang tindih
- State disimpan di `CacheService` dengan auto-expire 10 menit, sehingga tidak membebani storage
