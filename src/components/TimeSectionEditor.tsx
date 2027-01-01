import React, { useState } from 'react';
import { Clock, Coffee, ChevronDown, ChevronUp } from 'lucide-react';
import { TimeSection } from '../types/worklog';
import { calculateHours, formatTime12h } from '../utils/dateUtils';

interface TimeSectionEditorProps {
  time: TimeSection;
  onTimeChange: (updated: TimeSection) => void;
  variant?: 'card' | 'ribbon' | 'bar';
}

export const TimeSectionEditor: React.FC<TimeSectionEditorProps> = ({
  time,
  onTimeChange,
  variant = 'card',
}) => {
  const [ribbonExpanded, setRibbonExpanded] = useState(false);

  const safeStart = time?.startTime || '07:30';
  const safeEnd = time?.endTime || '16:00';
  const safeLunch = Number.isFinite(Number(time?.lunchDeductionMinutes)) ? Number(time.lunchDeductionMinutes) : 30;
  const safeTotal = Number.isFinite(Number(time?.totalHours)) ? Number(time.totalHours) : 0;
  const safeOt = Number.isFinite(Number(time?.overtimeHours)) ? Number(time.overtimeHours) : 0;

  const handleStartChange = (newStart: string) => {
    const calc = calculateHours(newStart, safeEnd, safeLunch);
    onTimeChange({
      ...time,
      startTime: newStart,
      endTime: safeEnd,
      lunchDeductionMinutes: safeLunch,
      totalHours: calc.totalHours,
      overtimeHours: calc.overtimeHours,
    });
  };

  const handleEndChange = (newEnd: string) => {
    const calc = calculateHours(safeStart, newEnd, safeLunch);
    onTimeChange({
      ...time,
      startTime: safeStart,
      endTime: newEnd,
      lunchDeductionMinutes: safeLunch,
      totalHours: calc.totalHours,
      overtimeHours: calc.overtimeHours,
    });
  };

  const handleLunchToggle = (minutes: number) => {
    const calc = calculateHours(safeStart, safeEnd, minutes);
    onTimeChange({
      ...time,
      startTime: safeStart,
      endTime: safeEnd,
      lunchDeductionMinutes: minutes,
      totalHours: calc.totalHours,
      overtimeHours: calc.overtimeHours,
    });
  };

  // Layout: Field Focus — compact collapsible ribbon so units & camera sit immediately above the fold
  if (variant === 'ribbon') {
    return (
      <section className="fl-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setRibbonExpanded((prev) => !prev)}
          className="w-full px-4 py-3.5 min-h-[58px] flex items-center justify-between gap-3 text-left hover:bg-fl-surface-2/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-fl-accent-soft text-fl-accent flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-fl-text">Shift Hours</span>
                <span className="text-xs text-fl-muted font-mono-numbers">
                  {formatTime12h(safeStart)} – {formatTime12h(safeEnd)}
                </span>
              </div>
              <span className="text-xs text-fl-muted block mt-0.5">
                {safeLunch === 0 ? 'No lunch deduction' : `${safeLunch}m lunch deducted`}
                {safeOt > 0 ? ` · +${safeOt.toFixed(1)}h OT` : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-lg font-extrabold text-fl-text font-mono-numbers">
              {safeTotal.toFixed(1)}
              <span className="text-xs font-semibold text-fl-muted ml-0.5">h</span>
            </span>
            <span className="text-xs font-semibold text-fl-accent hidden sm:inline">
              {ribbonExpanded ? 'Hide' : 'Edit'}
            </span>
            {ribbonExpanded ? (
              <ChevronUp className="w-4 h-4 text-fl-muted" />
            ) : (
              <ChevronDown className="w-4 h-4 text-fl-muted" />
            )}
          </div>
        </button>

        {ribbonExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-fl-border bg-fl-surface-2/35 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-fl-surface rounded-xl p-3 border border-fl-border flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-fl-muted block">Clock In</span>
                <span className="text-xs font-bold text-fl-text font-mono-numbers">
                  {formatTime12h(safeStart)}
                </span>
              </div>
              <input
                type="time"
                aria-label="Clock In Time"
                value={safeStart}
                onChange={(e) => handleStartChange(e.target.value)}
                className="min-h-[38px] bg-fl-surface-2 text-fl-accent font-bold text-xs px-2.5 py-1 rounded-lg border border-fl-border font-mono-numbers cursor-pointer"
              />
            </div>

            <div className="bg-fl-surface rounded-xl p-3 border border-fl-border flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-fl-muted block">Clock Out</span>
                <span className="text-xs font-bold text-fl-text font-mono-numbers">
                  {formatTime12h(safeEnd)}
                </span>
              </div>
              <input
                type="time"
                aria-label="Clock Out Time"
                value={safeEnd}
                onChange={(e) => handleEndChange(e.target.value)}
                className="min-h-[38px] bg-fl-surface-2 text-fl-accent font-bold text-xs px-2.5 py-1 rounded-lg border border-fl-border font-mono-numbers cursor-pointer"
              />
            </div>

            <div className="bg-fl-surface rounded-xl p-3 border border-fl-border flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-fl-muted">Lunch</span>
              <div className="flex items-center bg-fl-surface-2 p-0.5 rounded-lg border border-fl-border gap-0.5">
                {[0, 30, 60].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleLunchToggle(mins)}
                    className={`min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                      safeLunch === mins
                        ? 'bg-fl-surface text-fl-text shadow-xs border border-fl-border'
                        : 'text-fl-muted hover:text-fl-text'
                    }`}
                  >
                    {mins === 0 ? 'None' : `${mins}m`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  // Layout: Compact List & Sidebar Desk — compact contractor timesheet bar (mobile grid + desktop row)
  if (variant === 'bar') {
    return (
      <section className="fl-card rounded-2xl overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-fl-border bg-fl-surface-2/40 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="w-3.5 h-3.5 text-fl-accent shrink-0" />
            <span className="text-xs font-bold text-fl-text truncate">Shift Ledger</span>
            <span className="text-[11px] text-fl-muted font-mono-numbers hidden sm:inline">
              · {formatTime12h(safeStart)} – {formatTime12h(safeEnd)}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 shrink-0">
            <span className="text-base font-extrabold text-fl-text font-mono-numbers leading-none">
              {safeTotal.toFixed(1)}
              <span className="text-[11px] font-semibold text-fl-muted ml-0.5">hrs</span>
            </span>
            {safeOt > 0 && (
              <span className="text-[11px] font-semibold text-fl-warning font-mono-numbers">
                +{safeOt.toFixed(1)} OT
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-fl-border">
          <div className="px-3 py-2.5 flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-semibold text-fl-muted">In</span>
            <input
              type="time"
              aria-label="Clock In Time"
              value={safeStart}
              onChange={(e) => handleStartChange(e.target.value)}
              className="min-h-[34px] bg-fl-surface-2 text-fl-accent font-bold text-xs px-2 py-1 rounded-lg border border-fl-border font-mono-numbers cursor-pointer max-w-[106px]"
            />
          </div>

          <div className="px-3 py-2.5 flex items-center justify-between gap-1.5 border-l border-fl-border sm:border-l-0">
            <span className="text-[11px] font-semibold text-fl-muted">Out</span>
            <input
              type="time"
              aria-label="Clock Out Time"
              value={safeEnd}
              onChange={(e) => handleEndChange(e.target.value)}
              className="min-h-[34px] bg-fl-surface-2 text-fl-accent font-bold text-xs px-2 py-1 rounded-lg border border-fl-border font-mono-numbers cursor-pointer max-w-[106px]"
            />
          </div>

          <div className="col-span-2 sm:col-span-1 px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-fl-muted">Lunch</span>
            <div className="flex items-center bg-fl-surface-2 p-0.5 rounded-lg border border-fl-border gap-0.5">
              {[0, 30, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleLunchToggle(mins)}
                  className={`min-h-[30px] px-2.5 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                    safeLunch === mins
                      ? 'bg-fl-surface text-fl-text shadow-xs border border-fl-border'
                      : 'text-fl-muted hover:text-fl-text'
                  }`}
                >
                  {mins === 0 ? 'None' : `${mins}m`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Default ('card'): Split Studio & Sidebar Desk
  return (
    <section className="fl-card rounded-2xl overflow-hidden">
      {/* Header Summary Strip */}
      <div className="px-4 sm:px-5 py-4 border-b border-fl-border flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-fl-text tracking-tight">Shift Hours</h2>
          <p className="text-xs text-fl-muted mt-0.5">
            {safeLunch === 0 ? 'No lunch deduction' : `${safeLunch}m lunch auto-deducted`}
          </p>
        </div>

        <div className="text-right">
          <div className="text-2xl font-extrabold text-fl-text font-mono-numbers leading-none">
            {safeTotal.toFixed(1)}
            <span className="text-xs font-semibold text-fl-muted ml-1">hrs</span>
          </div>
          {safeOt > 0 ? (
            <span className="text-xs font-semibold text-fl-warning font-mono-numbers">
              +{safeOt.toFixed(1)}h overtime
            </span>
          ) : (
            <span className="text-[11px] text-fl-muted">Net shift</span>
          )}
        </div>
      </div>

      {/* Clock In / Clock Out Controls */}
      <div className="divide-y divide-fl-border">
        {/* Clock In */}
        <div className="px-4 sm:px-5 py-3.5 min-h-[60px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-fl-success-soft text-fl-success flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-sm font-semibold text-fl-text block leading-tight">Clock In</span>
              <span className="text-xs text-fl-muted font-mono-numbers">
                {formatTime12h(safeStart)}
              </span>
            </div>
          </div>

          <input
            type="time"
            aria-label="Clock In Time"
            value={safeStart}
            onChange={(e) => handleStartChange(e.target.value)}
            className="min-h-[42px] bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-accent font-bold text-sm px-3 py-1.5 rounded-xl border border-fl-border font-mono-numbers focus:outline-none focus:ring-2 focus:ring-fl-accent/40 cursor-pointer transition-colors"
          />
        </div>

        {/* Clock Out */}
        <div className="px-4 sm:px-5 py-3.5 min-h-[60px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-fl-warning-soft text-fl-warning flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-sm font-semibold text-fl-text block leading-tight">Clock Out</span>
              <span className="text-xs text-fl-muted font-mono-numbers">
                {formatTime12h(safeEnd)}
              </span>
            </div>
          </div>

          <input
            type="time"
            aria-label="Clock Out Time"
            value={safeEnd}
            onChange={(e) => handleEndChange(e.target.value)}
            className="min-h-[42px] bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-accent font-bold text-sm px-3 py-1.5 rounded-xl border border-fl-border font-mono-numbers focus:outline-none focus:ring-2 focus:ring-fl-accent/40 cursor-pointer transition-colors"
          />
        </div>

        {/* Lunch Break Segmented Control */}
        <div className="px-4 sm:px-5 py-3.5 min-h-[60px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-fl-accent-soft text-fl-accent flex items-center justify-center shrink-0">
              <Coffee className="w-4 h-4 stroke-[2.2]" />
            </div>
            <span className="text-sm font-semibold text-fl-text">Lunch Break</span>
          </div>

          <div className="flex items-center bg-fl-surface-2 p-1 rounded-xl border border-fl-border gap-0.5">
            {[0, 30, 60].map((mins) => {
              const isSelected = safeLunch === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleLunchToggle(mins)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-fl-surface text-fl-text shadow-xs border border-fl-border'
                      : 'text-fl-muted hover:text-fl-text'
                  }`}
                >
                  {mins === 0 ? 'None' : `${mins}m`}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
