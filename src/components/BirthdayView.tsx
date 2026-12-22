import React, { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { ACTIVE_TEAMS } from "../data/initialData";
import type { ActiveTeamName, BirthdayConcert, TrackItem } from "../types/sub48";
import { getTeamRank, uid } from "../utils/helpers";
import { EmptyStateCard, ModalShell, StickyToolbar, TeamBadge } from "./SharedUI";

interface BirthdayViewProps {
  concerts: BirthdayConcert[];
  onSaveConcerts: (next: BirthdayConcert[]) => void;
  onNotify: (msg: string, type?: "success" | "info" | "warning" | "error") => void;
}

export const BirthdayView: React.FC<BirthdayViewProps> = ({
  concerts,
  onSaveConcerts,
  onNotify
}) => {
  const [yearFilter, setYearFilter] = useState<string>("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [detailConcert, setDetailConcert] = useState<BirthdayConcert | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingConcert, setEditingConcert] = useState<BirthdayConcert | null>(
    null
  );

  const years = useMemo(() => {
    const unique = Array.from(new Set(concerts.map(b => String(b.year)))).sort(
      (a, b) => Number(b) - Number(a)
    );
    return ["Semua", ...unique];
  }, [concerts]);

  const filteredConcerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...concerts]
      .filter(bc => {
        const matchYear = yearFilter === "Semua" || String(bc.year) === yearFilter;
        const hay = [
          bc.title,
          bc.edition,
          bc.venue,
          bc.theme,
          ...bc.teams,
          ...bc.highlights.flatMap(h => [h.title, h.center])
        ];
        const matchQ = !q || hay.some(v => String(v).toLowerCase().includes(q));
        return matchYear && matchQ;
      })
      .sort((a, b) => Number(b.year) - Number(a.year));
  }, [concerts, searchQuery, yearFilter]);

  return (
    <div className="animate-view">
      <StickyToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari judul konser, edisi anniversary, venue, tema, atau lagu..."
        filters={
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F4F0EC] border border-[#EAE4DC] overflow-x-auto max-w-full">
            {years.map(y => (
              <button
                key={y}
                type="button"
                onClick={() => setYearFilter(y)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  yearFilter === y
                    ? "bg-white text-[#2D2725] shadow-xs"
                    : "text-[#6F6661] hover:text-[#2D2725]"
                }`}
              >
                {y === "Semua" ? "Semua Tahun" : `Th-${y}`}
              </button>
            ))}
          </div>
        }
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingConcert(null);
              setModalOpen(true);
            }}
            className="btn-gradient inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Birthday Concert
          </button>
        }
      />

      {filteredConcerts.length === 0 ? (
        <EmptyStateCard
          message="Belum ada arsip Birthday Concert SUB48."
          actionLabel="+ Tambah Birthday Concert"
          onAction={() => {
            setEditingConcert(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredConcerts.map(bc => {
            const orderedTeams = [...bc.teams].sort(
              (a, b) => getTeamRank(a) - getTeamRank(b)
            );
            return (
              <article
                key={bc.id}
                className="interactive-card rounded-xl p-4 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5 text-[11px]">
                    <span className="font-semibold text-[#6A5184]">{bc.edition}</span>
                    <span className="font-medium text-[#946846]">
                      {bc.isUpcoming ? "Upcoming" : `Arsip Tahun ke-${bc.year}`}
                    </span>
                  </div>

                  <h3 className="font-display font-bold text-sm sm:text-base text-[#2D2725] leading-snug">
                    {bc.title}
                  </h3>
                  <p className="text-[11px] text-[#6F6661] mt-1 tabular-nums">
                    {bc.date} · {bc.venue}
                  </p>
                  <p className="text-[11px] italic text-[#7B6E68] mt-1 line-clamp-2">
                    “{bc.theme}”
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-[#EAE4DC]/80">
                    <div className="flex flex-wrap gap-1">
                      {orderedTeams.map(t => (
                        <TeamBadge key={t} team={t} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#EAE4DC]/70 flex items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setDetailConcert(bc)}
                    className="font-semibold text-[#436E55] hover:underline cursor-pointer"
                  >
                    Lihat Setlist ({bc.highlights.length})
                  </button>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingConcert(bc);
                        setModalOpen(true);
                      }}
                      className="font-semibold text-[#6A5184] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveConcerts(concerts.filter(x => x.id !== bc.id));
                        onNotify("Birthday Concert berhasil dihapus.", "warning");
                      }}
                      className="font-semibold text-[#B08988] hover:underline cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Setlist Modal */}
      <ModalShell
        open={Boolean(detailConcert)}
        title={detailConcert?.title || ""}
        subtitle={
          detailConcert
            ? `${detailConcert.edition} · ${detailConcert.date} · ${detailConcert.venue}`
            : ""
        }
        onClose={() => setDetailConcert(null)}
      >
        {detailConcert && (
          <div className="space-y-3.5">
            <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC]">
              <p className="text-[11px] font-semibold text-[#6F6661]">
                Tema &amp; Konsep Konser
              </p>
              <p className="text-xs sm:text-sm font-medium text-[#2D2725] mt-0.5">
                “{detailConcert.theme}”
              </p>
              <div className="flex flex-wrap gap-1 mt-2">
                {[...detailConcert.teams]
                  .sort((a, b) => getTeamRank(a) - getTeamRank(b))
                  .map(t => (
                    <TeamBadge key={t} team={t} />
                  ))}
              </div>
            </div>

            <div>
              <h4 className="font-display font-bold text-xs sm:text-sm text-[#2D2725] mb-2">
                Setlist Lagu &amp; Highlight Utama Konser
              </h4>
              <ol className="space-y-1.5 text-xs text-[#5D544F] tabular-nums">
                {detailConcert.highlights.map((h, i) => (
                  <li
                    key={i}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#EAE4DC]"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="font-bold text-[#9A8C98] w-5 shrink-0">
                        {String(i + 1).padStart(2, "0")}.
                      </span>
                      <span className="font-medium text-[#2D2725]">{h.title}</span>
                    </div>
                    <span className="text-[11px] text-[#6F6661] shrink-0">
                      {h.memberCount > 0 ? `${h.memberCount} Member` : "Instrumental"}
                      {h.center && h.center !== "-" && h.center !== "Instrumental"
                        ? ` · Center: ${h.center}`
                        : ""}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="pt-2 border-t border-[#EAE4DC] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailConcert(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F0EC] text-[#5D544F] cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailConcert;
                  setDetailConcert(null);
                  setEditingConcert(target);
                  setModalOpen(true);
                }}
                className="btn-gradient px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Edit Konser
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Add / Edit Modal */}
      <BirthdayFormModal
        open={modalOpen}
        concert={editingConcert}
        onClose={() => setModalOpen(false)}
        onSave={record => {
          if (editingConcert) {
            onSaveConcerts(concerts.map(c => (c.id === record.id ? record : c)));
            onNotify("Data Birthday Concert berhasil diperbarui.", "success");
          } else {
            onSaveConcerts([...concerts, record]);
            onNotify("Birthday Concert baru berhasil ditambahkan.", "success");
          }
          setModalOpen(false);
        }}
      />
    </div>
  );
};

const BirthdayFormModal: React.FC<{
  open: boolean;
  concert: BirthdayConcert | null;
  onClose: () => void;
  onSave: (bc: BirthdayConcert) => void;
}> = ({ open, concert, onClose, onSave }) => {
  const [title, setTitle] = useState("");
  const [edition, setEdition] = useState("");
  const [year, setYear] = useState(4);
  const [date, setDate] = useState("28/03/2028");
  const [venue, setVenue] = useState("");
  const [theme, setTheme] = useState("");
  const [teams, setTeams] = useState<ActiveTeamName[]>([...ACTIVE_TEAMS]);
  const [isUpcoming, setIsUpcoming] = useState(false);
  const [highlights, setHighlights] = useState<TrackItem[]>([
    { title: "", memberCount: 16, center: "" }
  ]);

  React.useEffect(() => {
    if (!open) return;
    if (concert) {
      setTitle(concert.title);
      setEdition(concert.edition);
      setYear(concert.year);
      setDate(concert.date);
      setVenue(concert.venue);
      setTheme(concert.theme);
      setTeams(concert.teams.length ? [...concert.teams] : ["Team S"]);
      setIsUpcoming(concert.isUpcoming);
      setHighlights(
        concert.highlights.length
          ? concert.highlights.map(h => ({ ...h }))
          : [{ title: "", memberCount: 16, center: "" }]
      );
    } else {
      setTitle("");
      setEdition("");
      setYear(4);
      setDate("28/03/2028");
      setVenue("");
      setTheme("");
      setTeams([...ACTIVE_TEAMS]);
      setIsUpcoming(true);
      setHighlights([{ title: "", memberCount: 16, center: "" }]);
    }
  }, [open, concert]);

  const toggleTeam = (t: ActiveTeamName) => {
    setTeams(prev => {
      if (prev.includes(t)) {
        return prev.length > 1 ? prev.filter(x => x !== t) : prev;
      }
      return [...prev, t].sort((a, b) => getTeamRank(a) - getTeamRank(b));
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: concert?.id || uid("bc"),
      title: title.trim(),
      edition: edition.trim(),
      year: Number(year),
      date: date.trim(),
      venue: venue.trim(),
      theme: theme.trim(),
      teams,
      isUpcoming,
      highlights: highlights.filter(h => h.title.trim())
    });
  };

  return (
    <ModalShell
      open={open}
      title={concert ? "Edit Birthday Concert" : "Tambah Birthday Concert SUB48"}
      subtitle="Arsip & jadwal konser perayaan ulang tahun grup beserta setlist"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div>
          <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
            Judul Konser *
          </label>
          <input
            required
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="SUB48 4th Anniversary Concert: ..."
            className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Edisi *
            </label>
            <input
              required
              value={edition}
              onChange={e => setEdition(e.target.value)}
              placeholder="4th Anniversary"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Tahun Ke- *
            </label>
            <input
              type="number"
              min={1}
              required
              value={year}
              onChange={e => setYear(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Tanggal Konser *
            </label>
            <input
              required
              value={date}
              onChange={e => setDate(e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Venue / Lokasi *
            </label>
            <input
              required
              value={venue}
              onChange={e => setVenue(e.target.value)}
              placeholder="Arena / Hall"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Tema / Konsep *
            </label>
            <input
              required
              value={theme}
              onChange={e => setTheme(e.target.value)}
              placeholder="Tagline / konsep panggung"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
            Daftar Pengisi
          </label>
          <div className="flex flex-wrap gap-1.5">
            {ACTIVE_TEAMS.map(t => (
              <label
                key={t}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F6] border border-[#EAE4DC] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={teams.includes(t)}
                  onChange={() => toggleTeam(t)}
                  className="accent-[#B08988]"
                />
                <span className="text-[11px] font-semibold">{t}</span>
              </label>
            ))}
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FBF0E6] border border-[#F0D9C5] cursor-pointer">
              <input
                type="checkbox"
                checked={isUpcoming}
                onChange={e => setIsUpcoming(e.target.checked)}
                className="accent-[#946846]"
              />
              <span className="text-[11px] font-semibold text-[#946846]">
                Tandai Upcoming
              </span>
            </label>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#2D2725]">
              Setlist Lagu / Highlight
            </label>
            <button
              type="button"
              onClick={() =>
                setHighlights(prev => [
                  ...prev,
                  { title: "", memberCount: 16, center: "" }
                ])
              }
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-[#EAE4DC] hover:border-[#B08988] text-[#2D2725] cursor-pointer"
            >
              + Tambah Lagu
            </button>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {highlights.map((h, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-1.5 items-center p-1.5 rounded-lg bg-white border border-[#EAE4DC]"
              >
                <input
                  required
                  value={h.title}
                  onChange={e => {
                    const next = [...highlights];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setHighlights(next);
                  }}
                  placeholder="M01. Judul Lagu / Segmen"
                  className="col-span-12 sm:col-span-5 px-2 py-1 rounded-md border border-[#EAE4DC] bg-[#FAF8F6] text-xs"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={h.memberCount}
                  onChange={e => {
                    const next = [...highlights];
                    next[idx] = {
                      ...next[idx],
                      memberCount: Number(e.target.value)
                    };
                    setHighlights(next);
                  }}
                  placeholder="Jml"
                  className="col-span-5 sm:col-span-3 px-2 py-1 rounded-md border border-[#EAE4DC] bg-[#FAF8F6] text-xs tabular-nums"
                />
                <input
                  required
                  value={h.center}
                  onChange={e => {
                    const next = [...highlights];
                    next[idx] = { ...next[idx], center: e.target.value };
                    setHighlights(next);
                  }}
                  placeholder="Center"
                  className="col-span-6 sm:col-span-3 px-2 py-1 rounded-md border border-[#EAE4DC] bg-[#FAF8F6] text-xs"
                />
                <div className="col-span-1 flex justify-end">
                  {highlights.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setHighlights(prev => prev.filter((_, i) => i !== idx))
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
            Simpan Konser
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
