// ==========================================
// KONFIGURASI UTAMA (WAJIB DIISI)
// ==========================================
// Ganti dengan Bot Token dari @BotFather di Telegram
const BOT_TOKEN = "ISI_BOT_TOKEN_DISINI";
// Ganti dengan ID Google Spreadsheet kamu (ada di URL spreadsheet: https://docs.google.com/spreadsheets/d/{SPREADSHEET_ID}/edit)
const SPREADSHEET_ID = "ISI_SPREADSHEET_ID_DISINI";
// Ganti dengan Groq API Key kamu (gratis dari https://console.groq.com)
const GROQ_API_KEY = "ISI_GROQ_API_KEY_DISINI";

// ==========================================
// POLLING: CEK PESAN BARU SETIAP 1 MENIT
// (Dipanggil otomatis oleh Time Trigger)
// ==========================================
function cekPesanBaru() {
  // Cegah eksekusi bersamaan (jika trigger tumpang tindih)
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(0)) return;

  try {
    const props = PropertiesService.getScriptProperties();
    const lastUpdateId = Number(props.getProperty("last_update_id") || 0);

    // Ambil pesan baru dari Telegram (bukan webhook, tapi kita yang tarik)
    const url = "https://api.telegram.org/bot" + BOT_TOKEN +
      "/getUpdates?offset=" + (lastUpdateId + 1) + "&timeout=0";
    const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    const data = JSON.parse(response.getContentText());

    if (!data.ok || !data.result || data.result.length === 0) return;

    // Proses setiap pesan secara berurutan
    for (const update of data.result) {
      if (update.message && update.message.text) {
        const chatId = String(update.message.chat.id);
        const text = update.message.text.trim();
        prosesPerintah(chatId, text);
      }
      // Tandai update ini sudah diproses
      props.setProperty("last_update_id", String(update.update_id));
    }

  } catch (err) {
    Logger.log("Error cekPesanBaru: " + err);
  } finally {
    lock.releaseLock();
  }
}

// ==========================================
// SETUP BOT (JALANKAN 1x SAJA DI EDITOR)
// ==========================================
function setupBot() {
  // 1. Hapus semua trigger lama
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    ScriptApp.deleteTrigger(trigger);
  });

  // 2. Hapus webhook lama (WAJIB — Telegram tidak bisa polling kalau webhook aktif)
  const urlDelete = "https://api.telegram.org/bot" + BOT_TOKEN +
    "/deleteWebhook?drop_pending_updates=true";
  const res = UrlFetchApp.fetch(urlDelete);
  Logger.log("Hapus webhook: " + res.getContentText());

  // 3. Reset update_id agar mulai dari awal
  PropertiesService.getScriptProperties().deleteProperty("last_update_id");

  // 4. Pasang trigger: jalankan cekPesanBaru() setiap 1 menit
  ScriptApp.newTrigger("cekPesanBaru")
    .timeBased()
    .everyMinutes(1)
    .create();

  Logger.log("✅ Bot siap! Akan cek pesan baru setiap 1 menit.");
  Logger.log("   Kirim /start di Telegram untuk mulai.");
}

// HENTIKAN BOT (Jika ingin mematikan bot)
function stopBot() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    ScriptApp.deleteTrigger(trigger);
  });
  Logger.log("🛑 Bot dihentikan. Semua trigger dihapus.");
}

// ==========================================
// LOGIKA BOT (State Machine)
// ==========================================
function prosesPerintah(chatId, text) {
  const cache = CacheService.getScriptCache();
  const stateKey = "state_" + chatId;
  const dataKey = "data_" + chatId;

  const state = cache.get(stateKey);
  let userData = cache.get(dataKey) ? JSON.parse(cache.get(dataKey)) : {};

  // ---- /start atau /batal: Reset ----
  if (text === "/start" || text === "/batal") {
    cache.remove(stateKey);
    cache.remove(dataKey);
    sendMessage(chatId,
      "Halo! Ketik /tambah untuk mulai merekam kata baru.\n\n" +
      "Kirim /batal kapan saja untuk membatalkan."
    );
    return;
  }

  // ---- /tambah: Mulai flow baru ----
  if (text === "/tambah") {
    cache.put(stateKey, "1", 600);
    cache.put(dataKey, JSON.stringify({}), 600);
    sendMessage(chatId, "📝 *Langkah 1/2*\n\nKata apa yang ingin dicatat?");
    return;
  }

  // ---- State 1: Menerima kata ----
  if (state === "1") {
    if (!text || text.startsWith("/")) {
      sendMessage(chatId, "Kata tidak boleh kosong, coba lagi:");
      return;
    }
    userData.kata = text;
    cache.put(stateKey, "2", 600);
    cache.put(dataKey, JSON.stringify(userData), 600);
    sendMessage(chatId,
      "📝 *Langkah 2/2*\n\nPilih jenis kata untuk *" + text + "*:\n\n" +
      "a. Umum\n" +
      "b. Investasi & Bisnis\n" +
      "c. Teknologi\n" +
      "d. Bahasa Asing\n\n" +
      "Balas dengan huruf: a / b / c / d"
    );
    return;
  }

  // ---- State 2: Menerima kategori → AI → Simpan ----
  if (state === "2") {
    const pilihan = text.toLowerCase().replace(/[^a-d]/g, "");
    const jenisMap = {
      "a": "umum",
      "b": "investasi dan bisnis",
      "c": "teknologi",
      "d": "bahasa asing"
    };

    if (!jenisMap[pilihan]) {
      sendMessage(chatId, "Pilihan tidak valid. Balas dengan huruf *a, b, c,* atau *d*:");
      return;
    }

    userData.jenis = jenisMap[pilihan];

    // Hapus state agar tidak nyangkut
    cache.remove(stateKey);
    cache.remove(dataKey);

    sendMessage(chatId, "⏳ Mohon tunggu, AI sedang membuat contoh kalimat dan arti...");

    // Panggil Gemini AI
    const hasilAI = cariContohDanArtiAI(userData.kata, userData.jenis);

    if (hasilAI.error) {
      sendMessage(chatId, "❌ Maaf, AI gagal memproses.\n\n🔍 Detail: " + (hasilAI.pesan || "Tidak diketahui") + "\n\nCoba ketik /tambah lagi.");
    } else {
      userData.contoh = hasilAI.contoh;
      userData.arti = hasilAI.arti;
      userData.deskripsi = "Di-generate oleh AI";
      simpanKeSheet(chatId, userData);
    }
    return;
  }

  // ---- Fallback ----
  sendMessage(chatId, "Ketik /tambah untuk memasukkan kosa kata baru.");
}

