export type WatermarkStyleId =
  | 'classic_center'
  | 'compact_corner'
  | 'lab_bar'
  | 'passepartout'
  | 'live_moment'
  | 'liquid_glass'
  | 'tech_cards'
  | 'side_rail'
  | 'gallery_frame'
  | 'center_split'
  | 'minimal_bar'
  | 'inline_pro';

export type LabBarTone = 'white' | 'dark' | 'auto';

export type DateFormatMode =
  | 'yyyy.mm.dd_hms'
  | 'yyyy.mm.dd_hm'
  | 'dd_mm_yyyy_hm'
  | 'editorial_en';

export type VectorEmblemId =
  | 'aperture'
  | 'optical_ring'
  | 'segmented'
  | 'viewfinder'
  | 'prism'
  | 'monogram_only';

export type LogoSourceType = 'preset' | 'custom_png' | 'text_only';

export type PresetLogoId =
  | 'leica_red'
  | 'leica_white'
  | 'leica_shield'
  | 'hasselblad'
  | 'zeiss'
  | 'canon_red'
  | 'canon_black'
  | 'apple'
  | 'samsung'
  | 'google_pixel'
  | 'sony'
  | 'xiaomi'
  | 'redmi'
  | 'oppo'
  | 'vivo'
  | 'realme'
  | 'nothing'
  | 'asus'
  | 'nokia'
  | 'lg'
  | 'tecno'
  | 'infinix'
  | 'honor'
  | 'huawei'
  | 'nubia'
  | 'oneplus'
  | 'poco'
  | 'motorola'
  | 'zte'
  | 'iqoo'
  | 'xmage';

export type LogoPosition =
  | 'auto'
  | 'left_of_model'
  | 'top_center'
  | 'no_divider'
  | 'hidden';

export type StampWeight = 'light' | 'medium' | 'bold';

export type ExportQuality = 'original' | 'high' | 'light';

export type MediaKind = 'photo' | 'motion_photo' | 'video';

export interface WatermarkData {
  make: string;
  showMake: boolean;
  model: string;
  showModel: boolean;
  focalLength: string;
  showFocal: boolean;
  aperture: string;
  showAperture: boolean;
  shutterSpeed: string;
  showShutter: boolean;
  iso: string;
  showIso: boolean;
  tag: string;
  showTag: boolean;
  phrase: string;
  showPhrase: boolean;
  dateTimeRaw: string; // e.g. "2026:08:28 17:32:37" or ISO-like
  dateFormat: DateFormatMode;
  showDate: boolean;
  location: string;
  showLocation: boolean;
  gpsCoords: string;
  showGps: boolean; // OFF by default for privacy
  embedEditedExif: boolean;
}

export type WatermarkFontId =
  | 'modern_sans'
  | 'editorial_serif'
  | 'condensed'
  | 'mono'
  | 'humanist';

export interface WatermarkStyleConfig {
  styleId: WatermarkStyleId;
  labBarTone: LabBarTone;
  showBottomScrim: boolean;
  motionWatermarkEndOnly: boolean; // Solo en fotos con movimiento (Glass, Clásica, Barra, Esquina)
  watermarkScale: number; // 0.65 .. 1.45
  textScale: number; // 0.75 .. 1.35
  watermarkOpacity: number; // 0.35 .. 1.0
  watermarkColor: string; // text/foreground color for all styles
  watermarkBgColor: string; // background/frame/bar/tint color for all styles
  useAutoBgColor?: boolean; // when true, derive bar/frame/tint from photo palette
  fontFamily: WatermarkFontId;
  accentColor: string;
  // Style 6 Liquid Glass controls
  glassBlur: number; // 0 .. 36
  glassRefraction: number; // 0 .. 1.0
  glassOpacity: number; // 0 .. 1.0
  glassRadius: number; // 0 .. 100 (%)
}

export interface LogoConfig {
  sourceType: LogoSourceType;
  presetId: PresetLogoId;
  customPngDataUrl: string | null; // processed PNG (or original)
  customPngOriginalDataUrl: string | null; // raw uploaded PNG for tolerance re-runs
  removeBackground: boolean;
  bgTolerance: number; // 5 .. 90
  monochromeCustomPng: boolean;
  color: string;
  stampText: string;
  showStampText: boolean;
  stampFont: WatermarkFontId | 'inherit';
  showDivider: boolean;
  stampWeight: StampWeight;
  size: number; // 0.5 .. 2.6
  opacity: number; // 0.2 .. 1.0
  position: LogoPosition;
}

export interface EquipmentProfile {
  id: string;
  name: string;
  make: string;
  model: string;
  focalLength: string;
  tag: string;
}

export interface FavoritePreset {
  id: string;
  name: string;
  createdAt: number;
  style: WatermarkStyleConfig;
  logo: LogoConfig;
  // Snapshot of equipment/visibility preferences
  dataSnapshot: Pick<
    WatermarkData,
    | 'make'
    | 'showMake'
    | 'model'
    | 'showModel'
    | 'focalLength'
    | 'showFocal'
    | 'showAperture'
    | 'showShutter'
    | 'showIso'
    | 'tag'
    | 'showTag'
    | 'phrase'
    | 'showPhrase'
    | 'dateFormat'
    | 'showDate'
    | 'showLocation'
    | 'showGps'
  >;
}

export interface SavedUserPreferences {
  savedAt: number;
  deviceMake: string;
  deviceModel: string;
  showMake: boolean;
  showModel: boolean;
  overrideExifModel: boolean;
  style: WatermarkStyleConfig;
  logo: LogoConfig;
}

export interface DynamicPalette {
  lightAccent: string;
  darkAccent: string;
  accentInk: string;
  softSurface: string;
  labAutoBg: string;
  labAutoText: string;
  dominantHex: string;
  bgBase: string;
  orb1: string;
  orb2: string;
  orb3: string;
  glassTintRgb: string;
  borderTintRgb: string;
}

export interface LoadedMedia {
  kind: MediaKind;
  fileName: string;
  fileSize: number;
  mimeType: string;
  width: number;
  height: number;
  // For photo / motion photo cover
  coverCanvas: HTMLCanvasElement;
  originalExifSegment: Uint8Array | null;
  originalExifData: Partial<WatermarkData>;
  // For motion photo or video
  videoBlob: Blob | null;
  videoUrl: string | null;
  durationSec: number;
  fpsEstimate: number;
  hasAudio: boolean;
  presentationTimestampUs: number;
  // Timeline trim state (seconds)
  trimStartSec: number;
  trimEndSec: number;
  coverTimeSec: number;
  keepAudio: boolean;
}
