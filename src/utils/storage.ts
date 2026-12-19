import { EquipmentProfile, FavoritePreset, SavedUserPreferences } from '../types/watermark';
import { LANGUAGE_OPTIONS, LanguageSetting } from './i18n';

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

const LANG_KEY = 'wm_language_v1';

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'dark' || v === 'light') return v;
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

export function loadLanguagePreference(): LanguageSetting {
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (v && LANGUAGE_OPTIONS.some((opt) => opt.code === v)) {
      return v as LanguageSetting;
    }
  } catch {
    // Ignore
  }
  return 'auto';
}

export function saveLanguagePreference(lang: LanguageSetting): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore
  }
}

const DEVICE_NAME_KEY = 'wm_device_name_v1';

export function loadSavedDeviceName(): string | null {
  try {
    const v = localStorage.getItem(DEVICE_NAME_KEY);
    return v !== null ? v : null;
  } catch {
    return null;
  }
}

export function saveSavedDeviceName(name: string): void {
  try {
    localStorage.setItem(DEVICE_NAME_KEY, name);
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
