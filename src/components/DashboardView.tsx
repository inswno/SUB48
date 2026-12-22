import React, { useMemo, useState } from "react";
import { Download, Plus, Shuffle } from "lucide-react";
import { ACTIVE_TEAMS, TEAM_ORDER } from "../data/initialData";
import type { Member, TeamName, TeamTimelineValue } from "../types/sub48";
import {
  calculateAgeFromDoB,
  exportMembersCsv,
  getTeamBadgeClass,
  getTeamLabel,
  getTeamRank,
  sortMembersByTeamThenDe,
  uid
} from "../utils/helpers";
import { GenerationBarChart, TeamDonutChart } from "./Charts";
import { EmptyStateCard, ModalShell, StickyToolbar, TeamBadge } from "./SharedUI";

interface DashboardViewProps {
  members: Member[];
  onSaveMembers: (next: Member[]) => void;
  onNotify: (msg: string, type?: "success" | "info" | "warning" | "error") => void;
}

type SubView = "grid" | "table" | "shuffle";
type SortKey = "de" | "fullName" | "gen" | "age" | "sixth";

export const DashboardView: React.FC<DashboardViewProps> = ({
  members,
  onSaveMembers,
  onNotify
}) => {
  const [subView, setSubView] = useState<SubView>("grid");
  const [teamFilter, setTeamFilter] = useState<string>("Semua Tim");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [tableSort, setTableSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "de",
    dir: "asc"
  });

  const [detailMember, setDetailMember] = useState<Member | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);

  const activeMembers = useMemo(
    () => members.filter(m => m.sixth !== "X"),
    [members]
  );
  const graduatedCount = members.length - activeMembers.length;

  const avgAge = useMemo(() => {
    const ages = activeMembers
      .map(m => calculateAgeFromDoB(m.dob))
      .filter((a): a is number => typeof a === "number");
    return ages.length
      ? (ages.reduce((s, n) => s + n, 0) / ages.length).toFixed(1)
      : "0.0";
  }, [activeMembers]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = members.filter(m => {
      const matchTeam = teamFilter === "Semua Tim" || m.sixth === teamFilter;
      const matchSearch =
        !q ||
        [m.fullName, m.nickName, m.slot, m.sixth, `gen ${m.gen}`].some(v =>
          String(v).toLowerCase().includes(q)
        );
      return matchTeam && matchSearch;
    });
    return sortMembersByTeamThenDe(list);
  }, [members, searchQuery, teamFilter]);

  const sortedTableMembers = useMemo(() => {
    return [...filteredMembers].sort((a, b) => {
      const { key, dir } = tableSort;
      let va: string | number = a[key as keyof Member] as string | number;
      let vb: string | number = b[key as keyof Member] as string | number;
      if (key === "age") {
        const ageA = calculateAgeFromDoB(a.dob);
        const ageB = calculateAgeFromDoB(b.dob);
        va = ageA === "-" ? 999 : ageA;
        vb = ageB === "-" ? 999 : ageB;
      } else if (key === "sixth") {
        va = getTeamRank(a.sixth);
        vb = getTeamRank(b.sixth);
      }
      if (typeof va === "number" && typeof vb === "number") {
        return dir === "asc" ? va - vb : vb - va;
      }
      return dir === "asc"
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
  }, [filteredMembers, tableSort]);

  const toggleSort = (key: SortKey) => {
    setTableSort(prev =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  const quickMoveTeam = (memberId: string, newTeam: TeamName) => {
    const target = members.find(m => m.id === memberId);
    if (!target) return;
    onSaveMembers(
      members.map(m => (m.id === memberId ? { ...m, sixth: newTeam } : m))
    );
    onNotify(`${target.nickName} dipindahkan ke ${getTeamLabel(newTeam)}.`, "success");
  };

  const shuffleSlots = () => {
    const updated = [...members];
    ACTIVE_TEAMS.forEach(team => {
      const prefix = team === "Trainee" ? "TR" : team.replace("Team ", "");
      const teamList = updated.filter(m => m.sixth === team);
      for (let i = teamList.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [teamList[i], teamList[j]] = [teamList[j], teamList[i]];
      }
      teamList.forEach((m, idx) => {
        const realIdx = updated.findIndex(x => x.id === m.id);
        if (realIdx > -1) {
          updated[realIdx] = {
            ...updated[realIdx],
            slot: `${prefix}-${String(idx + 1).padStart(2, "0")}`
          };
        }
      });
    });
    onSaveMembers(updated);
    onNotify("Urutan slot formasi tim berhasil diacak.", "info");
  };

  const deleteMember = (id: string) => {
    onSaveMembers(members.filter(m => m.id !== id));
    setDetailMember(null);
    onNotify("Member berhasil dihapus.", "warning");
  };

  return (
    <div className="animate-view">
      {/* Compact KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div className="interactive-card rounded-xl px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-[#6F6661]">Total Member</p>
            <p className="text-[10px] text-[#8C827D]">Semua generasi</p>
          </div>
          <p className="font-display text-2xl font-bold text-[#2D2725] tabular-nums">
            {members.length}
          </p>
        </div>
        <div data-team="Team S" className="interactive-card rounded-xl px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-[#436E55]">Member Aktif</p>
            <p className="text-[10px] text-[#8C827D]">Team S, U, B &amp; Trainee</p>
          </div>
          <p className="font-display text-2xl font-bold text-[#436E55] tabular-nums">
            {activeMembers.length}
          </p>
        </div>
        <div data-team="X" className="interactive-card rounded-xl px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-[#7A756E]">Graduated (&quot;X&quot;)</p>
            <p className="text-[10px] text-[#8C827D]">Alumni berstatus X</p>
          </div>
          <p className="font-display text-2xl font-bold text-[#7A756E] tabular-nums">
            {graduatedCount}
          </p>
        </div>
        <div data-team="Team U" className="interactive-card rounded-xl px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-[#6A5184]">Rata-rata Usia</p>
            <p className="text-[10px] text-[#8C827D]">Otomatis dari DoB</p>
          </div>
          <p className="font-display text-2xl font-bold text-[#6A5184] tabular-nums">
            {avgAge} <span className="text-xs font-medium">th</span>
          </p>
        </div>
      </div>

      {/* Compact Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 mb-4">
        <div className="glass-panel rounded-xl p-4 lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-baseline justify-between mb-1">
            <h2 className="font-display font-bold text-xs sm:text-sm text-[#2D2725]">
              Distribusi Tim Aktif
            </h2>
            <span className="text-[10px] text-[#6F6661]">S → U → B → Trainee</span>
          </div>
          <div className="h-[142px]">
            <TeamDonutChart members={members} />
          </div>
        </div>
        <div className="glass-panel rounded-xl p-4 lg:col-span-7 flex flex-col justify-between">
          <div className="flex items-baseline justify-between mb-1">
            <h2 className="font-display font-bold text-xs sm:text-sm text-[#2D2725]">
              Sebaran per Generasi
            </h2>
            <span className="text-[10px] text-[#6F6661]">Aktif vs Graduated</span>
          </div>
          <div className="h-[142px]">
            <GenerationBarChart members={members} />
          </div>
        </div>
      </div>

      {/* Compact Toolbar */}
      <StickyToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari nama member, panggilan, slot, atau generasi..."
        filters={
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F4F0EC] border border-[#EAE4DC]">
            {(
              [
                { id: "grid", label: "Grid Card" },
                { id: "table", label: "Matriks Spreadsheet" },
                { id: "shuffle", label: "Formasi Shuffle" }
              ] as const
            ).map(v => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSubView(v.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  subView === v.id
                    ? "bg-white text-[#2D2725] shadow-xs"
                    : "text-[#6F6661] hover:text-[#2D2725]"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        }
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingMember(null);
              setFormModalOpen(true);
            }}
            className="btn-gradient inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Member
          </button>
        }
      />

      {/* Team Filter Bar */}
      {subView !== "shuffle" && (
        <div className="mb-3.5 overflow-x-auto pb-0.5">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F4F0EC] border border-[#EAE4DC]">
            {["Semua Tim", "Team S", "Team U", "Team B", "Trainee", "X"].map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setTeamFilter(t)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  teamFilter === t
                    ? "bg-white text-[#2D2725] shadow-xs"
                    : "text-[#6F6661] hover:text-[#2D2725]"
                }`}
              >
                {t === "X" ? 'Graduated ("X")' : t}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Dense Grid View */}
      {subView === "grid" && (
        <>
          {filteredMembers.length === 0 ? (
            <EmptyStateCard
              message="Belum ada data member yang sesuai filter."
              actionLabel="+ Tambah Member"
              onAction={() => {
                setEditingMember(null);
                setFormModalOpen(true);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {filteredMembers.map(m => (
                <article
                  key={m.id}
                  data-team={m.sixth}
                  onClick={() => setDetailMember(m)}
                  className="interactive-card rounded-xl p-3.5 cursor-pointer flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-xs ${getTeamBadgeClass(
                          m.sixth
                        )}`}
                      >
                        {m.nickName.slice(0, 3)}
                      </div>
                      <TeamBadge team={m.sixth} />
                    </div>
                    <h3 className="font-display font-bold text-sm text-[#2D2725] leading-snug truncate">
                      {m.fullName}
                    </h3>
                    <p className="text-[11px] text-[#6F6661] mt-0.5">
                      Gen {m.gen} · Slot {m.slot}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#EAE4DC]/80 flex items-center justify-between text-[11px] text-[#6F6661] tabular-nums">
                    <span>Usia {calculateAgeFromDoB(m.dob)} th</span>
                    <span>DE #{String(m.de).padStart(2, "0")}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* Dense Spreadsheet Table */}
      {subView === "table" && (
        <div className="glass-panel rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#EAE4DC] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm text-[#2D2725]">
                Matriks Direktori Member ({sortedTableMembers.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                exportMembersCsv(members);
                onNotify("File CSV direktori member berhasil diunduh.", "success");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#EAE4DC] hover:border-[#B08988] text-[#2D2725] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F4F0EC]/70 text-[#6F6661] text-[11px] font-semibold border-b border-[#EAE4DC]">
                  {(
                    [
                      { key: "de", label: "DE" },
                      { key: "fullName", label: "Full Name" },
                      { key: null, label: "Nick" },
                      { key: "gen", label: "Gen" },
                      { key: null, label: "DoB" },
                      { key: "age", label: "Age" },
                      { key: null, label: "Start" },
                      { key: null, label: "4th" },
                      { key: null, label: "5th" },
                      { key: "sixth", label: "6th / Tim" },
                      { key: null, label: "Slot" }
                    ] as const
                  ).map((col, idx) => (
                    <th key={idx} className="py-2 px-3 whitespace-nowrap">
                      {col.key ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.key)}
                          className="inline-flex items-center gap-1 hover:text-[#2D2725] cursor-pointer"
                        >
                          {col.label}
                          <span className="text-[10px] opacity-60">
                            {tableSort.key === col.key
                              ? tableSort.dir === "asc"
                                ? "↑"
                                : "↓"
                              : "↕"}
                          </span>
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  ))}
                  <th className="py-2 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE4DC]/70 tabular-nums">
                {sortedTableMembers.map(m => (
                  <tr key={m.id} className="hover:bg-[#FAF8F6] transition-colors">
                    <td className="py-1.5 px-3 font-medium text-[#6F6661]">{m.de}</td>
                    <td
                      className="py-1.5 px-3 font-semibold text-[#2D2725] cursor-pointer hover:underline whitespace-nowrap"
                      onClick={() => setDetailMember(m)}
                    >
                      {m.fullName}
                    </td>
                    <td className="py-1.5 px-3 text-[#6F6661]">{m.nickName}</td>
                    <td className="py-1.5 px-3 whitespace-nowrap">Gen {m.gen}</td>
                    <td className="py-1.5 px-3 text-[#6F6661]">{m.dob}</td>
                    <td className="py-1.5 px-3 whitespace-nowrap">
                      {calculateAgeFromDoB(m.dob)} th
                    </td>
                    <td className="py-1.5 px-3 text-[#6F6661] whitespace-nowrap">{m.start}</td>
                    <td className="py-1.5 px-3 text-[#6F6661] whitespace-nowrap">{m.fourth}</td>
                    <td className="py-1.5 px-3 text-[#6F6661] whitespace-nowrap">{m.fifth}</td>
                    <td className="py-1.5 px-3">
                      <TeamBadge team={m.sixth} />
                    </td>
                    <td className="py-1.5 px-3 font-medium text-[#6F6661] whitespace-nowrap">
                      {m.slot}
                    </td>
                    <td className="py-1.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMember(m);
                          setFormModalOpen(true);
                        }}
                        className="text-xs font-medium text-[#6A5184] hover:underline mr-2 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMember(m.id)}
                        className="text-xs font-medium text-[#B08988] hover:underline cursor-pointer"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Compact Shuffle Board */}
      {subView === "shuffle" && (
        <div>
          <div className="mb-3 glass-panel rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#6F6661]">
              Urutan baku: <strong className="text-[#436E55]">Team S</strong> →{" "}
              <strong className="text-[#6A5184]">Team U</strong> →{" "}
              <strong className="text-[#3B698C]">Team B</strong> →{" "}
              <strong className="text-[#946846]">Trainee</strong>
            </p>
            <button
              type="button"
              onClick={shuffleSlots}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-white border border-[#EAE4DC] hover:border-[#B08988] text-[#2D2725] cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-3 h-3" />
              Acak Nomor Slot
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {ACTIVE_TEAMS.map(team => {
              const q = searchQuery.trim().toLowerCase();
              const teamMembers = sortMembersByTeamThenDe(
                members.filter(
                  m =>
                    m.sixth === team &&
                    (!q ||
                      m.fullName.toLowerCase().includes(q) ||
                      m.nickName.toLowerCase().includes(q))
                )
              );
              return (
                <section
                  key={team}
                  className="glass-panel rounded-xl p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#EAE4DC]">
                    <TeamBadge team={team} />
                    <span className="text-[11px] font-semibold text-[#6F6661] tabular-nums">
                      {teamMembers.length} Member
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {teamMembers.length ? (
                      teamMembers.map((m, idx) => (
                        <div
                          key={m.id}
                          data-team={team}
                          className="interactive-card rounded-lg px-2.5 py-2 flex items-center justify-between gap-2"
                        >
                          <div
                            className="min-w-0 cursor-pointer flex-1"
                            onClick={() => setDetailMember(m)}
                          >
                            <p className="font-semibold text-xs text-[#2D2725] truncate">
                              {m.fullName}
                            </p>
                            <p className="text-[10px] text-[#6F6661] tabular-nums">
                              Gen {m.gen} · {m.slot} · #{idx + 1}
                            </p>
                          </div>
                          <select
                            aria-label={`Pindah tim ${m.fullName}`}
                            value={m.sixth}
                            onChange={e =>
                              quickMoveTeam(m.id, e.target.value as TeamName)
                            }
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[#FAF8F6] border border-[#EAE4DC] text-[#5D544F] cursor-pointer shrink-0"
                          >
                            {TEAM_ORDER.map(opt => (
                              <option key={opt} value={opt}>
                                {opt === "X" ? "X" : opt.replace("Team ", "")}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-[#6F6661] py-3 text-center">
                        Kosong
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Member Detail Modal */}
      <ModalShell
        open={Boolean(detailMember)}
        title={detailMember?.fullName || ""}
        subtitle={
          detailMember
            ? `Panggilan ${detailMember.nickName} · Generasi ${detailMember.gen} · Slot ${detailMember.slot}`
            : ""
        }
        onClose={() => setDetailMember(null)}
      >
        {detailMember && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
              <div className="p-2.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC]">
                <p className="text-[11px] text-[#6F6661]">DE Index</p>
                <p className="font-bold text-[#2D2725] mt-0.5">#{detailMember.de}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC]">
                <p className="text-[11px] text-[#6F6661]">Tanggal Lahir</p>
                <p className="font-bold text-[#2D2725] mt-0.5">{detailMember.dob}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC]">
                <p className="text-[11px] text-[#6F6661]">Usia Otomatis</p>
                <p className="font-bold text-[#2D2725] mt-0.5">
                  {calculateAgeFromDoB(detailMember.dob)} Tahun
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DC]">
                <p className="text-[11px] text-[#6F6661]">Status Terkini</p>
                <div className="mt-1">
                  <TeamBadge team={detailMember.sixth} />
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-display font-bold text-xs sm:text-sm text-[#2D2725] mb-2">
                Timeline Perjalanan Era (Start → 4th → 5th → 6th)
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { era: "Start", val: detailMember.start },
                  { era: "4th", val: detailMember.fourth },
                  { era: "5th", val: detailMember.fifth },
                  { era: "6th (Saat Ini)", val: detailMember.sixth }
                ].map((st, idx) => (
                  <div
                    key={st.era}
                    className="p-2.5 rounded-xl bg-white border border-[#EAE4DC] flex flex-col gap-1"
                  >
                    <span className="text-[11px] font-semibold text-[#6F6661]">
                      {idx + 1}. {st.era}
                    </span>
                    <div>
                      {st.val === "-" ? (
                        <span className="text-xs text-[#8C827D]">Belum bergabung</span>
                      ) : (
                        <TeamBadge team={st.val} />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#EAE4DC] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => deleteMember(detailMember.id)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF0F0] text-[#8B4747] border border-[#E8C5C5] cursor-pointer"
              >
                Hapus
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailMember;
                  setDetailMember(null);
                  setEditingMember(target);
                  setFormModalOpen(true);
                }}
                className="btn-gradient px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Edit Profil Member
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      <MemberFormModal
        open={formModalOpen}
        member={editingMember}
        nextDe={
          members.length ? Math.max(...members.map(x => Number(x.de) || 0)) + 1 : 1
        }
        onClose={() => setFormModalOpen(false)}
        onSave={record => {
          if (editingMember) {
            onSaveMembers(
              members.map(m => (m.id === record.id ? record : m))
            );
            onNotify("Data member berhasil diperbarui.", "success");
          } else {
            onSaveMembers([...members, record]);
            onNotify("Member baru berhasil ditambahkan.", "success");
          }
          setFormModalOpen(false);
        }}
      />
    </div>
  );
};

const MemberFormModal: React.FC<{
  open: boolean;
  member: Member | null;
  nextDe: number;
  onClose: () => void;
  onSave: (m: Member) => void;
}> = ({ open, member, nextDe, onClose, onSave }) => {
  const [fullName, setFullName] = useState("");
  const [nickName, setNickName] = useState("");
  const [de, setDe] = useState(nextDe);
  const [gen, setGen] = useState(6);
  const [dob, setDob] = useState("01/01/2007");
  const [slot, setSlot] = useState("TR-04");
  const [start, setStart] = useState<TeamTimelineValue>("Trainee");
  const [fourth, setFourth] = useState<TeamTimelineValue>("-");
  const [fifth, setFifth] = useState<TeamTimelineValue>("-");
  const [sixth, setSixth] = useState<TeamName>("Trainee");

  React.useEffect(() => {
    if (!open) return;
    if (member) {
      setFullName(member.fullName);
      setNickName(member.nickName);
      setDe(member.de);
      setGen(member.gen);
      setDob(member.dob);
      setSlot(member.slot);
      setStart(member.start);
      setFourth(member.fourth);
      setFifth(member.fifth);
      setSixth(member.sixth);
    } else {
      setFullName("");
      setNickName("");
      setDe(nextDe);
      setGen(6);
      setDob("01/01/2007");
      setSlot("TR-04");
      setStart("Trainee");
      setFourth("-");
      setFifth("-");
      setSixth("Trainee");
    }
  }, [open, member, nextDe]);

  const timelineOpts: TeamTimelineValue[] = [
    "-",
    "Trainee",
    "Team S",
    "Team U",
    "Team B",
    "X"
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: member?.id || uid("m"),
      de: Number(de),
      fullName: fullName.trim(),
      nickName: nickName.trim(),
      gen: Number(gen),
      dob: dob.trim(),
      start,
      fourth,
      fifth,
      sixth,
      slot: slot.trim()
    });
  };

  return (
    <ModalShell
      open={open}
      title={member ? "Edit Member" : "Tambah Member Baru"}
      subtitle="Lengkapi identitas dan riwayat timeline tim (Team S → Team U → Team B → Trainee → X)"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs sm:text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Full Name *
            </label>
            <input
              required
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="Contoh: Member S5"
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white focus:outline-none focus:border-[#B08988]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Nick Name *
            </label>
            <input
              required
              value={nickName}
              onChange={e => setNickName(e.target.value)}
              placeholder="Contoh: S5"
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white focus:outline-none focus:border-[#B08988]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              DE (Urut)
            </label>
            <input
              type="number"
              required
              value={de}
              onChange={e => setDe(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Generasi
            </label>
            <input
              type="number"
              min={1}
              required
              value={gen}
              onChange={e => setGen(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              DoB (DD/MM/YYYY)
            </label>
            <input
              required
              value={dob}
              onChange={e => setDob(e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Slot / Kode Tim
            </label>
            <input
              required
              value={slot}
              onChange={e => setSlot(e.target.value)}
              placeholder="S-05 / TR-04"
              className="w-full px-3 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              Start
            </label>
            <select
              value={start}
              onChange={e => setStart(e.target.value as TeamTimelineValue)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
            >
              {timelineOpts.map(o => (
                <option key={o} value={o}>
                  {o === "X" ? "X (Graduated)" : o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              4th
            </label>
            <select
              value={fourth}
              onChange={e => setFourth(e.target.value as TeamTimelineValue)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
            >
              {timelineOpts.map(o => (
                <option key={o} value={o}>
                  {o === "X" ? "X (Graduated)" : o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              5th
            </label>
            <select
              value={fifth}
              onChange={e => setFifth(e.target.value as TeamTimelineValue)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
            >
              {timelineOpts.map(o => (
                <option key={o} value={o}>
                  {o === "X" ? "X (Graduated)" : o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6F6661] mb-1">
              6th (Tim Saat Ini)
            </label>
            <select
              value={sixth}
              onChange={e => setSixth(e.target.value as TeamName)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-[#EAE4DC] bg-white"
            >
              {TEAM_ORDER.map(o => (
                <option key={o} value={o}>
                  {o === "X" ? "X (Graduated)" : o}
                </option>
              ))}
            </select>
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
            Simpan Member
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
