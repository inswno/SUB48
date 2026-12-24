/**
 * SURABAYA48 — Google Apps Script Web App Backend V2 (Bi-Directional Cloud Sync)
 * ============================================================================
 * Cara Pasang (1x saja, gratis):
 * 1. Buka Google Sheets baru (https://sheets.new), beri nama: "SURABAYA48 Database".
 * 2. Klik menu: Ekstensi (Extensions) → Apps Script.
 * 3. Hapus seluruh kode bawaan, lalu tempel (paste) seluruh isi file Code.gs ini.
 * 4. Klik Simpan (Ctrl+S).
 * 5. (Opsional) Pilih fungsi "setupDatabase" di toolbar lalu klik Jalankan (Run)
 *    untuk merapikan header & warna 15 tab sekaligus.
 * 6. Klik Terapkan (Deploy) → Deployment baru (New deployment).
 * 7. Pilih Jenis: Aplikasi Web (Web app).
 *    - Jalankan sebagai (Execute as): Saya (Me)
 *    - Siapa yang memiliki akses (Who has access): Siapa saja (Anyone)
 * 8. Klik Terapkan (Deploy) → izinkan akses akun Google Anda.
 * 9. Salin URL Web App yang berakhiran "/exec".
 * 10. Masukkan URL tersebut 1x di pengaturan Spreadsheet pada aplikasi SURABAYA48
 *     (atau simpan di Environment Variable / Secret: GSHEETS_WEBAPP_URL).
 *     Setelah terhubung, SEMUA browser otomatis membaca & menulis data yang sama
 *     langsung ke Google Sheets tanpa localStorage dan tanpa salin link!
 *
 * Fitur V2:
 * - Sinkronisasi 2 arah (Browser <-> Server <-> Google Sheets).
 * - Deteksi otomatis edit langsung di tab Google Sheets (trigger onEdit + checksum).
 * - LockService anti-bentrok saat banyak browser menulis bersamaan.
 * - Deteksi revisi otomatis (optimistic concurrency) agar data tidak saling menimpa.
 * - 13 tab rapi untuk dibaca + tab "_Backup" (chunk 40.000 karakter) & "_Meta".
 */

var BACKUP_CHUNK_SIZE = 40000;
var SYNC_TABS = [
  "Ringkasan",
  "Members",
  "Tracklist",
  "Teater",
  "Jadwal",
  "Events",
  "MnG",
  "Birthday",
  "Birthday_MnG",
  "Sousenkyo",
  "Janken",
  "Shuffle_History",
  "Team_Mgmt",
  "_Backup",
  "_Meta"
];

var READABLE_HEADER_MAP = {
  Members: ["ID", "Nama Lengkap", "Panggilan", "Generasi", "Team Saat Ini", "Tanggal Lahir", "Tanggal Join", "Tanggal Graduate", "Tipe Keluar", "Kapten SUB48", "Kapten Team", "Center", "Histori Team"],
  Tracklist: ["ID", "Tipe", "Nomor", "Judul", "Tanggal Rilis", "Jumlah Lagu", "Center Utama"],
  Teater: ["ID", "Kategori", "Judul Setlist", "Total Lagu", "Total Show (Jadwal)"],
  Jadwal: ["ID", "Tanggal", "Jam", "Tipe Show", "Setlist", "Tim", "Catatan"],
  Events: ["ID", "Judul", "Tanggal", "Lokasi", "Jumlah Track / Sesi"],
  MnG: ["ID", "Judul", "Tanggal", "Lokasi", "Jumlah Track / Sesi"],
  Birthday: ["ID", "Judul", "Tanggal", "Lokasi", "Jumlah Track / Sesi"],
  Birthday_MnG: ["ID", "Judul", "Tanggal", "Lokasi", "Jumlah Track / Sesi"],
  Sousenkyo: ["ID", "Judul", "Tanggal", "Lokasi", "Jumlah Track / Sesi"],
  Janken: ["ID", "Judul", "Tanggal", "Lokasi", "Jumlah Track / Sesi"],
  Shuffle_History: ["ID", "Judul", "Tanggal", "Total Perubahan", "Promosi", "Transfer", "Demosi", "Ringkasan"],
  Team_Mgmt: ["Key", "Value (JSON)"]
};

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function ensureAllSheets(ss) {
  for (var i = 0; i < SYNC_TABS.length; i++) {
    getOrCreateSheet(ss, SYNC_TABS[i]);
  }
}

