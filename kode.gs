// === KONFIGURASI UTAMA ===
var scriptSet = PropertiesService.getScriptProperties();

// HUBUNGKAN DENGAN TELEGRAM, GOOGLE SHEET, GOOGLE DRIVE, DAN GEMINI AI
var token = '9191711738:AAGgbnjqz71N9RYSPCGxLy4VOjFaCs5z70Y'; // Token Bot Telegram
var geminiApiKey = "AQ.Ab8RN6LU8a-q9_vWzlciNEoIEigmBA9-llGKfpBwARiZ2YlgOA"; // API Key Gemini
var sheetID = "17eNVS_ilmHkx4B_ofqSpEt1r8_-1QAsA4By6F-qsUp0"; // ID Google Sheet
var sheetName = "mitigasi"; // Nama Tab Sheet
var webAppURL = "https://script.google.com/macros/s/AKfycbxLdC70IdFwuANdnyPH6zBwLPpeQ3zy5xZTHhl6k9mNe_nFP8zgnGGdKy6Zh7ecf_1J_g/exec"; // Web App URL setelah Deploy

// Folder Drive Utama Mitigasi Sungai (subfolder per Site ID akan dibuat di dalamnya)
var DRIVE_FOLDER_ID = "1TxtbxHhloQNTA5GhtYgvypRp_QJckR4D";
var defaultDriveFolderName = "iForte_Site_Mitigasi_Photos";

// SETTING DATA APA SAJA YANG AKAN DIINPUT
var dataInput = /\/No: (.*)\n\nProtelindo Site ID: (.*)\n\nSite ID: (.*)\n\nSite Name: (.*)\nName Tenant: (.*)\nlatitude: (.*)\nLongitude: (.*)\nTenant: (.*)\nPlan PM : (.*)\nKode Padlock : (.*)\nType Tower : (.*)\nPic Area : (.*)\nTim Patrol: (.*)\nLink Gmaps: (.*)/gmi;
var validasiData = /:\s{0,1}(.+)/ig;

// PESAN JIKA FORMAT DATA YANG DIKIRIM SALAH
var errorMessage = "😔 Format Anda Salah! Ketik /help untuk melihat daftar perintah.";

// URUTAN KOLOM DI GOOGLE SHEET MITIGASI (13 KOLOM)
var headerKolom = [
  "No",
  "Site ID PTI",
  "Site ID",
  "Site Name",
  "Latitude",
  "Longitude",
  "Nama Sungai Terdekat",
  "Jarak ke Sungai (Meter)",
  "Status Mitigasi",
  "Tenant",
  "Height",
  "Perkuatan",
  "Alamat"
];

// BATAS JUMLAH HASIL YANG DITAMPILKAN AGAR PESAN TELEGRAM TIDAK KEPANJANGAN
var maxHasilCari = 5;
var maxRiwayat = 10;
var defaultRiwayat = 5;

// ==========================================
// 1. FUNGSI INPUT DATA KE SPREADSHEET
// ==========================================

function tulis(dataInput) {
  var sheet = SpreadsheetApp.openById(sheetID).getSheetByName(sheetName);
  var lRow = sheet.getLastRow();
  sheet.appendRow(dataInput);
  Logger.log("Data ditulis pada baris: " + (lRow + 1));
}

function breakData(update) {
  var ret = errorMessage;
  var msg = update.message;
  var str = msg.text;
  var match = str.match(validasiData);

  if (match && match.length == 16) {
    for (var i = 0; i < match.length; i++) {
      match[i] = match[i].replace(':', '').trim();
    }

    ret = "😊 Data (<b>" + escapeHtml(match[0]) + "</b> - " + escapeHtml(match[3]) + ") Berhasil Saya Simpan. Terimakasih!.";

    var simpan = match;
    var nama = msg.from.first_name;
    if (msg.from.last_name) {
      nama += " " + msg.from.last_name;
    }

    simpan.unshift(nama);

    var waktu = jamConverter(msg.date);
    simpan.unshift(waktu);

    var tanggal = tanggalConverter(msg.date);
    simpan.unshift(tanggal);

    tulis(simpan);
  }
  return ret;
}

// ==========================================
// 2. FITUR PENCARIAN & RIWAYAT DATA
// ==========================================

