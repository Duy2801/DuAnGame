import { useCallback, useEffect, useRef, useState } from 'react';
import { MAP_DISPLAY_NAME } from '../game/config/events';
import { detectFishingZone } from '../game/config/fishingZones';
import { TITLE_BY_ID } from '../game/config/titles';
import { capturePhotoModeMoment, downloadMomentPostcard } from '../game/logic/moments';
import type { FishingMapId, TrophyMoment } from '../game/types';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAll } from '../services/online';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { isMapId, MAPS, type TownMapId } from '../world/map';
import { sfx } from '../world/sfx';

type PhotoPoseId = 'idle' | 'cast' | 'catch' | 'sprint';
type PhotoFilterId = 'natural' | 'sunset' | 'aurora' | 'vintage' | 'nebula';

interface FilterPreset {
  id: PhotoFilterId;
  label: string;
  canvasFilter: string;
  overlayStyle: string;
  vignetteColor: string;
  tintOverlay: string;
}

const PHOTO_POSES: { id: PhotoPoseId; label: string; emoji: string }[] = [
  { id: 'idle', label: 'Đứng', emoji: '🧍' },
  { id: 'cast', label: 'Quăng cần', emoji: '🎣' },
  { id: 'catch', label: 'Khoe cá', emoji: '🏆' },
  { id: 'sprint', label: 'Chạy', emoji: '💨' },
];

const PHOTO_FILTERS: FilterPreset[] = [
  {
    id: 'natural',
    label: 'Tự nhiên',
    canvasFilter: 'none',
    overlayStyle: 'none',
    vignetteColor: 'rgba(2, 6, 23, 0.14)',
    tintOverlay: 'transparent',
  },
  {
    id: 'sunset',
    label: '🌅 Hoàng Hôn',
    canvasFilter: 'saturate(1.24) sepia(0.18) contrast(1.06)',
    overlayStyle:
      'linear-gradient(135deg, rgba(251, 146, 60, 0.18) 0%, rgba(244, 114, 182, 0.14) 55%, rgba(124, 58, 237, 0.12) 100%)',
    vignetteColor: 'rgba(124, 45, 18, 0.28)',
    tintOverlay: 'rgba(251, 146, 60, 0.14)',
  },
  {
    id: 'aurora',
    label: '🌌 Cực Quang',
    canvasFilter: 'saturate(1.24) hue-rotate(-10deg) contrast(1.08)',
    overlayStyle:
      'linear-gradient(145deg, rgba(16, 185, 129, 0.16) 0%, rgba(6, 182, 212, 0.12) 52%, rgba(139, 92, 246, 0.16) 100%)',
    vignetteColor: 'rgba(15, 23, 42, 0.34)',
    tintOverlay: 'rgba(45, 212, 191, 0.11)',
  },
  {
    id: 'vintage',
    label: '🎞️ Cổ Điển',
    canvasFilter: 'sepia(0.36) contrast(1.06) brightness(0.97)',
    overlayStyle:
      'radial-gradient(circle at 50% 45%, rgba(254, 243, 199, 0.08), rgba(69, 26, 3, 0.24))',
    vignetteColor: 'rgba(45, 24, 10, 0.36)',
    tintOverlay: 'rgba(217, 155, 82, 0.12)',
  },
  {
    id: 'nebula',
    label: '🌠 Tinh Vân',
    canvasFilter: 'saturate(1.32) contrast(1.10) brightness(0.96)',
    overlayStyle:
      'linear-gradient(135deg, rgba(34, 211, 238, 0.14) 0%, rgba(168, 85, 247, 0.18) 55%, rgba(232, 121, 249, 0.14) 100%)',
    vignetteColor: 'rgba(24, 12, 58, 0.38)',
    tintOverlay: 'rgba(168, 85, 247, 0.13)',
  },
];

const FILTER_BY_ID: Record<PhotoFilterId, FilterPreset> = Object.fromEntries(
  PHOTO_FILTERS.map((f) => [f.id, f]),
) as Record<PhotoFilterId, FilterPreset>;