function styleHeaderRow(sheet, colCount) {
  if (!sheet || colCount < 1) return;
  try {
    var range = sheet.getRange(1, 1, 1, colCount);
    range.setBackground("#0E5A3A");
    range.setFontColor("#FFFFFF");
    range.setFontWeight("bold");
    range.setHorizontalAlignment("left");
    sheet.setFrozenRows(1);
  } catch (e) {}
}

/**
 * Jalankan manual 1x (opsional) untuk membuat & merapikan seluruh 15 tab.
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureAllSheets(ss);
  var keys = Object.keys(READABLE_HEADER_MAP);
  for (var i = 0; i < keys.length; i++) {
    var name = keys[i];
    var sh = getOrCreateSheet(ss, name);
    var headers = READABLE_HEADER_MAP[name];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
    styleHeaderRow(sh, headers.length);
  }
  var ringkasan = getOrCreateSheet(ss, "Ringkasan");
  if (ringkasan.getLastRow() === 0) {
    ringkasan.getRange(1, 1, 3, 2).setValues([
      ["Portal", "SURABAYA48 Database Portal"],
      ["Revisi", 0],
      ["Terakhir Diperbarui (ISO)", new Date().toISOString()]
    ]);
  }
  styleHeaderRow(ringkasan, 2);
  var meta = readMeta(ss);
  if (!meta.updatedAt) {
    writeMeta(ss, {
      revision: 0,
      updatedAt: new Date().toISOString(),
      clientId: "setup",
      lastSummary: "Database initialized",
      sheetHash: ""
    });
  }
  return "OK: 15 tab SURABAYA48 siap digunakan.";
}

function readMeta(ss) {
  var sheet = getOrCreateSheet(ss, "_Meta");
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return { revision: 0, updatedAt: "", clientId: "", lastSummary: "", sheetHash: "" };
  }
  var values = sheet.getRange(1, 1, lastRow, 2).getValues();
  var meta = { revision: 0, updatedAt: "", clientId: "", lastSummary: "", sheetHash: "" };
  for (var i = 1; i < values.length; i++) {
    var k = String(values[i][0] || "").trim();
    var v = values[i][1];
    if (k === "revision") meta.revision = Number(v) || 0;
    else if (k === "updatedAt") meta.updatedAt = String(v || "");
    else if (k === "clientId") meta.clientId = String(v || "");
    else if (k === "lastSummary") meta.lastSummary = String(v || "");
    else if (k === "sheetHash") meta.sheetHash = String(v || "");
  }
  return meta;
}

function writeMeta(ss, meta) {
  var sheet = getOrCreateSheet(ss, "_Meta");
  sheet.clearContents();
  sheet.getRange(1, 1, 6, 2).setValues([
    ["Key", "Value"],
    ["revision", Number(meta.revision) || 0],
    ["updatedAt", String(meta.updatedAt || new Date().toISOString())],
    ["clientId", String(meta.clientId || "")],
    ["lastSummary", String(meta.lastSummary || "")],
    ["sheetHash", String(meta.sheetHash || "")]
  ]);
  styleHeaderRow(sheet, 2);
}

function simpleHash(str) {
  var h = 2166136261;
  var s = String(str || "");
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  }
  return ("00000000" + (h >>> 0).toString(16)).slice(-8);
}

function computeMembersSheetMatrix(ss) {
  var mSheet = ss.getSheetByName("Members");
  if (!mSheet || mSheet.getLastRow() < 2) return [];
  var colCount = Math.min(20, Math.max(13, mSheet.getLastColumn()));
  return mSheet.getRange(1, 1, mSheet.getLastRow(), colCount).getValues();
}

function computeSheetHash(ss) {
  var rows = computeMembersSheetMatrix(ss);
  return simpleHash(JSON.stringify(rows));
}

function parseBoolCell(val) {
  var s = String(val || "").trim().toLowerCase();
  return s === "ya" || s === "yes" || s === "true" || s === "1" || s === "y";
}

function formatDateCell(val) {
  if (val === null || val === undefined || val === "") return "";
  if (Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())) {
    var y = val.getFullYear();
    var m = ("0" + (val.getMonth() + 1)).slice(-2);
    var d = ("0" + val.getDate()).slice(-2);
    return y + "-" + m + "-" + d;
  }
  return String(val).trim();
}

function parseHistoryText(text, currentTeam) {
  var s = String(text || "").trim();
  if (!s) {
    return currentTeam ? [{ team: currentTeam, date: "", note: "Import Spreadsheet" }] : [];
  }
  var parts = s.split(/\s*->\s*|\s*→\s*/);
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var item = parts[i].trim();
    if (!item) continue;
    var team = item;
    var date = "";
    var note = "";
    var dashIdx = item.indexOf(" - ");
    if (dashIdx >= 0) {
      note = item.slice(dashIdx + 3).trim();
      team = item.slice(0, dashIdx).trim();
    }
    var m = team.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (m) {
      team = m[1].trim();
      date = m[2].trim();
    }
    if (team) out.push({ team: team, date: date, note: note });
  }
  return out;
}

