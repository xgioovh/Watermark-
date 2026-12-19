export type LangCode =
  | 'es' | 'en' | 'pt' | 'fr' | 'de' | 'it' | 'ru'
  | 'zh' | 'zh-TW' | 'ja' | 'ko'
  | 'ar' | 'hi' | 'bn' | 'tr' | 'vi' | 'th' | 'id' | 'ms' | 'fil'
  | 'pl' | 'uk' | 'nl' | 'sv' | 'no' | 'da' | 'fi' | 'cs' | 'el'
  | 'he' | 'fa' | 'ur' | 'ro' | 'hu' | 'sw';

export type LanguageSetting = 'auto' | LangCode;

export interface LanguageOption {
  code: LanguageSetting;
  nativeName: string;
  regionHint?: string;
  dir?: 'ltr' | 'rtl';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'auto', nativeName: 'Auto (Sistema)' },
  { code: 'es', nativeName: 'Español' },
  { code: 'en', nativeName: 'English' },
  { code: 'pt', nativeName: 'Português' },
  { code: 'fr', nativeName: 'Français' },
  { code: 'de', nativeName: 'Deutsch' },
  { code: 'it', nativeName: 'Italiano' },
  { code: 'ru', nativeName: 'Русский' },
  { code: 'zh', nativeName: '简体中文' },
  { code: 'zh-TW', nativeName: '繁體中文' },
  { code: 'ja', nativeName: '日本語' },
  { code: 'ko', nativeName: '한국어' },
  { code: 'ar', nativeName: 'العربية', dir: 'rtl' },
  { code: 'hi', nativeName: 'हिन्दी' },
  { code: 'bn', nativeName: 'বাংলা' },
  { code: 'tr', nativeName: 'Türkçe' },
  { code: 'vi', nativeName: 'Tiếng Việt' },
  { code: 'th', nativeName: 'ไทย' },
  { code: 'id', nativeName: 'Bahasa Indonesia' },
  { code: 'ms', nativeName: 'Bahasa Melayu' },
  { code: 'fil', nativeName: 'Filipino' },
  { code: 'pl', nativeName: 'Polski' },
  { code: 'uk', nativeName: 'Українська' },
  { code: 'nl', nativeName: 'Nederlands' },
  { code: 'sv', nativeName: 'Svenska' },
  { code: 'no', nativeName: 'Norsk' },
  { code: 'da', nativeName: 'Dansk' },
  { code: 'fi', nativeName: 'Suomi' },
  { code: 'cs', nativeName: 'Čeština' },
  { code: 'el', nativeName: 'Ελληνικά' },
  { code: 'he', nativeName: 'עברית', dir: 'rtl' },
  { code: 'fa', nativeName: 'فارسی', dir: 'rtl' },
  { code: 'ur', nativeName: 'اردو', dir: 'rtl' },
  { code: 'ro', nativeName: 'Română' },
  { code: 'hu', nativeName: 'Magyar' },
  { code: 'sw', nativeName: 'Kiswahili' },
];

export interface UIStrings {
  photo: string;
  video: string;
  openingFile: string;
  noGalleryApp: string;
  openFileError: string;
  heroTitle: string;
  heroSubtitle: string;
  settings: string;
  appearance: string;
  dark: string;
  light: string;
  language: string;
  autoSystem: string;
  detectedLabel: string;
  done: string;
  close: string;
  back: string;
  save: string;
  share: string;
  cancel: string;
  processing: string;
  ready: string;
  tabStyles: string;
  tabData: string;
  tabLogo: string;
  style: string;
  font: string;
  colors: string;
  textDetails: string;
  bgFrame: string;
  autoPhoto: string;
  createColor: string;
  glass: string;
  radius: string;
  blur: string;
  refraction: string;
  glassOpacity: string;
  logoSize: string;
  markSize: string;
  textScale: string;
  opacity: string;
  bottomScrim: string;
  bottomScrimHint: string;
  accentDividers: string;
  motionEndOnly: string;
  device: string;
  deviceName: string;
  brandOptional: string;
  parameters: string;
  focal: string;
  aperture: string;
  shutter: string;
  tag: string;
  tagHint: string;
  phraseLive: string;
  datePlace: string;
  dateTime: string;
  location: string;
  gpsCoords: string;
  restore: string;
  saveGear: string;
  embedExif: string;
  logos: string;
  recolorMono: string;
  original: string;
  removeSolidBg: string;
  tolerance: string;
  logoName: string;
  showTextWithLogo: string;
  dividerLine: string;
  size: string;
  quality: string;
  format: string;
  high: string;
  lightQ: string;
  play: string;
  pause: string;
  audio: string;
  start: string;
  end: string;
  coverFrame: string;
  motionDetected: string;
  restoredToast: string;
  text: string;
  styleMinimal: string;
  styleGlass: string;
  styleClassic: string;
  styleCorner: string;
  styleBar: string;
  styleFrame: string;
  styleCards: string;
  styleRail: string;
  styleGallery: string;
  styleSplit: string;
  styleLive: string;
  styleInline: string;
  photoEditor: string;
  comingSoon: string;
  comingSoonDesc: string;
}

