import React, { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import type { AlbumItem, SingleItem, TrackItem } from "../types/sub48";
import { uid } from "../utils/helpers";
import { EmptyStateCard, ModalShell, StickyToolbar } from "./SharedUI";

interface DiscographyViewProps {
  singles: SingleItem[];
  albums: AlbumItem[];
  onSaveSingles: (next: SingleItem[]) => void;
  onSaveAlbums: (next: AlbumItem[]) => void;
  onNotify: (msg: string, type?: "success" | "info" | "warning" | "error") => void;
}

const TrackMetaInline: React.FC<{ track: TrackItem }> = ({ track }) => {
  const countText =
    track.memberCount > 0 ? `${track.memberCount} Member` : "Instrumental";
  const hasCenter =
    track.center && track.center !== "-" && track.center !== "Instrumental";

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6F6661] tabular-nums shrink-0">
      <span className="px-1.5 py-0.5 rounded bg-[#FAF8F6] border border-[#EAE4DC] font-semibold text-[#5D544F]">
        {countText}
      </span>
      <span aria-hidden="true">·</span>
      <span>
        {hasCenter ? (
          <>
            Center: <strong className="font-semibold text-[#2D2725]">{track.center}</strong>
          </>
        ) : (
          track.center || "-"
        )}
      </span>
    </span>
  );
};

