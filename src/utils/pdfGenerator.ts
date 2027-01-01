import { jsPDF } from 'jspdf';
import { DailyWorkLog, UserAccount, UnitWork, UnitPhoto } from '../types/worklog';
import { formatTime12h } from './dateUtils';

export interface ProcessedPhoto {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Safely converts any image source into a valid JPEG base64 data URL
 * and extracts natural dimensions to prevent stretching.
 */
async function ensureJpegBase64(url: string): Promise<ProcessedPhoto | null> {
  if (!url) return null;

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const natW = img.naturalWidth || 800;
          const natH = img.naturalHeight || 600;

          const canvas = document.createElement('canvas');
          canvas.width = natW;
          canvas.height = natH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: url, width: natW, height: natH });
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const jpegData = canvas.toDataURL('image/jpeg', 0.88);
          resolve({
            dataUrl: jpegData,
            width: natW,
            height: natH,
          });
        } catch (e) {
          console.warn('Canvas conversion failed:', e);
          resolve(null);
        }
      };
      img.onerror = () => {
        console.warn('Image load error for PDF:', url.slice(0, 40));
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

export interface PdfExportOptions {
  dates: string[];
  logs: DailyWorkLog[];
  profile: UserAccount;
  supervisorSignature?: {
    signedBy: string;
    signedAt: string;
  };
}

interface UnitWithDate {
  date: string;
  dayName: string;
  shortDay: string;
  unit: UnitWork;
  unitIdx: number;
}

interface UngroupedPhoto {
  photo: UnitPhoto;
  category: 'before' | 'after';
  indexInCategory: number;
  totalInCategory: number;
  overallIndex: number;
  totalOverall: number;
}

type UnitPdfPage =
  | {
      type: 'unit-overview';
      unit: UnitWork;
      date: string;
      dayName: string;
      unitIdx: number;
      photos: UngroupedPhoto[];
      totalUnitPhotos: number;
      hasContinuation: boolean;
    }
  | {
      type: 'unit-photos-continuation';
      unit: UnitWork;
      date: string;
      dayName: string;
      unitIdx: number;
      photos: UngroupedPhoto[];
      totalUnitPhotos: number;
      continuationPageNum: number;
      totalContinuationPages: number;
    };

/**
 * Resolves the exact unit description to print:
 * Uses technician notes (or AI-generated photo notes saved in unit.notes).
 * Never injects fake canned preset text — shows "No description." when empty.
 */
function getUnitDescription(unit: UnitWork): { text: string; isEmpty: boolean } {
  const trimmed = (unit.notes || '').trim();
  if (trimmed.length > 0) {
    return { text: trimmed, isEmpty: false };
  }
  return { text: 'No description.', isEmpty: true };
}

function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function drawFooter(
  doc: jsPDF,
  marginX: number,
  contentWidth: number,
  pageHeight: number,
  leftText: string,
  pageNum: number,
  totalPages: number
) {
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.line(marginX, pageHeight - 13, marginX + contentWidth, pageHeight - 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(leftText, marginX, pageHeight - 8);
  doc.setFont('helvetica', 'bold');
  doc.text(`Page ${pageNum} of ${totalPages}`, marginX + contentWidth, pageHeight - 8, {
    align: 'right',
  });
}

/**
 * Generates a clean, executive multi-page Work Week PDF report:
 * - PAGE 1: Dark slate header banner, KPI strip, 7-day shift ledger,
 *           compact unit index table, and signature approval block.
 * - PAGE 2+: Clean per-unit sheet with real description (or "No description."),
 *            detected damage/size breakdown when photos were scanned,
 *            and full-width unstretched Before / After photos on light frames.
 */
export async function generateWeeklyReportPdf(options: PdfExportOptions): Promise<jsPDF> {
  const { dates, logs, profile, supervisorSignature } = options;

  // Standard US Letter: 215.9 x 279.4 mm
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });

  const pageWidth = 215.9;
  const pageHeight = 279.4;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 187.9 mm

  let totalHours = 0;
  let totalRegular = 0;
  let totalOvertime = 0;
  let totalPhotos = 0;
  const unitList: UnitWithDate[] = [];

  dates.forEach((dateStr) => {
    const cleanDate = dateStr.slice(0, 10);
    const log = logs.find((l) => l.date && l.date.slice(0, 10) === cleanDate);
    if (log && !log.didNotWork) {
      const hrs = Number(log.time?.totalHours) || 0;
      totalHours += hrs;
      totalRegular += Math.min(8, hrs);
      totalOvertime += Number(log.time?.overtimeHours) || 0;

      if (Array.isArray(log.units)) {
        const [y, m, d] = cleanDate.split('-').map(Number);
        const dayObj = new Date(y, m - 1, d);
        const dayName = dayObj.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
        });
        const shortDay = dayObj.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'numeric',
          day: 'numeric',
        });

        log.units.forEach((u) => {
          const safePhotos = Array.isArray(u.photos) ? u.photos : [];
          totalPhotos += safePhotos.length;
          unitList.push({
            date: cleanDate,
            dayName,
            shortDay,
            unit: u,
            unitIdx: unitList.length,
          });
        });
      }
    }
  });

  // Build page list: up to 2 unstretched full-width photos per page so nothing gets shrunk or dropped
  const unitPdfPages: UnitPdfPage[] = [];

  unitList.forEach((item) => {
    const { date, dayName, unit, unitIdx } = item;
    const safePhotos = Array.isArray(unit.photos) ? unit.photos : [];
    const beforeList = safePhotos.filter((p) => p.type === 'before');
    const afterList = safePhotos.filter((p) => p.type === 'after');

    const allUnitPhotos: UngroupedPhoto[] = [];

    beforeList.forEach((p, idx) => {
      allUnitPhotos.push({
        photo: p,
        category: 'before',
        indexInCategory: idx + 1,
        totalInCategory: beforeList.length,
        overallIndex: allUnitPhotos.length + 1,
        totalOverall: beforeList.length + afterList.length,
      });
    });

    afterList.forEach((p, idx) => {
      allUnitPhotos.push({
        photo: p,
        category: 'after',
        indexInCategory: idx + 1,
        totalInCategory: afterList.length,
        overallIndex: allUnitPhotos.length + 1,
        totalOverall: beforeList.length + afterList.length,
      });
    });

    const totalUnitPhotos = allUnitPhotos.length;
    const firstTwo = allUnitPhotos.slice(0, 2);
    const remaining = allUnitPhotos.slice(2);
    const hasContinuation = remaining.length > 0;

    unitPdfPages.push({
      type: 'unit-overview',
      unit,
      date,
      dayName,
      unitIdx,
      photos: firstTwo,
      totalUnitPhotos,
      hasContinuation,
    });

    if (hasContinuation) {
      const chunkSize = 2;
      const totalContinuationPages = Math.ceil(remaining.length / chunkSize);
      for (let c = 0; c < totalContinuationPages; c++) {
        const chunk = remaining.slice(c * chunkSize, (c + 1) * chunkSize);
        unitPdfPages.push({
          type: 'unit-photos-continuation',
          unit,
          date,
          dayName,
          unitIdx,
          photos: chunk,
          totalUnitPhotos,
          continuationPageNum: c + 1,
          totalContinuationPages,
        });
      }
    }
  });

  const totalPages = unitPdfPages.length > 0 ? 1 + unitPdfPages.length : 1;

  // Pre-convert all photos in parallel
  const preparedPhotos = new Map<string, ProcessedPhoto | null>();
  const convertPromises: Promise<void>[] = [];

  for (const item of unitList) {
    const safePhotos = Array.isArray(item.unit.photos) ? item.unit.photos : [];
    for (const p of safePhotos) {
      if (!preparedPhotos.has(p.id)) {
        convertPromises.push(
          ensureJpegBase64(p.dataUrl).then((res) => {
            preparedPhotos.set(p.id, res);
          })
        );
      }
    }
  }
  await Promise.all(convertPromises);

  // =========================================================================
  // PAGE 1: EXECUTIVE WEEKLY TIMESHEET, UNIT INDEX & SIGNATURES
  // =========================================================================

  // Top full-width dark slate header band
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 38, 'F');
  // Crisp thin blue accent strip underneath header
  doc.setFillColor(37, 99, 235); // blue-600
  doc.rect(0, 38, pageWidth, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text('FIELDLOG · WEEKLY SUMMARY', marginX, 13);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text('Weekly Work Report', marginX, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225); // slate-300
  const techLine = `Technician: ${profile.workerName || 'Painter'}   |   Supervisor: ${profile.bossName || 'Supervisor'}`;
  doc.text(techLine, marginX, 31);

  // Work Week card on right side of header
  const periodW = 62;
  const periodX = marginX + contentWidth - periodW;
  doc.setFillColor(30, 41, 59); // slate-800
  doc.setDrawColor(51, 65, 85); // slate-700
  doc.roundedRect(periodX, 9, periodW, 21, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('WORK WEEK', periodX + 4.5, 14.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  const startLabel = formatReadableDate(dates[0]).replace(/,\s*\d{4}$/, '');
  const endLabel = formatReadableDate(dates[6]);
  doc.text(`${startLabel} – ${endLabel}`, periodX + 4.5, 20.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(147, 197, 253); // blue-300
  doc.text(
    `${totalPages} page${totalPages === 1 ? '' : 's'} · ${totalPhotos} photo${totalPhotos === 1 ? '' : 's'}`,
    periodX + 4.5,
    26.2
  );

  // 4-Column KPI Strip
  let currentY = 46;
  const kpiGap = 3.5;
  const kpiW = (contentWidth - kpiGap * 3) / 4;
  const kpis = [
    { label: 'TOTAL HOURS', value: `${totalHours.toFixed(1)} hrs`, accent: [15, 23, 42] as [number, number, number] },
    { label: 'REGULAR HOURS', value: `${totalRegular.toFixed(1)} hrs`, accent: [51, 65, 85] as [number, number, number] },
    {
      label: 'OVERTIME',
      value: `${totalOvertime.toFixed(1)} hrs`,
      accent: totalOvertime > 0 ? ([180, 83, 9] as [number, number, number]) : ([100, 116, 139] as [number, number, number]),
    },
    { label: 'UNITS LOGGED', value: `${unitList.length}`, accent: [37, 99, 235] as [number, number, number] },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, currentY, kpiW, 16, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 4, currentY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.text(kpi.value, x + 4, currentY + 12.6);
  });

  currentY += 24;

  // Section 1: 7-Day Shift Hours Ledger
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('DAILY HOURS & SHIFTS', marginX, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('12-hour format · unpaid lunch deducted', marginX + contentWidth, currentY, { align: 'right' });

  currentY += 3;

  const col = {
    day: marginX,
    dayW: 44,
    inX: marginX + 44,
    inW: 28,
    outX: marginX + 72,
    outW: 28,
    lunchX: marginX + 100,
    lunchW: 22,
    unitsX: marginX + 122,
    unitsW: 30,
    hrsRight: marginX + contentWidth - 4,
  };

  // Table header
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(marginX, currentY, contentWidth, 7.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('DAY / DATE', col.day + 3.5, currentY + 5);
  doc.text('CLOCK IN', col.inX + col.inW / 2, currentY + 5, { align: 'center' });
  doc.text('CLOCK OUT', col.outX + col.outW / 2, currentY + 5, { align: 'center' });
  doc.text('LUNCH', col.lunchX + col.lunchW / 2, currentY + 5, { align: 'center' });
  doc.text('UNITS', col.unitsX + col.unitsW / 2, currentY + 5, { align: 'center' });
  doc.text('NET HOURS', col.hrsRight, currentY + 5, { align: 'right' });

  currentY += 7.5;

  dates.forEach((dateStr, idx) => {
    const cleanDate = dateStr.slice(0, 10);
    const log = logs.find((l) => l.date && l.date.slice(0, 10) === cleanDate);
    const [y, m, d] = cleanDate.split('-').map(Number);
    const dayObj = new Date(y, m - 1, d);
    const dayLabel = dayObj.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

    doc.setFillColor(idx % 2 === 1 ? 248 : 255, idx % 2 === 1 ? 250 : 255, idx % 2 === 1 ? 252 : 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.rect(marginX, currentY, contentWidth, 8, 'FD');

    const isOff =
      !log ||
      log.didNotWork ||
      ((Number(log.time?.totalHours) || 0) === 0 && (!log.units || log.units.length === 0));

    if (isOff) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(dayLabel, col.day + 3.5, currentY + 5.3);
      doc.setFont('helvetica', 'italic');
      doc.text(log?.didNotWork ? 'Did Not Work' : 'Off', col.inX + col.inW / 2 + 12, currentY + 5.3, {
        align: 'center',
      });
      doc.setFont('helvetica', 'normal');
      doc.text('—', col.hrsRight, currentY + 5.3, { align: 'right' });
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(dayLabel, col.day + 3.5, currentY + 5.3);

      const lunchMins = log.time?.lunchDeductionMinutes ?? 30;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(formatTime12h(log.time?.startTime), col.inX + col.inW / 2, currentY + 5.3, { align: 'center' });
      doc.text(formatTime12h(log.time?.endTime), col.outX + col.outW / 2, currentY + 5.3, { align: 'center' });
      doc.text(lunchMins === 0 ? 'None' : `${lunchMins}m`, col.lunchX + col.lunchW / 2, currentY + 5.3, {
        align: 'center',
      });

      const unitCount = log.units?.length || 0;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(37, 99, 235);
      doc.text(`${unitCount}`, col.unitsX + col.unitsW / 2, currentY + 5.3, { align: 'center' });

      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${(Number(log.time?.totalHours) || 0).toFixed(1)} hrs`, col.hrsRight, currentY + 5.3, {
        align: 'right',
      });
    }

    currentY += 8;
  });

  // Total Bar
  doc.setFillColor(15, 23, 42);
  doc.rect(marginX, currentY, contentWidth, 9, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('WEEKLY TOTAL', col.day + 3.5, currentY + 5.9);
  doc.text(`${unitList.length} unit${unitList.length === 1 ? '' : 's'}`, col.unitsX + col.unitsW / 2, currentY + 5.9, {
    align: 'center',
  });
  doc.setFontSize(9.5);
  doc.text(`${totalHours.toFixed(1)} hrs`, col.hrsRight, currentY + 6, { align: 'right' });

  currentY += 16;

  // Section 2: Compact Units Index on Page 1
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('UNITS THIS WEEK', marginX, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    unitList.length > 0 ? 'Full unit details & photos on following pages' : 'No units logged',
    marginX + contentWidth,
    currentY,
    { align: 'right' }
  );

  currentY += 3;

  if (unitList.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, currentY, contentWidth, 16, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text('No units recorded for this week.', marginX + contentWidth / 2, currentY + 9.8, {
      align: 'center',
    });
    currentY += 22;
  } else {
    const maxIndexRows = 9;
    const shownUnits = unitList.slice(0, maxIndexRows);

    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.rect(marginX, currentY, contentWidth, 7, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    doc.text('UNIT', marginX + 3.5, currentY + 4.7);
    doc.text('DAY', marginX + 76, currentY + 4.7);
    doc.text('TIME ON UNIT', marginX + 104, currentY + 4.7);
    doc.text('PAINT / COLOR', marginX + 138, currentY + 4.7);
    doc.text('PHOTOS', marginX + contentWidth - 3.5, currentY + 4.7, { align: 'right' });

    currentY += 7;

    shownUnits.forEach((item, idx) => {
      const u = item.unit;
      const photoCount = Array.isArray(u.photos) ? u.photos.length : 0;
      const timeStr = u.startTime
        ? `${formatTime12h(u.startTime)}${u.endTime ? ` – ${formatTime12h(u.endTime)}` : ''}`
        : '—';

      doc.setFillColor(idx % 2 === 1 ? 248 : 255, idx % 2 === 1 ? 250 : 255, idx % 2 === 1 ? 252 : 255);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.rect(marginX, currentY, contentWidth, 7.2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(15, 23, 42);
      const rawTitle = (u.unitNumber || `Unit #${idx + 1}`).trim();
      doc.text(rawTitle.length > 36 ? rawTitle.slice(0, 35) + '…' : rawTitle, marginX + 3.5, currentY + 4.8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(item.shortDay, marginX + 76, currentY + 4.8);
      doc.text(timeStr, marginX + 104, currentY + 4.8);
      const paintText = (u.paintColor || '—').trim();
      doc.text(paintText.length > 20 ? paintText.slice(0, 19) + '…' : paintText, marginX + 138, currentY + 4.8);
      doc.setTextColor(photoCount > 0 ? 37 : 148, photoCount > 0 ? 99 : 163, photoCount > 0 ? 235 : 184);
      doc.text(photoCount > 0 ? `${photoCount}` : '0', marginX + contentWidth - 3.5, currentY + 4.8, {
        align: 'right',
      });

      currentY += 7.2;
    });

    if (unitList.length > maxIndexRows) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.2);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `+ ${unitList.length - maxIndexRows} more unit${unitList.length - maxIndexRows === 1 ? '' : 's'} detailed on following pages`,
        marginX + 3,
        currentY + 4.5
      );
      currentY += 6;
    }
  }

  // Anchor Signatures Block near bottom of Page 1
  const sigBlockY = Math.max(currentY + 10, pageHeight - 56);
  const sigW = (contentWidth - 8) / 2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('SIGNATURES', marginX, sigBlockY - 3);

  // Left: Technician
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, sigBlockY, sigW, 30, 1.8, 1.8, 'FD');

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(marginX + 5, sigBlockY + 17, marginX + sigW - 5, sigBlockY + 17);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(profile.workerName || 'Technician', marginX + 6, sigBlockY + 14.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('TECHNICIAN SIGNATURE', marginX + 5, sigBlockY + 21.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Hours and units logged above are accurate.', marginX + 5, sigBlockY + 26);

  // Right: Supervisor
  const supX = marginX + sigW + 8;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(supX, sigBlockY, sigW, 30, 1.8, 1.8, 'FD');

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(supX + 5, sigBlockY + 17, supX + sigW - 5, sigBlockY + 17);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(supervisorSignature?.signedBy || profile.bossName || 'Supervisor', supX + 6, sigBlockY + 14.2);

  if (supervisorSignature) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(5, 150, 105);
    doc.text('APPROVED', supX + sigW - 5, sigBlockY + 14.2, { align: 'right' });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('SUPERVISOR APPROVAL', supX + 5, sigBlockY + 21.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    supervisorSignature
      ? `Approved on ${new Date(supervisorSignature.signedAt).toLocaleDateString()}`
      : 'Pending review and sign-off.',
    supX + 5,
    sigBlockY + 26
  );

  drawFooter(
    doc,
    marginX,
    contentWidth,
    pageHeight,
    `FieldLog · ${profile.workerName || 'Weekly Work Report'}`,
    1,
    totalPages
  );

  // =========================================================================
  // PAGE 2+: UNIT LOG & PHOTO SHEETS
  // =========================================================================
  unitPdfPages.forEach((uPage, pageIdx) => {
    const pageNum = 2 + pageIdx;
    doc.addPage();

    // Top slim slate header strip
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 16, 'F');
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 16, pageWidth, 1.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(147, 197, 253);
    const topLabel =
      uPage.type === 'unit-overview'
        ? `UNIT ${uPage.unitIdx + 1} OF ${unitList.length} · ${uPage.dayName.toUpperCase()}`
        : `UNIT ${uPage.unitIdx + 1} · PHOTOS PART ${uPage.continuationPageNum}/${uPage.totalContinuationPages}`;
    doc.text(topLabel, marginX, 10.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      `${profile.workerName || 'Technician'}  ·  ${formatReadableDate(uPage.date)}`,
      marginX + contentWidth,
      10.2,
      { align: 'right' }
    );

    if (uPage.type === 'unit-overview') {
      const { unit, photos, totalUnitPhotos, hasContinuation } = uPage;

      let y = 26;

      // Unit Title & Status
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(15, 23, 42);
      const unitHeading = unit.unitNumber || `Unit #${uPage.unitIdx + 1}`;
      doc.text(unitHeading, marginX, y);

      if (unit.isCompleted) {
        doc.setFillColor(236, 253, 245);
        doc.setDrawColor(167, 243, 208);
        doc.setLineWidth(0.3);
        doc.roundedRect(marginX + contentWidth - 28, y - 5.8, 28, 7, 1.2, 1.2, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(5, 150, 105);
        doc.text('COMPLETED', marginX + contentWidth - 14, y - 1.2, { align: 'center' });
      }

      y += 5.5;

      // Clean Metadata Strip (only real values)
      const metaItems: string[] = [];
      if (unit.paintColor && unit.paintColor.trim()) metaItems.push(`Paint: ${unit.paintColor.trim()}`);
      if (unit.startTime) {
        metaItems.push(
          `Time: ${formatTime12h(unit.startTime)}${unit.endTime ? ` – ${formatTime12h(unit.endTime)}` : ''}`
        );
      }
      metaItems.push(`${totalUnitPhotos} photo${totalUnitPhotos === 1 ? '' : 's'}`);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(metaItems.join('   •   '), marginX, y);

      y += 4;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.35);
      doc.line(marginX, y, marginX + contentWidth, y);
      y += 4.5;

      // Description Box (uses user notes / AI photo description, or "No description.")
      const desc = getUnitDescription(unit);
      doc.setFont('helvetica', desc.isEmpty ? 'italic' : 'normal');
      doc.setFontSize(8.5);
      const wrappedDesc = doc.splitTextToSize(desc.text, contentWidth - 8);
      const visibleLines = wrappedDesc.slice(0, 5);
      const descBoxH = Math.max(13, 8 + visibleLines.length * 3.8);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.roundedRect(marginX, y, contentWidth, descBoxH, 1.8, 1.8, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text('DESCRIPTION', marginX + 4, y + 4.8);

      doc.setFont('helvetica', desc.isEmpty ? 'italic' : 'normal');
      doc.setFontSize(8.5);
      if (desc.isEmpty) {
        doc.setTextColor(148, 163, 184);
      } else {
        doc.setTextColor(15, 23, 42);
      }
      doc.text(visibleLines, marginX + 4, y + 9.4);

      y += descBoxH + 4;

      // Detected Damage & Size Summary (ONLY when photos exist AND photo analysis ran)
      const hasDamages =
        totalUnitPhotos > 0 &&
        unit.photoAnalysis &&
        Array.isArray(unit.photoAnalysis.damages) &&
        unit.photoAnalysis.damages.length > 0;

      if (hasDamages) {
        const damages = unit.photoAnalysis!.damages.slice(0, 4);
        const rowH = 5.4;
        const headerH = 5.5;
        const boxH = headerH + damages.length * rowH + 1.5;

        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.25);
        doc.roundedRect(marginX, y, contentWidth, boxH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(37, 99, 235);
        doc.text('PHOTO INSPECTION ITEMS', marginX + 3.5, y + 4.1);

        damages.forEach((dmg, idx) => {
          const ry = y + headerH + idx * rowH;
          doc.setDrawColor(241, 245, 249);
          doc.line(marginX + 3, ry, marginX + contentWidth - 3, ry);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(15, 23, 42);
          const itemLabel = `${dmg.item}${dmg.estimatedSize ? ` (${dmg.estimatedSize})` : ''}`;
          doc.text(itemLabel.length > 48 ? itemLabel.slice(0, 47) + '…' : itemLabel, marginX + 3.5, ry + 3.9);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.3);
          doc.setTextColor(71, 85, 105);
          const stepText = dmg.repairStep || '';
          doc.text(stepText.length > 56 ? stepText.slice(0, 55) + '…' : stepText, marginX + contentWidth - 3.5, ry + 3.9, {
            align: 'right',
          });
        });

        y += boxH + 4;
      }

      // Section Label for Photos
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      const photoSectionTitle = hasContinuation
        ? `PHOTOS (1–${photos.length} OF ${totalUnitPhotos} · CONTINUED ON NEXT PAGE)`
        : `PHOTOS (${totalUnitPhotos})`;
      doc.text(photoSectionTitle, marginX, y + 2.8);
      y += 5;

      const availH = pageHeight - y - 16;

      if (photos.length === 0) {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(marginX, y, contentWidth, 38, 2, 2, 'FD');
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        doc.setTextColor(148, 163, 184);
        doc.text('No photos uploaded for this unit.', marginX + contentWidth / 2, y + 20.5, {
          align: 'center',
        });
      } else if (photos.length === 1) {
        drawPhotoCard(doc, photos[0], preparedPhotos, marginX, y, contentWidth, availH);
      } else {
        const gap = 5.5;
        const slotH = (availH - gap) / 2;
        photos.forEach((item, idx) => {
          drawPhotoCard(doc, item, preparedPhotos, marginX, y + idx * (slotH + gap), contentWidth, slotH);
        });
      }

      drawFooter(
        doc,
        marginX,
        contentWidth,
        pageHeight,
        `FieldLog · ${unit.unitNumber || `Unit #${uPage.unitIdx + 1}`}`,
        pageNum,
        totalPages
      );
    } else {
      // Continuation photo pages
      const { unit, photos, totalUnitPhotos } = uPage;
      const photoStart = photos[0]?.overallIndex || 1;
      const photoEnd = photos[photos.length - 1]?.overallIndex || totalUnitPhotos;

      let y = 26;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(15, 23, 42);
      doc.text(`${unit.unitNumber || 'Unit'} — Photos (${photoStart}–${photoEnd} of ${totalUnitPhotos})`, marginX, y);

      y += 4;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.35);
      doc.line(marginX, y, marginX + contentWidth, y);
      y += 5;

      const availH = pageHeight - y - 16;

      if (photos.length === 1) {
        drawPhotoCard(doc, photos[0], preparedPhotos, marginX, y, contentWidth, Math.min(185, availH));
      } else {
        const gap = 6.5;
        const slotH = (availH - gap) / 2;
        photos.forEach((item, idx) => {
          drawPhotoCard(doc, item, preparedPhotos, marginX, y + idx * (slotH + gap), contentWidth, slotH);
        });
      }

      drawFooter(
        doc,
        marginX,
        contentWidth,
        pageHeight,
        `FieldLog · ${unit.unitNumber || `Unit #${uPage.unitIdx + 1}`}`,
        pageNum,
        totalPages
      );
    }
  });

  return doc;
}

/**
 * Renders a single ungrouped photo frame on a clean light matte surface
 * so printed and mobile PDFs look crisp without heavy black ink borders.
 */
function drawPhotoCard(
  doc: jsPDF,
  item: UngroupedPhoto,
  cachedPhotos: Map<string, ProcessedPhoto | null>,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const isBefore = item.category === 'before';
  const headerH = 6.5;

  // Light clean card container
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 1.8, 1.8, 'FD');

  // Subtle top label strip
  if (isBefore) {
    doc.setFillColor(255, 241, 242);
  } else {
    doc.setFillColor(236, 253, 245);
  }
  doc.roundedRect(x + 0.3, y + 0.3, w - 0.6, headerH, 1.5, 1.5, 'F');

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(x, y + headerH + 0.3, x + w, y + headerH + 0.3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  if (isBefore) {
    doc.setTextColor(190, 18, 60);
    doc.text(`BEFORE · Photo ${item.indexInCategory} of ${item.totalInCategory}`, x + 3.5, y + 4.7);
  } else {
    doc.setTextColor(4, 120, 87);
    doc.text(`AFTER · Photo ${item.indexInCategory} of ${item.totalInCategory}`, x + 3.5, y + 4.7);
  }

  // Image padding area
  const hasCaption = Boolean(item.photo.caption && item.photo.caption.trim());
  const captionH = hasCaption ? 6 : 0;
  const pad = 2.5;
  const boxX = x + pad;
  const boxY = y + headerH + pad;
  const boxW = w - pad * 2;
  const boxH = h - headerH - captionH - pad * 2;

  const cached = cachedPhotos.get(item.photo.id);
  if (cached && cached.dataUrl && boxH > 8) {
    try {
      const imgW = cached.width || 800;
      const imgH = cached.height || 600;
      const imgRatio = imgW / imgH;
      const boxRatio = boxW / boxH;

      let drawW = boxW;
      let drawH = boxH;

      if (imgRatio > boxRatio) {
        drawW = boxW;
        drawH = boxW / imgRatio;
      } else {
        drawH = boxH;
        drawW = boxH * imgRatio;
      }

      const drawX = boxX + (boxW - drawW) / 2;
      const drawY = boxY + (boxH - drawH) / 2;

      doc.addImage(cached.dataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');
    } catch (err) {
      console.warn('Error adding image to PDF:', err);
      renderErrorBox(doc, boxX, boxY, boxW, boxH, 'Image could not be rendered');
    }
  } else {
    renderErrorBox(doc, boxX, boxY, boxW, boxH, 'Image unavailable');
  }

  if (hasCaption) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(item.photo.caption!.trim(), x + 3.5, y + h - 2.3);
  }
}

function renderErrorBox(doc: jsPDF, x: number, y: number, w: number, h: number, msg: string) {
  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(254, 205, 211);
  doc.rect(x, y, w, h, 'FD');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(190, 18, 60);
  doc.text(msg, x + w / 2, y + h / 2, { align: 'center' });
}

/**
 * Downloads the PDF directly to device and offers mobile sharing.
 */
export async function downloadOrShareWeeklyPdf(options: PdfExportOptions): Promise<{
  success: boolean;
  shared: boolean;
  filename: string;
}> {
  const doc = await generateWeeklyReportPdf(options);
  const cleanDates = `${options.dates[0]}_to_${options.dates[6]}`;
  const filename = `Weekly_Work_Report_${cleanDates}.pdf`;

  const pdfBlob = doc.output('blob');
  const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });

  if (
    typeof navigator !== 'undefined' &&
    navigator.canShare &&
    navigator.canShare({ files: [pdfFile] })
  ) {
    try {
      await navigator.share({
        files: [pdfFile],
        title: `Weekly Work Report (${options.profile.workerName || 'Technician'})`,
        text: `Weekly work log and photos for ${options.dates[0]} to ${options.dates[6]}`,
      });
      return { success: true, shared: true, filename };
    } catch (err: unknown) {
      if ((err as Error)?.name === 'AbortError') {
        return { success: true, shared: true, filename };
      }
    }
  }

  doc.save(filename);
  return { success: true, shared: false, filename };
}
