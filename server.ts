import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_FILE = path.join(DATA_DIR, 'sub48_store.json');
const CONFIG_FILE = path.join(DATA_DIR, 'sub48_config.json');
const CODE_GS_FILE = path.resolve(__dirname, 'google-apps-script', 'Code.gs');

const SYNC_ARRAY_KEYS = [
  'members',
  'releases',
  'theaterSetlists',
  'theaterSchedules',
  'eventsList',
  'mngEvents',
  'birthdayEventsList',
  'birthdayMngEvents',
  'sousenkyoList',
  'jankenList',
  'shuffleHistory',
  'manualAgendas',
] as const;

type Snapshot = {
  members: unknown[];
  releases: unknown[];
  theaterSetlists: unknown[];
  theaterSchedules: unknown[];
  theaterTeamMgmt: Record<string, unknown>;
  eventsList: unknown[];
  mngEvents: unknown[];
  birthdayEventsList: unknown[];
  birthdayMngEvents: unknown[];
  sousenkyoList: unknown[];
  jankenList: unknown[];
  shuffleHistory: unknown[];
  manualAgendas: unknown[];
  shuffleDraft: {
    assignments: Record<string, unknown>;
    captains: Record<string, unknown>;
    updatedAt: string;
  };
  portalSettings: {
    referenceDate: string;
  };
};

type ServerConfig = {
  gasUrl: string;
  sheetName: string;
  pollSec: number;
};

type StoreState = {
  revision: number;
  sheetRevision: number;
  updatedAt: string;
  clientId: string;
  lastReason: string;
  snapshot: Snapshot;
};

type SheetSyncRuntime = {
  lastSyncAt: string;
  lastSyncStatus: 'idle' | 'syncing' | 'ok' | 'error' | 'unconfigured';
  lastSyncAction: '' | 'pull' | 'push';
  lastSyncError: string;
  pendingPush: boolean;
  lastPullCheckMs: number;
  sheetName: string;
  hasHydratedFromSheet: boolean;
};

const SERVER_CLIENT_ID = 'sub48_server';

function normalizeReferenceDateIso(raw: unknown): string {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
  return s;
}

function createEmptySnapshot(): Snapshot {
  return {
    members: [],
    releases: [],
    theaterSetlists: [],
    theaterSchedules: [],
    theaterTeamMgmt: { presets: [], restMemberIds: [] },
    eventsList: [],
    mngEvents: [],
    birthdayEventsList: [],
    birthdayMngEvents: [],
    sousenkyoList: [],
    jankenList: [],
    shuffleHistory: [],
    manualAgendas: [],
    shuffleDraft: { assignments: {}, captains: {}, updatedAt: '' },
    portalSettings: { referenceDate: '' },
  };
}

function normalizeSnapshot(raw: unknown): Snapshot {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const next = createEmptySnapshot();
  for (const key of SYNC_ARRAY_KEYS) {
    if (Array.isArray(src[key])) {
      next[key] = src[key] as unknown[];
    }
  }
  if (src.theaterTeamMgmt && typeof src.theaterTeamMgmt === 'object' && !Array.isArray(src.theaterTeamMgmt)) {
    next.theaterTeamMgmt = src.theaterTeamMgmt as Record<string, unknown>;
  }
  if (src.shuffleDraft && typeof src.shuffleDraft === 'object' && !Array.isArray(src.shuffleDraft)) {
    const d = src.shuffleDraft as Record<string, unknown>;
    next.shuffleDraft = {
      assignments: d.assignments && typeof d.assignments === 'object' && !Array.isArray(d.assignments)
        ? (d.assignments as Record<string, unknown>)
        : {},
      captains: d.captains && typeof d.captains === 'object' && !Array.isArray(d.captains)
        ? (d.captains as Record<string, unknown>)
        : {},
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
    };
  }
  if (src.portalSettings && typeof src.portalSettings === 'object' && !Array.isArray(src.portalSettings)) {
    const ps = src.portalSettings as Record<string, unknown>;
    next.portalSettings = {
      referenceDate: normalizeReferenceDateIso(ps.referenceDate),
    };
  }
  return next;
}

