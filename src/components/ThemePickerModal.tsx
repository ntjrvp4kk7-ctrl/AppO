import React from 'react';
import { X, Check, Sun, Moon } from 'lucide-react';
import { APP_THEMES, AppThemeId } from '../utils/theme';

interface ThemePickerModalProps {
  isOpen: boolean;
  activeTheme: AppThemeId;
  onSelectTheme: (themeId: AppThemeId) => void;
  onClose: () => void;
}

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({
  isOpen,
  activeTheme,
  onSelectTheme,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in duration-150 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-fl-surface border-t sm:border border-fl-border rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[88vh]"
      >
        {/* Mobile grab handle */}
        <div className="pt-3 pb-1 flex justify-center sm:hidden">
          <div className="w-10 h-1 rounded-full bg-fl-border-strong" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-fl-border">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-fl-text">
              Appearance & Theme
            </h2>
            <p className="text-xs text-fl-muted mt-0.5">
              Choose a visual look built for bright daylight or low-light shifts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close theme picker"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-fl-muted hover:text-fl-text hover:bg-fl-surface-2 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Theme Grid */}
        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {APP_THEMES.map((theme) => {
            const isSelected = theme.id === activeTheme;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectTheme(theme.id)}
                className={`text-left rounded-2xl p-3.5 border transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                  isSelected
                    ? 'border-fl-accent ring-2 ring-fl-accent/25 bg-fl-accent-soft'
                    : 'border-fl-border bg-fl-surface hover:border-fl-border-strong'
                }`}
              >
                {/* Mini App Preview Window */}
                <div
                  className="rounded-xl p-3 mb-3 border overflow-hidden"
                  style={{
                    backgroundColor: theme.swatches.bg,
                    borderColor: theme.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)',
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm"
                        style={{ backgroundColor: theme.swatches.accent }}
                      />
                      <span
                        className="text-[11px] font-bold tracking-tight"
                        style={{ color: theme.swatches.text }}
                      >
                        FieldLog
                      </span>
                    </div>
                    <span
                      className="text-[9px] font-mono font-semibold"
                      style={{ color: theme.swatches.accent }}
                    >
                      7.5h
                    </span>
                  </div>

                  <div
                    className="rounded-lg p-2 space-y-1.5 border"
                    style={{
                      backgroundColor: theme.swatches.surface,
                      borderColor: theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className="h-2 w-16 rounded-full opacity-80"
                        style={{ backgroundColor: theme.swatches.text }}
                      />
                      <div
                        className="h-4 w-10 rounded-md"
                        style={{ backgroundColor: theme.swatches.accent }}
                      />
                    </div>
                    <div
                      className="h-1.5 w-24 rounded-full opacity-30"
                      style={{ backgroundColor: theme.swatches.text }}
                    />
                  </div>
                </div>

                {/* Theme Label */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {theme.isDark ? (
                        <Moon className="w-3.5 h-3.5 text-fl-muted shrink-0" />
                      ) : (
                        <Sun className="w-3.5 h-3.5 text-fl-muted shrink-0" />
                      )}
                      <span className="text-sm font-bold text-fl-text truncate">
                        {theme.name}
                      </span>
                    </div>
                    <p className="text-xs text-fl-muted mt-0.5 leading-snug">
                      {theme.subtitle}
                    </p>
                  </div>

                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-fl-accent text-fl-accent-fg'
                        : 'border border-fl-border-strong text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-fl-border bg-fl-surface-2/50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-fl-accent hover:bg-fl-accent-hover text-fl-accent-fg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
