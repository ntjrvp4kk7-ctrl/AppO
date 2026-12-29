import React, { useState, useEffect } from 'react';
import { X, Check, Sun, Moon, LayoutGrid, Palette } from 'lucide-react';
import {
  APP_THEMES,
  APP_LAYOUTS,
  AppThemeId,
  AppLayoutId,
} from '../utils/theme';

interface ThemePickerModalProps {
  isOpen: boolean;
  activeLayout: AppLayoutId;
  activeTheme: AppThemeId;
  initialTab?: 'layout' | 'color';
  onSelectLayout: (layoutId: AppLayoutId) => void;
  onSelectTheme: (themeId: AppThemeId) => void;
  onClose: () => void;
}

const LayoutWireframePreview: React.FC<{ layoutId: AppLayoutId; active: boolean }> = ({
  layoutId,
  active,
}) => {
  const accentClass = active ? 'bg-fl-accent' : 'bg-fl-accent/70';

  if (layoutId === 'split') {
    return (
      <div className="h-[88px] rounded-xl bg-fl-bg border border-fl-border p-2 flex flex-col gap-1.5 overflow-hidden">
        {/* Week strip */}
        <div className="h-3.5 rounded-md bg-fl-surface border border-fl-border flex items-center gap-1 px-1.5">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-xs ${i === 2 ? accentClass : 'bg-fl-border-strong'}`}
            />
          ))}
        </div>
        {/* 2-col split */}
        <div className="flex-1 grid grid-cols-12 gap-1.5">
          <div className="col-span-5 rounded-md bg-fl-surface border border-fl-border p-1.5 flex flex-col justify-between">
            <span className="h-1.5 w-8 rounded-full bg-fl-text/50" />
            <div className="space-y-1">
              <span className="block h-1.5 w-full rounded-full bg-fl-surface-2" />
              <span className="block h-1.5 w-3/4 rounded-full bg-fl-surface-2" />
            </div>
          </div>
          <div className="col-span-7 flex flex-col gap-1.5">
            <div className="flex-1 rounded-md bg-fl-surface border border-fl-border p-1.5 flex items-center justify-between">
              <span className="h-1.5 w-10 rounded-full bg-fl-text/60" />
              <span className={`h-2.5 w-4 rounded-xs ${accentClass}`} />
            </div>
            <div className="flex-1 rounded-md bg-fl-surface border border-fl-border p-1.5 flex items-center justify-between">
              <span className="h-1.5 w-8 rounded-full bg-fl-text/40" />
              <span className="h-2.5 w-4 rounded-xs bg-fl-surface-2" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (layoutId === 'focus') {
    return (
      <div className="h-[88px] rounded-xl bg-fl-bg border border-fl-border p-2 flex flex-col items-center gap-1.5 overflow-hidden">
        {/* Compact collapsible shift ribbon */}
        <div className="w-4/5 h-4 rounded-md bg-fl-surface border border-fl-border px-2 flex items-center justify-between">
          <span className="h-1.5 w-10 rounded-full bg-fl-text/50" />
          <span className={`h-2 w-6 rounded-xs ${accentClass}`} />
        </div>
        {/* Centered focus unit + prominent photo blocks */}
        <div className="w-4/5 flex-1 rounded-md bg-fl-surface border border-fl-border p-1.5 flex flex-col gap-1.5">
          <span className="h-1.5 w-12 rounded-full bg-fl-text/70" />
          <div className="flex-1 grid grid-cols-2 gap-1.5">
            <div className="rounded-xs bg-fl-danger-soft border border-dashed border-fl-danger/40" />
            <div className="rounded-xs bg-fl-success-soft border border-dashed border-fl-success/40" />
          </div>
        </div>
      </div>
    );
  }

  if (layoutId === 'sidebar') {
    return (
      <div className="h-[88px] rounded-xl bg-fl-bg border border-fl-border p-2 grid grid-cols-12 gap-1.5 overflow-hidden">
        {/* Left persistent rail */}
        <div className="col-span-4 rounded-md bg-fl-surface border border-fl-border p-1.5 flex flex-col gap-1">
          <span className={`h-2 w-full rounded-xs ${accentClass}`} />
          <span className="h-1.5 w-full rounded-xs bg-fl-surface-2" />
          <span className="h-1.5 w-full rounded-xs bg-fl-surface-2" />
          <span className="h-1.5 w-full rounded-xs bg-fl-surface-2" />
          <span className="mt-auto h-2 w-4/5 rounded-xs bg-fl-text/20" />
        </div>
        {/* Wide 2x2 unit grid */}
        <div className="col-span-8 grid grid-cols-2 gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-md bg-fl-surface border border-fl-border p-1 flex flex-col justify-between"
            >
              <span className="h-1.5 w-7 rounded-full bg-fl-text/55" />
              <span className="h-1.5 w-10 rounded-full bg-fl-surface-2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // compact
  return (
    <div className="h-[88px] rounded-xl bg-fl-bg border border-fl-border p-2 flex flex-col gap-1.5 overflow-hidden">
      {/* Slim horizontal shift bar */}
      <div className="h-4 rounded-md bg-fl-surface border border-fl-border px-1.5 flex items-center justify-between gap-1.5">
        <span className="h-1.5 w-7 rounded-full bg-fl-surface-2" />
        <span className="h-1.5 w-7 rounded-full bg-fl-surface-2" />
        <span className={`h-2 w-6 rounded-xs ${accentClass}`} />
      </div>
      {/* Dense expandable unit rows */}
      <div className="flex-1 rounded-md bg-fl-surface border border-fl-border divide-y divide-fl-border flex flex-col justify-between overflow-hidden">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex-1 px-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${i === 0 ? 'bg-fl-success' : 'bg-fl-border-strong'}`}
              />
              <span className="h-1.5 w-14 rounded-full bg-fl-text/60" />
            </div>
            <span className="h-1.5 w-8 rounded-full bg-fl-surface-2" />
          </div>
        ))}
      </div>
    </div>
  );
};

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({
  isOpen,
  activeLayout,
  activeTheme,
  initialTab = 'layout',
  onSelectLayout,
  onSelectTheme,
  onClose,
}) => {
  const [section, setSection] = useState<'layout' | 'color'>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setSection(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in duration-150 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-fl-surface border-t sm:border border-fl-border rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
      >
        {/* Mobile grab handle */}
        <div className="pt-3 pb-1 flex justify-center sm:hidden">
          <div className="w-10 h-1 rounded-full bg-fl-border-strong" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-fl-border gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-fl-text">
              Workspace Layout & Colors
            </h2>
            <p className="text-xs text-fl-muted mt-0.5">
              Pick the structure that fits your workflow best, plus your preferred color palette
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close layout picker"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-fl-muted hover:text-fl-text hover:bg-fl-surface-2 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Control: Layouts vs Colors */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-fl-surface-2 border border-fl-border">
            <button
              type="button"
              onClick={() => setSection('layout')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                section === 'layout'
                  ? 'bg-fl-surface text-fl-text shadow-xs border border-fl-border'
                  : 'text-fl-muted hover:text-fl-text'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-fl-accent" />
              <span>App Layouts (4)</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('color')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                section === 'color'
                  ? 'bg-fl-surface text-fl-text shadow-xs border border-fl-border'
                  : 'text-fl-muted hover:text-fl-text'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-fl-accent" />
              <span>Color Palette (4)</span>
            </button>
          </div>
        </div>

        {/* Body */}
        {section === 'layout' ? (
          <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {APP_LAYOUTS.map((layout) => {
              const isSelected = layout.id === activeLayout;
              return (
                <button
                  key={layout.id}
                  type="button"
                  onClick={() => onSelectLayout(layout.id)}
                  className={`text-left rounded-2xl p-3.5 border transition-all duration-150 cursor-pointer active:scale-[0.98] flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-fl-accent ring-2 ring-fl-accent/25 bg-fl-accent-soft'
                      : 'border-fl-border bg-fl-surface hover:border-fl-border-strong'
                  }`}
                >
                  <LayoutWireframePreview layoutId={layout.id} active={isSelected} />

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-fl-text">
                          {layout.name}
                        </span>
                        <span className="text-[11px] font-medium text-fl-accent">
                          · {layout.bestFor}
                        </span>
                      </div>
                      <p className="text-xs text-fl-muted mt-1 leading-snug">
                        {layout.description}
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
        ) : (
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
                  {/* Mini Color Preview */}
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

                  {/* Palette Label */}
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
        )}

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
