import React from "react";
import { Search, Sparkles, X } from "lucide-react";
import { getTeamBadgeClass } from "../utils/helpers";

export const TeamBadge: React.FC<{ team: string; className?: string }> = ({
  team,
  className = ""
}) => {
  const label = team === "X" ? "X · Graduated" : team;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${getTeamBadgeClass(
        team
      )} ${className}`}
    >
      {label}
    </span>
  );
};

export const EmptyStateCard: React.FC<{
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ message, actionLabel, onAction }) => (
  <div className="glass-panel rounded-2xl p-7 text-center max-w-md mx-auto my-4">
    <div className="w-10 h-10 rounded-xl bg-[#F2EDF7] text-[#6A5184] flex items-center justify-center mx-auto mb-2.5">
      <Sparkles className="w-4 h-4" />
    </div>
    <p className="text-xs sm:text-sm font-medium text-[#5D544F] mb-3">{message}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="btn-gradient px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const StickyToolbar: React.FC<{
  searchValue: string;
  onSearchChange: (val: string) => void;
  placeholder: string;
  filters?: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ searchValue, onSearchChange, placeholder, filters, actions }) => (
  <div className="mb-4 glass-panel rounded-xl p-2.5 sm:px-3.5 sm:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
      <div className="relative flex-1 max-w-sm">
        <Search className="w-3.5 h-3.5 text-[#8C827D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchValue}
          onChange={e => onSearchChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-8.5 pr-3 py-1.5 text-xs rounded-lg bg-white/95 border border-[#EAE4DC] focus:outline-none focus:border-[#B08988] transition-colors"
        />
      </div>
      {filters}
    </div>
    {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
  </div>
);

export const ModalShell: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, title, subtitle, onClose, maxWidthClass = "max-w-2xl", children }) => {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#2D2725]/35 backdrop-blur-sm"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`glass-panel rounded-2xl w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto p-5 sm:p-6 animate-view shadow-2xl`}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EAE4DC]">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#2D2725]">{title}</h3>
            {subtitle && <p className="text-xs text-[#6F6661] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6F6661] hover:text-[#2D2725] hover:bg-[#F4F0EC] transition-colors cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
};
