import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, Star, Trash2 } from "lucide-react";
import { TEAM_ORDER } from "../data/initialData";
import type {
  AlbumItem,
  Member,
  SenbatsuFormation,
  SenbatsuSlot,
  SingleItem
} from "../types/sub48";
import { getTeamBadgeClass, getTeamRank, uid } from "../utils/helpers";
import { EmptyStateCard, ModalShell, StickyToolbar, TeamBadge } from "./SharedUI";

interface SenbatsuViewProps {
  senbatsu: SenbatsuFormation[];
  singles: SingleItem[];
  albums: AlbumItem[];
  allMembers: Member[];
  onSaveSenbatsu: (next: SenbatsuFormation[]) => void;
  onNotify: (msg: string, type?: "success" | "info" | "warning" | "error") => void;
}

export const SenbatsuView: React.FC<SenbatsuViewProps> = ({
  senbatsu,
  singles,
  albums,
  allMembers,
  onSaveSenbatsu,
  onNotify
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFormation, setEditingFormation] =
    useState<SenbatsuFormation | null>(null);
  const [dragState, setDragState] = useState<{
    formationId: string;
    index: number;
  } | null>(null);

  const q = searchQuery.trim().toLowerCase();

  const formations = useMemo(() => {
    return [...senbatsu]
      .sort((a, b) => Number(b.releaseOrder) - Number(a.releaseOrder))
      .filter(sb => {
        const allNames = [
          sb.singleTitle,
          sb.center?.name,
          ...sb.members.map(x => x.name)
        ];
        return !q || allNames.some(v => String(v || "").toLowerCase().includes(q));
      });
  }, [q, senbatsu]);

  const leaderboard = useMemo(() => {
    const counts: Record<
      string,
      { name: string; team: string; total: number; centerCount: number }
    > = {};
    senbatsu.forEach(sb => {
      const seenInSingle = new Set<string>();
      sb.members.forEach(slot => {
        if (!slot || !slot.name || seenInSingle.has(slot.name)) return;
        seenInSingle.add(slot.name);
        if (!counts[slot.name]) {
          counts[slot.name] = {
            name: slot.name,
            team: slot.team || "Team S",
            total: 0,
            centerCount: 0
          };
        }
        counts[slot.name].total += 1;
        counts[slot.name].team = slot.team || counts[slot.name].team;
      });
      if (sb.center && sb.center.name) {
        if (!counts[sb.center.name]) {
          counts[sb.center.name] = {
            name: sb.center.name,
            team: sb.center.team || "Team S",
            total: 1,
            centerCount: 0
          };
        }
        counts[sb.center.name].centerCount += 1;
      }
    });
    return Object.values(counts)
      .sort(
        (a, b) =>
          b.total - a.total ||
          b.centerCount - a.centerCount ||
          getTeamRank(a.team) - getTeamRank(b.team)
      )
      .filter(
        item =>
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.team.toLowerCase().includes(q)
      );
  }, [q, senbatsu]);

  // Real-time drag-and-drop reordering of numbered sequence (1, 2, 3, ..., N) directly on card
  const handleReorderSlot = (
    formationId: string,
    fromIdx: number,
    toIdx: number
  ) => {
    if (fromIdx === toIdx) return;
    onSaveSenbatsu(
      senbatsu.map(sb => {
        if (sb.id !== formationId) return sb;
        const nextMembers = [...sb.members];
        const [moved] = nextMembers.splice(fromIdx, 1);
        nextMembers.splice(toIdx, 0, moved);
        return { ...sb, members: nextMembers };
      })
    );
  };

  return (
    <div className="animate-view">
      <StickyToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari single/album era, nama center, atau anggota senbatsu..."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingFormation(null);
              setModalOpen(true);
            }}
            className="btn-gradient inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Formasi
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Numbered Senbatsu Formations (Strictly 1, 2, 3, ..., N) */}
        <div className="lg:col-span-8 space-y-3">
          {formations.length === 0 ? (
            <EmptyStateCard
              message="Belum ada formasi Senbatsu."
              actionLabel="+ Tambah Formasi"
              onAction={() => {
                setEditingFormation(null);
                setModalOpen(true);
              }}
            />
          ) : (
            formations.map(sb => {
              const targetTotal = Math.max(
                sb.totalMembers || sb.members.length,
                sb.members.length
              );
              return (
                <article key={sb.id} className="interactive-card rounded-xl p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EAE4DC]">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#9A8C98] tabular-nums">
                        <span className="font-semibold">
                          Era Rilis #{sb.releaseOrder}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#6F6661]">
                          Posisi 1–{targetTotal} ({sb.members.length} Terisi)
                        </span>
                      </div>
                      <h3 className="font-display font-bold text-sm sm:text-base text-[#2D2725] mt-0.5">
                        {sb.singleTitle}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFormation(sb);
                          setModalOpen(true);
                        }}
                        className="font-semibold text-[#6A5184] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSaveSenbatsu(senbatsu.filter(x => x.id !== sb.id));
                          onNotify("Formasi Senbatsu berhasil dihapus.", "warning");
                        }}
                        className="font-semibold text-[#B08988] hover:underline cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>

                  <div className="pt-2.5">
                    <p className="text-[11px] font-medium text-[#6F6661] mb-2">
                      Urutan Posisi (1–{targetTotal}) · Seret kartu untuk ubah urutan:
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-1.5">
                      {Array.from({ length: targetTotal }).map((_, idx) => {
                        const member = sb.members[idx];
                        const posNumber = idx + 1;
                        if (!member) {
                          return (
                            <div
                              key={posNumber}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed border-[#DFD6CE] bg-[#FAF8F6]/60 text-[11px] text-[#8C827D] tabular-nums"
                            >
                              <span className="font-mono font-bold text-[#9A8C98] w-5 shrink-0">
                                {String(posNumber).padStart(2, "0")}.
                              </span>
                              <span className="truncate">Kosong (Edit)</span>
                            </div>
                          );
                        }

                        const isCenter = Boolean(
                          sb.center && member.name === sb.center.name
                        );
                        const teamCls = getTeamBadgeClass(member.team);

                        return (
                          <div
                            key={`${sb.id}_${idx}_${member.name}`}
                            draggable
                            onDragStart={() =>
                              setDragState({ formationId: sb.id, index: idx })
                            }
                            onDragOver={e => {
                              e.preventDefault();
                              if (
                                dragState &&
                                dragState.formationId === sb.id &&
                                dragState.index !== idx
                              ) {
                                handleReorderSlot(sb.id, dragState.index, idx);
                                setDragState({ formationId: sb.id, index: idx });
                              }
                            }}
                            onDragEnd={() => setDragState(null)}
                            className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border transition-colors cursor-grab active:cursor-grabbing ${
                              isCenter
                                ? "bg-gradient-to-r from-[#FBF0E6] via-[#F9EEF2] to-[#F2EDF7] border-[#D9B8BA]"
                                : "bg-white border-[#EAE4DC] hover:border-[#C9AFB0]"
                            }`}
                          >
                            <div className="flex items-center gap-1 min-w-0">
                              <GripVertical className="w-3 h-3 text-[#B8AFA9] shrink-0" />
                              <span className="font-mono font-bold text-[11px] text-[#6F6661] w-5 tabular-nums shrink-0">
                                {String(posNumber).padStart(2, "0")}.
                              </span>
                              {isCenter && (
                                <Star className="w-3 h-3 text-[#B08988] fill-current shrink-0" />
                              )}
                              <span className="font-semibold text-[11px] text-[#2D2725] truncate">
                                {member.name}
                              </span>
                            </div>
                            <span
                              className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${teamCls}`}
                            >
                              {member.team}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Top Senbatsu Appearances */}
        <aside className="lg:col-span-4 glass-panel rounded-xl p-3.5">
          <div className="pb-2 border-b border-[#EAE4DC] mb-2">
            <h2 className="font-display font-bold text-sm text-[#2D2725]">
              Top Senbatsu Appearances
            </h2>
            <p className="text-[11px] text-[#6F6661]">
              Rekap frekuensi keikutsertaan member
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="text-[11px] text-[#6F6661] border-b border-[#EAE4DC]">
                  <th className="py-1.5 pr-1.5">#</th>
                  <th className="py-1.5 pr-2">Member</th>
                  <th className="py-1.5 pr-2 text-right">Center</th>
                  <th className="py-1.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE4DC]/60">
                {leaderboard.slice(0, 12).map((row, idx) => (
                  <tr key={row.name}>
                    <td className="py-1.5 pr-1.5 font-semibold text-[#6F6661]">
                      {idx + 1}
                    </td>
                    <td className="py-1.5 pr-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-[#2D2725]">{row.name}</span>
                        <TeamBadge team={row.team} />
                      </div>
                    </td>
                    <td className="py-1.5 pr-2 text-right font-medium text-[#B08988]">
                      {row.centerCount}×
                    </td>
                    <td className="py-1.5 text-right font-bold text-[#2D2725]">
                      {row.total}×
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </aside>
      </div>

      <SenbatsuFormModal
        open={modalOpen}
        formation={editingFormation}
        singles={singles}
        albums={albums}
        allMembers={allMembers}
        nextOrder={
          senbatsu.length
            ? Math.max(...senbatsu.map(x => Number(x.releaseOrder) || 0)) + 1
            : 1
        }
        onClose={() => setModalOpen(false)}
        onSave={record => {
          if (editingFormation) {
            onSaveSenbatsu(senbatsu.map(s => (s.id === record.id ? record : s)));
            onNotify("Formasi Senbatsu berhasil diperbarui.", "success");
          } else {
            onSaveSenbatsu([...senbatsu, record]);
            onNotify("Formasi Senbatsu baru berhasil disimpan.", "success");
          }
          setModalOpen(false);
        }}
      />
    </div>
  );
};

const SenbatsuFormModal: React.FC<{
  open: boolean;
  formation: SenbatsuFormation | null;
  singles: SingleItem[];
  albums: AlbumItem[];
  allMembers: Member[];
  nextOrder: number;
  onClose: () => void;
  onSave: (f: SenbatsuFormation) => void;
}> = ({
  open,
  formation,
  singles,
  albums,
  allMembers,
  nextOrder,
  onClose,
  onSave
}) => {
  const [releaseOrder, setReleaseOrder] = useState(nextOrder);
  const [singleTitle, setSingleTitle] = useState("");
  const [totalMembers, setTotalMembers] = useState(16);
  const [centerIndex, setCenterIndex] = useState(0);
  const [slots, setSlots] = useState<SenbatsuSlot[]>([
    { name: "", team: "Team S" }
  ]);

  // Options from Singles & Albums tracks so user can sync total member count directly
  const releasePresets = useMemo(() => {
    const items: Array<{ label: string; title: string; count: number; center: string }> = [];
    singles.forEach(s => {
      items.push({
        label: `${s.title} — ${s.mainSong.title} (${s.mainSong.memberCount} Member)`,
        title: s.title,
        count: s.mainSong.memberCount,
        center: s.mainSong.center
      });
      s.couplingSongs.forEach(c => {
        items.push({
          label: `${s.title} — ${c.title} (${c.memberCount} Member)`,
          title: `${s.title} (${c.title})`,
          count: c.memberCount,
          center: c.center
        });
      });
    });
    albums.forEach(a => {
      a.tracklist
        .filter(t => t.memberCount > 0)
        .forEach(t => {
          items.push({
            label: `${a.title} — ${t.title} (${t.memberCount} Member)`,
            title: `${a.title} (${t.title})`,
            count: t.memberCount,
            center: t.center
          });
        });
    });
    return items;
  }, [albums, singles]);

  React.useEffect(() => {
    if (!open) return;
    if (formation) {
      setReleaseOrder(formation.releaseOrder);
      setSingleTitle(formation.singleTitle);
      setTotalMembers(
        Math.max(formation.totalMembers || formation.members.length, 1)
      );
      const list = formation.members.length
        ? formation.members.map(m => ({ ...m }))
        : [{ name: "", team: "Team S" }];
      setSlots(list);
      const cIdx = list.findIndex(m => m.name === formation.center?.name);
      setCenterIndex(cIdx >= 0 ? cIdx : 0);
    } else {
      const defaultTotal = singles[singles.length - 1]?.mainSong.memberCount || 11;
      setReleaseOrder(nextOrder);
      setSingleTitle("");
      setTotalMembers(defaultTotal);
      setSlots(
        Array.from({ length: Math.min(defaultTotal, 8) }, () => ({
          name: "",
          team: "Team S"
        }))
      );
      setCenterIndex(0);
    }
  }, [open, formation, nextOrder, singles]);

  const applyReleasePreset = (presetIndex: number) => {
    const preset = releasePresets[presetIndex];
    if (!preset) return;
    setSingleTitle(preset.title);
    const targetCount = Math.max(preset.count, 1);
    setTotalMembers(targetCount);
    setSlots(prev => {
      const next = [...prev];
      if (next.length === 0 || (next.length === 1 && !next[0].name)) {
        return Array.from({ length: targetCount }, (_, i) => ({
          name: i === 0 && preset.center !== "-" ? preset.center : "",
          team: "Team S"
        }));
      }
      while (next.length < targetCount) {
        next.push({ name: "", team: "Team S" });
      }
      return next.slice(0, targetCount);
    });
    setCenterIndex(0);
  };

  const syncSlotCountToTotal = (newTotal: number) => {
    const safeTotal = Math.max(1, Math.min(64, newTotal));
    setTotalMembers(safeTotal);
    setSlots(prev => {
      const next = [...prev];
      while (next.length < safeTotal) {
        next.push({ name: "", team: "Team S" });
      }
      return next.slice(0, safeTotal);
    });
    if (centerIndex >= safeTotal) setCenterIndex(0);
  };

  const moveSlot = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slots.length) return;
    const next = [...slots];
    [next[idx], next[target]] = [next[target], next[idx]];
    setSlots(next);
    if (centerIndex === idx) setCenterIndex(target);
    else if (centerIndex === target) setCenterIndex(idx);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = slots
      .map(s => ({ name: s.name.trim(), team: s.team }))
      .filter(s => s.name);
    const centerSlot = cleaned[centerIndex] || cleaned[0] || {
      name: "-",
      team: "Team S"
    };
    onSave({
      id: formation?.id || uid("sb"),
      releaseOrder: Number(releaseOrder),
      singleTitle: singleTitle.trim(),
      totalMembers: Math.max(Number(totalMembers), cleaned.length),
      center: centerSlot,
      members: cleaned
    });
  };

  return (
    <ModalShell
      open={open}
      title={formation ? "Edit Formasi Senbatsu" : "Tambah Formasi Senbatsu"}
      subtitle="Urutan formasi hanya memakai nomor urut 1, 2, 3, 4... hingga total member di Single & Album"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        {/* Quick Sync with Single & Album entry */}
        {releasePresets.length > 0 && (
          <div className="p-2.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC]">
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Ambil Total Posisi dari Single &amp; Album (Opsional)
            </label>
            <select
              defaultValue=""
              onChange={e => {
                if (e.target.value !== "") {
                  applyReleasePreset(Number(e.target.value));
                }
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#EAE4DC] bg-white text-xs"
            >
              <option value="">-- Pilih lagu Single / Album untuk isi otomatis jumlah posisi --</option>
              {releasePresets.map((p, i) => (
                <option key={i} value={i}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Urutan Rilis
            </label>
            <input
              type="number"
              min={1}
              required
              value={releaseOrder}
              onChange={e => setReleaseOrder(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Judul Single / Album *
            </label>
            <input
              required
              value={singleTitle}
              onChange={e => setSingleTitle(e.target.value)}
              placeholder="Single 5 — ..."
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Total Posisi (1–N) *
            </label>
            <input
              type="number"
              min={1}
              max={64}
              required
              value={totalMembers}
              onChange={e => syncSlotCountToTotal(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#2D2725]">
              Daftar Urutan Posisi (1 sampai {totalMembers})
            </span>
            <button
              type="button"
              onClick={() => syncSlotCountToTotal(slots.length + 1)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-[#EAE4DC] hover:border-[#B08988] text-[#2D2725] cursor-pointer"
            >
              + Tambah Posisi #{slots.length + 1}
            </button>
          </div>

          <datalist id="senbatsu-member-suggestions">
            {allMembers.map(m => (
              <option key={m.id} value={m.fullName.replace(" (Contoh)", "")} />
            ))}
          </datalist>

          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {slots.map((slot, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-1.5 items-center p-1.5 rounded-lg bg-white border border-[#EAE4DC]"
              >
                <span className="col-span-2 sm:col-span-1 font-mono font-bold text-xs text-[#6F6661] text-center tabular-nums">
                  {String(idx + 1).padStart(2, "0")}.
                </span>
                <input
                  required
                  list="senbatsu-member-suggestions"
                  value={slot.name}
                  onChange={e => {
                    const val = e.target.value;
                    const matched = allMembers.find(
                      m =>
                        m.fullName.replace(" (Contoh)", "").toLowerCase() ===
                          val.toLowerCase() ||
                        m.nickName.toLowerCase() === val.toLowerCase()
                    );
                    const next = [...slots];
                    next[idx] = {
                      name: val,
                      team: matched ? matched.sixth : next[idx].team
                    };
                    setSlots(next);
                  }}
                  placeholder={`Member posisi #${idx + 1}`}
                  className="col-span-10 sm:col-span-5 px-2 py-1 rounded-md border border-[#EAE4DC] bg-[#FAF8F6] text-xs"
                />
                <select
                  value={slot.team}
                  onChange={e => {
                    const next = [...slots];
                    next[idx] = { ...next[idx], team: e.target.value };
                    setSlots(next);
                  }}
                  className="col-span-5 sm:col-span-3 px-2 py-1 rounded-md border border-[#EAE4DC] bg-[#FAF8F6] text-xs"
                >
                  {TEAM_ORDER.map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <div className="col-span-7 sm:col-span-3 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setCenterIndex(idx)}
                    title="Jadikan Center"
                    className={`p-1 rounded-md border cursor-pointer ${
                      centerIndex === idx
                        ? "bg-[#B08988] text-white border-[#B08988]"
                        : "bg-white text-[#6F6661] border-[#EAE4DC]"
                    }`}
                  >
                    <Star className="w-3 h-3 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSlot(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded-md border border-[#EAE4DC] bg-white text-[#5D544F] disabled:opacity-35 cursor-pointer"
                    title="Naikkan urutan"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSlot(idx, 1)}
                    disabled={idx === slots.length - 1}
                    className="p-1 rounded-md border border-[#EAE4DC] bg-white text-[#5D544F] disabled:opacity-35 cursor-pointer"
                    title="Turunkan urutan"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  {slots.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = slots.filter((_, i) => i !== idx);
                        setSlots(next);
                        setTotalMembers(next.length);
                        if (centerIndex >= next.length) setCenterIndex(0);
                      }}
                      className="p-1 rounded-md text-[#B08988] hover:bg-[#FAF0F0] cursor-pointer"
                      title="Hapus posisi"
                    >
                      <Trash2 className="w-3 h-3" />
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
            Simpan Formasi
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