const ES: UIStrings = {
  photo: 'Foto',
  video: 'Video',
  openingFile: 'Abriendo archivo...',
  noGalleryApp: 'No se encontró una aplicación de Fotos o Galería en el dispositivo.',
  openFileError: 'No se pudo abrir el archivo seleccionado. Intenta con otro.',
  heroTitle: 'Tus fotos con firma óptica',
  heroSubtitle: 'Elige una foto o video para añadir marcos, cristal líquido y los datos de tu dispositivo sin conexión.',
  settings: 'Ajustes',
  appearance: 'Tema',
  dark: 'Oscuro',
  light: 'Claro',
  language: 'Idioma',
  autoSystem: 'Auto (Sistema)',
  detectedLabel: 'Detectado',
  done: 'Listo',
  close: 'Cerrar',
  back: 'Volver',
  save: 'Guardar',
  share: 'Compartir',
  cancel: 'Cancelar',
  processing: 'Procesando...',
  ready: 'Listo',
  tabStyles: 'Estilos',
  tabData: 'Datos',
  tabLogo: 'Logo',
  style: 'Estilo',
  font: 'Fuente',
  colors: 'Colores de la marca',
  textDetails: 'Texto y detalles',
  bgFrame: 'Fondo y marco',
  autoPhoto: 'Auto (foto)',
  createColor: 'Crear color',
  glass: 'Cristal',
  radius: 'Bordes',
  blur: 'Desenfoque',
  refraction: 'Refracción',
  glassOpacity: 'Opacidad del cristal',
  logoSize: 'Tamaño del logo',
  markSize: 'Tamaño de marca',
  textScale: 'Escala de texto',
  opacity: 'Opacidad',
  bottomScrim: 'Sombra inferior',
  bottomScrimHint: 'Mejora contraste en fotos claras',
  accentDividers: 'Acento y divisores',
  motionEndOnly: 'Mostrar al final del movimiento',
  device: 'Dispositivo',
  deviceName: 'Nombre del dispositivo',
  brandOptional: 'Marca (opcional)',
  parameters: 'Parámetros',
  focal: 'Focal',
  aperture: 'Apertura',
  shutter: 'Obturador',
  tag: 'Etiqueta',
  tagHint: 'Texto o firma',
  phraseLive: 'Frase (Estilo Live)',
  datePlace: 'Fecha y lugar',
  dateTime: 'Fecha y hora',
  location: 'Ciudad o lugar',
  gpsCoords: 'Coordenadas GPS',
  restore: 'Restaurar',
  saveGear: 'Guardar equipo',
  embedExif: 'Actualizar EXIF al exportar',
  logos: 'Logos',
  recolorMono: 'Recolorear en un solo tono',
  original: 'Original',
  removeSolidBg: 'Quitar fondo sólido',
  tolerance: 'Tolerancia',
  logoName: 'Nombre del logo',
  showTextWithLogo: 'Mostrar texto junto al logo',
  dividerLine: 'Línea divisoria',
  size: 'Tamaño',
  quality: 'Calidad',
  format: 'Formato',
  high: 'Alta',
  lightQ: 'Ligera',
  play: 'Reproducir',
  pause: 'Pausar',
  audio: 'Audio',
  start: 'Inicio',
  end: 'Fin',
  coverFrame: 'Fotograma de portada',
  motionDetected: 'Foto en movimiento detectada',
  restoredToast: 'Metadatos originales restaurados',
  text: 'Texto',
  styleMinimal: 'Minimal',
  styleGlass: 'Glass',
  styleClassic: 'Clásica',
  styleCorner: 'Esquina',
  styleBar: 'Barra',
  styleFrame: 'Marco',
  styleCards: 'Fichas',
  styleRail: 'Lateral',
  styleGallery: 'Galería',
  styleSplit: 'Horizonte',
  styleLive: 'Live',
  styleInline: 'Firma',
  photoEditor: 'Editor de fotos',
  comingSoon: 'Próximamente',
  comingSoonDesc: 'Esta función estará disponible en una próxima actualización.',
};