function cariData(keyword) {
  var sheet = SpreadsheetApp.openById(sheetID).getSheetByName(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  var data = sheet.getRange(2, 1, lastRow - 1, headerKolom.length).getValues();
  var hasil = [];
  var kunci = keyword.toLowerCase().trim();

  for (var i = 0; i < data.length; i++) {
    var rowStr = data[i].join(' ').toLowerCase();
    if (rowStr.indexOf(kunci) !== -1) {
      hasil.push(data[i]);
    }
  }
  return hasil;
}

function formatBarisData(row) {
  var teks = "";

  for (var i = 0; i < headerKolom.length; i++) {
    var nilai = row[i];
    if (nilai === "" || nilai === null || nilai === undefined) {
      nilai = "-";
    }
    teks += "<b>" + headerKolom[i] + ":</b> " + escapeHtml(String(nilai)) + "\n";
  }

  var latitude = row[4];
  var longitude = row[5];

  if (latitude !== "" && longitude !== "" && latitude !== null && longitude !== null) {
    var lat = String(latitude).replace(",", ".").trim();
    var lon = String(longitude).replace(",", ".").trim();
    var linkMaps = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(lat + "," + lon);
    teks += "\n📍 <a href=\"" + linkMaps + "\"><b>BUKA GOOGLE MAPS</b></a>\n";
  } else {
    teks += "\n📍 Koordinat belum tersedia.\n";
  }

  return teks;
}

function ambilRiwayat(jumlah) {
  var sheet = SpreadsheetApp.openById(sheetID).getSheetByName(sheetName);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  var startRow = Math.max(2, lastRow - jumlah + 1);
  var jumlahBaris = lastRow - startRow + 1;
  var data = sheet.getRange(startRow, 1, jumlahBaris, headerKolom.length).getValues();

  return data.reverse();
}

function handleCari(keyword) {
  if (!keyword || keyword.trim() === "") {
    return "🔍 Contoh pemakaian: <code>/cari nama_atau_kata_kunci</code>";
  }

  var hasil = cariData(keyword);

  if (hasil.length === 0) {
    return "😔 Data dengan kata kunci \"<b>" + escapeHtml(keyword) + "</b>\" tidak ditemukan.";
  }

  var teks = "🔍 Ditemukan <b>" + hasil.length + "</b> data untuk \"" + escapeHtml(keyword) + "\":\n\n";
  var tampil = Math.min(hasil.length, maxHasilCari);

  for (var i = 0; i < tampil; i++) {
    teks += "— — — — —\n" + formatBarisData(hasil[i]);
  }
  teks += "— — — — —\n";

  if (hasil.length > maxHasilCari) {
    teks += "\n📌 Menampilkan " + maxHasilCari + " dari " + hasil.length + " hasil. Perkecil kata kunci untuk hasil lebih spesifik.";
  }

  return teks;
}

function handleRiwayat(jumlahStr) {
  var jumlah = jumlahStr ? parseInt(jumlahStr, 10) : defaultRiwayat;
  if (isNaN(jumlah) || jumlah < 1) jumlah = defaultRiwayat;
  if (jumlah > maxRiwayat) jumlah = maxRiwayat;

  var data = ambilRiwayat(jumlah);

  if (data.length === 0) {
    return "📭 Belum ada data yang tersimpan.";
  }

  var teks = "🗂️ <b>" + data.length + " Data Terakhir:</b>\n\n";
  for (var i = 0; i < data.length; i++) {
    teks += "— — — — —\n" + formatBarisData(data[i]);
  }
  teks += "— — — — —";

  return teks;
}

// ==========================================
// 3. FITUR CARI 5 SITE TERDEKAT (RULER LINE + JARAK PERJALANAN + GEMINI)
// ==========================================

function hitungRadiusRulerKm(lat1, lon1, lat2, lon2) {
  var R = 6378.137;
  var dLat = (lat2 - lat1) * Math.PI / 180;
  var dLon = (lon2 - lon1) * Math.PI / 180;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
          Math.sin(dLon / 2) * Math.sin(dLon / 2);
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function hitungJarakPerjalanan(lat1, lon1, lat2, lon2) {
  try {
    var directions = Maps.newDirectionFinder()
      .setOrigin(lat1, lon1)
      .setDestination(lat2, lon2)
      .setMode(Maps.DirectionFinder.Mode.DRIVING)
      .getDirections();

    if (directions && directions.routes && directions.routes.length > 0) {
      var leg = directions.routes[0].legs[0];
      var jarakTeks = leg.distance.text;
      var durasiTeks = leg.duration.text
        .replace(/hours?/g, "jam")
        .replace(/mins?/g, "mnt");

      return jarakTeks + " (~" + durasiTeks + ")";
    }
  } catch (e) {
    Logger.log("Maps Direction Error: " + e.toString());
  }
  return "Rute jalan tidak tersedia";
}

function cariSiteTerdekat(userLat, userLon) {
  var sites = ambilSemuaSiteJson();
  var hasil = [];

  for (var i = 0; i < sites.length; i++) {
    var s = sites[i];
    var lat = parseFloat(s.lat);
    var lon = parseFloat(s.lng);
    if (isNaN(lat) || isNaN(lon) || lat === 0 || lon === 0) continue;

    var jarakKm = hitungRadiusRulerKm(userLat, userLon, lat, lon);
    var jarakMeter = Math.round(jarakKm * 1000);
    var labelRuler = jarakKm < 1
      ? jarakMeter + " m (" + jarakKm.toFixed(2) + " km)"
      : jarakKm.toFixed(2) + " km (" + jarakMeter + " m)";

    hasil.push({
      protelindo_id: s.site_id_pti || s.prt_id || "-",
      site_id: s.site_id || "-",
      site_name: s.site_name || "Tanpa Nama",
      nama_tenant: s.nama_sungai_terdekat || "-",
      tenant: s.tenant || "-",
      status_mitigasi: s.status_mitigasi || "-",
      jarak_sungai: s.jarak_ke_sungai_meter || "-",
      perkuatan: s.perkuatan || "-",
      alamat: s.alamat || "-",
      lat: lat,
      lon: lon,
      jarak_km: parseFloat(jarakKm.toFixed(2)),
      radius_ruler: labelRuler,
      jarak_perjalanan: ""
    });
  }

  hasil.sort(function(a, b) {
    return a.jarak_km - b.jarak_km;
  });

  var top5 = hasil.slice(0, 5);

  for (var j = 0; j < top5.length; j++) {
    top5[j].jarak_perjalanan = hitungJarakPerjalanan(userLat, userLon, top5[j].lat, top5[j].lon);
  }

  return top5;
}

function cariSiteAcuan(keyword) {
  var sites = ambilSemuaSiteJson();
  if (!sites.length) return null;

  var kunci = keyword.toLowerCase().trim();
  var kandidatParsial = null;

  for (var i = 0; i < sites.length; i++) {
    var s = sites[i];
    var protelindoId = String(s.site_id_pti || s.prt_id || "").trim();
    var siteId = String(s.site_id || "").trim();
    var siteName = String(s.site_name || "").trim();
    var lat = parseFloat(s.lat);
    var lon = parseFloat(s.lng);

    if (isNaN(lat) || isNaN(lon) || lat === 0 || lon === 0) continue;

    if (
      protelindoId.toLowerCase() === kunci ||
      siteId.toLowerCase() === kunci ||
      siteName.toLowerCase() === kunci
    ) {
      return {
        protelindo_id: protelindoId || "-",
        site_id: siteId || "-",
        site_name: siteName || "Tanpa Nama",
        lat: lat,
        lon: lon
      };
    }

    if (
      !kandidatParsial &&
      (protelindoId.toLowerCase().indexOf(kunci) !== -1 ||
       siteId.toLowerCase().indexOf(kunci) !== -1 ||
       siteName.toLowerCase().indexOf(kunci) !== -1)
    ) {
      kandidatParsial = {
        protelindo_id: protelindoId || "-",
        site_id: siteId || "-",
        site_name: siteName || "Tanpa Nama",
        lat: lat,
        lon: lon
      };
    }
  }

  return kandidatParsial;
}

function prosesCariSiteTerdekatDariSite(bot, keyword) {
  if (!keyword || keyword.trim() === "") {
    return bot.replyWithForceReply("masukan site iforte yang terdekat");
  }

  var siteAcuan = cariSiteAcuan(keyword);
  if (!siteAcuan) {
    return bot.replyToSender("😔 Site acuan dengan kata kunci \"<b>" + escapeHtml(keyword) + "</b>\" tidak ditemukan atau koordinatnya kosong.");
  }

  bot.replyToSender(
    "🔍 <i>Titik Acuan: <b>" + escapeHtml(siteAcuan.site_name) + "</b> (<code>" + escapeHtml(siteAcuan.site_id) + "</code>)\n" +
    "Sedang mencari 5 site iforte terdekat di sekitarnya...</i>"
  );

  var sites = ambilSemuaSiteJson();
  var hasil = [];

  for (var i = 0; i < sites.length; i++) {
    var s = sites[i];
    var lat = parseFloat(s.lat);
    var lon = parseFloat(s.lng);

    if (!isNaN(lat) && !isNaN(lon) && lat !== 0 && lon !== 0) {
      var pId = s.site_id_pti || s.prt_id || "-";
      var sId = s.site_id || "-";
      var sName = s.site_name || "Tanpa Nama";

      if (
        (sId !== "-" && sId === siteAcuan.site_id) ||
        (pId !== "-" && pId === siteAcuan.protelindo_id) ||
        (lat === siteAcuan.lat && lon === siteAcuan.lon)
      ) {
        continue;
      }

      var jarakKm = hitungRadiusRulerKm(siteAcuan.lat, siteAcuan.lon, lat, lon);
      var jarakMeter = Math.round(jarakKm * 1000);
      var labelRuler = jarakKm < 1
        ? jarakMeter + " m (" + jarakKm.toFixed(2) + " km)"
        : jarakKm.toFixed(2) + " km (" + jarakMeter + " m)";

      hasil.push({
        protelindo_id: pId,
        site_id: sId,
        site_name: sName,
        nama_tenant: s.nama_sungai_terdekat || "-",
        tenant: s.tenant || "-",
        status_mitigasi: s.status_mitigasi || "-",
        jarak_sungai: s.jarak_ke_sungai_meter || "-",
        perkuatan: s.perkuatan || "-",
        alamat: s.alamat || "-",
        lat: lat,
        lon: lon,
        jarak_km: parseFloat(jarakKm.toFixed(2)),
        radius_ruler: labelRuler,
        jarak_perjalanan: ""
      });
    }
  }

  if (hasil.length === 0) {
    return bot.replyToSender("⚠️ Tidak ada data site lain di sekitar <b>" + escapeHtml(siteAcuan.site_name) + "</b>.");
  }

  hasil.sort(function(a, b) {
    return a.jarak_km - b.jarak_km;
  });

  var top5 = hasil.slice(0, 5);
  for (var j = 0; j < top5.length; j++) {
    top5[j].jarak_perjalanan = hitungJarakPerjalanan(siteAcuan.lat, siteAcuan.lon, top5[j].lat, top5[j].lon);
  }

  var headerInfo = "🏢 <b>Titik Acuan:</b> " + escapeHtml(siteAcuan.site_name) + " (<code>" + escapeHtml(siteAcuan.site_id) + "</code>)\n\n";
  var hasilPesan = formatDenganGemini(siteAcuan.lat, siteAcuan.lon, top5);
  return bot.replyToSender(headerInfo + hasilPesan);
}

function formatDenganGemini(userLat, userLon, daftarSite) {
  if (!geminiApiKey || geminiApiKey === "ISI_API_KEY_DARI_GOOGLE_AI_STUDIO") {
    return formatManualHtmlFallback(daftarSite);
  }

  try {
    var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + geminiApiKey;

    var prompt = "Saya teknisi lapangan di koordinat " + userLat + ", " + userLon + ".\n" +
      "Berikut adalah data JSON 5 site iForte terdekat dari database:\n" +
      JSON.stringify(daftarSite) + "\n\n" +
      "Buatkan pesan balasan singkat dan rapi untuk Telegram menggunakan format HTML (HANYA gunakan tag <b>, <i>, <code>, atau <a href=\"...\">). JANGAN gunakan format Markdown seperti ** atau #.\n" +
      "Untuk setiap site WAJIB tampilkan semua informasi berikut secara berurutan:\n" +
      "1. Nomor urut & <b>Site Name</b>\n" +
      "2. Jarak Perjalanan: <b>jarak_perjalanan</b>\n" +
      "3. Radius Ruler Line: <b>radius_ruler</b>\n" +
      "4. Protelindo Site ID: <code>protelindo_id</code>\n" +
      "5. Site ID: <code>site_id</code>\n" +
      "6. Sungai Terdekat: nama_tenant\n" +
      "7. Tenant: tenant\n" +
      "8. Link navigasi: <a href=\"https://www.google.com/maps/dir/?api=1&destination=LAT,LON\">📍 Buka Navigasi Google Maps</a>";

    var payload = {
      contents: [{ parts: [{ text: prompt }] }]
    };

    var res = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    if (res.getResponseCode() === 200) {
      var json = JSON.parse(res.getContentText());
      if (json.candidates && json.candidates.length > 0) {
        return json.candidates[0].content.parts[0].text;
      }
    } else {
      Logger.log("Gemini API Error: " + res.getContentText());
    }
  } catch (e) {
    Logger.log("Exception Gemini: " + e.toString());
  }

  return formatManualHtmlFallback(daftarSite);
}

function formatManualHtmlFallback(daftarSite) {
  var pesan = "📍 <b>5 Site iForte Terdekat dari Lokasi Anda:</b>\n\n";
  for (var i = 0; i < daftarSite.length; i++) {
    var s = daftarSite[i];
    var linkMaps = "https://www.google.com/maps/dir/?api=1&destination=" + s.lat + "," + s.lon;
    pesan += (i + 1) + ". <b>" + escapeHtml(s.site_name) + "</b>\n";
    pesan += "   • <b>Jarak Perjalanan:</b> " + escapeHtml(s.jarak_perjalanan) + "\n";
    pesan += "   • <b>Radius Ruler Line:</b> " + escapeHtml(s.radius_ruler) + "\n";
    pesan += "   • <b>Site ID PTI:</b> <code>" + escapeHtml(s.protelindo_id) + "</code>\n";
    pesan += "   • <b>Site ID:</b> <code>" + escapeHtml(s.site_id) + "</code>\n";
    pesan += "   • <b>Sungai Terdekat:</b> " + escapeHtml(s.nama_tenant) + "\n";
    pesan += "   • <b>Tenant:</b> " + escapeHtml(s.tenant) + "\n";
    pesan += "   • <a href=\"" + linkMaps + "\">🗺️ Buka Rute Google Maps</a>\n\n";
  }
  return pesan;
}

// ==========================================
// 4. HELPER KONVERSI & ESCAPE HTML
// ==========================================

function tanggalConverter(UNIX_timestamp) {
  var a = new Date(UNIX_timestamp * 1000);
  var months = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  var year = a.getFullYear();
  var month = months[a.getMonth()];
  var date = String(a.getDate()).padStart(2, '0');
  return date + '/' + month + '/' + year;
}

function jamConverter(UNIX_timestamp) {
  var a = new Date(UNIX_timestamp * 1000);
  var hour = String(a.getHours()).padStart(2, '0');
  var min = String(a.getMinutes()).padStart(2, '0');
  var sec = String(a.getSeconds()).padStart(2, '0');
  return hour + ':' + min + ':' + sec;
}

function escapeHtml(text) {
  var map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return String(text).replace(/[&<>"']/g, function(m) {
    return map[m];
  });
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ==========================================
// 4B. HELPER GOOGLE DRIVE (SUBFOLDER PER SITE DI FOLDER ID UTAMA)
// ==========================================

function extractDriveFolderId_(input) {
  var raw = String(input || "").trim();
  if (!raw) return DRIVE_FOLDER_ID;
  var match = raw.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  return raw;
}

function getRootDriveFolder_(folderIdOrUrl) {
  var targetId = extractDriveFolderId_(folderIdOrUrl || DRIVE_FOLDER_ID);
  try {
    return DriveApp.getFolderById(targetId);
  } catch (err) {
    return DriveApp.getFolderById(DRIVE_FOLDER_ID);
  }
}

function sanitizeSiteFolderName_(siteId) {
  var clean = String(siteId || "TANPA_SITE_ID")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, "_")
    .trim();
  return clean || "TANPA_SITE_ID";
}

function getOrCreateSiteSubfolder_(siteId, folderIdOrUrl) {
  var rootFolder = getRootDriveFolder_(folderIdOrUrl);
  var subFolderName = sanitizeSiteFolderName_(siteId);
  var iter = rootFolder.getFoldersByName(subFolderName);
  if (iter.hasNext()) {
    return iter.next();
  }
  return rootFolder.createFolder(subFolderName);
}

function testDriveFolder() {
  var folder = getRootDriveFolder_(DRIVE_FOLDER_ID);
  Logger.log("Folder OK: " + folder.getName() + " | ID: " + folder.getId());
  var sub = getOrCreateSiteSubfolder_("TEST_SITE", DRIVE_FOLDER_ID);
  Logger.log("Subfolder OK: " + sub.getName() + " | URL: " + sub.getUrl());
}

function uploadPhotoToDrive_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var siteId = String(payload.site_id || "").trim();
    var category = String(payload.category || "Foto Mitigasi Sungai").trim();
    var folderIdOrUrl = payload.folderId || payload.folder_id || DRIVE_FOLDER_ID;
    var mimeType = String(payload.mimeType || "image/jpeg").trim();
    var base64Data = String(payload.base64 || "");

    if (!siteId || !base64Data) {
      return { ok: false, error: "site_id atau data foto kosong" };
    }

    if (base64Data.indexOf(",") !== -1) {
      base64Data = base64Data.split(",")[1];
    }

    var safeSiteFolderName = sanitizeSiteFolderName_(siteId);
    var fileName = String(
      payload.fileName ||
      (safeSiteFolderName + "_" + category.replace(/\s+/g, "_") + "_" + Date.now() + ".jpg")
    ).trim();

    var siteFolder = getOrCreateSiteSubfolder_(siteId, folderIdOrUrl);
    var blob = Utilities.newBlob(Utilities.base64Decode(base64Data), mimeType, fileName);
    var file = siteFolder.createFile(blob);

    var metaDesc = JSON.stringify({
      site_id: siteId,
      subfolder: safeSiteFolderName,
      category: category,
      uploadedAt: new Date().toISOString()
    });
    file.setDescription(metaDesc);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    var fileId = file.getId();
    var photoObj = {
      id: fileId,
      name: file.getName(),
      site_id: siteId,
      subfolder: safeSiteFolderName,
      folderId: siteFolder.getId(),
      folderUrl: siteFolder.getUrl(),
      category: category,
      date: Utilities.formatDate(new Date(), "Asia/Jakarta", "dd/MM/yyyy HH:mm"),
      url: "https://drive.google.com/uc?export=view&id=" + fileId,
      thumbUrl: "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w600",
      viewUrl: file.getUrl()
    };

    return {
      ok: true,
      data: photoObj,
      photo: photoObj
    };
  } finally {
    lock.releaseLock();
  }
}

