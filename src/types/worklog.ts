export interface UnitPhoto {
  id: string;
  dataUrl: string;
  type: 'before' | 'after';
  timestamp: string;
  caption?: string;
}

export interface PhotoDamageItem {
  item: string;
  estimatedSize: string;
  repairStep: string;
}

export interface PhotoDamageAnalysis {
  description: string;
  damages: PhotoDamageItem[];
  photoCount: number;
  analyzedAt: string;
}

export interface UnitWork {
  id: string;
  unitNumber: string; // e.g. "Unit 304", "Apt 12B"
  paintColor?: string; // e.g. "Agreeable Gray", "Swiss Coffee"
  notes?: string; // e.g. "Patched small hole behind door, painted living room, cleaned floor"
  photos: UnitPhoto[];
  isCompleted: boolean;
  startTime?: string; // Arrived time e.g. "09:30" or "09:30 AM"
  endTime?: string; // Left time e.g. "15:30" or "03:30 PM"
  timerRunning?: boolean; // Live unit timer active
  timerStartedAt?: number; // Epoch timestamp (ms) when unit timer started
  photoAnalysis?: PhotoDamageAnalysis; // AI damage & size findings (only present when photos exist)
  autoPresetNotes?: string; // Tracks last auto-preset text so manual edits are never clobbered
}

export interface TimeSection {
  startTime: string; // "07:30"
  endTime: string; // "16:00"
  lunchDeductionMinutes: number; // e.g. 30
  totalHours: number;
  overtimeHours: number;
}

export interface DailyWorkLog {
  id: string;
  date: string; // "YYYY-MM-DD"
  time: TimeSection;
  units: UnitWork[];
  status: 'Draft' | 'Submitted' | 'Approved';
  didNotWork?: boolean;
  supervisorSignature?: {
    signedBy: string;
    signedAt: string;
  };
}

export interface UserAccount {
  id: string;
  email: string;
  workerName: string;
  bossName: string;
  bossEmail: string;
}