function mergeMembersFromSheetIntoSnapshot(ss, snapshot) {
  var rows = computeMembersSheetMatrix(ss);
  if (!rows || rows.length < 2) return { snapshot: snapshot, changed: false, count: 0 };

  var headers = rows[0].map(function (h) { return String(h || "").trim().toLowerCase(); });
  function findCol(aliases) {
    for (var i = 0; i < aliases.length; i++) {
      var a = aliases[i];
      for (var c = 0; c < headers.length; c++) {
        if (headers[c] === a || headers[c].indexOf(a) !== -1) return c;
      }
    }
    return -1;
  }

  var idxId = findCol(["id"]);
  var idxFull = findCol(["nama lengkap", "full name", "fullname", "nama"]);
  var idxNick = findCol(["panggilan", "nickname", "nick"]);
  var idxGen = findCol(["generasi", "gen"]);
  var idxTeam = findCol(["team saat ini", "current team", "team", "tim"]);
  var idxDob = findCol(["tanggal lahir", "dob", "lahir"]);
  var idxJoin = findCol(["tanggal join", "join"]);
  var idxGrad = findCol(["tanggal graduate", "grad"]);
  var idxExit = findCol(["tipe keluar", "exit"]);
  var idxSubCap = findCol(["kapten sub48", "sub48 captain"]);
  var idxTeamCap = findCol(["kapten team", "team captain"]);
  var idxCenter = findCol(["center"]);
  var idxHist = findCol(["histori", "history"]);

  var existingList = (snapshot && Array.isArray(snapshot.members)) ? snapshot.members : [];
  var byId = {};
  var byName = {};
  for (var ei = 0; ei < existingList.length; ei++) {
    var em = existingList[ei] || {};
    if (em.id) byId[String(em.id)] = em;
    var nk = String(em.fullName || em.nickName || "").trim().toLowerCase();
    if (nk) byName[nk] = em;
  }

  var merged = [];
  for (var r = 1; r < rows.length; r++) {
    var row = rows[r];
    var fullName = idxFull >= 0 ? String(row[idxFull] || "").trim() : "";
    var nickName = idxNick >= 0 ? String(row[idxNick] || "").trim() : "";
    if (!fullName && !nickName) continue;
    if (!fullName) fullName = nickName;
    if (!nickName) nickName = fullName.split(/\s+/)[0];

    var rawId = idxId >= 0 ? String(row[idxId] || "").trim() : "";
    var prev = (rawId && byId[rawId]) || byName[fullName.toLowerCase()] || byName[nickName.toLowerCase()] || null;
    var id = rawId || (prev && prev.id) || ("m_gs_" + r + "_" + simpleHash(fullName));
    var currentTeam = idxTeam >= 0 ? String(row[idxTeam] || "").trim() : (prev ? prev.currentTeam || "Trainee" : "Trainee");
    var histRaw = idxHist >= 0 ? String(row[idxHist] || "").trim() : "";

    var memberObj = prev ? JSON.parse(JSON.stringify(prev)) : {
      id: id,
      teamHistory: [],
      centerHistory: [],
      lockedPhotoUrl: ""
    };

    memberObj.id = id;
    memberObj.fullName = fullName;
    memberObj.nickName = nickName;
    if (idxGen >= 0) memberObj.gen = String(row[idxGen] || "").trim() || memberObj.gen || "1";
    memberObj.currentTeam = currentTeam || memberObj.currentTeam || "Trainee";
    if (idxDob >= 0) memberObj.dob = formatDateCell(row[idxDob]);
    if (idxJoin >= 0) memberObj.joinDate = formatDateCell(row[idxJoin]);
    if (idxGrad >= 0) memberObj.gradDate = formatDateCell(row[idxGrad]);
    if (idxExit >= 0) memberObj.exitType = String(row[idxExit] || "").trim();
    if (idxSubCap >= 0) memberObj.isSub48Captain = parseBoolCell(row[idxSubCap]);
    if (idxTeamCap >= 0) memberObj.isTeamCaptain = parseBoolCell(row[idxTeamCap]);
    if (idxCenter >= 0) memberObj.isCenter = parseBoolCell(row[idxCenter]);
    if (idxHist >= 0 && histRaw) {
      memberObj.teamHistory = parseHistoryText(histRaw, memberObj.currentTeam);
    } else if (!Array.isArray(memberObj.teamHistory)) {
      memberObj.teamHistory = [];
    }

    merged.push(memberObj);
  }

  var nextSnap = snapshot && typeof snapshot === "object" ? snapshot : {};
  nextSnap.members = merged;
  return { snapshot: nextSnap, changed: true, count: merged.length };
}

