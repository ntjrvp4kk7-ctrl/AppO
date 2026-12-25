import React, { useRef, useState, useEffect } from 'react';
import {
  Camera,
  Trash2,
  Check,
  Paintbrush,
  FileText,
  Loader2,
  FolderOpen,
  Clock,
  Play,
  Square,
  RotateCcw,
} from 'lucide-react';
import { UnitWork, UnitPhoto } from '../types/worklog';
import { compressImage } from '../utils/photoUtils';
import {
  formatTime12h,
  getCurrentTime24h,
  calculateUnitDuration,
  formatElapsedSeconds,
} from '../utils/dateUtils';

interface UnitWorkCardProps {
  unit: UnitWork;
  onUpdateUnit: (updated: UnitWork) => void;
  onDeleteUnit: (unitId: string) => void;
  onOpenPhotoViewer: (photo: UnitPhoto, unitLabel: string) => void;
}

export const UnitWorkCard: React.FC<UnitWorkCardProps> = ({
  unit,
  onUpdateUnit,
  onDeleteUnit,
  onOpenPhotoViewer,
}) => {
  const beforeCameraRef = useRef<HTMLInputElement>(null);
  const beforeGalleryRef = useRef<HTMLInputElement>(null);
  const afterCameraRef = useRef<HTMLInputElement>(null);
  const afterGalleryRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState<'before' | 'after' | null>(null);

  const unitDuration = calculateUnitDuration(unit.startTime, unit.endTime);

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => {
    if (unit.timerRunning && unit.timerStartedAt) {
      return Math.max(0, Math.floor((Date.now() - unit.timerStartedAt) / 1000));
    }
    return 0;
  });

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (unit.timerRunning && unit.timerStartedAt) {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - unit.timerStartedAt) / 1000)));
      interval = setInterval(() => {
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - unit.timerStartedAt!) / 1000)));
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [unit.timerRunning, unit.timerStartedAt]);

  const handleStartTimer = () => {
    const nowTime = getCurrentTime24h();
    onUpdateUnit({
      ...unit,
      startTime: unit.startTime || nowTime,
      timerRunning: true,
      timerStartedAt: Date.now(),
    });
  };

  const handleStopTimer = () => {
    const nowTime = getCurrentTime24h();
    onUpdateUnit({
      ...unit,
      endTime: nowTime,
      timerRunning: false,
      timerStartedAt: undefined,
      isCompleted: true,
    });
  };

  const handleSetStartNow = () => {
    const nowTime = getCurrentTime24h();
    onUpdateUnit({
      ...unit,
      startTime: nowTime,
    });
  };

  const handleSetEndNow = () => {
    const nowTime = getCurrentTime24h();
    onUpdateUnit({
      ...unit,
      endTime: nowTime,
      timerRunning: false,
      timerStartedAt: undefined,
    });
  };

  const handleClearTimes = () => {
    onUpdateUnit({
      ...unit,
      startTime: undefined,
      endTime: undefined,
      timerRunning: false,
      timerStartedAt: undefined,
    });
  };

  const handleCapture = async (e: React.ChangeEvent<HTMLInputElement>, type: 'before' | 'after') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessing(type);
    try {
      const newPhotos: UnitPhoto[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const compressedDataUrl = await compressImage(file, 1024, 0.68);
        newPhotos.push({
          id: `photo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}-${i}`,
          dataUrl: compressedDataUrl,
          type,
          timestamp: new Date().toISOString(),
          caption: type === 'before' ? 'Damage / Area before patch' : 'Painted & finished work',
        });
      }

      onUpdateUnit({
        ...unit,
        photos: [...newPhotos, ...unit.photos],
      });
    } catch (err) {
      console.error('Error attaching photo:', err);
    } finally {
      setIsProcessing(null);
      e.target.value = '';
    }
  };

  const safePhotos = Array.isArray(unit.photos) ? unit.photos : [];
  const beforePhotos = safePhotos.filter((p) => p.type === 'before');
  const afterPhotos = safePhotos.filter((p) => p.type === 'after');

  const handleDeletePhoto = (photoId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    const updated = safePhotos.filter((p) => p.id !== photoId);
    onUpdateUnit({
      ...unit,
      photos: updated,
    });
  };

  return (
    <article className="fl-card rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Hidden file inputs */}
      <input
        type="file"
        ref={beforeCameraRef}
        accept="image/*"
        capture="environment"
        onChange={(e) => handleCapture(e, 'before')}
        className="hidden"
      />
      <input
        type="file"
        ref={afterCameraRef}
        accept="image/*"
        capture="environment"
        onChange={(e) => handleCapture(e, 'after')}
        className="hidden"
      />
      <input
        type="file"
        ref={beforeGalleryRef}
        accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp"
        multiple
        onChange={(e) => handleCapture(e, 'before')}
        className="hidden"
      />
      <input
        type="file"
        ref={afterGalleryRef}
        accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp"
        multiple
        onChange={(e) => handleCapture(e, 'after')}
        className="hidden"
      />

      {/* Header: Unit Title, Unboxed Metadata, Delete Button */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-fl-border">
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-fl-accent shrink-0">Unit</span>
            <input
              type="text"
              placeholder="e.g. 1324, Apt 4B"
              value={unit.unitNumber}
              onChange={(e) => onUpdateUnit({ ...unit, unitNumber: e.target.value })}
              className="w-full bg-transparent text-lg font-extrabold text-fl-text placeholder:text-fl-muted/60 focus:outline-none"
            />
          </div>

          {/* Clean Unboxed Metadata Line */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-fl-muted">
            <span className="font-medium text-fl-text-secondary">
              {safePhotos.length} {safePhotos.length === 1 ? 'photo' : 'photos'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-fl-danger font-medium">{beforePhotos.length} before</span>
            <span aria-hidden="true">/</span>
            <span className="text-fl-success font-medium">{afterPhotos.length} after</span>
            {unit.startTime && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-numbers text-fl-accent font-semibold">
                  {formatTime12h(unit.startTime)} – {unit.endTime ? formatTime12h(unit.endTime) : 'Active'}
                  {unitDuration.durationHours > 0 ? ` (${unitDuration.formattedDuration})` : ''}
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDeleteUnit(unit.id)}
          aria-label="Delete unit"
          title="Delete unit"
          className="min-w-[40px] min-h-[40px] rounded-xl bg-fl-surface-2 hover:bg-fl-danger-soft text-fl-muted hover:text-fl-danger flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Paint Color & Repair Notes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="flex items-center gap-2.5 bg-fl-surface-2 px-3 py-2.5 rounded-xl border border-fl-border focus-within:border-fl-accent transition-colors">
          <Paintbrush className="w-4 h-4 text-fl-muted shrink-0" />
          <input
            type="text"
            placeholder="Paint color (e.g. Agreeable Gray)"
            value={unit.paintColor || ''}
            onChange={(e) => onUpdateUnit({ ...unit, paintColor: e.target.value })}
            className="w-full bg-transparent text-[13px] text-fl-text placeholder:text-fl-muted focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2.5 bg-fl-surface-2 px-3 py-2.5 rounded-xl border border-fl-border focus-within:border-fl-accent transition-colors">
          <FileText className="w-4 h-4 text-fl-muted shrink-0" />
          <input
            type="text"
            placeholder="Repairs & notes (patched, rolled, cleaned)"
            value={unit.notes || ''}
            onChange={(e) => onUpdateUnit({ ...unit, notes: e.target.value })}
            className="w-full bg-transparent text-[13px] text-fl-text placeholder:text-fl-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Unit Arrived & Left Timer Section (Flat separation, no nested heavy borders) */}
      <div className="pt-3 border-t border-fl-border space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-fl-accent shrink-0" />
            <span className="text-xs font-bold text-fl-text">Unit Time · Arrived & Left</span>
          </div>

          {unit.timerRunning ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fl-success font-mono-numbers">
              <span className="w-2 h-2 rounded-full bg-fl-success animate-pulse" />
              Running {formatElapsedSeconds(elapsedSeconds)}
            </span>
          ) : unitDuration.durationHours > 0 ? (
            <span className="text-xs font-bold text-fl-accent font-mono-numbers">
              {unitDuration.formattedDuration} on unit
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {/* Arrived Unit */}
          <div className="bg-fl-surface-2/80 rounded-xl p-3 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-fl-muted">Arrived</span>
              <button
                type="button"
                onClick={handleSetStartNow}
                className="px-2 py-0.5 rounded-md text-[11px] font-bold text-fl-accent bg-fl-accent-soft hover:bg-fl-accent hover:text-fl-accent-fg transition-colors cursor-pointer"
                title="Stamp current time as arrived"
              >
                Now
              </button>
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <div className="text-[15px] font-extrabold text-fl-text font-mono-numbers">
                {unit.startTime ? (
                  formatTime12h(unit.startTime)
                ) : (
                  <span className="text-fl-muted font-normal text-sm">--:--</span>
                )}
              </div>
              <input
                type="time"
                aria-label="Unit arrived time"
                value={unit.startTime || ''}
                onChange={(e) => onUpdateUnit({ ...unit, startTime: e.target.value })}
                className="w-8 h-8 p-0 bg-fl-surface rounded-lg text-transparent cursor-pointer border border-fl-border"
                title="Change arrived time"
              />
            </div>
          </div>

          {/* Left Unit */}
          <div className="bg-fl-surface-2/80 rounded-xl p-3 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-fl-muted">Left</span>
              <button
                type="button"
                onClick={handleSetEndNow}
                className="px-2 py-0.5 rounded-md text-[11px] font-bold text-fl-success bg-fl-success-soft hover:bg-fl-success hover:text-white transition-colors cursor-pointer"
                title="Stamp current time as left"
              >
                Now
              </button>
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <div className="text-[15px] font-extrabold text-fl-text font-mono-numbers">
                {unit.endTime ? (
                  formatTime12h(unit.endTime)
                ) : (
                  <span className="text-fl-muted font-normal text-sm">--:--</span>
                )}
              </div>
              <input
                type="time"
                aria-label="Unit left time"
                value={unit.endTime || ''}
                onChange={(e) => onUpdateUnit({ ...unit, endTime: e.target.value })}
                className="w-8 h-8 p-0 bg-fl-surface rounded-lg text-transparent cursor-pointer border border-fl-border"
                title="Change left time"
              />
            </div>
          </div>
        </div>

        {/* Live Timer Control */}
        {unit.timerRunning ? (
          <button
            type="button"
            onClick={handleStopTimer}
            className="w-full min-h-[42px] py-2 px-4 bg-fl-danger hover:opacity-95 active:scale-[0.98] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>Stop Timer & Mark Unit Finished</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleStartTimer}
              className="flex-1 min-h-[42px] py-2 px-3 bg-fl-accent-soft hover:bg-fl-accent hover:text-fl-accent-fg active:scale-[0.98] text-fl-accent font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{unit.startTime ? 'Start Unit Timer' : 'Clock In / Start Unit Timer'}</span>
            </button>
            {(unit.startTime || unit.endTime) && (
              <button
                type="button"
                onClick={handleClearTimes}
                aria-label="Reset unit times"
                title="Reset unit times"
                className="min-w-[42px] min-h-[42px] bg-fl-surface-2 hover:bg-fl-surface-hover text-fl-muted hover:text-fl-text rounded-xl flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Before & After Photo Proof Grid */}
      <div className="pt-3 border-t border-fl-border grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {/* BEFORE */}
        <div className="bg-fl-surface-2/60 rounded-xl p-3 flex flex-col justify-between min-h-[140px]">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-fl-danger">Before Damage</span>
              <span className="text-xs font-semibold text-fl-muted font-mono-numbers">
                {beforePhotos.length} {beforePhotos.length === 1 ? 'pic' : 'pics'}
              </span>
            </div>

            {beforePhotos.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-2 gap-2 mb-3">
                {beforePhotos.map((photo, pIdx) => (
                  <div
                    key={photo.id}
                    onClick={() => onOpenPhotoViewer(photo, unit.unitNumber)}
                    className="aspect-square bg-black/90 rounded-xl overflow-hidden border border-fl-border cursor-pointer relative group active:scale-95 transition-transform"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={`Before photo ${pIdx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-black/75 rounded text-[10px] font-bold text-white font-mono-numbers">
                      #{pIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleDeletePhoto(photo.id, e)}
                      aria-label="Delete photo"
                      title="Delete photo"
                      className="absolute top-1 right-1 w-7 h-7 rounded-lg bg-black/75 hover:bg-fl-danger text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => beforeGalleryRef.current?.click()}
                className="w-full border border-dashed border-fl-danger/35 hover:border-fl-danger/70 rounded-xl p-3 text-center my-1 bg-fl-danger-soft/50 cursor-pointer active:scale-[0.98] transition-all"
              >
                <FolderOpen className="w-4 h-4 mx-auto text-fl-danger mb-1" />
                <span className="text-xs font-semibold text-fl-text block">No Before Photos</span>
                <span className="text-[11px] text-fl-muted block">Tap to pick from files</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 mt-auto pt-2">
            <button
              type="button"
              disabled={isProcessing === 'before'}
              onClick={() => beforeCameraRef.current?.click()}
              className="min-h-[40px] bg-fl-surface hover:bg-fl-danger-soft border border-fl-border rounded-xl text-fl-danger text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isProcessing === 'before' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>Camera</span>
            </button>
            <button
              type="button"
              disabled={isProcessing === 'before'}
              onClick={() => beforeGalleryRef.current?.click()}
              className="min-h-[40px] bg-fl-surface hover:bg-fl-danger-soft border border-fl-border rounded-xl text-fl-danger text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Files</span>
            </button>
          </div>
        </div>

        {/* AFTER */}
        <div className="bg-fl-surface-2/60 rounded-xl p-3 flex flex-col justify-between min-h-[140px]">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-fl-success">After Painted</span>
              <span className="text-xs font-semibold text-fl-muted font-mono-numbers">
                {afterPhotos.length} {afterPhotos.length === 1 ? 'pic' : 'pics'}
              </span>
            </div>

            {afterPhotos.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-2 gap-2 mb-3">
                {afterPhotos.map((photo, pIdx) => (
                  <div
                    key={photo.id}
                    onClick={() => onOpenPhotoViewer(photo, unit.unitNumber)}
                    className="aspect-square bg-black/90 rounded-xl overflow-hidden border border-fl-border cursor-pointer relative group active:scale-95 transition-transform"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={`After photo ${pIdx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-black/75 rounded text-[10px] font-bold text-white font-mono-numbers">
                      #{pIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleDeletePhoto(photo.id, e)}
                      aria-label="Delete photo"
                      title="Delete photo"
                      className="absolute top-1 right-1 w-7 h-7 rounded-lg bg-black/75 hover:bg-fl-danger text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => afterGalleryRef.current?.click()}
                className="w-full border border-dashed border-fl-success/35 hover:border-fl-success/70 rounded-xl p-3 text-center my-1 bg-fl-success-soft/50 cursor-pointer active:scale-[0.98] transition-all"
              >
                <FolderOpen className="w-4 h-4 mx-auto text-fl-success mb-1" />
                <span className="text-xs font-semibold text-fl-text block">No After Photos</span>
                <span className="text-[11px] text-fl-muted block">Tap to pick from files</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 mt-auto pt-2">
            <button
              type="button"
              disabled={isProcessing === 'after'}
              onClick={() => afterCameraRef.current?.click()}
              className="min-h-[40px] bg-fl-surface hover:bg-fl-success-soft border border-fl-border rounded-xl text-fl-success text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isProcessing === 'after' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>Camera</span>
            </button>
            <button
              type="button"
              disabled={isProcessing === 'after'}
              onClick={() => afterGalleryRef.current?.click()}
              className="min-h-[40px] bg-fl-surface hover:bg-fl-success-soft border border-fl-border rounded-xl text-fl-success text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Files</span>
            </button>
          </div>
        </div>
      </div>

      {/* Completion Toggle */}
      <div
        role="switch"
        aria-checked={Boolean(unit.isCompleted)}
        tabIndex={0}
        onClick={() => onUpdateUnit({ ...unit, isCompleted: !unit.isCompleted })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onUpdateUnit({ ...unit, isCompleted: !unit.isCompleted });
          }
        }}
        className={`min-h-[48px] flex items-center justify-between px-3.5 py-2.5 rounded-xl border cursor-pointer select-none transition-colors ${
          unit.isCompleted
            ? 'bg-fl-success-soft border-fl-success/40'
            : 'bg-fl-surface-2/70 border-fl-border hover:border-fl-border-strong'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div
            className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
              unit.isCompleted ? 'bg-fl-success text-white' : 'bg-fl-border-strong text-transparent'
            }`}
          >
            <Check className="w-3 h-3 stroke-[3]" />
          </div>
          <span className="text-sm font-semibold text-fl-text">
            {unit.isCompleted ? 'Finished, Painted & Cleaned' : 'Mark Done & Floors Cleaned'}
          </span>
        </div>

        <div
          className={`w-[46px] h-[26px] rounded-full p-[3px] transition-colors relative shrink-0 ${
            unit.isCompleted ? 'bg-fl-success' : 'bg-fl-border-strong'
          }`}
        >
          <div
            className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
              unit.isCompleted ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </div>
      </div>
    </article>
  );
};