function snapshotHasAnyData(snap: Snapshot): boolean {
  return (
    snap.members.length > 0 ||
    snap.releases.length > 0 ||
    snap.theaterSetlists.length > 0 ||
    snap.theaterSchedules.length > 0 ||
    snap.eventsList.length > 0 ||
    snap.mngEvents.length > 0 ||
    snap.birthdayEventsList.length > 0 ||
    snap.birthdayMngEvents.length > 0 ||
    snap.sousenkyoList.length > 0 ||
    snap.jankenList.length > 0 ||
    snap.shuffleHistory.length > 0 ||
    snap.manualAgendas.length > 0
  );
}

function sanitizeSnapshotForSheet(snap: Snapshot): Snapshot {
  const clone = JSON.parse(JSON.stringify(snap)) as Snapshot;
  if (Array.isArray(clone.members)) {
    for (const item of clone.members) {
      if (item && typeof item === 'object') {
        const m = item as Record<string, unknown>;
        if (typeof m.lockedPhotoUrl === 'string' && m.lockedPhotoUrl.startsWith('data:') && m.lockedPhotoUrl.length > 2000) {
          m.lockedPhotoUrl = '';
        }
      }
    }
  }
  return clone;
}

function mergeLocalPhotos(incoming: Snapshot, existing: Snapshot): Snapshot {
  const photoMap = new Map<string, string>();
  for (const item of existing.members) {
    if (item && typeof item === 'object') {
      const m = item as Record<string, unknown>;
      if (typeof m.id === 'string' && typeof m.lockedPhotoUrl === 'string' && m.lockedPhotoUrl.length > 0) {
        photoMap.set(m.id, m.lockedPhotoUrl);
      }
    }
  }
  if (photoMap.size === 0) return incoming;
  for (const item of incoming.members) {
    if (item && typeof item === 'object') {
      const m = item as Record<string, unknown>;
      if (typeof m.id === 'string' && (!m.lockedPhotoUrl || m.lockedPhotoUrl === '') && photoMap.has(m.id)) {
        m.lockedPhotoUrl = photoMap.get(m.id);
      }
    }
  }
  return incoming;
}

function isValidGasUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname.toLowerCase() !== 'script.google.com') return false;
    return /^\/macros\/s\/[A-Za-z0-9_-]+\/(exec|dev)$/.test(parsed.pathname);
  } catch {
    return false;
  }
}

function maskGasUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    const segs = parsed.pathname.split('/');
    if (segs.length >= 4 && segs[3].length > 10) {
      const id = segs[3];
      segs[3] = `${id.slice(0, 6)}...${id.slice(-4)}`;
    }
    return `${parsed.origin}${segs.join('/')}`;
  } catch {
    return 'https://script.google.com/macros/s/.../exec';
  }
}

function ensureDataDir(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch (err) {
    console.warn('Unable to create .data directory:', err);
  }
}

function loadConfigFromDisk(): ServerConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8')) as Partial<ServerConfig>;
      const gasUrl = typeof parsed.gasUrl === 'string' && isValidGasUrl(parsed.gasUrl) ? parsed.gasUrl.trim() : '';
      return {
        gasUrl,
        sheetName: typeof parsed.sheetName === 'string' ? parsed.sheetName : '',
        pollSec: Math.max(5, Math.min(120, Number(parsed.pollSec) || 12)),
      };
    }
  } catch (err) {
    console.warn('Failed reading config file:', err);
  }
  return { gasUrl: '', sheetName: '', pollSec: 12 };
}

function saveConfigToDisk(cfg: ServerConfig): void {
  ensureDataDir();
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Failed saving config file:', err);
  }
}

function loadStoreFromDisk(): StoreState {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as Partial<StoreState>;
      return {
        revision: Number(parsed.revision) || 0,
        sheetRevision: Number(parsed.sheetRevision) || 0,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        clientId: typeof parsed.clientId === 'string' ? parsed.clientId : '',
        lastReason: typeof parsed.lastReason === 'string' ? parsed.lastReason : 'init',
        snapshot: normalizeSnapshot(parsed.snapshot),
      };
    }
  } catch (err) {
    console.warn('Failed reading store file:', err);
  }
  return {
    revision: 0,
    sheetRevision: 0,
    updatedAt: '',
    clientId: '',
    lastReason: 'init',
    snapshot: createEmptySnapshot(),
  };
}

