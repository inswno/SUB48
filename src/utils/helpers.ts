import { createInitialData, STORAGE_KEY, TEAM_ORDER } from "../data/initialData";
import type {
  AppData,
  Member,
  SenbatsuFormation,
  SenbatsuSlot,
  TheaterSchedule,
  TrackItem
} from "../types/sub48";

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function parseDDMMYYYY(str: string): Date | null {
  if (!str || typeof str !== "string") return null;
  const parts = str.trim().split("/");
  if (parts.length !== 3) return null;
  const d = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const y = parseInt(parts[2], 10);
  const dt = new Date(y, m, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function calculateAgeFromDoB(dobStr: string): number | "-" {
  const birth = parseDDMMYYYY(dobStr);
  if (!birth) return "-";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : "-";
}

export function getTeamRank(team: string): number {
  const idx = TEAM_ORDER.indexOf(team as (typeof TEAM_ORDER)[number]);
  return idx === -1 ? 99 : idx;
}

export function getTeamBadgeClass(team: string): string {
  switch (team) {
    case "Team S":
      return "badge-team-s";
    case "Team U":
      return "badge-team-u";
    case "Team B":
      return "badge-team-b";
    case "Trainee":
      return "badge-trainee";
    case "X":
    case "Graduated":
    default:
      return "badge-x";
  }
}

export function getTeamTokenAccent(team: string): {
  bg: string;
  border: string;
  text: string;
} {
  switch (team) {
    case "Team S":
      return {
        bg: "bg-[#EBF3EE]",
        border: "border-[#84B497]",
        text: "text-[#355A44]"
      };
    case "Team U":
      return {
        bg: "bg-[#F2EDF7]",
        border: "border-[#B59CD3]",
        text: "text-[#574070]"
      };
    case "Team B":
      return {
        bg: "bg-[#E8F1F8]",
        border: "border-[#8AB4D8]",
        text: "text-[#2E5778]"
      };
    case "Trainee":
      return {
        bg: "bg-[#FBF0E6]",
        border: "border-[#D7AE86]",
        text: "text-[#7D5536]"
      };
    default:
      return {
        bg: "bg-[#F2EFEA]",
        border: "border-[#C4BCB0]",
        text: "text-[#635E57]"
      };
  }
}

export function getTeamLabel(team: string): string {
  return team === "X" ? 'Graduated ("X")' : team;
}

export function sortMembersByTeamThenDe(list: Member[]): Member[] {
  return [...list].sort((a, b) => {
    const rA = getTeamRank(a.sixth);
    const rB = getTeamRank(b.sixth);
    if (rA !== rB) return rA - rB;
    return (Number(a.de) || 999) - (Number(b.de) || 999);
  });
}

export function normalizeTrack(item: unknown, fallbackCount = 16, fallbackCenter = "-"): TrackItem {
  if (item && typeof item === "object") {
    const obj = item as Partial<TrackItem>;
    return {
      title: String(obj.title || ""),
      memberCount:
        obj.memberCount !== undefined && obj.memberCount !== null
          ? Number(obj.memberCount)
          : fallbackCount,
      center: String(obj.center || fallbackCenter)
    };
  }
  return {
    title: String(item || ""),
    memberCount: fallbackCount,
    center: fallbackCenter
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const seed = createInitialData();
    const seedSingleMap = Object.fromEntries(seed.singles.map(s => [s.id, s]));
    const seedAlbumMap = Object.fromEntries(seed.albums.map(a => [a.id, a]));

    const singles = (parsed.singles || seed.singles).map(s => {
      const rawMain = (s as unknown as { mainSong: unknown }).mainSong;
      if (typeof rawMain === "string" && seedSingleMap[s.id]) {
        return seedSingleMap[s.id];
      }
      const centerFallback = s.center || "-";
      return {
        id: s.id,
        number: Number(s.number),
        title: s.title,
        year: Number(s.year),
        releaseDate: s.releaseDate,
        center: centerFallback,
        mainSong: normalizeTrack(s.mainSong, 16, centerFallback),
        couplingSongs: (s.couplingSongs || []).map(c =>
          normalizeTrack(c, 12, centerFallback)
        )
      };
    });

    const albums = (parsed.albums || seed.albums).map(a => {
      const firstTrack = (a.tracklist || [])[0] as unknown;
      if (typeof firstTrack === "string" && seedAlbumMap[a.id]) {
        return seedAlbumMap[a.id];
      }
      return {
        id: a.id,
        title: a.title,
        releaseDate: a.releaseDate,
        year: Number(a.year),
        type: a.type || "Studio Album",
        tracklist: (a.tracklist || []).map(t => normalizeTrack(t, 16, "-"))
      };
    });

    const senbatsu: SenbatsuFormation[] = (parsed.senbatsu || seed.senbatsu).map(sb => {
      const legacy = sb as unknown as {
        row1?: SenbatsuSlot[];
        row2?: SenbatsuSlot[];
        row3?: SenbatsuSlot[];
        members?: SenbatsuSlot[];
        totalMembers?: number;
      };
      const membersList = Array.isArray(legacy.members)
        ? legacy.members
        : [...(legacy.row1 || []), ...(legacy.row2 || []), ...(legacy.row3 || [])];
      return {
        id: sb.id,
        releaseOrder: Number(sb.releaseOrder),
        singleTitle: sb.singleTitle,
        totalMembers: Number(legacy.totalMembers) || membersList.length || 16,
        center: sb.center,
        members: membersList
      };
    });

    const theaterSchedules: TheaterSchedule[] = (
      parsed.theaterSchedules || seed.theaterSchedules
    ).map(sch => ({
      ...sch,
      segments: (sch.segments || []).map(seg => ({
        id: seg.id,
        label: seg.label,
        slots: (seg.slots || []).map(sl => ({
          memberId: sl.memberId,
          isCenter: Boolean(sl.isCenter),
          note: sl.note || ""
        }))
      }))
    }));

    const migrated: AppData = {
      members: parsed.members || seed.members,
      singles,
      albums,
      theater: (parsed.theater || seed.theater).map(th => ({
        ...th,
        songs: (th.songs || []).map(s => normalizeTrack(s))
      })),
      theaterSchedules,
      senbatsu,
      events: parsed.events || seed.events,
      birthdayConcerts: (parsed.birthdayConcerts || seed.birthdayConcerts).map(bc => ({
        ...bc,
        highlights: (bc.highlights || []).map(h => normalizeTrack(h))
      }))
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
    return migrated;
  } catch {
    return createInitialData();
  }
}

export function saveAppData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function exportMembersCsv(members: Member[]): void {
  const headers = ["DE", "Full Name", "Nick Name", "Gen", "Age", "DoB", "Start", "4th", "5th", "6th", "Slot"];
  const rows = sortMembersByTeamThenDe(members).map(m => [
    m.de,
    m.fullName,
    m.nickName,
    m.gen,
    calculateAgeFromDoB(m.dob),
    m.dob,
    m.start,
    m.fourth,
    m.fifth,
    m.sixth,
    m.slot
  ]);
  const csv = [headers, ...rows]
    .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "SUB48-Members-Archive.csv";
  a.click();
  URL.revokeObjectURL(url);
}