export const DiscographyView: React.FC<DiscographyViewProps> = ({
  singles,
  albums,
  onSaveSingles,
  onSaveAlbums,
  onNotify
}) => {
  const [filter, setFilter] = useState<"all" | "single" | "album">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [singleModalOpen, setSingleModalOpen] = useState(false);
  const [editingSingle, setEditingSingle] = useState<SingleItem | null>(null);

  const [albumModalOpen, setAlbumModalOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<AlbumItem | null>(null);

  const q = searchQuery.trim().toLowerCase();

  const filteredSingles = useMemo(() => {
    return [...singles]
      .sort((a, b) => Number(b.number) - Number(a.number))
      .filter(s => {
        const hay = [
          s.title,
          s.center,
          s.releaseDate,
          s.mainSong.title,
          s.mainSong.center,
          ...s.couplingSongs.flatMap(c => [c.title, c.center])
        ];
        return !q || hay.some(v => String(v).toLowerCase().includes(q));
      });
  }, [q, singles]);

  const filteredAlbums = useMemo(() => {
    return [...albums]
      .sort((a, b) => Number(b.year) - Number(a.year))
      .filter(a => {
        const hay = [
          a.title,
          a.type,
          a.releaseDate,
          ...a.tracklist.flatMap(t => [t.title, t.center])
        ];
        return !q || hay.some(v => String(v).toLowerCase().includes(q));
      });
  }, [albums, q]);

  const showSingles = filter === "all" || filter === "single";
  const showAlbums = filter === "all" || filter === "album";

  return (
    <div className="animate-view">
      <StickyToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari judul single, album, center, atau judul lagu..."
        filters={
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F4F0EC] border border-[#EAE4DC]">
            {(
              [
                { id: "all", label: "Semua Rilis" },
                { id: "single", label: "Single" },
                { id: "album", label: "Album" }
              ] as const
            ).map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filter === f.id
                    ? "bg-white text-[#2D2725] shadow-xs"
                    : "text-[#6F6661] hover:text-[#2D2725]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setEditingAlbum(null);
                setAlbumModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#EAE4DC] hover:border-[#B08988] text-[#2D2725] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Album
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingSingle(null);
                setSingleModalOpen(true);
              }}
              className="btn-gradient inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Single
            </button>
          </>
        }
      />

      {/* Compact Singles Section */}
      {showSingles && (
        <section className="mb-6">
          <div className="flex items-baseline justify-between mb-2.5">
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="font-display text-base font-bold text-[#2D2725]">
                Diskografi Single
              </h2>
              <span className="text-[11px] text-[#6F6661]">
                Year 1 (1+2) · Year 2+ (1+3)
              </span>
            </div>
            <span className="text-xs font-semibold text-[#6F6661] tabular-nums">
              {filteredSingles.length} Single
            </span>
          </div>

          {filteredSingles.length === 0 ? (
            <EmptyStateCard
              message="Belum ada single yang sesuai."
              actionLabel="+ Tambah Single"
              onAction={() => {
                setEditingSingle(null);
                setSingleModalOpen(true);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredSingles.map(s => {
                const isYear1 = Number(s.year) === 1;
                return (
                  <article
                    key={s.id}
                    className="interactive-card rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1 text-[11px] tabular-nums">
                        <span className="font-semibold text-[#B08988]">
                          Single #{s.number} · {s.releaseDate}
                        </span>
                        <span className="font-medium text-[#6F6661]">
                          {isYear1 ? "Year 1 (1+2)" : `Year ${s.year} (1+3)`}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display font-bold text-sm sm:text-base text-[#2D2725]">
                          {s.title}
                        </h3>
                        <span className="text-[11px] text-[#6F6661]">
                          Center Era: <strong className="text-[#2D2725]">{s.center}</strong>
                        </span>
                      </div>

                      <div className="mt-2.5 pt-2.5 border-t border-[#EAE4DC]/80 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-[#EBF3EE] text-[#436E55] font-semibold text-[10px] shrink-0">
                              MAIN
                            </span>
                            <span className="font-semibold text-[#2D2725] truncate">
                              {s.mainSong.title}
                            </span>
                          </div>
                          <TrackMetaInline track={s.mainSong} />
                        </div>

                        {s.couplingSongs.map((c, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-[#F4F0EC] text-[#6F6661] font-semibold text-[10px] shrink-0 tabular-nums">
                                C{idx + 1}
                              </span>
                              <span className="text-[#5D544F] truncate">{c.title}</span>
                            </div>
                            <TrackMetaInline track={c} />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#EAE4DC]/70 flex items-center justify-end gap-3 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSingle(s);
                          setSingleModalOpen(true);
                        }}
                        className="font-semibold text-[#6A5184] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSaveSingles(singles.filter(x => x.id !== s.id));
                          onNotify("Single berhasil dihapus.", "warning");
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
        </section>
      )}

      {/* Compact Albums Section */}
      {showAlbums && (
        <section>
          <div className="flex items-baseline justify-between mb-2.5">
            <h2 className="font-display text-base font-bold text-[#2D2725]">
              Diskografi Album
            </h2>
            <span className="text-xs font-semibold text-[#6F6661] tabular-nums">
              {filteredAlbums.length} Album
            </span>
          </div>

          {filteredAlbums.length === 0 ? (
            <EmptyStateCard
              message="Belum ada album yang sesuai."
              actionLabel="+ Tambah Album"
              onAction={() => {
                setEditingAlbum(null);
                setAlbumModalOpen(true);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredAlbums.map(a => (
                <article
                  key={a.id}
                  className="interactive-card rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1 text-[11px] tabular-nums">
                      <span className="font-semibold text-[#3B698C]">
                        Tahun ke-{a.year} · {a.releaseDate}
                      </span>
                      <span className="font-medium text-[#6F6661]">{a.type}</span>
                    </div>
                    <h3 className="font-display font-bold text-sm sm:text-base text-[#2D2725]">
                      {a.title}
                    </h3>

                    <div className="mt-2.5 pt-2.5 border-t border-[#EAE4DC]/80">
                      <p className="text-[11px] font-semibold text-[#6F6661] mb-1.5">
                        Tracklist ({a.tracklist.length} lagu)
                      </p>
                      <ol className="space-y-1 text-xs text-[#5D544F] tabular-nums">
                        {a.tracklist.map((t, idx) => (
                          <li
                            key={idx}
                            className="flex items-center justify-between gap-2 pb-1 border-b border-[#EAE4DC]/40 last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-[#9A8C98] font-semibold w-5 shrink-0">
                                {String(idx + 1).padStart(2, "0")}.
                              </span>
                              <span className="font-medium text-[#2D2725] truncate">
                                {t.title}
                              </span>
                            </div>
                            <TrackMetaInline track={t} />
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#EAE4DC]/70 flex items-center justify-end gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAlbum(a);
                        setAlbumModalOpen(true);
                      }}
                      className="font-semibold text-[#6A5184] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveAlbums(albums.filter(x => x.id !== a.id));
                        onNotify("Album berhasil dihapus.", "warning");
                      }}
                      className="font-semibold text-[#B08988] hover:underline cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <SingleFormModal
        open={singleModalOpen}
        single={editingSingle}
        nextNumber={
          singles.length ? Math.max(...singles.map(x => Number(x.number) || 0)) + 1 : 1
        }
        onClose={() => setSingleModalOpen(false)}
        onSave={record => {
          if (editingSingle) {
            onSaveSingles(singles.map(s => (s.id === record.id ? record : s)));
            onNotify("Single berhasil diperbarui.", "success");
          } else {
            onSaveSingles([...singles, record]);
            onNotify("Single baru berhasil disimpan.", "success");
          }
          setSingleModalOpen(false);
        }}
      />

      <AlbumFormModal
        open={albumModalOpen}
        album={editingAlbum}
        onClose={() => setAlbumModalOpen(false)}
        onSave={record => {
          if (editingAlbum) {
            onSaveAlbums(albums.map(a => (a.id === record.id ? record : a)));
            onNotify("Album berhasil diperbarui.", "success");
          } else {
            onSaveAlbums([...albums, record]);
            onNotify("Album baru berhasil ditambahkan.", "success");
          }
          setAlbumModalOpen(false);
        }}
      />
    </div>
  );
};

const SingleFormModal: React.FC<{
  open: boolean;
  single: SingleItem | null;
  nextNumber: number;
  onClose: () => void;
  onSave: (s: SingleItem) => void;
}> = ({ open, single, nextNumber, onClose, onSave }) => {
  const [number, setNumber] = useState(nextNumber);
  const [year, setYear] = useState(2);
  const [releaseDate, setReleaseDate] = useState("01/06/2026");
  const [title, setTitle] = useState("");
  const [center, setCenter] = useState("");
  const [mainSong, setMainSong] = useState<TrackItem>({
    title: "",
    memberCount: 16,
    center: ""
  });
  const [couplings, setCouplings] = useState<TrackItem[]>([
    { title: "", memberCount: 12, center: "" },
    { title: "", memberCount: 12, center: "" },
    { title: "", memberCount: 12, center: "" }
  ]);

  React.useEffect(() => {
    if (!open) return;
    if (single) {
      setNumber(single.number);
      setYear(single.year);
      setReleaseDate(single.releaseDate);
      setTitle(single.title);
      setCenter(single.center);
      setMainSong({ ...single.mainSong });
      const targetLen = single.year === 1 ? 2 : 3;
      const padded = single.couplingSongs.map(c => ({ ...c }));
      while (padded.length < targetLen) {
        padded.push({ title: "", memberCount: 12, center: "" });
      }
      setCouplings(padded.slice(0, targetLen));
    } else {
      setNumber(nextNumber);
      setYear(2);
      setReleaseDate("01/06/2026");
      setTitle("");
      setCenter("");
      setMainSong({ title: "", memberCount: 16, center: "" });
      setCouplings([
        { title: "", memberCount: 12, center: "" },
        { title: "", memberCount: 12, center: "" },
        { title: "", memberCount: 12, center: "" }
      ]);
    }
  }, [open, single, nextNumber]);

  const handleYearChange = (nextYear: number) => {
    setYear(nextYear);
    const needed = nextYear === 1 ? 2 : 3;
    setCouplings(prev => {
      const next = [...prev];
      while (next.length < needed) {
        next.push({ title: "", memberCount: 12, center: "" });
      }
      return next.slice(0, needed);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const count = year === 1 ? 2 : 3;
    onSave({
      id: single?.id || uid("sg"),
      number: Number(number),
      title: title.trim(),
      year: Number(year),
      releaseDate: releaseDate.trim(),
      center: center.trim(),
      mainSong: {
        title: mainSong.title.trim(),
        memberCount: Number(mainSong.memberCount || 0),
        center: mainSong.center.trim()
      },
      couplingSongs: couplings.slice(0, count).map(c => ({
        title: c.title.trim(),
        memberCount: Number(c.memberCount || 0),
        center: c.center.trim()
      }))
    });
  };

  return (
    <ModalShell
      open={open}
      title={single ? "Edit Single" : "Tambah Single Baru"}
      subtitle="Atur judul, jumlah posisi member, dan Center di setiap lagu (Year 1 = 1+2, Year 2+ = 1+3)"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Nomor Single *
            </label>
            <input
              type="number"
              min={1}
              required
              value={number}
              onChange={e => setNumber(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Tahun Rilis (Era) *
            </label>
            <select
              value={year}
              onChange={e => handleYearChange(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
            >
              <option value={1}>Tahun ke-1 (1 Main + 2 Coupling)</option>
              <option value={2}>Tahun ke-2 (1 Main + 3 Coupling)</option>
              <option value={3}>Tahun ke-3 (1 Main + 3 Coupling)</option>
              <option value={4}>Tahun ke-4+ (1 Main + 3 Coupling)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Tanggal Rilis *
            </label>
            <input
              required
              value={releaseDate}
              onChange={e => setReleaseDate(e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Judul Single *
            </label>
            <input
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Single 5 — ..."
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Center Era Single *
            </label>
            <input
              required
              value={center}
              onChange={e => setCenter(e.target.value)}
              placeholder="Nama Center"
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
            />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#2D2725]">
              Struktur Lagu, Jumlah Member &amp; Center
            </span>
            <span className="text-[11px] font-semibold text-[#6A5184]">
              {year === 1 ? "Year 1: 1 Main + 2 Coupling" : `Year ${year}: 1 Main + 3 Coupling`}
            </span>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#436E55] mb-1">
              Main Song (Judul · Jml Member · Center) *
            </label>
            <div className="grid grid-cols-12 gap-2">
              <input
                required
                value={mainSong.title}
                onChange={e => setMainSong({ ...mainSong, title: e.target.value })}
                placeholder="Judul lagu utama"
                className="col-span-12 sm:col-span-6 px-2.5 py-1.5 rounded-lg border border-[#CDE2D5] bg-white text-xs"
              />
              <input
                type="number"
                min={0}
                required
                value={mainSong.memberCount}
                onChange={e =>
                  setMainSong({ ...mainSong, memberCount: Number(e.target.value) })
                }
                placeholder="Jml (16)"
                className="col-span-5 sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#CDE2D5] bg-white text-xs tabular-nums"
              />
              <input
                required
                value={mainSong.center}
                onChange={e => setMainSong({ ...mainSong, center: e.target.value })}
                placeholder="Center lagu"
                className="col-span-7 sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-[#CDE2D5] bg-white text-xs"
              />
            </div>
          </div>

          {couplings.map((item, idx) => (
            <div key={idx}>
              <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
                Coupling Song {idx + 1} (Judul · Jml Member · Center) *
              </label>
              <div className="grid grid-cols-12 gap-2">
                <input
                  required
                  value={item.title}
                  onChange={e => {
                    const next = [...couplings];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setCouplings(next);
                  }}
                  placeholder={`Judul coupling song ${idx + 1}`}
                  className="col-span-12 sm:col-span-6 px-2.5 py-1.5 rounded-lg border border-[#EAE4DC] bg-white text-xs"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={item.memberCount}
                  onChange={e => {
                    const next = [...couplings];
                    next[idx] = {
                      ...next[idx],
                      memberCount: Number(e.target.value)
                    };
                    setCouplings(next);
                  }}
                  placeholder="Jml (12)"
                  className="col-span-5 sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#EAE4DC] bg-white text-xs tabular-nums"
                />
                <input
                  required
                  value={item.center}
                  onChange={e => {
                    const next = [...couplings];
                    next[idx] = { ...next[idx], center: e.target.value };
                    setCouplings(next);
                  }}
                  placeholder="Center lagu"
                  className="col-span-7 sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-[#EAE4DC] bg-white text-xs"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#F4F0EC] text-[#5D544F] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="btn-gradient px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Simpan Single
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

const AlbumFormModal: React.FC<{
  open: boolean;
  album: AlbumItem | null;
  onClose: () => void;
  onSave: (a: AlbumItem) => void;
}> = ({ open, album, onClose, onSave }) => {
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"Studio Album" | "Best Album">("Studio Album");
  const [year, setYear] = useState(3);
  const [releaseDate, setReleaseDate] = useState("01/09/2026");
  const [tracklist, setTracklist] = useState<TrackItem[]>([
    { title: "", memberCount: 16, center: "" }
  ]);

  React.useEffect(() => {
    if (!open) return;
    if (album) {
      setTitle(album.title);
      setType(album.type);
      setYear(album.year);
      setReleaseDate(album.releaseDate);
      setTracklist(
        album.tracklist.length
          ? album.tracklist.map(t => ({ ...t }))
          : [{ title: "", memberCount: 16, center: "" }]
      );
    } else {
      setTitle("");
      setType("Studio Album");
      setYear(3);
      setReleaseDate("01/09/2026");
      setTracklist([{ title: "", memberCount: 16, center: "" }]);
    }
  }, [open, album]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: album?.id || uid("al"),
      title: title.trim(),
      type,
      year: Number(year),
      releaseDate: releaseDate.trim(),
      tracklist: tracklist.filter(t => t.title.trim())
    });
  };

  return (
    <ModalShell
      open={open}
      title={album ? "Edit Album" : "Tambah Album Baru"}
      subtitle="Kelola Studio Album atau Best Album beserta jumlah posisi member & Center per lagu"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
        <div>
          <label className="block text-xs font-semibold text-[#6F6661] mb-1">
            Nama Album *
          </label>
          <input
            required
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Contoh: Album 3 — Harmony Stage"
            className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Jenis Album
            </label>
            <select
              value={type}
              onChange={e =>
                setType(e.target.value as "Studio Album" | "Best Album")
              }
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
            >
              <option value="Studio Album">Studio Album</option>
              <option value="Best Album">Best Album</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Tahun ke-
            </label>
            <input
              type="number"
              min={1}
              required
              value={year}
              onChange={e => setYear(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Tanggal Rilis
            </label>
            <input
              required
              value={releaseDate}
              onChange={e => setReleaseDate(e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#2D2725]">
              Tracklist (Judul · Jml Member · Center)
            </label>
            <button
              type="button"
              onClick={() =>
                setTracklist(prev => [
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
            {tracklist.map((t, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center p-1.5 rounded-lg bg-white border border-[#EAE4DC]"
              >
                <input
                  required
                  value={t.title}
                  onChange={e => {
                    const next = [...tracklist];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setTracklist(next);
                  }}
                  placeholder="Judul lagu album"
                  className="col-span-12 sm:col-span-5 px-2 py-1 rounded border border-[#EAE4DC] bg-[#FAF8F6] text-xs"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={t.memberCount}
                  onChange={e => {
                    const next = [...tracklist];
                    next[idx] = {
                      ...next[idx],
                      memberCount: Number(e.target.value)
                    };
                    setTracklist(next);
                  }}
                  placeholder="Jml"
                  className="col-span-5 sm:col-span-3 px-2 py-1 rounded border border-[#EAE4DC] bg-[#FAF8F6] text-xs tabular-nums"
                />
                <input
                  required
                  value={t.center}
                  onChange={e => {
                    const next = [...tracklist];
                    next[idx] = { ...next[idx], center: e.target.value };
                    setTracklist(next);
                  }}
                  placeholder="Center"
                  className="col-span-6 sm:col-span-3 px-2 py-1 rounded border border-[#EAE4DC] bg-[#FAF8F6] text-xs"
                />
                <div className="col-span-1 flex justify-end">
                  {tracklist.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setTracklist(prev => prev.filter((_, i) => i !== idx))
                      }
                      className="w-6 h-6 rounded flex items-center justify-center text-xs text-[#B08988] hover:bg-[#FAF0F0] cursor-pointer"
                      aria-label="Hapus lagu"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#F4F0EC] text-[#5D544F] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="btn-gradient px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Simpan Album
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