function saveStoreToDisk(nextState: StoreState): void {
  ensureDataDir();
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(nextState), 'utf-8');
  } catch (err) {
    console.warn('Failed saving store file:', err);
  }
}

const envGasUrl = String(process.env.GSHEETS_WEBAPP_URL || '').trim();
const hasEnvGasUrl = isValidGasUrl(envGasUrl);
let runtimeConfig: ServerConfig = loadConfigFromDisk();
if (hasEnvGasUrl) {
  runtimeConfig.gasUrl = envGasUrl;
}

let store: StoreState = loadStoreFromDisk();

const sheetRuntime: SheetSyncRuntime = {
  lastSyncAt: '',
  lastSyncStatus: runtimeConfig.gasUrl ? 'idle' : 'unconfigured',
  lastSyncAction: '',
  lastSyncError: '',
  pendingPush: false,
  lastPullCheckMs: 0,
  sheetName: runtimeConfig.sheetName || '',
  hasHydratedFromSheet: false,
};

function getActiveGasUrl(): string {
  return hasEnvGasUrl ? envGasUrl : runtimeConfig.gasUrl;
}

function formatTimeId(): string {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Jakarta',
  });
}

function buildPublicSheetStatus() {
  const activeUrl = getActiveGasUrl();
  return {
    configured: Boolean(activeUrl),
    configuredViaEnv: hasEnvGasUrl,
    gasUrlMasked: activeUrl ? maskGasUrl(activeUrl) : '',
    sheetName: sheetRuntime.sheetName || runtimeConfig.sheetName || (activeUrl ? 'Google Sheets' : ''),
    sheetRevision: store.sheetRevision,
    lastSyncAt: sheetRuntime.lastSyncAt,
    lastSyncStatus: activeUrl ? sheetRuntime.lastSyncStatus : 'unconfigured',
    lastSyncAction: sheetRuntime.lastSyncAction,
    lastSyncError: sheetRuntime.lastSyncError,
    pendingPush: sheetRuntime.pendingPush,
    pollSec: runtimeConfig.pollSec,
  };
}

// SSE clients for instant multi-browser updates
const sseClients = new Set<Response>();

function broadcastEvent(eventName: string, payload: Record<string, unknown>): void {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

function broadcastDbState(reason: string): void {
  broadcastEvent('db_update', {
    revision: store.revision,
    sheetRevision: store.sheetRevision,
    updatedAt: store.updatedAt,
    clientId: store.clientId,
    reason,
    sheet: buildPublicSheetStatus(),
  });
}

let activeSheetOp: Promise<unknown> = Promise.resolve();
let activeSheetOpCount = 0;
let pollPullInFlight = false;
let consecutivePollErrors = 0;
let pushRetryTimer: ReturnType<typeof setTimeout> | null = null;
let pushDebounceTimer: ReturnType<typeof setTimeout> | null = null;

function enqueueSheetOp<T>(fn: () => Promise<T>): Promise<T> {
  activeSheetOpCount++;
  const run = activeSheetOp.then(fn, fn);
  activeSheetOp = run.then(
    () => { activeSheetOpCount = Math.max(0, activeSheetOpCount - 1); },
    () => { activeSheetOpCount = Math.max(0, activeSheetOpCount - 1); },
  );
  return run;
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string; code?: string };
  const msg = String(e.message || '').toLowerCase();
  return e.name === 'AbortError' || e.code === 'ABORT_ERR' || msg.includes('aborted') || msg.includes('timeout');
}

async function fetchJsonWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = 35000,
  retries = 0,
): Promise<Record<string, unknown>> {
  const method = String(options.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? Math.max(1, retries + 1) : 1;

  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal, redirect: 'follow' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const text = await res.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Respons Google Sheets bukan JSON valid. Pastikan Deploy → Web app diset "Anyone" (Siapa saja).');
      }
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Format respons Google Sheets tidak valid.');
      }
      return parsed as Record<string, unknown>;
    } catch (err) {
      lastErr = isAbortError(err)
        ? new Error(`Koneksi Google Sheets timeout (>${Math.round(timeoutMs / 1000)} dtk).`)
        : err;
      if (attempt < maxAttempts && isAbortError(err)) {
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }
      throw lastErr;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Gagal menghubungi Google Sheets.');
}

