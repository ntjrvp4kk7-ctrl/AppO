import React, { useState } from 'react';
import {
  Trash2,
  Check,
  ChevronRight,
  ShieldCheck,
  Database,
  History,
  Download,
  AlertTriangle,
  BookOpen,
  UserX,
  HelpCircle,
  Palette,
  Sun,
  Moon,
  LayoutGrid,
  ScanSearch,
} from 'lucide-react';
import { UserAccount, DailyWorkLog } from '../types/worklog';
import {
  getSavedSnapshots,
  restoreFromSnapshot,
  WorkLogSnapshot,
} from '../utils/storage';
import { APP_THEMES, APP_LAYOUTS, AppThemeId, AppLayoutId } from '../utils/theme';

interface SettingsModalProps {
  isOpen: boolean;
  profile: UserAccount;
  isLoggedIn: boolean;
  activeLayout?: AppLayoutId;
  onSelectLayout?: (layoutId: AppLayoutId) => void;
  activeTheme?: AppThemeId;
  onSelectTheme?: (themeId: AppThemeId) => void;
  autoDescribePhotos?: boolean;
  onToggleAutoDescribePhotos?: () => void;
  onClose: () => void;
  onSaveProfile: (profile: UserAccount) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onRestoreUnit1324: () => void;
  onClearAllData: () => void;
  onRestoreSnapshotLogs: (logs: DailyWorkLog[]) => void;
  onOpenTutorial?: () => void;
  onDeleteAccount?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  profile,
  isLoggedIn,
  activeLayout = 'split',
  onSelectLayout,
  activeTheme = 'daylight',
  onSelectTheme,
  autoDescribePhotos = true,
  onToggleAutoDescribePhotos,
  onClose,
  onSaveProfile,
  onOpenAuth,
  onLogout,
  onRestoreUnit1324,
  onClearAllData,
  onRestoreSnapshotLogs,
  onOpenTutorial,
  onDeleteAccount,
}) => {
  const [form, setForm] = useState<UserAccount>({ ...profile });
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showSnapshots, setShowSnapshots] = useState(false);
  const [snapshots, setSnapshots] = useState<WorkLogSnapshot[]>(() => getSavedSnapshots());
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setForm({ ...profile });
      setSnapshots(getSavedSnapshots());
      setShowClearConfirm(false);
      setShowDeleteAccountConfirm(false);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(form);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 450);
  };

  const handleDownloadBackup = () => {
    try {
      const logsRaw = localStorage.getItem('paint_patch_worklog_v3') || '[]';
      const blob = new Blob([logsRaw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fieldlog_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Could not download backup file', e);
    }
  };

  const handleRollback = (snap: WorkLogSnapshot) => {
    const restored = restoreFromSnapshot(snap.id);
    if (restored) {
      onRestoreSnapshotLogs(restored);
      setShowSnapshots(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in duration-150 p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-fl-surface border-t sm:border border-fl-border rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        <div className="pt-3 pb-1 flex justify-center sm:hidden">
          <div className="w-10 h-1 rounded-full bg-fl-border-strong" />
        </div>

        {/* Navigation Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-fl-border bg-fl-surface">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-1 text-sm font-medium text-fl-muted hover:text-fl-text transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <span className="text-base font-bold text-fl-text tracking-tight">
            Settings
          </span>
          <button
            type="button"
            onClick={handleSubmit}
            className="min-h-[40px] px-1 text-sm text-fl-accent font-bold hover:opacity-80 transition-opacity flex items-center gap-1 cursor-pointer"
          >
            {savedSuccess ? (
              <span className="text-fl-success flex items-center gap-1">
                <Check className="w-4 h-4" /> Saved
              </span>
            ) : (
              'Done'
            )}
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-6 bg-fl-bg">
          {/* Workspace Layout Switcher */}
          {onSelectLayout && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-fl-muted px-1 flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-fl-accent" />
                <span>Workspace Layout</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {APP_LAYOUTS.map((layout) => {
                  const selected = layout.id === activeLayout;
                  return (
                    <button
                      key={layout.id}
                      type="button"
                      onClick={() => onSelectLayout(layout.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-fl-accent ring-2 ring-fl-accent/25 bg-fl-accent-soft'
                          : 'border-fl-border bg-fl-surface hover:border-fl-border-strong'
                      }`}
                    >
                      <span className="text-xs font-bold text-fl-text block truncate">
                        {layout.name}
                      </span>
                      <span className="text-[11px] text-fl-muted block truncate mt-0.5">
                        {layout.bestFor}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Auto-Describe Uploaded Photos Option */}
          {onToggleAutoDescribePhotos && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-fl-muted px-1 flex items-center gap-1.5">
                <ScanSearch className="w-3.5 h-3.5 text-fl-accent" />
                <span>Photo Inspection</span>
              </div>
              <div
                role="switch"
                aria-checked={autoDescribePhotos}
                tabIndex={0}
                onClick={onToggleAutoDescribePhotos}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleAutoDescribePhotos();
                  }
                }}
                className="bg-fl-surface rounded-2xl border border-fl-border p-4 flex items-center justify-between gap-3 cursor-pointer select-none"
              >
                <div className="min-w-0">
                  <span className="text-sm font-bold text-fl-text block">
                    Auto-Describe Uploaded Photos
                  </span>
                  <span className="text-xs text-fl-muted block mt-0.5">
                    Detects cracks, holes & estimated sizes when photos are uploaded (skipped when a unit has no photos)
                  </span>
                </div>
                <div
                  className={`w-[46px] h-[26px] rounded-full p-[3px] transition-colors relative shrink-0 ${
                    autoDescribePhotos ? 'bg-fl-accent' : 'bg-fl-border-strong'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                      autoDescribePhotos ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Color Palette Switcher */}
          {onSelectTheme && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-fl-muted px-1 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-fl-accent" />
                <span>Color Palette</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {APP_THEMES.map((t) => {
                  const selected = t.id === activeTheme;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectTheme(t.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-fl-accent ring-2 ring-fl-accent/25 bg-fl-accent-soft'
                          : 'border-fl-border bg-fl-surface hover:border-fl-border-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1">
                          <span
                            className="w-4 h-4 rounded border"
                            style={{
                              backgroundColor: t.swatches.bg,
                              borderColor: t.isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)',
                            }}
                          />
                          <span
                            className="w-4 h-4 rounded"
                            style={{ backgroundColor: t.swatches.accent }}
                          />
                        </div>
                        {t.isDark ? (
                          <Moon className="w-3.5 h-3.5 text-fl-muted" />
                        ) : (
                          <Sun className="w-3.5 h-3.5 text-fl-muted" />
                        )}
                      </div>
                      <span className="text-xs font-bold text-fl-text block truncate">
                        {t.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Account */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-fl-muted px-1">Account & Sync</div>
            <div className="bg-fl-surface rounded-2xl border border-fl-border p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-fl-accent-soft text-fl-accent flex items-center justify-center font-bold text-base shrink-0">
                  {form.workerName ? form.workerName.charAt(0).toUpperCase() : 'C'}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-fl-text truncate">
                    {form.workerName || 'Coleby Braddy'}
                  </h4>
                  <p className="text-xs text-fl-muted mt-0.5">
                    {isLoggedIn ? (
                      <span className="text-fl-success font-medium">Cloud Sync Active</span>
                    ) : (
                      'Local Storage (Protected)'
                    )}
                  </p>
                </div>
              </div>

              {isLoggedIn ? (
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="min-h-[38px] px-3 py-1.5 bg-fl-danger-soft text-fl-danger rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg font-semibold rounded-xl text-xs transition-colors cursor-pointer shrink-0"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>

          {/* Technician Profile */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-fl-muted px-1">
              Technician & Supervisor Info
            </div>
            <div className="bg-fl-surface rounded-2xl border border-fl-border overflow-hidden divide-y divide-fl-border">
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <label className="text-sm font-medium text-fl-text-secondary w-24 shrink-0">
                  Technician
                </label>
                <input
                  type="text"
                  required
                  value={form.workerName}
                  onChange={(e) => setForm({ ...form, workerName: e.target.value })}
                  placeholder="e.g. Coleby Braddy"
                  className="w-full bg-transparent text-right text-sm font-medium text-fl-text placeholder:text-fl-muted focus:outline-none"
                />
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <label className="text-sm font-medium text-fl-text-secondary w-24 shrink-0">
                  Supervisor
                </label>
                <input
                  type="text"
                  required
                  value={form.bossName}
                  onChange={(e) => setForm({ ...form, bossName: e.target.value })}
                  placeholder="e.g. Jermaine"
                  className="w-full bg-transparent text-right text-sm font-medium text-fl-text placeholder:text-fl-muted focus:outline-none"
                />
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <label className="text-sm font-medium text-fl-text-secondary w-24 shrink-0">
                  Boss Email
                </label>
                <input
                  type="email"
                  value={form.bossEmail}
                  onChange={(e) => setForm({ ...form, bossEmail: e.target.value })}
                  placeholder="tbrrabbitbiz@gmail.com"
                  className="w-full bg-transparent text-right text-sm font-medium text-fl-text placeholder:text-fl-muted focus:outline-none"
                />
              </div>
            </div>
            <p className="text-xs text-fl-muted px-1">
              These details appear on your weekly supervisor reports and exports.
            </p>
          </div>

          {/* Data Recovery */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-fl-success px-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Data Recovery & Backups</span>
            </div>
            <div className="bg-fl-surface rounded-2xl border border-fl-border overflow-hidden divide-y divide-fl-border">
              <button
                type="button"
                onClick={() => {
                  onRestoreUnit1324();
                  onClose();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-fl-success-soft flex items-center justify-center text-fl-success shrink-0">
                    <History className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-fl-success block">
                      Restore Work Week (Oct 26 – 30)
                    </span>
                    <span className="text-xs text-fl-muted">
                      Olympus, Legends North, Marsh Point, Old Folks Home
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSnapshots(getSavedSnapshots());
                  setShowSnapshots(!showSnapshots);
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-fl-accent-soft flex items-center justify-center text-fl-accent shrink-0">
                    <Database className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-fl-text block">
                      Automatic Snapshots & Rollback
                    </span>
                    <span className="text-xs text-fl-muted">
                      {snapshots.length} auto-saved versions available
                    </span>
                  </div>
                </div>
                <ChevronRight
                  className={`w-4 h-4 text-fl-muted transition-transform shrink-0 ${
                    showSnapshots ? 'rotate-90' : ''
                  }`}
                />
              </button>

              {showSnapshots && (
                <div className="p-3 bg-fl-surface-2/50 space-y-2">
                  {snapshots.length === 0 ? (
                    <p className="text-xs text-fl-muted text-center py-2">
                      No previous snapshots recorded yet.
                    </p>
                  ) : (
                    snapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="p-3 rounded-xl bg-fl-surface border border-fl-border flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-fl-text truncate">{snap.label}</p>
                          <p className="text-[11px] text-fl-muted font-mono-numbers">
                            {new Date(snap.timestamp).toLocaleString()} · {snap.unitCount} units ·{' '}
                            {snap.totalHours.toFixed(1)} hrs
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRollback(snap)}
                          className="px-3 py-1.5 bg-fl-accent text-fl-accent-fg text-xs font-semibold rounded-lg shrink-0 cursor-pointer"
                        >
                          Restore
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleDownloadBackup}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-fl-surface-2 flex items-center justify-center text-fl-text-secondary shrink-0">
                    <Download className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-fl-text block">
                      Download Local Backup (JSON)
                    </span>
                    <span className="text-xs text-fl-muted">
                      Save an offline copy of all logs & photos
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
              </button>
            </div>
          </div>

          {/* Tutorial */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-fl-muted px-1 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-fl-accent" />
              <span>Help & Onboarding</span>
            </div>
            <div className="bg-fl-surface rounded-2xl border border-fl-border overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenTutorial) onOpenTutorial();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-fl-surface-2/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-fl-accent-soft flex items-center justify-center text-fl-accent shrink-0">
                    <HelpCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-fl-text block">
                      Interactive App Tutorial
                    </span>
                    <span className="text-xs text-fl-muted">
                      Shift tracking, unit logging, photo counts & exports
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
              </button>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-fl-danger px-1 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Danger Zone & Reset</span>
            </div>
            <div className="bg-fl-surface rounded-2xl border border-fl-border overflow-hidden divide-y divide-fl-border">
              {!showClearConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-fl-danger-soft/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-fl-danger-soft flex items-center justify-center text-fl-danger shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-sm font-semibold text-fl-danger block">
                        Clear All Work Logs
                      </span>
                      <span className="text-xs text-fl-muted">
                        Empties week logs (auto-backup snapshot saved first)
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
                </button>
              ) : (
                <div className="p-4 bg-fl-danger-soft space-y-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-fl-danger shrink-0 mt-0.5" />
                    <p className="text-xs text-fl-text leading-relaxed">
                      Clear all work logs to start with a blank week? A backup snapshot will be saved first.
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowClearConfirm(false)}
                      className="px-3 py-1.5 bg-fl-surface text-fl-text border border-fl-border rounded-lg text-xs font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowClearConfirm(false);
                        onClearAllData();
                        onClose();
                      }}
                      className="px-3 py-1.5 bg-fl-danger text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      Yes, Clear Logs
                    </button>
                  </div>
                </div>
              )}

              {!showDeleteAccountConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowDeleteAccountConfirm(true)}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-fl-danger-soft/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-fl-danger-soft flex items-center justify-center text-fl-danger shrink-0">
                      <UserX className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-sm font-semibold text-fl-danger block">
                        Delete Account & Reset Data
                      </span>
                      <span className="text-xs text-fl-muted">
                        Permanently deletes account, logs, and photos
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-fl-muted shrink-0" />
                </button>
              ) : (
                <div className="p-4 bg-fl-danger-soft space-y-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-fl-danger shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-fl-danger">
                        Delete Account Permanently?
                      </p>
                      <p className="text-xs text-fl-text-secondary mt-0.5 leading-relaxed">
                        This deletes your server profile, removes active sessions, and erases all local logs and photos. This cannot be undone.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDeleteAccountConfirm(false)}
                      className="px-3 py-1.5 bg-fl-surface text-fl-text border border-fl-border rounded-lg text-xs font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDeleteAccountConfirm(false);
                        if (onDeleteAccount) {
                          onDeleteAccount();
                        }
                        onClose();
                      }}
                      className="px-3.5 py-1.5 bg-fl-danger text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      Permanently Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