/**
 * Trigger otomatis saat user mengedit sel langsung di Google Sheets.
 * Mendeteksi perubahan tab Members dan menaikkan revisi agar semua browser ikut update!
 */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var sheet = e.range.getSheet();
    var name = sheet.getName();
    if (name === "_Meta" || name === "_Backup" || name === "Ringkasan") return;
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var meta = readMeta(ss);
    if (name === "Members") {
      var snap = readBackupSnapshot(ss) || {};
      var res = mergeMembersFromSheetIntoSnapshot(ss, snap);
      if (res.changed) {
        var newRev = meta.revision + 1;
        var nowIso = new Date().toISOString();
        writeBackupOnly(ss, res.snapshot);
        writeMeta(ss, {
          revision: newRev,
          updatedAt: nowIso,
          clientId: "spreadsheet_edit",
          lastSummary: "Edit langsung tab Members (" + res.count + " data)",
          sheetHash: computeSheetHash(ss)
        });
      }
    }
  } catch (err) {}
}

function readBackupSnapshot(ss) {
  var sheet = getOrCreateSheet(ss, "_Backup");
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var values = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  var buckets = {};
  for (var i = 0; i < values.length; i++) {
    var key = String(values[i][0] || "").trim();
    var idx = Number(values[i][1]) || 0;
    var chunk = String(values[i][3] === undefined || values[i][3] === null ? "" : values[i][3]);
    if (!key) continue;
    if (!buckets[key]) buckets[key] = [];
    buckets[key][idx] = chunk;
  }
  var snapshot = {};
  var keys = Object.keys(buckets);
  if (!keys.length) return null;
  for (var k = 0; k < keys.length; k++) {
    var name = keys[k];
    var joined = buckets[name].join("");
    try {
      snapshot[name] = JSON.parse(joined);
    } catch (e) {
      snapshot[name] = null;
    }
  }
  return snapshot;
}

function safeCell(val) {
  if (val === null || val === undefined) return "";
  var s = String(val);
  return s.length > 49000 ? s.slice(0, 49000) : s;
}

function writeRowsToSheet(ss, name, rows) {
  var sheet = getOrCreateSheet(ss, name);
  sheet.clearContents();
  if (!rows || !rows.length) return;
  var cols = rows[0].length;
  sheet.getRange(1, 1, rows.length, cols).setValues(rows);
  if (name !== "_Backup" && name !== "_Meta") {
    styleHeaderRow(sheet, cols);
  }
}

function writeBackupOnly(ss, snapshot) {
  var snap = snapshot || {};
  var backupRows = [["Dataset", "ChunkIndex", "ChunkCount", "Data"]];
  var snapKeys = Object.keys(snap);
  for (var bk = 0; bk < snapKeys.length; bk++) {
    var dKey = snapKeys[bk];
    var serialized = JSON.stringify(snap[dKey]);
    var totalChunks = Math.max(1, Math.ceil(serialized.length / BACKUP_CHUNK_SIZE));
    for (var ci = 0; ci < totalChunks; ci++) {
      var chunk = serialized.slice(ci * BACKUP_CHUNK_SIZE, (ci + 1) * BACKUP_CHUNK_SIZE);
      backupRows.push([dKey, ci, totalChunks, chunk]);
    }
  }
  writeRowsToSheet(ss, "_Backup", backupRows);
}

