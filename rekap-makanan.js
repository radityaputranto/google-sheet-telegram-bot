// =============================================
// KONFIGURASI
// =============================================
// Ganti dengan Bot Token dari @BotFather di Telegram
const BOT_TOKEN = 'ISI_BOT_TOKEN_DISINI';
// Nama sheet di Google Spreadsheet untuk menyimpan data rekap makan
const SHEET_NAME = 'Rekap Makan';
// Ganti dengan ID Google Spreadsheet kamu (ada di URL spreadsheet: https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit)
const SHEET_ID = 'ISI_SPREADSHEET_ID_DISINI';
// Ganti dengan URL Web App setelah deploy Google Apps Script (Deploy > New deployment > Web app)
const WEB_APP_URL = 'ISI_WEB_APP_URL_DISINI';
// =============================================
// STATE MANAGEMENT
// =============================================
function getState(chatId) {
  const raw = PropertiesService.getScriptProperties().getProperty('state_' + chatId);
  return raw ? JSON.parse(raw) : {};
}
function setState(chatId, state) {
  PropertiesService.getScriptProperties().setProperty('state_' + chatId, JSON.stringify(state));
}
function clearState(chatId) {
  PropertiesService.getScriptProperties().deleteProperty('state_' + chatId);
}

// =============================================
// KIRIM PESAN KE TELEGRAM
// =============================================
function sendMessage(chatId, text) {
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ chat_id: chatId, text: text })
  });
}

