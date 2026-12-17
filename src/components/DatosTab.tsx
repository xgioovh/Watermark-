import React, { useState } from 'react';
import { BookmarkPlus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DateFormatMode,
  EquipmentProfile,
  WatermarkData,
} from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import { ToggleSwitch } from './EstilosTab';

interface DatosTabProps {
  data: WatermarkData;
  isJpegSource: boolean;
  profiles: EquipmentProfile[];
  onChange: (next: WatermarkData) => void;
  onRestoreOriginals: () => void;
  onSaveProfile: (name: string) => void;
  onApplyProfile: (profile: EquipmentProfile) => void;
  onDeleteProfile: (id: string) => void;
}

export const DatosTab: React.FC<DatosTabProps> = ({
  data,
  isJpegSource,
  profiles,
  onChange,
  onRestoreOriginals,
  onSaveProfile,
  onApplyProfile,
  onDeleteProfile,
}) => {
  const [newProfileName, setNewProfileName] = useState('');
  const [showProfileInput, setShowProfileInput] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      {/* Device Name & Make */}
      <div className="flex flex-col gap-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
          Dispositivo
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="datos-device-model"
              className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-0.5"
            >
              Modelo
            </label>
            <input
              id="datos-device-model"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={data.model}
              placeholder="Ej. Xiaomi 14 Ultra"
              onChange={(e) => onChange({ ...data, model: e.target.value })}
              className="w-full text-sm font-semibold bg-transparent outline-none border-b border-black/[0.08] dark:border-white/[0.1] focus:border-neutral-900 dark:focus:border-white pb-1.5"
            />
          </div>
          <ToggleSwitch
            checked={data.showModel}
            onChange={(v) => onChange({ ...data, showModel: v })}
            ariaLabel="Mostrar modelo"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="datos-device-make"
              className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-0.5"
            >
              Marca (opcional)
            </label>
            <input
              id="datos-device-make"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={data.make}
              placeholder="Opcional"
              onChange={(e) => onChange({ ...data, make: e.target.value })}
              className="w-full text-sm font-medium bg-transparent outline-none border-b border-black/[0.08] dark:border-white/[0.1] focus:border-neutral-900 dark:focus:border-white pb-1.5"
            />
          </div>
          <ToggleSwitch
            checked={data.showMake}
            onChange={(v) => onChange({ ...data, showMake: v })}
            ariaLabel="Mostrar marca"
          />
        </div>
      </div>

      {/* Optical Parameters */}
      <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.07]">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2.5">
          Parámetros
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ParamCard
            label="Focal"
            placeholder="23mm"
            value={data.focalLength}
            enabled={data.showFocal}
            onValueChange={(v) => onChange({ ...data, focalLength: v })}
            onToggle={(v) => onChange({ ...data, showFocal: v })}
          />
          <ParamCard
            label="Apertura"
            placeholder="f/1.7"
            value={data.aperture}
            enabled={data.showAperture}
            onValueChange={(v) => onChange({ ...data, aperture: v })}
            onToggle={(v) => onChange({ ...data, showAperture: v })}
          />
          <ParamCard
            label="Obturador"
            placeholder="1/500s"
            value={data.shutterSpeed}
            enabled={data.showShutter}
            onValueChange={(v) => onChange({ ...data, shutterSpeed: v })}
            onToggle={(v) => onChange({ ...data, showShutter: v })}
          />
          <ParamCard
            label="ISO"
            placeholder="100"
            value={data.iso}
            enabled={data.showIso}
            onValueChange={(v) => onChange({ ...data, iso: v })}
            onToggle={(v) => onChange({ ...data, showIso: v })}
          />
        </div>
      </div>

      {/* Tag & Editorial Phrase */}
      <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.07] flex flex-col gap-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
          Etiqueta
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-0.5">
              Texto o firma
            </label>
            <input
              type="text"
              value={data.tag}
              placeholder="Ej. Street"
              onChange={(e) => onChange({ ...data, tag: e.target.value })}
              className="w-full text-sm font-medium bg-transparent outline-none border-b border-black/[0.08] dark:border-white/[0.1] focus:border-neutral-900 dark:focus:border-white pb-1.5"
            />
          </div>
          <ToggleSwitch
            checked={data.showTag}
            onChange={(v) => onChange({ ...data, showTag: v })}
            ariaLabel="Mostrar etiqueta"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-0.5">
              Frase (Estilo Live)
            </label>
            <input
              type="text"
              value={data.phrase}
              placeholder="Live Moment"
              onChange={(e) => onChange({ ...data, phrase: e.target.value })}
              className="w-full text-sm font-medium bg-transparent outline-none border-b border-black/[0.08] dark:border-white/[0.1] focus:border-neutral-900 dark:focus:border-white pb-1.5"
            />
          </div>
          <ToggleSwitch
            checked={data.showPhrase}
            onChange={(v) => onChange({ ...data, showPhrase: v })}
            ariaLabel="Mostrar frase editorial"
          />
        </div>
      </div>

      {/* Date/Time & Location */}
      <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.07] flex flex-col gap-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
          Fecha y lugar
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-0.5">
              Fecha y hora
            </label>
            <input
              type="text"
              value={data.dateTimeRaw}
              placeholder="2026:08:28 17:32:37"
              onChange={(e) => onChange({ ...data, dateTimeRaw: e.target.value })}
              className="w-full text-sm font-mono-tabular bg-transparent outline-none border-b border-black/[0.08] dark:border-white/[0.1] focus:border-neutral-900 dark:focus:border-white pb-1.5"
            />
          </div>
          <ToggleSwitch
            checked={data.showDate}
            onChange={(v) => onChange({ ...data, showDate: v })}
            ariaLabel="Mostrar fecha"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'yyyy.mm.dd_hms', label: 'AAAA.MM.DD HH:MM:SS' },
              { id: 'yyyy.mm.dd_hm', label: 'AAAA.MM.DD HH:MM' },
              { id: 'dd_mm_yyyy_hm', label: 'DD/MM/AAAA HH:MM' },
              { id: 'editorial_en', label: '28 Ago 2026 · 17:32' },
            ] as { id: DateFormatMode; label: string }[]
          ).map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              onClick={() => onChange({ ...data, dateFormat: fmt.id })}
              className={`px-2.5 py-2 rounded-xl text-[11px] font-medium text-left truncate cursor-pointer transition-colors ${
                data.dateFormat === fmt.id
                  ? ''
                  : 'bg-black/[0.03] dark:bg-white/[0.04] text-neutral-600 dark:text-neutral-300'
              }`}
              style={
                data.dateFormat === fmt.id
                  ? {
                      backgroundColor: 'var(--wm-accent-soft)',
                      color: 'var(--wm-accent)',
                    }
                  : undefined
              }
            >
              {fmt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex-1 min-w-0">
            <label className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-0.5">
              Ciudad o lugar
            </label>
            <input
              type="text"
              value={data.location}
              placeholder="Ej. Ciudad de México"
              onChange={(e) => onChange({ ...data, location: e.target.value })}
              className="w-full text-sm font-medium bg-transparent outline-none border-b border-black/[0.08] dark:border-white/[0.1] focus:border-neutral-900 dark:focus:border-white pb-1.5"
            />
          </div>
          <ToggleSwitch
            checked={data.showLocation}
            onChange={(v) => onChange({ ...data, showLocation: v })}
            ariaLabel="Mostrar ubicación"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label className="block text-[11px] text-neutral-500 dark:text-neutral-400 mb-0.5">
              Coordenadas GPS
            </label>
            <input
              type="text"
              value={data.gpsCoords}
              placeholder="Oculto por defecto"
              onChange={(e) => onChange({ ...data, gpsCoords: e.target.value })}
              className="w-full text-xs font-mono-tabular bg-transparent outline-none border-b border-black/[0.08] dark:border-white/[0.1] focus:border-neutral-900 dark:focus:border-white pb-1.5"
            />
          </div>
          <ToggleSwitch
            checked={data.showGps}
            onChange={(v) => {
              triggerHaptic(8);
              onChange({ ...data, showGps: v });
            }}
            ariaLabel="Mostrar coordenadas GPS"
          />
        </div>
      </div>

      {/* Profiles & EXIF Embed */}
      <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.07] flex flex-col gap-3">
        {isJpegSource && (
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium">Actualizar EXIF al exportar</div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Desactivado conserva el original
              </div>
            </div>
            <ToggleSwitch
              checked={data.embedEditedExif}
              onChange={(v) => onChange({ ...data, embedEditedExif: v })}
              ariaLabel="Incluir datos editados en metadatos EXIF"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              onRestoreOriginals();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar
          </button>

          <button
            type="button"
            onClick={() => setShowProfileInput((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--wm-accent-soft)',
              color: 'var(--wm-accent)',
            }}
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            Guardar equipo
          </button>
        </div>

        {showProfileInput && (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newProfileName.trim()) return;
              triggerHaptic(10);
              onSaveProfile(newProfileName.trim());
              setNewProfileName('');
              setShowProfileInput(false);
            }}
          >
            <input
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="Ej. Lente 35mm"
              className="flex-1 px-3 py-2 text-xs rounded-xl bg-black/[0.04] dark:bg-white/[0.07] outline-none"
            />
            <button
              type="submit"
              className="px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer"
              style={{
                backgroundColor: 'var(--wm-accent)',
                color: 'var(--wm-accent-ink)',
              }}
            >
              Guardar
            </button>
          </form>
        )}

        {profiles.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {profiles.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onApplyProfile(p);
                  }}
                  className="font-medium hover:underline cursor-pointer"
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteProfile(p.id)}
                  aria-label={`Eliminar perfil ${p.name}`}
                  className="p-1 text-neutral-400 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const ParamCard: React.FC<{
  label: string;
  placeholder: string;
  value: string;
  enabled: boolean;
  onValueChange: (v: string) => void;
  onToggle: (v: boolean) => void;
}> = ({ label, placeholder, value, enabled, onValueChange, onToggle }) => (
  <div className="px-3 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04]">
    <div className="flex items-center justify-between gap-2 mb-1">
      <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
        {label}
      </span>
      <ToggleSwitch
        checked={enabled}
        onChange={onToggle}
        ariaLabel={`Mostrar ${label}`}
      />
    </div>
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onValueChange(e.target.value)}
      className="w-full text-sm font-semibold font-mono-tabular bg-transparent outline-none"
    />
  </div>
);