function writeSnapshotTabs(ss, snapshot, revision, updatedAt) {
  var snap = snapshot || {};
  var members = Array.isArray(snap.members) ? snap.members : [];
  var releases = Array.isArray(snap.releases) ? snap.releases : [];
  var setlists = Array.isArray(snap.theaterSetlists) ? snap.theaterSetlists : [];
  var schedules = Array.isArray(snap.theaterSchedules) ? snap.theaterSchedules : [];
  var events = Array.isArray(snap.eventsList) ? snap.eventsList : [];
  var mng = Array.isArray(snap.mngEvents) ? snap.mngEvents : [];
  var bEvents = Array.isArray(snap.birthdayEventsList) ? snap.birthdayEventsList : [];
  var bMng = Array.isArray(snap.birthdayMngEvents) ? snap.birthdayMngEvents : [];
  var ssk = Array.isArray(snap.sousenkyoList) ? snap.sousenkyoList : [];
  var janken = Array.isArray(snap.jankenList) ? snap.jankenList : [];
  var shuffleHist = Array.isArray(snap.shuffleHistory) ? snap.shuffleHistory : [];
  var teamMgmt = (snap.theaterTeamMgmt && typeof snap.theaterTeamMgmt === "object") ? snap.theaterTeamMgmt : {};

  var activeCount = 0;
  for (var i = 0; i < members.length; i++) {
    var m = members[i] || {};
    var isGrad = Boolean(m.exitType) || Boolean(m.gradDate) || String(m.currentTeam || "") === "Graduated";
    if (!isGrad) activeCount++;
  }

  writeRowsToSheet(ss, "Ringkasan", [
    ["Portal", "SURABAYA48 Database Portal"],
    ["Revisi", revision],
    ["Terakhir Diperbarui (ISO)", updatedAt],
    ["", ""],
    ["Kategori", "Jumlah Data"],
    ["Total Member", members.length],
    ["Member Aktif", activeCount],
    ["Graduate / Resign", members.length - activeCount],
    ["Tracklist (Single/Album)", releases.length],
    ["Setlist Teater", setlists.length],
    ["Jadwal Teater", schedules.length],
    ["Events / Konser", events.length],
    ["Meet & Greet", mng.length],
    ["Birthday Concert", bEvents.length],
    ["Birthday Meet & Greet", bMng.length],
    ["Sousenkyo", ssk.length],
    ["Janken", janken.length],
    ["Arsip Shuffle Team", shuffleHist.length]
  ]);

  var memberRows = [READABLE_HEADER_MAP.Members.slice()];
  for (var mi = 0; mi < members.length; mi++) {
    var mm = members[mi] || {};
    var histText = "";
    if (Array.isArray(mm.teamHistory)) {
      var parts = [];
      for (var hi = 0; hi < mm.teamHistory.length; hi++) {
        var h = mm.teamHistory[hi] || {};
        parts.push((h.team || "") + (h.date ? " (" + h.date + ")" : "") + (h.note ? " - " + h.note : ""));
      }
      histText = parts.join(" -> ");
    }
    memberRows.push([
      safeCell(mm.id), safeCell(mm.fullName), safeCell(mm.nickName), safeCell(mm.gen),
      safeCell(mm.currentTeam), safeCell(mm.dob), safeCell(mm.joinDate), safeCell(mm.gradDate),
      safeCell(mm.exitType), mm.isSub48Captain ? "Ya" : "Tidak", mm.isTeamCaptain ? "Ya" : "Tidak",
      mm.isCenter ? "Ya" : "Tidak", safeCell(histText)
    ]);
  }
  writeRowsToSheet(ss, "Members", memberRows);

  var trackRows = [READABLE_HEADER_MAP.Tracklist.slice()];
  for (var ri = 0; ri < releases.length; ri++) {
    var r = releases[ri] || {};
    var tracks = Array.isArray(r.tracks) ? r.tracks : [];
    var mainTrack = tracks[0] || {};
    for (var ti = 0; ti < tracks.length; ti++) {
      if (tracks[ti] && (tracks[ti].type === "Main Song" || tracks[ti].isMain)) {
        mainTrack = tracks[ti];
        break;
      }
    }
    trackRows.push([
      safeCell(r.id), safeCell(r.type), safeCell(r.number), safeCell(r.title),
      safeCell(r.releaseDate), tracks.length, safeCell(mainTrack.centerName || mainTrack.center || "")
    ]);
  }
  writeRowsToSheet(ss, "Tracklist", trackRows);

  var theaterRows = [READABLE_HEADER_MAP.Teater.slice()];
  for (var si = 0; si < setlists.length; si++) {
    var sl = setlists[si] || {};
    var showCount = 0;
    for (var sci = 0; sci < schedules.length; sci++) {
      if (schedules[sci] && schedules[sci].setlistId === sl.id) showCount++;
    }
    theaterRows.push([
      safeCell(sl.id), safeCell(sl.category), safeCell(sl.title),
      Array.isArray(sl.tracks) ? sl.tracks.length : 0, showCount
    ]);
  }
  writeRowsToSheet(ss, "Teater", theaterRows);

  var setlistMap = {};
  for (var sm = 0; sm < setlists.length; sm++) {
    if (setlists[sm] && setlists[sm].id) setlistMap[setlists[sm].id] = setlists[sm].title || "";
  }
  var schRows = [READABLE_HEADER_MAP.Jadwal.slice()];
  for (var ji = 0; ji < schedules.length; ji++) {
    var sc = schedules[ji] || {};
    schRows.push([
      safeCell(sc.id), safeCell(sc.date), safeCell(sc.time || sc.startTime || ""),
      safeCell(sc.showType || ""), safeCell(setlistMap[sc.setlistId] || sc.setlistTitle || sc.setlistId || ""),
      safeCell(Array.isArray(sc.teams) ? sc.teams.join(", ") : (sc.team || "")),
      safeCell(sc.note || sc.notes || "")
    ]);
  }
  writeRowsToSheet(ss, "Jadwal", schRows);

  function mapGeneric(list, label) {
    var rows = [["ID", "Judul", "Tanggal", "Lokasi", "Jumlah Track / Sesi"]];
    for (var idx = 0; idx < list.length; idx++) {
      var ev = list[idx] || {};
      var cnt = Array.isArray(ev.tracks) ? ev.tracks.length : (Array.isArray(ev.sessions) ? ev.sessions.length : (Array.isArray(ev.slots) ? ev.slots.length : 0));
      rows.push([
        safeCell(ev.id), safeCell(ev.title || ev.name || label),
        safeCell(ev.date || ev.eventDate || ""), safeCell(ev.venue || ev.location || ""), cnt
      ]);
    }
    return rows;
  }

  writeRowsToSheet(ss, "Events", mapGeneric(events, "Event"));
  writeRowsToSheet(ss, "MnG", mapGeneric(mng, "Meet & Greet"));
  writeRowsToSheet(ss, "Birthday", mapGeneric(bEvents, "Birthday Concert"));
  writeRowsToSheet(ss, "Birthday_MnG", mapGeneric(bMng, "Birthday MnG"));
  writeRowsToSheet(ss, "Sousenkyo", mapGeneric(ssk, "Sousenkyo"));
  writeRowsToSheet(ss, "Janken", mapGeneric(janken, "Janken"));

  var shRows = [READABLE_HEADER_MAP.Shuffle_History.slice()];
  for (var shi = 0; shi < shuffleHist.length; shi++) {
    var sh = shuffleHist[shi] || {};
    var mvParts = [];
    if (Array.isArray(sh.moves)) {
      for (var mvi = 0; mvi < sh.moves.length; mvi++) {
        var mv = sh.moves[mvi] || {};
        mvParts.push((mv.name || "") + ": " + (mv.kind === "kapten" ? ("Kapten " + mv.toTeam) : (mv.fromTeam + "->" + mv.toTeam)));
      }
    }
    shRows.push([
      safeCell(sh.id), safeCell(sh.title), safeCell(sh.dateLabel || sh.dateIso || ""),
      Number(sh.totalChanges) || 0, Number(sh.promosiCount) || 0,
      Number(sh.transferCount) || 0, Number(sh.demosiCount) || 0, safeCell(mvParts.join("; "))
    ]);
  }
  writeRowsToSheet(ss, "Shuffle_History", shRows);

  var tmRows = [READABLE_HEADER_MAP.Team_Mgmt.slice()];
  var tmKeys = Object.keys(teamMgmt);
  for (var tk = 0; tk < tmKeys.length; tk++) {
    var tKey = tmKeys[tk];
    var tVal = teamMgmt[tKey];
    tmRows.push([safeCell(tKey), safeCell(typeof tVal === "string" ? tVal : JSON.stringify(tVal))]);
  }
  writeRowsToSheet(ss, "Team_Mgmt", tmRows);

  writeBackupOnly(ss, snap);
}