// ==========================================
// GROQ AI (Llama 3.3 — gratis, cepat, quota besar)
// ==========================================
function cariContohDanArtiAI(kata, jenis) {
  const url = "https://api.groq.com/openai/v1/chat/completions";

  const promptText = 'Buatkan 1 contoh kalimat menggunakan kata "' + kata + '" yang sesuai dengan konteks kategori "' + jenis + '". Berikan juga arti dari kata tersebut secara singkat dan jelas.\n' +
    'PENTING: Balas HANYA dengan format JSON murni seperti di bawah ini, tanpa menggunakan block code markdown:\n' +
    '{\n  "contoh": "isi contoh kalimat",\n  "arti": "isi arti kata"\n}';

  const payload = {
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "user", content: promptText }
    ],
    temperature: 0.4
  };

  try {
    const response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      headers: {
        "Authorization": "Bearer " + GROQ_API_KEY
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const responseText = response.getContentText();
    const httpCode = response.getResponseCode();

    Logger.log("Groq HTTP Code: " + httpCode);
    Logger.log("Groq Response: " + responseText.substring(0, 500));

    if (httpCode !== 200) {
      Logger.log("❌ Groq API error: HTTP " + httpCode);
      return { error: true, pesan: "HTTP " + httpCode + ": " + responseText.substring(0, 200) };
    }

    const result = JSON.parse(responseText);

    if (result.choices && result.choices.length > 0) {
      let rawText = result.choices[0].message.content.trim();
      rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(rawText);
      return {
        contoh: parsed.contoh || "Tidak ada contoh",
        arti: parsed.arti || "Tidak ada arti",
        error: false
      };
    }

    Logger.log("❌ Groq: Tidak ada choices. Response: " + responseText.substring(0, 300));
    return { error: true, pesan: "Tidak ada hasil dari AI" };

  } catch (err) {
    Logger.log("❌ Error Groq: " + err);
    return { error: true, pesan: String(err) };
  }
}

// ==========================================
// GOOGLE SHEETS
// ==========================================
function simpanKeSheet(chatId, data) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const waktuFormat = Utilities.formatDate(new Date(), "Asia/Jakarta", "dd/MM/yyyy HH:mm:ss");

    // Simpan ke Sheet Utama
    const sheetUtama = ss.getSheetByName("Utama");
    if (sheetUtama) {
      sheetUtama.appendRow([waktuFormat, data.kata, data.jenis, data.contoh, data.arti, data.deskripsi]);
    }

    // Simpan ke Sheet Kategori
    const sheetKategori = ss.getSheetByName(data.jenis);
    if (sheetKategori) {
      sheetKategori.appendRow([waktuFormat, data.kata, data.contoh, data.arti, data.deskripsi]);
    }

    sendMessage(chatId,
      "✅ *Data Tersimpan!*\n\n" +
      "🔤 *Kata:* " + data.kata + "\n" +
      "📂 *Kategori:* " + data.jenis + "\n" +
      "📖 *Contoh:* " + data.contoh + "\n" +
      "💡 *Arti:* " + data.arti + "\n\n" +
      "Ketik /tambah untuk mencatat kata berikutnya."
    );
  } catch (err) {
    Logger.log("Error simpan: " + err);
    sendMessage(chatId, "❌ Gagal menyimpan data ke Spreadsheet. Pastikan nama Sheet sudah benar.");
  }
}

// ==========================================
// KIRIM PESAN TELEGRAM
// ==========================================
function sendMessage(chatId, text) {
  const url = "https://api.telegram.org/bot" + BOT_TOKEN + "/sendMessage";
  UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({
      chat_id: chatId,
      text: text,
      parse_mode: "Markdown"
    }),
    muteHttpExceptions: true
  });
}