function listSitePhotosFromDrive_(siteId, folderIdOrUrl) {
  if (!siteId) return [];

  var rootFolder = getRootDriveFolder_(folderIdOrUrl);
  var subFolderName = sanitizeSiteFolderName_(siteId);
  var siteIter = rootFolder.getFoldersByName(subFolderName);
  if (!siteIter.hasNext()) return [];

  var folder = siteIter.next();
  var files = folder.getFiles();
  var list = [];

  while (files.hasNext()) {
    var f = files.next();
    if (String(f.getMimeType()).indexOf("image/") !== 0) continue;

    var category = "Foto Mitigasi Sungai";
    try {
      var desc = JSON.parse(f.getDescription() || "{}");
      if (desc.category) category = desc.category;
    } catch (e) {}

    var fileId = f.getId();
    list.push({
      id: fileId,
      name: f.getName(),
      site_id: siteId,
      subfolder: subFolderName,
      folderUrl: folder.getUrl(),
      category: category,
      date: Utilities.formatDate(f.getDateCreated(), "Asia/Jakarta", "dd/MM/yyyy HH:mm"),
      createdMs: f.getDateCreated().getTime(),
      url: "https://drive.google.com/uc?export=view&id=" + fileId,
      thumbUrl: "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w600",
      viewUrl: f.getUrl()
    });
  }

  list.sort(function(a, b) {
    return b.createdMs - a.createdMs;
  });

  return list;
}

