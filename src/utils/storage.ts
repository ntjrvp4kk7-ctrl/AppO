import { DailyWorkLog, UserAccount, UnitWork, UnitPhoto } from '../types/worklog';
import { getTodayISODate, calculateHours, getWeekRange, formatDisplayDate, formatTime12h } from './dateUtils';
import { RECOVERED_UNIT_1324_LOG, TBRRABBITBIZ_WEEK_LOGS } from './recoveredData';
import { idbGet, idbSet } from './indexedDb';

const STORAGE_KEY_LOGS = 'paint_patch_worklog_v3';
const STORAGE_KEY_AUTH = 'paint_patch_auth_v3';
const STORAGE_KEY_BACKUPS = 'paint_patch_snapshots_v1';

export const DEFAULT_USER: UserAccount = {
  id: 'user-default',
  email: 'tbrrabbitbiz@gmail.com',
  workerName: 'Coleby Braddy',
  bossName: 'Jermaine',
  bossEmail: 'tbrrabbitbiz@gmail.com',
};

export interface WorkLogSnapshot {
  id: string;
  timestamp: number;
  label: string;
  unitCount: number;
  totalHours: number;
  logs: DailyWorkLog[];
}

export function getStoredAuth(): { token: string | null; user: UserAccount } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AUTH);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.user) {
        return {
          token: parsed.token || null,
          user: {
            ...DEFAULT_USER,
            ...parsed.user,
            workerName: parsed.user.workerName || 'Coleby Braddy',
            bossName: parsed.user.bossName || 'Jermaine',
            bossEmail: parsed.user.bossEmail || 'tbrrabbitbiz@gmail.com',
          },
        };
      }
    }
  } catch (e) {
    console.error('Failed reading auth state', e);
  }
  return { token: null, user: DEFAULT_USER };
}

export function saveStoredAuth(token: string | null, user: UserAccount): void {
  try {
    localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({ token, user }));
  } catch (e) {
    console.error('Failed saving auth state', e);
  }
}

export function clearStoredAuth(): void {
  localStorage.removeItem(STORAGE_KEY_AUTH);
}

