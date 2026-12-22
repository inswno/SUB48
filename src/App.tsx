/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { BirthdayView } from "./components/BirthdayView";
import { DashboardView } from "./components/DashboardView";
import { DiscographyView } from "./components/DiscographyView";
import { EventsView } from "./components/EventsView";
import { SenbatsuView } from "./components/SenbatsuView";
import { TheaterView } from "./components/TheaterView";
import { createInitialData, WEB_APP_URL } from "./data/initialData";
import type { AppData, MainTab } from "./types/sub48";
import { loadAppData, saveAppData, uid } from "./utils/helpers";

interface ToastItem {
  id: string;
  message: string;
  type: "success" | "info" | "warning" | "error";
}

const NAV_ITEMS: Array<{ id: MainTab; label: string }> = [
  { id: "dashboard", label: "Dashboard & Member" },
  { id: "discography", label: "Single & Album" },
  { id: "theater", label: "Teater" },
  { id: "senbatsu", label: "Senbatsu" },
  { id: "events", label: "Events" },
  { id: "birthday", label: "Birthday Concert" }
];

export default function App() {
  const [appData, setAppData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<MainTab>("theater");
  const [syncing, setSyncing] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      document.documentElement.style.setProperty("--cursor-x", `${e.clientX}px`);
      document.documentElement.style.setProperty("--cursor-y", `${e.clientY}px`);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  const notify = (
    message: string,
    type: "success" | "info" | "warning" | "error" = "success"
  ) => {
    const id = uid("toast");
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3400);
  };

  const updateData = (updater: (prev: AppData) => AppData) => {
    setAppData(prev => {
      const next = updater(prev);
      saveAppData(next);
      return next;
    });
  };

  const handleSync = async () => {
    setSyncing(true);
    if (!WEB_APP_URL || WEB_APP_URL === "TEMPEL_URL_EXEC_APPS_SCRIPT_DISINI") {
      setTimeout(() => {
        saveAppData(appData);
        setSyncing(false);
        notify(
          "Data tersimpan lokal. Isi konstanta WEB_APP_URL untuk sinkronisasi cloud.",
          "info"
        );
      }, 400);
      return;
    }

    try {
      const response = await fetch(WEB_APP_URL, {
        method: "POST",
        body: JSON.stringify({
          action: "sync",
          updatedAt: new Date().toISOString(),
          payload: appData
        })
      });
      const result = await response.json().catch(() => null);
      if (result && result.payload && result.payload.members) {
        setAppData(result.payload);
        saveAppData(result.payload);
        notify("Sinkronisasi dua arah dengan Google Apps Script berhasil.", "success");
      } else {
        notify("Data berhasil dikirim ke Google Apps Script.", "success");
      }
    } catch {
      notify(
        "Gagal menghubungi WEB_APP_URL. Perubahan tetap aman di localStorage.",
        "error"
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleResetDemo = () => {
    const fresh = createInitialData();
    setAppData(fresh);
    saveAppData(fresh);
    notify("Data simulasi berhasil diatur ulang ke kondisi awal.", "info");
  };

  const toastPalette: Record<ToastItem["type"], string> = {
    success: "bg-[#EBF3EE]/95 border-[#CDE2D5] text-[#436E55]",
    info: "bg-[#F2EDF7]/95 border-[#DFD3EC] text-[#6A5184]",
    warning: "bg-[#FBF0E6]/95 border-[#F0D9C5] text-[#946846]",
    error: "bg-[#FAF0F0]/95 border-[#E8C5C5] text-[#8B4747]"
  };

  return (
    <div className="min-h-screen flex flex-col relative">
      <div className="cursor-spotlight" aria-hidden="true" />

      {/* Toast Stack */}
      <div className="fixed top-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`pointer-events-auto toast-enter glass-panel border ${
              toastPalette[t.type]
            } rounded-xl px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2.5 text-xs font-medium`}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
              className="opacity-65 hover:opacity-100 cursor-pointer shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Compact Top Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-[#EAE4DC]/80 bg-[#FAF8F6]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
          <a
            href="#top"
            onClick={e => {
              e.preventDefault();
              setActiveTab("dashboard");
            }}
            className="font-display font-bold text-base sm:text-lg tracking-tight text-[#2D2725] whitespace-nowrap shrink-0"
          >
            SUB48 Portal
          </a>

          <nav
            aria-label="Menu Utama"
            className="hidden md:flex items-center gap-5 overflow-x-auto"
          >
            {NAV_ITEMS.map(item => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    isActive
                      ? "border-[#B08988] text-[#2D2725] font-semibold"
                      : "border-transparent text-[#6F6661] hover:text-[#2D2725]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleSync}
              className="btn-gradient inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${syncing ? "animate-spin" : ""}`}
              />
              <span>Sinkronisasi Data</span>
            </button>
          </div>
        </div>

        {/* Mobile Navigation Strip */}
        <div className="md:hidden border-t border-[#EAE4DC]/70 px-3 py-1.5 overflow-x-auto flex items-center gap-2">
          {NAV_ITEMS.map(item => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-[#2D2725] text-white"
                    : "text-[#6F6661] hover:text-[#2D2725]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-5">
        {activeTab === "dashboard" && (
          <DashboardView
            members={appData.members}
            onSaveMembers={members => updateData(prev => ({ ...prev, members }))}
            onNotify={notify}
          />
        )}
        {activeTab === "discography" && (
          <DiscographyView
            singles={appData.singles}
            albums={appData.albums}
            onSaveSingles={singles => updateData(prev => ({ ...prev, singles }))}
            onSaveAlbums={albums => updateData(prev => ({ ...prev, albums }))}
            onNotify={notify}
          />
        )}
        {activeTab === "theater" && (
          <TheaterView
            setlists={appData.theater}
            schedules={appData.theaterSchedules}
            members={appData.members}
            onSaveSetlists={theater => updateData(prev => ({ ...prev, theater }))}
            onSaveSchedules={theaterSchedules =>
              updateData(prev => ({ ...prev, theaterSchedules }))
            }
            onNotify={notify}
          />
        )}
        {activeTab === "senbatsu" && (
          <SenbatsuView
            senbatsu={appData.senbatsu}
            singles={appData.singles}
            albums={appData.albums}
            allMembers={appData.members}
            onSaveSenbatsu={senbatsu => updateData(prev => ({ ...prev, senbatsu }))}
            onNotify={notify}
          />
        )}
        {activeTab === "events" && (
          <EventsView
            events={appData.events}
            onSaveEvents={events => updateData(prev => ({ ...prev, events }))}
            onNotify={notify}
          />
        )}
        {activeTab === "birthday" && (
          <BirthdayView
            concerts={appData.birthdayConcerts}
            onSaveConcerts={birthdayConcerts =>
              updateData(prev => ({ ...prev, birthdayConcerts }))
            }
            onNotify={notify}
          />
        )}
      </main>

      {/* Slim Footer */}
      <footer className="relative z-10 border-t border-[#EAE4DC]/80 bg-white/40 mt-6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#6F6661]">
          <span>
            SUB48 Management &amp; Archive Portal · Surabaya48 · Penyimpanan lokal browser
          </span>
          <button
            type="button"
            onClick={handleResetDemo}
            className="hover:text-[#B08988] underline underline-offset-4 cursor-pointer"
          >
            Reset Data Simulasi
          </button>
        </div>
      </footer>
    </div>
  );
}
