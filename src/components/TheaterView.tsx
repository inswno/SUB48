import React, { useMemo, useState } from "react";
import { CalendarDays, ListMusic, Plus, X } from "lucide-react";
import { ACTIVE_TEAMS } from "../data/initialData";
import type {
  ActiveTeamName,
  Member,
  TheaterSchedule,
  TheaterSetlist,
  TrackItem
} from "../types/sub48";
import { getTeamRank, uid } from "../utils/helpers";
import { EmptyStateCard, ModalShell, StickyToolbar, TeamBadge } from "./SharedUI";
import { TheaterBlockingStudio } from "./TheaterBlockingStudio";

interface TheaterViewProps {
  setlists: TheaterSetlist[];
  schedules: TheaterSchedule[];
  members: Member[];
  onSaveSetlists: (next: TheaterSetlist[]) => void;
  onSaveSchedules: (next: TheaterSchedule[]) => void;
  onNotify: (msg: string, type?: "success" | "info" | "warning" | "error") => void;
}

export const TheaterView: React.FC<TheaterViewProps> = ({
  setlists,
  schedules,
  members,
  onSaveSetlists,
  onSaveSchedules,
  onNotify
}) => {
  const [subMode, setSubMode] = useState<"schedule" | "setlist">("schedule");
  const [teamFilter, setTeamFilter] = useState<string>("Semua Tim");
  const [searchQuery, setSearchQuery] = useState("");
  const [setlistModalOpen, setSetlistModalOpen] = useState(false);
  const [editingSetlist, setEditingSetlist] = useState<TheaterSetlist | null>(null);

  const filteredSetlists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...setlists]
      .filter(th => {
        const matchTeam = teamFilter === "Semua Tim" || th.team === teamFilter;
        const hay = [
          th.number,
          th.name,
          th.team,
          ...th.songs.flatMap(s => [s.title, s.center])
        ];
        const matchQ = !q || hay.some(v => String(v).toLowerCase().includes(q));
        return matchTeam && matchQ;
      })
      .sort((a, b) => getTeamRank(a.team) - getTeamRank(b.team));
  }, [searchQuery, setlists, teamFilter]);

  return (
    <div className="animate-view space-y-3.5">
      {/* Segmented Workspace Toggle: Jadwal & Urutan Member | Arsip Setlist */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center p-0.5 rounded-xl bg-[#F4F0EC] border border-[#EAE4DC]">
          <button
            type="button"
            onClick={() => setSubMode("schedule")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              subMode === "schedule"
                ? "bg-white text-[#2D2725] shadow-xs"
                : "text-[#6F6661] hover:text-[#2D2725]"
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5 text-[#B08988]" />
            Jadwal Teater &amp; Urutan Member
          </button>
          <button
            type="button"
            onClick={() => setSubMode("setlist")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              subMode === "setlist"
                ? "bg-white text-[#2D2725] shadow-xs"
                : "text-[#6F6661] hover:text-[#2D2725]"
            }`}
          >
            <ListMusic className="w-3.5 h-3.5 text-[#6A5184]" />
            Arsip Setlist Teater ({setlists.length})
          </button>
        </div>
      </div>

      {subMode === "schedule" ? (
        <TheaterBlockingStudio
          schedules={schedules}
          setlists={setlists}
          members={members}
          onSaveSchedules={onSaveSchedules}
          onNotify={onNotify}
        />
      ) : (
        <div>
          <StickyToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            placeholder="Cari nama setlist, kode, center, atau judul lagu teater..."
            filters={
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F4F0EC] border border-[#EAE4DC] overflow-x-auto max-w-full">
                {["Semua Tim", "Team S", "Team U", "Team B", "Trainee"].map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTeamFilter(t)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      teamFilter === t
                        ? "bg-white text-[#2D2725] shadow-xs"
                        : "text-[#6F6661] hover:text-[#2D2725]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            }
            actions={
              <button
                type="button"
                onClick={() => {
                  setEditingSetlist(null);
                  setSetlistModalOpen(true);
                }}
                className="btn-gradient inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Setlist
              </button>
            }
          />

          {filteredSetlists.length === 0 ? (
            <EmptyStateCard
              message="Belum ada setlist teater yang cocok."
              actionLabel="+ Tambah Setlist"
              onAction={() => {
                setEditingSetlist(null);
                setSetlistModalOpen(true);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredSetlists.map(th => {
                const isRunning = th.senshuuraku.toLowerCase() === "berjalan";
                return (
                  <article
                    key={th.id}
                    data-team={th.team}
                    className="interactive-card rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-semibold text-[#6F6661] tabular-nums">
                          Setlist {th.number}
                          {isRunning ? " · Berjalan" : ""}
                        </span>
                        <TeamBadge team={th.team} />
                      </div>
                      <h3 className="font-display font-bold text-sm sm:text-base text-[#2D2725] leading-snug">
                        {th.name}
                      </h3>
                      <p className="text-[11px] text-[#6F6661] mt-0.5 tabular-nums">
                        Shonichi {th.shonichi} — Senshuuraku {th.senshuuraku}
                      </p>

                      <div className="mt-2.5 pt-2 border-t border-[#EAE4DC]/80">
                        <p className="text-[11px] font-semibold text-[#6F6661] mb-1.5">
                          Daftar Lagu &amp; Unit ({th.songs.length})
                        </p>
                        <ul className="space-y-1 text-[11px] text-[#5D544F] tabular-nums">
                          {th.songs.map((song, idx) => (
                            <li
                              key={idx}
                              className="flex items-center justify-between gap-2 pb-1 border-b border-[#EAE4DC]/40 last:border-b-0 last:pb-0"
                            >
                              <div className="flex items-baseline gap-1 min-w-0">
                                <span className="text-[#9A8C98] font-semibold shrink-0">
                                  {String(idx + 1).padStart(2, "0")}.
                                </span>
                                <span className="font-medium text-[#2D2725] truncate">
                                  {song.title}
                                </span>
                              </div>
                              <span className="text-[10px] text-[#6F6661] shrink-0">
                                {song.memberCount > 0
                                  ? `${song.memberCount}M`
                                  : "Inst."}
                                {song.center &&
                                song.center !== "-" &&
                                song.center !== "Instrumental"
                                  ? ` · ${song.center}`
                                  : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-[#EAE4DC]/70 flex items-center justify-end gap-3 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSetlist(th);
                          setSetlistModalOpen(true);
                        }}
                        className="font-semibold text-[#6A5184] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSaveSetlists(setlists.filter(x => x.id !== th.id));
                          onNotify("Setlist teater berhasil dihapus.", "warning");
                        }}
                        className="font-semibold text-[#B08988] hover:underline cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <SetlistFormModal
            open={setlistModalOpen}
            setlist={editingSetlist}
            onClose={() => setSetlistModalOpen(false)}
            onSave={record => {
              if (editingSetlist) {
                onSaveSetlists(
                  setlists.map(s => (s.id === record.id ? record : s))
                );
                onNotify("Setlist teater berhasil diperbarui.", "success");
              } else {
                onSaveSetlists([...setlists, record]);
                onNotify("Setlist teater baru berhasil ditambahkan.", "success");
              }
              setSetlistModalOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
};

const SetlistFormModal: React.FC<{
  open: boolean;
  setlist: TheaterSetlist | null;
  onClose: () => void;
  onSave: (s: TheaterSetlist) => void;
}> = ({ open, setlist, onClose, onSave }) => {
  const [number, setNumber] = useState("");
  const [team, setTeam] = useState<ActiveTeamName>("Team S");
  const [name, setName] = useState("");
  const [shonichi, setShonichi] = useState("01/05/2026");
  const [senshuuraku, setSenshuuraku] = useState("Berjalan");
  const [songs, setSongs] = useState<TrackItem[]>([
    { title: "", memberCount: 16, center: "" }
  ]);

  React.useEffect(() => {
    if (!open) return;
    if (setlist) {
      setNumber(setlist.number);
      setTeam(setlist.team);
      setName(setlist.name);
      setShonichi(setlist.shonichi);
      setSenshuuraku(setlist.senshuuraku);
      setSongs(
        setlist.songs.length
          ? setlist.songs.map(s => ({ ...s }))
          : [{ title: "", memberCount: 16, center: "" }]
      );
    } else {
      setNumber("");
      setTeam("Team S");
      setName("");
      setShonichi("01/05/2026");
      setSenshuuraku("Berjalan");
      setSongs([{ title: "", memberCount: 16, center: "" }]);
    }
  }, [open, setlist]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: setlist?.id || uid("th"),
      number: number.trim(),
      name: name.trim(),
      team,
      shonichi: shonichi.trim(),
      senshuuraku: senshuuraku.trim(),
      songs: songs.filter(s => s.title.trim())
    });
  };

  return (
    <ModalShell
      open={open}
      title={setlist ? "Edit Setlist Teater" : "Tambah Setlist Teater"}
      subtitle="Kelola setlist teater beserta jumlah partisipasi member & Center di tiap lagu"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Nomor Setlist *
            </label>
            <input
              required
              value={number}
              onChange={e => setNumber(e.target.value)}
              placeholder="S3 / U2 / B2"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Tim *
            </label>
            <select
              value={team}
              onChange={e => setTeam(e.target.value as ActiveTeamName)}
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
            >
              {ACTIVE_TEAMS.map(t => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
            Nama Setlist *
          </label>
          <input
            required
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Setlist S3 — ..."
            className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Shonichi (Tanggal Perdana)
            </label>
            <input
              required
              value={shonichi}
              onChange={e => setShonichi(e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Senshuuraku (Tanggal Akhir / Berjalan)
            </label>
            <input
              required
              value={senshuuraku}
              onChange={e => setSenshuuraku(e.target.value)}
              placeholder="Berjalan atau DD/MM/YYYY"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#2D2725]">
              Daftar Lagu &amp; Unit Song (Judul · Jml Member · Center)
            </label>
            <button
              type="button"
              onClick={() =>
                setSongs(prev => [...prev, { title: "", memberCount: 16, center: "" }])
              }
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-[#EAE4DC] hover:border-[#B08988] text-[#2D2725] cursor-pointer"
            >
              + Tambah Lagu
            </button>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {songs.map((song, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-1.5 items-center p-1.5 rounded-lg bg-white border border-[#EAE4DC]"
              >
                <input
                  required
                  value={song.title}
                  onChange={e => {
                    const next = [...songs];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setSongs(next);
                  }}
                  placeholder="Judul lagu / Unit"
                  className="col-span-12 sm:col-span-5 px-2 py-1 rounded-md border border-[#EAE4DC] bg-[#FAF8F6] text-xs"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={song.memberCount}
                  onChange={e => {
                    const next = [...songs];
                    next[idx] = {
                      ...next[idx],
                      memberCount: Number(e.target.value)
                    };
                    setSongs(next);
                  }}
                  placeholder="Jml"
                  className="col-span-5 sm:col-span-3 px-2 py-1 rounded-md border border-[#EAE4DC] bg-[#FAF8F6] text-xs tabular-nums"
                />
                <input
                  required
                  value={song.center}
                  onChange={e => {
                    const next = [...songs];
                    next[idx] = { ...next[idx], center: e.target.value };
                    setSongs(next);
                  }}
                  placeholder="Center"
                  className="col-span-6 sm:col-span-3 px-2 py-1 rounded-md border border-[#EAE4DC] bg-[#FAF8F6] text-xs"
                />
                <div className="col-span-1 flex justify-end">
                  {songs.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSongs(prev => prev.filter((_, i) => i !== idx))
                      }
                      className="w-6 h-6 rounded-md flex items-center justify-center text-xs text-[#B08988] hover:bg-[#FAF0F0] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-1 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F0EC] text-[#5D544F] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="btn-gradient px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
          >
            Simpan Setlist
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
