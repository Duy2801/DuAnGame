import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { lookOf, type AvatarLook, type HairStyle } from '../art/avatar';
import { heroLook } from '../art/heroLook';
import { FishVisual } from '../art/fishArt';
import { FISH_MUTATIONS } from '../game/config/events';
import { FISH_BY_ID, detectFishingZone } from '../game/config/fishingZones';
import { TITLE_BY_ID } from '../game/config/titles';
import {
  MAX_PINNED_MOMENTS,
  captureSnapshotMoment,
  deleteMoment,
  downloadMomentPostcard,
  togglePinMoment,
  updateMomentNote,
} from '../game/logic/moments';
import { resolveProfileChibiId } from '../game/logic/player';
import type { FishingMapId, TrophyMoment, TrophyMomentKind } from '../game/types';
import { fmt } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAllDebounced } from '../services/online';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { MAPS } from '../world/map';
import { sfx } from '../world/sfx';
import { AvatarView } from './AvatarView';

type MomentFilter = 'all' | 'pinned' | 'photo' | 'mythic' | 'legendary' | 'mutation' | 'record' | 'event';

const FILTER_PILLS: readonly { id: MomentFilter; label: string }[] = [
  { id: 'all', label: '🌟 Tất cả' },
  { id: 'pinned', label: '📌 Đã ghim' },
  { id: 'photo', label: '📷 Ảnh chụp' },
  { id: 'mythic', label: '👑 Mythic' },
  { id: 'legendary', label: '🌟 Huyền thoại' },
  { id: 'mutation', label: '✨ Đột biến' },
  { id: 'record', label: '📏 Kỷ lục' },
  { id: 'event', label: '🏆 Sự kiện' },
];

const LIVE_PHOTO_BADGE = {
  label: '📷 ẢNH CHỤP',
  bg: 'linear-gradient(135deg, #0ea5e9, #14b8a6)',
  color: '#ffffff',
};

const KIND_META: Record<TrophyMomentKind, { label: string; bg: string; color: string }> = {
  mythic: { label: '👑 MYTHIC', bg: 'linear-gradient(135deg, #e11d48, #be123c)', color: '#fff1f2' },
  legendary: { label: '🌟 HUYỀN THOẠI', bg: 'linear-gradient(135deg, #f59e0b, #b45309)', color: '#fef9c3' },
  mutation: { label: '✨ ĐỘT BIẾN', bg: 'linear-gradient(135deg, #8b5cf6, #6d28d9)', color: '#f5f3ff' },
  record: { label: '📏 KỶ LỤC MỚI', bg: 'linear-gradient(135deg, #0ea5e9, #0369a1)', color: '#e0f2fe' },
  first_epic: { label: '💎 SỬ THI', bg: 'linear-gradient(135deg, #a855f7, #7e22ce)', color: '#faf5ff' },
  derby: { label: '🏆 GIẢI ĐẤU', bg: 'linear-gradient(135deg, #10b981, #047857)', color: '#ecfdf5' },
  title: { label: '🏷️ DANH HIỆU', bg: 'linear-gradient(135deg, #6366f1, #4338ca)', color: '#eef2ff' },
  snapshot: { label: '📸 KỶ NIỆM', bg: 'linear-gradient(135deg, #14b8a6, #0f766e)', color: '#f0fdfa' },
};

const PHOTO_FILTER_LABELS: Record<string, string> = {
  sunset: '🌅 Hoàng Hôn',
  aurora: '🌌 Cực Quang',
  vintage: '🎞️ Cổ Điển',
  nebula: '🌠 Tinh Vân',
};

const WORLD_BG: Record<FishingMapId, { gradient: string; accent: string }> = {
  lake: {
    gradient: 'linear-gradient(180deg, #0c4a6e 0%, #0284c7 48%, #0d9488 100%)',
    accent: '#38bdf8',
  },
  coral_island: {
    gradient: 'linear-gradient(180deg, #164e63 0%, #0e7490 42%, #fb923c 100%)',
    accent: '#fb923c',
  },
  lantern_town: {
    gradient: 'linear-gradient(180deg, #1e1b4b 0%, #4c1d95 52%, #be185d 100%)',
    accent: '#fbbf24',
  },
  aurora_fjord: {
    gradient: 'linear-gradient(180deg, #020617 0%, #0f172a 45%, #134e4a 100%)',
    accent: '#34d399',
  },
  sunset_mirage: {
    gradient: 'linear-gradient(180deg, #431407 0%, #c2410c 44%, #f472b6 76%, #fbbf24 100%)',
    accent: '#fb923c',
  },
  starfall_abyss: {
    gradient: 'linear-gradient(180deg, #050214 0%, #1e1b4b 46%, #4c1d95 78%, #0891b2 100%)',
    accent: '#c084fc',
  },
};