export async function deleteAccountAndResetData(token: string | null): Promise<void> {
  if (token) {
    try {
      await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (err) {
      console.warn('Server delete account error:', err);
    }
  }

  // Clear all local storage keys
  try {
    localStorage.removeItem(STORAGE_KEY_AUTH);
    localStorage.removeItem(STORAGE_KEY_LOGS);
    localStorage.removeItem(STORAGE_KEY_BACKUPS);
    localStorage.removeItem('has_seen_fieldlog_tutorial');
  } catch (e) {
    console.warn('Error clearing localStorage during account deletion', e);
  }

  // Clear IndexedDB
  try {
    await idbSet(STORAGE_KEY_LOGS, []);
    await idbSet('snapshots', []);
  } catch (e) {
    console.warn('Error clearing IndexedDB during account deletion', e);
  }
}

/**
 * Helper to determine if a daily log represents a non-working day
 */
export function isDayOffLog(log?: DailyWorkLog | null): boolean {
  if (!log) return true;
  if (log.didNotWork) return true;
  const totalHrs = Number(log.time?.totalHours) || 0;
  const unitCount = Array.isArray(log.units) ? log.units.length : 0;
  return totalHrs === 0 && unitCount === 0;
}

/**
 * Defensive sanitizer so malformed/older stored logs never crash React rendering
 */
export function sanitizeLog(raw: any): DailyWorkLog | null {
  if (!raw || typeof raw !== 'object' || typeof raw.date !== 'string' || !raw.date.trim()) {
    return null;
  }

  const didNotWork = Boolean(raw.didNotWork);
  const rawTime = raw.time && typeof raw.time === 'object' ? raw.time : {};
  const startTime = typeof rawTime.startTime === 'string' ? rawTime.startTime : didNotWork ? '' : '07:30';
  const endTime = typeof rawTime.endTime === 'string' ? rawTime.endTime : didNotWork ? '' : '16:00';
  const lunchDeductionMinutes = Number.isFinite(Number(rawTime.lunchDeductionMinutes))
    ? Number(rawTime.lunchDeductionMinutes)
    : didNotWork
    ? 0
    : 30;
  const totalHours = didNotWork
    ? 0
    : Number.isFinite(Number(rawTime.totalHours))
    ? Number(rawTime.totalHours)
    : calculateHours(startTime, endTime, lunchDeductionMinutes).totalHours;
  const overtimeHours = didNotWork
    ? 0
    : Number.isFinite(Number(rawTime.overtimeHours))
    ? Number(rawTime.overtimeHours)
    : Math.max(0, Math.round((totalHours - 8) * 100) / 100);

  const safeUnits: UnitWork[] = didNotWork
    ? []
    : Array.isArray(raw.units)
    ? raw.units
        .filter((u: any) => u && typeof u === 'object')
        .map((u: any, idx: number) => {
          const safePhotos: UnitPhoto[] = Array.isArray(u.photos)
            ? u.photos
                .filter((p: any) => p && typeof p === 'object' && typeof p.dataUrl === 'string')
                .map((p: any, pIdx: number) => ({
                  id: typeof p.id === 'string' && p.id ? p.id : `photo-${idx}-${pIdx}`,
                  dataUrl: p.dataUrl,
                  type: p.type === 'after' ? 'after' : 'before',
                  timestamp: typeof p.timestamp === 'string' ? p.timestamp : new Date().toISOString(),
                  caption: typeof p.caption === 'string' ? p.caption : undefined,
                }))
            : [];
          const hasPhotos = safePhotos.length > 0;
          const validAnalysis =
            hasPhotos &&
            u.photoAnalysis &&
            typeof u.photoAnalysis === 'object' &&
            typeof u.photoAnalysis.description === 'string'
              ? {
                  description: u.photoAnalysis.description,
                  damages: Array.isArray(u.photoAnalysis.damages)
                    ? u.photoAnalysis.damages
                        .filter((d: any) => d && typeof d === 'object')
                        .map((d: any) => ({
                          item: String(d.item || ''),
                          estimatedSize: String(d.estimatedSize || ''),
                          repairStep: String(d.repairStep || ''),
                        }))
                    : [],
                  photoCount: Number(u.photoAnalysis.photoCount) || safePhotos.length,
                  analyzedAt:
                    typeof u.photoAnalysis.analyzedAt === 'string'
                      ? u.photoAnalysis.analyzedAt
                      : new Date().toISOString(),
                }
              : undefined;

          return {
            id: typeof u.id === 'string' && u.id ? u.id : `unit-${raw.date}-${idx}`,
            unitNumber: typeof u.unitNumber === 'string' ? u.unitNumber : String(u.unitNumber || ''),
            paintColor: typeof u.paintColor === 'string' ? u.paintColor : '',
            notes: typeof u.notes === 'string' ? u.notes : '',
            photos: safePhotos,
            isCompleted: Boolean(u.isCompleted),
            startTime: typeof u.startTime === 'string' ? u.startTime : undefined,
            endTime: typeof u.endTime === 'string' ? u.endTime : undefined,
            timerRunning: Boolean(u.timerRunning),
            timerStartedAt: typeof u.timerStartedAt === 'number' ? u.timerStartedAt : undefined,
            photoAnalysis: validAnalysis,
            autoPresetNotes: hasPhotos && typeof u.autoPresetNotes === 'string' ? u.autoPresetNotes : undefined,
          };
        })
    : [];

  const status: DailyWorkLog['status'] =
    raw.status === 'Approved' || raw.status === 'Submitted' || raw.status === 'Draft'
      ? raw.status
      : 'Draft';

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `log-${raw.date}`,
    date: raw.date.slice(0, 10),
    time: {
      startTime,
      endTime,
      lunchDeductionMinutes,
      totalHours,
      overtimeHours,
    },
    units: safeUnits,
    status,
    didNotWork: didNotWork || undefined,
    supervisorSignature:
      raw.supervisorSignature && typeof raw.supervisorSignature === 'object'
        ? {
            signedBy: String(raw.supervisorSignature.signedBy || ''),
            signedAt: String(raw.supervisorSignature.signedAt || new Date().toISOString()),
          }
        : undefined,
  };
}

export function normalizeISODate(dateStr: string): string {
  if (!dateStr || typeof dateStr !== 'string') return '';
  return dateStr.trim().slice(0, 10);
}

