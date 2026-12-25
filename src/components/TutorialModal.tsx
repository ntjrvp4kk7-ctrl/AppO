import React, { useState } from 'react';
import {
  X,
  Clock,
  Paintbrush,
  Camera,
  ChevronRight,
  ChevronLeft,
  Check,
  Download,
} from 'lucide-react';

interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  workerName?: string;
  bossName?: string;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({
  isOpen,
  onClose,
  bossName = 'Jermaine',
}) => {
  const [currentStep, setCurrentStep] = useState(0);

  if (!isOpen) return null;

  const steps = [
    {
      stepNumber: 1,
      kicker: 'Step 1 of 4 · Shift Times',
      title: 'Clock In & Daily Hours',
      icon: Clock,
      iconStyle: 'bg-fl-accent-soft text-fl-accent',
      headline: 'Simple 12-Hour Time & Lunch Break Tracking',
      description:
        'Track your daily work hours with automatic lunch deductions, or toggle "Did not work today" for off days. All timesheets export in clean 12-hour time.',
      highlights: [
        { label: 'Clock In / Out', desc: 'Tap the times to set exact shift start and end times' },
        { label: 'Auto Lunch Deduction', desc: 'Choose 30m, 60m, or no lunch with one tap' },
        { label: 'Day Off Toggle', desc: 'Switch "Did not work today" to clear units and log 0.0 hrs' },
      ],
    },
    {
      stepNumber: 2,
      kicker: 'Step 2 of 4 · Units & Timers',
      title: 'Log Units, Arrived & Left Times',
      icon: Paintbrush,
      iconStyle: 'bg-fl-warning-soft text-fl-warning',
      headline: 'Record Every Apartment & Unit Shift',
      description:
        'Add units for each property serviced during your shift. Track when you arrived and left each unit, run live unit timers, and record turnover notes.',
      highlights: [
        { label: 'Arrived & Left Clocks', desc: 'Tap "Now" or enter exact unit arrival and departure times' },
        { label: 'Live Unit Timer', desc: 'Start a live timer while working, then stop when finished' },
        { label: 'Unit Scope & Colors', desc: 'Enter unit number, paint colors, and repair notes' },
      ],
    },
    {
      stepNumber: 3,
      kicker: 'Step 3 of 4 · Photo Proofs',
      title: 'Photo Proofs & Counts',
      icon: Camera,
      iconStyle: 'bg-fl-success-soft text-fl-success',
      headline: 'Before & After Photo Proof for Inspections',
      description:
        'Snap damage photos before patching and painted photos after finishing. Photos are compressed cleanly for fast exports while keeping counts visible.',
      highlights: [
        { label: 'Live Photo Counts', desc: 'See exact Before and After photo counts per unit' },
        { label: 'Camera or Files', desc: 'Snap live with camera or select multiple from Camera Roll' },
        { label: 'Quick Delete', desc: 'Tap the trash icon on any thumbnail to remove a photo' },
      ],
    },
    {
      stepNumber: 4,
      kicker: 'Step 4 of 4 · Boss Export',
      title: `Send to ${bossName}`,
      icon: Download,
      iconStyle: 'bg-fl-accent text-fl-accent-fg',
      headline: 'PDF Reports, 1-Tap Email & Offline HTML',
      description:
        'Generate an official PDF with a 12-hour timesheet on Page 1 plus full photo proof pages, or send the complete schedule directly in an email or text.',
      highlights: [
        { label: 'Official PDF Report', desc: 'Page 1 timesheet table + dedicated unit photo pages' },
        { label: '1-Tap Email', desc: 'Timesheet and totals written directly into the email body' },
        { label: 'Custom Themes', desc: 'Tap Theme anytime to switch between Daylight and Dark looks' },
      ],
    },
  ];

  const step = steps[currentStep];
  const StepIcon = step.icon;

  const handleComplete = () => {
    try {
      localStorage.setItem('has_seen_fieldlog_tutorial', 'true');
    } catch {}
    onClose();
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm animate-in fade-in duration-150 p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-fl-surface border-t sm:border border-fl-border rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        <div className="pt-3 pb-1 flex justify-center sm:hidden">
          <div className="w-10 h-1 rounded-full bg-fl-border-strong" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-fl-border bg-fl-surface">
          <span className="text-base font-bold text-fl-text tracking-tight">
            How to Use FieldLog
          </span>
          <button
            type="button"
            onClick={handleComplete}
            aria-label="Close tutorial"
            className="min-w-[40px] min-h-[40px] rounded-xl text-fl-muted hover:text-fl-text hover:bg-fl-surface-2 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="px-5 pt-4 pb-1 space-y-2">
          <div className="flex items-center gap-1.5">
            {steps.map((s, idx) => (
              <button
                key={s.stepNumber}
                type="button"
                onClick={() => setCurrentStep(idx)}
                className={`flex-1 h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === currentStep
                    ? 'bg-fl-accent'
                    : idx < currentStep
                    ? 'bg-fl-success'
                    : 'bg-fl-surface-2'
                }`}
                title={`Go to step ${idx + 1}`}
              />
            ))}
          </div>
          <p className="text-xs font-semibold text-fl-muted">{step.kicker}</p>
        </div>

        {/* Content */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${step.iconStyle}`}
            >
              <StepIcon className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-fl-text leading-tight">
                {step.title}
              </h2>
              <p className="text-xs font-medium text-fl-muted mt-1">{step.headline}</p>
            </div>
          </div>

          <p className="text-sm text-fl-text-secondary leading-relaxed">
            {step.description}
          </p>

          <div className="bg-fl-surface-2/60 rounded-2xl border border-fl-border divide-y divide-fl-border overflow-hidden">
            {step.highlights.map((h, i) => (
              <div key={i} className="p-3.5 flex items-start gap-3">
                <Check className="w-4 h-4 text-fl-success shrink-0 mt-0.5 stroke-[2.5]" />
                <div>
                  <strong className="text-fl-text font-semibold block text-sm">{h.label}</strong>
                  <span className="text-fl-muted text-xs leading-snug block mt-0.5">{h.desc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-fl-border bg-fl-surface flex items-center justify-between gap-3">
          {currentStep > 0 ? (
            <button
              type="button"
              onClick={handlePrev}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-fl-surface-2 text-fl-text hover:bg-fl-surface-hover text-sm font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleComplete}
              className="min-h-[44px] px-3 py-2 text-fl-muted hover:text-fl-text text-sm font-medium transition-colors cursor-pointer"
            >
              Skip
            </button>
          )}

          <button
            type="button"
            onClick={handleNext}
            className="flex-1 min-h-[44px] py-2.5 bg-fl-accent hover:bg-fl-accent-hover active:scale-[0.98] text-fl-accent-fg text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{currentStep === steps.length - 1 ? 'Start Working' : 'Next Step'}</span>
            <ChevronRight className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>
    </div>
  );
};