function formatDateShort(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} · ${dd}/${mo}`;
}

function lookFromMoment(m: TrophyMoment): AvatarLook {
  const snap = m.lookSnapshot;
  return lookOf({
    chibiId: m.chibiId,
    gender: snap?.gender === 'f' ? 'f' : 'm',
    skin: snap?.skin ?? 1,
    hair: snap?.hair ?? 0,
    hairStyle: (snap?.hairStyle || 'short') as HairStyle,
    eyes: snap?.eyes ?? 0,
    eyeStyle: snap?.eyeStyle || 'sparkle',
    cloth: snap?.cloth ?? 0,
    armor: null,
    cosmetics: snap?.cosmetics ?? {},
  });
}

function matchesFilter(m: TrophyMoment, f: MomentFilter): boolean {
  if (f === 'all') return true;
  if (f === 'pinned') return Boolean(m.pinned);
  if (f === 'photo') return Boolean(m.photoDataUrl) || m.kind === 'snapshot';
  if (f === 'mythic') return m.kind === 'mythic' || m.rarity === 'mythic';
  if (f === 'legendary') return m.kind === 'legendary' || m.rarity === 'legendary';
  if (f === 'mutation') return Boolean(m.mutation) || m.kind === 'mutation';
  if (f === 'record') return m.kind === 'record';
  return m.kind === 'derby' || m.kind === 'title' || m.kind === 'first_epic';
}

export function MomentsView({ onClose }: { onClose?: () => void }) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [filter, setFilter] = useState<MomentFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const memories = g.memories ?? [];
  const pinnedCount = useMemo(() => memories.filter((m) => m.pinned).length, [memories]);
  const filtered = useMemo(() => memories.filter((m) => matchesFilter(m, filter)), [memories, filter]);
  const selectedMoment = useMemo(
    () => (selectedId ? memories.find((m) => m.id === selectedId) ?? null : null),
    [memories, selectedId],
  );
  const navList = useMemo(() => {
    if (!selectedId) return filtered;
    return filtered.some((m) => m.id === selectedId) ? filtered : memories;
  }, [filtered, memories, selectedId]);
  const selectedIndex = useMemo(
    () => (selectedId ? navList.findIndex((m) => m.id === selectedId) : -1),
    [navList, selectedId],
  );
  const activeTitleDef = g.titles.active ? TITLE_BY_ID[g.titles.active] : null;
  const permanentChibiId = resolveProfileChibiId(g.profile);
  const playerLook = useMemo(() => heroLook(g), [g]);

  const closeModal = useCallback(() => {
    setSelectedId(null);
    setConfirmDeleteId(null);
    bus.emit('typing', false);
  }, []);

  const stepModal = useCallback(
    (delta: -1 | 1) => {
      if (navList.length <= 1 || selectedIndex < 0) return;
      const nextIdx = (selectedIndex + delta + navList.length) % navList.length;
      const next = navList[nextIdx];
      if (!next) return;
      sfx.click();
      setSelectedId(next.id);
      setNoteDraft(next.note ?? '');
      setConfirmDeleteId(null);
    },
    [navList, selectedIndex],
  );

  useEffect(() => () => bus.emit('typing', false), []);

  // Capture-phase Escape (đóng Lightbox mà vẫn giữ Album mở) & ArrowLeft/ArrowRight chuyển ảnh
  useEffect(() => {
    if (!selectedMoment) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeModal();
        return;
      }
      const target = e.target as HTMLElement | null;
      const isInput = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable),
      );
      if (isInput) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        stepModal(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        stepModal(1);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [selectedMoment, closeModal, stepModal]);

  const syncPersist = () => {
    pushAllDebounced();
    void syncActiveCharacterToDb(useGame.getState().game);
  };

  const openModal = (m: TrophyMoment) => {
    sfx.click();
    setSelectedId(m.id);
    setNoteDraft(m.note ?? '');
    setConfirmDeleteId(null);
  };

  const handleOpenPhotoMode = () => {
    sfx.open();
    onClose?.();
    bus.emit('photomode', { active: true, zoom: 1.2, pose: 'idle', hideUi: true, filter: 'natural' });
  };

  const handleCaptureSnapshot = () => {
    const rawMap = (worldInfo.map || g.player.map || 'lake') as FishingMapId;
    const mapCfg = MAPS[rawMap as keyof typeof MAPS] ?? MAPS.lake;
    const px = Number.isFinite(worldInfo.px) && worldInfo.px > 0 ? worldInfo.px : mapCfg.spawn[0];
    const py = Number.isFinite(worldInfo.py) && worldInfo.py > 0 ? worldInfo.py : mapCfg.spawn[1];
    const zone = detectFishingZone(rawMap, px, py);

    const created = apply((st) =>
      captureSnapshotMoment(st, {
        zoneId: zone.id,
        mapId: rawMap,
        now: Date.now(),
      }),
    );
    if (created) {
      sfx.levelUp();
      toast(`📸 Đã chụp ảnh kỷ niệm tại ${created.zoneName}!`);
      syncPersist();
      setFilter('all');
      setSelectedId(created.id);
      setNoteDraft(created.note ?? '');
    }
  };

  const handleTogglePin = (m: TrophyMoment) => {
    const res = apply((st) => togglePinMoment(st, m.id));
    if (!res) return;
    if (!res.ok) {
      toast(res.reason || `Chỉ ghim tối đa ${MAX_PINNED_MOMENTS} khoảnh khắc!`, 'err');
      return;
    }
    sfx.click();
    toast(res.pinned ? '📌 Đã ghim lên Hồ Sơ Cần Thủ!' : 'Đã bỏ ghim khoảnh khắc.');
    syncPersist();
  };

  const handleSaveNote = () => {
    if (!selectedMoment) return;
    const ok = apply((st) => updateMomentNote(st, selectedMoment.id, noteDraft));
    if (ok) {
      sfx.click();
      toast('✍️ Đã lưu ghi chú kỷ niệm!');
      syncPersist();
    }
  };

  const handleDelete = (m: TrophyMoment) => {
    const ok = apply((st) => deleteMoment(st, m.id));
    if (ok) {
      sfx.click();
      setConfirmDeleteId(null);
      if (selectedId === m.id) closeModal();
      toast('Đã xóa khoảnh khắc khỏi Album.');
      syncPersist();
    }
  };

  const handleDownload = async (m: TrophyMoment) => {
    if (exportingId) return;
    setExportingId(m.id);
    sfx.click();
    try {
      await downloadMomentPostcard(m, {
        playerName: g.profile.name || 'Cần Thủ Thanh Bình',
        activeTitle: activeTitleDef?.name ?? null,
      });
      toast('🖼️ Đã xuất Bưu Thiếp Lưu Niệm PNG (960×600)!');
    } catch {
      toast('Không thể xuất ảnh PNG lúc này.', 'err');
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="mom-root">
      <style>{MOMENTS_CSS}</style>

      {/* ==================== TOP GALLERY HEADER ==================== */}
      <header className="mom-head">
        <div className="mom-stats-row">
          <span className="mom-pill count">📸 {memories.length} ảnh</span>
          <span className="mom-pill pin">
            📌 {pinnedCount}/{MAX_PINNED_MOMENTS} ghim
          </span>
        </div>

        <div className="mom-head-actions">
          <button type="button" className="mom-live-photo-btn" onClick={handleOpenPhotoMode}>
            📷 Photo Mode
          </button>
          <button type="button" className="mom-snap-btn" onClick={handleCaptureSnapshot}>
            📸 Chụp Nhanh
          </button>
        </div>
      </header>

      {/* ==================== FILTER PILLS ==================== */}
      <nav className="mom-filters" role="tablist" aria-label="Lọc khoảnh khắc">
        {FILTER_PILLS.map((f) => {
          const count = memories.filter((m) => matchesFilter(m, f.id)).length;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`mom-filter-btn ${filter === f.id ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setFilter(f.id);
              }}
            >
              <span>{f.label}</span>
              <em>{count}</em>
            </button>
          );
        })}
      </nav>

      {/* ==================== GALLERY BODY ==================== */}
      <div className="mom-scroll">
        {memories.length === 0 ? (
          <div className="mom-empty">
            <div className="mom-empty-frame">
              <div className="mom-empty-art">
                <AvatarView chibiId={permanentChibiId} look={playerLook} scale={2.8} animate={false} />
              </div>
              <div className="mom-empty-strip">
                <b>Album Lưu Niệm đang chờ tấm ảnh đầu tiên!</b>
                <span>Hồ Thanh Bình · 6 Thế Giới</span>
              </div>
            </div>
            <h3>Chưa có ảnh kỷ niệm</h3>
            <p>Chụp khoảnh khắc câu cá đẹp &amp; lưu bưu thiếp PNG.</p>
            <div className="mom-empty-btns">
              <button type="button" className="mom-live-photo-btn lg" onClick={handleOpenPhotoMode}>
                📷 Mở Photo Mode
              </button>
              <button type="button" className="mom-snap-btn lg" onClick={handleCaptureSnapshot}>
                📸 Chụp Nhanh
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mom-empty compact">
            <p>Chưa có khoảnh khắc nào trong mục lọc này.</p>
            <button
              type="button"
              className="mom-ghost-btn"
              onClick={() => {
                sfx.click();
                setFilter('all');
              }}
            >
              Xem tất cả ({memories.length})
            </button>
          </div>
        ) : (
          <div className="mom-grid">
            {filtered.map((m, idx) => {
              const worldTheme = WORLD_BG[m.mapId] ?? WORLD_BG.lake;
              const kindBadge = KIND_META[m.kind] ?? KIND_META.snapshot;
              const mut = m.mutation ? FISH_MUTATIONS[m.mutation] : null;
              const fishDef = m.fishId ? FISH_BY_ID[m.fishId] : null;
              const tilt = idx % 3 === 0 ? '-0.85deg' : idx % 3 === 1 ? '0.75deg' : '-0.45deg';
              const snapLook = lookFromMoment(m);
              const hasLivePhoto = Boolean(m.photoDataUrl);

              return (
                <article
                  key={m.id}
                  className={`mom-card ${m.pinned ? 'is-pinned' : ''} ${mut ? 'is-mutated' : ''} ${hasLivePhoto ? 'is-live-photo' : ''}`}
                  style={
                    {
                      ['--tilt' as string]: tilt,
                      ['--accent' as string]: mut ? mut.color : worldTheme.accent,
                    } as CSSProperties
                  }
                  onClick={() => openModal(m)}
                >
                  {/* Scenic Polaroid Photo Window (Live Phaser Capture or Styled Portrait) */}
                  <div
                    className={`mom-photo ${hasLivePhoto ? 'has-live-img' : ''}`}
                    style={hasLivePhoto ? undefined : { background: worldTheme.gradient }}
                  >
                    {hasLivePhoto && (
                      <img
                        className="mom-live-img"
                        src={m.photoDataUrl}
                        alt={m.title}
                        draggable={false}
                        loading="lazy"
                      />
                    )}
                    <div className={`mom-photo-scrim ${hasLivePhoto ? 'light' : ''}`} aria-hidden="true" />

                    <div className="mom-photo-top">
                      <span
                        className="mom-kind-rib"
                        style={
                          hasLivePhoto
                            ? { background: LIVE_PHOTO_BADGE.bg, color: LIVE_PHOTO_BADGE.color }
                            : { background: kindBadge.bg, color: kindBadge.color }
                        }
                      >
                        {hasLivePhoto ? LIVE_PHOTO_BADGE.label : kindBadge.label}
                      </span>
                      {mut ? (
                        <span
                          className="mom-mut-rib"
                          style={{ background: mut.color, boxShadow: `0 0 12px ${mut.glow}` }}
                        >
                          {mut.emoji} {mut.shortName} ×{mut.priceMult}
                        </span>
                      ) : m.pinned ? (
                        <span className="mom-pin-tag">📌 Đã ghim</span>
                      ) : hasLivePhoto && m.photoFilter && m.photoFilter !== 'natural' && m.photoFilter !== 'none' ? (
                        <span className="mom-filter-tag">{PHOTO_FILTER_LABELS[m.photoFilter] ?? `🎞️ ${m.photoFilter}`}</span>
                      ) : null}
                    </div>

                    {!hasLivePhoto && (
                      <div className="mom-photo-stage">
                        <div className="mom-char-badge" title="Chân dung nhân vật cố định">
                          <AvatarView chibiId={m.chibiId} look={snapLook} head scale={2.05} animate={false} />
                        </div>
                        <div className="mom-subject">
                          {fishDef ? (
                            <FishVisual fish={fishDef} width={120} height={72} animated />
                          ) : m.fishEmoji ? (
                            <span className="mom-big-emoji">{m.fishEmoji}</span>
                          ) : (
                            <span className="mom-big-emoji">🎣</span>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="mom-photo-foot">
                      <span className="mom-loc">📍 {m.zoneName}</span>
                      <span className="mom-time">{formatDateShort(m.createdAt)}</span>
                    </div>
                  </div>

                  {/* High-Contrast Cream Polaroid Souvenir Strip */}
                  <div className="mom-paper">
                    <b className="mom-title" title={m.title}>
                      {m.title}
                    </b>

                    {Boolean((m.cm && m.cm > 0) || (m.kg && m.kg > 0) || (m.priceGold && m.priceGold > 0)) && (
                      <div className="mom-metrics">
                        {typeof m.cm === 'number' && m.cm > 0 && <span>📏 {m.cm.toFixed(1)}cm</span>}
                        {typeof m.kg === 'number' && m.kg > 0 && <span>⚖️ {m.kg.toFixed(2)}kg</span>}
                        {typeof m.priceGold === 'number' && m.priceGold > 0 && (
                          <span className="gold">🪙 {fmt(m.priceGold)}</span>
                        )}
                      </div>
                    )}

                    <p className={`mom-caption ${m.note ? 'is-note' : ''}`}>
                      {m.note ? `“${m.note}”` : m.caption}
                    </p>

                    <div className="mom-card-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`mom-act-btn pin ${m.pinned ? 'on' : ''}`}
                        onClick={() => handleTogglePin(m)}
                      >
                        {m.pinned ? '📌 Đã ghim' : '📌 Ghim'}
                      </button>
                      <button
                        type="button"
                        className="mom-act-btn dl"
                        disabled={exportingId === m.id}
                        onClick={() => void handleDownload(m)}
                      >
                        {exportingId === m.id ? '⏳…' : '⬇️ PNG'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* ==================== GRAND FRAMED CELEBRATION MODAL ==================== */}
      {selectedMoment && (
        <div className="mom-modal-backdrop" onClick={closeModal}>
          <div className="mom-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="mom-modal-close"
              onClick={closeModal}
              aria-label="Đóng xem ảnh"
            >
              ✕
            </button>

            {navList.length > 1 && (
              <>
                <button
                  type="button"
                  className="mom-nav-btn prev"
                  onClick={() => stepModal(-1)}
                  aria-label="Ảnh trước (Mũi tên trái)"
                  title="Ảnh trước [←]"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="mom-nav-btn next"
                  onClick={() => stepModal(1)}
                  aria-label="Ảnh tiếp theo (Mũi tên phải)"
                  title="Ảnh tiếp theo [→]"
                >
                  ›
                </button>
              </>
            )}

            {(() => {
              const m = selectedMoment;
              const worldTheme = WORLD_BG[m.mapId] ?? WORLD_BG.lake;
              const kindBadge = KIND_META[m.kind] ?? KIND_META.snapshot;
              const mut = m.mutation ? FISH_MUTATIONS[m.mutation] : null;
              const fishDef = m.fishId ? FISH_BY_ID[m.fishId] : null;
              const snapLook = lookFromMoment(m);
              const hasLivePhoto = Boolean(m.photoDataUrl);
              const isConfirmingDelete = confirmDeleteId === m.id;

              return (
                <>
                  <div className="mom-modal-polaroid" style={{ ['--accent' as string]: mut ? mut.color : worldTheme.accent } as CSSProperties}>
                    <div
                      className={`mom-modal-art ${hasLivePhoto ? 'has-live-img' : ''}`}
                      style={hasLivePhoto ? undefined : { background: worldTheme.gradient }}
                    >
                      {hasLivePhoto && (
                        <img
                          className="mom-live-img"
                          src={m.photoDataUrl}
                          alt={m.title}
                          draggable={false}
                        />
                      )}
                      <div className={`mom-photo-scrim ${hasLivePhoto ? 'light' : ''}`} aria-hidden="true" />
                      <div className="mom-photo-top">
                        <span
                          className="mom-kind-rib"
                          style={
                            hasLivePhoto
                              ? { background: LIVE_PHOTO_BADGE.bg, color: LIVE_PHOTO_BADGE.color }
                              : { background: kindBadge.bg, color: kindBadge.color }
                          }
                        >
                          {hasLivePhoto ? LIVE_PHOTO_BADGE.label : kindBadge.label}
                        </span>
                        <div className="mom-photo-top-right">
                          {navList.length > 1 && selectedIndex >= 0 && (
                            <span className="mom-nav-counter">
                              {selectedIndex + 1}/{navList.length}
                            </span>
                          )}
                          {mut ? (
                            <span
                              className="mom-mut-rib"
                              style={{ background: mut.color, boxShadow: `0 0 14px ${mut.glow}` }}
                            >
                              {mut.emoji} {mut.name} · ×{mut.priceMult}
                            </span>
                          ) : hasLivePhoto && m.photoFilter && m.photoFilter !== 'natural' && m.photoFilter !== 'none' ? (
                            <span className="mom-filter-tag">
                              {PHOTO_FILTER_LABELS[m.photoFilter] ?? `🎞️ ${m.photoFilter}`}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {!hasLivePhoto && (
                        <div className="mom-modal-stage">
                          <div className="mom-modal-avatar">
                            <AvatarView chibiId={m.chibiId} look={snapLook} scale={3.1} showWings showPet animate={false} />
                          </div>
                          <div className="mom-modal-fish">
                            {fishDef ? (
                              <FishVisual fish={fishDef} width={186} height={112} animated />
                            ) : (
                              <span className="mom-modal-emoji">{m.fishEmoji || '🎣'}</span>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="mom-photo-foot">
                        <span className="mom-loc">
                          📍 {m.zoneName} · {m.mapName}
                        </span>
                        <span className="mom-time">{formatDateShort(m.createdAt)}</span>
                      </div>
                    </div>

                    <div className="mom-modal-paper">
                      <div className="mom-modal-head-row">
                        <div>
                          <h3>{m.title}</h3>
                          <small>{m.caption}</small>
                        </div>
                        {Boolean((m.cm && m.cm > 0) || (m.kg && m.kg > 0) || (m.priceGold && m.priceGold > 0)) && (
                          <div className="mom-metrics lg">
                            {typeof m.cm === 'number' && m.cm > 0 && <span>📏 {m.cm.toFixed(1)} cm</span>}
                            {typeof m.kg === 'number' && m.kg > 0 && <span>⚖️ {m.kg.toFixed(2)} kg</span>}
                            {typeof m.priceGold === 'number' && m.priceGold > 0 && (
                              <span className="gold">🪙 {fmt(m.priceGold)}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Inline Editable Souvenir Note */}
                      <div className="mom-note-editor">
                        <div className="mom-note-head">
                          <label htmlFor="mom-note-input">✍️ Ghi chú ảnh</label>
                          <span className={`mom-note-count ${noteDraft.length >= 110 ? 'near' : ''}`}>
                            {noteDraft.length}/120
                          </span>
                        </div>
                        <div className="mom-note-row">
                          <input
                            id="mom-note-input"
                            type="text"
                            maxLength={120}
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            onFocus={() => bus.emit('typing', true)}
                            onBlur={() => bus.emit('typing', false)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveNote();
                            }}
                            placeholder="Thêm ghi chú ngắn…"
                          />
                          <button type="button" className="mom-save-note" onClick={handleSaveNote}>
                            💾 Lưu
                          </button>
                        </div>
                      </div>

                      <div className="mom-modal-actions">
                        <button
                          type="button"
                          className={`mom-act-btn lg pin ${m.pinned ? 'on' : ''}`}
                          onClick={() => handleTogglePin(m)}
                        >
                          {m.pinned ? '📌 Đã ghim' : '📌 Ghim Hồ Sơ'}
                        </button>
                        <button
                          type="button"
                          className="mom-act-btn lg dl"
                          disabled={exportingId === m.id}
                          onClick={() => void handleDownload(m)}
                        >
                          {exportingId === m.id ? '⏳…' : '⬇️ Tải PNG'}
                        </button>
                        {isConfirmingDelete ? (
                          <div className="mom-del-confirm" role="group" aria-label="Xác nhận xóa khoảnh khắc">
                            <span className="mom-del-prompt">Xóa?</span>
                            <button
                              type="button"
                              className="mom-act-btn lg del confirm"
                              onClick={() => handleDelete(m)}
                            >
                              Xác nhận xóa
                            </button>
                            <button
                              type="button"
                              className="mom-act-btn lg cancel"
                              onClick={() => {
                                sfx.click();
                                setConfirmDeleteId(null);
                              }}
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="mom-act-btn lg del"
                            onClick={() => {
                              sfx.click();
                              setConfirmDeleteId(m.id);
                            }}
                            title="Xóa khoảnh khắc này"
                          >
                            🗑️ Xóa
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

const MOMENTS_CSS = `
.mom-root {
  display: flex;
  flex-direction: column;
  gap: 11px;
  color: #f8fafc;
  height: min(650px, calc(92dvh - 104px));
  min-height: 0;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}

.mom-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 11px 14px;
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 12% 0%, rgba(251, 191, 36, 0.16), transparent 56%),
    linear-gradient(160deg, rgba(15, 23, 42, 0.84), rgba(8, 15, 30, 0.94));
  border: 1px solid rgba(251, 191, 36, 0.28);
  flex-shrink: 0;
}
.mom-head-left {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.mom-kicker {
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.13em;
  color: #fde68a;
}
.mom-stats-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.mom-pill {
  font-size: 11.5px;
  font-weight: 800;
  padding: 3.5px 10px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}
.mom-pill.count {
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.36);
  color: #bae6fd;
}
.mom-pill.pin {
  background: rgba(251, 191, 36, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.38);
  color: #fef08a;
}
.mom-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.mom-empty-btns {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
}
.mom-live-photo-btn {
  border: 1px solid rgba(125, 211, 252, 0.58);
  border-radius: 12px;
  padding: 9px 15px;
  background: linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%);
  color: #ffffff;
  font: inherit;
  font-size: 12.6px;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(14, 165, 233, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.38);
  transition: transform 0.14s ease, filter 0.15s ease, box-shadow 0.16s ease;
  white-space: nowrap;
}
.mom-live-photo-btn:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
  box-shadow: 0 10px 26px rgba(20, 184, 166, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.45);
}
.mom-live-photo-btn.lg { padding: 11px 20px; font-size: 13.6px; }
.mom-snap-btn {
  border: 1px solid rgba(254, 240, 138, 0.56);
  border-radius: 12px;
  padding: 9px 15px;
  background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%);
  color: #1c1004;
  font: inherit;
  font-size: 12.8px;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(245, 158, 11, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.45);
  transition: transform 0.14s ease, filter 0.15s ease;
  white-space: nowrap;
}
.mom-snap-btn:hover { filter: brightness(1.07); transform: translateY(-1px); }
.mom-snap-btn.lg { padding: 11px 20px; font-size: 13.8px; }

.mom-filters {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.mom-filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(15, 23, 42, 0.64);
  color: #cbd5e1;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.14s ease;
}
.mom-filter-btn em {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 800;
  opacity: 0.78;
  font-variant-numeric: tabular-nums;
}
.mom-filter-btn:hover:not(.on) {
  border-color: rgba(251, 191, 36, 0.45);
  color: #ffffff;
}
.mom-filter-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(125, 211, 252, 0.65);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(14, 165, 233, 0.3);
}

.mom-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px;
}

/* Museum Polaroid Grid */
.mom-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.mom-card {
  display: flex;
  flex-direction: column;
  padding: 10px 10px 11px;
  border-radius: 16px;
  background: #fffdf7;
  color: #0f172a;
  border: 2px solid color-mix(in srgb, var(--accent, #fbbf24) 55%, #e2e8f0);
  box-shadow:
    0 14px 32px rgba(2, 6, 23, 0.46),
    0 0 0 1px rgba(255, 255, 255, 0.3) inset;
  transform: rotate(var(--tilt, 0deg));
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease;
  cursor: pointer;
}
.mom-card:hover {
  transform: rotate(0deg) translateY(-4px) scale(1.01);
  box-shadow:
    0 22px 44px rgba(2, 6, 23, 0.62),
    0 0 24px color-mix(in srgb, var(--accent, #fbbf24) 32%, transparent);
}
.mom-card.is-pinned {
  border-color: #f59e0b;
  box-shadow:
    0 14px 32px rgba(2, 6, 23, 0.5),
    0 0 20px rgba(251, 191, 36, 0.28);
}

.mom-photo {
  position: relative;
  height: 152px;
  border-radius: 11px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 8px;
  box-sizing: border-box;
  border: 1px solid rgba(15, 23, 42, 0.16);
  background: #020617;
}
.mom-photo.has-live-img {
  height: 164px;
}
.mom-live-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
  z-index: 0;
}
.mom-photo-scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(180deg, rgba(2, 6, 23, 0.34) 0%, transparent 32%, transparent 68%, rgba(2, 6, 23, 0.52) 100%);
  pointer-events: none;
}
.mom-photo-scrim.light {
  background: linear-gradient(180deg, rgba(2, 6, 23, 0.44) 0%, transparent 24%, transparent 74%, rgba(2, 6, 23, 0.62) 100%);
}
.mom-filter-tag {
  font-size: 9.5px;
  font-weight: 800;
  padding: 2.5px 7px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #e2e8f0;
  white-space: nowrap;
}
.mom-photo-top,
.mom-photo-stage,
.mom-photo-foot {
  position: relative;
  z-index: 2;
}
.mom-photo-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  flex-wrap: wrap;
}
.mom-kind-rib,
.mom-mut-rib,
.mom-pin-tag {
  font-size: 9.5px;
  font-weight: 900;
  padding: 2.5px 7px;
  border-radius: 999px;
  letter-spacing: 0.03em;
  white-space: nowrap;
}
.mom-mut-rib { color: #0f172a; }
.mom-pin-tag {
  background: rgba(251, 191, 36, 0.92);
  color: #1c1004;
}

.mom-photo-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex: 1;
}
.mom-char-badge {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 35%, rgba(255, 255, 255, 0.9), rgba(15, 23, 42, 0.72));
  border: 2px solid rgba(255, 253, 247, 0.92);
  box-shadow: 0 4px 12px rgba(2, 6, 23, 0.45);
  flex-shrink: 0;
}
.mom-char-badge canvas {
  width: 100% !important;
  height: 100% !important;
}
.mom-subject {
  display: grid;
  place-items: center;
  filter: drop-shadow(0 6px 12px rgba(2, 6, 23, 0.48));
}
.mom-big-emoji { font-size: 46px; line-height: 1; }

.mom-photo-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 10px;
  font-weight: 700;
  color: #f8fafc;
}
.mom-loc {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mom-time {
  flex-shrink: 0;
  color: #e2e8f0;
  font-variant-numeric: tabular-nums;
}

.mom-paper {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 9px 3px 0;
  flex: 1;
}
.mom-title {
  font-size: 13.5px;
  font-weight: 900;
  color: #0f172a;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mom-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.mom-metrics span {
  font-size: 10.2px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  padding: 2px 7px;
  border-radius: 999px;
  background: #e0f2fe;
  color: #075985;
}
.mom-metrics span.gold {
  background: #fef3c7;
  color: #92400e;
}
.mom-metrics.lg span {
  font-size: 11.5px;
  padding: 3px 9px;
}
.mom-caption {
  margin: 0;
  font-size: 11.2px;
  color: #475569;
  line-height: 1.38;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 2.7em;
}
.mom-caption.is-note {
  font-style: italic;
  color: #334155;
  font-weight: 600;
}

.mom-card-actions {
  margin-top: auto;
  padding-top: 6px;
  border-top: 1px solid rgba(15, 23, 42, 0.09);
  display: flex;
  gap: 6px;
}
.mom-act-btn {
  flex: 1;
  border-radius: 9px;
  border: 1px solid rgba(15, 23, 42, 0.14);
  padding: 5.5px 8px;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: filter 0.14s ease, transform 0.12s ease;
  white-space: nowrap;
}
.mom-act-btn:hover:not(:disabled) { filter: brightness(0.95); }
.mom-act-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.mom-act-btn.pin {
  background: #f1f5f9;
  color: #334155;
}
.mom-act-btn.pin.on {
  background: #fef3c7;
  border-color: #f59e0b;
  color: #92400e;
}
.mom-act-btn.dl {
  background: linear-gradient(135deg, #0284c7, #0d9488);
  border-color: transparent;
  color: #ffffff;
}
.mom-act-btn.del {
  flex: 0 0 auto;
  background: #fff1f2;
  border-color: #fda4af;
  color: #be123c;
}
.mom-act-btn.del.confirm {
  background: #e11d48;
  border-color: #be123c;
  color: #ffffff;
}
.mom-act-btn.cancel {
  flex: 0 0 auto;
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: #334155;
}
.mom-del-confirm {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.mom-del-prompt {
  font-size: 12px;
  font-weight: 800;
  color: #be123c;
}
.mom-act-btn.lg {
  padding: 9px 14px;
  font-size: 12.5px;
}

/* Empty State */
.mom-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 9px;
  padding: 12px 16px;
  min-height: 0;
}
.mom-empty.compact { min-height: 180px; }
.mom-empty-frame {
  width: 196px;
  padding: 8px 8px 10px;
  border-radius: 15px;
  background: #fffdf7;
  color: #0f172a;
  box-shadow: 0 14px 32px rgba(2, 6, 23, 0.48);
  transform: rotate(-1.5deg);
}
.mom-empty-art {
  height: 102px;
  border-radius: 10px;
  background: linear-gradient(180deg, #0c4a6e, #0ea5e9 55%, #14b8a6);
  display: grid;
  place-items: center;
  overflow: hidden;
}
.mom-empty-strip {
  padding-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mom-empty-strip b { font-size: 11px; color: #0f172a; }
.mom-empty-strip span { font-size: 10px; color: #64748b; }
.mom-empty h3 { margin: 2px 0 0; font-size: 17px; color: #fef3c7; }
.mom-empty p { margin: 0; max-width: 480px; font-size: 12.5px; color: #cbd5e1; line-height: 1.48; }
.mom-ghost-btn {
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.08);
  color: #f8fafc;
  border-radius: 10px;
  padding: 8px 16px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

/* Grand Celebration Modal */
.mom-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  display: grid;
  place-items: center;
  padding: 18px;
}
.mom-modal {
  position: relative;
  width: min(640px, calc(100vw - 20px));
  max-height: calc(90dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.mom-modal-close {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 6;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.34);
  background: rgba(10, 22, 38, 0.86);
  color: #ffffff;
  font-size: 13px;
  font-weight: 900;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.14s ease, transform 0.14s ease;
}
.mom-modal-close:hover {
  background: rgba(225, 29, 72, 0.86);
  transform: scale(1.06);
}
.mom-nav-btn {
  position: absolute;
  top: 152px;
  z-index: 6;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.34);
  background: rgba(10, 22, 38, 0.78);
  color: #ffffff;
  font-size: 20px;
  font-weight: 800;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.14s ease, transform 0.14s ease;
}
.mom-nav-btn:hover {
  background: rgba(14, 165, 233, 0.86);
  transform: scale(1.08);
}
.mom-nav-btn.prev { left: 22px; }
.mom-nav-btn.next { right: 22px; }
.mom-modal-art .mom-photo-top {
  padding-right: 44px;
}
.mom-photo-top-right {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.mom-nav-counter {
  font-size: 10px;
  font-weight: 800;
  padding: 2.5px 7px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.24);
  color: #f8fafc;
  font-variant-numeric: tabular-nums;
}
.mom-modal-polaroid {
  padding: 14px 14px 16px;
  border-radius: 20px;
  background: #fffdf7;
  color: #0f172a;
  border: 3px solid var(--accent, #fbbf24);
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.72);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.mom-modal-art {
  position: relative;
  height: 242px;
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 12px;
  box-sizing: border-box;
  background: #020617;
}
.mom-modal-art.has-live-img {
  height: 318px;
}
.mom-modal-stage {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  flex: 1;
}
.mom-modal-avatar {
  filter: drop-shadow(0 8px 18px rgba(2, 6, 23, 0.5));
}
.mom-modal-fish {
  filter: drop-shadow(0 10px 22px rgba(2, 6, 23, 0.55));
}
.mom-modal-emoji { font-size: 76px; }
.mom-modal-paper {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0 4px;
}
.mom-modal-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.mom-modal-head-row h3 {
  margin: 0;
  font-size: 19px;
  font-weight: 900;
  color: #0f172a;
}
.mom-modal-head-row small {
  font-size: 12.5px;
  color: #475569;
  font-weight: 600;
}
.mom-note-editor {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.mom-note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.mom-note-editor label {
  font-size: 11.5px;
  font-weight: 800;
  color: #334155;
}
.mom-note-count {
  font-size: 10.8px;
  font-weight: 800;
  color: #64748b;
  font-variant-numeric: tabular-nums;
}
.mom-note-count.near {
  color: #d97706;
}
.mom-note-row {
  display: flex;
  gap: 7px;
}
.mom-note-row input {
  flex: 1;
  min-width: 0;
  padding: 8px 11px;
  border-radius: 10px;
  border: 1.5px solid #cbd5e1 !important;
  background: #ffffff !important;
  color: #0f172a !important;
  font-size: 13px;
  font-weight: 600;
}
.mom-save-note {
  border: none;
  border-radius: 10px;
  padding: 0 14px;
  background: #0f172a;
  color: #ffffff;
  font: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
}
.mom-modal-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

@media (max-width: 900px) {
  .mom-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 600px) {
  .mom-root { height: auto; min-height: 0; }
  .mom-grid { grid-template-columns: 1fr; }
  .mom-filters {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    padding-bottom: 2px;
  }
  .mom-filters::-webkit-scrollbar { display: none; }
  .mom-filters > * { flex: 0 0 auto; min-height: 34px; }
  .mom-modal {
    max-height: calc(100dvh - 16px);
    overflow-y: auto;
    touch-action: pan-y;
  }
  .mom-modal-close {
    width: 36px;
    height: 36px;
  }
  .mom-modal-stage {
    gap: 10px;
    transform: scale(0.84);
    transform-origin: center center;
  }
  .mom-modal-art {
    height: 196px;
  }
  .mom-modal-art.has-live-img {
    height: 224px;
  }
  .mom-note-row {
    flex-wrap: wrap;
  }
  .mom-note-row input {
    font-size: 16px;
    min-width: 0;
    flex: 1 1 180px;
  }
}
@media (max-height: 500px) {
  .mom-root {
    height: auto;
    min-height: 0;
  }
  .mom-filters {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .mom-filters::-webkit-scrollbar { display: none; }
  .mom-filters > * { flex: 0 0 auto; }
  .mom-modal {
    max-height: calc(100dvh - 12px);
    overflow-y: auto;
    touch-action: pan-y;
  }
  .mom-modal-art,
  .mom-modal-art.has-live-img {
    height: 168px;
  }
  .mom-nav-btn {
    top: 84px;
  }
}
`;
