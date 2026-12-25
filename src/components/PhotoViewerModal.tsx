import React, { useState } from 'react';
import { X, Trash2, Download, AlertTriangle } from 'lucide-react';
import { UnitPhoto } from '../types/worklog';

interface PhotoViewerModalProps {
  photo: UnitPhoto | null;
  unitLabel?: string;
  onClose: () => void;
  onDelete?: (photoId: string) => void;
}

export const PhotoViewerModal: React.FC<PhotoViewerModalProps> = ({
  photo,
  unitLabel,
  onClose,
  onDelete,
}) => {
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  if (!photo) return null;

  const isBefore = photo.type === 'before';

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = photo.dataUrl;
    a.download = `Photo_${photo.type}_${photo.id}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150">
      <div className="relative w-full h-full sm:h-auto sm:max-w-xl sm:rounded-2xl bg-fl-surface border sm:border-fl-border overflow-hidden flex flex-col justify-between shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-fl-border bg-fl-surface">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span
              className={`font-bold shrink-0 ${
                isBefore ? 'text-fl-danger' : 'text-fl-success'
              }`}
            >
              {isBefore ? 'Before' : 'After'}
            </span>
            {unitLabel && (
              <>
                <span className="text-fl-muted" aria-hidden="true">·</span>
                <span className="font-semibold text-fl-text truncate">{unitLabel}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              aria-label="Save Photo"
              title="Save Photo"
              className="min-w-[40px] min-h-[40px] text-fl-accent hover:bg-fl-accent-soft rounded-xl flex items-center justify-center transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={() => setShowConfirmDelete(true)}
                aria-label="Delete Photo"
                title="Delete Photo"
                className="min-w-[40px] min-h-[40px] text-fl-danger hover:bg-fl-danger-soft rounded-xl flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-w-[40px] min-h-[40px] text-fl-muted hover:text-fl-text hover:bg-fl-surface-2 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Delete Confirmation Banner */}
        {showConfirmDelete && (
          <div className="bg-fl-danger-soft border-b border-fl-danger/30 px-4 py-3 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-fl-danger font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Permanently delete this photo?</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowConfirmDelete(false)}
                className="px-3 py-1.5 bg-fl-surface text-fl-text border border-fl-border rounded-lg font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDelete) onDelete(photo.id);
                  onClose();
                }}
                className="px-3 py-1.5 bg-fl-danger text-white rounded-lg font-bold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        )}

        {/* Photo Stage */}
        <div className="flex-1 flex items-center justify-center p-4 bg-black/95 overflow-hidden select-none">
          <img
            src={photo.dataUrl}
            alt={photo.caption || 'Work documentation photo'}
            referrerPolicy="no-referrer"
            className="max-h-[70vh] max-w-full object-contain rounded-xl"
          />
        </div>

        {/* Bottom Caption */}
        <div className="px-5 py-3.5 border-t border-fl-border bg-fl-surface flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-fl-text font-semibold truncate">
              {photo.caption || (isBefore ? 'Wall damage documented before patching' : 'Patched, painted & floor cleaned')}
            </p>
            <p className="text-xs text-fl-muted mt-0.5">
              Inspection photo for weekly report
            </p>
          </div>
          <span className="font-mono-numbers text-xs text-fl-muted shrink-0">
            {new Date(photo.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </span>
        </div>
      </div>
    </div>
  );
};