async function pullFromSheetInternal(options: { onlyIfNewer?: boolean; reason?: string } = {}): Promise<'updated' | 'unchanged' | 'empty' | 'skipped' | 'error'> {
  const gasUrl = getActiveGasUrl();
  if (!gasUrl) return 'skipped';

  const isBackgroundPoll = Boolean(options.onlyIfNewer) && options.reason === 'sheet_poll';
  if (isBackgroundPoll && (pollPullInFlight || activeSheetOpCount > 0 || sheetRuntime.pendingPush)) {
    return 'skipped';
  }
  if (isBackgroundPoll) pollPullInFlight = true;

  try {
    return await enqueueSheetOp(async () => {
      sheetRuntime.lastPullCheckMs = Date.now();
      const sep = gasUrl.includes('?') ? '&' : '?';

      try {
        if (options.onlyIfNewer && sheetRuntime.hasHydratedFromSheet) {
          const verData = await fetchJsonWithTimeout(
            `${gasUrl}${sep}action=version&t=${Date.now()}`,
            { method: 'GET', cache: 'no-store' },
            20000,
            1,
          );
          if (!verData.ok) {
            throw new Error(String(verData.error || 'Gagal cek revisi Google Sheets.'));
          }
          const remoteRev = Number(verData.revision) || 0;
          const sheetEdited = Boolean(verData.sheetEdited);
          if (!sheetEdited && remoteRev <= store.sheetRevision) {
            consecutivePollErrors = 0;
            if (sheetRuntime.lastSyncStatus === 'error') {
              sheetRuntime.lastSyncStatus = 'ok';
              sheetRuntime.lastSyncError = '';
              broadcastEvent('sheet_status', { sheet: buildPublicSheetStatus() });
            }
            return 'unchanged';
          }
        }

        sheetRuntime.lastSyncStatus = 'syncing';
        const data = await fetchJsonWithTimeout(
          `${gasUrl}${sep}action=pull&t=${Date.now()}`,
          { method: 'GET', cache: 'no-store' },
          35000,
          1,
        );
        if (!data.ok) {
          throw new Error(String(data.error || 'Gagal menarik data dari Google Sheets.'));
        }

        if (typeof data.spreadsheetName === 'string' && data.spreadsheetName.trim()) {
          sheetRuntime.sheetName = data.spreadsheetName.trim();
          if (runtimeConfig.sheetName !== sheetRuntime.sheetName) {
            runtimeConfig.sheetName = sheetRuntime.sheetName;
            if (!hasEnvGasUrl) saveConfigToDisk(runtimeConfig);
          }
        }

        const remoteRev = Number(data.revision) || 0;
        const incomingRaw = data.snapshot;
        const incomingSnap = incomingRaw && typeof incomingRaw === 'object'
          ? mergeLocalPhotos(normalizeSnapshot(incomingRaw), store.snapshot)
          : null;
        const hasRemoteData = Boolean(data.hasData) || (incomingSnap ? snapshotHasAnyData(incomingSnap) : false);

        consecutivePollErrors = 0;
        sheetRuntime.hasHydratedFromSheet = true;
        sheetRuntime.lastSyncAt = formatTimeId();
        sheetRuntime.lastSyncStatus = 'ok';
        sheetRuntime.lastSyncAction = 'pull';
        sheetRuntime.lastSyncError = '';

        if (hasRemoteData && incomingSnap) {
          const remoteMemberCount = incomingSnap.members.length;
          const localMemberCount = store.snapshot.members.length;
          const shouldApply = !sheetRuntime.pendingPush && (
            remoteRev > store.sheetRevision ||
            !options.onlyIfNewer ||
            !snapshotHasAnyData(store.snapshot) ||
            (remoteMemberCount > 0 && localMemberCount === 0)
          );
          if (shouldApply) {
            store = {
              revision: store.revision + 1,
              sheetRevision: remoteRev,
              updatedAt: typeof data.updatedAt === 'string' && data.updatedAt ? data.updatedAt : new Date().toISOString(),
              clientId: typeof data.clientId === 'string' && data.clientId ? data.clientId : 'spreadsheet',
              lastReason: options.reason || 'sheet_pull',
              snapshot: incomingSnap,
            };
            saveStoreToDisk(store);
            broadcastDbState(options.reason || 'sheet_pull');
            return 'updated';
          }
          return 'unchanged';
        }

        // Remote spreadsheet is empty: if we have local server data, push it once later; otherwise sync revision
        store.sheetRevision = remoteRev;
        saveStoreToDisk(store);
        return 'empty';
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (isBackgroundPoll && sheetRuntime.hasHydratedFromSheet && isAbortError(err)) {
          consecutivePollErrors++;
          if (consecutivePollErrors < 2) {
            if (sheetRuntime.lastSyncStatus === 'syncing') {
              sheetRuntime.lastSyncStatus = 'ok';
            }
            return 'skipped';
          }
        }
        sheetRuntime.lastSyncStatus = 'error';
        sheetRuntime.lastSyncError = msg;
        console.warn('[GSHEETS PULL ERROR]', msg);
        broadcastEvent('sheet_status', { sheet: buildPublicSheetStatus() });
        return 'error';
      }
    });
  } finally {
    if (isBackgroundPoll) pollPullInFlight = false;
  }
}