// ==========================================
// 5. WEBHOOK, JSON ENDPOINT & ROUTING BOT TELEGRAM
// ==========================================

function ambilSemuaSiteJson() {
  var sheet = SpreadsheetApp.openById(sheetID).getSheetByName(sheetName);
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(sheet.getLastColumn(), 13);
  if (lastRow < 2) return [];

  var data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = data[0].map(function(h) {
    return String(h || "").trim().toLowerCase();
  });

  function colIdx(candidates, fallback) {
    for (var c = 0; c < candidates.length; c++) {
      var idx = headers.indexOf(candidates[c]);
      if (idx !== -1) return idx;
    }
    return fallback;
  }

  var iNo = colIdx(["no"], 0);
  var iPrt = colIdx(["site id pti", "protelindo site id", "prt_id"], 1);
  var iSiteId = colIdx(["site id", "site_id"], 2);
  var iSiteName = colIdx(["site name", "site_name"], 3);
  var iLat = colIdx(["latitude", "lat"], 4);
  var iLng = colIdx(["longitude", "lng", "lon"], 5);
  var iSungai = colIdx(["nama sungai terdekat", "sungai"], 6);
  var iJarakSungai = colIdx(["jarak ke sungai (meter)", "jarak sungai", "jarak"], 7);
  var iStatusMitigasi = colIdx(["status mitigasi", "mitigasi"], 8);
  var iTenant = colIdx(["tenant"], 9);
  var iHeight = colIdx(["height", "total height"], 10);
  var iPerkuatan = colIdx(["perkuatan", "status perkuatan"], 11);
  var iAlamat = colIdx(["alamat", "address"], 12);

  var hasil = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var rawLat = row[iLat] !== undefined && row[iLat] !== null ? String(row[iLat]).replace(",", ".").trim() : "";
    var rawLon = row[iLng] !== undefined && row[iLng] !== null ? String(row[iLng]).replace(",", ".").trim() : "";
    var lat = parseFloat(rawLat);
    var lon = parseFloat(rawLon);

    var noVal = row[iNo] !== undefined && row[iNo] !== null ? String(row[iNo]).trim() : "";
    var prtId = row[iPrt] !== undefined && row[iPrt] !== null ? String(row[iPrt]).trim() : "";
    var siteId = row[iSiteId] !== undefined && row[iSiteId] !== null ? String(row[iSiteId]).trim() : "";
    var siteName = row[iSiteName] !== undefined && row[iSiteName] !== null ? String(row[iSiteName]).trim() : "";
    var sungai = row[iSungai] !== undefined && row[iSungai] !== null ? String(row[iSungai]).trim() : "";
    var jarakSungai = row[iJarakSungai] !== undefined && row[iJarakSungai] !== null ? String(row[iJarakSungai]).trim() : "";
    var statusMitigasi = row[iStatusMitigasi] !== undefined && row[iStatusMitigasi] !== null ? String(row[iStatusMitigasi]).trim() : "";
    var tenant = row[iTenant] !== undefined && row[iTenant] !== null ? String(row[iTenant]).trim() : "";
    var height = row[iHeight] !== undefined && row[iHeight] !== null ? String(row[iHeight]).trim() : "";
    var perkuatan = row[iPerkuatan] !== undefined && row[iPerkuatan] !== null ? String(row[iPerkuatan]).trim() : "";
    var alamat = row[iAlamat] !== undefined && row[iAlamat] !== null ? String(row[iAlamat]).trim() : "";

    var siteIdLower = siteId.toLowerCase();
    var siteNameLower = siteName.toLowerCase();
    var tenantLower = tenant.toLowerCase();

    if (
      rawLat.toLowerCase() === "latitude" ||
      rawLon.toLowerCase() === "longitude" ||
      siteIdLower === "site id" ||
      siteNameLower === "site name" ||
      tenantLower === "tenant" ||
      (!siteId && !siteName && !prtId) ||
      isNaN(lat) || isNaN(lon) || lat === 0 || lon === 0
    ) continue;

    hasil.push({
      no: noVal || "",
      site_id_pti: prtId || "-",
      prt_id: prtId || "-",
      site_id: siteId || "-",
      site_name: siteName || "Tanpa Nama",
      lat: lat,
      lng: lon,
      nama_sungai_terdekat: sungai || "-",
      jarak_ke_sungai_meter: jarakSungai || "-",
      status_mitigasi: statusMitigasi || "-",
      tenant: tenant || "-",
      height: height || "-",
      total_height: height || "-",
      perkuatan: perkuatan || "-",
      status_perkuatan: perkuatan || "-",
      alamat: alamat || "-"
    });
  }

  return hasil;
}