const EN: UIStrings = {
  photo: 'Photo',
  video: 'Video',
  openingFile: 'Opening file...',
  noGalleryApp: 'No Photos or Gallery app was found on this device.',
  openFileError: 'Could not open the selected file. Try another one.',
  heroTitle: 'Your photos with optical signature',
  heroSubtitle: 'Pick a photo or video to add frames, liquid glass, and your device specs offline.',
  settings: 'Settings',
  appearance: 'Theme',
  dark: 'Dark',
  light: 'Light',
  language: 'Language',
  autoSystem: 'Auto (System)',
  detectedLabel: 'Detected',
  done: 'Done',
  close: 'Close',
  back: 'Back',
  save: 'Save',
  share: 'Share',
  cancel: 'Cancel',
  processing: 'Processing...',
  ready: 'Done',
  tabStyles: 'Styles',
  tabData: 'Details',
  tabLogo: 'Logo',
  style: 'Style',
  font: 'Font',
  colors: 'Watermark colors',
  textDetails: 'Text & details',
  bgFrame: 'Background & frame',
  autoPhoto: 'Auto (photo)',
  createColor: 'Custom color',
  glass: 'Glass',
  radius: 'Corners',
  blur: 'Blur',
  refraction: 'Refraction',
  glassOpacity: 'Glass opacity',
  logoSize: 'Logo size',
  markSize: 'Watermark size',
  textScale: 'Text scale',
  opacity: 'Opacity',
  bottomScrim: 'Bottom scrim',
  bottomScrimHint: 'Improves contrast on bright photos',
  accentDividers: 'Accent & dividers',
  motionEndOnly: 'Show at end of motion',
  device: 'Device',
  deviceName: 'Device name',
  brandOptional: 'Brand (optional)',
  parameters: 'Parameters',
  focal: 'Focal',
  aperture: 'Aperture',
  shutter: 'Shutter',
  tag: 'Tag',
  tagHint: 'Text or signature',
  phraseLive: 'Phrase (Live Style)',
  datePlace: 'Date & location',
  dateTime: 'Date & time',
  location: 'City or place',
  gpsCoords: 'GPS coordinates',
  restore: 'Reset',
  saveGear: 'Save gear',
  embedExif: 'Update EXIF on export',
  logos: 'Logos',
  recolorMono: 'Single-color tint',
  original: 'Original',
  removeSolidBg: 'Remove solid background',
  tolerance: 'Tolerance',
  logoName: 'Logo text',
  showTextWithLogo: 'Show text with logo',
  dividerLine: 'Divider line',
  size: 'Size',
  quality: 'Quality',
  format: 'Format',
  high: 'High',
  lightQ: 'Light',
  play: 'Play',
  pause: 'Pause',
  audio: 'Audio',
  start: 'Start',
  end: 'End',
  coverFrame: 'Cover frame',
  motionDetected: 'Motion photo detected',
  restoredToast: 'Original metadata restored',
  text: 'Text',
  styleMinimal: 'Minimal',
  styleGlass: 'Glass',
  styleClassic: 'Classic',
  styleCorner: 'Corner',
  styleBar: 'Bar',
  styleFrame: 'Frame',
  styleCards: 'Cards',
  styleRail: 'Side',
  styleGallery: 'Gallery',
  styleSplit: 'Split',
  styleLive: 'Live',
  styleInline: 'Inline',
  photoEditor: 'Photo Editor',
  comingSoon: 'Coming soon',
  comingSoonDesc: 'This feature will be available in an upcoming update.',
};

const PT: Partial<UIStrings> = {
  photo: 'Foto', video: 'Vídeo', openingFile: 'Abrindo arquivo...', settings: 'Ajustes',
  appearance: 'Tema', dark: 'Escuro', light: 'Claro', language: 'Idioma', autoSystem: 'Auto (Sistema)',
  detectedLabel: 'Detectado', done: 'Concluído', close: 'Fechar', back: 'Voltar', save: 'Salvar',
  share: 'Compartilhar', cancel: 'Cancelar', processing: 'Processando...', ready: 'Pronto',
  tabStyles: 'Estilos', tabData: 'Dados', tabLogo: 'Logo', style: 'Estilo', font: 'Fonte',
  colors: 'Cores da marca', textDetails: 'Texto e detalhes', bgFrame: 'Fundo e moldura',
  autoPhoto: 'Auto (foto)', createColor: 'Criar cor', glass: 'Vidro', radius: 'Bordas',
  blur: 'Desfoque', refraction: 'Refração', glassOpacity: 'Opacidade do vidro',
  logoSize: 'Tamanho do logo', markSize: 'Tamanho da marca', textScale: 'Escala do texto',
  opacity: 'Opacidade', device: 'Dispositivo', deviceName: 'Nome do dispositivo',
  parameters: 'Parâmetros', datePlace: 'Data e local', restore: 'Restaurar', logos: 'Logos',
  original: 'Original', quality: 'Qualidade', format: 'Formato', play: 'Reproduzir', pause: 'Pausar',
  heroTitle: 'Suas fotos com assinatura óptica',
  heroSubtitle: 'Escolha uma foto ou vídeo para adicionar molduras, vidro líquido e dados do dispositivo offline.',
  photoEditor: 'Editor de fotos', comingSoon: 'Em breve',
  comingSoonDesc: 'Este recurso estará disponível em uma próxima atualização.',
};

const FR: Partial<UIStrings> = {
  photo: 'Photo', video: 'Vidéo', openingFile: 'Ouverture...', settings: 'Réglages',
  appearance: 'Thème', dark: 'Sombre', light: 'Clair', language: 'Langue', autoSystem: 'Auto (Système)',
  detectedLabel: 'Détecté', done: 'Terminé', close: 'Fermer', back: 'Retour', save: 'Enregistrer',
  share: 'Partager', cancel: 'Annuler', processing: 'Traitement...', ready: 'Prêt',
  tabStyles: 'Styles', tabData: 'Données', tabLogo: 'Logo', style: 'Style', font: 'Police',
  colors: 'Couleurs', textDetails: 'Texte et détails', bgFrame: 'Fond et cadre',
  autoPhoto: 'Auto (photo)', createColor: 'Couleur libre', glass: 'Verre', radius: 'Angles',
  blur: 'Flou', refraction: 'Réfraction', glassOpacity: 'Opacité du verre',
  logoSize: 'Taille du logo', markSize: 'Taille marque', textScale: 'Échelle texte',
  opacity: 'Opacité', device: 'Appareil', deviceName: "Nom de l'appareil",
  parameters: 'Paramètres', datePlace: 'Date et lieu', restore: 'Réinitialiser', logos: 'Logos',
  original: 'Original', quality: 'Qualité', format: 'Format', play: 'Lire', pause: 'Pause',
  heroTitle: 'Vos photos avec signature optique',
  heroSubtitle: 'Choisissez une photo ou vidéo pour ajouter cadres, verre liquide et métadonnées hors ligne.',
  photoEditor: 'Éditeur photo', comingSoon: 'Bientôt disponible',
  comingSoonDesc: 'Cette fonctionnalité sera disponible dans une prochaine mise à jour.',
};