async function pushToSheetInternal(options: { force?: boolean; summary?: string; retryCount?: number } = {}): Promise<'pushed' | 'conflict_merged' | 'skipped' | 'error'> {
  const gasUrl = getActiveGasUrl();
  if (!gasUrl) return 'skipped';

  return enqueueSheetOp(async () => {
    sheetRuntime.lastSyncStatus = 'syncing';
    sheetRuntime.pendingPush = true;
    const retryCount = options.retryCount || 0;
    const snapshotToSend = sanitizeSnapshotForSheet(store.snapshot);
    const baseRev = store.sheetRevision;

    try {
      const data = await fetchJsonWithTimeout(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'push',
          clientId: SERVER_CLIENT_ID,
          baseRevision: baseRev,
          force: Boolean(options.force),
          summary: options.summary || store.lastReason || 'sync',
          snapshot: snapshotToSend,
        }),
      }, 40000);

      if (data.busy) {
        if (retryCount < 3) {
          scheduleRetryPush(2000, options.summary || 'retry_busy');
        }
        sheetRuntime.lastSyncStatus = 'syncing';
        sheetRuntime.lastSyncError = 'Google Sheets sedang memproses browser lain...';
        return 'error';
      }

      if (data.conflict) {
        const remoteSnap = data.snapshot && typeof data.snapshot === 'object'
          ? mergeLocalPhotos(normalizeSnapshot(data.snapshot), store.snapshot)
          : null;
        if (remoteSnap) {
          store = {
            revision: store.revision + 1,
            sheetRevision: Number(data.revision) || store.sheetRevision,
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
            clientId: typeof data.clientId === 'string' ? data.clientId : 'spreadsheet',
            lastReason: 'conflict_reconcile',
            snapshot: remoteSnap,
          };
          saveStoreToDisk(store);
          sheetRuntime.pendingPush = false;
          sheetRuntime.lastSyncAt = formatTimeId();
          sheetRuntime.lastSyncStatus = 'ok';
          sheetRuntime.lastSyncAction = 'pull';
          sheetRuntime.lastSyncError = '';
          broadcastDbState('conflict_reconcile');
          return 'conflict_merged';
        }
      }

      if (!data.ok) {
        throw new Error(String(data.error || 'Gagal menyimpan ke Google Sheets.'));
      }

      if (typeof data.spreadsheetName === 'string' && data.spreadsheetName.trim()) {
        sheetRuntime.sheetName = data.spreadsheetName.trim();
        if (runtimeConfig.sheetName !== sheetRuntime.sheetName) {
          runtimeConfig.sheetName = sheetRuntime.sheetName;
          if (!hasEnvGasUrl) saveConfigToDisk(runtimeConfig);
        }
      }

      store.sheetRevision = Number(data.revision) || (store.sheetRevision + 1);
      saveStoreToDisk(store);

      sheetRuntime.pendingPush = false;
      sheetRuntime.hasHydratedFromSheet = true;
      sheetRuntime.lastSyncAt = formatTimeId();
      sheetRuntime.lastSyncStatus = 'ok';
      sheetRuntime.lastSyncAction = 'push';
      sheetRuntime.lastSyncError = '';
      broadcastEvent('sheet_status', { sheet: buildPublicSheetStatus() });
      return 'pushed';
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      sheetRuntime.lastSyncStatus = 'error';
      sheetRuntime.lastSyncError = msg;
      console.warn('[GSHEETS PUSH ERROR]', msg);
      broadcastEvent('sheet_status', { sheet: buildPublicSheetStatus() });
      if (retryCount < 3) {
        scheduleRetryPush(5000, options.summary || 'retry_error');
      }
      return 'error';
    }
  });
}