function updateSiteContactInSheet(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var sheet = SpreadsheetApp.openById(sheetID).getSheetByName(sheetName);
    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    if (lastRow < 2) {
      return { ok: false, error: "Sheet kosong" };
    }

    var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var headers = values[0].map(function(h) {
      return String(h || "").trim().toLowerCase().replace(/\s+/g, "_");
    });

    var siteIdCol = headers.indexOf("site_id");
    var prtIdCol = headers.indexOf("site_id_pti");
    if (prtIdCol === -1) prtIdCol = headers.indexOf("protelindo_site_id");
    if (prtIdCol === -1) prtIdCol = headers.indexOf("prt_id");
    var siteNameCol = headers.indexOf("site_name");
    var patrolCol = headers.indexOf("tim_patrol");

    if (siteIdCol === -1) siteIdCol = 2;
    if (prtIdCol === -1) prtIdCol = 1;
    if (siteNameCol === -1) siteNameCol = 3;

    var targetSiteId = String(payload.site_id || "").trim();
    var targetPrtId = String(payload.prt_id || "").trim();
    var targetSiteName = String(payload.site_name || "").trim();
    var targetRow = -1;

    for (var r = 1; r < values.length; r++) {
      var rowSiteId = String(values[r][siteIdCol] || "").trim();
      var rowPrtId = String(values[r][prtIdCol] || "").trim();
      var rowSiteName = String(values[r][siteNameCol] || "").trim();

      if (
        (targetSiteId && targetSiteId !== "-" && rowSiteId === targetSiteId) ||
        (targetPrtId && targetPrtId !== "-" && rowPrtId === targetPrtId) ||
        (targetSiteName && rowSiteName === targetSiteName)
      ) {
        targetRow = r + 1;
        break;
      }
    }

    if (targetRow === -1) {
      return { ok: false, error: "Baris site tidak ditemukan di sheet " + sheetName };
    }

    if (patrolCol === -1) {
      return { ok: false, error: "Kolom Tim Patrol tidak ada di sheet mitigasi (13 kolom)" };
    }

    if (payload.timPatrol !== undefined) {
      sheet.getRange(targetRow, patrolCol + 1).setValue(String(payload.timPatrol).trim());
    }

    return {
      ok: true,
      row: targetRow,
      col: patrolCol + 1,
      site_id: targetSiteId,
      tim_patrol: String(payload.timPatrol || "").trim()
    };
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  var action = e && e.parameter ? e.parameter.action : "";

  if (action === "sites") {
    var sites = ambilSemuaSiteJson();
    return jsonResponse({
      ok: true,
      updatedAt: new Date().toISOString(),
      total: sites.length,
      data: sites
    });
  }

  if (action === "photos") {
    var siteId = e.parameter.site_id || "";
    var folderIdOrUrl = e.parameter.folder_id || e.parameter.folder || DRIVE_FOLDER_ID;
    var photos = listSitePhotosFromDrive_(siteId, folderIdOrUrl);
    return jsonResponse({
      ok: true,
      site_id: siteId,
      total: photos.length,
      data: photos
    });
  }

  return HtmlService.createHtmlOutput("Hey there! Datasite IFORTE Bot is active.");
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: "Empty POST payload" });
    }

    var body = JSON.parse(e.postData.contents);

    if (body && body.action === "update_site_contact") {
      var resUpdate = updateSiteContactInSheet(body);
      return jsonResponse(resUpdate);
    }

    if (body && body.action === "upload_photo") {
      var resUpload = uploadPhotoToDrive_(body);
      return jsonResponse(resUpload);
    }

    if (body && body.message) {
      var update = body;
      var bot = new Bot(token, update);

      if (update.message.location) {
        var lat = update.message.location.latitude;
        var lon = update.message.location.longitude;

        bot.replyToSender("🔍 <i>Sedang mencari 5 site iForte terdekat dan menghitung rute perjalanan...</i>");

        var terdekat = cariSiteTerdekat(lat, lon);
        if (terdekat.length === 0) {
          bot.replyToSender("⚠️ Data koordinat site tidak ditemukan pada sheet <b>" + sheetName + "</b>.");
          return jsonResponse({ ok: true });
        }

        var hasilPesan = formatDenganGemini(lat, lon, terdekat);
        bot.replyToSender(hasilPesan);
        return jsonResponse({ ok: true });
      }

      if (update.message.text) {
        if (
          update.message.reply_to_message &&
          update.message.reply_to_message.text &&
          update.message.reply_to_message.text.trim().toLowerCase() === "masukan site iforte yang terdekat"
        ) {
          prosesCariSiteTerdekatDariSite(bot, update.message.text);
          return jsonResponse({ ok: true });
        }

        var bus = new CommandBus();

        bus.on(/\/start/i, function() {
          this.replyToSender(
            "<b>Selamat Datang, Perkenalkan Saya Datasite IFORTE 😀</b>\n\n" +
            "Anda dapat mengirim <b>Share Location</b> (📎 > Location) kapan saja untuk mencari 5 site terdekat, atau ketik /help untuk melihat perintah lainnya."
          );
        });

        bus.on(/^[\/!]test/i, function() {
          this.replyToSender("<b>Aman Terkendali 😉</b>");
        });

        bus.on(/^[\/!]format/i, function() {
          this.replyToSender(
            "<b>No :</b>\n" +
            "<b>Site ID PTI :</b>\n" +
            "<b>Site ID :</b>\n" +
            "<b>Site Name :</b>\n" +
            "<b>Latitude :</b>\n" +
            "<b>Longitude :</b>\n" +
            "<b>Nama Sungai Terdekat :</b>\n" +
            "<b>Jarak ke Sungai (Meter) :</b>\n" +
            "<b>Status Mitigasi :</b>\n" +
            "<b>Tenant :</b>\n" +
            "<b>Height :</b>\n" +
            "<b>Perkuatan :</b>\n" +
            "<b>Alamat :</b>"
          );
        });

        bus.on(/^[\/!]hallo/i, function() {
          this.replyToSender("<b>Hallo Kak Semoga Harimu Menyenangkan 🥰</b>");
        });

        bus.on(/^[\/!]carisite(?:\s+(.+))?$/i, function(keyword) {
          prosesCariSiteTerdekatDariSite(this, keyword);
        });

        bus.on(/^[\/!]cari(?:\s+(.+))?$/i, function(keyword) {
          var teks = handleCari(keyword);
          this.replyToSender(teks);
        });

        bus.on(/^[\/!]riwayat(?:\s+(\d+))?$/i, function(jumlah) {
          var teks = handleRiwayat(jumlah);
          this.replyToSender(teks);
        });

        bus.on(/^[\/!]help/i, function() {
          this.replyToSender(
            "<b>📋 Daftar Perintah Datasite IFORTE:</b>\n\n" +
            "📍 <b>Kirim Lokasi (Share Location)</b> - Cari 5 site terdekat dari lokasi GPS Anda\n" +
            "🏢 /carisite - Cari 5 site terdekat dari site tertentu (pop-up masukan site)\n" +
            "📝 /format - Lihat format 13 kolom mitigasi\n" +
            "🔍 /cari &lt;kata kunci&gt; - Cari data site di database\n" +
            "🗂️ /riwayat [jumlah] - Lihat data terakhir (maks " + maxRiwayat + ")\n" +
            "✅ /test - Cek status bot aktif\n" +
            "👋 /hallo - Sapa bot"
          );
        });

        bus.on(validasiData, function() {
          var rtext = breakData(update);
          this.replyToSender(rtext);
        });

        bot.register(bus);
        bot.process();
      }
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    Logger.log("Error di doPost: " + err.toString());
    return jsonResponse({ ok: false, error: err.toString() });
  }
}

