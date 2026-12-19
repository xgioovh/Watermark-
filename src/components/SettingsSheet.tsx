import React, { useMemo, useState } from 'react';
import { Check, Globe, Moon, Search, Sun, X } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import {
  detectDeviceLanguage,
  LANGUAGE_OPTIONS,
  LanguageSetting,
  UIStrings,
} from '../utils/i18n';

interface SettingsSheetProps {
  open: boolean;
  theme: 'light' | 'dark';
  language: LanguageSetting;
  t: UIStrings;
  onChangeTheme: (next: 'light' | 'dark') => void;
  onChangeLanguage: (next: LanguageSetting) => void;
  onClose: () => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  theme,
  language,
  t,
  onChangeTheme,
  onChangeLanguage,
  onClose,
}) => {
  const [query, setQuery] = useState('');

  const detectedName = useMemo(() => {
    const detected = detectDeviceLanguage();
    return LANGUAGE_OPTIONS.find((opt) => opt.code === detected)?.nativeName || detected.toUpperCase();
  }, []);

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LANGUAGE_OPTIONS;
    return LANGUAGE_OPTIONS.filter(
      (opt) =>
        opt.nativeName.toLowerCase().includes(q) ||
        opt.code.toLowerCase().includes(q) ||
        (opt.code === 'auto' && t.autoSystem.toLowerCase().includes(q))
    );
  }, [query, t.autoSystem]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/20 dark:bg-black/40 backdrop-blur-md p-0 sm:p-4 select-none"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.settings}
        className="w-full sm:max-w-md max-h-[86vh] flex flex-col rounded-t-[32px] sm:rounded-[32px] ios-glass-strong text-[var(--wm-fg)] p-5 sm:p-6 overflow-hidden wm-sheet-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-current opacity-20 mx-auto mb-3 sm:hidden shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between mb-5 shrink-0">
          <h2 className="text-base font-semibold tracking-tight">{t.settings}</h2>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              onClose();
            }}
            aria-label={t.close}
            className="min-h-[40px] min-w-[40px] -mr-1 rounded-full ios-glass-pill flex items-center justify-center text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] cursor-pointer active:scale-95 transition-transform"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Theme Switcher */}
        <div className="mb-5 shrink-0">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)] mb-2">
            {t.appearance}
          </div>
          <div className="p-1.5 rounded-full ios-glass-card grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onChangeTheme('dark');
              }}
              aria-pressed={theme === 'dark'}
              className={`min-h-[44px] rounded-full flex items-center justify-center gap-2 text-sm font-semibold transition-all cursor-pointer ${
                theme === 'dark'
                  ? 'ios-glass-active text-[var(--wm-fg)]'
                  : 'text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)]'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>{t.dark}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onChangeTheme('light');
              }}
              aria-pressed={theme === 'light'}
              className={`min-h-[44px] rounded-full flex items-center justify-center gap-2 text-sm font-semibold transition-all cursor-pointer ${
                theme === 'light'
                  ? 'ios-glass-active text-[var(--wm-fg)]'
                  : 'text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>{t.light}</span>
            </button>
          </div>
        </div>

        {/* Language Section */}
        <div className="flex flex-col min-h-0 flex-1">
          <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wm-fg-subtle)] flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              {t.language}
            </span>
            <span className="text-[11px] text-[var(--wm-fg-subtle)]">
              {t.detectedLabel}: {detectedName}
            </span>
          </div>

          {/* Search input */}
          <div className="relative mb-2.5 shrink-0">
            <Search className="w-4 h-4 text-[var(--wm-fg-subtle)] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`${t.language}...`}
              className="w-full min-h-[42px] ps-10 pe-3.5 rounded-2xl bg-[var(--wm-input-bg)] border border-[var(--wm-glass-card-border)] text-sm text-[var(--wm-fg)] placeholder:text-[var(--wm-fg-subtle)] outline-none focus:border-[var(--wm-accent)] transition-colors"
            />
          </div>

          {/* Scrollable language list */}
          <div className="flex-1 min-h-[180px] overflow-y-auto no-scrollbar rounded-2xl ios-glass-card divide-y divide-[var(--wm-divider)]">
            {filteredLanguages.map((opt) => {
              const active = language === opt.code;
              const isAuto = opt.code === 'auto';
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onChangeLanguage(opt.code);
                  }}
                  className={`w-full min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-3 text-start transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--wm-accent-soft)] text-[var(--wm-accent)]'
                      : 'text-[var(--wm-fg)] hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="text-sm font-medium truncate">
                      {isAuto ? t.autoSystem : opt.nativeName}
                    </span>
                    {isAuto && (
                      <span className="text-xs text-[var(--wm-fg-subtle)] truncate">
                        · {detectedName}
                      </span>
                    )}
                  </div>
                  {active && <Check className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
            {filteredLanguages.length === 0 && (
              <div className="py-8 text-center text-xs text-[var(--wm-fg-subtle)]">
                —
              </div>
            )}
          </div>
        </div>

        {/* Done Button */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onClose();
          }}
          className="mt-4 w-full min-h-[48px] rounded-full ios-glass-btn-primary text-sm font-semibold cursor-pointer active:scale-[0.98] transition-transform shrink-0"
        >
          {t.done}
        </button>
      </div>
    </div>
  );
};
