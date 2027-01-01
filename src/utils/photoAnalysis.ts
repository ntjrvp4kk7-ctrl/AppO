import { PhotoDamageAnalysis, UnitPhoto } from '../types/worklog';

export interface AnalyzePhotosParams {
  photos: UnitPhoto[];
  unitNumber?: string;
  paintColor?: string;
}

/**
 * Calls the server-side Gemini photo analysis route.
 * Strictly skips calling the API if no photos are present.
 */
export async function analyzeUnitPhotos({
  photos,
  unitNumber,
  paintColor,
}: AnalyzePhotosParams): Promise<PhotoDamageAnalysis | null> {
  if (!Array.isArray(photos) || photos.length === 0) {
    return null;
  }

  // Prioritize before photos first (since they show damage to measure), then after photos, up to 6 max
  const ordered = [
    ...photos.filter((p) => p.type === 'before'),
    ...photos.filter((p) => p.type === 'after'),
  ].slice(0, 6);

  const response = await fetch('/api/photos/describe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      photos: ordered.map((p) => ({
        dataUrl: p.dataUrl,
        type: p.type,
      })),
      unitNumber: unitNumber || '',
      paintColor: paintColor || '',
    }),
  });

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    throw new Error('Unexpected response from photo analyzer.');
  }

  if (!response.ok) {
    throw new Error(data?.error || 'Could not analyze uploaded photos.');
  }

  return {
    description: String(data.description || '').trim(),
    damages: Array.isArray(data.damages) ? data.damages : [],
    photoCount: Number(data.photoCount) || ordered.length,
    analyzedAt: String(data.analyzedAt || new Date().toISOString()),
  };
}
