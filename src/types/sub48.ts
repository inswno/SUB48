export type TeamName = "Team S" | "Team U" | "Team B" | "Trainee" | "X";
export type ActiveTeamName = "Team S" | "Team U" | "Team B" | "Trainee";
export type TeamTimelineValue = TeamName | "-";

export interface Member {
  id: string;
  de: number;
  fullName: string;
  nickName: string;
  gen: number;
  dob: string;
  start: TeamTimelineValue;
  fourth: TeamTimelineValue;
  fifth: TeamTimelineValue;
  sixth: TeamName;
  slot: string;
}

export interface TrackItem {
  title: string;
  memberCount: number;
  center: string;
}

export interface SingleItem {
  id: string;
  number: number;
  title: string;
  year: number;
  releaseDate: string;
  center: string;
  mainSong: TrackItem;
  couplingSongs: TrackItem[];
}

export interface AlbumItem {
  id: string;
  title: string;
  releaseDate: string;
  year: number;
  type: "Studio Album" | "Best Album";
  tracklist: TrackItem[];
}

export interface TheaterSetlist {
  id: string;
  number: string;
  name: string;
  team: ActiveTeamName;
  shonichi: string;
  senshuuraku: string;
  songs: TrackItem[];
}

export type TheaterScheduleMode = "per_tim" | "gabungan";

export interface TheaterLineupSlot {
  memberId: string;
  isCenter?: boolean;
  note?: string;
}

export interface TheaterSegmentLineup {
  id: string;
  label: string;
  slots: TheaterLineupSlot[];
}

export interface TheaterSchedule {
  id: string;
  title: string;
  date: string;
  time: string;
  setlistId: string;
  setlistName: string;
  mode: TheaterScheduleMode;
  teams: ActiveTeamName[];
  notes: string;
  segments: TheaterSegmentLineup[];
}

export interface SenbatsuSlot {
  name: string;
  team: TeamName | string;
}

export interface SenbatsuFormation {
  id: string;
  releaseOrder: number;
  singleTitle: string;
  totalMembers: number;
  center: SenbatsuSlot;
  members: SenbatsuSlot[];
}

export interface EventItem {
  id: string;
  name: string;
  date: string;
  venue: string;
  category: "Konser" | "Anniversary" | "Sousenkyo" | "Handshake" | "Request Hour";
  notes: string;
}

export interface BirthdayConcert {
  id: string;
  title: string;
  edition: string;
  year: number;
  date: string;
  venue: string;
  theme: string;
  teams: ActiveTeamName[];
  isUpcoming: boolean;
  highlights: TrackItem[];
}

export interface AppData {
  members: Member[];
  singles: SingleItem[];
  albums: AlbumItem[];
  theater: TheaterSetlist[];
  theaterSchedules: TheaterSchedule[];
  senbatsu: SenbatsuFormation[];
  events: EventItem[];
  birthdayConcerts: BirthdayConcert[];
}

export type MainTab =
  | "dashboard"
  | "discography"
  | "theater"
  | "senbatsu"
  | "events"
  | "birthday";