function hasAnySnapshotData(snapshot) {
  return Boolean(
    snapshot && (
      (Array.isArray(snapshot.members) && snapshot.members.length > 0) ||
      (Array.isArray(snapshot.releases) && snapshot.releases.length > 0) ||
      (Array.isArray(snapshot.theaterSetlists) && snapshot.theaterSetlists.length > 0) ||
      (Array.isArray(snapshot.theaterSchedules) && snapshot.theaterSchedules.length > 0) ||
      (Array.isArray(snapshot.eventsList) && snapshot.eventsList.length > 0) ||
      (Array.isArray(snapshot.mngEvents) && snapshot.mngEvents.length > 0) ||
      (Array.isArray(snapshot.birthdayEventsList) && snapshot.birthdayEventsList.length > 0) ||
      (Array.isArray(snapshot.birthdayMngEvents) && snapshot.birthdayMngEvents.length > 0) ||
      (Array.isArray(snapshot.sousenkyoList) && snapshot.sousenkyoList.length > 0) ||
      (Array.isArray(snapshot.jankenList) && snapshot.jankenList.length > 0) ||
      (Array.isArray(snapshot.shuffleHistory) && snapshot.shuffleHistory.length > 0)
    )
  );
}

/**
 * Otomatis mendeteksi apakah tab Members diedit langsung di Google Sheets
 * (bahkan jika user lupa memasang trigger manual).
 */
