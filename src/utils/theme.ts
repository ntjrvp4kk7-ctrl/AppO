export type AppThemeId = 'daylight' | 'carbon' | 'emerald' | 'sand';

export interface AppThemeOption {
  id: AppThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  swatches: {
    bg: string;
    surface: string;
    accent: string;
    text: string;
  };
}

export const THEME_STORAGE_KEY = 'fieldlog_theme_v1';
export const DEFAULT_THEME_ID: AppThemeId = 'daylight';

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'daylight',
    name: 'Daylight Craft',
    subtitle: 'Crisp studio light for bright job sites',
    isDark: false,
    swatches: {
      bg: '#F3F5F8',
      surface: '#FFFFFF',
      accent: '#2563EB',
      text: '#111827',
    },
  },
  {
    id: 'carbon',
    name: 'Carbon & Amber',
    subtitle: 'High-contrast dark steel with worksite amber',
    isDark: true,
    swatches: {
      bg: '#0E1217',
      surface: '#161C24',
      accent: '#F59E0B',
      text: '#F3F6FA',
    },
  },
  {
    id: 'emerald',
    name: 'Slate Forest',
    subtitle: 'Deep charcoal pine with clean jade accents',
    isDark: true,
    swatches: {
      bg: '#0C1311',
      surface: '#141F1C',
      accent: '#10B981',
      text: '#ECFDF5',
    },
  },
  {
    id: 'sand',
    name: 'Warm Sandstone',
    subtitle: 'Soft architectural stone with copper highlights',
    isDark: false,
    swatches: {
      bg: '#F6F2EB',
      surface: '#FFFDF9',
      accent: '#C2410C',
      text: '#1F1A14',
    },
  },
];

export function isValidThemeId(val: unknown): val is AppThemeId {
  return val === 'daylight' || val === 'carbon' || val === 'emerald' || val === 'sand';
}

export function getStoredTheme(): AppThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeId(raw)) {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_THEME_ID;
}

export function applyThemeToDocument(themeId: AppThemeId): void {
  const safeTheme: AppThemeId = isValidThemeId(themeId) ? themeId : DEFAULT_THEME_ID;
  const option = APP_THEMES.find((t) => t.id === safeTheme) || APP_THEMES[0];

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.setAttribute('data-theme', safeTheme);
    if (option.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.colorScheme = option.isDark ? 'dark' : 'light';
    if (document.body) {
      document.body.style.backgroundColor = option.swatches.bg;
      document.body.style.color = option.swatches.text;
    }
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, safeTheme);
  } catch {
    // Ignore storage quota errors
  }
}
