import React from 'react';
import { Clock, Coffee } from 'lucide-react';
import { TimeSection } from '../types/worklog';
import { calculateHours, formatTime12h } from '../utils/dateUtils';

interface TimeSectionEditorProps {
  time: TimeSection;
  onTimeChange: (updated: TimeSection) => void;
}

export const TimeSectionEditor: React.FC<TimeSectionEditorProps> = ({
  time,
  onTimeChange,
}) => {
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
