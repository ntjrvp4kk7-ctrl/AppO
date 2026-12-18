import React, { useState, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Paintbrush,
  FileText,
  ChevronLeft,
  ChevronRight,
  Settings as SettingsIcon,
  Smartphone,
  Maximize2,
  Plus,
  LogIn,
  Check,
  Wifi,
  Battery,
  Sparkles,
  History,
  ShieldCheck,
  Copy,
  Camera,
  HelpCircle,
  UserX,
  BookOpen,
  CalendarOff,
} from 'lucide-react';

import { DailyWorkLog, UserAccount, UnitPhoto, UnitWork, TimeSection } from './types/worklog';
import {
  getStoredLogs,
  getStoredLogsAsync,
  saveStoredLogs,
  getLogForDate,
  saveOrUpdateLog,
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
import { formatDisplayDate, getTodayISODate, getWeekRange, calculateHours } from './utils/dateUtils';

import { TimeSectionEditor } from './components/TimeSectionEditor';
import { UnitWorkCard } from './components/UnitWorkCard';
import { WeeklyReportTab } from './components/WeeklyReportTab';
import { WeeklyPrintView } from './components/WeeklyPrintView';
import { PhotoViewerModal } from './components/PhotoViewerModal';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { TutorialModal } from './components/TutorialModal';

type ActiveTab = 'today' | 'weekly' | 'settings';

export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [logs, setLogs] = useState<DailyWorkLog[]>(() => getStoredLogs());
  const [currentDate, setCurrentDate] = useState<string>(() => getTodayISODate());
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() => {
    return getWeekRange(getTodayISODate()).start;
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [isMobileFrameView, setIsMobileFrameView] = useState<boolean>(true);

  const [activeLog, setActiveLog] = useState<DailyWorkLog>(() =>
    getLogForDate(getTodayISODate(), getStoredLogs())
  );

  const [viewingPhoto, setViewingPhoto] = useState<{ photo: UnitPhoto; unitLabel?: string } | null>(null);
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
    async function loadIndexedDb() {
      try {
        const idbLogs = await getStoredLogsAsync();
        if (idbLogs && idbLogs.length > 0) {
          setLogs(idbLogs);
        }
      } catch (err) {
        console.warn('Failed loading async logs from IndexedDB', err);
      }
    }
    loadIndexedDb();
  }, []);

  useEffect(() => {
    async function syncRemote() {
      if (auth.token) {
        const remoteLogs = await fetchLogsFromServer();
        if (remoteLogs) setLogs(remoteLogs);
      }
    }
    syncRemote();
  }, [auth.token]);

  useEffect(() => {
    if (isDemoData(logs)) {
      const restored = restoreUserUnit1324([]);
      setLogs(restored);
      setCurrentDate('2026-10-26');
      setActiveLog(getLogForDate('2026-10-26', restored));
      showToast('Restored Unit 1324 work & photos! Demo presets removed.');
    }
  }, []);

  useEffect(() => {
    setActiveLog(getLogForDate(currentDate, logs));
  }, [currentDate, logs]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleShiftDay = (deltaDays: number) => {
    const [y, m, d] = currentDate.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + deltaDays);
    const yStr = date.getFullYear();
    const mStr = String(date.getMonth() + 1).padStart(2, '0');
    const dStr = String(date.getDate()).padStart(2, '0');
    setCurrentDate(`${yStr}-${mStr}-${dStr}`);
  };

  const updateActiveLog = (updated: DailyWorkLog) => {
    setActiveLog(updated);
    const updatedList = saveOrUpdateLog(updated, logs);
    setLogs(updatedList);
  };

  const handleTimeChange = (updatedTime: TimeSection) => {
    updateActiveLog({
      ...activeLog,
      didNotWork: false,
      time: updatedTime,
    });
  };

  const handleToggleDidNotWork = () => {
    const nextDidNotWork = !activeLog.didNotWork;
    if (nextDidNotWork) {
      updateActiveLog({
        ...activeLog,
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
      });
      showToast('Marked as Did Not Work (units cleared, 0 hrs)');
    } else {
      const defaultHours = calculateHours('07:30', '16:00', 30);
      updateActiveLog({
        ...activeLog,
        didNotWork: false,
        time: {
          startTime: '07:30',
          endTime: '16:00',
          lunchDeductionMinutes: 30,
          totalHours: defaultHours.totalHours,
          overtimeHours: defaultHours.overtimeHours,
        },
      });
      showToast('Workday re-enabled');
    }
  };

  const handleAddUnit = () => {
    const newUnit: UnitWork = {
      id: `unit-${Date.now().toString(36)}`,
      unitNumber: '',
      paintColor: '',
      notes: '',
      photos: [],
      isCompleted: false,
    };
    updateActiveLog({
      ...activeLog,
      units: [newUnit, ...activeLog.units],
    });
    showToast('New unit added');
  };

  const handleCopyFromYesterday = () => {
    // 1. Calculate yesterday's date
    const [y, m, d] = currentDate.split('-').map(Number);
    const prevDate = new Date(y, m - 1, d);
    prevDate.setDate(prevDate.getDate() - 1);
    const yesterdayIso = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(prevDate.getDate()).padStart(2, '0')}`;

    // 2. Find yesterday's log, or most recent prior log with units
    let sourceLog = logs.find((l) => l.date === yesterdayIso && l.units && l.units.length > 0);
    if (!sourceLog) {
      const priorLogs = logs
        .filter((l) => l.date < currentDate && l.units && l.units.length > 0)
        .sort((a, b) => b.date.localeCompare(a.date));
      if (priorLogs.length > 0) {
        sourceLog = priorLogs[0];
      }
    }

    if (!sourceLog || !sourceLog.units || sourceLog.units.length === 0) {
      showToast('No previous day units found to copy');
      return;
    }

    // 3. Clone units (clean fresh IDs, clear photos, reset isCompleted)
    const clonedUnits: UnitWork[] = sourceLog.units.map((u, idx) => ({
      id: `unit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}-${idx}`,
      unitNumber: u.unitNumber,
      paintColor: u.paintColor || '',
      notes: u.notes || '',
      photos: [], // clone unit details MINUS photos as requested
      isCompleted: false,
      startTime: undefined,
      endTime: undefined,
      timerRunning: false,
    }));

    updateActiveLog({
      ...activeLog,
      units: [...clonedUnits, ...activeLog.units],
    });

    const label = sourceLog.date === yesterdayIso ? 'yesterday' : sourceLog.date;
    showToast(`Copied ${clonedUnits.length} unit${clonedUnits.length === 1 ? '' : 's'} from ${label} (photos cleared)`);
  };

  const handleUpdateUnit = (updatedUnit: UnitWork) => {
    const updatedUnits = activeLog.units.map((u) => (u.id === updatedUnit.id ? updatedUnit : u));
    updateActiveLog({
      ...activeLog,
      units: updatedUnits,
    });
  };

  const handleDeleteUnit = (unitId: string) => {
    updateActiveLog({
      ...activeLog,
      units: activeLog.units.filter((u) => u.id !== unitId),
    });
    showToast('Unit removed');
  };

  const handleSubmitDay = () => {
    updateActiveLog({
      ...activeLog,
      status: 'Submitted',
    });
    showToast(`Shift submitted for approval`);
  };

  const handleAuthSuccess = (token: string, user: UserAccount) => {
    setAuth({ token, user });
    showToast(`Signed in as ${user.workerName}`);
  };

  const handleLogout = () => {
    clearStoredAuth();
    setAuth({ token: null, user: auth.user });
    showToast('Signed out');
  };

  const handleRestoreUnit1324 = () => {
    const updated = restoreTBRRabbitBizWeek(logs);
    setLogs(updated);
    setCurrentDate('2026-10-30');
    setActiveLog(getLogForDate('2026-10-30', updated));
    setActiveTab('today');
    showToast('Updated TBRRABBITBIZ work week (Oct 26 - Oct 30)!');
  };

  const handleRestoreSnapshotLogs = (restoredLogs: DailyWorkLog[]) => {
    setLogs(restoredLogs);
    setActiveLog(getLogForDate(currentDate, restoredLogs));
    showToast('Restored from backup snapshot');
  };

  const handleClearAllData = () => {
    saveStoredLogs([]);
    setLogs([]);
    showToast('All logs cleared');
  };

  const handleDeletePhotoFromViewer = (photoId: string) => {
    const updatedUnits = activeLog.units.map((unit) => {
      const hasPhoto = unit.photos.some((p) => p.id === photoId);
      if (!hasPhoto) return unit;
      return {
        ...unit,
        photos: unit.photos.filter((p) => p.id !== photoId),
      };
    });
    updateActiveLog({
      ...activeLog,
      units: updatedUnits,
    });
    setViewingPhoto(null);
    showToast('Photo deleted');
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteAccountAndResetData(auth.token);
      setAuth({ token: null, user: DEFAULT_USER });
      setLogs([]);
      const today = getTodayISODate();
      setCurrentDate(today);
      setActiveLog(getLogForDate(today, []));
      setIsSettingsOpen(false);
      showToast('Account & local data deleted');
    } catch (err) {
      console.error('Failed deleting account', err);
      showToast('Account reset');
    }
  };

  // Helper to generate the 7 days of the active week for the Apple Calendar-style day scrubber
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
    }[] = [];
    const todayIso = getTodayISODate();

    for (let i = 0; i < 7; i++) {
      const dt = new Date(y, m - 1, d + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      const log = logs.find((l) => l.date === iso);
      const isDayOff = Boolean(log?.didNotWork);
      const hasUnits = !isDayOff && !!(log && ((log.units?.length || 0) > 0 || (log.time?.totalHours || 0) > 0));

      days.push({
        dateStr: iso,
        dayAbbr: dayNames[dt.getDay()],
        dayNum: dt.getDate(),
        isToday: iso === todayIso,
        hasData: hasUnits,
        isDayOff,
      });
    }
    return days;
  }, [currentDate, logs]);

  const renderAppContent = () => {
    return (
      <div className="flex flex-col h-full bg-black text-[#F2F2F7] font-sans overflow-hidden select-none">
        {/* iOS Status Bar Simulation (Inside device frame or top of mobile) */}
        <div className="h-11 px-6 pt-2 flex items-center justify-between text-[14px] font-semibold tracking-tight text-white select-none shrink-0">
          <span>9:41</span>
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium tracking-tight">5G</span>
            <Wifi className="w-3.5 h-3.5" />
            <Battery className="w-4 h-4" />
          </div>
        </div>

        {/* iOS Top Navigation Bar */}
        <header className="px-4 py-2 border-b border-[#2C2C2E]/60 bg-black/80 backdrop-blur-xl shrink-0">
          <div className="flex items-center justify-between">
            {/* Left: App Title / Technician Info */}
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#0A84FF]/20 border border-[#0A84FF]/30 flex items-center justify-center text-[#0A84FF] font-semibold text-xs shadow-sm">
                <Paintbrush className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[15px] font-semibold text-white tracking-tight leading-none">
                    FieldLog
                  </span>
                  {auth.token ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#30D158] inline-block" title="Cloud Synced" />
                  ) : null}
                </div>
                <p className="text-[11px] text-[#8E8E93] truncate max-w-[170px] mt-0.5">
                  {auth.user.workerName} • Boss: {auth.user.bossName}
                </p>
              </div>
            </div>

            {/* Right: Quick Settings & View Mode Toggle */}
            <div className="flex items-center gap-1">
              {auth.token ? (
                <div
                  onClick={() => setIsSettingsOpen(true)}
                  className="px-2 py-0.5 bg-[#30D158]/15 border border-[#30D158]/30 text-[#30D158] rounded-full text-[11px] font-medium cursor-pointer"
                >
                  Cloud
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="px-2.5 py-1 text-[12px] font-semibold text-[#0A84FF] hover:bg-[#1C1C1E] rounded-full transition-colors flex items-center gap-1"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsMobileFrameView(!isMobileFrameView)}
                title={isMobileFrameView ? 'Expand to Wide Mode' : 'Switch to iPhone Frame'}
                className="hidden lg:flex p-1.5 text-[#8E8E93] hover:text-white hover:bg-[#1C1C1E] rounded-full transition-colors"
              >
                {isMobileFrameView ? <Maximize2 className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setIsTutorialOpen(true)}
                className="p-1.5 text-[#8E8E93] hover:text-[#0A84FF] hover:bg-[#1C1C1E] rounded-full transition-colors cursor-pointer"
                title="How to Use & Tutorial"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="p-1.5 text-[#8E8E93] hover:text-white hover:bg-[#1C1C1E] rounded-full transition-colors cursor-pointer"
                title="Settings"
              >
                <SettingsIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Apple Calendar Day Scrubber (Only visible in Today view) */}
          {activeTab === 'today' && (
            <div className="mt-2.5 pt-2 border-t border-[#2C2C2E]/60">
              <div className="flex items-center justify-between mb-2 px-1">
                <button
                  onClick={() => handleShiftDay(-7)}
                  className="text-[12px] font-medium text-[#0A84FF] flex items-center gap-0.5 active:opacity-60 transition-opacity"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev Week</span>
                </button>

                <div className="text-[13px] font-semibold text-white tracking-tight">
                  {formatDisplayDate(currentDate)}
                </div>

                <button
                  onClick={() => handleShiftDay(7)}
                  className="text-[12px] font-medium text-[#0A84FF] flex items-center gap-0.5 active:opacity-60 transition-opacity"
                >
                  <span>Next Week</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Horizontal 7-Day Pill Row */}
              <div className="grid grid-cols-7 gap-1 bg-[#1C1C1E] p-1.5 rounded-[14px] border border-[#2C2C2E]">
                {currentWeekDays.map((d) => {
                  const isSelected = d.dateStr === currentDate;
                  return (
                    <button
                      key={d.dateStr}
                      type="button"
                      onClick={() => setCurrentDate(d.dateStr)}
                      className={`flex flex-col items-center justify-center py-1.5 rounded-[10px] transition-all relative ${
                        isSelected
                          ? 'bg-[#0A84FF] text-white shadow-sm'
                          : 'text-[#8E8E93] hover:text-white hover:bg-[#2C2C2E]/40'
                      }`}
                    >
                      <span className={`text-[10px] font-medium ${isSelected ? 'text-white/80' : 'text-[#8E8E93]'}`}>
                        {d.dayAbbr}
                      </span>
                      <span className={`text-[15px] font-bold leading-tight ${isSelected ? 'text-white' : 'text-[#F2F2F7]'}`}>
                        {d.dayNum}
                      </span>
                      {d.hasData && (
                        <span
                          className={`w-1 h-1 rounded-full mt-0.5 ${
                            isSelected ? 'bg-white' : 'bg-[#30D158]'
                          }`}
                        />
                      )}
                      {!d.hasData && d.isDayOff && (
                        <span
                          className={`w-1 h-1 rounded-full mt-0.5 ${
                            isSelected ? 'bg-white/70' : 'bg-[#FF9F0A]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </header>

        {/* Scrollable View Area */}
        <main className="flex-1 overflow-y-auto px-4 py-3 pb-24 space-y-4">
          {activeTab === 'today' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* iOS Large Title Bar */}
              <div className="space-y-3 pt-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h1 className="text-[28px] font-extrabold tracking-tight text-white leading-none">
                      Today
                    </h1>
                    <p className="text-[13px] text-[#8E8E93] mt-1">
                      {activeLog.didNotWork
                        ? 'Day Off • 0 units • 0.0 hrs'
                        : `${(activeLog.units || []).length} unit${(activeLog.units || []).length === 1 ? '' : 's'} logged • ${(Number(activeLog.time?.totalHours) || 0).toFixed(1)} hrs`}
                    </p>
                    {!activeLog.didNotWork && (
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#1C1C1E] border border-[#2C2C2E] text-white shadow-sm">
                          <Camera className="w-3.5 h-3.5 text-[#0A84FF]" />
                          <span>
                            {(activeLog.units || []).reduce((acc, u) => acc + (u.photos?.length || 0), 0)} Total Photos
                          </span>
                          <span className="text-[#8E8E93]">·</span>
                          <span className="text-[#FF453A] font-semibold">
                            {(activeLog.units || []).reduce(
                              (acc, u) => acc + (u.photos?.filter((p) => p.type === 'before').length || 0),
                              0
                            )}{' '}
                            Before
                          </span>
                          <span className="text-[#8E8E93]">/</span>
                          <span className="text-[#30D158] font-semibold">
                            {(activeLog.units || []).reduce(
                              (acc, u) => acc + (u.photos?.filter((p) => p.type === 'after').length || 0),
                              0
                            )}{' '}
                            After
                          </span>
                        </span>
                      </div>
                    )}
                  </div>

                  <span
                    className={`text-[12px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
                      activeLog.didNotWork
                        ? 'bg-[#FF9F0A]/15 text-[#FF9F0A] border-[#FF9F0A]/30'
                        : activeLog.status === 'Submitted'
                        ? 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/30'
                        : 'bg-[#2C2C2E] text-[#8E8E93] border-[#38383A]'
                    }`}
                  >
                    {activeLog.didNotWork
                      ? 'Off Duty'
                      : activeLog.status === 'Submitted'
                      ? 'Submitted'
                      : 'In Progress'}
                  </span>
                </div>

                {/* 'Did not work today' Toggle Switch in Today View Header */}
                <div
                  role="switch"
                  aria-checked={Boolean(activeLog.didNotWork)}
                  tabIndex={0}
                  onClick={handleToggleDidNotWork}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleDidNotWork();
                    }
                  }}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-[14px] border cursor-pointer select-none transition-all active:scale-[0.99] ${
                    activeLog.didNotWork
                      ? 'bg-[#FF9F0A]/12 border-[#FF9F0A]/40'
                      : 'bg-[#1C1C1E] border-[#2C2C2E] hover:border-[#3A3A3C]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-[9px] flex items-center justify-center shrink-0 transition-colors ${
                        activeLog.didNotWork
                          ? 'bg-[#FF9F0A] text-black'
                          : 'bg-[#2C2C2E] text-[#8E8E93]'
                      }`}
                    >
                      <CalendarOff className="w-4 h-4 stroke-[2.2]" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[14px] font-semibold text-white block leading-tight">
                        Did not work today
                      </span>
                      <span className="text-[11px] text-[#8E8E93] block truncate mt-0.5">
                        {activeLog.didNotWork
                          ? 'Logged as off duty • 0.0 hrs & 0 units on report'
                          : 'Clears units & sets hours to 0 for non-working days'}
                      </span>
                    </div>
                  </div>

                  {/* Native iOS Switch */}
                  <div
                    className={`w-[51px] h-[31px] rounded-full p-[2px] transition-colors relative shrink-0 ml-3 ${
                      activeLog.didNotWork ? 'bg-[#FF9F0A]' : 'bg-[#39393D]'
                    }`}
                  >
                    <div
                      className={`w-[27px] h-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.25)] transition-transform duration-200 ${
                        activeLog.didNotWork ? 'translate-x-[20px]' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {activeLog.didNotWork ? (
                <div className="text-center py-10 px-5 rounded-[20px] bg-[#1C1C1E] border border-[#FF9F0A]/30 space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-full bg-[#FF9F0A]/15 border border-[#FF9F0A]/30 flex items-center justify-center text-[#FF9F0A]">
                    <CalendarOff className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[17px] font-bold text-white">Day Off Logged</h3>
                    <p className="text-[13px] text-[#8E8E93] max-w-xs mx-auto leading-relaxed">
                      {formatDisplayDate(currentDate)} is marked as <strong className="text-white">Did Not Work</strong>. All units are cleared and total hours are set to <strong className="text-white">0.0 hrs</strong> for your weekly report.
                    </p>
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleToggleDidNotWork}
                      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0A84FF] bg-[#2C2C2E] hover:bg-[#3A3A3C] border border-[#0A84FF]/30 px-4 py-2 rounded-full active:scale-95 transition-all cursor-pointer"
                    >
                      <span>Switch Back to Working Day</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* iOS Shift Hours Tracker */}
                  <TimeSectionEditor
                    time={activeLog.time}
                    onTimeChange={handleTimeChange}
                  />

                  {/* iOS Units List Section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93]">
                        Units Serviced ({(activeLog.units || []).length})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCopyFromYesterday}
                          className="inline-flex items-center gap-1 py-1 px-2.5 bg-[#2C2C2E] hover:bg-[#3A3A3C] text-[#0A84FF] border border-[#0A84FF]/30 font-semibold rounded-full text-[12px] active:scale-95 transition-all shadow-sm cursor-pointer"
                          title="Copy unit numbers, paint color & scope from previous day without photos"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Yesterday</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleAddUnit}
                          className="inline-flex items-center gap-1 py-1 px-3 bg-[#0A84FF] hover:bg-[#0071E3] text-white font-semibold rounded-full text-[13px] active:scale-95 transition-all shadow-sm cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Unit</span>
                        </button>
                      </div>
                    </div>

                    {(activeLog.units || []).length > 0 ? (
                      <div className="space-y-3">
                        {(activeLog.units || []).map((unit) => (
                          <UnitWorkCard
                            key={unit.id}
                            unit={unit}
                            onUpdateUnit={handleUpdateUnit}
                            onDeleteUnit={handleDeleteUnit}
                            onOpenPhotoViewer={(photo, unitLabel) => setViewingPhoto({ photo, unitLabel })}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-10 px-4 rounded-[20px] bg-[#1C1C1E] border border-[#2C2C2E] space-y-2">
                        <div className="w-12 h-12 mx-auto rounded-full bg-[#2C2C2E] flex items-center justify-center text-[#8E8E93]">
                          <Paintbrush className="w-6 h-6" />
                        </div>
                        <h3 className="text-[15px] font-semibold text-white">No Units Logged Today</h3>
                        <p className="text-[13px] text-[#8E8E93] max-w-xs mx-auto">
                          Snap damage photos before you start, patch and roll paint, snap finished photos, clean floors, and log completion.
                        </p>
                        <div className="pt-2 flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={handleCopyFromYesterday}
                            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0A84FF] bg-[#2C2C2E] hover:bg-[#3A3A3C] border border-[#0A84FF]/30 px-3.5 py-2 rounded-full shadow transition-all active:scale-95 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy from Yesterday</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleAddUnit}
                            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white bg-[#0A84FF] hover:bg-[#0071E3] px-4 py-2 rounded-full shadow transition-all active:scale-95 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Add Unit</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Submit Day Button */}
                  {(activeLog.units || []).length > 0 && activeLog.status !== 'Submitted' && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleSubmitDay}
                        className="w-full py-3.5 bg-[#30D158] hover:bg-[#28B84D] text-black font-bold rounded-[14px] text-[15px] active:scale-[0.98] transition-all shadow flex items-center justify-center gap-2"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Complete & Submit Today's Shift</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'weekly' && (
            <div className="animate-in fade-in duration-200">
              <WeeklyReportTab
                currentDate={currentDate}
                logs={logs}
                selectedWeekStart={selectedWeekStart}
                onSelectWeekStart={setSelectedWeekStart}
                onWeekChange={setSelectedWeekStart}
                profile={auth.user}
                onSelectDate={(d) => {
                  setCurrentDate(d);
                  setActiveTab('today');
                }}
                onOpenPhotoViewer={(p, l) => setViewingPhoto({ photo: p, unitLabel: l })}
                onSaveLogs={(newLogs) => setLogs(newLogs)}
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
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="pt-1">
                <h1 className="text-[28px] font-extrabold tracking-tight text-white leading-none">
                  Settings
                </h1>
                <p className="text-[13px] text-[#8E8E93] mt-1">
                  Technician profile, supervisor destination & local data
                </p>
              </div>

              {/* Open full Settings sheet */}
              <div className="bg-[#1C1C1E] rounded-[16px] border border-[#2C2C2E] p-4 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-[#0A84FF]/20 border border-[#0A84FF]/30 flex items-center justify-center text-[#0A84FF] font-bold text-lg">
                    {auth.user.workerName ? auth.user.workerName.charAt(0) : 'C'}
                  </div>
                  <div>
                    <h3 className="text-[17px] font-semibold text-white">
                      {auth.user.workerName || 'Coleby Braddy'}
                    </h3>
                    <p className="text-[13px] text-[#8E8E93]">
                      Supervisor: {auth.user.bossName || 'Jermaine'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="w-full py-3 bg-[#0A84FF] hover:bg-[#0071E3] text-white font-semibold rounded-[12px] text-[15px] active:scale-95 transition-all text-center"
                >
                  Edit Technician & Boss Settings
                </button>
              </div>

              {/* Help & Tutorial Card */}
              <div>
                <span className="text-[13px] font-semibold uppercase tracking-wider text-[#0A84FF] px-3 mb-1.5 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" /> App Guide & Help
                </span>
                <div className="bg-[#1C1C1E] rounded-[16px] border border-[#2C2C2E] overflow-hidden divide-y divide-[#2C2C2E]">
                  <button
                    type="button"
                    onClick={() => setIsTutorialOpen(true)}
                    className="w-full p-4 text-left flex items-center justify-between text-[15px] text-white hover:bg-[#2C2C2E]/50 cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <HelpCircle className="w-5 h-5 text-[#0A84FF]" />
                      <div>
                        <span className="font-semibold block">Interactive App Tutorial</span>
                        <span className="text-[12px] text-[#8E8E93]">How to track shifts, log units, count photos & export to boss</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
                  </button>
                </div>
              </div>

              {/* Data Recovery & Backups Card */}
              <div>
                <span className="text-[13px] font-semibold uppercase tracking-wider text-[#30D158] px-3 mb-1.5 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Data Recovery & Safety
                </span>
                <div className="bg-[#1C1C1E] rounded-[16px] border border-[#2C2C2E] overflow-hidden divide-y divide-[#2C2C2E]">
                  <button
                    type="button"
                    onClick={handleRestoreUnit1324}
                    className="w-full p-4 text-left flex items-center justify-between text-[15px] text-[#30D158] hover:bg-[#30D158]/10"
                  >
                    <div className="flex items-center gap-3">
                      <History className="w-5 h-5 text-[#30D158]" />
                      <div>
                        <span className="font-semibold block">Restore Unit 1324 (Monday Oct 26)</span>
                        <span className="text-[12px] text-[#8E8E93]">Recovers your 7.5 hrs, Unit 1324 & 4 real photos</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="w-full p-4 text-left flex items-center justify-between text-[15px] text-white hover:bg-[#2C2C2E]/40"
                  >
                    <span>View Safety Snapshots & Rollbacks</span>
                    <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="w-full p-4 text-left flex items-center justify-between text-[15px] text-[#FF453A] hover:bg-[#FF453A]/10"
                  >
                    <span>Reset Options & Delete Account...</span>
                    <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* iOS Native Bottom Tab Bar (`UITabBar`) */}
        <nav className="fixed bottom-0 inset-x-0 z-30 h-[76px] pb-5 px-6 bg-[#1C1C1E]/85 backdrop-blur-xl border-t border-[#38383A] flex items-center justify-around select-none">
          {/* Tab 1: Today */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className={`flex flex-col items-center justify-center gap-1 active:scale-95 transition-all ${
              activeTab === 'today' ? 'text-[#0A84FF]' : 'text-[#8E8E93] hover:text-[#D1D1D6]'
            }`}
          >
            <Clock className="w-6 h-6 stroke-[2]" />
            <span className="text-[10px] font-semibold tracking-tight">Today</span>
          </button>

          {/* Tab 2: Weekly Report */}
          <button
            type="button"
            onClick={() => setActiveTab('weekly')}
            className={`flex flex-col items-center justify-center gap-1 active:scale-95 transition-all ${
              activeTab === 'weekly' ? 'text-[#0A84FF]' : 'text-[#8E8E93] hover:text-[#D1D1D6]'
            }`}
          >
            <FileText className="w-6 h-6 stroke-[2]" />
            <span className="text-[10px] font-semibold tracking-tight">Weekly Report</span>
          </button>

          {/* Tab 3: Settings */}
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex flex-col items-center justify-center gap-1 active:scale-95 transition-all ${
              activeTab === 'settings' ? 'text-[#0A84FF]' : 'text-[#8E8E93] hover:text-[#D1D1D6]'
            }`}
          >
            <SettingsIcon className="w-6 h-6 stroke-[2]" />
            <span className="text-[10px] font-semibold tracking-tight">Settings</span>
          </button>
        </nav>

        {/* iOS Home Indicator Bar */}
        <div className="absolute bottom-1 inset-x-0 flex justify-center pointer-events-none z-40">
          <div className="w-32 h-1 bg-white/40 rounded-full" />
        </div>

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed top-14 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
            <div className="bg-[#2C2C2E]/90 text-white text-[13px] font-medium px-4 py-2 rounded-full shadow-2xl backdrop-blur-md border border-[#38383A] flex items-center gap-2 animate-in fade-in slide-in-from-top-3 duration-200">
              <span className="w-2 h-2 rounded-full bg-[#30D158]" />
              <span>{toastMessage}</span>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#000000] flex items-center justify-center p-0 lg:p-6 overflow-x-hidden">
      {/* If Frame View is active on Desktop, render inside an authentic iPhone 16 chassis */}
      {isMobileFrameView ? (
        <div className="relative w-full max-w-[430px] h-[100dvh] lg:h-[880px] lg:rounded-[54px] lg:shadow-[0_25px_70px_rgba(0,0,0,0.85)] lg:border-[10px] lg:border-[#2C2C2E] overflow-hidden bg-black flex flex-col">
          {/* iPhone Dynamic Island */}
          <div className="hidden lg:flex absolute top-3 inset-x-0 justify-center z-40 pointer-events-none">
            <div className="w-28 h-7 bg-black rounded-full flex items-center justify-between px-3 border border-white/10 shadow-md">
              <div className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-white/10" />
              <div className="w-2 h-2 rounded-full bg-emerald-500/80" />
            </div>
          </div>

          {renderAppContent()}
        </div>
      ) : (
        /* Wide Mode for Desktop Full-Screen viewing */
        <div className="w-full max-w-5xl h-[100dvh] lg:h-[90vh] bg-black lg:rounded-[24px] lg:border border-[#2C2C2E] overflow-hidden shadow-2xl flex flex-col">
          {renderAppContent()}
        </div>
      )}

      {/* Hidden print element for direct browser print dialog if user ever presses window.print() */}
      <WeeklyPrintView
        dates={getWeekRange(selectedWeekStart).dates}
        logs={logs}
        profile={auth.user}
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
