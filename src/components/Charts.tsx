import React, { useState } from "react";
import { ACTIVE_TEAMS } from "../data/initialData";
import type { Member } from "../types/sub48";

const TEAM_COLORS: Record<string, string> = {
  "Team S": "#A8CBB7",
  "Team U": "#C8B8DB",
  "Team B": "#A8CBE4",
  Trainee: "#EAC7A8"
};

export const TeamDonutChart: React.FC<{ members: Member[] }> = ({ members }) => {
  const [hoveredTeam, setHoveredTeam] = useState<string | null>(null);

  const segments = ACTIVE_TEAMS.map(team => ({
    team,
    count: members.filter(m => m.sixth === team).length,
    color: TEAM_COLORS[team]
  }));

  const total = segments.reduce((sum, s) => sum + s.count, 0);
  const radius = 56;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  let accumulatedOffset = 0;

  return (
    <div className="flex items-center justify-center gap-5 h-full">
      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 156 156" className="w-full h-full -rotate-90">
          <circle
            cx="78"
            cy="78"
            r={radius}
            fill="none"
            stroke="#F4F0EC"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            segments.map(seg => {
              const fraction = seg.count / total;
              const dashLength = fraction * circumference;
              const dashOffset = -accumulatedOffset;
              accumulatedOffset += dashLength;
              const isHovered = hoveredTeam === seg.team;

              return (
                <circle
                  key={seg.team}
                  cx="78"
                  cy="78"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                  strokeDasharray={`${Math.max(dashLength - 2, 0)} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  className="transition-all duration-200 cursor-pointer"
                  onMouseEnter={() => setHoveredTeam(seg.team)}
                  onMouseLeave={() => setHoveredTeam(null)}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="font-display text-xl font-bold text-[#2D2725] tabular-nums">
            {hoveredTeam
              ? segments.find(s => s.team === hoveredTeam)?.count ?? total
              : total}
          </span>
          <span className="text-[10px] font-medium text-[#6F6661]">
            {hoveredTeam || "Aktif"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-1.5 min-w-[125px]">
        {segments.map(seg => (
          <div
            key={seg.team}
            onMouseEnter={() => setHoveredTeam(seg.team)}
            onMouseLeave={() => setHoveredTeam(null)}
            className="flex items-center justify-between gap-3 px-2 py-1 rounded-lg hover:bg-[#FAF8F6] transition-colors cursor-default"
          >
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="text-xs font-medium text-[#4A423E]">{seg.team}</span>
            </div>
            <span className="text-xs font-bold text-[#2D2725] tabular-nums">{seg.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const GenerationBarChart: React.FC<{ members: Member[] }> = ({ members }) => {
  const [hoveredGen, setHoveredGen] = useState<number | null>(null);

  const gens = Array.from(new Set(members.map(m => Number(m.gen)))).sort((a, b) => a - b);
  const data = gens.map(g => {
    const active = members.filter(m => Number(m.gen) === g && m.sixth !== "X").length;
    const grad = members.filter(m => Number(m.gen) === g && m.sixth === "X").length;
    return { gen: g, active, grad, total: active + grad };
  });

  const maxVal = Math.max(...data.map(d => d.total), 1);

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-end gap-3 text-[11px] text-[#6F6661] mb-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#9A8C98]" />
          Aktif
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#D8D0C6]" />
          Graduated (&quot;X&quot;)
        </span>
      </div>

      <div className="flex items-end justify-between gap-2 sm:gap-3 h-28 pt-3 border-b border-[#EAE4DC]">
        {data.map(item => {
          const activeHeight = (item.active / maxVal) * 100;
          const gradHeight = (item.grad / maxVal) * 100;
          const isHovered = hoveredGen === item.gen;

          return (
            <div
              key={item.gen}
              onMouseEnter={() => setHoveredGen(item.gen)}
              onMouseLeave={() => setHoveredGen(null)}
              className="flex-1 flex flex-col items-center justify-end h-full group relative"
            >
              {isHovered && (
                <div className="absolute -top-6 px-2 py-0.5 rounded-md bg-[#2D2725] text-white text-[10px] font-medium whitespace-nowrap tabular-nums z-10 shadow-sm">
                  Aktif {item.active} · X {item.grad}
                </div>
              )}
              <div className="w-full max-w-[32px] flex flex-col-reverse items-stretch h-full justify-start">
                {item.active > 0 && (
                  <div
                    className="w-full bg-[#9A8C98]/85 group-hover:bg-[#9A8C98] transition-all duration-200 rounded-t-sm"
                    style={{ height: `${Math.max(activeHeight, 8)}%` }}
                  />
                )}
                {item.grad > 0 && (
                  <div
                    className="w-full bg-[#D8D0C6] group-hover:bg-[#C6BCB0] transition-all duration-200 rounded-t-sm mb-0.5"
                    style={{ height: `${Math.max(gradHeight, 8)}%` }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 sm:gap-3 pt-1.5">
        {data.map(item => (
          <div key={item.gen} className="flex-1 text-center text-[11px] font-medium text-[#6F6661] tabular-nums">
            Gen {item.gen}
          </div>
        ))}
      </div>
    </div>
  );
};