export function sanitizeLogs(rawLogs: unknown): DailyWorkLog[] {
  if (!Array.isArray(rawLogs)) return [];
  const byDate = new Map<string, DailyWorkLog>();
  for (const item of rawLogs) {
    const clean = sanitizeLog(item);
    if (clean) {
      const dateKey = normalizeISODate(clean.date);
      if (dateKey) {
        byDate.set(dateKey, { ...clean, date: dateKey });
      }
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Check if logs contain the unwanted dummy demo units (Unit 304, Unit 306, etc.)
 */
export function isDemoData(logs: DailyWorkLog[]): boolean {
  if (!Array.isArray(logs) || logs.length === 0) return false;
  return logs.some((l) =>
    Array.isArray(l?.units) &&
    l.units.some(
      (u) =>
        u &&
        (u.unitNumber === 'Unit 304' ||
          u.unitNumber === 'Unit 306' ||
          u.unitNumber === 'Unit 212' ||
          u.unitNumber === 'Unit 108' ||
          (typeof u.notes === 'string' && u.notes.includes('20min hot mud, sanded, rolled paint')) ||
          (typeof u.notes === 'string' && u.notes.includes('Touched up scuffs in hallway')))
    )
  );
}

/**
 * Automatic rolling snapshots so user work is never lost again
 */
export function getSavedSnapshots(): WorkLogSnapshot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BACKUPS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn('Could not read snapshots', e);
  }
  return [];
}

function stripHeavyDataForSnapshot(logs: DailyWorkLog[]): DailyWorkLog[] {
  return logs.map((l) => ({
    ...l,
    units: l.units.map((u) => ({
      ...u,
      photos: u.photos.map((p) => ({
        id: p.id,
        type: p.type,
        timestamp: p.timestamp,
        caption: p.caption,
        dataUrl: p.dataUrl ? p.dataUrl.slice(0, 80) + '...[thumbnail]' : '',
      })),
    })),
  }));
}

export function saveSnapshot(logs: DailyWorkLog[], label: string): void {
  try {
    if (!Array.isArray(logs) || logs.length === 0) return;
    const currentSnapshots = getSavedSnapshots();
    const totalHours = logs.reduce((acc, l) => acc + (l.time?.totalHours || 0), 0);
    const unitCount = logs.reduce((acc, l) => acc + (l.units?.length || 0), 0);

    const lightweightLogs = stripHeavyDataForSnapshot(logs);
    const newSnapshot: WorkLogSnapshot = {
      id: `snap-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      label,
      unitCount,
      totalHours,
      logs: lightweightLogs,
    };

    // Store up to 5 lightweight snapshots in localStorage without consuming quota
    const updated = [newSnapshot, ...currentSnapshots].slice(0, 5);
    localStorage.setItem(STORAGE_KEY_BACKUPS, JSON.stringify(updated));
    idbSet('snapshots', [newSnapshot, ...currentSnapshots].slice(0, 20)).catch(() => {});
  } catch (e) {
    console.warn('Snapshot creation skipped', e);
  }
}

/**
 * Check older localStorage keys to recover previous work
 */
export function scanAndRecoverLegacyData(): DailyWorkLog[] | null {
  const legacyKeys = [
    'paint_patch_worklog_v2',
    'paint_patch_worklog_v1',
    'paint_patch_worklog',
    'paint_patch_logs',
    'fieldlog_logs',
    'worklogs',
  ];

  for (const k of legacyKeys) {
    try {
      const raw = localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0 && !isDemoData(parsed)) {
          return parsed;
        }
      }
    } catch {
      // Continue search
    }
  }
  return null;
}

export function syncTBRRabbitBizWeek(currentLogs: DailyWorkLog[]): DailyWorkLog[] {
  const safeCurrent = sanitizeLogs(currentLogs);
  const updated = [...safeCurrent];
  for (const tbrLog of TBRRABBITBIZ_WEEK_LOGS) {
    const idx = updated.findIndex((l) => l.date === tbrLog.date);
    if (idx >= 0) {
      if (updated[idx].didNotWork) {
        continue;
      }
      if (tbrLog.date === '2026-10-26') {
        const existingUnits = Array.isArray(updated[idx].units) ? [...updated[idx].units] : [];
        const unit1324Idx = existingUnits.findIndex(
          (u) => typeof u?.unitNumber === 'string' && u.unitNumber.includes('1324')
        );
        if (unit1324Idx >= 0) {
          const existingUnit = existingUnits[unit1324Idx];
          existingUnits[unit1324Idx] = {
            ...existingUnit,
            unitNumber: '1324 2 Bedroom / Olympus',
            notes:
              !existingUnit.notes || !existingUnit.notes.includes('Olympus')
                ? '1324 2 Bedroom / Olympus. ' +
                  (existingUnit.notes ||
                    'Found small holes/drywall damage, patched with mud, sanded smooth, rolled paint, cleaned floors.')
                : existingUnit.notes,
          };
          updated[idx] = { ...updated[idx], units: existingUnits };
        } else {
          updated[idx] = { ...updated[idx], units: [...tbrLog.units, ...existingUnits] };
        }
      } else {
        if (!updated[idx].units || updated[idx].units.length === 0) {
          updated[idx] = tbrLog;
        }
      }
    } else {
      updated.push(tbrLog);
    }
  }

  updated.sort((a, b) => a.date.localeCompare(b.date));
  return updated;
}

export function getStoredLogs(): DailyWorkLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LOGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const sanitized = sanitizeLogs(parsed);
        if (isDemoData(sanitized)) {
          console.warn('Detected unwanted demo data; replacing with TBRRABBITBIZ week.');
          saveStoredLogs(TBRRABBITBIZ_WEEK_LOGS, 'Automatic recovery of TBRRABBITBIZ week');
          return sanitizeLogs(TBRRABBITBIZ_WEEK_LOGS);
        }
        return sanitized;
      }
    }
  } catch (e) {
    console.error('Failed reading logs from localStorage', e);
  }

  // Check legacy keys only when current key does not exist at all
  const legacy = scanAndRecoverLegacyData();
  if (legacy && legacy.length > 0) {
    const synced = syncTBRRabbitBizWeek(sanitizeLogs(legacy));
    saveStoredLogs(synced, 'Recovered from previous version and synced');
    return synced;
  }

  // Initial first-run seed when localStorage has no logs key yet
  const initial = sanitizeLogs(TBRRABBITBIZ_WEEK_LOGS);
  saveStoredLogs(initial, 'Restored initial TBRRABBITBIZ work week');
  return initial;
}

export function saveStoredLogs(logs: DailyWorkLog[], reason = 'Save'): void {
  const cleanLogs = sanitizeLogs(logs);

  // 1. Asynchronously persist full data to IndexedDB (virtually unlimited quota)
  idbSet(STORAGE_KEY_LOGS, cleanLogs).catch(() => {});

  try {
    const existingRaw = localStorage.getItem(STORAGE_KEY_LOGS);
    if (existingRaw && (reason.startsWith('Backup before') || reason.includes('submit') || reason.includes('Restored'))) {
      try {
        const existing = JSON.parse(existingRaw);
        if (Array.isArray(existing) && existing.length > 0 && !isDemoData(existing)) {
          saveSnapshot(existing, reason);
        }
      } catch {
        // ignore
      }
    }
    localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(cleanLogs));
  } catch (e) {
    console.warn('localStorage quota exceeded; cleaning bloated backups and retrying...', e);
    try {
      localStorage.removeItem(STORAGE_KEY_BACKUPS);
      localStorage.removeItem('paint_patch_worklog_v2');
      localStorage.removeItem('paint_patch_worklog_v1');
      localStorage.removeItem('paint_patch_worklog');
      localStorage.removeItem('paint_patch_logs');
      localStorage.removeItem('fieldlog_logs');
      localStorage.removeItem('worklogs');

      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(cleanLogs));
    } catch (innerErr) {
      console.warn('Fallback to lightweight localStorage cache; full data safe in IndexedDB and memory', innerErr);
      try {
        const trimmed = cleanLogs.map((log) => ({
          ...log,
          units: log.units.map((u) => ({
            ...u,
            photos: u.photos.slice(0, 3),
          })),
        }));
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(trimmed));
      } catch {
        // Handled: IndexedDB and active state maintain full data
      }
    }
  }
}

export async function getStoredLogsAsync(): Promise<DailyWorkLog[]> {
  try {
    const idbLogs = await idbGet<DailyWorkLog[]>(STORAGE_KEY_LOGS);
    if (Array.isArray(idbLogs)) {
      const sanitized = sanitizeLogs(idbLogs);
      if (sanitized.length > 0 && !isDemoData(sanitized)) {
        return sanitized;
      }
    }
  } catch (err) {
    console.warn('IndexedDB read fallback to localStorage', err);
  }
  return getStoredLogs();
}

/**
 * Restore complete TBRRABBITBIZ work week (Monday - Friday) from user's schedule notes
 */
export function restoreTBRRabbitBizWeek(currentLogs: DailyWorkLog[]): DailyWorkLog[] {
  const mondayPhotos =
    currentLogs.find((l) => normalizeISODate(l.date) === '2026-10-26')?.units?.[0]?.photos ||
    RECOVERED_UNIT_1324_LOG.units[0].photos;

  const mondayWithPhotos: DailyWorkLog = {
    ...RECOVERED_UNIT_1324_LOG,
    units: [
      {
        ...RECOVERED_UNIT_1324_LOG.units[0],
        unitNumber: '1324 2 Bedroom / Olympus',
        notes: '1324 2 Bedroom / Olympus. Found small holes/drywall damage, patched with mud, sanded smooth, rolled paint, cleaned floors.',
        photos: mondayPhotos,
      },
    ],
  };

  const freshWeek: DailyWorkLog[] = [
    mondayWithPhotos,
    TBRRABBITBIZ_WEEK_LOGS[1],
    TBRRABBITBIZ_WEEK_LOGS[2],
    TBRRABBITBIZ_WEEK_LOGS[3],
    TBRRABBITBIZ_WEEK_LOGS[4],
  ];

  const otherDates = currentLogs.filter((l) => {
    const d = normalizeISODate(l.date);
    return d < '2026-10-26' || d > '2026-10-31';
  });
  const merged = sanitizeLogs([...freshWeek, ...otherDates]);

  saveStoredLogs(merged, 'Restored complete TBRRABBITBIZ work week');
  syncLogsToServer(merged);
  return merged;
}

/**
 * Restore user's real Unit 1324 log from Monday Oct 26 (backward-compatible)
 */
export function restoreUserUnit1324(currentLogs: DailyWorkLog[]): DailyWorkLog[] {
  return restoreTBRRabbitBizWeek(currentLogs);
}

/**
 * Rollback to a saved snapshot
 */
export function restoreFromSnapshot(snapshotId: string): DailyWorkLog[] | null {
  const snapshots = getSavedSnapshots();
  const target = snapshots.find((s) => s.id === snapshotId);
  if (target && Array.isArray(target.logs)) {
    const clean = sanitizeLogs(target.logs);
    saveStoredLogs(clean, `Restored snapshot: ${target.label}`);
    return clean;
  }
  return null;
}

export function getLogForDate(dateStr: string, logs: DailyWorkLog[]): DailyWorkLog {
  const targetDate = normalizeISODate(dateStr);
  const existing = logs.find((l) => normalizeISODate(l.date) === targetDate);
  if (existing) {
    return {
      ...existing,
      date: targetDate,
      time: { ...existing.time },
      units: Array.isArray(existing.units) ? existing.units.map((u) => ({ ...u, photos: Array.isArray(u.photos) ? [...u.photos] : [] })) : [],
    };
  }

  const hours = calculateHours('07:30', '16:00', 30);
  return {
    id: `log-${targetDate}`,
    date: targetDate,
    time: {
      startTime: '07:30',
      endTime: '16:00',
      lunchDeductionMinutes: 30,
      totalHours: hours.totalHours,
      overtimeHours: hours.overtimeHours,
    },
    status: 'Draft',
    units: [],
  };
}

export function saveOrUpdateLog(log: DailyWorkLog, logs: DailyWorkLog[]): DailyWorkLog[] {
  const targetDate = normalizeISODate(log.date);
  const normalizedLog: DailyWorkLog = {
    ...log,
    id: `log-${targetDate}`,
    date: targetDate,
    time: { ...log.time },
    units: log.didNotWork ? [] : Array.isArray(log.units) ? [...log.units] : [],
  };

  // Deduplicate by normalized date so no date ever has two conflicting records
  const withoutTarget = logs.filter((l) => normalizeISODate(l.date) !== targetDate);
  const updated = sanitizeLogs([...withoutTarget, normalizedLog]);

  saveStoredLogs(updated, `Updated log for ${targetDate}`);
  syncLogsToServer(updated);
  return updated;
}

let pendingSyncTimer: ReturnType<typeof setTimeout> | null = null;
let latestSyncPayload: DailyWorkLog[] | null = null;

export async function syncLogsToServer(logs: DailyWorkLog[]): Promise<boolean> {
  const { token } = getStoredAuth();
  if (!token) return false;

  // Coalesce rapid multi-day edits so older requests never overwrite newer ones on the server
  latestSyncPayload = logs;
  if (pendingSyncTimer) {
    clearTimeout(pendingSyncTimer);
  }

  return new Promise((resolve) => {
    pendingSyncTimer = setTimeout(async () => {
      const payload = latestSyncPayload;
      pendingSyncTimer = null;
      if (!payload) {
        resolve(false);
        return;
      }
      try {
        const res = await fetch('/api/worklogs', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ logs: payload }),
        });
        resolve(res.ok);
      } catch (err) {
        console.warn('Network sync to server deferred', err);
        resolve(false);
      }
    }, 250);
  });
}

export async function fetchLogsFromServer(): Promise<DailyWorkLog[] | null> {
  const { token } = getStoredAuth();
  if (!token) return null;

  try {
    const res = await fetch('/api/worklogs', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.ok) {
      const data = await res.json();
      const sanitized = sanitizeLogs(data.logs);
      if (sanitized.length > 0 && !isDemoData(sanitized)) {
        saveStoredLogs(sanitized, 'Fetched from server account');
        return sanitized;
      }
    }
  } catch (err) {
    console.warn('Could not fetch logs from server', err);
  }
  return null;
}

export function generateBossEmailContent(
  dates: string[],
  logs: DailyWorkLog[],
  profile: UserAccount
): { subject: string; body: string; mailtoUrl: string } {
  const weekStart = formatDisplayDate(dates[0]);
  const weekEnd = formatDisplayDate(dates[6]);

  const subject = `Weekly Work & Units: ${profile.workerName} (${dates[0]} - ${dates[6]})`;

  let totalHours = 0;
  let totalOt = 0;
  const unitSummaries: string[] = [];

  const dailyLines = dates.map((dateStr) => {
    const log = logs.find((l) => normalizeISODate(l.date) === dateStr);
    const day = new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'numeric',
      day: 'numeric',
    });
    if (log && !isDayOffLog(log)) {
      totalHours += log.time.totalHours || 0;
      totalOt += log.time.overtimeHours || 0;

      (log.units || []).forEach((u) => {
        const photos = Array.isArray(u.photos) ? u.photos : [];
        const beforeCount = photos.filter((p) => p.type === 'before').length;
        const afterCount = photos.filter((p) => p.type === 'after').length;
        const unitTimeStr = u.startTime
          ? ` (Arrived: ${formatTime12h(u.startTime)} – Left: ${formatTime12h(u.endTime)})`
          : '';
        unitSummaries.push(
          `• [${dateStr}] ${u.unitNumber}${unitTimeStr}: ${u.paintColor || 'Standard'} | ${(u.notes || '').trim() || 'No description.'} (${beforeCount} before pics, ${afterCount} after pics)`
        );
      });

      return `${day}: ${formatTime12h(log.time.startTime)} - ${formatTime12h(log.time.endTime)} (${(log.time.totalHours || 0).toFixed(1)} hrs) • ${u_count((log.units || []).length)}`;
    }
    return log?.didNotWork ? `${day}: Did Not Work (0.0 hrs)` : `${day}: Off`;
  });

  function u_count(count: number) {
    return `${count} unit${count === 1 ? '' : 's'}`;
  }

  const body = `Hi ${profile.bossName},

Here is my work log and units completed for the week of ${weekStart} to ${weekEnd}.

===================================
WEEKLY HOURS
===================================
Total Hours: ${totalHours.toFixed(1)} hrs (${(totalHours - totalOt).toFixed(1)} reg / ${totalOt.toFixed(1)} OT)

HOURS BY DAY:
${dailyLines.join('\n')}

UNITS COMPLETED (PATCHED & PAINTED):
-----------------------------------
${unitSummaries.length > 0 ? unitSummaries.join('\n') : 'No units recorded this week.'}

All before and after damage photos have been documented in the app.

Thanks,
${profile.workerName}`;

  const mailtoUrl = `mailto:${encodeURIComponent(profile.bossEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return { subject, body, mailtoUrl };
}
