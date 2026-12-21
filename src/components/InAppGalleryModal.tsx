import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  ArrowLeft,
  ExternalLink,
  Folder,
  Image as ImageIcon,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import { MediaKind } from '../types/watermark';
import { triggerHaptic } from '../utils/haptics';
import {
  checkGooglePhotosInstalled,
  ensureNativeMediaPermission,
  fetchNativeThumbnail,
  GalleryAlbum,
  GalleryItem,
  listNativeAlbums,
  listNativeMediaItems,
  MediaPermissionStatus,
  openNativeMediaItem,
  pickMediaFromNativeGallery,
} from '../utils/nativeGallery';

export interface WebRecentMedia {
  id: string;
  name: string;
  thumbUrl: string;
  file: File;
  mode: MediaKind;
}

export interface InAppGalleryHandle {
  handleBack: () => boolean;
}

interface InAppGalleryModalProps {
  open: boolean;
  mode: MediaKind;
  langCode: string;
  titleOverride?: string;
  embedded?: boolean;
  webRecentItems?: WebRecentMedia[];
  onClose: () => void;
  onSelectFile: (file: File, mode: MediaKind) => void;
  onSelectNativeItem?: (item: GalleryItem) => void;
  onSelectWebRecent?: (item: WebRecentMedia) => void;
  onFallbackWebPicker: (mode: MediaKind) => void;
}

type GalleryView = 'grid' | 'albums';

const COPY: Record<
  string,
  {
    photos: string;
    videos: string;
    recent: string;
    folders: string;
    all: string;
    deviceGallery: string;
    googlePhotos: string;
    noItems: string;
    noFolders: string;
    permTitle: string;
    permDesc: string;
    allowAccess: string;
    limitedBanner: string;
    opening: string;
    loading: string;
    webTitle: string;
    webDesc: string;
    chooseFile: string;
    otherApp: string;
    loadMore: string;
  }
> = {
  es: {
    photos: 'Fotos',
    videos: 'Videos',
    recent: 'Recientes',
    folders: 'Carpetas',
    all: 'Todo',
    deviceGallery: 'Galería del teléfono',
    googlePhotos: 'Google Fotos',
    noItems: 'No hay elementos en esta carpeta',
    noFolders: 'No se encontraron carpetas',
    permTitle: 'Acceso a tus archivos',
    permDesc: 'Permite el acceso para explorar tus carpetas al instante y sin internet.',
    allowAccess: 'Permitir acceso',
    limitedBanner: 'Mostrando solo los elementos permitidos.',
    opening: 'Abriendo...',
    loading: 'Cargando galería...',
    webTitle: 'Galería del dispositivo',
    webDesc: 'Toca + para añadir fotos y aparecerán aquí mismo.',
    chooseFile: 'Elegir del dispositivo',
    otherApp: 'Otra app',
    loadMore: 'Cargar más',
  },
  en: {
    photos: 'Photos',
    videos: 'Videos',
    recent: 'Recent',
    folders: 'Folders',
    all: 'All',
    deviceGallery: 'Device gallery',
    googlePhotos: 'Google Photos',
    noItems: 'No items in this folder',
    noFolders: 'No folders found',
    permTitle: 'Access your media',
    permDesc: 'Allow access to browse all your folders instantly and offline.',
    allowAccess: 'Allow access',
    limitedBanner: 'Showing selected items only.',
    opening: 'Opening...',
    loading: 'Loading gallery...',
    webTitle: 'Device gallery',
    webDesc: 'Tap + to add media and it will appear right here.',
    chooseFile: 'Choose from device',
    otherApp: 'Other app',
    loadMore: 'Load more',
  },
  pt: {
    photos: 'Fotos',
    videos: 'Vídeos',
    recent: 'Recentes',
    folders: 'Pastas',
    all: 'Tudo',
    deviceGallery: 'Galeria do aparelho',
    googlePhotos: 'Google Fotos',
    noItems: 'Sem itens nesta pasta',
    noFolders: 'Nenhuma pasta encontrada',
    permTitle: 'Acesso aos arquivos',
    permDesc: 'Permita o acesso para ver todas as pastas rapidamente e sem internet.',
    allowAccess: 'Permitir acesso',
    limitedBanner: 'Mostrando apenas itens permitidos.',
    opening: 'Abrindo...',
    loading: 'Carregando galeria...',
    webTitle: 'Galeria do aparelho',
    webDesc: 'Toque em + para adicionar arquivos aqui.',
    chooseFile: 'Escolher do aparelho',
    otherApp: 'Outro app',
    loadMore: 'Carregar mais',
  },
};