const DE: Partial<UIStrings> = {
  photo: 'Foto', video: 'Video', openingFile: 'Wird geöffnet...', settings: 'Einstellungen',
  appearance: 'Design', dark: 'Dunkel', light: 'Hell', language: 'Sprache', autoSystem: 'Auto (System)',
  detectedLabel: 'Erkannt', done: 'Fertig', close: 'Schließen', back: 'Zurück', save: 'Speichern',
  share: 'Teilen', cancel: 'Abbrechen', processing: 'Verarbeite...', ready: 'Fertig',
  tabStyles: 'Stile', tabData: 'Daten', tabLogo: 'Logo', style: 'Stil', font: 'Schrift',
  colors: 'Farben', textDetails: 'Text & Details', bgFrame: 'Hintergrund & Rahmen',
  autoPhoto: 'Auto (Foto)', createColor: 'Eigene Farbe', glass: 'Glas', radius: 'Ecken',
  blur: 'Unschärfe', refraction: 'Brechung', glassOpacity: 'Glasdeckkraft',
  logoSize: 'Logogröße', markSize: 'Markengröße', textScale: 'Textgröße',
  opacity: 'Deckkraft', device: 'Gerät', deviceName: 'Gerätename',
  parameters: 'Parameter', datePlace: 'Datum & Ort', restore: 'Zurücksetzen', logos: 'Logos',
  original: 'Original', quality: 'Qualität', format: 'Format', play: 'Abspielen', pause: 'Pause',
  heroTitle: 'Deine Fotos mit optischer Signatur',
  heroSubtitle: 'Wähle ein Foto oder Video für Rahmen, Liquid Glass und Gerätedaten komplett offline.',
  photoEditor: 'Fotoeditor', comingSoon: 'Demnächst',
  comingSoonDesc: 'Diese Funktion wird in einem kommenden Update verfügbar sein.',
};

const IT: Partial<UIStrings> = {
  photo: 'Foto', video: 'Video', openingFile: 'Apertura...', settings: 'Impostazioni',
  appearance: 'Tema', dark: 'Scuro', light: 'Chiaro', language: 'Lingua', autoSystem: 'Auto (Sistema)',
  detectedLabel: 'Rilevato', done: 'Fatto', close: 'Chiudi', back: 'Indietro', save: 'Salva',
  share: 'Condividi', cancel: 'Annulla', processing: 'Elaborazione...', ready: 'Pronto',
  tabStyles: 'Stili', tabData: 'Dati', tabLogo: 'Logo', style: 'Stile', font: 'Carattere',
  colors: 'Colori', textDetails: 'Testo e dettagli', bgFrame: 'Sfondo e cornice',
  autoPhoto: 'Auto (foto)', createColor: 'Colore libero', glass: 'Vetro', radius: 'Angoli',
  blur: 'Sfocatura', refraction: 'Rifrazione', glassOpacity: 'Opacità vetro',
  device: 'Dispositivo', deviceName: 'Nome dispositivo', parameters: 'Parametri',
  datePlace: 'Data e luogo', restore: 'Ripristina', logos: 'Loghi',
  original: 'Originale', quality: 'Qualità', format: 'Formato', play: 'Riproduci', pause: 'Pausa',
  heroTitle: 'Le tue foto con firma ottica',
  heroSubtitle: 'Scegli una foto o video per aggiungere cornici, vetro liquido e dati offline.',
  photoEditor: 'Editor foto', comingSoon: 'In arrivo',
  comingSoonDesc: 'Questa funzione sarà disponibile in un prossimo aggiornamento.',
};

const RU: Partial<UIStrings> = {
  photo: 'Фото', video: 'Видео', openingFile: 'Открытие...', settings: 'Настройки',
  appearance: 'Тема', dark: 'Тёмная', light: 'Светлая', language: 'Язык', autoSystem: 'Авто (система)',
  detectedLabel: 'Определено', done: 'Готово', close: 'Закрыть', back: 'Назад', save: 'Сохранить',
  share: 'Поделиться', cancel: 'Отмена', processing: 'Обработка...', ready: 'Готово',
  tabStyles: 'Стили', tabData: 'Данные', tabLogo: 'Логотип', style: 'Стиль', font: 'Шрифт',
  colors: 'Цвета', textDetails: 'Текст и детали', bgFrame: 'Фон и рамка',
  autoPhoto: 'Авто (фото)', createColor: 'Свой цвет', glass: 'Стекло', radius: 'Углы',
  blur: 'Размытие', refraction: 'Преломление', device: 'Устройство', deviceName: 'Название устройства',
  parameters: 'Параметры', restore: 'Сбросить', original: 'Оригинал', quality: 'Качество', format: 'Формат',
  play: 'Воспроизвести', pause: 'Пауза', heroTitle: 'Ваши фото с фирменным стилем',
};