/** Áp dụng bộ lọc màu & cắt khung 16:10 (960×600) sắc nét trên offscreen canvas */
async function processPhotoDataUrl(rawDataUrl: string, preset: FilterPreset): Promise<string> {
  if (typeof document === 'undefined' || !rawDataUrl) return rawDataUrl;
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const outW = 960;
        const outH = 600;
        const cv = document.createElement('canvas');
        cv.width = outW;
        cv.height = outH;
        const ctx = cv.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        const srcW = Math.max(1, img.naturalWidth || img.width);
        const srcH = Math.max(1, img.naturalHeight || img.height);
        const scale = Math.max(outW / srcW, outH / srcH);
        const drawW = srcW * scale;
        const drawH = srcH * scale;
        const dx = (outW - drawW) * 0.5;
        const dy = (outH - drawH) * 0.5;

        ctx.save();
        if (preset.canvasFilter !== 'none' && 'filter' in ctx) {
          ctx.filter = preset.canvasFilter;
        }
        ctx.drawImage(img, dx, dy, drawW, drawH);
        ctx.restore();

        if (preset.tintOverlay !== 'transparent') {
          ctx.fillStyle = preset.tintOverlay;
          ctx.fillRect(0, 0, outW, outH);
        }

        const vig = ctx.createRadialGradient(
          outW * 0.5,
          outH * 0.5,
          outH * 0.34,
          outW * 0.5,
          outH * 0.5,
          outW * 0.66,
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, preset.vignetteColor);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, outW, outH);

        const dataUrl = cv.toDataURL('image/jpeg', 0.78);
        cv.width = 0;
        cv.height = 0;
        resolve(dataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

const DEFAULT_ZOOM = 1.2;
const DEFAULT_POSE: PhotoPoseId = 'idle';
const DEFAULT_HIDE_UI = true;
const DEFAULT_FILTER: PhotoFilterId = 'natural';

export function PhotoModeOverlay() {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [active, setActive] = useState(false);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [pose, setPose] = useState<PhotoPoseId>(DEFAULT_POSE);
  const [hideUi, setHideUi] = useState(DEFAULT_HIDE_UI);
  const [showPolaroidGuide, setShowPolaroidGuide] = useState(true);
  const [dockHidden, setDockHidden] = useState(false);
  const [filterId, setFilterId] = useState<PhotoFilterId>(DEFAULT_FILTER);
  const [caption, setCaption] = useState('');
  const [capturing, setCapturing] = useState(false);
  const [flashing, setFlashing] = useState(false);
  const [savedMoment, setSavedMoment] = useState<TrophyMoment | null>(null);
  const [downloading, setDownloading] = useState(false);

  const selfEmitRef = useRef(false);
  const flashTimerRef = useRef<number | null>(null);
  const savedToastTimerRef = useRef<number | null>(null);

  const clearSavedToastTimer = useCallback(() => {
    if (savedToastTimerRef.current !== null) {
      window.clearTimeout(savedToastTimerRef.current);
      savedToastTimerRef.current = null;
    }
  }, []);

  const dismissSavedToast = useCallback(() => {
    clearSavedToastTimer();
    setSavedMoment(null);
  }, [clearSavedToastTimer]);

  const resetLocalState = useCallback(() => {
    clearSavedToastTimer();
    setZoom(DEFAULT_ZOOM);
    setPose(DEFAULT_POSE);
    setHideUi(DEFAULT_HIDE_UI);
    setShowPolaroidGuide(true);
    setDockHidden(false);
    setFilterId(DEFAULT_FILTER);
    setCaption('');
    setSavedMoment(null);
    setCapturing(false);
  }, [clearSavedToastTimer]);

  const emitPhotoState = useCallback(
    (next: { active: boolean; zoom: number; pose: PhotoPoseId; hideUi: boolean; filter: PhotoFilterId }) => {
      selfEmitRef.current = true;
      try {
        bus.emit('photomode', next);
      } finally {
        selfEmitRef.current = false;
      }
    },
    [],
  );

  // Đồng bộ bật/tắt Photo Mode từ HUD, MomentsView hoặc phím F9
  useEffect(() => {
    const off = bus.on('photomode', (ev) => {
      if (selfEmitRef.current) return;
      if (!ev.active) {
        setActive(false);
        resetLocalState();
        bus.emit('typing', false);
        return;
      }
      const nextZoom =
        typeof ev.zoom === 'number' && Number.isFinite(ev.zoom)
          ? Math.max(1, Math.min(2, ev.zoom))
          : DEFAULT_ZOOM;
      const nextPose: PhotoPoseId =
        ev.pose === 'idle' || ev.pose === 'cast' || ev.pose === 'catch' || ev.pose === 'sprint'
          ? ev.pose
          : DEFAULT_POSE;
      const nextHideUi = typeof ev.hideUi === 'boolean' ? ev.hideUi : DEFAULT_HIDE_UI;
      const nextFilter: PhotoFilterId =
        ev.filter && ev.filter in FILTER_BY_ID ? (ev.filter as PhotoFilterId) : DEFAULT_FILTER;

      clearSavedToastTimer();
      setActive(true);
      setZoom(nextZoom);
      setPose(nextPose);
      setHideUi(nextHideUi);
      setFilterId(nextFilter);
      setShowPolaroidGuide(true);
      setDockHidden(false);
      setCaption('');
      setSavedMoment(null);
      setCapturing(false);

      // Phát đầy đủ cấu hình mặc định sang Phaser để camera & UI luôn đồng bộ tuyệt đối
      if (
        typeof ev.zoom !== 'number' ||
        typeof ev.pose !== 'string' ||
        typeof ev.hideUi !== 'boolean' ||
        typeof ev.filter !== 'string'
      ) {
        emitPhotoState({
          active: true,
          zoom: nextZoom,
          pose: nextPose,
          hideUi: nextHideUi,
          filter: nextFilter,
        });
      }
    });
    return () => {
      off();
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      clearSavedToastTimer();
      bus.emit('typing', false);
    };
  }, [clearSavedToastTimer, emitPhotoState, resetLocalState]);

  const exitPhotoMode = useCallback(() => {
    sfx.click();
    setActive(false);
    resetLocalState();
    bus.emit('typing', false);
    emitPhotoState({ active: false, zoom: 1, pose: 'idle', hideUi: false, filter: 'natural' });
  }, [emitPhotoState, resetLocalState]);

  const updateControl = (patch: Partial<{ zoom: number; pose: PhotoPoseId; hideUi: boolean; filter: PhotoFilterId }>) => {
    const nextZoom = patch.zoom ?? zoom;
    const nextPose = patch.pose ?? pose;
    const nextHideUi = patch.hideUi ?? hideUi;
    const nextFilter = patch.filter ?? filterId;
    if (patch.zoom !== undefined) setZoom(nextZoom);
    if (patch.pose !== undefined) setPose(nextPose);
    if (patch.hideUi !== undefined) setHideUi(nextHideUi);
    if (patch.filter !== undefined) setFilterId(nextFilter);
    emitPhotoState({ active: true, zoom: nextZoom, pose: nextPose, hideUi: nextHideUi, filter: nextFilter });
  };

  const handleCapture = useCallback(() => {
    if (capturing) return;
    setCapturing(true);
    sfx.open();

    // Hiệu ứng chớp màn trập máy ảnh
    setFlashing(true);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlashing(false), 340);

    const preset = FILTER_BY_ID[filterId] ?? PHOTO_FILTERS[0];
    let settled = false;

    const finalize = async (rawDataUrl: string) => {
      if (settled) return;
      settled = true;
      try {
        const processed = await processPhotoDataUrl(rawDataUrl, preset);
        const curMap: TownMapId = isMapId(worldInfo.map) ? worldInfo.map : 'lake';
        const px = worldInfo.px || MAPS[curMap].spawn[0];
        const py = worldInfo.py || MAPS[curMap].spawn[1];
        const zone = detectFishingZone(curMap, px, py);
        const noteClean = caption.trim();

        const created = apply((draft, t) =>
          capturePhotoModeMoment(draft, {
            photoDataUrl: processed,
            zoneId: zone.id,
            mapId: curMap as FishingMapId,
            title: noteClean ? noteClean.slice(0, 48) : `Ảnh Chụp tại ${zone.name}`,
            note: noteClean || undefined,
            filter: preset.id,
            now: t,
          }),
        );

        if (created) {
          clearSavedToastTimer();
          setSavedMoment(created);
          savedToastTimerRef.current = window.setTimeout(() => {
            setSavedMoment(null);
            savedToastTimerRef.current = null;
          }, 7000);
          toast(`📸 Đã lưu ảnh chụp tại ${zone.name} vào Phòng Lưu Niệm!`, 'ok');
          pushAll().catch(() => {});
          void syncActiveCharacterToDb(useGame.getState().game);
        } else {
          toast('Không thể lưu ảnh lúc này, vui lòng thử lại!', 'err');
        }
      } catch {
        toast('Chụp ảnh gặp sự cố nhỏ, vui lòng thử lại!', 'err');
      } finally {
        setCapturing(false);
      }
    };

    // Gọi Phaser snapshot thật; fallback an toàn sau 1100ms đọc thẳng canvas WebGL/2D nếu cần
    const fallbackTimer = window.setTimeout(() => {
      if (settled) return;
      const cv = document.querySelector<HTMLCanvasElement>('canvas');
      if (cv) {
        try {
          void finalize(cv.toDataURL('image/png'));
          return;
        } catch {
          // Bỏ qua nếu WebGL buffer không preserveDrawingBuffer
        }
      }
      settled = true;
      setCapturing(false);
      toast('Không thể đọc khung hình máy ảnh, hãy thử lại!', 'err');
    }, 1100);

    bus.emit('photomode_snap', {
      callback: (dataUrl) => {
        window.clearTimeout(fallbackTimer);
        void finalize(dataUrl);
      },
    });
  }, [apply, caption, capturing, clearSavedToastTimer, filterId, toast]);

  // Phím tắt: Esc thoát, Space / Enter chụp ảnh, H ẩn/hiện thanh điều khiển (khi không gõ ô ghi chú)
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        exitPhotoMode();
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTextInput = Boolean(
        target &&
          ((target.tagName === 'INPUT' && (target as HTMLInputElement).type !== 'range') ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable),
      );
      if (isTextInput || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'Space' || e.key === 'Enter') {
        if (e.key === 'Enter' && target?.tagName === 'BUTTON' && !target.classList.contains('pmo-shutter-btn')) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        handleCapture();
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        e.stopPropagation();
        sfx.click();
        setDockHidden((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [active, exitPhotoMode, handleCapture]);

  const handleDownloadPng = async () => {
    if (!savedMoment || downloading) return;
    setDownloading(true);
    try {
      const activeTitle = g.titles?.active ? TITLE_BY_ID[g.titles.active]?.name ?? null : null;
      await downloadMomentPostcard(savedMoment, {
        playerName: g.profile?.name,
        activeTitle,
      });
      toast('⬇️ Đã tải bưu thiếp ảnh PNG chất lượng cao!', 'ok');
    } catch {
      toast('Không thể xuất ảnh PNG lúc này!', 'err');
    } finally {
      setDownloading(false);
    }
  };

  const handleOpenAlbum = () => {
    exitPhotoMode();
    bus.emit('panel', 'moments');
  };

  if (!active) return null;

  const curMap: TownMapId = isMapId(worldInfo.map) ? worldInfo.map : 'lake';
  const curZone = detectFishingZone(
    curMap,
    worldInfo.px || MAPS[curMap].spawn[0],
    worldInfo.py || MAPS[curMap].spawn[1],
  );
  const mapDisplayName = MAP_DISPLAY_NAME[curMap as FishingMapId] ?? MAPS[curMap].name;
  const activeFilter = FILTER_BY_ID[filterId] ?? PHOTO_FILTERS[0];

  return (
    <div className="pmo-root" role="dialog" aria-label="Khung ngắm Chế độ Chụp Ảnh">
      <style>{PHOTO_MODE_CSS}</style>

      {/* Lớp phủ xem trước bộ lọc màu sống (CSS backdrop-filter + ánh màu + viền tối) */}
      {activeFilter.canvasFilter !== 'none' && (
        <div
          className="pmo-filter-fx"
          style={{
            backdropFilter: activeFilter.canvasFilter,
            WebkitBackdropFilter: activeFilter.canvasFilter,
          }}
          aria-hidden="true"
        />
      )}
      {activeFilter.overlayStyle !== 'none' && (
        <div className="pmo-filter-wash" style={{ background: activeFilter.overlayStyle }} aria-hidden="true" />
      )}
      <div
        className="pmo-filter-vignette"
        style={{
          background: `radial-gradient(ellipse at 50% 50%, transparent 48%, ${activeFilter.vignetteColor} 100%)`,
        }}
        aria-hidden="true"
      />

      {/* Khung ngắm Polaroid + 4 góc máy ảnh */}
      <div className={`pmo-viewfinder ${showPolaroidGuide ? 'with-guide' : ''}`} aria-hidden="true">
        <span className="pmo-corner tl" />
        <span className="pmo-corner tr" />
        <span className="pmo-corner bl" />
        <span className="pmo-corner br" />
        {showPolaroidGuide && <div className="pmo-polaroid-guide" />}
      </div>

      {/* Hiệu ứng chớp màn trập máy ảnh */}
      {flashing && <div className="pmo-flash" aria-hidden="true" />}

      {/* Thanh tiêu đề mảnh trên cùng */}
      <div className="pmo-top-bar">
        <div className="pmo-loc-pill">
          <span className="pmo-rec-dot" />
          <b>📷 CHỤP ẢNH</b>
          <span>
            {curZone.emoji} {curZone.name} · {mapDisplayName}
          </span>
          <em>{zoom.toFixed(1)}×</em>
        </div>
        <div className="pmo-top-actions">
          <button
            type="button"
            className={`pmo-dock-toggle-btn ${dockHidden ? 'on' : ''}`}
            onClick={() => {
              sfx.click();
              setDockHidden((v) => !v);
            }}
            title="Ẩn hoặc hiện bảng điều khiển (Phím H)"
          >
            {dockHidden ? '👁️ Hiện thanh [H]' : '🙈 Ẩn thanh [H]'}
          </button>
          <button type="button" className="pmo-exit-btn" onClick={exitPhotoMode}>
            ✕ Thoát [Esc]
          </button>
        </div>
      </div>

      {/* Thẻ ảnh vừa chụp xong (tự ẩn sau 7 giây hoặc bấm để đóng ngay) */}
      {savedMoment && (
        <div
          className={`pmo-saved-toast ${dockHidden ? 'dock-hidden' : ''}`}
          role="status"
          onClick={dismissSavedToast}
          title="Bấm để ẩn thông báo"
        >
          <button
            type="button"
            className="pmo-saved-close"
            onClick={(e) => {
              e.stopPropagation();
              dismissSavedToast();
            }}
            aria-label="Đóng thông báo ảnh đã lưu"
          >
            ✕
          </button>
          {savedMoment.photoDataUrl && (
            <img src={savedMoment.photoDataUrl} alt="Ảnh vừa chụp" className="pmo-saved-thumb" />
          )}
          <div className="pmo-saved-copy">
            <b>✅ Đã lưu vào Album!</b>
            <small>{savedMoment.title}</small>
            <div className="pmo-saved-btns" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="pmo-small-btn gold" onClick={handleDownloadPng} disabled={downloading}>
                {downloading ? '⏳ Đang xuất...' : '⬇️ Tải PNG'}
              </button>
              <button type="button" className="pmo-small-btn" onClick={handleOpenAlbum}>
                🖼️ Xem Album
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Thanh Studio điều khiển gọn gàng sát mép dưới (phím H để ẩn/hiện) */}
      {dockHidden ? (
        <div className="pmo-hidden-hint">
          <button
            type="button"
            className="pmo-float-shutter"
            disabled={capturing}
            onClick={handleCapture}
          >
            {capturing ? '⏳ Đang chụp...' : '📸 Chụp Ảnh'}
          </button>
          <span className="pmo-hidden-keys">[Space] Chụp · [H] Hiện bảng · [Esc] Thoát</span>
        </div>
      ) : (
        <div className="pmo-dock">
          <div className="pmo-row controls">
            <label className="pmo-zoom-ctrl">
              <span>🔍 Zoom</span>
              <input
                type="range"
                min={1.0}
                max={2.0}
                step={0.1}
                value={zoom}
                onChange={(e) => updateControl({ zoom: Number(e.target.value) })}
              />
              <b>{zoom.toFixed(1)}×</b>
            </label>

            <div className="pmo-group" role="group" aria-label="Dáng nhân vật">
              {PHOTO_POSES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`pmo-pill ${pose === p.id ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    updateControl({ pose: p.id });
                  }}
                >
                  {p.emoji} {p.label}
                </button>
              ))}
            </div>

            <div className="pmo-group">
              <button
                type="button"
                className={`pmo-pill toggle ${hideUi ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  updateControl({ hideUi: !hideUi });
                }}
              >
                {hideUi ? '🙈 Đang ẩn tên' : '🏷️ Hiện tên'}
              </button>
              <button
                type="button"
                className={`pmo-pill toggle ${showPolaroidGuide ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  setShowPolaroidGuide((v) => !v);
                }}
              >
                🖼️ Khung Polaroid
              </button>
            </div>
          </div>

          <div className="pmo-row capture">
            <div className="pmo-group filters" role="group" aria-label="Bộ lọc màu">
              {PHOTO_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`pmo-pill filter ${filterId === f.id ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    updateControl({ filter: f.id });
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              className="pmo-caption-input"
              maxLength={90}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              onFocus={() => bus.emit('typing', true)}
              onBlur={() => bus.emit('typing', false)}
              placeholder="✍️ Ghi chú ảnh kỷ niệm..."
              aria-label="Ghi chú ảnh kỷ niệm"
            />

            <button
              type="button"
              className="pmo-shutter-btn"
              disabled={capturing}
              onClick={handleCapture}
              title="Chụp ảnh và lưu vào Phòng Lưu Niệm (Space / Enter)"
            >
              {capturing ? '⏳ ĐANG CHỤP...' : '📸 CHỤP & LƯU [Space]'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const PHOTO_MODE_CSS = `
.pmo-root {
  position: fixed;
  inset: 0;
  height: 100dvh;
  z-index: 65;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding:
    calc(12px + env(safe-area-inset-top))
    calc(14px + env(safe-area-inset-right))
    calc(14px + env(safe-area-inset-bottom))
    calc(14px + env(safe-area-inset-left));
  color: #f8fafc;
}
.pmo-filter-fx {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}
.pmo-filter-wash {
  position: fixed;
  inset: 0;
  pointer-events: none;
  mix-blend-mode: screen;
  z-index: 0;
}
.pmo-filter-vignette {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}
.pmo-viewfinder {
  position: fixed;
  inset: 14px;
  pointer-events: none;
  z-index: 2;
}
.pmo-corner {
  position: absolute;
  width: 24px;
  height: 24px;
  border-color: rgba(255, 255, 255, 0.72);
  border-style: solid;
  border-width: 0;
}
.pmo-corner.tl { top: 0; left: 0; border-top-width: 2.5px; border-left-width: 2.5px; border-top-left-radius: 6px; }
.pmo-corner.tr { top: 0; right: 0; border-top-width: 2.5px; border-right-width: 2.5px; border-top-right-radius: 6px; }
.pmo-corner.bl { bottom: 0; left: 0; border-bottom-width: 2.5px; border-left-width: 2.5px; border-bottom-left-radius: 6px; }
.pmo-corner.br { bottom: 0; right: 0; border-bottom-width: 2.5px; border-right-width: 2.5px; border-bottom-right-radius: 6px; }

.pmo-polaroid-guide {
  position: absolute;
  left: 50%;
  top: 46%;
  max-height: calc(100dvh - 200px);
  width: min(74vw, 820px, calc((100dvh - 200px) * 1.6));
  aspect-ratio: 16 / 10;
  transform: translate(-50%, -50%);
  border: 1.5px dashed rgba(254, 240, 138, 0.56);
  border-radius: 12px;
  box-shadow: 0 0 0 1px rgba(2, 6, 23, 0.35);
}

.pmo-flash {
  position: fixed;
  inset: 0;
  background: #ffffff;
  pointer-events: none;
  z-index: 80;
  animation: pmoFlash 0.34s ease-out forwards;
}
@keyframes pmoFlash {
  0% { opacity: 0.92; }
  100% { opacity: 0; }
}

.pmo-top-bar {
  position: relative;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.pmo-loc-pill {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 13px;
  border-radius: 999px;
  background: rgba(8, 15, 34, 0.76);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.18);
  font-size: 11.5px;
}
.pmo-rec-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f43f5e;
  box-shadow: 0 0 8px #f43f5e;
}
.pmo-loc-pill b { font-weight: 900; letter-spacing: 0.04em; color: #fef08a; }
.pmo-loc-pill span { color: #e2e8f0; font-weight: 700; }
.pmo-loc-pill em {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 900;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.24);
  color: #bae6fd;
  font-variant-numeric: tabular-nums;
}
.pmo-top-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.pmo-dock-toggle-btn {
  pointer-events: auto;
  padding: 7px 12px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.78);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #e2e8f0;
  font-size: 11.2px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.pmo-dock-toggle-btn:hover,
.pmo-dock-toggle-btn.on {
  background: rgba(56, 189, 248, 0.28);
  border-color: rgba(125, 211, 252, 0.68);
  color: #ffffff;
}
.pmo-exit-btn {
  pointer-events: auto;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.82);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(248, 113, 113, 0.56);
  color: #fecaca;
  font-size: 11.5px;
  font-weight: 900;
  cursor: pointer;
}
.pmo-exit-btn:hover { background: rgba(220, 38, 38, 0.44); color: #ffffff; }

.pmo-hidden-hint {
  position: relative;
  z-index: 4;
  align-self: center;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(8, 15, 34, 0.68);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-size: 11px;
  font-weight: 700;
  color: rgba(226, 232, 240, 0.88);
}
.pmo-float-shutter {
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid #fef08a;
  background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 55%, #f97316 100%);
  color: #1c1004;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 6px 18px rgba(245, 158, 11, 0.42);
}

.pmo-saved-toast {
  position: fixed;
  right: 22px;
  bottom: 124px;
  z-index: 6;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 28px 8px 10px;
  border-radius: 15px;
  background: rgba(8, 15, 34, 0.92);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(251, 191, 36, 0.62);
  box-shadow: 0 12px 30px rgba(2, 6, 23, 0.65);
  max-width: 356px;
  cursor: pointer;
}
.pmo-saved-toast.dock-hidden {
  bottom: 48px;
}
.pmo-saved-close {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: rgba(148, 163, 184, 0.22);
  color: #e2e8f0;
  font-size: 10px;
  font-weight: 900;
  display: grid;
  place-items: center;
  cursor: pointer;
  padding: 0;
}
.pmo-saved-close:hover {
  background: rgba(244, 63, 94, 0.48);
  color: #ffffff;
}
.pmo-saved-thumb {
  width: 78px;
  height: 50px;
  object-fit: cover;
  border-radius: 8px;
  border: 1.5px solid #fef3c7;
  flex-shrink: 0;
}
.pmo-saved-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.pmo-saved-copy b { font-size: 11.5px; color: #6ee7b7; }
.pmo-saved-copy small {
  font-size: 10.5px;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pmo-saved-btns {
  display: flex;
  gap: 6px;
  margin-top: 2px;
}
.pmo-small-btn {
  padding: 3.5px 9px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(30, 41, 59, 0.80);
  color: #f8fafc;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
}
.pmo-small-btn.gold {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  border-color: #fef08a;
  color: #1c1004;
}

.pmo-dock {
  position: relative;
  z-index: 5;
  pointer-events: auto;
  align-self: center;
  width: min(980px, 100%);
  padding: 9px 12px;
  border-radius: 18px;
  background: rgba(8, 15, 34, 0.82);
  backdrop-filter: blur(18px) saturate(150%);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 16px 40px rgba(2, 6, 23, 0.56);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pmo-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.pmo-zoom-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 11px;
  font-weight: 800;
}
.pmo-zoom-ctrl input[type='range'] {
  width: 96px;
  accent-color: #38bdf8;
  cursor: pointer;
  touch-action: pan-x;
}
.pmo-zoom-ctrl b {
  font-variant-numeric: tabular-nums;
  color: #7dd3fc;
  min-width: 28px;
}
.pmo-group {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.pmo-pill {
  padding: 4.5px 9.5px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(30, 41, 59, 0.62);
  color: #cbd5e1;
  font-size: 10.8px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.pmo-pill:hover { color: #ffffff; border-color: rgba(255, 255, 255, 0.30); }
.pmo-pill.on {
  background: rgba(56, 189, 248, 0.28);
  border-color: rgba(125, 211, 252, 0.72);
  color: #ffffff;
}
.pmo-pill.filter.on {
  background: linear-gradient(135deg, rgba(251, 146, 60, 0.32), rgba(168, 85, 247, 0.32));
  border-color: rgba(253, 224, 71, 0.72);
  color: #fef9c3;
}
.pmo-caption-input {
  flex: 1;
  min-width: 170px;
  padding: 7px 11px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(15, 23, 42, 0.78);
  color: #ffffff;
  font-size: 11.5px;
  outline: none;
}
.pmo-caption-input:focus {
  border-color: #38bdf8;
}
.pmo-shutter-btn {
  padding: 8px 16px;
  border-radius: 12px;
  border: 1px solid #fef08a;
  background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 55%, #f97316 100%);
  color: #1c1004;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 8px 22px rgba(245, 158, 11, 0.42);
  transition: transform 0.12s ease, filter 0.14s ease;
}
.pmo-shutter-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.06);
}
.pmo-shutter-btn:disabled {
  opacity: 0.65;
  cursor: wait;
}

@media (pointer: coarse) {
  .pmo-hidden-keys { display: none; }
}
@media (max-width: 720px) {
  .pmo-root {
    padding:
      calc(8px + env(safe-area-inset-top))
      calc(8px + env(safe-area-inset-right))
      calc(10px + env(safe-area-inset-bottom))
      calc(8px + env(safe-area-inset-left));
  }
  .pmo-top-bar {
    flex-wrap: wrap;
    gap: 6px;
  }
  .pmo-loc-pill {
    flex: 1 1 180px;
    min-width: 0;
    padding: 5px 10px;
    gap: 6px;
    font-size: 11px;
  }
  .pmo-loc-pill span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pmo-top-actions {
    margin-left: auto;
    gap: 6px;
  }
  .pmo-dock-toggle-btn,
  .pmo-exit-btn {
    min-height: 36px;
    padding: 6px 11px;
    font-size: 11px;
    white-space: nowrap;
  }
  .pmo-dock {
    padding: 8px 9px;
    gap: 6px;
    border-radius: 15px;
    max-height: 44dvh;
    overflow-y: auto;
    touch-action: pan-y;
    -webkit-overflow-scrolling: touch;
  }
  .pmo-group {
    flex-wrap: nowrap;
    overflow-x: auto;
    max-width: 100%;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    padding-bottom: 1px;
  }
  .pmo-group::-webkit-scrollbar { display: none; }
  .pmo-pill {
    flex-shrink: 0;
    padding: 6px 10px;
    min-height: 32px;
  }
  .pmo-caption-input {
    font-size: 16px;
    min-width: 0;
    width: 100%;
    min-height: 38px;
  }
  .pmo-shutter-btn {
    width: 100%;
    min-height: 42px;
    font-size: 13px;
  }
  .pmo-saved-toast {
    top: calc(58px + env(safe-area-inset-top));
    bottom: auto;
    left: 10px;
    right: 10px;
    max-width: none;
  }
  .pmo-saved-close {
    width: 30px;
    height: 30px;
  }
  .pmo-small-btn {
    min-height: 32px;
    padding: 5px 10px;
  }
}
@media (max-height: 500px) {
  .pmo-polaroid-guide {
    top: 44%;
    max-height: calc(100dvh - 150px);
    width: min(64vw, calc((100dvh - 150px) * 1.6));
  }
  .pmo-dock {
    padding: 6px 9px;
    gap: 5px;
    max-height: 44dvh;
    overflow-y: auto;
    touch-action: pan-y;
  }
  .pmo-group {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .pmo-group::-webkit-scrollbar { display: none; }
  .pmo-caption-input {
    font-size: 16px;
    min-width: 130px;
  }
  .pmo-shutter-btn {
    width: auto;
    min-height: 36px;
    padding: 6px 14px;
  }
  .pmo-saved-toast {
    top: calc(48px + env(safe-area-inset-top));
    bottom: auto;
    right: 12px;
    left: auto;
  }
}
`;
