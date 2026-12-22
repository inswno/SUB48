import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Clock,
  Copy,
  Edit3,
  GripVertical,
  ListOrdered,
  Plus,
  Star,
  Trash2,
  Users,
  X
} from "lucide-react";
import { ACTIVE_TEAMS } from "../data/initialData";
import type {
  ActiveTeamName,
  Member,
  TheaterLineupSlot,
  TheaterSchedule,
  TheaterScheduleMode,
  TheaterSegmentLineup,
  TheaterSetlist
} from "../types/sub48";
import {
  getTeamRank,
  getTeamTokenAccent,
  sortMembersByTeamThenDe,
  uid
} from "../utils/helpers";
import { EmptyStateCard, ModalShell, TeamBadge } from "./SharedUI";

interface TheaterBlockingStudioProps {
  schedules: TheaterSchedule[];
  setlists: TheaterSetlist[];
  members: Member[];
  onSaveSchedules: (next: TheaterSchedule[]) => void;
  onNotify: (msg: string, type?: "success" | "info" | "warning" | "error") => void;
}

export const TheaterBlockingStudio: React.FC<TheaterBlockingStudioProps> = ({
  schedules,
  setlists,
  members,
  onSaveSchedules,
  onNotify
}) => {
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(
    schedules[0]?.id || ""
  );
  const [selectedSegmentId, setSelectedSegmentId] = useState<string>(
    schedules[0]?.segments[0]?.id || ""
  );
  const [includeOtherTeams, setIncludeOtherTeams] = useState<boolean>(false);
  const [poolSearch, setPoolSearch] = useState<string>("");
  const [draggedLineupIndex, setDraggedLineupIndex] = useState<number | null>(null);

  // Schedule Modal state
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<TheaterSchedule | null>(null);

  // New Segment Modal state
  const [segmentModalOpen, setSegmentModalOpen] = useState(false);
  const [newSegmentLabel, setNewSegmentLabel] = useState("");

  const activeSchedule = useMemo(() => {
    return schedules.find(s => s.id === selectedScheduleId) || schedules[0] || null;
  }, [schedules, selectedScheduleId]);

  const activeSegment = useMemo(() => {
    if (!activeSchedule) return null;
    return (
      activeSchedule.segments.find(seg => seg.id === selectedSegmentId) ||
      activeSchedule.segments[0] ||
      null
    );
  }, [activeSchedule, selectedSegmentId]);

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    members.forEach(m => map.set(m.id, m));
    return map;
  }, [members]);

  const updateActiveSegmentSlots = (
    updater: (prev: TheaterLineupSlot[]) => TheaterLineupSlot[]
  ) => {
    if (!activeSchedule || !activeSegment) return;
    const nextSchedules = schedules.map(sch => {
      if (sch.id !== activeSchedule.id) return sch;
      return {
        ...sch,
        segments: sch.segments.map(seg => {
          if (seg.id !== activeSegment.id) return seg;
          return { ...seg, slots: updater(seg.slots) };
        })
      };
    });
    onSaveSchedules(nextSchedules);
  };

  // Eligible members in the pool
  const poolMembers = useMemo(() => {
    if (!activeSchedule) return [];
    const activeOnly = members.filter(m => m.sixth !== "X");
    const teamFiltered = includeOtherTeams
      ? activeOnly
      : activeOnly.filter(m =>
          activeSchedule.teams.includes(m.sixth as ActiveTeamName)
        );

    const q = poolSearch.trim().toLowerCase();
    const searched = teamFiltered.filter(
      m =>
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.nickName.toLowerCase().includes(q) ||
        m.sixth.toLowerCase().includes(q) ||
        m.slot.toLowerCase().includes(q)
    );
    return sortMembersByTeamThenDe(searched);
  }, [activeSchedule, includeOtherTeams, members, poolSearch]);

  const placedIds = useMemo(() => {
    return new Set((activeSegment?.slots || []).map(s => s.memberId));
  }, [activeSegment]);

  // Add member to end or specific index
  const addMemberToLineup = (memberId: string, insertAtIndex?: number) => {
    if (!activeSegment) return;
    updateActiveSegmentSlots(prev => {
      const existingIdx = prev.findIndex(s => s.memberId === memberId);
      if (existingIdx !== -1) {
        if (insertAtIndex === undefined || existingIdx === insertAtIndex) return prev;
        const copy = [...prev];
        const [moved] = copy.splice(existingIdx, 1);
        copy.splice(insertAtIndex, 0, moved);
        return copy;
      }
      const nextSlot: TheaterLineupSlot = {
        memberId,
        isCenter: prev.length === 0,
        note: ""
      };
      if (insertAtIndex === undefined) {
        return [...prev, nextSlot];
      }
      const copy = [...prev];
      copy.splice(insertAtIndex, 0, nextSlot);
      return copy;
    });
  };

  const removeMemberFromLineup = (memberId: string) => {
    updateActiveSegmentSlots(prev => prev.filter(s => s.memberId !== memberId));
  };

  const reorderLineup = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    updateActiveSegmentSlots(prev => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const toggleCenterMember = (memberId: string) => {
    updateActiveSegmentSlots(prev =>
      prev.map(s => ({
        ...s,
        isCenter: s.memberId === memberId ? !s.isCenter : false
      }))
    );
  };

  const updateSlotNote = (memberId: string, note: string) => {
    updateActiveSegmentSlots(prev =>
      prev.map(s => (s.memberId === memberId ? { ...s, note } : s))
    );
  };

  // Drag & Drop from Member Pool onto lineup list container
  const handleContainerDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const memberId = e.dataTransfer.getData("text/sub48-member-id");
    if (memberId) {
      addMemberToLineup(memberId);
    }
    setDraggedLineupIndex(null);
  };

  const copyLineupSummary = async () => {
    if (!activeSchedule || !activeSegment) return;
    const lines = [
      `JADWAL TEATER: ${activeSchedule.title}`,
      `Waktu: ${activeSchedule.date} · ${activeSchedule.time}`,
      `Mode: ${
        activeSchedule.mode === "per_tim" ? "Per Tim" : "Gabungan Tim"
      } (${activeSchedule.teams.join(", ")})`,
      `Setlist: ${activeSchedule.setlistName} · Segmen: ${activeSegment.label}`,
      "",
      ...activeSegment.slots.map((slot, idx) => {
        const m = memberMap.get(slot.memberId);
        const name = m ? m.fullName : slot.memberId;
        const centerTag = slot.isCenter ? " [CENTER]" : "";
        const noteTag = slot.note ? ` — ${slot.note}` : "";
        return `${idx + 1}. ${name}${centerTag}${noteTag}`;
      })
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      onNotify("Urutan nomor member berhasil disalin ke clipboard.", "success");
    } catch {
      onNotify("Urutan siap digunakan.", "info");
    }
  };

  const handleDeleteSchedule = (id: string) => {
    const next = schedules.filter(s => s.id !== id);
    onSaveSchedules(next);
    if (selectedScheduleId === id && next[0]) {
      setSelectedScheduleId(next[0].id);
      setSelectedSegmentId(next[0].segments[0]?.id || "");
    }
    onNotify("Jadwal teater berhasil dihapus.", "warning");
  };

  const handleAddSegment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchedule || !newSegmentLabel.trim()) return;
    const newSeg: TheaterSegmentLineup = {
      id: uid("seg"),
      label: newSegmentLabel.trim(),
      slots: activeSegment ? activeSegment.slots.map(s => ({ ...s })) : []
    };
    const next = schedules.map(sch =>
      sch.id === activeSchedule.id
        ? { ...sch, segments: [...sch.segments, newSeg] }
        : sch
    );
    onSaveSchedules(next);
    setSelectedSegmentId(newSeg.id);
    setNewSegmentLabel("");
    setSegmentModalOpen(false);
    onNotify(`Segmen "${newSeg.label}" ditambahkan.`, "success");
  };

  const handleDeleteSegment = (segId: string) => {
    if (!activeSchedule || activeSchedule.segments.length <= 1) {
      onNotify("Minimal harus ada 1 segmen urutan dalam jadwal.", "warning");
      return;
    }
    const nextSegments = activeSchedule.segments.filter(s => s.id !== segId);
    const next = schedules.map(sch =>
      sch.id === activeSchedule.id ? { ...sch, segments: nextSegments } : sch
    );
    onSaveSchedules(next);
    if (selectedSegmentId === segId) {
      setSelectedSegmentId(nextSegments[0].id);
    }
    onNotify("Segmen urutan dihapus.", "warning");
  };

  return (
    <div className="space-y-3.5">
      {/* Schedule Selector Strip */}
      <section className="glass-panel rounded-xl p-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#EAE4DC]">
          <div>
            <h2 className="font-display font-bold text-sm sm:text-base text-[#2D2725]">
              Jadwal Pertunjukan Teater &amp; Urutan Member
            </h2>
            <p className="text-[11px] text-[#6F6661]">
              Pilih jadwal (Per Tim / Gabungan Tim), lalu seret member untuk mengatur nomor urut 1, 2, 3, 4... secara real-time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingSchedule(null);
              setScheduleModalOpen(true);
            }}
            className="btn-gradient inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Jadwal Teater
          </button>
        </div>

        {schedules.length === 0 ? (
          <EmptyStateCard
            message="Belum ada jadwal teater. Buat jadwal pertama untuk mulai mengatur urutan member."
            actionLabel="+ Tambah Jadwal Teater"
            onAction={() => {
              setEditingSchedule(null);
              setScheduleModalOpen(true);
            }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3">
            {schedules.map(sch => {
              const isSelected = activeSchedule?.id === sch.id;
              const orderedTeams = [...sch.teams].sort(
                (a, b) => getTeamRank(a) - getTeamRank(b)
              );
              const totalPlaced = sch.segments[0]?.slots.length || 0;

              return (
                <div
                  key={sch.id}
                  onClick={() => {
                    setSelectedScheduleId(sch.id);
                    setSelectedSegmentId(sch.segments[0]?.id || "");
                  }}
                  className={`rounded-xl p-3 border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    isSelected
                      ? "bg-white border-[#B08988] shadow-sm"
                      : "bg-[#FAF8F6]/70 border-[#EAE4DC] hover:bg-white hover:border-[#D4C8C0]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5 mb-1 text-[10px] font-semibold">
                      <span
                        className={
                          sch.mode === "gabungan" ? "text-[#6A5184]" : "text-[#436E55]"
                        }
                      >
                        {sch.mode === "gabungan" ? "Gabungan Tim" : "Per Tim"}
                      </span>
                      <span className="text-[#6F6661] tabular-nums">
                        {sch.date} · {sch.time}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-xs sm:text-sm text-[#2D2725] leading-snug line-clamp-1">
                      {sch.title}
                    </h3>
                    <p className="text-[11px] text-[#6F6661] mt-0.5 truncate">
                      {sch.setlistName}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {orderedTeams.map(t => (
                        <TeamBadge key={t} team={t} />
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#EAE4DC]/80 flex items-center justify-between text-[11px]">
                    <span className="text-[#6F6661] tabular-nums">
                      {totalPlaced} member
                    </span>
                    <div
                      className="flex items-center gap-2"
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSchedule(sch);
                          setScheduleModalOpen(true);
                        }}
                        className="text-[#6A5184] hover:underline font-medium inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(sch.id)}
                        className="text-[#B08988] hover:underline font-medium inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Schedule Numbered Lineup Workspace */}
      {activeSchedule && activeSegment && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start">
          {/* Left: Real-Time Drag-and-Drop Numbered Sequence (1, 2, 3, 4...) */}
          <section className="xl:col-span-8 glass-panel rounded-xl p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#EAE4DC]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6F6661] tabular-nums">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#2D2725]">
                    <Calendar className="w-3 h-3 text-[#B08988]" />
                    {activeSchedule.date}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#9A8C98]" />
                    {activeSchedule.time}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Mode:{" "}
                    <strong className="text-[#2D2725]">
                      {activeSchedule.mode === "gabungan" ? "Gabungan Tim" : "Per Tim"}
                    </strong>
                  </span>
                </div>
                <h3 className="font-display font-bold text-sm sm:text-base text-[#2D2725] mt-0.5 truncate">
                  {activeSchedule.title}
                </h3>
                {activeSchedule.notes && (
                  <p className="text-[11px] text-[#6F6661] mt-0.5">{activeSchedule.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={copyLineupSummary}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-[#EAE4DC] hover:border-[#B08988] text-[#2D2725] cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3 h-3" />
                  Salin Urutan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateActiveSegmentSlots(() => []);
                    onNotify("Daftar urutan dikosongkan.", "info");
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#FAF0F0] border border-[#E8C5C5] text-[#8B4747] cursor-pointer whitespace-nowrap"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            {/* Segment / Song Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {activeSchedule.segments.map(seg => {
                const isActive = seg.id === activeSegment.id;
                return (
                  <div
                    key={seg.id}
                    className={`inline-flex items-center rounded-lg border text-[11px] font-semibold transition-colors ${
                      isActive
                        ? "bg-[#2D2725] text-white border-[#2D2725]"
                        : "bg-[#FAF8F6] text-[#5D544F] border-[#EAE4DC] hover:bg-white"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSegmentId(seg.id)}
                      className="px-2.5 py-1 cursor-pointer whitespace-nowrap"
                    >
                      {seg.label} ({seg.slots.length})
                    </button>
                    {activeSchedule.segments.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSegment(seg.id)}
                        title="Hapus segmen"
                        className={`pr-1.5 pl-0.5 py-1 opacity-60 hover:opacity-100 cursor-pointer ${
                          isActive ? "text-white" : "text-[#8C827D]"
                        }`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => setSegmentModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-dashed border-[#C9AFB0] text-[#6A5184] hover:bg-[#F2EDF7]/50 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                Segmen / Lagu
              </button>
            </div>

            {/* Numbered Lineup List (1, 2, 3, 4, ...) with Real-Time Drag-and-Drop */}
            <div
              onDragOver={e => e.preventDefault()}
              onDrop={handleContainerDrop}
              className="rounded-xl bg-[#FAF8F6]/70 border border-[#EAE4DC] p-2.5 sm:p-3 min-h-[260px]"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D2725]">
                  <ListOrdered className="w-3.5 h-3.5 text-[#B08988]" />
                  Urutan Nomor Member (1 — {activeSegment.slots.length || 0})
                </span>
                <span className="text-[11px] text-[#6F6661] hidden sm:inline">
                  Seret baris untuk menukar urutan secara real-time
                </span>
              </div>

              {activeSegment.slots.length === 0 ? (
                <div className="py-10 text-center">
                  <ListOrdered className="w-7 h-7 text-[#B08988]/70 mx-auto mb-1.5" />
                  <p className="text-xs font-semibold text-[#5D544F]">
                    Belum Ada Member di Daftar Urutan
                  </p>
                  <p className="text-[11px] text-[#6F6661] max-w-xs mx-auto mt-0.5">
                    Seret member dari panel kanan ke area ini atau klik + Tambah mulai dari nomor urut 1.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {activeSegment.slots.map((slot, idx) => {
                    const member = memberMap.get(slot.memberId);
                    if (!member) return null;
                    const accent = getTeamTokenAccent(member.sixth);

                    return (
                      <div
                        key={slot.memberId}
                        draggable
                        onDragStart={e => {
                          setDraggedLineupIndex(idx);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragOver={e => {
                          e.preventDefault();
                          if (
                            draggedLineupIndex !== null &&
                            draggedLineupIndex !== idx
                          ) {
                            reorderLineup(draggedLineupIndex, idx);
                            setDraggedLineupIndex(idx);
                          }
                        }}
                        onDrop={e => {
                          e.preventDefault();
                          e.stopPropagation();
                          const poolMemberId = e.dataTransfer.getData(
                            "text/sub48-member-id"
                          );
                          if (poolMemberId) {
                            addMemberToLineup(poolMemberId, idx);
                          }
                          setDraggedLineupIndex(null);
                        }}
                        onDragEnd={() => setDraggedLineupIndex(null)}
                        className={`rounded-lg px-2.5 py-1.5 border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 transition-all cursor-grab active:cursor-grabbing ${
                          draggedLineupIndex === idx
                            ? "bg-white border-[#B08988] shadow-sm"
                            : "bg-white border-[#EAE4DC] hover:border-[#C9AFB0]"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <GripVertical className="w-3.5 h-3.5 text-[#B8AFA9] shrink-0" />
                          <div
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center font-mono font-bold text-xs tabular-nums shrink-0 ${accent.bg} ${accent.border} ${accent.text}`}
                          >
                            {idx + 1}
                          </div>
                          <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                            <span className="font-display font-bold text-xs text-[#2D2725] truncate">
                              {member.fullName}
                            </span>
                            <TeamBadge team={member.sixth} />
                            {slot.isCenter && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FBF0E6] text-[#946846] border border-[#F0D9C5]">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                Center
                              </span>
                            )}
                            <span className="text-[10px] text-[#8C827D] tabular-nums hidden md:inline">
                              · Gen {member.gen} ({member.slot})
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="text"
                            value={slot.note || ""}
                            onChange={e =>
                              updateSlotNote(slot.memberId, e.target.value)
                            }
                            placeholder="Catatan..."
                            className="w-24 sm:w-28 px-2 py-1 rounded-md border border-[#EAE4DC] bg-[#FAF8F6] text-[11px] focus:outline-none focus:border-[#B08988]"
                          />
                          <button
                            type="button"
                            onClick={() => toggleCenterMember(slot.memberId)}
                            title="Tandai sebagai Center"
                            className={`p-1 rounded-md border cursor-pointer ${
                              slot.isCenter
                                ? "bg-[#B08988] text-white border-[#B08988]"
                                : "bg-white text-[#6F6661] border-[#EAE4DC] hover:border-[#B08988]"
                            }`}
                          >
                            <Star className="w-3 h-3 fill-current" />
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderLineup(idx, idx - 1)}
                            disabled={idx === 0}
                            title="Naikkan nomor urut"
                            className="p-1 rounded-md border border-[#EAE4DC] bg-white text-[#5D544F] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => reorderLineup(idx, idx + 1)}
                            disabled={idx === activeSegment.slots.length - 1}
                            title="Turunkan nomor urut"
                            className="p-1 rounded-md border border-[#EAE4DC] bg-white text-[#5D544F] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeMemberFromLineup(slot.memberId)}
                            title="Keluarkan dari daftar"
                            className="p-1 rounded-md text-[#B08988] hover:bg-[#FAF0F0] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Right: Flexible Member Pool */}
          <aside className="xl:col-span-4 glass-panel rounded-xl p-3.5 space-y-2.5">
            <div className="pb-2 border-b border-[#EAE4DC]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-xs sm:text-sm text-[#2D2725] inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#B08988]" />
                  Daftar Member ({poolMembers.length})
                </h3>
                <span className="text-[11px] font-semibold text-[#6F6661] tabular-nums">
                  {activeSegment.slots.length} Terdaftar
                </span>
              </div>
              <p className="text-[11px] text-[#6F6661] mt-0.5">
                Seret ke kiri atau klik + Tambah.
              </p>
            </div>

            <div className="space-y-1.5">
              <input
                type="search"
                value={poolSearch}
                onChange={e => setPoolSearch(e.target.value)}
                placeholder="Cari member di pool..."
                className="w-full px-3 py-1.5 rounded-lg text-xs bg-white border border-[#EAE4DC] focus:outline-none focus:border-[#B08988]"
              />
              <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF8F6] border border-[#EAE4DC] text-[11px] cursor-pointer">
                <span className="font-medium text-[#5D544F]">
                  Tampilkan tim lain (Understudy)
                </span>
                <input
                  type="checkbox"
                  checked={includeOtherTeams}
                  onChange={e => setIncludeOtherTeams(e.target.checked)}
                  className="accent-[#B08988]"
                />
              </label>
            </div>

            <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
              {poolMembers.length === 0 ? (
                <p className="text-xs text-[#6F6661] text-center py-5">
                  Tidak ada member aktif di tim yang dipilih.
                </p>
              ) : (
                poolMembers.map(m => {
                  const orderIdx = activeSegment.slots.findIndex(
                    s => s.memberId === m.id
                  );
                  const isPlaced = orderIdx !== -1;

                  return (
                    <div
                      key={m.id}
                      draggable
                      onDragStart={e => {
                        e.dataTransfer.setData("text/sub48-member-id", m.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      className={`rounded-lg px-2.5 py-1.5 border flex items-center justify-between gap-2 transition-colors ${
                        isPlaced
                          ? "bg-[#EBF3EE]/45 border-[#CDE2D5]"
                          : "bg-white border-[#EAE4DC] hover:border-[#C9AFB0] cursor-grab active:cursor-grabbing"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-xs text-[#2D2725] truncate block">
                          {m.fullName}
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <TeamBadge team={m.sixth} />
                          <span className="text-[10px] text-[#6F6661] tabular-nums">
                            {m.slot}
                          </span>
                        </div>
                      </div>

                      {isPlaced ? (
                        <button
                          type="button"
                          onClick={() => removeMemberFromLineup(m.id)}
                          className="px-2 py-1 rounded-md text-[10px] font-semibold bg-white border border-[#CDE2D5] text-[#436E55] hover:bg-[#FAF0F0] hover:text-[#8B4747] hover:border-[#E8C5C5] cursor-pointer whitespace-nowrap tabular-nums"
                        >
                          #{orderIdx + 1}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addMemberToLineup(m.id)}
                          className="px-2 py-1 rounded-md text-[10px] font-semibold bg-[#FAF8F6] border border-[#EAE4DC] hover:border-[#B08988] text-[#2D2725] cursor-pointer whitespace-nowrap inline-flex items-center gap-0.5"
                        >
                          <Plus className="w-3 h-3" />
                          Tambah
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Modal: Create / Edit Theater Schedule */}
      <TheaterScheduleModal
        open={scheduleModalOpen}
        schedule={editingSchedule}
        setlists={setlists}
        onClose={() => setScheduleModalOpen(false)}
        onSave={saved => {
          if (editingSchedule) {
            const next = schedules.map(s => (s.id === saved.id ? saved : s));
            onSaveSchedules(next);
            onNotify("Jadwal teater berhasil diperbarui.", "success");
          } else {
            const next = [saved, ...schedules];
            onSaveSchedules(next);
            setSelectedScheduleId(saved.id);
            setSelectedSegmentId(saved.segments[0]?.id || "");
            onNotify("Jadwal teater baru berhasil dibuat.", "success");
          }
          setScheduleModalOpen(false);
        }}
      />

      {/* Modal: Add Song / Lineup Segment */}
      <ModalShell
        open={segmentModalOpen}
        title="Tambah Segmen / Lagu"
        subtitle="Buat daftar urutan member khusus untuk lagu pembuka, unit song, atau encore"
        onClose={() => setSegmentModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddSegment} className="space-y-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Nama Segmen / Judul Lagu *
            </label>
            <input
              required
              value={newSegmentLabel}
              onChange={e => setNewSegmentLabel(e.target.value)}
              placeholder="Contoh: M02. Pelangi Pagi atau Unit Song"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white focus:outline-none focus:border-[#B08988]"
            />
          </div>

          {activeSchedule && (
            <div>
              <p className="text-[11px] font-semibold text-[#6F6661] mb-1">
                Atau pilih cepat dari lagu setlist terkait:
              </p>
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {(
                  setlists.find(s => s.id === activeSchedule.setlistId)?.songs || []
                ).map((song, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setNewSegmentLabel(song.title)}
                    className="px-2 py-1 rounded-md text-[11px] font-medium bg-[#FAF8F6] border border-[#EAE4DC] hover:border-[#B08988] text-[#2D2725] cursor-pointer"
                  >
                    {song.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSegmentModalOpen(false)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F4F0EC] text-[#5D544F] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-gradient px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Tambah Segmen
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};

const TheaterScheduleModal: React.FC<{
  open: boolean;
  schedule: TheaterSchedule | null;
  setlists: TheaterSetlist[];
  onClose: () => void;
  onSave: (sch: TheaterSchedule) => void;
}> = ({ open, schedule, setlists, onClose, onSave }) => {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("28/12/2026");
  const [time, setTime] = useState("19:00 WIB");
  const [setlistId, setSetlistId] = useState(setlists[0]?.id || "");
  const [mode, setMode] = useState<TheaterScheduleMode>("per_tim");
  const [teams, setTeams] = useState<ActiveTeamName[]>(["Team S"]);
  const [notes, setNotes] = useState("");

  React.useEffect(() => {
    if (!open) return;
    if (schedule) {
      setTitle(schedule.title);
      setDate(schedule.date);
      setTime(schedule.time);
      setSetlistId(schedule.setlistId);
      setMode(schedule.mode);
      setTeams(schedule.teams.length ? schedule.teams : ["Team S"]);
      setNotes(schedule.notes || "");
    } else {
      setTitle("");
      setDate("28/12/2026");
      setTime("19:00 WIB");
      setSetlistId(setlists[0]?.id || "");
      setMode("per_tim");
      setTeams(["Team S"]);
      setNotes("");
    }
  }, [open, schedule, setlists]);

  const handleModeSwitch = (nextMode: TheaterScheduleMode) => {
    setMode(nextMode);
    if (nextMode === "per_tim") {
      setTeams([teams[0] || "Team S"]);
    } else if (teams.length < 2) {
      setTeams(["Team S", "Team U"]);
    }
  };

  const toggleCombinedTeam = (team: ActiveTeamName) => {
    if (mode === "per_tim") {
      setTeams([team]);
      return;
    }
    setTeams(prev => {
      if (prev.includes(team)) {
        return prev.length > 1 ? prev.filter(t => t !== team) : prev;
      }
      return [...prev, team].sort((a, b) => getTeamRank(a) - getTeamRank(b));
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenSetlist = setlists.find(s => s.id === setlistId);
    onSave({
      id: schedule?.id || uid("ts"),
      title: title.trim(),
      date: date.trim(),
      time: time.trim(),
      setlistId,
      setlistName: chosenSetlist?.name || "Setlist Khusus",
      mode,
      teams: teams.length ? teams : ["Team S"],
      notes: notes.trim(),
      segments: schedule?.segments?.length
        ? schedule.segments
        : [{ id: uid("seg"), label: "Line-up Utama", slots: [] }]
    });
  };

  return (
    <ModalShell
      open={open}
      title={schedule ? "Edit Jadwal Teater" : "Tambah Jadwal Teater"}
      subtitle="Tentukan pertunjukan per tim atau gabungan tim lalu atur urutan nomor member"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div>
          <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
            Judul Pertunjukan / Show *
          </label>
          <input
            required
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Contoh: Show Spesial Gabungan — Malam Tahun Baru"
            className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white focus:outline-none focus:border-[#B08988]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Tanggal (DD/MM/YYYY) *
            </label>
            <input
              required
              value={date}
              onChange={e => setDate(e.target.value)}
              placeholder="28/12/2026"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Jam Show *
            </label>
            <input
              required
              value={time}
              onChange={e => setTime(e.target.value)}
              placeholder="19:00 WIB"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Setlist Pertunjukan
            </label>
            <select
              value={setlistId}
              onChange={e => setSetlistId(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
            >
              {setlists.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC] space-y-2.5">
          <div>
            <label className="block text-xs font-bold text-[#2D2725] mb-1">
              Mode Tim Pertunjukan (Fleksibel)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleModeSwitch("per_tim")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  mode === "per_tim"
                    ? "bg-[#EBF3EE] border-[#84B497] text-[#355A44]"
                    : "bg-white border-[#EAE4DC] text-[#6F6661]"
                }`}
              >
                Per Tim (1 Tim Utama)
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch("gabungan")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  mode === "gabungan"
                    ? "bg-[#F2EDF7] border-[#B59CD3] text-[#574070]"
                    : "bg-white border-[#EAE4DC] text-[#6F6661]"
                }`}
              >
                Gabungan Tim (Lintas Tim)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              {mode === "per_tim"
                ? "Pilih 1 Tim Pertunjukan:"
                : "Pilih Kombinasi Tim yang Tampil:"}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ACTIVE_TEAMS.map(t => {
                const selected = teams.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleCombinedTeam(t)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      selected
                        ? "bg-white border-[#2D2725] text-[#2D2725] shadow-xs"
                        : "bg-white/60 border-[#EAE4DC] text-[#8C827D]"
                    }`}
                  >
                    {selected ? "✓ " : ""}
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
            Catatan Tambahan
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Catatan show, tema kostum, atau informasi understudy..."
            className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
          />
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
            Simpan Jadwal
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