const ZH: Partial<UIStrings> = {
  photo: '照片', video: '视频', openingFile: '正在打开...', settings: '设置',
  appearance: '外观', dark: '深色', light: '浅色', language: '语言', autoSystem: '自动（系统）',
  detectedLabel: '已检测', done: '完成', close: '关闭', back: '返回', save: '保存',
  share: '分享', cancel: '取消', processing: '处理中...', ready: '已完成',
  tabStyles: '样式', tabData: '参数', tabLogo: '标志', style: '样式', font: '字体',
  colors: '颜色', textDetails: '文字与细节', bgFrame: '背景与边框',
  autoPhoto: '自动（照片）', createColor: '自定义颜色', glass: '玻璃', radius: '圆角',
  blur: '模糊', refraction: '折射', glassOpacity: '透明度', logoSize: '标志大小',
  markSize: '水印大小', textScale: '文字比例', opacity: '不透明度',
  device: '设备', deviceName: '设备名称', parameters: '光学参数', datePlace: '日期与地点',
  restore: '重置', logos: '品牌标志', original: '原始', quality: '画质', format: '格式',
  play: '播放', pause: '暂停', heroTitle: '为照片赋予光学签名',
  heroSubtitle: '选择照片或视频，离线添加相框、液态玻璃水印和设备参数。',
};

const ZH_TW: Partial<UIStrings> = {
  photo: '相片', video: '影片', openingFile: '開啟中...', settings: '設定',
  appearance: '外觀', dark: '深色', light: '淺色', language: '語言', autoSystem: '自動（系統）',
  detectedLabel: '已偵測', done: '完成', close: '關閉', back: '返回', save: '儲存',
  share: '分享', cancel: '取消', processing: '處理中...', ready: '已完成',
  tabStyles: '樣式', tabData: '參數', tabLogo: '標誌', style: '樣式', font: '字體',
  colors: '顏色', textDetails: '文字與細節', bgFrame: '背景與邊框',
  autoPhoto: '自動（相片）', createColor: '自訂顏色', glass: '玻璃', radius: '圓角',
  blur: '模糊', refraction: '折射', device: '裝置', deviceName: '裝置名稱',
  restore: '重設', original: '原始', quality: '畫質', format: '格式', play: '播放', pause: '暫停',
};

const JA: Partial<UIStrings> = {
  photo: '写真', video: '動画', openingFile: '読み込み中...', settings: '設定',
  appearance: 'テーマ', dark: 'ダーク', light: 'ライト', language: '言語', autoSystem: '自動（システム）',
  detectedLabel: '検出済み', done: '完了', close: '閉じる', back: '戻る', save: '保存',
  share: '共有', cancel: 'キャンセル', processing: '処理中...', ready: '完了',
  tabStyles: 'スタイル', tabData: 'データ', tabLogo: 'ロゴ', style: 'スタイル', font: 'フォント',
  colors: 'カラー', textDetails: '文字と詳細', bgFrame: '背景とフレーム',
  autoPhoto: '自動（写真）', createColor: 'カスタム色', glass: 'ガラス', radius: '角丸',
  blur: 'ぼかし', refraction: '屈折', device: 'デバイス', deviceName: 'デバイス名',
  parameters: 'パラメータ', restore: 'リセット', original: 'オリジナル', quality: '画質', format: '形式',
  play: '再生', pause: '一時停止', heroTitle: '写真に光学シグネチャーを',
};

const KO: Partial<UIStrings> = {
  photo: '사진', video: '동영상', openingFile: '여는 중...', settings: '설정',
  appearance: '테마', dark: '다크', light: '라이트', language: '언어', autoSystem: '자동 (시스템)',
  detectedLabel: '감지됨', done: '완료', close: '닫기', back: '뒤로', save: '저장',
  share: '공유', cancel: '취소', processing: '처리 중...', ready: '완료',
  tabStyles: '스타일', tabData: '정보', tabLogo: '로고', style: '스타일', font: '글꼴',
  colors: '색상', textDetails: '텍스트 및 세부', bgFrame: '배경 및 프레임',
  autoPhoto: '자동 (사진)', createColor: '사용자 색상', glass: '유리', radius: '모서리',
  blur: '흐림', refraction: '굴절', device: '기기', deviceName: '기기 이름',
  restore: '초기화', original: '원본', quality: '화질', format: '형식', play: '재생', pause: '일시정지',
};

