import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Clock,
  Paintbrush,
  FileText,
  ChevronLeft,
  ChevronRight,
  Settings as SettingsIcon,
  Plus,
  LogIn,
  Check,
  History,
  ShieldCheck,
  Copy,
  HelpCircle,
  BookOpen,
  CalendarOff,
  LayoutGrid,
  ScanSearch,
  Sun,
  Moon,
} from 'lucide-react';

import { DailyWorkLog, UserAccount, UnitPhoto, UnitWork, TimeSection } from './types/worklog';
import {
  getStoredLogs,
  getStoredLogsAsync,
  saveStoredLogs,
  syncLogsToServer,
  getLogForDate,
  saveOrUpdateLog,
  normalizeISODate,
  getStoredAuth,
  saveStoredAuth,
  clearStoredAuth,
  fetchLogsFromServer,
  restoreUserUnit1324,
  restoreTBRRabbitBizWeek,
  isDemoData,
  deleteAccountAndResetData,
  DEFAULT_USER,
} from './utils/storage';
import { formatDisplayDate, formatShortDate, getTodayISODate, getWeekRange, calculateHours } from './utils/dateUtils';
import {
  APP_THEMES,
  APP_LAYOUTS,
  AppThemeId,
  AppLayoutId,
  getStoredTheme,
  applyThemeToDocument,
  getStoredLayout,
  saveStoredLayout,
  getAutoDescribePhotos,
  saveAutoDescribePhotos,
} from './utils/theme';

import { TimeSectionEditor } from './components/TimeSectionEditor';
import { UnitWorkCard } from './components/UnitWorkCard';
import { WeeklyReportTab } from './components/WeeklyReportTab';
import { WeeklyPrintView } from './components/WeeklyPrintView';
import { PhotoViewerModal } from './components/PhotoViewerModal';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { TutorialModal } from './components/TutorialModal';
import { ThemePickerModal } from './components/ThemePickerModal';

type ActiveTab = 'today' | 'weekly' | 'settings';