function scheduleDebouncedPush(reason: string): void {
  if (!getActiveGasUrl()) return;
  sheetRuntime.pendingPush = true;
  if (pushDebounceTimer) clearTimeout(pushDebounceTimer);
  pushDebounceTimer = setTimeout(() => {
    pushDebounceTimer = null;
    void pushToSheetInternal({ force: sheetRuntime.hasHydratedFromSheet, summary: reason, retryCount: 0 });
  }, 500);
}

function scheduleRetryPush(delayMs: number, reason: string): void {
  if (!getActiveGasUrl()) return;
  if (pushRetryTimer) clearTimeout(pushRetryTimer);
  pushRetryTimer = setTimeout(() => {
    pushRetryTimer = null;
    if (sheetRuntime.pendingPush) {
      void pushToSheetInternal({ force: false, summary: reason, retryCount: 1 });
    }
  }, delayMs);
}

let pollTimer: ReturnType<typeof setInterval> | null = null;
function startSheetPolling(): void {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  const gasUrl = getActiveGasUrl();
  if (!gasUrl) return;
  const intervalMs = Math.max(8000, (runtimeConfig.pollSec || 12) * 1000);
  pollTimer = setInterval(() => {
    if (!sheetRuntime.pendingPush && !pollPullInFlight && activeSheetOpCount === 0) {
      void pullFromSheetInternal({ onlyIfNewer: true, reason: 'sheet_poll' });
    }
  }, intervalMs);
}