const AR: Partial<UIStrings> = {
  photo: 'صورة', video: 'فيديو', openingFile: 'جارٍ الفتح...', settings: 'الإعدادات',
  appearance: 'المظهر', dark: 'داكن', light: 'فاتح', language: 'اللغة', autoSystem: 'تلقائي (النظام)',
  detectedLabel: 'مكتشف', done: 'تم', close: 'إغلاق', back: 'رجوع', save: 'حفظ',
  share: 'مشاركة', cancel: 'إلغاء', processing: 'جارٍ المعالجة...', ready: 'جاهز',
  tabStyles: 'الأنماط', tabData: 'البيانات', tabLogo: 'الشعار', style: 'النمط', font: 'الخط',
  colors: 'الألوان', textDetails: 'النص والتفاصيل', bgFrame: 'الخلفية والإطار',
  autoPhoto: 'تلقائي (صورة)', createColor: 'لون مخصص', device: 'الجهاز', deviceName: 'اسم الجهاز',
  restore: 'إعادة ضبط', original: 'أصلي', quality: 'الجودة', format: 'الصيغة', play: 'تشغيل', pause: 'إيقاف',
};

const HI: Partial<UIStrings> = {
  photo: 'फ़ोटो', video: 'वीडियो', settings: 'सेटिंग्स', appearance: 'थीम', dark: 'डार्क', light: 'लाइट',
  language: 'भाषा', autoSystem: 'ऑटो (सिस्टम)', done: 'हो गया', close: 'बंद करें', back: 'वापस',
  save: 'सेव करें', share: 'शेयर करें', cancel: 'रद्द करें', tabStyles: 'स्टाइल', tabData: 'विवरण',
  tabLogo: 'लोगो', device: 'डिवाइस', deviceName: 'डिवाइस का नाम', quality: 'गुणवत्ता', format: 'फ़ॉर्मेट',
};

const BN: Partial<UIStrings> = {
  photo: 'ছবি', video: 'ভিডিও', settings: 'সেটিংস', appearance: 'থিম', dark: 'ডার্ক', light: 'লাইট',
  language: 'ভাষা', autoSystem: 'অটো (সিস্টেম)', done: 'সম্পন্ন', close: 'বন্ধ', back: 'পিছনে',
  save: 'সংরক্ষণ', share: 'শেয়ার', cancel: 'বাতিল', tabStyles: 'স্টাইল', tabData: 'তথ্য', tabLogo: 'লোগো',
};

const TR: Partial<UIStrings> = {
  photo: 'Fotoğraf', video: 'Video', settings: 'Ayarlar', appearance: 'Tema', dark: 'Koyu', light: 'Açık',
  language: 'Dil', autoSystem: 'Otomatik (Sistem)', done: 'Bitti', close: 'Kapat', back: 'Geri',
  save: 'Kaydet', share: 'Paylaş', cancel: 'İptal', tabStyles: 'Stiller', tabData: 'Bilgi', tabLogo: 'Logo',
  colors: 'Renkler', device: 'Cihaz', deviceName: 'Cihaz adı', quality: 'Kalite', format: 'Biçim',
};

const VI: Partial<UIStrings> = {
  photo: 'Ảnh', video: 'Video', settings: 'Cài đặt', appearance: 'Giao diện', dark: 'Tối', light: 'Sáng',
  language: 'Ngôn ngữ', autoSystem: 'Tự động (Hệ thống)', done: 'Xong', close: 'Đóng', back: 'Quay lại',
  save: 'Lưu', share: 'Chia sẻ', cancel: 'Hủy', tabStyles: 'Kiểu', tabData: 'Dữ liệu', tabLogo: 'Logo',
};

const TH: Partial<UIStrings> = {
  photo: 'รูปภาพ', video: 'วิดีโอ', settings: 'การตั้งค่า', appearance: 'ธีม', dark: 'มืด', light: 'สว่าง',
  language: 'ภาษา', autoSystem: 'อัตโนมัติ (ระบบ)', done: 'เสร็จสิ้น', close: 'ปิด', back: 'กลับ',
  save: 'บันทึก', share: 'แชร์', cancel: 'ยกเลิก', tabStyles: 'สไตล์', tabData: 'ข้อมูล', tabLogo: 'โลโก้',
};

const ID: Partial<UIStrings> = {
  photo: 'Foto', video: 'Video', settings: 'Pengaturan', appearance: 'Tema', dark: 'Gelap', light: 'Terang',
  language: 'Bahasa', autoSystem: 'Otomatis (Sistem)', done: 'Selesai', close: 'Tutup', back: 'Kembali',
  save: 'Simpan', share: 'Bagikan', cancel: 'Batal', tabStyles: 'Gaya', tabData: 'Data', tabLogo: 'Logo',
};

const MS: Partial<UIStrings> = {
  photo: 'Foto', video: 'Video', settings: 'Tetapan', appearance: 'Tema', dark: 'Gelap', light: 'Cerah',
  language: 'Bahasa', autoSystem: 'Auto (Sistem)', done: 'Selesai', close: 'Tutup', back: 'Kembali',
  save: 'Simpan', share: 'Kongsi', cancel: 'Batal', tabStyles: 'Gaya', tabData: 'Data', tabLogo: 'Logo',
};

