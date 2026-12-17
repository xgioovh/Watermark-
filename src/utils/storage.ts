import { EquipmentProfile, FavoritePreset, SavedUserPreferences } from '../types/watermark';

const FAVORITES_KEY = 'wm_favorites_v1';
const PROFILES_KEY = 'wm_equipment_profiles_v1';
const THEME_KEY = 'wm_theme_v1';
const USER_PREFS_KEY = 'wm_user_preferences_v1';

export function loadFavorites(): FavoritePreset[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFavorites(items: FavoritePreset[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(items));
  } catch {
    // Handle storage quota gracefully
  }
}

export function loadEquipmentProfiles(): EquipmentProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEquipmentProfiles(items: EquipmentProfile[]): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(items));
  } catch {
    // Ignore
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'dark' || v === 'light') return v;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

export function loadUserPreferences(): SavedUserPreferences | null {
  try {
    const raw = localStorage.getItem(USER_PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedUserPreferences;
    if (!parsed || typeof parsed !== 'object' || !parsed.style || !parsed.logo) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveUserPreferences(prefs: SavedUserPreferences): boolean {
  try {
    localStorage.setItem(USER_PREFS_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    // If custom PNG raw upload exceeds quota, retry keeping only processed PNG
    try {
      const compact: SavedUserPreferences = {
        ...prefs,
        logo: {
          ...prefs.logo,
          customPngOriginalDataUrl: prefs.logo.customPngDataUrl,
        },
      };
      localStorage.setItem(USER_PREFS_KEY, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export function clearUserPreferences(): void {
  try {
    localStorage.removeItem(USER_PREFS_KEY);
  } catch {
    // Ignore
  }
}