function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return '0:00';
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const InAppGalleryModal = React.forwardRef<InAppGalleryHandle, InAppGalleryModalProps>(
  (
    {
      open,
      mode,
      langCode,
      titleOverride,
      embedded = false,
      webRecentItems = [],
      onClose,
      onSelectFile,
      onSelectNativeItem,
      onSelectWebRecent,
      onFallbackWebPicker,
    },
    ref
  ) => {
    const copy = COPY[langCode] || COPY.es;
    const isNative = Capacitor.isNativePlatform();

    const [view, setView] = useState<GalleryView>('grid');
    const [permStatus, setPermStatus] = useState<MediaPermissionStatus | 'checking'>('checking');
    const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
    const [selectedAlbumId, setSelectedAlbumId] = useState<string>('all');
    const [cameFromAlbums, setCameFromAlbums] = useState(false);

    const [items, setItems] = useState<GalleryItem[]>([]);
    const [totalItems, setTotalItems] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [isLoadingAlbums, setIsLoadingAlbums] = useState(false);
    const [isLoadingItems, setIsLoadingItems] = useState(false);
    const [isOpeningId, setIsOpeningId] = useState<string | null>(null);
    const [isLaunchingExternal, setIsLaunchingExternal] = useState(false);
    const [googlePhotosAvailable, setGooglePhotosAvailable] = useState(false);
    const [showExternalMenu, setShowExternalMenu] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const scrollRef = useRef<HTMLDivElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);
    const loadSeqRef = useRef(0);
    const nextOffsetRef = useRef(0);
    const loadingMoreRef = useRef(false);

    const activeAlbum = albums.find((a) => a.id === selectedAlbumId) || {
      id: 'all',
      name: copy.all,
      count: totalItems,
      coverId: '',
      isVideo: mode === 'video',
    };

    useImperativeHandle(
      ref,
      () => ({
        handleBack: () => {
          if (!open) return false;
          if (showExternalMenu) {
            triggerHaptic(5);
            setShowExternalMenu(false);
            return true;
          }
          if (view === 'grid' && selectedAlbumId !== 'all') {
            triggerHaptic(6);
            if (cameFromAlbums) {
              setView('albums');
            } else {
              setSelectedAlbumId('all');
            }
            return true;
          }
          if (view === 'albums') {
            triggerHaptic(6);
            setView('grid');
            return true;
          }
          triggerHaptic(6);
          onClose();
          return true;
        },
      }),
      [open, showExternalMenu, view, selectedAlbumId, cameFromAlbums, onClose]
    );

    const fetchPage = useCallback(
      async (albumId: string, offset: number, replace: boolean) => {
        if (!isNative) return;
        if (!replace && loadingMoreRef.current) return;
        const seq = ++loadSeqRef.current;
        loadingMoreRef.current = true;
        setIsLoadingItems(true);
        setErrorMsg(null);
        try {
          const res = await listNativeMediaItems(mode, albumId, offset, 60);
          if (seq !== loadSeqRef.current) return;
          setTotalItems(res.total);
          setHasMore(res.hasMore);
          nextOffsetRef.current =
            typeof res.nextOffset === 'number'
              ? res.nextOffset
              : offset + res.items.length;
          setItems((prev) => {
            if (replace) return res.items;
            const seen = new Set(prev.map((p) => p.id));
            const uniqueNew = res.items.filter((it) => !seen.has(it.id));
            return uniqueNew.length > 0 ? [...prev, ...uniqueNew] : prev;
          });
        } catch {
          if (seq !== loadSeqRef.current) return;
          setErrorMsg(copy.noItems);
        } finally {
          if (seq === loadSeqRef.current) {
            loadingMoreRef.current = false;
            setIsLoadingItems(false);
          }
        }
      },
      [isNative, mode, copy.noItems]
    );

    const loadNextPage = useCallback(() => {
      if (!isNative || view !== 'grid' || !hasMore || loadingMoreRef.current || isLoadingItems) {
        return;
      }
      void fetchPage(selectedAlbumId, nextOffsetRef.current, false);
    }, [isNative, view, hasMore, isLoadingItems, selectedAlbumId, fetchPage]);

    const loadGallery = useCallback(async () => {
      if (!isNative) {
        setPermStatus('granted');
        return;
      }
      setPermStatus('checking');
      setErrorMsg(null);
      setIsLoadingAlbums(true);
      try {
        const [gpInstalled, status] = await Promise.all([
          checkGooglePhotosInstalled(),
          ensureNativeMediaPermission(mode),
        ]);
        setGooglePhotosAvailable(gpInstalled);
        setPermStatus(status);
        if (status === 'denied') {
          setAlbums([]);
          setItems([]);
          nextOffsetRef.current = 0;
          setHasMore(false);
          setIsLoadingAlbums(false);
          return;
        }
        const albumRes = await listNativeAlbums(mode);
        setAlbums(albumRes.albums);
        setTotalItems(albumRes.totalCount);
        setSelectedAlbumId('all');
        setCameFromAlbums(false);
        nextOffsetRef.current = 0;
        await fetchPage('all', 0, true);
      } catch {
        setPermStatus('denied');
      } finally {
        setIsLoadingAlbums(false);
      }
    }, [isNative, mode, fetchPage]);

    // Initialize cleanly whenever opened or mode changes
    useEffect(() => {
      if (!open) return;
      setView('grid');
      setSelectedAlbumId('all');
      setCameFromAlbums(false);
      setShowExternalMenu(false);
      setErrorMsg(null);
      setIsOpeningId(null);
      setIsLaunchingExternal(false);
      nextOffsetRef.current = 0;
      loadingMoreRef.current = false;
      void loadGallery();
    }, [open, mode, loadGallery]);

    // Refresh items when switching selected album
    const handleSelectAlbum = useCallback(
      (albumId: string, fromAlbumsGrid: boolean) => {
        triggerHaptic(5);
        setSelectedAlbumId(albumId);
        setCameFromAlbums(fromAlbumsGrid);
        setView('grid');
        nextOffsetRef.current = 0;
        loadingMoreRef.current = false;
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
        void fetchPage(albumId, 0, true);
      },
      [fetchPage]
    );

    // Infinite scroll sentinel for large libraries (paired with onScroll fallback below)
    useEffect(() => {
      if (!open || !isNative || view !== 'grid' || !hasMore || isLoadingItems) return;
      const node = sentinelRef.current;
      const root = scrollRef.current;
      if (!node || !root) return;
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            loadNextPage();
          }
        },
        { root, rootMargin: '500px' }
      );
      obs.observe(node);
      return () => obs.disconnect();
    }, [open, isNative, view, hasMore, isLoadingItems, items.length, loadNextPage]);

    const handleContainerScroll = useCallback(
      (e: React.UIEvent<HTMLDivElement>) => {
        if (!isNative || view !== 'grid' || !hasMore || isLoadingItems) return;
        const el = e.currentTarget;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 600) {
          loadNextPage();
        }
      },
      [isNative, view, hasMore, isLoadingItems, loadNextPage]
    );

    const handlePickItem = useCallback(
      async (item: GalleryItem) => {
        if (isOpeningId || isLaunchingExternal) return;
        triggerHaptic(10);
        if (onSelectNativeItem) {
          if (!embedded) onClose();
          onSelectNativeItem(item);
          return;
        }
        setIsOpeningId(item.id);
        setErrorMsg(null);
        try {
          const file = await openNativeMediaItem(item, mode);
          if (file) {
            if (!embedded) onClose();
            onSelectFile(file, mode);
          }
        } catch {
          setErrorMsg('No se pudo abrir el archivo.');
        } finally {
          setIsOpeningId(null);
        }
      },
      [embedded, isOpeningId, isLaunchingExternal, mode, onClose, onSelectFile, onSelectNativeItem]
    );

    const handleLaunchExternal = useCallback(
      async (preferGooglePhotos: boolean) => {
        if (isLaunchingExternal || isOpeningId) return;
        triggerHaptic(8);
        setShowExternalMenu(false);

        if (!isNative) {
          onFallbackWebPicker(mode);
          return;
        }

        setIsLaunchingExternal(true);
        setErrorMsg(null);
        try {
          const file = await pickMediaFromNativeGallery(mode, preferGooglePhotos);
          if (file) {
            if (!embedded) onClose();
            onSelectFile(file, mode);
          }
        } catch {
          setErrorMsg('No se pudo abrir la galería externa.');
        } finally {
          setIsLaunchingExternal(false);
        }
      },
      [embedded, isLaunchingExternal, isOpeningId, isNative, mode, onClose, onFallbackWebPicker, onSelectFile]
    );

    if (!open) return null;

    const matchingWebRecents = webRecentItems.filter((it) =>
      mode === 'video' ? it.mode === 'video' : it.mode !== 'video'
    );

    const headerTitle =
      view === 'albums'
        ? copy.folders
        : selectedAlbumId === 'all'
        ? titleOverride || (mode === 'video' ? copy.videos : copy.photos)
        : activeAlbum.name;

    const rootClass = embedded
      ? 'fixed inset-0 z-10 flex flex-col ios-ambient-bg text-[var(--wm-fg)] select-none overflow-hidden'
      : 'fixed inset-0 z-50 flex flex-col ios-ambient-bg text-[var(--wm-fg)] select-none overflow-hidden';

    return (
      <div
        className={rootClass}
        role={embedded ? undefined : 'dialog'}
        aria-modal={embedded ? undefined : true}
        aria-label={headerTitle}
      >
        {/* Minimalist Liquid Glass Header */}
        <header className="relative z-20 wm-header shrink-0">
          <div className="max-w-4xl mx-auto px-3.5 h-14 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (view === 'grid' && selectedAlbumId !== 'all') {
                  triggerHaptic(6);
                  if (cameFromAlbums) {
                    setView('albums');
                  } else {
                    setSelectedAlbumId('all');
                  }
                } else if (view === 'albums') {
                  triggerHaptic(6);
                  setView('grid');
                } else {
                  triggerHaptic(6);
                  onClose();
                }
              }}
              aria-label="Back"
              className="min-h-[38px] min-w-[38px] rounded-full ios-glass-pill flex items-center justify-center text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] active:scale-95 transition-transform cursor-pointer"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>

            <div className="flex flex-col items-center min-w-0">
              <span className="text-[15px] font-semibold tracking-tight truncate max-w-[210px]">
                {headerTitle}
              </span>
              {isNative && permStatus !== 'denied' && view === 'grid' && totalItems > 0 && (
                <span className="text-[10.5px] font-medium text-[var(--wm-fg-muted)] leading-none mt-0.5 font-mono-tabular">
                  {totalItems}
                </span>
              )}
              {isNative && permStatus !== 'denied' && view === 'albums' && albums.length > 0 && (
                <span className="text-[10.5px] font-medium text-[var(--wm-fg-muted)] leading-none mt-0.5 font-mono-tabular">
                  {Math.max(0, albums.length - 1)}
                </span>
              )}
              {!isNative && matchingWebRecents.length > 0 && (
                <span className="text-[10.5px] font-medium text-[var(--wm-fg-muted)] leading-none mt-0.5 font-mono-tabular">
                  {matchingWebRecents.length}
                </span>
              )}
            </div>

            {isNative ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setShowExternalMenu((v) => !v);
                }}
                aria-label={copy.otherApp}
                className="min-h-[38px] min-w-[38px] rounded-full ios-glass-pill flex items-center justify-center text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] active:scale-95 transition-transform cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onFallbackWebPicker(mode);
                }}
                aria-label={copy.chooseFile}
                className="min-h-[38px] min-w-[38px] rounded-full ios-glass-pill flex items-center justify-center text-[var(--wm-fg-muted)] hover:text-[var(--wm-fg)] active:scale-95 transition-transform cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* View Switcher + Compact Folder Pill Strip */}
          {isNative && permStatus !== 'denied' && permStatus !== 'checking' && (
            <div className="max-w-4xl mx-auto px-3.5 pb-2.5 flex flex-col gap-2">
              <div className="p-1 rounded-full ios-glass grid grid-cols-2 gap-1 max-w-[260px] mx-auto w-full">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(5);
                    setView('grid');
                  }}
                  className={`min-h-[32px] rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    view === 'grid'
                      ? 'ios-glass-active text-[var(--wm-fg)]'
                      : 'text-[var(--wm-fg-muted)]'
                  }`}
                >
                  {copy.recent}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(5);
                    setView('albums');
                  }}
                  className={`min-h-[32px] rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    view === 'albums'
                      ? 'ios-glass-active text-[var(--wm-fg)]'
                      : 'text-[var(--wm-fg-muted)]'
                  }`}
                >
                  {copy.folders}
                </button>
              </div>

              {view === 'grid' && albums.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
                  {albums.map((alb) => {
                    const active = alb.id === selectedAlbumId;
                    const label = alb.id === 'all' ? copy.all : alb.name;
                    return (
                      <button
                        key={alb.id}
                        type="button"
                        onClick={() => handleSelectAlbum(alb.id, false)}
                        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'ios-glass-active text-[var(--wm-fg)] font-semibold'
                            : 'ios-glass-option text-[var(--wm-fg-muted)]'
                        }`}
                      >
                        <span className="max-w-[120px] truncate">{label}</span>
                        <span className="text-[10px] opacity-65 font-mono-tabular">
                          {alb.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </header>

        {/* Bounded Native-Feeling Scrollable Content */}
        <div
          ref={scrollRef}
          onScroll={handleContainerScroll}
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y max-w-4xl w-full mx-auto px-2.5 sm:px-4 pt-2 pb-28"
        >
          {errorMsg && (
            <div className="mx-1 mb-2.5 px-4 py-2.5 rounded-2xl bg-red-500/12 border border-red-500/30 text-red-700 dark:text-red-200 text-xs text-center">
              {errorMsg}
            </div>
          )}

          {permStatus === 'limited' && (
            <div className="mx-1 mb-2.5 px-3.5 py-2 rounded-2xl ios-glass flex items-center justify-between gap-2 text-[11.5px] text-[var(--wm-fg-muted)]">
              <span>{copy.limitedBanner}</span>
              <button
                type="button"
                onClick={() => handleLaunchExternal(false)}
                className="font-semibold text-[var(--wm-accent)] shrink-0 cursor-pointer"
              >
                {copy.deviceGallery}
              </button>
            </div>
          )}

          {/* Embedded Web Gallery Grid (runs seamlessly inside each option) */}
          {!isNative && (
            <div className="flex flex-col gap-3 pt-1">
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    onFallbackWebPicker(mode);
                  }}
                  className="aspect-square rounded-[20px] border-2 border-dashed border-[var(--wm-accent)]/50 ios-glass-option flex flex-col items-center justify-center gap-1.5 text-[var(--wm-accent)] active:scale-[0.96] transition-transform cursor-pointer p-2 text-center"
                >
                  <Plus className="w-6 h-6 stroke-[2]" />
                  <span className="text-[11px] font-semibold leading-tight">
                    {mode === 'video' ? copy.videos : copy.photos}
                  </span>
                </button>

                {matchingWebRecents.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      if (onSelectWebRecent) {
                        onSelectWebRecent(item);
                      } else {
                        onClose();
                        onSelectFile(item.file, item.mode);
                      }
                    }}
                    className="relative aspect-square rounded-[20px] overflow-hidden bg-black/[0.05] dark:bg-white/[0.06] border border-white/55 dark:border-white/15 active:scale-[0.95] transition-transform cursor-pointer"
                  >
                    <img
                      src={item.thumbUrl}
                      alt={item.name}
                      draggable={false}
                      className="w-full h-full object-cover block"
                    />
                    {item.mode === 'video' && (
                      <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center gap-0.5">
                        <Play className="w-2.5 h-2.5 fill-current" />
                      </div>
                    )}
                  </button>
                ))}
              </div>

              {matchingWebRecents.length === 0 && (
                <p className="text-center text-xs text-[var(--wm-fg-muted)] px-6 pt-3">
                  {copy.webDesc}
                </p>
              )}
            </div>
          )}

          {/* Native Permission Checking */}
          {isNative && permStatus === 'checking' && (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center gap-2.5 text-[var(--wm-fg-muted)] text-xs">
              <span className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin" />
              <span>{copy.loading}</span>
            </div>
          )}

          {/* Native Permission Denied */}
          {isNative && permStatus === 'denied' && (
            <div className="h-full min-h-[340px] flex items-center justify-center p-5">
              <div className="w-full max-w-[330px] rounded-[30px] ios-glass-strong p-6 flex flex-col items-center text-center gap-3">
                <div className="w-12 h-12 rounded-2xl ios-glass-pill flex items-center justify-center text-[var(--wm-accent)]">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h2 className="text-[16px] font-semibold tracking-tight">{copy.permTitle}</h2>
                <p className="text-xs text-[var(--wm-fg-muted)] leading-relaxed">{copy.permDesc}</p>
                <div className="w-full flex flex-col gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => void loadGallery()}
                    className="w-full min-h-[44px] rounded-full ios-glass-btn-primary text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{copy.allowAccess}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLaunchExternal(false)}
                    className="w-full min-h-[42px] rounded-full ios-glass-pill text-xs font-semibold text-[var(--wm-fg)] cursor-pointer"
                  >
                    {copy.deviceGallery}
                  </button>
                  {googlePhotosAvailable && (
                    <button
                      type="button"
                      onClick={() => void handleLaunchExternal(true)}
                      className="w-full min-h-[42px] rounded-full ios-glass-option text-xs font-medium text-[var(--wm-fg-muted)] cursor-pointer"
                    >
                      {copy.googlePhotos}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Albums / Folders Grid */}
          {isNative && permStatus !== 'denied' && permStatus !== 'checking' && view === 'albums' && (
            <>
              {isLoadingAlbums && albums.length === 0 ? (
                <div className="min-h-[260px] flex items-center justify-center text-xs text-[var(--wm-fg-muted)] gap-2">
                  <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
                  <span>{copy.loading}</span>
                </div>
              ) : albums.length === 0 ? (
                <div className="min-h-[260px] flex flex-col items-center justify-center gap-2 text-xs text-[var(--wm-fg-muted)]">
                  <Folder className="w-7 h-7 opacity-40" />
                  <span>{copy.noFolders}</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-1">
                  {albums.map((alb) => {
                    const label = alb.id === 'all' ? copy.all : alb.name;
                    return (
                      <button
                        key={alb.id}
                        type="button"
                        onClick={() => handleSelectAlbum(alb.id, true)}
                        style={{ touchAction: 'pan-y' }}
                        className="rounded-[22px] ios-glass p-2 flex flex-col gap-2 text-left active:scale-[0.97] transition-transform cursor-pointer"
                      >
                        <div className="w-full aspect-square rounded-[16px] overflow-hidden bg-black/[0.04] dark:bg-white/[0.05] relative">
                          {alb.coverId ? (
                            <LazyThumb
                              id={alb.coverId}
                              mode={mode}
                              size={280}
                              rootRef={scrollRef}
                              alt={label}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[var(--wm-fg-muted)] opacity-50">
                              <Folder className="w-7 h-7" />
                            </div>
                          )}
                        </div>
                        <div className="px-1 pb-0.5 min-w-0">
                          <div className="text-[13px] font-semibold truncate text-[var(--wm-fg)]">
                            {label}
                          </div>
                          <div className="text-[11px] text-[var(--wm-fg-muted)] font-mono-tabular">
                            {alb.count}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Photos / Videos Grid */}
          {isNative && permStatus !== 'denied' && permStatus !== 'checking' && view === 'grid' && (
            <>
              {isLoadingItems && items.length === 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 sm:gap-2 p-0.5">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div
                      key={i}
                      className="aspect-square rounded-[16px] bg-black/[0.05] dark:bg-white/[0.06] animate-pulse"
                    />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <div className="min-h-[260px] flex flex-col items-center justify-center gap-2 text-xs text-[var(--wm-fg-muted)]">
                  <ImageIcon className="w-7 h-7 opacity-40" />
                  <span>{copy.noItems}</span>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 sm:gap-2 p-0.5">
                    {items.map((item) => {
                      const opening = isOpeningId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void handlePickItem(item)}
                          disabled={Boolean(isOpeningId) || isLaunchingExternal}
                          style={{ touchAction: 'pan-y' }}
                          className="relative aspect-square rounded-[16px] overflow-hidden bg-black/[0.05] dark:bg-white/[0.06] border border-white/50 dark:border-white/10 active:scale-[0.95] transition-transform cursor-pointer"
                        >
                          <LazyThumb
                            id={item.id}
                            mode={mode}
                            size={220}
                            rootRef={scrollRef}
                            alt={item.name}
                          />

                          {item.isVideo && (
                            <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-black/45 backdrop-blur-sm text-white text-[10px] font-semibold flex items-center gap-0.5 font-mono-tabular">
                              <Play className="w-2.5 h-2.5 fill-current" />
                              <span>{formatDuration(item.durationMs)}</span>
                            </div>
                          )}

                          {opening && (
                            <div className="absolute inset-0 bg-black/25 backdrop-blur-xs flex items-center justify-center">
                              <span className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Pagination sentinel + manual fallback button */}
                  {hasMore && (
                    <div
                      ref={sentinelRef}
                      className="py-5 flex items-center justify-center text-xs text-[var(--wm-fg-muted)]"
                    >
                      {isLoadingItems ? (
                        <span className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin" />
                      ) : (
                        <button
                          type="button"
                          onClick={loadNextPage}
                          className="px-5 min-h-[38px] rounded-full ios-glass-pill text-xs font-semibold text-[var(--wm-fg)] cursor-pointer active:scale-95 transition-transform"
                        >
                          {copy.loadMore} ({Math.max(0, totalItems - items.length)})
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {/* Bottom Thumb-Friendly Liquid Glass Gallery Bar */}
        {isNative ? (
          <div className="fixed bottom-3.5 left-4 right-4 z-30 pointer-events-none">
            <div className="max-w-[360px] mx-auto p-1.5 rounded-full ios-glass-strong flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                disabled={isLaunchingExternal || Boolean(isOpeningId)}
                onClick={() => void handleLaunchExternal(false)}
                className="flex-1 min-h-[42px] px-3 rounded-full ios-glass-pill text-xs font-semibold text-[var(--wm-fg)] flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform cursor-pointer disabled:opacity-60"
              >
                <Smartphone className="w-3.5 h-3.5 text-[var(--wm-fg-muted)] shrink-0" />
                <span className="truncate">{copy.deviceGallery}</span>
              </button>
              <button
                type="button"
                disabled={isLaunchingExternal || Boolean(isOpeningId)}
                onClick={() => void handleLaunchExternal(true)}
                className="flex-1 min-h-[42px] px-3 rounded-full ios-glass-option text-xs font-semibold text-[var(--wm-fg)] flex items-center justify-center gap-1.5 active:scale-[0.97] transition-transform cursor-pointer disabled:opacity-60"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[var(--wm-accent)] shrink-0" />
                <span className="truncate">{copy.googlePhotos}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="fixed bottom-3.5 left-4 right-4 z-30 pointer-events-none">
            <div className="max-w-[300px] mx-auto p-1.5 rounded-full ios-glass-strong pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onFallbackWebPicker(mode);
                }}
                className="w-full min-h-[42px] px-4 rounded-full ios-glass-btn-primary text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.97] transition-transform cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.chooseFile}</span>
              </button>
            </div>
          </div>
        )}

        {/* Top Header External Options Popover */}
        {showExternalMenu && (
          <div
            className="fixed inset-0 z-40 bg-black/14 dark:bg-black/32 backdrop-blur-xs flex items-start justify-end pt-16 px-4"
            onClick={() => setShowExternalMenu(false)}
          >
            <div
              className="w-full max-w-[230px] rounded-[24px] ios-glass-strong p-2 flex flex-col gap-1 wm-sheet-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => void handleLaunchExternal(false)}
                className="min-h-[44px] px-3.5 rounded-[18px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] flex items-center gap-2.5 text-left text-[13px] font-medium text-[var(--wm-fg)] cursor-pointer"
              >
                <Smartphone className="w-4 h-4 text-[var(--wm-fg-muted)] shrink-0" />
                <span>{copy.deviceGallery}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLaunchExternal(true)}
                className="min-h-[44px] px-3.5 rounded-[18px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] flex items-center gap-2.5 text-left text-[13px] font-medium text-[var(--wm-fg)] cursor-pointer"
              >
                <ExternalLink className="w-4 h-4 text-[var(--wm-accent)] shrink-0" />
                <span>{copy.googlePhotos}</span>
              </button>
            </div>
          </div>
        )}

        {/* Loading indicator when copying full-res file */}
        {(isLaunchingExternal || Boolean(isOpeningId)) && (
          <div className="fixed inset-x-0 bottom-20 z-40 flex justify-center pointer-events-none">
            <div className="px-4 py-2 rounded-full ios-glass-strong text-xs font-semibold flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
              <span>{copy.opening}</span>
            </div>
          </div>
        )}
      </div>
    );
  }
);

const LazyThumb: React.FC<{
  id: string;
  mode: MediaKind;
  size: number;
  rootRef: React.RefObject<HTMLDivElement | null>;
  alt: string;
}> = React.memo(({ id, mode, size, rootRef, alt }) => {
  const holderRef = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = holderRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { root: rootRef.current, rootMargin: '260px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [rootRef]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    void fetchNativeThumbnail(id, mode, size).then((dataUrl) => {
      if (!cancelled && dataUrl) setSrc(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, id, mode, size]);

  return (
    <div ref={holderRef} className="w-full h-full relative bg-black/[0.04] dark:bg-white/[0.05]">
      {src ? (
        <img
          src={src}
          alt={alt}
          decoding="async"
          draggable={false}
          className="w-full h-full object-cover block"
        />
      ) : (
        <div className="w-full h-full animate-pulse bg-black/[0.03] dark:bg-white/[0.04]" />
      )}
    </div>
  );
});
