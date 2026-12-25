import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Mail,
  Copy,
  Check,
  Clock,
  UserCheck,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  Smartphone,
} from 'lucide-react';
import { DailyWorkLog, UserAccount, UnitPhoto } from '../types/worklog';
import { getWeekRange, shiftWeek, formatShortDate, formatTime12h } from '../utils/dateUtils';
import { generateBossEmailContent, normalizeISODate } from '../utils/storage';
import { ReportPreviewModal } from './ReportPreviewModal';
import { downloadOrShareWeeklyPdf } from '../utils/pdfGenerator';
import { downloadStandaloneHtmlReport } from '../utils/htmlReportGenerator';

interface WeeklyReportTabProps {
  currentDate?: string;
  logs: DailyWorkLog[];
  profile: UserAccount;
  selectedWeekStart?: string;
  onWeekChange?: (weekStart: string) => void;
  onSelectWeekStart?: (weekStart: string) => void;
  onSelectDate?: (dateStr: string) => void;
  onOpenPhotoViewer?: (photo: UnitPhoto, unitLabel: string) => void;
  onSaveLogs?: (logs: DailyWorkLog[]) => void;
  onOpenAuth?: () => void;
  onUpdateProfile?: (updated: UserAccount) => void;
}

export const WeeklyReportTab: React.FC<WeeklyReportTabProps> = ({
  currentDate = '',
  logs,
  profile,
  selectedWeekStart,
  onWeekChange,
  onSelectWeekStart,
  onSelectDate,
  onOpenPhotoViewer,
  onSaveLogs,
  onUpdateProfile,
}) => {
  const [internalWeekStart, setInternalWeekStart] = useState<string>(() => {
    return selectedWeekStart || getWeekRange(currentDate || new Date()).start;
  });

  const weekStart = selectedWeekStart || internalWeekStart;
  const setWeekStart = (w: string) => {
    setInternalWeekStart(w);
    if (onWeekChange) onWeekChange(w);
    if (onSelectWeekStart) onSelectWeekStart(w);
  };

  const [expandedDay, setExpandedDay] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [showSignoffModal, setShowSignoffModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showEditBossModal, setShowEditBossModal] = useState(false);
  const [bossNameInput, setBossNameInput] = useState(profile.bossName || 'Jermaine');
  const [bossEmailInput, setBossEmailInput] = useState(profile.bossEmail || 'tbrrabbitbiz@gmail.com');
  const [signerName, setSignerName] = useState(profile.bossName);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfDownloadedStatus, setPdfDownloadedStatus] = useState<string | null>(null);
  const [htmlDownloadedStatus, setHtmlDownloadedStatus] = useState<string | null>(null);

  useEffect(() => {
    setBossNameInput(profile.bossName || '');
    setBossEmailInput(profile.bossEmail || '');
    setSignerName(profile.bossName || '');
  }, [profile.bossName, profile.bossEmail]);

  const handleSaveBossInfo = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedUser: UserAccount = {
      ...profile,
      bossName: bossNameInput.trim() || 'Supervisor',
      bossEmail: bossEmailInput.trim(),
    };
    if (onUpdateProfile) {
      onUpdateProfile(updatedUser);
    }
    setShowEditBossModal(false);
  };

  const weekRange = getWeekRange(weekStart);
  const dates = weekRange.dates;

  const handlePrevWeek = () => setWeekStart(shiftWeek(weekStart, -1));
  const handleNextWeek = () => setWeekStart(shiftWeek(weekStart, 1));
  const handleCurrentWeek = () => setWeekStart(getWeekRange(new Date()).start);

  let totalHours = 0;
  let totalOvertime = 0;
  let totalUnitsCount = 0;
  let totalPhotosCount = 0;

  dates.forEach((dateStr) => {
    const log = logs.find((l) => normalizeISODate(l.date) === dateStr);
    if (log && !log.didNotWork) {
      const hrs = Number(log.time?.totalHours) || 0;
      const ot = Number(log.time?.overtimeHours) || 0;
      const safeUnits = Array.isArray(log.units) ? log.units : [];
      totalHours += hrs;
      totalOvertime += ot;
      totalUnitsCount += safeUnits.length;
      safeUnits.forEach((u) => {
        totalPhotosCount += Array.isArray(u.photos) ? u.photos.length : 0;
      });
    }
  });

  const isWeekApproved = dates.some((d) => {
    const l = logs.find((item) => normalizeISODate(item.date) === d);
    return l?.status === 'Approved';
  });

  const handleDownloadHtmlReport = () => {
    try {
      downloadStandaloneHtmlReport({
        dates,
        logs,
        profile,
        supervisorSignature: isWeekApproved
          ? {
              signedBy: signerName || profile.bossName,
              signedAt: new Date().toISOString(),
            }
          : undefined,
      });
      setHtmlDownloadedStatus('Saved Web Report');
      setTimeout(() => setHtmlDownloadedStatus(null), 3000);
    } catch (err) {
      console.error('Failed to export HTML report:', err);
      setHtmlDownloadedStatus('Failed');
      setTimeout(() => setHtmlDownloadedStatus(null), 3000);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setIsDownloadingPdf(true);
      setPdfDownloadedStatus('Building PDF...');
      const res = await downloadOrShareWeeklyPdf({
        dates,
        logs,
        profile,
        supervisorSignature: isWeekApproved
          ? {
              signedBy: signerName || profile.bossName,
              signedAt: new Date().toISOString(),
            }
          : undefined,
      });
      setPdfDownloadedStatus(res.shared ? 'Shared' : 'Saved PDF');
      setTimeout(() => setPdfDownloadedStatus(null), 3000);
    } catch (err) {
      console.error('Error generating PDF:', err);
      setPdfDownloadedStatus('Export failed');
      setTimeout(() => setPdfDownloadedStatus(null), 3000);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleEmailBoss = () => {
    const emailData = generateBossEmailContent(dates, logs, profile);
    window.location.href = emailData.mailtoUrl;
  };

  const handleCopySummary = () => {
    const emailData = generateBossEmailContent(dates, logs, profile);
    navigator.clipboard.writeText(emailData.body);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2500);
  };

  const handleApproveWeek = () => {
    const updated = logs.map((l) => {
      if (dates.includes(normalizeISODate(l.date))) {
        return {
          ...l,
          status: 'Approved' as const,
          supervisorSignature: {
            signedBy: signerName || profile.bossName,
            signedAt: new Date().toISOString(),
          },
        };
      }
      return l;
    });

    if (onSaveLogs) {
      onSaveLogs(updated);
    }
    setShowSignoffModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Week Picker Bar */}
      <section className="fl-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <button
            type="button"
            onClick={handlePrevWeek}
            aria-label="Previous Week"
            className="min-w-[42px] min-h-[42px] rounded-xl bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-accent flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
          </button>

          <div className="text-center sm:text-left">
            <span className="text-xs font-semibold text-fl-muted block">Work Week</span>
            <h1 className="text-lg font-extrabold text-fl-text tracking-tight">
              {formatShortDate(dates[0])} – {formatShortDate(dates[6])}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleNextWeek}
            aria-label="Next Week"
            className="min-w-[42px] min-h-[42px] rounded-xl bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-accent flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5 stroke-[2.2]" />
          </button>
        </div>

        <div className="flex items-center gap-2 justify-end">
          <button
            type="button"
            onClick={handleCurrentWeek}
            className="min-h-[42px] px-4 py-2 text-xs font-semibold text-fl-text bg-fl-surface-2 hover:bg-fl-surface-hover rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            This Week
          </button>

          {isWeekApproved ? (
            <span className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-fl-success-soft text-fl-success text-xs font-bold rounded-xl whitespace-nowrap">
              <Check className="w-4 h-4 stroke-[2.8]" />
              Approved
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setShowSignoffModal(true)}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 bg-fl-success hover:opacity-95 text-white text-xs font-bold rounded-xl active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <UserCheck className="w-4 h-4 stroke-[2.2]" />
              Sign Off
            </button>
          )}
        </div>
      </section>

      {/* Weekly KPI Strip */}
      <section className="grid grid-cols-3 gap-3">
        <div className="fl-card rounded-2xl p-4 text-center">
          <span className="text-xs font-medium text-fl-muted block">Total Hours</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-fl-text font-mono-numbers tracking-tight block mt-1">
            {totalHours.toFixed(1)}
          </span>
          <span className="text-[11px] text-fl-muted block mt-0.5">
            {totalOvertime > 0 ? `+${totalOvertime.toFixed(1)}h OT` : 'Regular time'}
          </span>
        </div>

        <div className="fl-card rounded-2xl p-4 text-center">
          <span className="text-xs font-medium text-fl-muted block">Units Serviced</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-fl-accent font-mono-numbers tracking-tight block mt-1">
            {totalUnitsCount}
          </span>
          <span className="text-[11px] text-fl-muted block mt-0.5">Logged units</span>
        </div>

        <div className="fl-card rounded-2xl p-4 text-center">
          <span className="text-xs font-medium text-fl-muted block">Photo Proofs</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-fl-success font-mono-numbers tracking-tight block mt-1">
            {totalPhotosCount}
          </span>
          <span className="text-[11px] text-fl-muted block mt-0.5">Before & after</span>
        </div>
      </section>

      {/* Responsive 2-Column Layout on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Supervisor & Export Actions */}
        <div className="lg:col-span-5 space-y-5">
          {/* Supervisor Card */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-fl-text">Supervisor & Email</h2>
              <button
                type="button"
                onClick={() => setShowEditBossModal(true)}
                className="text-xs font-semibold text-fl-accent hover:underline cursor-pointer"
              >
                Edit
              </button>
            </div>

            <div className="fl-card rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-fl-accent-soft text-fl-accent flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-bold text-fl-text block truncate">
                    {profile.bossName || 'Jermaine'}
                  </span>
                  <span className="text-xs text-fl-muted font-mono-numbers block truncate mt-0.5">
                    {profile.bossEmail || 'tbrrabbitbiz@gmail.com'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowEditBossModal(true)}
                className="min-h-[40px] px-3.5 py-1.5 bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-accent text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
              >
                Edit Boss
              </button>
            </div>
          </section>

          {/* Export Actions */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-fl-text">Export & Send Report</h2>
              <span className="text-xs font-medium text-fl-success">12-Hour Format</span>
            </div>

            <div className="fl-card rounded-2xl overflow-hidden divide-y divide-fl-border">
              {/* Primary Action: PDF */}
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="w-full min-h-[64px] px-4 py-3.5 text-left flex items-center justify-between gap-3 bg-fl-accent-soft/60 hover:bg-fl-accent-soft transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fl-accent text-fl-accent-fg flex items-center justify-center shrink-0">
                    <Download className="w-4 h-4 stroke-[2.4]" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-bold text-fl-text block">
                      Download PDF Report
                    </span>
                    <span className="text-xs text-fl-muted block truncate">
                      12-hr timesheet + unit photos · Recommended
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  {isDownloadingPdf ? (
                    <Loader2 className="w-4 h-4 text-fl-accent animate-spin" />
                  ) : pdfDownloadedStatus ? (
                    <span className="text-xs font-semibold text-fl-success flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      {pdfDownloadedStatus}
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-fl-accent whitespace-nowrap">Get PDF</span>
                  )}
                </div>
              </button>

              {/* Email */}
              <button
                type="button"
                onClick={handleEmailBoss}
                className="w-full min-h-[60px] px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fl-success-soft text-fl-success flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-fl-text block">
                      Email {profile.bossName}
                    </span>
                    <span className="text-xs text-fl-muted block truncate">
                      {profile.bossEmail || 'Full 12-hr timesheet in email body'}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
              </button>

              {/* SMS Copy */}
              <button
                type="button"
                onClick={handleCopySummary}
                className="w-full min-h-[60px] px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fl-warning-soft text-fl-warning flex items-center justify-center shrink-0">
                    <Copy className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-fl-text block">
                      Copy for SMS / Text
                    </span>
                    <span className="text-xs text-fl-muted block truncate">
                      12-hour breakdown ready to paste
                    </span>
                  </div>
                </div>
                {copiedText ? (
                  <span className="text-xs font-semibold text-fl-success flex items-center gap-1 shrink-0">
                    <Check className="w-3.5 h-3.5" />
                    Copied
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-fl-accent shrink-0">Copy</span>
                )}
              </button>

              {/* View & Print */}
              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                className="w-full min-h-[60px] px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fl-surface-2 text-fl-text-secondary flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-fl-text block">
                      Preview & Print Full Report
                    </span>
                    <span className="text-xs text-fl-muted block truncate">
                      Review all pages & unstretched photos
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
              </button>

              {/* HTML File */}
              <button
                type="button"
                onClick={handleDownloadHtmlReport}
                className="w-full min-h-[60px] px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fl-surface-2 text-fl-muted flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-fl-text block">
                      Save Web Report (.html)
                    </span>
                    <span className="text-xs text-fl-muted block truncate">
                      Offline interactive HTML backup with 12-hr times
                    </span>
                  </div>
                </div>
                <div className="shrink-0">
                  {htmlDownloadedStatus ? (
                    <span className="text-xs font-semibold text-fl-success flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      {htmlDownloadedStatus}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-fl-muted">Save</span>
                  )}
                </div>
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Day-by-Day Breakdown */}
        <section className="lg:col-span-7 space-y-2">
          <div className="px-1">
            <h2 className="text-sm font-bold text-fl-text">Daily Breakdown & Units</h2>
          </div>

          <div className="fl-card rounded-2xl overflow-hidden divide-y divide-fl-border">
            {dates.map((dateStr) => {
              const log = logs.find((l) => normalizeISODate(l.date) === dateStr);
              const isExpanded = expandedDay === dateStr;
              const [y, m, d] = dateStr.split('-').map(Number);
              const dayObj = new Date(y, m - 1, d);
              const dayName = dayObj.toLocaleDateString('en-US', { weekday: 'short' });
              const monthDay = dayObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

              const isDayOff = Boolean(log?.didNotWork);
              const hours = isDayOff ? 0 : Number(log?.time?.totalHours) || 0;
              const units = isDayOff ? [] : Array.isArray(log?.units) ? log.units : [];
              const hasActivity = !isDayOff && (hours > 0 || units.length > 0);

              return (
                <div key={dateStr}>
                  <button
                    type="button"
                    onClick={() => setExpandedDay(isExpanded ? null : dateStr)}
                    className="w-full min-h-[64px] px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-fl-surface-2/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center text-center font-mono-numbers shrink-0 ${
                          hasActivity
                            ? 'bg-fl-accent-soft text-fl-accent'
                            : isDayOff
                            ? 'bg-fl-warning-soft text-fl-warning'
                            : 'bg-fl-surface-2 text-fl-muted'
                        }`}
                      >
                        <span className="text-[10px] font-bold leading-none">{dayName.slice(0, 3)}</span>
                        <span className="text-xs font-extrabold leading-none mt-0.5">{dayObj.getDate()}</span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-fl-text">{monthDay}</span>
                          {isDayOff ? (
                            <span className="text-xs font-semibold text-fl-warning">· Did Not Work</span>
                          ) : (
                            log?.status === 'Approved' && (
                              <span className="text-xs font-semibold text-fl-success">· Approved</span>
                            )
                          )}
                        </div>
                        <span className="text-xs text-fl-muted block truncate mt-0.5">
                          {hasActivity
                            ? `${formatTime12h(log?.time?.startTime)} – ${formatTime12h(log?.time?.endTime)} · ${units.length} unit${
                                units.length === 1 ? '' : 's'
                              }`
                            : isDayOff
                            ? 'Did Not Work · 0.0 hrs'
                            : 'Off Duty'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-sm font-extrabold font-mono-numbers text-fl-text">
                        {hours > 0 ? `${hours.toFixed(1)}h` : '—'}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-fl-muted" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-fl-muted" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-3 bg-fl-surface-2/40 border-t border-fl-border space-y-3">
                      {hasActivity && log?.time && (
                        <div className="flex justify-between items-center text-xs text-fl-text-secondary pb-2 border-b border-fl-border">
                          <div className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-fl-muted" />
                            <span className="font-mono-numbers">
                              {formatTime12h(log.time.startTime)} – {formatTime12h(log.time.endTime)} (
                              {(log.time.lunchDeductionMinutes ?? 30) === 0
                                ? 'No'
                                : `${log.time.lunchDeductionMinutes ?? 30}m`}{' '}
                              lunch)
                            </span>
                          </div>
                          <span className="font-bold text-fl-text font-mono-numbers">
                            {(Number(log.time.totalHours) || 0).toFixed(1)} net hrs
                          </span>
                        </div>
                      )}

                      {units.length > 0 ? (
                        <div className="space-y-3">
                          {units.map((unit) => {
                            const safePhotos = Array.isArray(unit.photos) ? unit.photos : [];
                            const before = safePhotos.filter((p) => p.type === 'before');
                            const after = safePhotos.filter((p) => p.type === 'after');

                            return (
                              <div
                                key={unit.id}
                                className="p-3.5 bg-fl-surface rounded-xl border border-fl-border space-y-2"
                              >
                                <div className="flex flex-wrap justify-between items-baseline gap-2">
                                  <span className="text-sm font-bold text-fl-text">
                                    {unit.unitNumber || 'Unit'}
                                  </span>
                                  <div className="flex items-center gap-2 text-xs text-fl-muted">
                                    {unit.startTime && (
                                      <span className="font-mono-numbers font-semibold text-fl-accent">
                                        {formatTime12h(unit.startTime)} – {formatTime12h(unit.endTime)}
                                      </span>
                                    )}
                                    {unit.paintColor && <span>· {unit.paintColor}</span>}
                                  </div>
                                </div>
                                {unit.notes && (
                                  <p className="text-xs text-fl-muted leading-relaxed">{unit.notes}</p>
                                )}

                                {(before.length > 0 || after.length > 0) && (
                                  <div className="space-y-1.5 pt-1">
                                    <div className="text-[11px] font-medium text-fl-muted">
                                      Photos ({before.length + after.length}) · Tap to expand
                                    </div>

                                    <div className="flex gap-2 overflow-x-auto pb-1">
                                      {before.map((p, idx) => (
                                        <div
                                          key={p.id}
                                          onClick={() =>
                                            onOpenPhotoViewer &&
                                            onOpenPhotoViewer(p, `${unit.unitNumber} (Before #${idx + 1})`)
                                          }
                                          className="w-16 h-16 rounded-lg overflow-hidden bg-black border border-fl-danger/50 shrink-0 cursor-pointer relative active:scale-95 transition-transform"
                                        >
                                          <img src={p.dataUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                                          <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[9px] text-white font-semibold text-center py-0.5">
                                            Before #{idx + 1}
                                          </span>
                                        </div>
                                      ))}
                                      {after.map((p, idx) => (
                                        <div
                                          key={p.id}
                                          onClick={() =>
                                            onOpenPhotoViewer &&
                                            onOpenPhotoViewer(p, `${unit.unitNumber} (After #${idx + 1})`)
                                          }
                                          className="w-16 h-16 rounded-lg overflow-hidden bg-black border border-fl-success/50 shrink-0 cursor-pointer relative active:scale-95 transition-transform"
                                        >
                                          <img src={p.dataUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                                          <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[9px] text-white font-semibold text-center py-0.5">
                                            After #{idx + 1}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-fl-muted text-center py-2 text-xs">
                          {isDayOff ? 'Marked as Did Not Work (0.0 hrs).' : 'No units recorded for this day.'}
                        </p>
                      )}

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => onSelectDate && onSelectDate(dateStr)}
                          className="text-xs font-semibold text-fl-accent hover:underline cursor-pointer"
                        >
                          Edit This Day's Log →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Supervisor Sign-Off Modal */}
      {showSignoffModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in duration-150 p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-fl-surface rounded-t-3xl sm:rounded-2xl border border-fl-border p-5 space-y-4 shadow-2xl">
            <div className="w-10 h-1 rounded-full bg-fl-border-strong mx-auto sm:hidden" />

            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-fl-text tracking-tight">
                Supervisor Approval
              </h3>
              <p className="text-xs text-fl-muted">
                Approve {totalHours.toFixed(1)} hours and {totalUnitsCount} completed units for {dates[0]} to {dates[6]}.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-fl-muted block">
                Supervisor Name
              </label>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="e.g. Jermaine"
                className="w-full min-h-[44px] px-3.5 bg-fl-surface-2 rounded-xl text-sm text-fl-text border border-fl-border focus:outline-none focus:border-fl-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowSignoffModal(false)}
                className="min-h-[44px] rounded-xl bg-fl-surface-2 text-fl-text font-semibold text-sm hover:bg-fl-surface-hover transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApproveWeek}
                className="min-h-[44px] rounded-xl bg-fl-success text-white font-bold text-sm hover:opacity-95 transition-all cursor-pointer"
              >
                Sign & Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Multi-Page Interactive Preview Modal */}
      {showPreviewModal && (
        <ReportPreviewModal
          isOpen={showPreviewModal}
          dates={dates}
          logs={logs}
          profile={profile}
          supervisorSignature={
            isWeekApproved
              ? {
                  signedBy: signerName || profile.bossName,
                  signedAt: new Date().toISOString(),
                }
              : undefined
          }
          onClose={() => setShowPreviewModal(false)}
          onPrint={() => window.print()}
          onUpdateProfile={onUpdateProfile}
        />
      )}

      {/* Edit Supervisor & Email Modal */}
      {showEditBossModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in duration-150 p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-fl-surface border-t sm:border border-fl-border rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="pt-3 pb-1 flex justify-center sm:hidden">
              <div className="w-10 h-1 rounded-full bg-fl-border-strong" />
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 border-b border-fl-border">
              <button
                type="button"
                onClick={() => setShowEditBossModal(false)}
                className="text-sm font-medium text-fl-muted hover:text-fl-text cursor-pointer"
              >
                Cancel
              </button>
              <span className="text-base font-bold text-fl-text">Edit Supervisor</span>
              <button
                type="button"
                onClick={handleSaveBossInfo}
                className="text-sm font-bold text-fl-accent hover:opacity-80 cursor-pointer"
              >
                Save
              </button>
            </div>

            <form onSubmit={handleSaveBossInfo} className="p-5 space-y-4">
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-fl-muted block">Boss Name</label>
                  <input
                    type="text"
                    required
                    value={bossNameInput}
                    onChange={(e) => setBossNameInput(e.target.value)}
                    placeholder="e.g. Jermaine"
                    className="w-full min-h-[44px] px-3.5 bg-fl-surface-2 rounded-xl text-sm text-fl-text border border-fl-border focus:outline-none focus:border-fl-accent"
                    autoFocus
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-fl-muted block">Boss Email</label>
                  <input
                    type="email"
                    required
                    value={bossEmailInput}
                    onChange={(e) => setBossEmailInput(e.target.value)}
                    placeholder="tbrrabbitbiz@gmail.com"
                    className="w-full min-h-[44px] px-3.5 bg-fl-surface-2 rounded-xl text-sm text-fl-text border border-fl-border focus:outline-none focus:border-fl-accent"
                  />
                </div>
              </div>

              <p className="text-xs text-fl-muted leading-relaxed">
                This supervisor name and email will appear on all weekly reports, PDF timesheets, HTML exports, and 1-tap emails.
              </p>

              <button
                type="submit"
                className="w-full min-h-[46px] py-2.5 bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                Update Supervisor & Email
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