function setWebhook() {
  var bot = new Bot(token, {});
  var result = bot.request('setWebhook', {
    url: webAppURL
  });
  Logger.log(ScriptApp.getService().getUrl());
  Logger.log(result);
}

// ==========================================
// 6. CLASS BOT & COMMANDBUS
// ==========================================

function Bot(token, update) {
  this.token = token;
  this.update = update;
  this.handlers = [];
}

Bot.prototype.register = function(handler) {
  this.handlers.push(handler);
};

Bot.prototype.process = function() {
  for (var i in this.handlers) {
    var event = this.handlers[i];
    var result = event.condition(this);
    if (result) {
      return event.handle(this);
    }
  }
};

Bot.prototype.request = function(method, data) {
  var options = {
    'method': 'post',
    'contentType': 'application/json',
    'payload': JSON.stringify(data),
    'muteHttpExceptions': true
  };

  var response = UrlFetchApp.fetch('https://api.telegram.org/bot' + this.token + '/' + method, options);

  if (response.getResponseCode() == 200) {
    return JSON.parse(response.getContentText());
  } else {
    Logger.log("Telegram API Error (" + method + "): " + response.getContentText());
  }

  return false;
};

Bot.prototype.replyToSender = function(text) {
  var payload = {
    'chat_id': this.update.message.chat.id,
    'parse_mode': 'HTML',
    'reply_to_message_id': this.update.message.message_id,
    'disable_web_page_preview': true,
    'text': text
  };

  var res = this.request('sendMessage', payload);

  if (!res) {
    delete payload.parse_mode;
    return this.request('sendMessage', payload);
  }
  return res;
};

Bot.prototype.replyWithForceReply = function(text) {
  return this.request('sendMessage', {
    'chat_id': this.update.message.chat.id,
    'reply_to_message_id': this.update.message.message_id,
    'text': text,
    'reply_markup': {
      'force_reply': true,
      'selective': true,
      'input_field_placeholder': 'Ketik Site ID atau Site Name...'
    }
  });
};

function CommandBus() {
  this.commands = [];
}

CommandBus.prototype.on = function(regexp, callback) {
  this.commands.push({ 'regexp': regexp, 'callback': callback });
};

CommandBus.prototype.condition = function(bot) {
  return bot.update.message && bot.update.message.text && bot.update.message.text.charAt(0) === '/';
};

CommandBus.prototype.handle = function(bot) {
  for (var i in this.commands) {
    var cmd = this.commands[i];
    var tokens = cmd.regexp.exec(bot.update.message.text);
    if (tokens != null) {
      return cmd.callback.apply(bot, tokens.splice(1));
    }
  }
  return bot.replyToSender(errorMessage);
};