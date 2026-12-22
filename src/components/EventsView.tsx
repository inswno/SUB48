import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import type { EventItem } from "../types/sub48";
import { parseDDMMYYYY, uid } from "../utils/helpers";
import { EmptyStateCard, ModalShell, StickyToolbar } from "./SharedUI";

interface EventsViewProps {
  events: EventItem[];
  onSaveEvents: (next: EventItem[]) => void;
  onNotify: (msg: string, type?: "success" | "info" | "warning" | "error") => void;
}

const CATEGORIES = [
  "Semua",
  "Konser",
  "Anniversary",
  "Sousenkyo",
  "Handshake",
  "Request Hour"
] as const;

export const EventsView: React.FC<EventsViewProps> = ({
  events,
  onSaveEvents,
  onNotify
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...events]
      .filter(ev => {
        const matchCat = categoryFilter === "Semua" || ev.category === categoryFilter;
        const matchQ =
          !q ||
          [ev.name, ev.venue, ev.category, ev.notes, ev.date].some(v =>
            String(v).toLowerCase().includes(q)
          );
        return matchCat && matchQ;
      })
      .sort((a, b) => {
        const da = parseDDMMYYYY(a.date)?.getTime() || 0;
        const db = parseDDMMYYYY(b.date)?.getTime() || 0;
        return db - da;
      });
  }, [categoryFilter, events, searchQuery]);

  return (
    <div className="animate-view">
      <StickyToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        placeholder="Cari nama event, venue, tanggal, atau catatan..."
        filters={
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F4F0EC] border border-[#EAE4DC] overflow-x-auto max-w-full">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? "bg-white text-[#2D2725] shadow-xs"
                    : "text-[#6F6661] hover:text-[#2D2725]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        }
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setModalOpen(true);
            }}
            className="btn-gradient inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Event
          </button>
        }
      />

      {filteredEvents.length === 0 ? (
        <EmptyStateCard
          message="Belum ada agenda event yang cocok."
          actionLabel="+ Tambah Event"
          onAction={() => {
            setEditingEvent(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <div className="relative pl-5 sm:pl-6 space-y-2.5 before:content-[''] before:absolute before:left-2 sm:before:left-2.5 before:top-2.5 before:bottom-2.5 before:w-px before:bg-[#DFD6CE]">
          {filteredEvents.map(ev => (
            <article key={ev.id} className="relative interactive-card rounded-xl p-3.5">
              <span className="absolute -left-[17px] sm:-left-[21px] top-4 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#B08988]" />
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-semibold text-[#B08988] tabular-nums">
                      {ev.date}
                    </span>
                    <span className="text-[#C8BEB5]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-semibold text-[#6A5184]">
                      {ev.category}
                    </span>
                    <span className="text-[#C8BEB5]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#6F6661] font-medium">
                      {ev.venue}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#2D2725] leading-snug">
                    {ev.name}
                  </h3>
                  {ev.notes && (
                    <p className="text-xs text-[#5D544F] leading-snug">
                      {ev.notes}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2.5 text-[11px] shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEvent(ev);
                      setModalOpen(true);
                    }}
                    className="font-semibold text-[#6A5184] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveEvents(events.filter(x => x.id !== ev.id));
                      onNotify("Event berhasil dihapus.", "warning");
                    }}
                    className="font-semibold text-[#B08988] hover:underline cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <EventFormModal
        open={modalOpen}
        event={editingEvent}
        onClose={() => setModalOpen(false)}
        onSave={record => {
          if (editingEvent) {
            onSaveEvents(events.map(e => (e.id === record.id ? record : e)));
            onNotify("Event berhasil diperbarui.", "success");
          } else {
            onSaveEvents([...events, record]);
            onNotify("Event baru berhasil ditambahkan.", "success");
          }
          setModalOpen(false);
        }}
      />
    </div>
  );
};

const EventFormModal: React.FC<{
  open: boolean;
  event: EventItem | null;
  onClose: () => void;
  onSave: (ev: EventItem) => void;
}> = ({ open, event, onClose, onSave }) => {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<EventItem["category"]>("Handshake");
  const [date, setDate] = useState("10/01/2027");
  const [venue, setVenue] = useState("");
  const [notes, setNotes] = useState("");

  React.useEffect(() => {
    if (!open) return;
    if (event) {
      setName(event.name);
      setCategory(event.category);
      setDate(event.date);
      setVenue(event.venue);
      setNotes(event.notes);
    } else {
      setName("");
      setCategory("Handshake");
      setDate("10/01/2027");
      setVenue("");
      setNotes("");
    }
  }, [open, event]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: event?.id || uid("ev"),
      name: name.trim(),
      category,
      date: date.trim(),
      venue: venue.trim(),
      notes: notes.trim()
    });
  };

  return (
    <ModalShell
      open={open}
      title={event ? "Edit Agenda Event" : "Tambah Agenda Event"}
      subtitle="Catat jadwal dan arsip kegiatan resmi SUB48"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div>
          <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
            Nama Event *
          </label>
          <input
            required
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Contoh: SUB48 Spring Handshake"
            className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Kategori
            </label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value as EventItem["category"])}
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
            >
              {(["Konser", "Anniversary", "Sousenkyo", "Handshake", "Request Hour"] as const).map(
                c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                )
              )}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Tanggal *
            </label>
            <input
              required
              value={date}
              onChange={e => setDate(e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
              Lokasi / Venue *
            </label>
            <input
              required
              value={venue}
              onChange={e => setVenue(e.target.value)}
              placeholder="Nama gedung / kota"
              className="w-full px-3 py-1.5 rounded-lg border border-[#EAE4DC] bg-white"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#6F6661] mb-1">
            Catatan
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Keterangan singkat acara..."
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
            Simpan Event
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