const FIL: Partial<UIStrings> = {
  photo: 'Larawan', video: 'Video', settings: 'Mga Setting', appearance: 'Tema', dark: 'Madilim', light: 'Maliwanag',
  language: 'Wika', autoSystem: 'Auto (System)', done: 'Tapos', close: 'Isara', back: 'Bumalik',
  save: 'I-save', share: 'Ibahagi', cancel: 'Kanselahin', tabStyles: 'Estilo', tabData: 'Detalye', tabLogo: 'Logo',
};

const PL: Partial<UIStrings> = {
  photo: 'Zdjęcie', video: 'Wideo', settings: 'Ustawienia', appearance: 'Motyw', dark: 'Ciemny', light: 'Jasny',
  language: 'Język', autoSystem: 'Auto (System)', done: 'Gotowe', close: 'Zamknij', back: 'Wstecz',
  save: 'Zapisz', share: 'Udostępnij', cancel: 'Anuluj', tabStyles: 'Style', tabData: 'Dane', tabLogo: 'Logo',
};

const UK: Partial<UIStrings> = {
  photo: 'Фото', video: 'Відео', settings: 'Налаштування', appearance: 'Тема', dark: 'Темна', light: 'Світла',
  language: 'Мова', autoSystem: 'Авто (система)', done: 'Готово', close: 'Закрити', back: 'Назад',
  save: 'Зберегти', share: 'Поділитися', cancel: 'Скасувати', tabStyles: 'Стилі', tabData: 'Дані', tabLogo: 'Лого',
};

const NL: Partial<UIStrings> = {
  photo: 'Foto', video: 'Video', settings: 'Instellingen', appearance: 'Thema', dark: 'Donker', light: 'Licht',
  language: 'Taal', autoSystem: 'Auto (Systeem)', done: 'Klaar', close: 'Sluiten', back: 'Terug',
  save: 'Opslaan', share: 'Delen', cancel: 'Annuleren', tabStyles: 'Stijlen', tabData: 'Gegevens', tabLogo: 'Logo',
};

const SV: Partial<UIStrings> = {
  photo: 'Foto', video: 'Video', settings: 'Inställningar', appearance: 'Tema', dark: 'Mörkt', light: 'Ljust',
  language: 'Språk', autoSystem: 'Auto (System)', done: 'Klar', close: 'Stäng', back: 'Tillbaka',
  save: 'Spara', share: 'Dela', cancel: 'Avbryt', tabStyles: 'Stilar', tabData: 'Data', tabLogo: 'Logotyp',
};

const NO: Partial<UIStrings> = {
  photo: 'Bilde', video: 'Video', settings: 'Innstillinger', appearance: 'Tema', dark: 'Mørkt', light: 'Lyst',
  language: 'Språk', autoSystem: 'Auto (System)', done: 'Ferdig', close: 'Lukk', back: 'Tilbake',
  save: 'Lagre', share: 'Del', cancel: 'Avbryt', tabStyles: 'Stiler', tabData: 'Data', tabLogo: 'Logo',
};

const DA: Partial<UIStrings> = {
  photo: 'Foto', video: 'Video', settings: 'Indstillinger', appearance: 'Tema', dark: 'Mørkt', light: 'Lyst',
  language: 'Sprog', autoSystem: 'Auto (System)', done: 'Færdig', close: 'Luk', back: 'Tilbage',
  save: 'Gem', share: 'Del', cancel: 'Annuller', tabStyles: 'Stilarter', tabData: 'Data', tabLogo: 'Logo',
};

const FI: Partial<UIStrings> = {
  photo: 'Kuva', video: 'Video', settings: 'Asetukset', appearance: 'Teema', dark: 'Tumma', light: 'Vaalea',
  language: 'Kieli', autoSystem: 'Automaattinen', done: 'Valmis', close: 'Sulje', back: 'Takaisin',
  save: 'Tallenna', share: 'Jaa', cancel: 'Peruuta', tabStyles: 'Tyylit', tabData: 'Tiedot', tabLogo: 'Logo',
};

const CS: Partial<UIStrings> = {
  photo: 'Fotka', video: 'Video', settings: 'Nastavení', appearance: 'Motiv', dark: 'Tmavý', light: 'Světlý',
  language: 'Jazyk', autoSystem: 'Auto (Systém)', done: 'Hotovo', close: 'Zavřít', back: 'Zpět',
  save: 'Uložit', share: 'Sdílet', cancel: 'Zrušit', tabStyles: 'Styly', tabData: 'Údaje', tabLogo: 'Logo',
};

const EL: Partial<UIStrings> = {
  photo: 'Φωτογραφία', video: 'Βίντεο', settings: 'Ρυθμίσεις', appearance: 'Θέμα', dark: 'Σκούρο', light: 'Φωτεινό',
  language: 'Γλώσσα', autoSystem: 'Αυτόματο', done: 'Έτοιμο', close: 'Κλείσιμο', back: 'Πίσω',
  save: 'Αποθήκευση', share: 'Κοινοποίηση', cancel: 'Ακύρωση', tabStyles: 'Στυλ', tabData: 'Δεδομένα', tabLogo: 'Λογότυπο',
};