function reconcileDirectSheetEdits(ss, meta, snapshot) {
  var currentHash = computeSheetHash(ss);
  var rows = computeMembersSheetMatrix(ss);
  var existingMembers = (snapshot && Array.isArray(snapshot.members)) ? snapshot.members : [];
  var sheetMemberRowCount = Math.max(0, rows.length - 1);
  var hashMismatch = Boolean(meta.sheetHash && currentHash !== meta.sheetHash);
  var countMismatchWithoutHash = Boolean(!meta.sheetHash && rows.length >= 2 && sheetMemberRowCount !== existingMembers.length);
  if (rows.length >= 2 && (hashMismatch || countMismatchWithoutHash)) {
    var mergedRes = mergeMembersFromSheetIntoSnapshot(ss, snapshot || {});
    if (mergedRes.changed) {
      var newRev = meta.revision + 1;
      var nowIso = new Date().toISOString();
      writeBackupOnly(ss, mergedRes.snapshot);
      meta = {
        revision: newRev,
        updatedAt: nowIso,
        clientId: "spreadsheet_edit",
        lastSummary: "Deteksi edit tab Members (" + resCountLabel(mergedRes.count) + ")",
        sheetHash: currentHash
      };
      writeMeta(ss, meta);
      return { meta: meta, snapshot: mergedRes.snapshot };
    }
  }
  if (!hasAnySnapshotData(snapshot) && rows.length >= 2) {
    var fallbackRes = mergeMembersFromSheetIntoSnapshot(ss, snapshot || {});
    if (fallbackRes.count > 0) {
      var fRev = Math.max(1, meta.revision + 1);
      var fIso = new Date().toISOString();
      writeBackupOnly(ss, fallbackRes.snapshot);
      meta = {
        revision: fRev,
        updatedAt: fIso,
        clientId: "spreadsheet_import",
        lastSummary: "Import awal tab Members (" + resCountLabel(fallbackRes.count) + ")",
        sheetHash: currentHash
      };
      writeMeta(ss, meta);
      return { meta: meta, snapshot: fallbackRes.snapshot };
    }
  }
  return { meta: meta, snapshot: snapshot };
}

