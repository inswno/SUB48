import type { ActiveTeamName, AppData, TeamName } from "../types/sub48";

export const WEB_APP_URL = "TEMPEL_URL_EXEC_APPS_SCRIPT_DISINI";
export const STORAGE_KEY = "sub48_management_archive_v3";
export const TEAM_ORDER: TeamName[] = ["Team S", "Team U", "Team B", "Trainee", "X"];
export const ACTIVE_TEAMS: ActiveTeamName[] = ["Team S", "Team U", "Team B", "Trainee"];

export function createInitialData(): AppData {
  return {
    members: [
      { id: "m1", de: 1, fullName: "Member S1 (Contoh)", nickName: "S1", gen: 1, dob: "14/03/2003", start: "Trainee", fourth: "Team S", fifth: "Team S", sixth: "Team S", slot: "S-01" },
      { id: "m2", de: 2, fullName: "Member S2 (Contoh)", nickName: "S2", gen: 1, dob: "22/07/2004", start: "Trainee", fourth: "Team S", fifth: "Team S", sixth: "Team S", slot: "S-02" },
      { id: "m3", de: 3, fullName: "Member S3 (Contoh)", nickName: "S3", gen: 2, dob: "09/11/2005", start: "Trainee", fourth: "Trainee", fifth: "Team S", sixth: "Team S", slot: "S-03" },
      { id: "m4", de: 4, fullName: "Member S4 (Contoh)", nickName: "S4", gen: 3, dob: "03/02/2006", start: "Trainee", fourth: "Trainee", fifth: "Team U", sixth: "Team S", slot: "S-04" },

      { id: "m5", de: 5, fullName: "Member U1 (Contoh)", nickName: "U1", gen: 2, dob: "19/05/2004", start: "Trainee", fourth: "Team U", fifth: "Team U", sixth: "Team U", slot: "U-01" },
      { id: "m6", de: 6, fullName: "Member U2 (Contoh)", nickName: "U2", gen: 2, dob: "28/08/2005", start: "Trainee", fourth: "Team U", fifth: "Team U", sixth: "Team U", slot: "U-02" },
      { id: "m7", de: 7, fullName: "Member U3 (Contoh)", nickName: "U3", gen: 3, dob: "11/01/2006", start: "Trainee", fourth: "Trainee", fifth: "Team U", sixth: "Team U", slot: "U-03" },
      { id: "m8", de: 8, fullName: "Member U4 (Contoh)", nickName: "U4", gen: 4, dob: "07/09/2007", start: "Trainee", fourth: "-", fifth: "Trainee", sixth: "Team U", slot: "U-04" },

      { id: "m9", de: 9, fullName: "Member B1 (Contoh)", nickName: "B1", gen: 3, dob: "16/04/2005", start: "Trainee", fourth: "Trainee", fifth: "Team B", sixth: "Team B", slot: "B-01" },
      { id: "m10", de: 10, fullName: "Member B2 (Contoh)", nickName: "B2", gen: 4, dob: "30/10/2006", start: "Trainee", fourth: "-", fifth: "Team B", sixth: "Team B", slot: "B-02" },
      { id: "m11", de: 11, fullName: "Member B3 (Contoh)", nickName: "B3", gen: 4, dob: "12/06/2007", start: "Trainee", fourth: "-", fifth: "Trainee", sixth: "Team B", slot: "B-03" },
      { id: "m12", de: 12, fullName: "Member B4 (Contoh)", nickName: "B4", gen: 5, dob: "25/12/2007", start: "Trainee", fourth: "-", fifth: "-", sixth: "Team B", slot: "B-04" },

      { id: "m13", de: 13, fullName: "Member T1 (Contoh)", nickName: "T1", gen: 5, dob: "04/03/2008", start: "Trainee", fourth: "-", fifth: "-", sixth: "Trainee", slot: "TR-01" },
      { id: "m14", de: 14, fullName: "Member T2 (Contoh)", nickName: "T2", gen: 6, dob: "18/08/2008", start: "Trainee", fourth: "-", fifth: "-", sixth: "Trainee", slot: "TR-02" },
      { id: "m15", de: 15, fullName: "Member T3 (Contoh)", nickName: "T3", gen: 6, dob: "21/01/2009", start: "Trainee", fourth: "-", fifth: "-", sixth: "Trainee", slot: "TR-03" },

      { id: "m16", de: 16, fullName: "Member X1 (Alumni)", nickName: "X1", gen: 1, dob: "02/05/2001", start: "Team S", fourth: "Team S", fifth: "X", sixth: "X", slot: "GRAD" },
      { id: "m17", de: 17, fullName: "Member X2 (Alumni)", nickName: "X2", gen: 2, dob: "15/09/2002", start: "Trainee", fourth: "Team U", fifth: "Team U", sixth: "X", slot: "GRAD" }
    ],
    singles: [
      {
        id: "sg1",
        number: 1,
        title: "Single 1 — Langkah Pertama",
        year: 1,
        releaseDate: "18/06/2024",
        center: "Member S1",
        mainSong: { title: "Langkah Pertama (Main Track)", memberCount: 8, center: "Member S1" },
        couplingSongs: [
          { title: "Bintang Surabaya", memberCount: 12, center: "Member S2" },
          { title: "Senja di Panggung", memberCount: 8, center: "Member T1" }
        ]
      },
      {
        id: "sg2",
        number: 2,
        title: "Single 2 — Pagi Pastel",
        year: 1,
        releaseDate: "14/11/2024",
        center: "Member U1",
        mainSong: { title: "Pagi Pastel (Main Track)", memberCount: 9, center: "Member U1" },
        couplingSongs: [
          { title: "Janji Musim Hujan", memberCount: 12, center: "Member U2" },
          { title: "Catatan Trainee", memberCount: 6, center: "Member T2" }
        ]
      },
      {
        id: "sg3",
        number: 3,
        title: "Single 3 — Cahaya Kota",
        year: 2,
        releaseDate: "22/05/2025",
        center: "Member S2",
        mainSong: { title: "Cahaya Kota (Main Track)", memberCount: 10, center: "Member S2" },
        couplingSongs: [
          { title: "Harmoni Tim S", memberCount: 12, center: "Member S1" },
          { title: "Mimpi Lavender", memberCount: 12, center: "Member U1" },
          { title: "Langit Biru Tim B", memberCount: 10, center: "Member B1" }
        ]
      },
      {
        id: "sg4",
        number: 4,
        title: "Single 4 — Serenade Baru",
        year: 3,
        releaseDate: "19/03/2026",
        center: "Member B1",
        mainSong: { title: "Serenade Baru (Main Track)", memberCount: 11, center: "Member B1" },
        couplingSongs: [
          { title: "Lampu Teater", memberCount: 14, center: "Member S3" },
          { title: "Jejak Generasi", memberCount: 10, center: "Member U3" },
          { title: "Bunga Kertas", memberCount: 8, center: "Member T1" }
        ]
      }
    ],
    albums: [
      {
        id: "al1",
        title: "Album 1 — Surabaya Dreaming",
        releaseDate: "20/12/2024",
        year: 1,
        type: "Studio Album",
        tracklist: [
          { title: "Overture (SUB48 Ver.)", memberCount: 0, center: "Instrumental" },
          { title: "Langkah Pertama", memberCount: 16, center: "Member S1" },
          { title: "Pagi Pastel", memberCount: 16, center: "Member U1" },
          { title: "Bintang Surabaya", memberCount: 12, center: "Member S2" },
          { title: "Lagu Perdana Teater", memberCount: 16, center: "Member S1" },
          { title: "Senja di Panggung", memberCount: 8, center: "Member T1" },
          { title: "Sampai Jumpa Besok", memberCount: 24, center: "Member S1 & Member U1" }
        ]
      },
      {
        id: "al2",
        title: "Album 2 — Pastel Era Anthology",
        releaseDate: "12/08/2026",
        year: 3,
        type: "Best Album",
        tracklist: [
          { title: "Cahaya Kota", memberCount: 16, center: "Member S2" },
          { title: "Serenade Baru", memberCount: 16, center: "Member B1" },
          { title: "Harmoni Tim S", memberCount: 12, center: "Member S1" },
          { title: "Mimpi Lavender", memberCount: 12, center: "Member U1" },
          { title: "Langit Biru Tim B", memberCount: 10, center: "Member B1" },
          { title: "Jejak Generasi", memberCount: 10, center: "Member U3" },
          { title: "Surat Untuk Penonton", memberCount: 28, center: "Member S1" }
        ]
      }
    ],
    theater: [
      {
        id: "th1",
        number: "S1",
        name: "Setlist S1 — Gerbang Cahaya",
        team: "Team S",
        shonichi: "05/04/2024",
        senshuuraku: "18/02/2025",
        songs: [
          { title: "Overture", memberCount: 0, center: "Instrumental" },
          { title: "Gerbang Cahaya", memberCount: 16, center: "Member S1" },
          { title: "Kursi Baris Depan", memberCount: 16, center: "Member S2" },
          { title: "Unit: Melodi Sage", memberCount: 3, center: "Member S1" },
          { title: "Unit: Dua Bayangan", memberCount: 2, center: "Member S3" },
          { title: "Penutup Malam", memberCount: 16, center: "Member S1" }
        ]
      },
      {
        id: "th2",
        number: "S2",
        name: "Setlist S2 — Kanvas Musim",
        team: "Team S",
        shonichi: "15/03/2025",
        senshuuraku: "Berjalan",
        songs: [
          { title: "Overture", memberCount: 0, center: "Instrumental" },
          { title: "Kanvas Musim", memberCount: 16, center: "Member S2" },
          { title: "Pelangi Pagi", memberCount: 16, center: "Member S1" },
          { title: "Unit: Surat Tanpa Nama", memberCount: 4, center: "Member S4" },
          { title: "Unit: Cermin Panggung", memberCount: 3, center: "Member S2" },
          { title: "Encore: Terus Melangkah", memberCount: 16, center: "Member S1" }
        ]
      },
      {
        id: "th3",
        number: "U1",
        name: "Setlist U1 — Simfoni Lavender",
        team: "Team U",
        shonichi: "22/06/2024",
        senshuuraku: "Berjalan",
        songs: [
          { title: "Overture", memberCount: 0, center: "Instrumental" },
          { title: "Simfoni Lavender", memberCount: 16, center: "Member U1" },
          { title: "Hujan Sore Ini", memberCount: 16, center: "Member U2" },
          { title: "Unit: Kafe Sudut Kota", memberCount: 3, center: "Member U1" },
          { title: "Unit: Jam Dinding", memberCount: 2, center: "Member U3" },
          { title: "Lagu Harapan", memberCount: 16, center: "Member U1" }
        ]
      },
      {
        id: "th4",
        number: "B1",
        name: "Setlist B1 — Arah Angin Biru",
        team: "Team B",
        shonichi: "10/01/2025",
        senshuuraku: "Berjalan",
        songs: [
          { title: "Overture", memberCount: 0, center: "Instrumental" },
          { title: "Arah Angin Biru", memberCount: 16, center: "Member B1" },
          { title: "Pelabuhan Timur", memberCount: 16, center: "Member B2" },
          { title: "Unit: Layar Kertas", memberCount: 4, center: "Member B1" },
          { title: "Unit: Kompass Hati", memberCount: 3, center: "Member B3" },
          { title: "Bintang Malam", memberCount: 16, center: "Member B1" }
        ]
      },
      {
        id: "th5",
        number: "TR1",
        name: "Setlist Trainee — Langkah Awal",
        team: "Trainee",
        shonichi: "18/08/2025",
        senshuuraku: "Berjalan",
        songs: [
          { title: "Overture", memberCount: 0, center: "Instrumental" },
          { title: "Langkah Awal", memberCount: 12, center: "Member T1" },
          { title: "Sepatu Latihan", memberCount: 12, center: "Member T2" },
          { title: "Unit: Ruang Cermin", memberCount: 3, center: "Member T1" },
          { title: "Suara Generasi Baru", memberCount: 12, center: "Member T3" }
        ]
      }
    ],
    // Jadwal Teater menggunakan nomor urut 1, 2, 3, 4... (tanpa bloking panggung)
    theaterSchedules: [
      {
        id: "ts1",
        title: "Show Reguler Team S — Malam Kanvas Musim",
        date: "21/12/2026",
        time: "19:00 WIB",
        setlistId: "th2",
        setlistName: "Setlist S2 — Kanvas Musim",
        mode: "per_tim",
        teams: ["Team S"],
        notes: "Pertunjukan reguler akhir pekan Team S dengan urutan line-up bernomor.",
        segments: [
          {
            id: "seg_main_1",
            label: "Line-up Utama",
            slots: [
              { memberId: "m1", isCenter: true, note: "Center utama" },
              { memberId: "m2", isCenter: false },
              { memberId: "m3", isCenter: false },
              { memberId: "m4", isCenter: false }
            ]
          },
          {
            id: "seg_unit_1",
            label: "Unit: Surat Tanpa Nama",
            slots: [
              { memberId: "m4", isCenter: true, note: "Unit Center" },
              { memberId: "m1", isCenter: false },
              { memberId: "m2", isCenter: false }
            ]
          }
        ]
      },
      {
        id: "ts2",
        title: "Special Cross-Team Show — Harmoni Lintas Tim",
        date: "26/12/2026",
        time: "18:30 WIB",
        setlistId: "th3",
        setlistName: "Setlist U1 — Simfoni Lavender",
        mode: "gabungan",
        teams: ["Team S", "Team U", "Team B"],
        notes: "Kolaborasi khusus gabungan Team S, Team U, dan Team B untuk pertunjukan penutup tahun.",
        segments: [
          {
            id: "seg_main_2",
            label: "Line-up Utama Gabungan",
            slots: [
              { memberId: "m5", isCenter: true, note: "Center" },
              { memberId: "m1", isCenter: false },
              { memberId: "m9", isCenter: false },
              { memberId: "m2", isCenter: false },
              { memberId: "m6", isCenter: false },
              { memberId: "m10", isCenter: false },
              { memberId: "m3", isCenter: false },
              { memberId: "m7", isCenter: false },
              { memberId: "m11", isCenter: false }
            ]
          }
        ]
      },
      {
        id: "ts3",
        title: "Matinee Trainee Showcase — Langkah Awal",
        date: "27/12/2026",
        time: "14:00 WIB",
        setlistId: "th5",
        setlistName: "Setlist Trainee — Langkah Awal",
        mode: "per_tim",
        teams: ["Trainee"],
        notes: "Pertunjukan siang khusus Trainee Generasi 5 & 6.",
        segments: [
          {
            id: "seg_main_3",
            label: "Line-up Utama Trainee",
            slots: [
              { memberId: "m13", isCenter: true, note: "Center Trainee" },
              { memberId: "m14", isCenter: false },
              { memberId: "m15", isCenter: false }
            ]
          }
        ]
      }
    ],
    // Senbatsu menggunakan urutan nomor 1, 2, 3, 4... hingga total member Single/Album
    senbatsu: [
      {
        id: "sb1",
        releaseOrder: 4,
        singleTitle: "Single 4 — Serenade Baru",
        totalMembers: 11,
        center: { name: "Member B1", team: "Team B" },
        members: [
          { name: "Member B1", team: "Team B" },
          { name: "Member S1", team: "Team S" },
          { name: "Member U1", team: "Team U" },
          { name: "Member S2", team: "Team S" },
          { name: "Member U2", team: "Team U" },
          { name: "Member B2", team: "Team B" },
          { name: "Member S3", team: "Team S" },
          { name: "Member U3", team: "Team U" },
          { name: "Member B3", team: "Team B" },
          { name: "Member S4", team: "Team S" },
          { name: "Member T1", team: "Trainee" }
        ]
      },
      {
        id: "sb2",
        releaseOrder: 3,
        singleTitle: "Single 3 — Cahaya Kota",
        totalMembers: 10,
        center: { name: "Member S2", team: "Team S" },
        members: [
          { name: "Member S2", team: "Team S" },
          { name: "Member S1", team: "Team S" },
          { name: "Member U1", team: "Team U" },
          { name: "Member B1", team: "Team B" },
          { name: "Member S3", team: "Team S" },
          { name: "Member U2", team: "Team U" },
          { name: "Member B2", team: "Team B" },
          { name: "Member U3", team: "Team U" },
          { name: "Member S4", team: "Team S" },
          { name: "Member U4", team: "Team U" }
        ]
      },
      {
        id: "sb3",
        releaseOrder: 2,
        singleTitle: "Single 2 — Pagi Pastel",
        totalMembers: 9,
        center: { name: "Member U1", team: "Team U" },
        members: [
          { name: "Member U1", team: "Team U" },
          { name: "Member S1", team: "Team S" },
          { name: "Member S2", team: "Team S" },
          { name: "Member U2", team: "Team U" },
          { name: "Member B1", team: "Team B" },
          { name: "Member S3", team: "Team S" },
          { name: "Member U3", team: "Team U" },
          { name: "Member B2", team: "Team B" },
          { name: "Member X1", team: "X" }
        ]
      },
      {
        id: "sb4",
        releaseOrder: 1,
        singleTitle: "Single 1 — Langkah Pertama",
        totalMembers: 8,
        center: { name: "Member S1", team: "Team S" },
        members: [
          { name: "Member S1", team: "Team S" },
          { name: "Member S2", team: "Team S" },
          { name: "Member U1", team: "Team U" },
          { name: "Member X1", team: "X" },
          { name: "Member U2", team: "Team U" },
          { name: "Member S3", team: "Team S" },
          { name: "Member X2", team: "X" },
          { name: "Member B1", team: "Team B" }
        ]
      }
    ],
    events: [
      { id: "ev1", name: "SUB48 Winter Handshake Festival", date: "20/12/2026", venue: "Surabaya Convention Hall", category: "Handshake", notes: "Sesi jabat tangan dan mini live akustik seluruh tim aktif." },
      { id: "ev2", name: "SUB48 Request Hour Best 25", date: "15/11/2026", venue: "Balai Budaya Surabaya", category: "Request Hour", notes: "Hitung mundur 25 lagu pilihan penggemar dari seluruh setlist dan single." },
      { id: "ev3", name: "Pemilihan Member Single Ke-5 (Sousenkyo)", date: "24/08/2026", venue: "Grand Ballroom Pakuwon", category: "Sousenkyo", notes: "Malam pengumuman 12 member Senbatsu pilihan penggemar." },
      { id: "ev4", name: "Summer Breeze Mini Concert", date: "10/06/2026", venue: "Taman Surya Amphitheater", category: "Konser", notes: "Konser terbuka musim panas oleh Team U & Team B." },
      { id: "ev5", name: "SUB48 2nd Year Kickoff Showcase", date: "08/03/2025", venue: "SUB48 Theater Hall", category: "Anniversary", notes: "Pengumuman formasi tim era baru dan debut trainee." }
    ],
    birthdayConcerts: [
      {
        id: "bc1",
        title: "SUB48 3rd Anniversary Concert: Dreamy Pastel Stage",
        edition: "3rd Anniversary",
        year: 3,
        date: "27/03/2027",
        venue: "Dbl Arena Surabaya",
        theme: "Blossom of Surabaya — Tiga Tahun Merangkai Nada",
        teams: ["Team S", "Team U", "Team B", "Trainee"],
        isUpcoming: true,
        highlights: [
          { title: "M01. Overture (3rd Anniversary Orchestra Ver.)", memberCount: 0, center: "Instrumental" },
          { title: "M02. Serenade Baru (All Members)", memberCount: 32, center: "Member B1" },
          { title: "M03. Kanvas Musim (Team S)", memberCount: 16, center: "Member S1" },
          { title: "M04. Simfoni Lavender (Team U)", memberCount: 16, center: "Member U1" },
          { title: "M05. Arah Angin Biru (Team B)", memberCount: 16, center: "Member B1" },
          { title: "M06. Langkah Awal (Trainee Special Stage)", memberCount: 12, center: "Member T1" },
          { title: "EN01. Pengumuman Single Ke-5 & Proyek Teater Baru", memberCount: 32, center: "Member S1" },
          { title: "EN02. Langkah Pertama (Grand Finale)", memberCount: 32, center: "Member S1 & Member B1" }
        ]
      },
      {
        id: "bc2",
        title: "SUB48 2nd Birthday Concert: Two Years in Harmony",
        edition: "2nd Birthday Concert",
        year: 2,
        date: "29/03/2026",
        venue: "Graha Unesa Surabaya",
        theme: "Serenade Dua Tahun Bersama Penonton",
        teams: ["Team S", "Team U", "Team B", "Trainee"],
        isUpcoming: false,
        highlights: [
          { title: "M01. Cahaya Kota (Opening Medley)", memberCount: 24, center: "Member S2" },
          { title: "M02. Gerbang Cahaya (Team S)", memberCount: 16, center: "Member S1" },
          { title: "M03. Mimpi Lavender (Team U)", memberCount: 16, center: "Member U1" },
          { title: "M04. Langit Biru Tim B (Team B)", memberCount: 14, center: "Member B1" },
          { title: "M05. Shuffle Unit Stage: Melodi Lintas Tim", memberCount: 5, center: "Member S2" },
          { title: "EN01. Debut Perdana Single Ke-4 Serenade Baru", memberCount: 16, center: "Member B1" },
          { title: "EN02. Bintang Surabaya", memberCount: 28, center: "Member S1" }
        ]
      },
      {
        id: "bc3",
        title: "SUB48 1st Anniversary Concert: The First Curtain",
        edition: "1st Anniversary",
        year: 1,
        date: "23/03/2025",
        venue: "Ciputra Hall Surabaya",
        theme: "Tirai Pertama — Awal Perjalanan SUB48",
        teams: ["Team S", "Team U", "Trainee"],
        isUpcoming: false,
        highlights: [
          { title: "M01. Overture", memberCount: 0, center: "Instrumental" },
          { title: "M02. Langkah Pertama", memberCount: 16, center: "Member S1" },
          { title: "M03. Pagi Pastel", memberCount: 16, center: "Member U1" },
          { title: "M04. Pembentukan Resmi Team B", memberCount: 10, center: "Member B1" },
          { title: "EN01. Surat Terima Kasih Generasi Pertama", memberCount: 18, center: "Member S1" },
          { title: "EN02. Sampai Jumpa Besok", memberCount: 22, center: "Member S1" }
        ]
      }
    ]
  };
}