const HE: Partial<UIStrings> = {
  photo: 'תמונה', video: 'וידאו', settings: 'הגדרות', appearance: 'ערכת נושא', dark: 'כהה', light: 'בהיר',
  language: 'שפה', autoSystem: 'אוטומטי', done: 'סיום', close: 'סגור', back: 'חזור',
  save: 'שמור', share: 'שתף', cancel: 'ביטול', tabStyles: 'סגנונות', tabData: 'פרטים', tabLogo: 'לוגו',
};

const FA: Partial<UIStrings> = {
  photo: 'عکس', video: 'ویدیو', settings: 'تنظیمات', appearance: 'پوسته', dark: 'تیره', light: 'روشن',
  language: 'زبان', autoSystem: 'خودکار (سیستم)', done: 'تأیید', close: 'بستن', back: 'بازگشت',
  save: 'ذخیره', share: 'اشتراک', cancel: 'لغو', tabStyles: 'سبک‌ها', tabData: 'اطلاعات', tabLogo: 'لوگو',
};

const UR: Partial<UIStrings> = {
  photo: 'تصویر', video: 'ویڈیو', settings: 'ترتیبات', appearance: 'تھیم', dark: 'ڈارک', light: 'لائٹ',
  language: 'زبان', autoSystem: 'خودکار', done: 'مکمل', close: 'بند کریں', back: 'واپس',
  save: 'محفوظ کریں', share: 'شیئر کریں', cancel: 'منسوخ', tabStyles: 'اسٹائلز', tabData: 'تفصیل', tabLogo: 'لوگو',
};

const RO: Partial<UIStrings> = {
  photo: 'Foto', video: 'Video', settings: 'Setări', appearance: 'Temă', dark: 'Întunecat', light: 'Luminos',
  language: 'Limbă', autoSystem: 'Auto (Sistem)', done: 'Gata', close: 'Închide', back: 'Înapoi',
  save: 'Salvează', share: 'Distribuie', cancel: 'Anulează', tabStyles: 'Stiluri', tabData: 'Date', tabLogo: 'Siglă',
};

const HU: Partial<UIStrings> = {
  photo: 'Fotó', video: 'Videó', settings: 'Beállítások', appearance: 'Téma', dark: 'Sötét', light: 'Világos',
  language: 'Nyelv', autoSystem: 'Auto (Rendszer)', done: 'Kész', close: 'Bezárás', back: 'Vissza',
  save: 'Mentés', share: 'Megosztás', cancel: 'Mégse', tabStyles: 'Stílusok', tabData: 'Adatok', tabLogo: 'Logó',
};

const SW: Partial<UIStrings> = {
  photo: 'Picha', video: 'Video', settings: 'Mipangilio', appearance: 'Mandhari', dark: 'Giza', light: 'Mwanga',
  language: 'Lugha', autoSystem: 'Otomatiki', done: 'Tayari', close: 'Funga', back: 'Rudi',
  save: 'Hifadhi', share: 'Shiriki', cancel: 'Ghairi', tabStyles: 'Mitindo', tabData: 'Data', tabLogo: 'Nembo',
};

const DICTIONARIES: Record<LangCode, Partial<UIStrings>> = {
  es: ES,
  en: EN,
  pt: PT,
  fr: FR,
  de: DE,
  it: IT,
  ru: RU,
  zh: ZH,
  'zh-TW': ZH_TW,
  ja: JA,
  ko: KO,
  ar: AR,
  hi: HI,
  bn: BN,
  tr: TR,
  vi: VI,
  th: TH,
  id: ID,
  ms: MS,
  fil: FIL,
  pl: PL,
  uk: UK,
  nl: NL,
  sv: SV,
  no: NO,
  da: DA,
  fi: FI,
  cs: CS,
  el: EL,
  he: HE,
  fa: FA,
  ur: UR,
  ro: RO,
  hu: HU,
  sw: SW,
};

const RTL_LANGS = new Set<LangCode>(['ar', 'he', 'fa', 'ur']);

export function detectDeviceLanguage(): LangCode {
  try {
    const candidates = [
      ...(Array.isArray(navigator.languages) ? navigator.languages : []),
      navigator.language || '',
    ].filter(Boolean);

    for (const raw of candidates) {
      const lower = raw.toLowerCase();
      if (lower.startsWith('zh-tw') || lower.startsWith('zh-hk') || lower.startsWith('zh-hant')) {
        return 'zh-TW';
      }
      if (lower.startsWith('nb') || lower.startsWith('nn')) return 'no';
      if (lower.startsWith('tl')) return 'fil';

      const base = lower.split('-')[0] as LangCode;
      if (base in DICTIONARIES) return base;
    }
  } catch {
    // Default below
  }
  return 'en';
}

export function resolveLanguage(setting: LanguageSetting): {
  code: LangCode;
  dir: 'ltr' | 'rtl';
  t: UIStrings;
} {
  const code: LangCode = setting === 'auto' ? detectDeviceLanguage() : setting;
  const dict = DICTIONARIES[code] || EN;
  const fallbackBase = code === 'es' ? ES : EN;
  const t: UIStrings = { ...fallbackBase, ...dict };
  const dir: 'ltr' | 'rtl' = RTL_LANGS.has(code) ? 'rtl' : 'ltr';
  return { code, dir, t };
}