function resCountLabel(count) {
  return String(Number(count) || 0) + " data";
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action).toLowerCase() : "pull";
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAllSheets(ss);
    var meta = readMeta(ss);

    if (action === "ping") {
      return jsonResponse({
        ok: true,
        version: "2.0",
        spreadsheetName: ss.getName(),
        revision: meta.revision,
        updatedAt: meta.updatedAt,
        clientId: meta.clientId
      });
    }

    var currentHash = computeSheetHash(ss);
    if (action === "version") {
      var rowsV = computeMembersSheetMatrix(ss);
      var sheetEdited = Boolean(
        (meta.sheetHash && currentHash !== meta.sheetHash) ||
        (!meta.sheetHash && rowsV.length >= 2)
      );
      return jsonResponse({
        ok: true,
        revision: sheetEdited ? meta.revision + 1 : meta.revision,
        sheetEdited: sheetEdited,
        updatedAt: meta.updatedAt,
        clientId: sheetEdited ? "spreadsheet_edit" : meta.clientId
      });
    }

    var snapshot = readBackupSnapshot(ss);
    var rec = reconcileDirectSheetEdits(ss, meta, snapshot);
    meta = rec.meta;
    snapshot = rec.snapshot;

    var hasData = hasAnySnapshotData(snapshot);
    return jsonResponse({
      ok: true,
      version: "2.0",
      spreadsheetName: ss.getName(),
      revision: meta.revision,
      updatedAt: meta.updatedAt,
      clientId: meta.clientId,
      lastSummary: meta.lastSummary,
      hasData: hasData,
      snapshot: snapshot
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return jsonResponse({
      ok: false,
      busy: true,
      error: "Google Sheets sedang memproses pembaruan lain. Mencoba ulang..."
    });
  }

  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var body = JSON.parse(raw);
    var action = String(body.action || "push").toLowerCase();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAllSheets(ss);
    var meta = readMeta(ss);

    if (action === "version") {
      var currentHashV = computeSheetHash(ss);
      var rowsPostV = computeMembersSheetMatrix(ss);
      var editedV = Boolean(
        (meta.sheetHash && currentHashV !== meta.sheetHash) ||
        (!meta.sheetHash && rowsPostV.length >= 2)
      );
      return jsonResponse({
        ok: true,
        revision: editedV ? meta.revision + 1 : meta.revision,
        sheetEdited: editedV,
        updatedAt: meta.updatedAt,
        clientId: editedV ? "spreadsheet_edit" : meta.clientId
      });
    }

    if (action === "pull") {
      var snapP = readBackupSnapshot(ss);
      var recP = reconcileDirectSheetEdits(ss, meta, snapP);
      return jsonResponse({
        ok: true,
        version: "2.0",
        spreadsheetName: ss.getName(),
        revision: recP.meta.revision,
        updatedAt: recP.meta.updatedAt,
        clientId: recP.meta.clientId,
        hasData: hasAnySnapshotData(recP.snapshot),
        snapshot: recP.snapshot
      });
    }

    if (action === "push") {
      var baseRev = Number(body.baseRevision);
      var force = Boolean(body.force);
      var clientId = String(body.clientId || "server");

      if (!force && !isNaN(baseRev) && meta.revision > baseRev && meta.clientId !== clientId) {
        var latestSnap = readBackupSnapshot(ss);
        return jsonResponse({
          ok: false,
          conflict: true,
          revision: meta.revision,
          updatedAt: meta.updatedAt,
          clientId: meta.clientId,
          snapshot: latestSnap,
          error: "Data lebih baru tersedia di Google Sheets."
        });
      }

      var newRev = meta.revision + 1;
      var nowIso = new Date().toISOString();
      var snapshot = body.snapshot || {};
      writeSnapshotTabs(ss, snapshot, newRev, nowIso);
      var newHash = computeSheetHash(ss);
      writeMeta(ss, {
        revision: newRev,
        updatedAt: nowIso,
        clientId: clientId,
        lastSummary: String(body.summary || "Sync cloud multi-browser"),
        sheetHash: newHash
      });

      return jsonResponse({
        ok: true,
        version: "2.0",
        spreadsheetName: ss.getName(),
        revision: newRev,
        updatedAt: nowIso,
        clientId: clientId
      });
    }

    return jsonResponse({ ok: false, error: "Action tidak dikenal: " + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}