export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [themeId, setThemeId] = useState<AppThemeId>(() => getStoredTheme());
  const [layoutId, setLayoutId] = useState<AppLayoutId>(() => getStoredLayout());
  const [autoDescribePhotos, setAutoDescribePhotos] = useState<boolean>(() => getAutoDescribePhotos());
  const [isLayoutPickerOpen, setIsLayoutPickerOpen] = useState(false);
  const [layoutPickerInitialTab, setLayoutPickerInitialTab] = useState<'layout' | 'color'>('layout');

  const [logs, setLogs] = useState<DailyWorkLog[]>(() => getStoredLogs());
  const [currentDate, setCurrentDate] = useState<string>(() => getTodayISODate());
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() => {
    return getWeekRange(getTodayISODate()).start;
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [sidebarMobilePanel, setSidebarMobilePanel] = useState<'units' | 'hours'>('units');

  // Track whether user has made local edits so async startup loads never overwrite their changes
  const hasLocalEditsRef = useRef(false);

  // Synchronously derive the active day's log from (currentDate, logs) — zero stale 1-frame bleed
  const activeLog = useMemo(
    () => getLogForDate(currentDate, logs),
    [currentDate, logs]
  );

  const [viewingPhoto, setViewingPhoto] = useState<{ photo: UnitPhoto; unitLabel?: string; date?: string } | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('has_seen_fieldlog_tutorial');
    } catch {
      return false;
    }
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    applyThemeToDocument(themeId);
  }, [themeId]);

  useEffect(() => {
    let cancelled = false;
    async function loadIndexedDb() {
      try {
        const idbLogs = await getStoredLogsAsync();
        if (!cancelled && !hasLocalEditsRef.current && idbLogs && idbLogs.length > 0) {
          setLogs(idbLogs);
        }
      } catch (err) {
        console.warn('Failed loading async logs from IndexedDB', err);
      }
    }
    loadIndexedDb();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function syncRemote() {
      if (auth.token) {
        const remoteLogs = await fetchLogsFromServer();
        if (!cancelled && !hasLocalEditsRef.current && remoteLogs) {
          setLogs(remoteLogs);
        }
      }
    }
    syncRemote();
    return () => {
      cancelled = true;
    };
  }, [auth.token]);

  useEffect(() => {
    if (isDemoData(logs)) {
      const restored = restoreUserUnit1324([]);
      setLogs(restored);
      setCurrentDate('2026-10-26');
      showToast('Restored Unit 1324 work & photos.');
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleSelectTheme = (nextTheme: AppThemeId) => {
    setThemeId(nextTheme);
    applyThemeToDocument(nextTheme);
    const chosen = APP_THEMES.find((t) => t.id === nextTheme);
    if (chosen) {
      showToast(`Color palette: ${chosen.name}`);
    }
  };

  const handleSelectLayout = (nextLayout: AppLayoutId) => {
    setLayoutId(nextLayout);
    saveStoredLayout(nextLayout);
    const chosen = APP_LAYOUTS.find((l) => l.id === nextLayout);
    if (chosen) {
      showToast(`Layout switched to ${chosen.name}`);
    }
  };

  const handleToggleAutoDescribePhotos = () => {
    setAutoDescribePhotos((prev) => {
      const next = !prev;
      saveAutoDescribePhotos(next);
      showToast(
        next
          ? 'Auto-describe uploaded photos enabled'
          : 'Auto-describe uploaded photos paused'
      );
      return next;
    });
  };

  const openLayoutPicker = (tab: 'layout' | 'color' = 'layout') => {
    setLayoutPickerInitialTab(tab);
    setIsLayoutPickerOpen(true);
  };

  // Safely switch days: blur active input first so iOS Safari cannot fire deferred onChange onto the newly selected day
  const selectDate = (nextDate: string) => {
    const normalized = normalizeISODate(nextDate);
    if (!normalized) return;
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setCurrentDate(normalized);
    setSelectedWeekStart(getWeekRange(normalized).start);
  };

  const handleShiftDay = (deltaDays: number) => {
    const [y, m, d] = currentDate.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + deltaDays);
    const yStr = date.getFullYear();
    const mStr = String(date.getMonth() + 1).padStart(2, '0');
    const dStr = String(date.getDate()).padStart(2, '0');
    selectDate(`${yStr}-${mStr}-${dStr}`);
  };

  // Strictly scoped per-date updater using functional state updates to guarantee zero cross-day bleed
  const updateLogForDate = (
    targetDate: string,
    updater: (existingLog: DailyWorkLog) => DailyWorkLog
  ) => {
    const normalizedDate = normalizeISODate(targetDate);
    if (!normalizedDate) return;
    hasLocalEditsRef.current = true;
    setLogs((prevLogs) => {
      const existing = getLogForDate(normalizedDate, prevLogs);
      const nextLog: DailyWorkLog = {
        ...updater(existing),
        id: `log-${normalizedDate}`,
        date: normalizedDate,
      };
      return saveOrUpdateLog(nextLog, prevLogs);
    });
  };

  const handleTimeChange = (targetDate: string, updatedTime: TimeSection) => {
    updateLogForDate(targetDate, (existing) => ({
      ...existing,
      didNotWork: false,
      time: { ...updatedTime },
    }));
  };

  const handleToggleDidNotWork = (targetDate: string) => {
    const normalizedTarget = normalizeISODate(targetDate);
    const dayLabel = formatShortDate(normalizedTarget);
    const currentForTarget = getLogForDate(normalizedTarget, logs);
    const nextDidNotWork = !currentForTarget.didNotWork;

    updateLogForDate(normalizedTarget, (existing) => {
      if (nextDidNotWork) {
        return {
          ...existing,
          didNotWork: true,
          units: [],
          status: 'Draft',
          time: {
            startTime: '',
            endTime: '',
            lunchDeductionMinutes: 0,
            totalHours: 0,
            overtimeHours: 0,
          },
        };
      }
      const defaultHours = calculateHours('07:30', '16:00', 30);
      return {
        ...existing,
        didNotWork: false,
        time: {
          startTime: '07:30',
          endTime: '16:00',
          lunchDeductionMinutes: 30,
          totalHours: defaultHours.totalHours,
          overtimeHours: defaultHours.overtimeHours,
        },
      };
    });
    showToast(
      nextDidNotWork
        ? `${dayLabel} marked as Did Not Work (0 hrs)`
        : `${dayLabel} switched back to working day`
    );
  };

  const handleAddUnit = (targetDate: string) => {
    const newUnit: UnitWork = {
      id: `unit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      unitNumber: '',
      paintColor: '',
      notes: '',
      photos: [],
      isCompleted: false,
    };
    updateLogForDate(targetDate, (existing) => ({
      ...existing,
      didNotWork: false,
      units: [newUnit, ...(existing.units || [])],
    }));
    showToast('New unit added');
  };

  const handleCopyFromYesterday = (targetDate: string) => {
    const normalizedTarget = normalizeISODate(targetDate);
    const [y, m, d] = normalizedTarget.split('-').map(Number);
    const prevDate = new Date(y, m - 1, d);
    prevDate.setDate(prevDate.getDate() - 1);
    const yesterdayIso = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(prevDate.getDate()).padStart(2, '0')}`;

    let sourceLog = logs.find(
      (l) => normalizeISODate(l.date) === yesterdayIso && !l.didNotWork && l.units && l.units.length > 0
    );
    if (!sourceLog) {
      const priorLogs = logs
        .filter((l) => normalizeISODate(l.date) < normalizedTarget && !l.didNotWork && l.units && l.units.length > 0)
        .sort((a, b) => b.date.localeCompare(a.date));
      if (priorLogs.length > 0) {
        sourceLog = priorLogs[0];
      }
    }

    if (!sourceLog || !sourceLog.units || sourceLog.units.length === 0) {
      showToast('No previous day units found to copy');
      return;
    }

    const clonedUnits: UnitWork[] = sourceLog.units.map((u, idx) => ({
      id: `unit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}-${idx}`,
      unitNumber: u.unitNumber,
      paintColor: u.paintColor || '',
      notes: u.notes || '',
      photos: [],
      isCompleted: false,
      startTime: undefined,
      endTime: undefined,
      timerRunning: false,
    }));

    updateLogForDate(normalizedTarget, (existing) => ({
      ...existing,
      didNotWork: false,
      units: [...clonedUnits, ...(existing.units || [])],
    }));

    const label = normalizeISODate(sourceLog.date) === yesterdayIso ? 'yesterday' : sourceLog.date;
    showToast(`Copied ${clonedUnits.length} unit${clonedUnits.length === 1 ? '' : 's'} from ${label}`);
  };

  const handleUpdateUnit = (targetDate: string, updatedUnit: UnitWork) => {
    updateLogForDate(targetDate, (existing) => {
      const existingUnits = existing.units || [];
      if (!existingUnits.some((u) => u.id === updatedUnit.id)) {
        // Ignore stale update if this unit does not belong to targetDate
        return existing;
      }
      return {
        ...existing,
        units: existingUnits.map((u) => (u.id === updatedUnit.id ? updatedUnit : u)),
      };
    });
  };

  const handleDeleteUnit = (targetDate: string, unitId: string) => {
    updateLogForDate(targetDate, (existing) => ({
      ...existing,
      units: (existing.units || []).filter((u) => u.id !== unitId),
    }));
    showToast('Unit removed');
  };

  const handleSubmitDay = (targetDate: string) => {
    updateLogForDate(targetDate, (existing) => ({
      ...existing,
      status: 'Submitted',
    }));
    showToast(`${formatShortDate(targetDate)} submitted for approval`);
  };

  const handleAuthSuccess = (token: string, user: UserAccount) => {
    hasLocalEditsRef.current = false;
    setAuth({ token, user });
    showToast(`Signed in as ${user.workerName}`);
  };

  const handleLogout = () => {
    clearStoredAuth();
    setAuth({ token: null, user: auth.user });
    showToast('Signed out');
  };

  const handleRestoreUnit1324 = () => {
    hasLocalEditsRef.current = true;
    const updated = restoreTBRRabbitBizWeek(logs);
    setLogs(updated);
    selectDate('2026-10-30');
    setActiveTab('today');
    showToast('Updated work week (Oct 26 – Oct 30)');
  };

  const handleRestoreSnapshotLogs = (restoredLogs: DailyWorkLog[]) => {
    hasLocalEditsRef.current = true;
    setLogs(restoredLogs);
    showToast('Restored from backup snapshot');
  };

  const handleClearAllData = () => {
    hasLocalEditsRef.current = true;
    saveStoredLogs([]);
    syncLogsToServer([]);
    setLogs([]);
    showToast('All logs cleared');
  };

  const handleDeletePhotoFromViewer = (photoId: string) => {
    const photoDate = viewingPhoto?.date || currentDate;
    updateLogForDate(photoDate, (existing) => ({
      ...existing,
      units: (existing.units || []).map((unit) => {
        const hasPhoto = unit.photos.some((p) => p.id === photoId);
        if (!hasPhoto) return unit;
        const remainingPhotos = unit.photos.filter((p) => p.id !== photoId);
        if (remainingPhotos.length === 0) {
          const notesMatchAuto =
            Boolean(unit.autoPresetNotes) &&
            (unit.notes || '').trim() === (unit.autoPresetNotes || '').trim();
          return {
            ...unit,
            photos: [],
            photoAnalysis: undefined,
            autoPresetNotes: undefined,
            notes: notesMatchAuto ? '' : unit.notes,
          };
        }
        return {
          ...unit,
          photos: remainingPhotos,
        };
      }),
    }));
    setViewingPhoto(null);
    showToast('Photo deleted');
  };

  const handleDeleteAccount = async () => {
    try {
      hasLocalEditsRef.current = true;
      await deleteAccountAndResetData(auth.token);
      setAuth({ token: null, user: DEFAULT_USER });
      setLogs([]);
      const today = getTodayISODate();
      selectDate(today);
      setIsSettingsOpen(false);
      showToast('Account and local data deleted');
    } catch (err) {
      console.error('Failed deleting account', err);
      showToast('Account reset');
    }
  };

  const currentWeekDays = React.useMemo(() => {
    const range = getWeekRange(currentDate);
    const [y, m, d] = range.start.split('-').map(Number);
    const days: {
      dateStr: string;
      dayAbbr: string;
      dayNum: number;
      isToday: boolean;
      hasData: boolean;
      isDayOff: boolean;
      hours: number;
      unitCount: number;
      status: DailyWorkLog['status'];
    }[] = [];
    const todayIso = getTodayISODate();

    for (let i = 0; i < 7; i++) {
      const dt = new Date(y, m - 1, d + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const log = logs.find((l) => normalizeISODate(l.date) === iso);
      const isDayOff = Boolean(log?.didNotWork);
      const hours = isDayOff ? 0 : Number(log?.time?.totalHours) || 0;
      const unitCount = isDayOff ? 0 : Array.isArray(log?.units) ? log.units.length : 0;
      const hasUnits = !isDayOff && (unitCount > 0 || hours > 0);

      days.push({
        dateStr: iso,
        dayAbbr: dayNames[dt.getDay()],
        dayNum: dt.getDate(),
        isToday: iso === todayIso,
        hasData: hasUnits,
        isDayOff,
        hours,
        unitCount,
        status: log?.status || 'Draft',
      });
    }
    return days;
  }, [currentDate, logs]);

  const isViewingToday = normalizeISODate(currentDate) === getTodayISODate();
  const selectedDayShort = formatShortDate(currentDate);
  const safeUnits = activeLog.didNotWork ? [] : activeLog.units || [];
  const totalPhotosToday = safeUnits.reduce((acc, u) => acc + (u.photos?.length || 0), 0);
  const beforePhotosToday = safeUnits.reduce(
    (acc, u) => acc + (u.photos?.filter((p) => p.type === 'before').length || 0),
    0
  );
  const afterPhotosToday = safeUnits.reduce(
    (acc, u) => acc + (u.photos?.filter((p) => p.type === 'after').length || 0),
    0
  );

  const activeLayoutMeta = APP_LAYOUTS.find((l) => l.id === layoutId) || APP_LAYOUTS[0];
  const isSidebarDesktopLayout = layoutId === 'sidebar';

  // Reusable Week Calendar Strip (used in Split, Focus, Compact, and on mobile for Sidebar)
  const weekCalendarStrip = (
    <section className="fl-card rounded-2xl p-3 sm:p-4">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={() => handleShiftDay(-7)}
          className="min-h-[40px] px-2.5 rounded-xl text-xs font-semibold text-fl-accent hover:bg-fl-accent-soft flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Prev Week</span>
        </button>

        <div className="text-sm font-bold text-fl-text tracking-tight text-center">
          {formatDisplayDate(currentDate)}
        </div>

        <button
          type="button"
          onClick={() => handleShiftDay(7)}
          className="min-h-[40px] px-2.5 rounded-xl text-xs font-semibold text-fl-accent hover:bg-fl-accent-soft flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Next Week</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {currentWeekDays.map((d) => {
          const isSelected = d.dateStr === currentDate;
          return (
            <button
              key={d.dateStr}
              type="button"
              onClick={() => selectDate(d.dateStr)}
              className={`min-h-[54px] flex flex-col items-center justify-center rounded-xl transition-all duration-150 cursor-pointer active:scale-[0.97] ${
                isSelected
                  ? 'bg-fl-accent text-fl-accent-fg shadow-sm'
                  : 'bg-fl-surface-2/70 text-fl-text-secondary hover:bg-fl-surface-hover'
              }`}
            >
              <span
                className={`text-[10px] font-semibold ${
                  isSelected ? 'opacity-85' : 'text-fl-muted'
                }`}
              >
                {d.dayAbbr}
              </span>
              <span className="text-[15px] font-bold font-mono-numbers leading-tight mt-0.5">
                {d.dayNum}
              </span>
              <span className="h-1.5 flex items-center mt-0.5">
                {d.hasData && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-fl-accent-fg' : 'bg-fl-success'
                    }`}
                  />
                )}
                {!d.hasData && d.isDayOff && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-fl-accent-fg/75' : 'bg-fl-warning'
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );

  // Reusable Day Header + Did Not Work Toggle
  const dayHeaderSection = (
    <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-1 border-b border-fl-border">
      <div className="space-y-1.5 pb-3 lg:pb-4">
        <div className="flex items-baseline gap-3 flex-wrap">
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-tight text-fl-text leading-none">
            {isViewingToday ? 'Today' : selectedDayShort}
          </h1>
          <span
            className={`text-xs font-semibold ${
              activeLog.didNotWork
                ? 'text-fl-warning'
                : activeLog.status === 'Submitted' || activeLog.status === 'Approved'
                ? 'text-fl-success'
                : 'text-fl-muted'
            }`}
          >
            {activeLog.didNotWork
              ? 'Off Duty'
              : activeLog.status === 'Approved'
              ? 'Approved'
              : activeLog.status === 'Submitted'
              ? 'Submitted'
              : 'In Progress'}
          </span>
        </div>

        {/* Clean Unboxed Metadata Line */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-fl-muted">
          <span>{auth.user.workerName}</span>
          <span aria-hidden="true">·</span>
          {activeLog.didNotWork ? (
            <span className="text-fl-warning font-medium">
              Day Off · 0 units · 0.0 hrs
            </span>
          ) : (
            <>
              <span className="font-mono-numbers text-fl-text-secondary font-medium">
                {(Number(activeLog.time?.totalHours) || 0).toFixed(1)} hrs
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {safeUnits.length} {safeUnits.length === 1 ? 'unit' : 'units'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {totalPhotosToday} {totalPhotosToday === 1 ? 'photo' : 'photos'} (
                <span className="text-fl-danger font-medium">{beforePhotosToday} before</span>
                {' / '}
                <span className="text-fl-success font-medium">{afterPhotosToday} after</span>)
              </span>
            </>
          )}
        </div>
      </div>

      {/* 'Did not work' Toggle Switch bound strictly to currentDate */}
      <div className="pb-4 lg:pb-4">
        <div
          role="switch"
          aria-checked={Boolean(activeLog.didNotWork)}
          tabIndex={0}
          onClick={() => handleToggleDidNotWork(currentDate)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleToggleDidNotWork(currentDate);
            }
          }}
          className={`min-h-[54px] flex items-center justify-between gap-4 px-4 py-2.5 rounded-2xl border cursor-pointer select-none transition-all duration-150 active:scale-[0.99] ${
            activeLog.didNotWork
              ? 'bg-fl-warning-soft border-fl-warning/50'
              : 'bg-fl-surface border-fl-border hover:border-fl-border-strong'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                activeLog.didNotWork
                  ? 'bg-fl-warning text-white'
                  : 'bg-fl-surface-2 text-fl-muted'
              }`}
            >
              <CalendarOff className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-bold text-fl-text block leading-tight">
                {isViewingToday ? 'Did not work today' : `Did not work (${selectedDayShort})`}
              </span>
              <span className="text-xs text-fl-muted block truncate mt-0.5">
                {activeLog.didNotWork
                  ? '0.0 hrs & 0 units logged for this day'
                  : 'Clears units & sets hours to 0 for this day only'}
              </span>
            </div>
          </div>

          <div
            className={`w-[50px] h-[30px] rounded-full p-[3px] transition-colors relative shrink-0 ${
              activeLog.didNotWork ? 'bg-fl-warning' : 'bg-fl-border-strong'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                activeLog.didNotWork ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </div>
        </div>
      </div>
    </section>
  );

  // Reusable Units Toolbar (includes Auto-Describe Photos toggle + Copy Yesterday + Add Unit)
  const unitsToolbar = (
    <div className="flex items-center justify-between gap-2.5 flex-wrap">
      <div>
        <h2 className="text-base font-bold text-fl-text tracking-tight">
          Units Serviced ({safeUnits.length})
        </h2>
        <p className="text-xs text-fl-muted">
          Track arrival, departure, paint colors & inspection photos
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={handleToggleAutoDescribePhotos}
          aria-pressed={autoDescribePhotos}
          title="Automatically detect cracks, holes & sizes when a photo is uploaded"
          className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            autoDescribePhotos
              ? 'bg-fl-accent-soft border-fl-accent/40 text-fl-accent'
              : 'bg-fl-surface border-fl-border text-fl-muted hover:text-fl-text'
          }`}
        >
          <ScanSearch className="w-3.5 h-3.5" />
          <span>Auto-Describe: {autoDescribePhotos ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleCopyFromYesterday(currentDate)}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-fl-surface border border-fl-border hover:border-fl-border-strong text-fl-text-secondary hover:text-fl-text text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="Copy unit numbers, paint color & scope from previous day without photos"
        >
          <Copy className="w-3.5 h-3.5 text-fl-accent" />
          <span>Copy Yesterday</span>
        </button>

        <button
          type="button"
          onClick={() => handleAddUnit(currentDate)}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add Unit</span>
        </button>
      </div>
    </div>
  );

  // Reusable Empty Units State
  const emptyUnitsState = (
    <div className="fl-card rounded-2xl p-8 text-center space-y-3">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-fl-surface-2 text-fl-muted flex items-center justify-center">
        <Paintbrush className="w-5 h-5" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-bold text-fl-text">
          No Units Logged for {isViewingToday ? 'Today' : selectedDayShort}
        </h3>
        <p className="text-sm text-fl-muted max-w-sm mx-auto leading-relaxed">
          Add a unit to log your times, paint colors, and photos. Upload a photo to automatically generate repair descriptions and estimated sizes.
        </p>
      </div>
      <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => handleCopyFromYesterday(currentDate)}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-text text-sm font-semibold transition-colors cursor-pointer"
        >
          <Copy className="w-4 h-4 text-fl-accent" />
          <span>Copy from Yesterday</span>
        </button>
        <button
          type="button"
          onClick={() => handleAddUnit(currentDate)}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg text-sm font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Add Unit</span>
        </button>
      </div>
    </div>
  );

  // Reusable Submit Shift CTA
  const canSubmitDay =
    safeUnits.length > 0 && activeLog.status !== 'Submitted' && activeLog.status !== 'Approved';

  const submitShiftButton = canSubmitDay ? (
    <button
      type="button"
      onClick={() => handleSubmitDay(currentDate)}
      className="w-full min-h-[48px] py-3 px-5 bg-fl-success hover:opacity-95 text-white font-bold rounded-2xl text-sm active:scale-[0.98] transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
    >
      <Check className="w-4 h-4 stroke-[2.8]" />
      <span>
        {isViewingToday
          ? "Complete & Submit Today's Shift"
          : `Complete & Submit ${selectedDayShort}`}
      </span>
    </button>
  ) : null;

  // Reusable Day Off Panel
  const dayOffSection = (
    <section className="fl-card rounded-2xl p-8 sm:p-10 text-center max-w-xl mx-auto space-y-4">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-fl-warning-soft text-fl-warning flex items-center justify-center">
        <CalendarOff className="w-7 h-7" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-xl font-bold text-fl-text">Day Off Logged</h2>
        <p className="text-sm text-fl-muted max-w-md mx-auto leading-relaxed">
          {formatDisplayDate(currentDate)} is marked as{' '}
          <strong className="text-fl-text font-semibold">Did Not Work</strong>. All units are cleared and total hours are set to{' '}
          <strong className="text-fl-text font-semibold font-mono-numbers">0.0 hrs</strong> on your weekly report.
        </p>
      </div>
      <div className="pt-1">
        <button
          type="button"
          onClick={() => handleToggleDidNotWork(currentDate)}
          className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          Switch Back to Working Day
        </button>
      </div>
    </section>
  );

  // Compact single-row Date & Day-Off bar (used in Field Focus & Compact List for instant mobile density)
  const compactDateAndOffBar = (
    <section className="fl-card rounded-2xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => handleShiftDay(-1)}
            aria-label="Previous day"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-accent flex items-center justify-center cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4 stroke-[2.4]" />
          </button>
          <div className="px-1.5 min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-extrabold text-fl-text tracking-tight truncate">
                {isViewingToday ? 'Today' : selectedDayShort}
              </span>
              <span
                className={`text-[11px] font-semibold shrink-0 ${
                  activeLog.didNotWork
                    ? 'text-fl-warning'
                    : activeLog.status === 'Submitted' || activeLog.status === 'Approved'
                    ? 'text-fl-success'
                    : 'text-fl-muted'
                }`}
              >
                {activeLog.didNotWork
                  ? '· Off'
                  : activeLog.status === 'Approved'
                  ? '· Approved'
                  : activeLog.status === 'Submitted'
                  ? '· Submitted'
                  : `· ${(Number(activeLog.time?.totalHours) || 0).toFixed(1)}h`}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleShiftDay(1)}
            aria-label="Next day"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-accent flex items-center justify-center cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4 stroke-[2.4]" />
          </button>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={Boolean(activeLog.didNotWork)}
          onClick={() => handleToggleDidNotWork(currentDate)}
          className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeLog.didNotWork
              ? 'bg-fl-warning text-white border-fl-warning'
              : 'bg-fl-surface-2 text-fl-text-secondary border-fl-border hover:border-fl-border-strong'
          }`}
        >
          <CalendarOff className="w-3.5 h-3.5" />
          <span>{activeLog.didNotWork ? 'Day Off' : 'Mark Off'}</span>
        </button>
      </div>

      {/* Slim 7-day quick strip */}
      <div className="grid grid-cols-7 gap-1 pt-0.5">
        {currentWeekDays.map((d) => {
          const isSelected = d.dateStr === currentDate;
          return (
            <button
              key={d.dateStr}
              type="button"
              onClick={() => selectDate(d.dateStr)}
              className={`min-h-[38px] rounded-lg flex flex-col items-center justify-center transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-fl-accent text-fl-accent-fg'
                  : 'bg-fl-surface-2/60 text-fl-text-secondary hover:bg-fl-surface-hover'
              }`}
            >
              <span className="text-[10px] font-bold leading-none">
                {d.dayAbbr.slice(0, 1)} {d.dayNum}
              </span>
              <span className="h-1 mt-1 flex items-center">
                {d.hasData && (
                  <span
                    className={`w-1 h-1 rounded-full ${
                      isSelected ? 'bg-fl-accent-fg' : 'bg-fl-success'
                    }`}
                  />
                )}
                {!d.hasData && d.isDayOff && (
                  <span
                    className={`w-1 h-1 rounded-full ${
                      isSelected ? 'bg-fl-accent-fg/75' : 'bg-fl-warning'
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );

  // Render the active Today workspace according to the chosen layout
  const renderTodayWorkspace = () => {
    // 1. FIELD FOCUS LAYOUT: Streamlined photo-first single-column workspace (compact top bar, big camera/unit focus)
    if (layoutId === 'focus') {
      return (
        <div className="max-w-2xl mx-auto space-y-4 animate-in fade-in duration-150">
          {compactDateAndOffBar}

          <div key={currentDate} className="space-y-4">
            {activeLog.didNotWork ? (
              dayOffSection
            ) : (
              <>
                {/* Collapsible Shift Ribbon */}
                <TimeSectionEditor
                  key={currentDate}
                  variant="ribbon"
                  time={activeLog.time}
                  onTimeChange={(updatedTime) => handleTimeChange(currentDate, updatedTime)}
                />

                {/* Thumb-Friendly Quick Action Deck */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddUnit(currentDate)}
                    className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg text-sm font-bold flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 stroke-[2.8]" />
                    <span>Add Unit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyFromYesterday(currentDate)}
                    title="Copy unit numbers & scope from previous day"
                    className="min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-fl-surface border border-fl-border hover:border-fl-border-strong text-fl-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5 text-fl-accent" />
                    <span>Copy Prev</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleAutoDescribePhotos}
                    aria-pressed={autoDescribePhotos}
                    title="Auto-describe uploaded photos"
                    className={`min-h-[46px] min-w-[46px] px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                      autoDescribePhotos
                        ? 'bg-fl-accent-soft border-fl-accent/40 text-fl-accent'
                        : 'bg-fl-surface border-fl-border text-fl-muted'
                    }`}
                  >
                    <ScanSearch className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {autoDescribePhotos ? 'Auto-Scan On' : 'Auto-Scan Off'}
                    </span>
                  </button>
                </div>

                {/* Photo-First Unit Cards */}
                {safeUnits.length > 0 ? (
                  <div className="space-y-4">
                    {safeUnits.map((unit) => (
                      <UnitWorkCard
                        key={`${currentDate}-${unit.id}`}
                        unit={unit}
                        focusMode
                        autoDescribePhotos={autoDescribePhotos}
                        onUpdateUnit={(updatedUnit) => handleUpdateUnit(currentDate, updatedUnit)}
                        onDeleteUnit={(unitId) => handleDeleteUnit(currentDate, unitId)}
                        onOpenPhotoViewer={(photo, unitLabel) =>
                          setViewingPhoto({ photo, unitLabel, date: currentDate })
                        }
                      />
                    ))}
                  </div>
                ) : (
                  emptyUnitsState
                )}

                {submitShiftButton}
              </>
            )}
          </div>
        </div>
      );
    }

    // 2. COMPACT LIST LAYOUT: Tight ledger bar + dense collapsed checklist rows for fast multi-unit days
    if (layoutId === 'compact') {
      return (
        <div className="space-y-3.5 animate-in fade-in duration-150">
          {compactDateAndOffBar}

          <div key={currentDate} className="space-y-3.5">
            {activeLog.didNotWork ? (
              dayOffSection
            ) : (
              <>
                <div className="flex flex-col lg:flex-row lg:items-stretch gap-3">
                  <div className="flex-1">
                    <TimeSectionEditor
                      key={currentDate}
                      variant="bar"
                      time={activeLog.time}
                      onTimeChange={(updatedTime) => handleTimeChange(currentDate, updatedTime)}
                    />
                  </div>
                  {canSubmitDay && (
                    <button
                      type="button"
                      onClick={() => handleSubmitDay(currentDate)}
                      className="min-h-[46px] px-5 bg-fl-success hover:opacity-95 text-white font-bold rounded-2xl text-xs active:scale-[0.98] transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Check className="w-4 h-4 stroke-[2.8]" />
                      <span>Submit {isViewingToday ? 'Today' : selectedDayShort}</span>
                    </button>
                  )}
                </div>

                {/* Dense Ledger Checklist Card */}
                <section className="fl-card rounded-2xl overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-fl-border bg-fl-surface-2/40 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-baseline gap-2">
                      <h2 className="text-xs font-extrabold text-fl-text tracking-tight">
                        Unit Ledger ({safeUnits.length})
                      </h2>
                      <span className="text-[11px] text-fl-muted">
                        Tap a row to expand
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleAutoDescribePhotos}
                        aria-pressed={autoDescribePhotos}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          autoDescribePhotos
                            ? 'bg-fl-accent-soft border-fl-accent/40 text-fl-accent'
                            : 'bg-fl-surface border-fl-border text-fl-muted'
                        }`}
                      >
                        <ScanSearch className="w-3 h-3" />
                        <span>Auto: {autoDescribePhotos ? 'On' : 'Off'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyFromYesterday(currentDate)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-fl-surface border border-fl-border text-fl-text-secondary text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Copy className="w-3 h-3 text-fl-accent" />
                        <span>Copy Prev</span>
                      </button>
                    </div>
                  </div>

                  {safeUnits.length > 0 ? (
                    <div className="divide-y divide-fl-border">
                      {safeUnits.map((unit) => (
                        <UnitWorkCard
                          key={`${currentDate}-${unit.id}`}
                          unit={unit}
                          compactMode
                          autoDescribePhotos={autoDescribePhotos}
                          onUpdateUnit={(updatedUnit) => handleUpdateUnit(currentDate, updatedUnit)}
                          onDeleteUnit={(unitId) => handleDeleteUnit(currentDate, unitId)}
                          onOpenPhotoViewer={(photo, unitLabel) =>
                            setViewingPhoto({ photo, unitLabel, date: currentDate })
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="px-4 py-8 text-center text-xs text-fl-muted">
                      No units logged for {isViewingToday ? 'today' : selectedDayShort} yet.
                    </div>
                  )}

                  {/* Inline Bottom Ledger Add-Unit Row */}
                  <button
                    type="button"
                    onClick={() => handleAddUnit(currentDate)}
                    className="w-full min-h-[46px] px-4 py-2.5 border-t border-fl-border bg-fl-surface-2/35 hover:bg-fl-accent-soft text-fl-accent text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[2.6]" />
                    <span>Add Unit Row</span>
                  </button>
                </section>
              </>
            )}
          </div>
        </div>
      );
    }

    // 3. SIDEBAR DESK LAYOUT: Real vertical Mon–Sun left rail on BOTH Mobile (60px rail) AND Desktop (276px sidebar)
    if (layoutId === 'sidebar') {
      return (
        <div className="flex items-start gap-2.5 sm:gap-4 lg:block animate-in fade-in duration-150">
          {/* Mobile & Tablet Vertical Left Day Rail */}
          <aside
            aria-label="Week day rail"
            className="lg:hidden w-[60px] shrink-0 sticky top-[68px] fl-card rounded-2xl p-1.5 flex flex-col gap-1"
          >
            <div className="grid grid-cols-2 gap-0.5 pb-1 border-b border-fl-border">
              <button
                type="button"
                onClick={() => handleShiftDay(-7)}
                aria-label="Previous week"
                className="min-h-[28px] rounded-lg hover:bg-fl-surface-2 text-fl-accent flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleShiftDay(7)}
                aria-label="Next week"
                className="min-h-[28px] rounded-lg hover:bg-fl-surface-2 text-fl-accent flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {currentWeekDays.map((d) => {
              const isSelected = d.dateStr === currentDate;
              return (
                <button
                  key={d.dateStr}
                  type="button"
                  onClick={() => selectDate(d.dateStr)}
                  className={`min-h-[48px] w-full rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer active:scale-[0.96] ${
                    isSelected
                      ? 'bg-fl-accent text-fl-accent-fg shadow-xs'
                      : 'text-fl-text-secondary hover:bg-fl-surface-2'
                  }`}
                >
                  <span
                    className={`text-[9px] font-bold leading-none ${
                      isSelected ? 'opacity-85' : 'text-fl-muted'
                    }`}
                  >
                    {d.dayAbbr}
                  </span>
                  <span className="text-sm font-extrabold font-mono-numbers leading-tight mt-0.5">
                    {d.dayNum}
                  </span>
                  <span
                    className={`text-[9px] font-mono-numbers leading-none mt-0.5 ${
                      isSelected
                        ? 'text-fl-accent-fg/90'
                        : d.isDayOff
                        ? 'text-fl-warning font-bold'
                        : d.hours > 0
                        ? 'text-fl-success font-bold'
                        : 'text-fl-muted/60'
                    }`}
                  >
                    {d.isDayOff ? 'Off' : d.hours > 0 ? `${d.hours.toFixed(0)}h` : '·'}
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Right Workspace Pane (Next to mobile left rail on < lg, or inside desktop main pane on lg+) */}
          <div key={currentDate} className="flex-1 min-w-0 space-y-4 lg:space-y-5">
            {/* Compact Header on mobile next to rail, Full Header on desktop */}
            <div className="lg:hidden fl-card rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h1 className="text-lg font-extrabold text-fl-text tracking-tight truncate leading-tight">
                    {isViewingToday ? 'Today' : selectedDayShort}
                  </h1>
                  <span className="text-[11px] text-fl-muted block truncate">
                    {activeLog.didNotWork
                      ? 'Off Duty · 0.0 hrs'
                      : `${(Number(activeLog.time?.totalHours) || 0).toFixed(1)} hrs · ${safeUnits.length} unit${safeUnits.length === 1 ? '' : 's'}`}
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(activeLog.didNotWork)}
                  onClick={() => handleToggleDidNotWork(currentDate)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                    activeLog.didNotWork
                      ? 'bg-fl-warning text-white border-fl-warning'
                      : 'bg-fl-surface-2 text-fl-text-secondary border-fl-border'
                  }`}
                >
                  <CalendarOff className="w-3.5 h-3.5" />
                  <span>{activeLog.didNotWork ? 'Off' : 'Day Off'}</span>
                </button>
              </div>

              {!activeLog.didNotWork && (
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-fl-surface-2 border border-fl-border">
                  <button
                    type="button"
                    onClick={() => setSidebarMobilePanel('units')}
                    className={`min-h-[36px] rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      sidebarMobilePanel === 'units'
                        ? 'bg-fl-surface text-fl-text shadow-xs border border-fl-border'
                        : 'text-fl-muted'
                    }`}
                  >
                    Units ({safeUnits.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarMobilePanel('hours')}
                    className={`min-h-[36px] rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      sidebarMobilePanel === 'hours'
                        ? 'bg-fl-surface text-fl-text shadow-xs border border-fl-border'
                        : 'text-fl-muted'
                    }`}
                  >
                    Hours ({(Number(activeLog.time?.totalHours) || 0).toFixed(1)}h)
                  </button>
                </div>
              )}
            </div>

            <div className="hidden lg:block">{dayHeaderSection}</div>

            {activeLog.didNotWork ? (
              dayOffSection
            ) : (
              <>
                {/* Shift Hours pane (tabbed on mobile, horizontal bar on desktop) */}
                <div className={sidebarMobilePanel === 'hours' ? 'block space-y-3' : 'hidden lg:block'}>
                  <div className="flex flex-col xl:flex-row xl:items-stretch gap-3">
                    <div className="flex-1">
                      <TimeSectionEditor
                        key={currentDate}
                        variant="bar"
                        time={activeLog.time}
                        onTimeChange={(updatedTime) => handleTimeChange(currentDate, updatedTime)}
                      />
                    </div>
                    {canSubmitDay && (
                      <button
                        type="button"
                        onClick={() => handleSubmitDay(currentDate)}
                        className="min-h-[48px] px-5 bg-fl-success hover:opacity-95 text-white font-bold rounded-2xl text-xs active:scale-[0.98] transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Check className="w-4 h-4 stroke-[2.8]" />
                        <span>Submit {isViewingToday ? 'Today' : selectedDayShort}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Units pane (tabbed on mobile, 2-column grid on desktop) */}
                <div className={sidebarMobilePanel === 'units' ? 'space-y-3.5' : 'hidden lg:block lg:space-y-4'}>
                  {unitsToolbar}
                  {safeUnits.length > 0 ? (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 sm:gap-4 items-start">
                      {safeUnits.map((unit) => (
                        <UnitWorkCard
                          key={`${currentDate}-${unit.id}`}
                          unit={unit}
                          railMode
                          autoDescribePhotos={autoDescribePhotos}
                          onUpdateUnit={(updatedUnit) => handleUpdateUnit(currentDate, updatedUnit)}
                          onDeleteUnit={(unitId) => handleDeleteUnit(currentDate, unitId)}
                          onOpenPhotoViewer={(photo, unitLabel) =>
                            setViewingPhoto({ photo, unitLabel, date: currentDate })
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    emptyUnitsState
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      );
    }

    // 4. SPLIT STUDIO LAYOUT (Default): Top full week strip + full day header + expanded Shift Hours & Units
    return (
      <div className="space-y-6 animate-in fade-in duration-150">
        {weekCalendarStrip}

        <div key={currentDate} className="space-y-6">
          {dayHeaderSection}

          {activeLog.didNotWork ? (
            dayOffSection
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column on Desktop: Shift Hours & Submit Action */}
              <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
                <TimeSectionEditor
                  key={currentDate}
                  variant="card"
                  time={activeLog.time}
                  onTimeChange={(updatedTime) => handleTimeChange(currentDate, updatedTime)}
                />
                {submitShiftButton}
              </div>

              {/* Right Column on Desktop: Units Serviced */}
              <div className="lg:col-span-7 space-y-4">
                {unitsToolbar}

                {safeUnits.length > 0 ? (
                  <div className="space-y-4">
                    {safeUnits.map((unit) => (
                      <UnitWorkCard
                        key={`${currentDate}-${unit.id}`}
                        unit={unit}
                        autoDescribePhotos={autoDescribePhotos}
                        onUpdateUnit={(updatedUnit) => handleUpdateUnit(currentDate, updatedUnit)}
                        onDeleteUnit={(unitId) => handleDeleteUnit(currentDate, unitId)}
                        onOpenPhotoViewer={(photo, unitLabel) =>
                          setViewingPhoto({ photo, unitLabel, date: currentDate })
                        }
                      />
                    ))}
                  </div>
                ) : (
                  emptyUnitsState
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Main Tab Content
  const mainTabContent = (
    <>
      {activeTab === 'today' && renderTodayWorkspace()}

      {activeTab === 'weekly' && (
        <div className="animate-in fade-in duration-150">
          <WeeklyReportTab
            currentDate={currentDate}
            logs={logs}
            selectedWeekStart={selectedWeekStart}
            onSelectWeekStart={setSelectedWeekStart}
            onWeekChange={setSelectedWeekStart}
            profile={auth.user}
            onSelectDate={(d) => {
              selectDate(d);
              setActiveTab('today');
            }}
            onOpenPhotoViewer={(p, l) => setViewingPhoto({ photo: p, unitLabel: l })}
            onSaveLogs={(newLogs) => {
              hasLocalEditsRef.current = true;
              saveStoredLogs(newLogs, 'Updated from Weekly Report');
              syncLogsToServer(newLogs);
              setLogs(newLogs);
            }}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onUpdateProfile={(updated) => {
              setAuth({ ...auth, user: updated });
              saveStoredAuth(auth.token, updated);
              showToast(`Supervisor updated to ${updated.bossName}`);
            }}
          />
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-6 max-w-3xl mx-auto animate-in fade-in duration-150">
          <div className="pb-2 border-b border-fl-border">
            <h1 className="text-[28px] font-extrabold tracking-tight text-fl-text leading-none">
              Settings
            </h1>
            <p className="text-sm text-fl-muted mt-1.5">
              Workspace layout, photo auto-description, color palette, and backups
            </p>
          </div>

          {/* Workspace Layout Switcher */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-fl-text flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4 text-fl-accent" />
                  <span>Workspace Layout</span>
                </h2>
                <p className="text-xs text-fl-muted mt-0.5">
                  Choose the screen structure that fits your workflow best
                </p>
              </div>
              <button
                type="button"
                onClick={() => openLayoutPicker('layout')}
                className="text-xs font-semibold text-fl-accent hover:underline cursor-pointer whitespace-nowrap"
              >
                Preview All →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {APP_LAYOUTS.map((layout) => {
                const active = layout.id === layoutId;
                return (
                  <button
                    key={layout.id}
                    type="button"
                    onClick={() => handleSelectLayout(layout.id)}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] flex items-start justify-between gap-3 ${
                      active
                        ? 'border-fl-accent ring-2 ring-fl-accent/25 bg-fl-accent-soft'
                        : 'border-fl-border bg-fl-surface hover:border-fl-border-strong'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-fl-text">{layout.name}</span>
                        <span className="text-xs font-medium text-fl-accent">· {layout.bestFor}</span>
                      </div>
                      <p className="text-xs text-fl-muted mt-1 leading-relaxed">
                        {layout.description}
                      </p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        active
                          ? 'bg-fl-accent text-fl-accent-fg'
                          : 'border border-fl-border-strong text-transparent'
                      }`}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Auto-Describe Uploaded Photos Toggle */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-fl-text flex items-center gap-2">
              <ScanSearch className="w-4 h-4 text-fl-accent" />
              <span>Photo Inspection & Auto-Description</span>
            </h2>
            <div
              role="switch"
              aria-checked={autoDescribePhotos}
              tabIndex={0}
              onClick={handleToggleAutoDescribePhotos}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleToggleAutoDescribePhotos();
                }
              }}
              className="fl-card rounded-2xl p-4 flex items-center justify-between gap-4 cursor-pointer select-none"
            >
              <div className="min-w-0">
                <span className="text-sm font-bold text-fl-text block">
                  Auto-Describe Uploaded Photos
                </span>
                <p className="text-xs text-fl-muted mt-0.5 leading-relaxed">
                  Automatically spots cracks, drywall holes, and estimated sizes when you upload photos and presets your unit description. Units without photos never generate descriptions.
                </p>
              </div>
              <div
                className={`w-[50px] h-[30px] rounded-full p-[3px] transition-colors relative shrink-0 ${
                  autoDescribePhotos ? 'bg-fl-accent' : 'bg-fl-border-strong'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                    autoDescribePhotos ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </div>
          </section>

          {/* Color Palette Switcher */}
          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-bold text-fl-text">Color Palette</h2>
              <p className="text-xs text-fl-muted">Switch instantly between light and dark color schemes</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {APP_THEMES.map((t) => {
                const active = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTheme(t.id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                      active
                        ? 'border-fl-accent ring-2 ring-fl-accent/25 bg-fl-accent-soft'
                        : 'border-fl-border bg-fl-surface hover:border-fl-border-strong'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2.5">
                      <span
                        className="w-5 h-5 rounded-md border"
                        style={{
                          backgroundColor: t.swatches.bg,
                          borderColor: t.isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)',
                        }}
                      />
                      <span
                        className="w-5 h-5 rounded-md border"
                        style={{
                          backgroundColor: t.swatches.surface,
                          borderColor: t.isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)',
                        }}
                      />
                      <span
                        className="w-5 h-5 rounded-md"
                        style={{ backgroundColor: t.swatches.accent }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-fl-text truncate">{t.name}</span>
                      {t.isDark ? (
                        <Moon className="w-3 h-3 text-fl-muted shrink-0" />
                      ) : (
                        <Sun className="w-3 h-3 text-fl-muted shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Technician Profile Card */}
          <section className="fl-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-fl-accent-soft text-fl-accent font-extrabold text-lg flex items-center justify-center shrink-0">
                {auth.user.workerName ? auth.user.workerName.charAt(0).toUpperCase() : 'C'}
              </div>
              <div>
                <h3 className="text-base font-bold text-fl-text">
                  {auth.user.workerName || 'Coleby Braddy'}
                </h3>
                <p className="text-xs text-fl-muted mt-0.5">
                  Supervisor: {auth.user.bossName || 'Jermaine'} · {auth.user.bossEmail || 'No email set'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="min-h-[44px] px-4 py-2.5 bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg font-semibold rounded-xl text-sm active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              Edit Profile & Boss
            </button>
          </section>

          {/* Help & Tutorial */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-fl-text flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-fl-accent" />
              <span>App Guide & Help</span>
            </h2>
            <div className="fl-card rounded-2xl overflow-hidden divide-y divide-fl-border">
              <button
                type="button"
                onClick={() => setIsTutorialOpen(true)}
                className="w-full min-h-[60px] px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-fl-accent-soft text-fl-accent flex items-center justify-center shrink-0">
                    <HelpCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-fl-text block">
                      Interactive App Tutorial
                    </span>
                    <span className="text-xs text-fl-muted">
                      How to track shifts, log units, count photos, and export reports
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
              </button>
            </div>
          </section>

          {/* Data Recovery & Safety */}
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-fl-text flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-fl-success" />
              <span>Data Recovery & Safety</span>
            </h2>
            <div className="fl-card rounded-2xl overflow-hidden divide-y divide-fl-border">
              <button
                type="button"
                onClick={handleRestoreUnit1324}
                className="w-full min-h-[60px] px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-fl-success-soft text-fl-success flex items-center justify-center shrink-0">
                    <History className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-fl-success block">
                      Restore Work Week (Oct 26 – Oct 30)
                    </span>
                    <span className="text-xs text-fl-muted">
                      Recovers Unit 1324, shift hours, and attached photos
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="w-full min-h-[56px] px-4 py-3.5 text-left flex items-center justify-between gap-3 text-sm font-medium text-fl-text hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <span>View Safety Snapshots & Rollbacks</span>
                <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="w-full min-h-[56px] px-4 py-3.5 text-left flex items-center justify-between gap-3 text-sm font-semibold text-fl-danger hover:bg-fl-danger-soft transition-colors cursor-pointer"
              >
                <span>Reset Options & Delete Account</span>
                <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );

  return (
    <div id="app-interactive-shell" className="min-h-[100dvh] bg-fl-bg text-fl-text flex flex-col">
      {/* Compact Sticky Top Navigation Bar (Hidden on lg+ when Sidebar Desk layout is active) */}
      <header
        className={`sticky top-0 z-30 h-14 fl-glass border-b border-fl-border shrink-0 ${
          isSidebarDesktopLayout ? 'lg:hidden' : ''
        }`}
      >
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fl-accent rounded-lg"
          >
            <span className="w-8 h-8 rounded-lg bg-fl-accent text-fl-accent-fg flex items-center justify-center shadow-xs">
              <Paintbrush className="w-4 h-4 stroke-[2.2]" />
            </span>
            <span className="text-[17px] font-extrabold tracking-tight text-fl-text">
              FieldLog
            </span>
          </button>

          {/* Zone 2: Desktop Primary Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('today')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'today'
                  ? 'text-fl-text border-fl-accent'
                  : 'text-fl-muted border-transparent hover:text-fl-text'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('weekly')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'weekly'
                  ? 'text-fl-text border-fl-accent'
                  : 'text-fl-muted border-transparent hover:text-fl-text'
              }`}
            >
              Weekly Report
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'settings'
                  ? 'text-fl-text border-fl-accent'
                  : 'text-fl-muted border-transparent hover:text-fl-text'
              }`}
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setIsTutorialOpen(true)}
              className="py-1 text-fl-muted hover:text-fl-text border-b-2 border-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Guide
            </button>
          </nav>

          {/* Zone 3: Layout Picker & Account Action */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openLayoutPicker('layout')}
              title="Change App Layout & Colors"
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-text text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LayoutGrid className="w-4 h-4 text-fl-accent" />
              <span className="hidden sm:inline">{activeLayoutMeta.name}</span>
              <span className="sm:hidden">{activeLayoutMeta.name.split(' ')[0]}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTutorialOpen(true)}
              aria-label="Open App Guide"
              title="App Guide"
              className="md:hidden min-w-[40px] min-h-[40px] rounded-xl text-fl-muted hover:text-fl-text hover:bg-fl-surface-2 flex items-center justify-center transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {auth.token ? (
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-fl-success-soft text-fl-success text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{auth.user.workerName.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Shell Body: Sidebar Desk (persistent desktop rail) OR Standard Top-Bar Container */}
      {isSidebarDesktopLayout ? (
        <div className="flex-1 flex min-h-0">
          {/* Desktop Left Rail Sidebar */}
          <aside className="hidden lg:flex w-[276px] shrink-0 bg-fl-surface border-r border-fl-border flex-col sticky top-0 h-[100dvh]">
            {/* Brand + Layout Switcher */}
            <div className="px-4 h-14 border-b border-fl-border flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('today')}
                className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="w-8 h-8 rounded-lg bg-fl-accent text-fl-accent-fg flex items-center justify-center shadow-xs">
                  <Paintbrush className="w-4 h-4 stroke-[2.2]" />
                </span>
                <span className="text-[17px] font-extrabold tracking-tight text-fl-text">
                  FieldLog
                </span>
              </button>

              <button
                type="button"
                onClick={() => openLayoutPicker('layout')}
                title="Switch Workspace Layout"
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-accent text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Layouts</span>
              </button>
            </div>

            {/* Primary Nav */}
            <nav className="p-3 space-y-1 border-b border-fl-border">
              {[
                { id: 'today' as ActiveTab, label: 'Daily Log', icon: Clock },
                { id: 'weekly' as ActiveTab, label: 'Weekly Report', icon: FileText },
                { id: 'settings' as ActiveTab, label: 'Settings', icon: SettingsIcon },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-fl-accent-soft text-fl-accent'
                        : 'text-fl-text-secondary hover:bg-fl-surface-2 hover:text-fl-text'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Vertical 7-Day Week Schedule Rail */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-fl-muted">Work Week</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleShiftDay(-7)}
                    aria-label="Previous week"
                    className="w-7 h-7 rounded-lg hover:bg-fl-surface-2 text-fl-muted hover:text-fl-text flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShiftDay(7)}
                    aria-label="Next week"
                    className="w-7 h-7 rounded-lg hover:bg-fl-surface-2 text-fl-muted hover:text-fl-text flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                {currentWeekDays.map((d) => {
                  const isSelected = d.dateStr === currentDate && activeTab === 'today';
                  return (
                    <button
                      key={d.dateStr}
                      type="button"
                      onClick={() => {
                        selectDate(d.dateStr);
                        setActiveTab('today');
                      }}
                      className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-fl-accent text-fl-accent-fg shadow-xs'
                          : 'hover:bg-fl-surface-2 text-fl-text'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-xs font-bold">{d.dayAbbr}</span>
                          <span className="text-sm font-extrabold font-mono-numbers">{d.dayNum}</span>
                          {d.isToday && (
                            <span
                              className={`text-[10px] font-semibold ${
                                isSelected ? 'opacity-85' : 'text-fl-accent'
                              }`}
                            >
                              · Today
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[11px] block truncate ${
                            isSelected ? 'opacity-85' : 'text-fl-muted'
                          }`}
                        >
                          {d.isDayOff
                            ? 'Did Not Work'
                            : d.unitCount > 0
                            ? `${d.unitCount} unit${d.unitCount === 1 ? '' : 's'}${d.status === 'Submitted' ? ' · Done' : ''}`
                            : 'No units'}
                        </span>
                      </div>

                      <span
                        className={`text-xs font-bold font-mono-numbers shrink-0 ${
                          isSelected
                            ? 'text-fl-accent-fg'
                            : d.isDayOff
                            ? 'text-fl-warning'
                            : d.hours > 0
                            ? 'text-fl-text-secondary'
                            : 'text-fl-muted'
                        }`}
                      >
                        {d.isDayOff ? 'Off' : d.hours > 0 ? `${d.hours.toFixed(1)}h` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sidebar Footer: Guide & Account */}
            <div className="p-3 border-t border-fl-border flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => (auth.token ? setIsSettingsOpen(true) : setIsAuthModalOpen(true))}
                className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-fl-surface-2 hover:bg-fl-surface-hover text-left flex items-center gap-2 min-w-0 cursor-pointer"
              >
                <span className="w-6 h-6 rounded-md bg-fl-accent-soft text-fl-accent text-xs font-bold flex items-center justify-center shrink-0">
                  {auth.user.workerName.charAt(0).toUpperCase()}
                </span>
                <span className="text-xs font-semibold text-fl-text truncate">
                  {auth.token ? auth.user.workerName : 'Sign In'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsTutorialOpen(true)}
                title="App Guide"
                aria-label="Open App Guide"
                className="min-w-[40px] min-h-[40px] rounded-xl text-fl-muted hover:text-fl-text hover:bg-fl-surface-2 flex items-center justify-center cursor-pointer shrink-0"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
          </aside>

          {/* Right Main Workspace */}
          <main className="flex-1 min-w-0 px-2.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-24 md:pb-12">
            <div className="max-w-6xl mx-auto">{mainTabContent}</div>
          </main>
        </div>
      ) : (
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
          {mainTabContent}
        </main>
      )}

      {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Navigation, <= 15% sticky budget with header) */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 fl-glass border-t border-fl-border pb-safe"
      >
        <div className="grid grid-cols-3 h-16 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'today' ? 'text-fl-accent' : 'text-fl-muted'
            }`}
          >
            <Clock className="w-5 h-5 stroke-[2.2]" />
            <span className="text-[11px] font-semibold">Today</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('weekly')}
            className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'weekly' ? 'text-fl-accent' : 'text-fl-muted'
            }`}
          >
            <FileText className="w-5 h-5 stroke-[2.2]" />
            <span className="text-[11px] font-semibold">Weekly Report</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'settings' ? 'text-fl-accent' : 'text-fl-muted'
            }`}
          >
            <SettingsIcon className="w-5 h-5 stroke-[2.2]" />
            <span className="text-[11px] font-semibold">Settings</span>
          </button>
        </div>
      </nav>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
          <div className="bg-fl-text text-fl-bg text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-150">
            <Check className="w-3.5 h-3.5 stroke-[3]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Hidden print element */}
      <WeeklyPrintView
        dates={getWeekRange(selectedWeekStart).dates}
        logs={logs}
        profile={auth.user}
      />

      {/* Layout & Color Picker Modal */}
      <ThemePickerModal
        isOpen={isLayoutPickerOpen}
        activeLayout={layoutId}
        activeTheme={themeId}
        initialTab={layoutPickerInitialTab}
        onSelectLayout={handleSelectLayout}
        onSelectTheme={handleSelectTheme}
        onClose={() => setIsLayoutPickerOpen(false)}
      />

      {/* Full Photo Viewer Modal */}
      <PhotoViewerModal
        photo={viewingPhoto ? viewingPhoto.photo : null}
        unitLabel={viewingPhoto?.unitLabel}
        onClose={() => setViewingPhoto(null)}
        onDelete={handleDeletePhotoFromViewer}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        profile={auth.user}
        isLoggedIn={!!auth.token}
        activeLayout={layoutId}
        onSelectLayout={handleSelectLayout}
        activeTheme={themeId}
        onSelectTheme={handleSelectTheme}
        autoDescribePhotos={autoDescribePhotos}
        onToggleAutoDescribePhotos={handleToggleAutoDescribePhotos}
        onClose={() => setIsSettingsOpen(false)}
        onSaveProfile={(updated) => {
          setAuth({ ...auth, user: updated });
          saveStoredAuth(auth.token, updated);
          showToast('Settings saved');
        }}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
        onRestoreUnit1324={handleRestoreUnit1324}
        onClearAllData={handleClearAllData}
        onRestoreSnapshotLogs={handleRestoreSnapshotLogs}
        onOpenTutorial={() => setIsTutorialOpen(true)}
        onDeleteAccount={handleDeleteAccount}
      />

      {/* Tutorial Modal */}
      <TutorialModal
        isOpen={isTutorialOpen}
        onClose={() => setIsTutorialOpen(false)}
        workerName={auth.user.workerName}
        bossName={auth.user.bossName}
      />

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
    </div>
  );
}