async function bootstrapServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, revision: store.revision, sheet: buildPublicSheetStatus() });
  });

  // Return latest V2 Google Apps Script Code.gs
  app.get('/api/db/code-gs', (_req: Request, res: Response) => {
    try {
      const code = fs.readFileSync(CODE_GS_FILE, 'utf-8');
      res.type('text/plain; charset=utf-8').send(code);
    } catch {
      res.status(404).type('text/plain; charset=utf-8').send('// File Code.gs tidak ditemukan.');
    }
  });

  // Lightweight sync status
  app.get('/api/db/status', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      revision: store.revision,
      updatedAt: store.updatedAt,
      clientId: store.clientId,
      sheet: buildPublicSheetStatus(),
    });
  });

  // Canonical state read (hydrates from Google Sheets if needed)
  app.get('/api/db/state', async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === '1';
    const gasUrl = getActiveGasUrl();
    const staleMs = Date.now() - sheetRuntime.lastPullCheckMs;

    if (gasUrl && !sheetRuntime.pendingPush && (forceRefresh || !sheetRuntime.hasHydratedFromSheet || staleMs > 10000)) {
      await pullFromSheetInternal({
        onlyIfNewer: !forceRefresh && sheetRuntime.hasHydratedFromSheet,
        reason: forceRefresh ? 'manual_refresh' : 'auto_hydrate',
      });
    }

    res.set('Cache-Control', 'no-store');
    res.json({
      ok: true,
      revision: store.revision,
      sheetRevision: store.sheetRevision,
      updatedAt: store.updatedAt,
      clientId: store.clientId,
      lastReason: store.lastReason,
      snapshot: store.snapshot,
      sheet: buildPublicSheetStatus(),
    });
  });

  // Canonical state save (immediately broadcasts to all browsers + pushes to Google Sheets)
  app.post('/api/db/save', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || !body.snapshot || typeof body.snapshot !== 'object') {
      res.status(400).json({ ok: false, error: 'Snapshot data tidak valid.' });
      return;
    }

    const clientId = typeof body.clientId === 'string' && body.clientId.trim()
      ? body.clientId.trim().slice(0, 64)
      : 'browser';
    const reason = typeof body.reason === 'string' && body.reason.trim()
      ? body.reason.trim().slice(0, 64)
      : 'update';
    const nextSnapshot = normalizeSnapshot(body.snapshot);
    const allowEmpty = Boolean(body.allowEmpty);
    const gasConfigured = Boolean(getActiveGasUrl());
    if (
      gasConfigured &&
      !allowEmpty &&
      !snapshotHasAnyData(nextSnapshot) &&
      (snapshotHasAnyData(store.snapshot) || !sheetRuntime.hasHydratedFromSheet)
    ) {
      res.status(409).json({
        ok: false,
        conflict: true,
        error: 'Mencegah timpa data kosong ke Google Sheets. Muat ulang data terlebih dahulu.',
        sheet: buildPublicSheetStatus(),
      });
      return;
    }
    const nowIso = new Date().toISOString();

    store = {
      revision: store.revision + 1,
      sheetRevision: store.sheetRevision,
      updatedAt: nowIso,
      clientId,
      lastReason: reason,
      snapshot: nextSnapshot,
    };
    saveStoreToDisk(store);

    // Immediately notify all other connected browsers in real time
    broadcastDbState(reason);

    // Immediately queue write to Google Sheets (if configured)
    scheduleDebouncedPush(reason);

    res.json({
      ok: true,
      revision: store.revision,
      sheetRevision: store.sheetRevision,
      updatedAt: store.updatedAt,
      clientId: store.clientId,
      sheet: buildPublicSheetStatus(),
    });
  });

  // Real-time Server-Sent Events stream across all open browsers
  app.get('/api/db/events', (req: Request, res: Response) => {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ revision: store.revision, sheet: buildPublicSheetStatus() })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // One-time Google Sheets Web App configuration (shared across ALL browsers)
  app.post('/api/db/config', async (req: Request, res: Response) => {
    if (hasEnvGasUrl) {
      res.status(400).json({
        ok: false,
        error: 'URL Google Sheets dikunci oleh environment variable server (GSHEETS_WEBAPP_URL).',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawUrl = String(body?.gasUrl || '').trim();
    const pollSec = Math.max(5, Math.min(120, Number(body?.pollSec) || 12));

    if (!isValidGasUrl(rawUrl)) {
      res.status(400).json({
        ok: false,
        error: 'URL harus berupa Web App Google Apps Script resmi (https://script.google.com/macros/s/.../exec).',
      });
      return;
    }

    try {
      const sep = rawUrl.includes('?') ? '&' : '?';
      const pingData = await fetchJsonWithTimeout(`${rawUrl}${sep}action=ping&t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
      }, 15000);

      if (!pingData.ok) {
        throw new Error(String(pingData.error || 'Respons Apps Script tidak valid.'));
      }

      runtimeConfig = {
        gasUrl: rawUrl,
        sheetName: typeof pingData.spreadsheetName === 'string' && pingData.spreadsheetName.trim()
          ? pingData.spreadsheetName.trim()
          : 'Google Sheets',
        pollSec,
      };
      saveConfigToDisk(runtimeConfig);

      sheetRuntime.sheetName = runtimeConfig.sheetName;
      sheetRuntime.lastSyncStatus = 'syncing';
      sheetRuntime.lastSyncError = '';
      sheetRuntime.hasHydratedFromSheet = false;

      // Pull existing data from Spreadsheet first; if Spreadsheet is empty & server has data, push it!
      const pullRes = await pullFromSheetInternal({ onlyIfNewer: false, reason: 'config_connect' });
      let finalAction = pullRes;
      if (pullRes === 'empty' && snapshotHasAnyData(store.snapshot)) {
        await pushToSheetInternal({ force: true, summary: 'initial_upload' });
        finalAction = 'updated';
      } else if (pullRes === 'empty') {
        await pushToSheetInternal({ force: true, summary: 'initial_setup' });
      }

      startSheetPolling();
      broadcastDbState('config_updated');

      res.json({
        ok: true,
        action: finalAction,
        revision: store.revision,
        sheetRevision: store.sheetRevision,
        updatedAt: store.updatedAt,
        snapshot: store.snapshot,
        sheet: buildPublicSheetStatus(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(502).json({
        ok: false,
        error: `Gagal terhubung ke Apps Script: ${msg}. Pastikan Deploy → Web app diset "Anyone" (Siapa saja).`,
      });
    }
  });

  // Explicit bi-directional sync trigger
  app.post('/api/db/sync-now', async (req: Request, res: Response) => {
    const gasUrl = getActiveGasUrl();
    if (!gasUrl) {
      res.status(400).json({ ok: false, error: 'Google Sheets belum dikonfigurasi di server.' });
      return;
    }
    const mode = String((req.body as Record<string, unknown> | undefined)?.mode || 'pull').toLowerCase();
    if (mode === 'push') {
      const pushResult = await pushToSheetInternal({ force: true, summary: 'manual_push' });
      if (pushResult === 'error') {
        res.status(502).json({ ok: false, error: sheetRuntime.lastSyncError || 'Gagal mengirim ke Spreadsheet.' });
        return;
      }
      res.json({ ok: true, mode: 'push', result: pushResult, revision: store.revision, sheet: buildPublicSheetStatus() });
      return;
    }

    const pullResult = await pullFromSheetInternal({ onlyIfNewer: false, reason: 'manual_pull' });
    if (pullResult === 'error') {
      res.status(502).json({ ok: false, error: sheetRuntime.lastSyncError || 'Gagal menarik dari Spreadsheet.' });
      return;
    }
    res.json({
      ok: true,
      mode: 'pull',
      result: pullResult,
      revision: store.revision,
      snapshot: store.snapshot,
      sheet: buildPublicSheetStatus(),
    });
  });

  // Disconnect runtime config (ignored if locked via env var)
  app.post('/api/db/disconnect', (_req: Request, res: Response) => {
    if (hasEnvGasUrl) {
      res.status(400).json({
        ok: false,
        error: 'Koneksi dikunci melalui environment variable GSHEETS_WEBAPP_URL.',
      });
      return;
    }
    if (pushDebounceTimer) { clearTimeout(pushDebounceTimer); pushDebounceTimer = null; }
    if (pushRetryTimer) { clearTimeout(pushRetryTimer); pushRetryTimer = null; }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }

    runtimeConfig = { gasUrl: '', sheetName: '', pollSec: 12 };
    saveConfigToDisk(runtimeConfig);
    sheetRuntime.sheetName = '';
    sheetRuntime.lastSyncAt = '';
    sheetRuntime.lastSyncStatus = 'unconfigured';
    sheetRuntime.lastSyncAction = '';
    sheetRuntime.lastSyncError = '';
    sheetRuntime.pendingPush = false;
    sheetRuntime.hasHydratedFromSheet = false;

    broadcastEvent('sheet_status', { sheet: buildPublicSheetStatus() });
    res.json({ ok: true, sheet: buildPublicSheetStatus() });
  });

  // Initial sync from Google Sheets on boot (non-blocking)
  if (getActiveGasUrl()) {
    void pullFromSheetInternal({ onlyIfNewer: false, reason: 'server_boot' });
    startSheetPolling();
  }

  // Explicit favicon routes so dev & prod always serve crisp icons with zero 404
  const publicDir = path.resolve(__dirname, 'public');
  const distDir = path.resolve(__dirname, 'dist');
  const faviconFiles: Record<string, string> = {
    '/favicon.ico': 'image/x-icon',
    '/favicon-16x16.png': 'image/png',
    '/favicon-32x32.png': 'image/png',
    '/favicon-192x192.png': 'image/png',
    '/apple-touch-icon.png': 'image/png',
  };
  for (const [routePath, mime] of Object.entries(faviconFiles)) {
    app.get(routePath, (_req: Request, res: Response) => {
      const fileName = routePath.slice(1);
      const candidates = [path.join(publicDir, fileName), path.join(distDir, fileName)];
      const found = candidates.find((p) => fs.existsSync(p));
      if (!found) {
        res.status(404).end();
        return;
      }
      res.set('Content-Type', mime);
      res.set('Cache-Control', 'public, max-age=86400');
      res.sendFile(found);
    });
  }

  // Mount Vite middleware in dev, or static dist/ in prod
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SURABAYA48 Portal server running on http://0.0.0.0:${PORT}`);
  });
}

void bootstrapServer();