// =============================================
// HELPER — PARSE TANGGAL FLEKSIBEL
// =============================================
function parseTanggal(input) {
  const msg = input.trim().toLowerCase();
  const now = new Date();

  if (msg === 'hari ini') return Utilities.formatDate(now, 'Asia/Jakarta', 'dd/MM/yyyy');
  if (msg === 'kemarin') return Utilities.formatDate(new Date(now - 1 * 86400000), 'Asia/Jakarta', 'dd/MM/yyyy');
  if (msg === 'kemarin lusa') return Utilities.formatDate(new Date(now - 2 * 86400000), 'Asia/Jakarta', 'dd/MM/yyyy');
  if (msg === '3 hari lalu') return Utilities.formatDate(new Date(now - 3 * 86400000), 'Asia/Jakarta', 'dd/MM/yyyy');

  const slash = msg.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (slash) {
    const [, d, m, y] = slash;
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
  }

  const short = msg.match(/^(\d{1,2})[\/\-](\d{1,2})$/);
  if (short) {
    const [, d, m] = short;
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${now.getFullYear()}`;
  }

  return null;
}

// =============================================
// SIMPAN KE GOOGLE SHEETS
// =============================================
function saveToSheet(data) {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['Timestamp', 'Tanggal', 'Jam', 'Jenis', 'Nama', 'Kategori']);
    sheet.getRange(1, 1, 1, 6).setFontWeight('bold');
  }

  sheet.appendRow([new Date(), data.tanggal, data.jam, data.jenis, data.nama, data.kategori]);
}

// =============================================
// AMBIL RIWAYAT DARI SHEETS
// =============================================
function getRiwayat(filter) {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return 'Belum ada data yang tersimpan.';

  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 6).getValues();
  const now = new Date();
  let rows = data;

  if (filter.rentang === 'hari ini') {
    rows = rows.filter(r => new Date(r[0]).toDateString() === now.toDateString());
  } else if (filter.rentang === 'minggu ini') {
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    rows = rows.filter(r => new Date(r[0]) >= weekAgo);
  } else if (filter.rentang === 'bulan ini') {
    rows = rows.filter(r => {
      const d = new Date(r[0]);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }

  if (filter.jenis && filter.jenis !== 'semua') {
    rows = rows.filter(r => r[3].toLowerCase() === filter.jenis.toLowerCase());
  }
  if (filter.kategori && filter.kategori !== 'semua') {
    rows = rows.filter(r => r[5].toLowerCase() === filter.kategori.toLowerCase());
  }

  if (rows.length === 0) return 'Tidak ada data untuk filter yang dipilih.';

  let msg = `📋 Rekap (${rows.length} entri):\n\n`;
  rows.forEach((r, i) => {
    const icon = r[3] === 'Minuman' ? '🥤' : '🍽️';
    msg += `${i + 1}. ${icon} ${r[4]}\n   📅 ${r[1]}  🕐 ${r[2]}  🏷️ ${r[5]}\n\n`;
  });
  return msg;
}

// =============================================
// KATEGORI BERDASARKAN JENIS
// =============================================
function getKategoriPrompt(jenis) {
  if (jenis === 'Makanan') {
    return '🏷️ Masuk kategori apa?\n\na. Makanan Sehat\nb. Tinggi Kolesterol\nc. Fast Food\nd. Ultra Process Food\ne. Manis\nf. Lainnya';
  } else {
    return '🏷️ Masuk kategori apa?\n\na. Kopi / Teh\nb. Jus / Smoothie\nc. Minuman manis\nd. Air putih\ne. Lainnya';
  }
}
function getKategoriMap(jenis) {
  if (jenis === 'Makanan') {
    return { a: 'Makanan Sehat', b: 'Tinggi Kolesterol', c: 'Fast Food', d: 'Ultra Process Food', e: 'Manis', f: 'Lainnya' };
  } else {
    return { a: 'Kopi / Teh', b: 'Jus / Smoothie', c: 'Minuman manis', d: 'Air putih', e: 'Lainnya' };
  }
}

// =============================================
// PROSES PESAN MASUK
// =============================================
function processMessage(chatId, text) {
  const state = getState(chatId);
  const msg = text.trim().toLowerCase();

  if (!state.step || state.step === 'start') {
    sendMessage(chatId, '👋 Halo! Mau rekap apa?\n\na. Catat makan / minum\nb. Lihat riwayat\n\nKetik a atau b');
    setState(chatId, { step: 'pilih_menu' });
    return;
  }

  if (state.step === 'pilih_menu') {
    if (msg === 'a') {
      sendMessage(chatId, 'Mau catat apa?\n\na. Makanan\nb. Minuman');
      setState(chatId, { step: 'pilih_jenis' });
    } else if (msg === 'b') {
      sendMessage(chatId, '📅 Pilih rentang waktu:\n\na. Hari ini\nb. Minggu ini\nc. Bulan ini\nd. Semua');
      setState(chatId, { step: 'pilih_rentang' });
    } else {
      sendMessage(chatId, 'Ketik a atau b ya 😊');
    }
    return;
  }

  if (state.step === 'pilih_jenis') {
    if (msg === 'a') {
      setState(chatId, { step: 'input_nama', jenis: 'Makanan' });
      sendMessage(chatId, '🍽️ Makan apa?');
    } else if (msg === 'b') {
      setState(chatId, { step: 'input_nama', jenis: 'Minuman' });
      sendMessage(chatId, '🥤 Minum apa?');
    } else {
      sendMessage(chatId, 'Ketik a atau b ya 😊');
    }
    return;
  }

  if (state.step === 'input_nama') {
    const label = state.jenis === 'Minuman' ? `minum ${text.trim()}` : `makan ${text.trim()}`;
    setState(chatId, { ...state, step: 'input_tanggal', nama: text.trim() });
    sendMessage(chatId,
      `Kapan ${label}?\n\na. Hari ini\nb. Kemarin\nc. Kemarin lusa\nd. 3 hari lalu\n\nAtau ketik tanggal langsung:\n• 19/05  (tahun otomatis)\n• 19/05/2025`);
    return;
  }

  if (state.step === 'input_tanggal') {
    const pilihanMap = {
      a: 'hari ini',
      b: 'kemarin',
      c: 'kemarin lusa',
      d: '3 hari lalu'
    };

    // Kalau user ketik a/b/c/d, konversi dulu ke kata kunci
    const input = pilihanMap[msg] || text.trim();
    const tanggal = parseTanggal(input);

    if (!tanggal) {
      sendMessage(chatId,
        '⚠️ Format tidak dikenali.\n\nPilih:\na. Hari ini\nb. Kemarin\nc. Kemarin lusa\nd. 3 hari lalu\n\nAtau ketik tanggal:\n• 19/05\n• 19/05/2025');
      return;
    }

    setState(chatId, { ...state, step: 'input_jam', tanggal });
    sendMessage(chatId, `📅 Oke, ${tanggal}.\n\n🕐 Jam berapa? (contoh: 13.00)`);
    return;
  }

  if (state.step === 'input_jam') {
    setState(chatId, { ...state, step: 'pilih_kategori', jam: text.trim() });
    sendMessage(chatId, getKategoriPrompt(state.jenis));
    return;
  }

  if (state.step === 'pilih_kategori') {
    const kategoriMap = getKategoriMap(state.jenis);
    const kategori = kategoriMap[msg];
    if (!kategori) { sendMessage(chatId, state.jenis === 'Makanan' ? 'Pilih a, b, c, d, e, atau f ya 😊' : 'Pilih a, b, c, d, atau e ya 😊'); return; }
    const data = { ...state, kategori };
    saveToSheet(data);
    clearState(chatId);
    const icon = data.jenis === 'Minuman' ? '🥤' : '🍽️';
    sendMessage(chatId,
      `✅ Tersimpan!\n\n${icon} ${data.jenis}: ${data.nama}\n📅 ${data.tanggal}  🕐 ${data.jam}\n🏷️ ${kategori}\n\nKirim pesan lagi untuk rekap berikutnya.`);
    return;
  }

  if (state.step === 'pilih_rentang') {
    const rentangMap = { a: 'hari ini', b: 'minggu ini', c: 'bulan ini', d: 'semua' };
    const rentang = rentangMap[msg];
    if (!rentang) { sendMessage(chatId, 'Pilih a, b, c, atau d ya 😊'); return; }
    setState(chatId, { step: 'pilih_filter_jenis', rentang });
    sendMessage(chatId, '🍽️ Filter jenis?\n\na. Semua\nb. Makanan saja\nc. Minuman saja');
    return;
  }

  if (state.step === 'pilih_filter_jenis') {
    const jenisMap = { a: 'semua', b: 'makanan', c: 'minuman' };
    const jenis = jenisMap[msg];
    if (!jenis) { sendMessage(chatId, 'Pilih a, b, atau c ya 😊'); return; }
    setState(chatId, { ...state, step: 'pilih_filter_kategori', jenis });
    sendMessage(chatId,
      '🏷️ Filter kategori?\n\na. Semua\nb. Makanan Sehat\nc. Tinggi Kolesterol\nd. Fast Food\ne. Ultra Process Food\nf. Manis\ng. Kopi / Teh\nh. Jus / Smoothie\ni. Minuman manis\nj. Air putih\nk. Lainnya');
    return;
  }

  if (state.step === 'pilih_filter_kategori') {
    const katMap = {
      a: 'semua', b: 'makanan sehat', c: 'tinggi kolesterol', d: 'fast food',
      e: 'ultra process food', f: 'manis', g: 'kopi / teh', h: 'jus / smoothie',
      i: 'minuman manis', j: 'air putih', k: 'lainnya'
    };
    const kategori = katMap[msg];
    if (!kategori) { sendMessage(chatId, 'Pilih a–k ya 😊'); return; }
    const rekap = getRiwayat({ rentang: state.rentang, jenis: state.jenis, kategori });
    clearState(chatId);
    sendMessage(chatId, rekap);
    sendMessage(chatId, 'Kirim pesan lagi untuk lanjutkan 😊');
    return;
  }
}

// =============================================
// WEBHOOK ENTRY POINT
// =============================================
function doPost(e) {
  const update = JSON.parse(e.postData.contents);
  if (!update.message || !update.message.text) return;
  const chatId = update.message.chat.id;
  const text = update.message.text;
  if (text === '/start') { clearState(chatId); processMessage(chatId, ''); return; }
  processMessage(chatId, text);
}

// =============================================
// SETUP WEBHOOK (jalankan sekali saja)
// =============================================
function setWebhook() {
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/setWebhook?url=${WEB_APP_URL}`;
  const res = UrlFetchApp.fetch(url);
  Logger.log(res.getContentText());
}