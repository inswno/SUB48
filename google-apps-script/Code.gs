/**
 * SURABAYA48 — Google Apps Script Web App Backend (Multi-Browser Sync)
 * ===================================================================
 * Cara Pasang (1x saja, gratis):
 * 1. Buka Google Sheets baru (https://sheets.new), beri nama mis: "SURABAYA48 Database".
 * 2. Klik menu: Ekstensi (Extensions) → Apps Script.
 * 3. Hapus seluruh kode bawaan, lalu tempel (paste) seluruh isi file Code.gs ini.
 * 4. Klik Simpan (Ctrl+S).
 * 5. Klik Terapkan (Deploy) → Deployment baru (New deployment).
 * 6. Pilih Jenis: Aplikasi Web (Web app).
 *    - Jalankan sebagai (Execute as): Saya (Me)
 *    - Siapa yang memiliki akses (Who has access): Siapa saja (Anyone)
 * 7. Klik Terapkan (Deploy) → izinkan akses akun Google Anda.
 * 8. Salin URL Web App yang berakhiran "/exec".
 * 9. Tempel URL tersebut di aplikasi SURABAYA48 → GSheets → tab "Apps Script".
 *
 * Fitur:
 * - Aman dipakai bersamaan di banyak browser/HP (LockService anti-bentrok).
 * - Deteksi revisi otomatis (optimistic concurrency) agar data tidak saling menimpa.
 * - Menyimpan 13 tab rapi untuk dibaca + tab "_Backup" (chunk 40.000 karakter) & "_Meta".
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

function readMeta(ss) {
  var sheet = getOrCreateSheet(ss, "_Meta");
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return { revision: 0, updatedAt: "", clientId: "", lastSummary: "" };
  }
  var values = sheet.getRange(1, 1, lastRow, 2).getValues();
  var meta = { revision: 0, updatedAt: "", clientId: "", lastSummary: "" };
  for (var i = 1; i < values.length; i++) {
    var k = String(values[i][0] || "").trim();
    var v = values[i][1];
    if (k === "revision") meta.revision = Number(v) || 0;
    else if (k === "updatedAt") meta.updatedAt = String(v || "");
    else if (k === "clientId") meta.clientId = String(v || "");
    else if (k === "lastSummary") meta.lastSummary = String(v || "");
  }
  return meta;
}

function writeMeta(ss, meta) {
  var sheet = getOrCreateSheet(ss, "_Meta");
  sheet.clearContents();
  sheet.getRange(1, 1, 5, 2).setValues([
    ["Key", "Value"],
    ["revision", Number(meta.revision) || 0],
    ["updatedAt", String(meta.updatedAt || new Date().toISOString())],
    ["clientId", String(meta.clientId || "")],
    ["lastSummary", String(meta.lastSummary || "")]
  ]);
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

  // Ringkasan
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

  // Members
  var memberRows = [["ID", "Nama Lengkap", "Panggilan", "Generasi", "Team Saat Ini", "Tanggal Lahir", "Tanggal Join", "Tanggal Graduate", "Tipe Keluar", "Kapten SUB48", "Kapten Team", "Center", "Histori Team"]];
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

  // Tracklist
  var trackRows = [["ID", "Tipe", "Nomor", "Judul", "Tanggal Rilis", "Jumlah Lagu", "Center Utama"]];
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

  // Teater
  var theaterRows = [["ID", "Kategori", "Judul Setlist", "Total Lagu", "Total Show (Jadwal)"]];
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

  // Jadwal
  var setlistMap = {};
  for (var sm = 0; sm < setlists.length; sm++) {
    if (setlists[sm] && setlists[sm].id) setlistMap[setlists[sm].id] = setlists[sm].title || "";
  }
  var schRows = [["ID", "Tanggal", "Jam", "Tipe Show", "Setlist", "Tim", "Catatan"]];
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

  // Shuffle_History
  var shRows = [["ID", "Judul", "Tanggal", "Total Perubahan", "Promosi", "Transfer", "Demosi", "Ringkasan"]];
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

  // Team_Mgmt
  var tmRows = [["Key", "Value (JSON)"]];
  var tmKeys = Object.keys(teamMgmt);
  for (var tk = 0; tk < tmKeys.length; tk++) {
    var tKey = tmKeys[tk];
    var tVal = teamMgmt[tKey];
    tmRows.push([safeCell(tKey), safeCell(typeof tVal === "string" ? tVal : JSON.stringify(tVal))]);
  }
  writeRowsToSheet(ss, "Team_Mgmt", tmRows);

  // _Backup (lossless chunked JSON for multi-browser round-trip sync)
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

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action).toLowerCase() : "pull";
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAllSheets(ss);
    var meta = readMeta(ss);

    if (action === "ping") {
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        revision: meta.revision,
        updatedAt: meta.updatedAt,
        clientId: meta.clientId
      });
    }

    if (action === "version") {
      return jsonResponse({
        ok: true,
        revision: meta.revision,
        updatedAt: meta.updatedAt,
        clientId: meta.clientId
      });
    }

    var snapshot = readBackupSnapshot(ss);
    var hasData = Boolean(
      snapshot && (
        (Array.isArray(snapshot.members) && snapshot.members.length > 0) ||
        (Array.isArray(snapshot.releases) && snapshot.releases.length > 0) ||
        (Array.isArray(snapshot.theaterSetlists) && snapshot.theaterSetlists.length > 0) ||
        (Array.isArray(snapshot.theaterSchedules) && snapshot.theaterSchedules.length > 0) ||
        (Array.isArray(snapshot.eventsList) && snapshot.eventsList.length > 0) ||
        (Array.isArray(snapshot.birthdayEventsList) && snapshot.birthdayEventsList.length > 0) ||
        (Array.isArray(snapshot.sousenkyoList) && snapshot.sousenkyoList.length > 0) ||
        (Array.isArray(snapshot.jankenList) && snapshot.jankenList.length > 0)
      )
    );
    var membersFallback = null;
    if (!hasData) {
      var mSheet = ss.getSheetByName("Members");
      if (mSheet && mSheet.getLastRow() >= 2) {
        membersFallback = mSheet.getRange(1, 1, mSheet.getLastRow(), Math.min(20, mSheet.getLastColumn())).getValues();
      }
    }
    return jsonResponse({
      ok: true,
      spreadsheetName: ss.getName(),
      revision: meta.revision,
      updatedAt: meta.updatedAt,
      clientId: meta.clientId,
      hasData: hasData,
      snapshot: snapshot,
      membersFallback: membersFallback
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
      error: "Server Google Sheets sedang memproses browser lain. Mencoba ulang..."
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
      return jsonResponse({
        ok: true,
        revision: meta.revision,
        updatedAt: meta.updatedAt,
        clientId: meta.clientId
      });
    }

    if (action === "pull") {
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        revision: meta.revision,
        updatedAt: meta.updatedAt,
        clientId: meta.clientId,
        snapshot: readBackupSnapshot(ss)
      });
    }

    if (action === "push") {
      var baseRev = Number(body.baseRevision);
      var force = Boolean(body.force);
      var clientId = String(body.clientId || "browser");

      if (!force && !isNaN(baseRev) && meta.revision > baseRev && meta.clientId !== clientId) {
        return jsonResponse({
          ok: false,
          conflict: true,
          revision: meta.revision,
          updatedAt: meta.updatedAt,
          clientId: meta.clientId,
          snapshot: readBackupSnapshot(ss),
          error: "Data baru terdeteksi dari browser lain."
        });
      }

      var newRev = meta.revision + 1;
      var nowIso = new Date().toISOString();
      var snapshot = body.snapshot || {};
      writeSnapshotTabs(ss, snapshot, newRev, nowIso);
      writeMeta(ss, {
        revision: newRev,
        updatedAt: nowIso,
        clientId: clientId,
        lastSummary: String(body.summary || "Sync multi-browser")
      });

      return jsonResponse({
        ok: true,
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
