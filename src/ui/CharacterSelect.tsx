import { useCallback, useEffect, useMemo, useState } from 'react';
import { lookOf, type AvatarLook, type HairStyle } from '../art/avatar';
import { CHIBI_MODEL_BY_ID, type PlayableChibiId } from '../art/chibiSprites';
import { ALL_FISH_SPECIES } from '../game/config/fishingZones';
import { getCurrentSeason } from '../game/config/seasons';
import { ROD_BY_ID, fitsGender, type RodRarity } from '../game/config/shops';
import { getAnglerCareerRank } from '../game/logic/fishingFeatures';
import { resolveProfileChibiId } from '../game/logic/player';
import { fmt } from '../game/utils';
import {
  loadCharacters,
  selectCharacterInDb,
  useCharacters,
  type CharacterRecord,
} from '../services/characterApi';
import { ONLINE } from '../services/config';
import { useOnline } from '../services/online';
import { unlockAudio } from '../world/sfx';
import { HeroDoll, type DollView } from './HeroDoll';

function chibiIdOfRecord(rec: CharacterRecord): PlayableChibiId {
  return resolveProfileChibiId({
    gender: rec.gender === 'f' ? 'f' : 'm',
    hairStyle: rec.appearance?.hairStyle || rec.saveData?.profile?.hairStyle || 'short',
    chibiId: rec.appearance?.chibiId ?? rec.saveData?.profile?.chibiId,
  });
}

function lookOfRecord(rec: CharacterRecord): AvatarLook {
  const g = rec.gender === 'f' ? 'f' : 'm';
  const chibiId = chibiIdOfRecord(rec);
  const c = rec.cosmetics ?? rec.saveData?.cosmetics;
  const fit = (id: string | null | undefined) => (fitsGender(id, g) ? (id ?? null) : null);
  return lookOf({
    chibiId,
    gender: g,
    skin: rec.appearance?.skin ?? 1,
    hair: rec.appearance?.hair ?? 0,
    hairStyle: (rec.appearance?.hairStyle || 'short') as HairStyle,
    eyes: rec.appearance?.eyes ?? 0,
    eyeStyle: rec.appearance?.eyeStyle || 'sparkle',
    cloth: 0,
    armor: null,
    cosmetics: {
      hat: fit(c?.hat),
      top: fit(c?.top),
      bottom: fit(c?.bottom),
      shoes: fit(c?.shoes),
      neck: fit(c?.neck),
      ear: fit(c?.ear),
      face: fit(c?.face),
      back: fit(c?.back ?? null),
      wings: fit(c?.wings),
      pet: fit(c?.pet),
    },
  } as Parameters<typeof lookOf>[0]);
}

const SELECT_DIRS: readonly { dir: DollView; label: string }[] = [
  { dir: 'down', label: 'Trước' },
  { dir: 'side', label: 'Phải' },
  { dir: 'up', label: 'Sau' },
  { dir: 'left', label: 'Trái' },
];

const RARITY_BADGE_STYLE: Record<RodRarity, { bg: string; border: string; text: string }> = {
  N: { bg: '#f1ede4', border: '#c9bfa8', text: '#5c5344' },
  R: { bg: '#e6f4fe', border: '#7dc0f2', text: '#0b6399' },
  SR: { bg: '#f3e8ff', border: '#c496f8', text: '#6d28d9' },
  SSR: { bg: '#fef3c7', border: '#f0b429', text: '#92400e' },
  UR: { bg: '#ffe4e6', border: '#f472b6', text: '#be123c' },
  MYTHIC: { bg: 'linear-gradient(135deg, #fde68a, #fbcfe8, #bae6fd)', border: '#d97706', text: '#7c2d12' },
};

/* ==================== Crisp Inline Icons ==================== */

function IconArrowRight() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function IconLogOut() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" x2="9" y1="12" y2="12" />
    </svg>
  );
}

function IconRefresh() {
  return (
    <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}

function IconChevron({ left = false }: { left?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {left ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}
    </svg>
  );
}

export interface CharacterSelectProps {
  onEnterWorld: () => void;
  onCreateSlot: (slot: 1 | 2 | 3) => void;
  onEditCharacter?: (charId: string) => void;
  onLogout?: () => void;
}

export function CharacterSelect({
  onEnterWorld,
  onCreateSlot,
  onLogout,
}: CharacterSelectProps) {
  const { list, activeId, loading, saving, error } = useCharacters();
  const username = useOnline((s) => s.username);

  const [entering, setEntering] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [stageDir, setStageDir] = useState<DollView>('down');

  const permanentChar = useMemo(
    () => (activeId ? list.find((c) => c.id === activeId) : null) ?? list[0] ?? null,
    [list, activeId],
  );

  const selectedChibiId = useMemo(
    () => (permanentChar ? chibiIdOfRecord(permanentChar) : null),
    [permanentChar],
  );

  const selectedModel = selectedChibiId ? CHIBI_MODEL_BY_ID[selectedChibiId] : null;

  const selectedLook = useMemo(
    () => (permanentChar ? lookOfRecord(permanentChar) : null),
    [permanentChar],
  );

  const discoveredSpeciesCount = useMemo(
    () => (permanentChar ? Object.keys(permanentChar.saveData?.fishing?.best ?? {}).length : 0),
    [permanentChar],
  );

  const equippedRod = useMemo(
    () => (permanentChar ? ROD_BY_ID[permanentChar.rodId] ?? ROD_BY_ID.rod_bamboo : null),
    [permanentChar],
  );

  const rodUpgradeLv = useMemo(() => {
    if (!permanentChar) return 0;
    return Number(permanentChar.saveData?.rodUpgrades?.[permanentChar.rodId] ?? 0);
  }, [permanentChar]);

  const careerRank = useMemo(
    () => (permanentChar?.saveData ? getAnglerCareerRank(permanentChar.saveData) : null),
    [permanentChar],
  );

  const season = useMemo(() => getCurrentSeason(Date.now()), []);

  const rotateStage = useCallback((delta: number) => {
    setStageDir((cur) => {
      const idx = SELECT_DIRS.findIndex((d) => d.dir === cur);
      const next = (idx + delta + SELECT_DIRS.length) % SELECT_DIRS.length;
      return SELECT_DIRS[next].dir;
    });
  }, []);

  const handleEnter = useCallback(async () => {
    if (!permanentChar || entering || saving) return;
    unlockAudio();
    setEntering(true);
    try {
      const rec = await selectCharacterInDb(permanentChar.id);
      if (rec) onEnterWorld();
    } finally {
      setEntering(false);
    }
  }, [permanentChar, entering, saving, onEnterWorld]);

  useEffect(() => {
    if (!permanentChar || entering || saving || loading) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        rotateStage(-1);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        rotateStage(1);
        return;
      }
      if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const btn = target?.closest('button');
      if (btn && !btn.classList.contains('cs-cta-btn')) return;
      e.preventDefault();
      void handleEnter();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [permanentChar, entering, saving, loading, handleEnter, rotateStage]);

  const isEmptyState = !permanentChar || !selectedLook;

  const handleLogoutClick = async () => {
    if (!onLogout || loggingOut) return;
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const speciesPct =
    ALL_FISH_SPECIES.length > 0
      ? Math.min(100, Math.round((discoveredSpeciesCount / ALL_FISH_SPECIES.length) * 100))
      : 0;
  const shellsCount = Number(permanentChar?.saveData?.shells ?? 0);
  const rodRarityStyle = equippedRod ? RARITY_BADGE_STYLE[equippedRod.rarity] : RARITY_BADGE_STYLE.N;

  return (
    <div className="cs-root">
      <style>{CHARACTER_SELECT_CSS}</style>
      <div className="cs-scrim" aria-hidden="true" />

      {/* Cánh hoa anh đào bay nhẹ hài hòa với bức tranh nền Ghibli */}
      <div className="cs-petals" aria-hidden="true">
        <i className="cs-petal p1" />
        <i className="cs-petal p2" />
        <i className="cs-petal p3" />
        <i className="cs-petal p4" />
        <i className="cs-petal p5" />
        <i className="cs-petal p6" />
      </div>

      {/* ==================== SUNLIT GHIBLI TOP BAR ==================== */}
      <header className="cs-topbar">
        <div className="cs-brand">
          <span className="cs-brand-ico" aria-hidden="true">🎣</span>
          <span className="cs-brand-name">HỒ THANH BÌNH</span>
          <span className="cs-brand-sep" aria-hidden="true" />
          <span className="cs-brand-sub">Thiên Đường Câu Cá</span>
        </div>

        <div className="cs-topbar-right">
          <div className="cs-season-pill" title={`Mùa hiện tại: ${season.name}`}>
            <span aria-hidden="true">{season.emoji}</span>
            <span>{season.name}</span>
          </div>

          {ONLINE && username && (
            <div className="cs-account-pill db">
              <i className="cs-dot" />
              <span>@{username}</span>
            </div>
          )}

          {ONLINE && onLogout && (
            <button
              type="button"
              className="cs-logout-btn"
              disabled={loggingOut || entering}
              onClick={() => void handleLogoutClick()}
            >
              <IconLogOut />
              <span>{loggingOut ? 'Đang thoát…' : 'Đăng xuất'}</span>
            </button>
          )}
        </div>
      </header>

      {/* ==================== MAIN GHIBLI PIER STAGE + ANGLER PASSPORT ==================== */}
      <main className={`cs-main ${isEmptyState ? 'is-empty' : ''}`}>
        {isEmptyState ? (
          <section className="cs-stage-col">
            {loading && list.length === 0 ? (
              <div className="cs-passport cs-empty-card">
                <div className="cs-spinner" />
                <p className="cs-empty-desc">Đang mở sổ hồ sơ cần thủ…</p>
              </div>
            ) : (
              <div className="cs-passport cs-empty-card">
                <div className="cs-passport-ribbon" aria-hidden="true" />
                <div className="cs-empty-head">
                  <div className="cs-empty-title-wrap">
                    <span className="cs-welcome-eyebrow">✨ Hành Trình Mới</span>
                    <h2>Chào Mừng Đến Hồ Thanh Bình</h2>
                  </div>
                  <button
                    type="button"
                    className="cs-refresh-btn"
                    disabled={loading || saving}
                    onClick={() => void loadCharacters()}
                    title="Làm mới dữ liệu nhân vật"
                    aria-label="Làm mới dữ liệu nhân vật"
                  >
                    <IconRefresh />
                  </button>
                </div>

                {error && <div className="cs-err-banner">{error}</div>}

                <p className="cs-empty-desc">
                  Tạo nhân vật cần thủ của riêng bạn để bắt đầu khám phá 6 thế giới câu cá và hơn 200 loài thủy sinh.
                </p>

                <button
                  type="button"
                  className="cs-cta-btn"
                  disabled={loading || saving || entering}
                  onClick={() => {
                    unlockAudio();
                    onCreateSlot(1);
                  }}
                >
                  <IconPlus />
                  <span>Tạo Nhân Vật Ngay</span>
                </button>
              </div>
            )}
          </section>
        ) : (
          <>
            {/* TRÁI: NHÂN VẬT ĐỨNG TỰ NHIÊN TRÊN CẦU GỖ NẮNG SỚM */}
            <section className="cs-stage-col">
              <div className="cs-showcase">
                <div className="cs-doll-stage">
                  <div className="cs-sun-halo" aria-hidden="true" />
                  <div className="cs-doll-holder">
                    <HeroDoll
                      look={selectedLook}
                      chibiId={selectedChibiId ?? undefined}
                      held={permanentChar.rodId || 'rod_bamboo'}
                      wings={permanentChar.cosmetics?.wings ?? null}
                      pet={permanentChar.cosmetics?.pet ?? null}
                      scale={5.3}
                      dir={stageDir}
                      onDirChange={setStageDir}
                      showControls={false}
                    />
                  </div>
                  <div className="cs-ground-shadow" aria-hidden="true" />
                </div>

                <div className="cs-dir-strip" role="group" aria-label="Xoay góc nhìn nhân vật">
                  <button
                    type="button"
                    className="cs-dir-arrow"
                    onClick={() => rotateStage(-1)}
                    aria-label="Xoay trái"
                    title="Xoay trái (←)"
                  >
                    <IconChevron left />
                  </button>
                  {SELECT_DIRS.map(({ dir, label }) => (
                    <button
                      key={dir}
                      type="button"
                      className={`cs-dir-btn ${stageDir === dir ? 'on' : ''}`}
                      onClick={() => setStageDir(dir)}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="cs-dir-arrow"
                    onClick={() => rotateStage(1)}
                    aria-label="Xoay phải"
                    title="Xoay phải (→)"
                  >
                    <IconChevron />
                  </button>
                </div>
              </div>
            </section>

            {/* PHẢI: HỒ SƠ CẦN THỦ PHONG CÁCH KEM SÁNG GHIBLI — KHÔNG TRÙNG LẶP */}
            <aside className="cs-roster-col">
              <div className="cs-passport">
                <div className="cs-passport-ribbon" aria-hidden="true" />

                {/* Dòng trên: Danh hiệu sự nghiệp + Làm mới */}
                <div className="cs-pass-top">
                  <span className="cs-rank-pill">
                    <span aria-hidden="true">{careerRank?.current.emoji ?? '🎣'}</span>
                    <span>{careerRank?.current.name ?? 'Cần Thủ Hồ Thanh Bình'}</span>
                  </span>

                  <button
                    type="button"
                    className="cs-refresh-btn"
                    disabled={loading || saving}
                    onClick={() => void loadCharacters()}
                    title="Làm mới hồ sơ nhân vật"
                    aria-label="Làm mới hồ sơ nhân vật"
                  >
                    <IconRefresh />
                  </button>
                </div>

                {error && <div className="cs-err-banner">{error}</div>}

                {/* Định danh duy nhất: Tên + Mẫu nhân vật (không hiện Level nhân vật) */}
                <div className="cs-identity-block">
                  <div className="cs-name-row">
                    <h1>{permanentChar.name}</h1>
                  </div>
                  {selectedModel && <p className="cs-model-sub">{selectedModel.name}</p>}
                </div>

                {/* Lưới 4 chỉ số nổi bật, đọc lướt tức thì */}
                <div className="cs-stats-grid" aria-label="Thông số cần thủ">
                  <div className="cs-stat-tile is-gold" title="Vàng hiện có">
                    <span className="cs-tile-label">🪙 Vàng</span>
                    <strong className="cs-tile-val">{fmt(permanentChar.gold)}</strong>
                    {permanentChar.gems > 0 && (
                      <small className="cs-tile-extra">💎 {fmt(permanentChar.gems)}</small>
                    )}
                  </div>

                  <div className="cs-stat-tile is-fish" title="Tổng số cá đã câu được">
                    <span className="cs-tile-label">🎣 Đã Câu</span>
                    <strong className="cs-tile-val">{fmt(permanentChar.fishCount)} cá</strong>
                  </div>

                  <div className="cs-stat-tile is-dex" title="Số loài cá đã mở khóa trong Bách Khoa">
                    <span className="cs-tile-label">📖 Bách Khoa</span>
                    <strong className="cs-tile-val">
                      {discoveredSpeciesCount}/{ALL_FISH_SPECIES.length}
                    </strong>
                    <span className="cs-mini-bar" aria-hidden="true">
                      <i style={{ width: `${speciesPct}%` }} />
                    </span>
                  </div>

                  {permanentChar.biggestCm > 0 ? (
                    <div className="cs-stat-tile is-record" title="Kỷ lục chiều dài cá lớn nhất">
                      <span className="cs-tile-label">🏆 Kỷ Lục</span>
                      <strong className="cs-tile-val">{fmt(permanentChar.biggestCm)} cm</strong>
                    </div>
                  ) : (
                    <div className="cs-stat-tile is-shell" title="Sò Biển sự kiện đang có">
                      <span className="cs-tile-label">🐚 Sò Biển</span>
                      <strong className="cs-tile-val">{fmt(shellsCount)}</strong>
                    </div>
                  )}
                </div>

                {/* Cần câu đang trang bị + cấp cường hóa + phẩm chất */}
                {equippedRod && (
                  <div className="cs-rod-card" title={`Cần câu đang trang bị: ${equippedRod.name}`}>
                    <div className="cs-rod-ico" aria-hidden="true">
                      {equippedRod.emoji || '🎣'}
                    </div>
                    <div className="cs-rod-copy">
                      <small>Cần câu đang cầm</small>
                      <strong>
                        {equippedRod.name}
                        {rodUpgradeLv > 0 && <em className="cs-rod-plus"> +{rodUpgradeLv}</em>}
                      </strong>
                    </div>
                    <span
                      className="cs-rarity-pill"
                      style={{
                        background: rodRarityStyle.bg,
                        borderColor: rodRarityStyle.border,
                        color: rodRarityStyle.text,
                      }}
                    >
                      {equippedRod.rarity}
                    </span>
                  </div>
                )}

                {/* Nút Vào Chơi nổi bật phong cách biển nắng */}
                <button
                  type="button"
                  className="cs-cta-btn"
                  disabled={entering || saving || loading}
                  onClick={() => void handleEnter()}
                >
                  {entering ? (
                    <>
                      <span className="cs-btn-spin" />
                      <span>Đang lên thuyền…</span>
                    </>
                  ) : (
                    <>
                      <span>Vào Chơi Ngay</span>
                      <kbd className="cs-enter-kbd">Enter</kbd>
                      <IconArrowRight />
                    </>
                  )}
                </button>
              </div>
            </aside>
          </>
        )}
      </main>
    </div>
  );
}

const CHARACTER_SELECT_CSS = `
.cs-root {
  position: fixed;
  inset: 0;
  height: 100dvh;
  z-index: 40;
  display: flex;
  flex-direction: column;
  background-image: url('./assets/bg-charselect.jpg');
  background-size: cover;
  background-position: center 48%;
  background-repeat: no-repeat;
  color: #3a2415;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  overflow-x: hidden;
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
}

/* Màn sáng nhẹ giữ trọn sắc tranh Ghibli, chỉ nhấn dịu ở rìa */
.cs-scrim {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 80% 55% at 32% 46%, rgba(255, 250, 232, 0.14) 0%, transparent 66%),
    linear-gradient(180deg, rgba(16, 46, 74, 0.22) 0%, rgba(16, 46, 74, 0.02) 26%, rgba(16, 46, 74, 0.04) 76%, rgba(12, 34, 54, 0.30) 100%);
}

/* Cánh hoa đào trôi nhẹ đồng điệu với tranh nền */
.cs-petals {
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 2;
}
.cs-petal {
  position: absolute;
  top: -24px;
  width: 11px;
  height: 7px;
  border-radius: 80% 10% 80% 10%;
  background: linear-gradient(135deg, rgba(255, 228, 238, 0.92), rgba(244, 154, 185, 0.78));
  box-shadow: 0 2px 6px rgba(190, 60, 105, 0.18);
  opacity: 0;
  animation: csPetalDrift var(--dur, 13s) linear var(--del, 0s) infinite;
}
.cs-petal.p1 { left: 10%; --dur: 14s; --del: -2s; --dx: 90px; }
.cs-petal.p2 { left: 26%; --dur: 17s; --del: -7s; --dx: 120px; width: 9px; height: 6px; }
.cs-petal.p3 { left: 45%; --dur: 15s; --del: -4s; --dx: 70px; }
.cs-petal.p4 { left: 62%; --dur: 19s; --del: -11s; --dx: 110px; width: 10px; height: 6.5px; }
.cs-petal.p5 { left: 78%; --dur: 16s; --del: -6s; --dx: 85px; }
.cs-petal.p6 { left: 90%; --dur: 13.5s; --del: -9s; --dx: 60px; width: 8px; height: 5.5px; }

@keyframes csPetalDrift {
  0% { transform: translate3d(0, -10px, 0) rotate(0deg); opacity: 0; }
  12% { opacity: 0.78; }
  85% { opacity: 0.65; }
  100% { transform: translate3d(var(--dx, 90px), 104dvh, 0) rotate(320deg); opacity: 0; }
}

/* ==================== TOP BAR KEM ẤM GHIBLI ==================== */
.cs-topbar {
  position: relative;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding:
    calc(16px + env(safe-area-inset-top))
    calc(clamp(16px, 3.8vw, 44px) + env(safe-area-inset-right))
    8px
    calc(clamp(16px, 3.8vw, 44px) + env(safe-area-inset-left));
}

.cs-brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 7px 16px 7px 12px;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.94) 0%, rgba(248, 239, 220, 0.88) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1.5px solid rgba(212, 166, 100, 0.85);
  box-shadow:
    0 8px 22px rgba(24, 46, 68, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.92);
  white-space: nowrap;
}
.cs-brand-ico {
  font-size: 16px;
  line-height: 1;
}
.cs-brand-name {
  font-family: var(--font-display, var(--font-ui, 'Be Vietnam Pro', sans-serif));
  font-size: 13.5px;
  font-weight: 900;
  letter-spacing: 0.07em;
  color: #3a2415;
}
.cs-brand-sep {
  width: 1px;
  height: 14px;
  background: rgba(180, 132, 68, 0.42);
}
.cs-brand-sub {
  font-size: 11.8px;
  font-weight: 700;
  color: #8c5a22;
}

.cs-topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
}

.cs-season-pill,
.cs-account-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 35px;
  padding: 0 13px;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.92) 0%, rgba(247, 238, 220, 0.86) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1.5px solid rgba(212, 166, 100, 0.72);
  box-shadow:
    0 6px 18px rgba(24, 46, 68, 0.16),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  font-size: 12.2px;
  font-weight: 800;
  color: #3f2818;
  white-space: nowrap;
}
.cs-account-pill {
  max-width: 200px;
  min-width: 0;
}
.cs-account-pill span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.cs-account-pill .cs-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.cs-account-pill.db .cs-dot {
  background: #10b981;
  box-shadow: 0 0 0 2.5px rgba(16, 185, 129, 0.24);
}
.cs-account-pill.local .cs-dot {
  background: #0284c7;
  box-shadow: 0 0 0 2.5px rgba(2, 132, 199, 0.24);
}

.cs-logout-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 35px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1.5px solid rgba(225, 104, 118, 0.56);
  background: linear-gradient(180deg, rgba(255, 245, 246, 0.92) 0%, rgba(254, 229, 232, 0.88) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: #9f1239;
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(24, 46, 68, 0.14);
  transition: transform 0.14s ease, background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.cs-logout-btn:hover:not(:disabled) {
  background: #e11d48;
  border-color: #be123c;
  color: #ffffff;
  transform: translateY(-1px);
}

/* ==================== BỐ CỤC CHÍNH 2 CỘT THOÁNG SÁNG ==================== */
.cs-main {
  position: relative;
  z-index: 4;
  flex: 1;
  width: 100%;
  max-width: 1160px;
  margin: 0 auto;
  padding:
    4px
    calc(clamp(16px, 3.8vw, 44px) + env(safe-area-inset-right))
    calc(26px + env(safe-area-inset-bottom))
    calc(clamp(16px, 3.8vw, 44px) + env(safe-area-inset-left));
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(330px, 404px);
  gap: clamp(20px, 4vw, 54px);
  align-items: center;
  box-sizing: border-box;
}
.cs-main.is-empty {
  grid-template-columns: 1fr;
  justify-items: center;
}

/* ==================== TRÁI: SÂN KHẤU CẦU GỖ TỰ NHIÊN ==================== */
.cs-stage-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
  width: 100%;
}

.cs-showcase {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  transform: translateY(-22px);
}

.cs-doll-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  overflow: visible;
}

.cs-sun-halo {
  position: absolute;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  width: 260px;
  height: 220px;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at 50% 62%,
    rgba(255, 250, 224, 0.56) 0%,
    rgba(254, 224, 152, 0.24) 44%,
    transparent 74%
  );
  filter: blur(12px);
  pointer-events: none;
  z-index: 1;
}

.cs-doll-holder {
  position: relative;
  z-index: 3;
  margin-bottom: -10px;
  filter: drop-shadow(0 12px 16px rgba(28, 36, 46, 0.30));
  animation: csGentleFloat 3.6s ease-in-out infinite;
}

@keyframes csGentleFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}

/* Đổ bóng tiếp xúc tự nhiên trên mặt ván gỗ — không dùng đĩa nâu cứng */
.cs-ground-shadow {
  position: relative;
  z-index: 2;
  width: 156px;
  height: 24px;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at center,
    rgba(26, 22, 16, 0.44) 0%,
    rgba(32, 26, 18, 0.20) 52%,
    transparent 76%
  );
  filter: blur(2.5px);
  pointer-events: none;
}

/* Thanh xoay góc nhìn kem ấm gọn gàng */
.cs-dir-strip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 5px;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.90) 0%, rgba(246, 237, 218, 0.85) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1.5px solid rgba(212, 166, 100, 0.78);
  box-shadow:
    0 10px 24px rgba(24, 46, 68, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.92);
}

.cs-dir-arrow {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: #7c5228;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.cs-dir-arrow:hover {
  background: rgba(212, 166, 100, 0.22);
  color: #3a2415;
}

.cs-dir-btn {
  border: none;
  border-radius: 999px;
  padding: 5px 12px;
  background: transparent;
  color: #6b4e35;
  font: inherit;
  font-size: 11.8px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
}
.cs-dir-btn:hover:not(.on) {
  color: #3a2415;
  background: rgba(212, 166, 100, 0.18);
}
.cs-dir-btn.on {
  background: linear-gradient(135deg, #0ea5a4 0%, #0284c7 100%);
  color: #ffffff;
  box-shadow: 0 3px 10px rgba(2, 132, 199, 0.30);
}

/* ==================== PHẢI: THẺ HỒ SƠ CẦN THỦ GHIBLI ==================== */
.cs-roster-col {
  width: 100%;
  max-width: 404px;
  justify-self: end;
}

.cs-passport {
  position: relative;
  overflow: hidden;
  padding: 22px 22px 18px;
  border-radius: 26px;
  background: linear-gradient(180deg, rgba(255, 253, 247, 0.95) 0%, rgba(248, 240, 223, 0.92) 100%);
  backdrop-filter: blur(22px) saturate(140%);
  -webkit-backdrop-filter: blur(22px) saturate(140%);
  border: 1.5px solid rgba(212, 166, 100, 0.92);
  box-shadow:
    0 24px 56px rgba(14, 38, 62, 0.28),
    0 4px 12px rgba(92, 58, 22, 0.10),
    inset 0 1.5px 0 rgba(255, 255, 255, 0.96);
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-sizing: border-box;
}

.cs-passport-ribbon {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
  background: linear-gradient(90deg, #f59e0b 0%, #fbbf24 34%, #14b8a6 70%, #0284c7 100%);
}

.cs-pass-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cs-rank-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(254, 243, 199, 0.95), rgba(253, 230, 138, 0.72));
  border: 1px solid rgba(217, 152, 46, 0.56);
  color: #78350f;
  font-size: 11.4px;
  font-weight: 800;
  letter-spacing: 0.01em;
}

.cs-refresh-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1.5px solid rgba(201, 162, 106, 0.52);
  background: rgba(255, 255, 255, 0.76);
  color: #7c5228;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.2s ease, background 0.15s ease, color 0.15s ease;
}
.cs-refresh-btn:hover:not(:disabled) {
  background: #ffffff;
  color: #0284c7;
  border-color: rgba(2, 132, 199, 0.45);
  transform: rotate(30deg);
}

.cs-err-banner {
  padding: 9px 12px;
  border-radius: 12px;
  background: rgba(254, 226, 226, 0.92);
  border: 1px solid rgba(239, 68, 68, 0.45);
  color: #991b1b;
  font-size: 12px;
  font-weight: 700;
}

/* Định danh nhân vật gọn gàng, duy nhất */
.cs-identity-block {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.cs-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.cs-name-row h1 {
  margin: 0;
  font-family: var(--font-display, var(--font-ui, 'Be Vietnam Pro', sans-serif));
  font-size: 25px;
  font-weight: 900;
  color: #2f1d10;
  letter-spacing: -0.02em;
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cs-lv-pill {
  padding: 4px 11px;
  border-radius: 999px;
  background: linear-gradient(135deg, #0ea5a4, #0284c7);
  color: #ffffff;
  font-size: 12px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(2, 132, 199, 0.25);
}
.cs-model-sub {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: #0e7490;
}

/* Lưới 4 chỉ số nổi bật 2×2 */
.cs-stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}
.cs-stat-tile {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  border-radius: 15px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(212, 174, 118, 0.46);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
  min-width: 0;
}
.cs-stat-tile.is-gold {
  background: linear-gradient(145deg, rgba(255, 251, 235, 0.92), rgba(254, 243, 199, 0.56));
  border-color: rgba(226, 174, 72, 0.55);
}
.cs-stat-tile.is-fish {
  background: linear-gradient(145deg, rgba(240, 253, 250, 0.92), rgba(204, 251, 241, 0.45));
  border-color: rgba(45, 185, 168, 0.36);
}
.cs-stat-tile.is-dex {
  background: linear-gradient(145deg, rgba(240, 249, 255, 0.92), rgba(224, 242, 254, 0.52));
  border-color: rgba(56, 165, 224, 0.36);
}
.cs-stat-tile.is-record,
.cs-stat-tile.is-shell {
  background: linear-gradient(145deg, rgba(255, 247, 237, 0.92), rgba(254, 235, 212, 0.50));
  border-color: rgba(225, 152, 84, 0.40);
}

.cs-tile-label {
  font-size: 10.8px;
  font-weight: 800;
  color: #7c5c3e;
  letter-spacing: 0.01em;
}
.cs-tile-val {
  font-size: 16px;
  font-weight: 900;
  color: #2f1d10;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cs-stat-tile.is-gold .cs-tile-val { color: #8c4d08; }
.cs-stat-tile.is-fish .cs-tile-val { color: #0f766e; }
.cs-stat-tile.is-dex .cs-tile-val { color: #0369a1; }
.cs-stat-tile.is-record .cs-tile-val { color: #9a3412; }

.cs-tile-extra {
  font-size: 10.6px;
  font-weight: 800;
  color: #0284c7;
  font-variant-numeric: tabular-nums;
}

.cs-mini-bar {
  margin-top: 2px;
  width: 100%;
  height: 4.5px;
  border-radius: 999px;
  background: rgba(14, 116, 144, 0.14);
  overflow: hidden;
}
.cs-mini-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #0ea5e9, #14b8a6);
}

/* Thanh hiển thị cần câu đang trang bị */
.cs-rod-card {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 12px;
  border-radius: 15px;
  background: linear-gradient(135deg, rgba(255, 250, 238, 0.94), rgba(244, 232, 208, 0.80));
  border: 1px solid rgba(206, 162, 98, 0.56);
}
.cs-rod-ico {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(212, 166, 100, 0.52);
  display: grid;
  place-items: center;
  font-size: 19px;
  flex-shrink: 0;
  box-shadow: 0 3px 8px rgba(92, 58, 22, 0.10);
}
.cs-rod-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.cs-rod-copy small {
  font-size: 10.4px;
  font-weight: 700;
  color: #8a6948;
}
.cs-rod-copy strong {
  font-size: 13.4px;
  font-weight: 800;
  color: #342012;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cs-rod-plus {
  font-style: normal;
  color: #d97706;
  font-weight: 900;
}
.cs-rarity-pill {
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.04em;
  flex-shrink: 0;
}

/* Nút Vào Chơi nổi bật, chạm thích tay */
.cs-cta-btn {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: 50px;
  border-radius: 15px;
  border: 1.5px solid #0d8d8c;
  background: linear-gradient(135deg, #14b8a6 0%, #0284c7 100%);
  color: #ffffff;
  font: inherit;
  font-size: 15.5px;
  font-weight: 900;
  letter-spacing: 0.01em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  cursor: pointer;
  box-shadow:
    0 12px 26px rgba(14, 132, 166, 0.34),
    0 3px 0 #075985,
    inset 0 1.5px 0 rgba(255, 255, 255, 0.44);
  transition: transform 0.14s ease, filter 0.15s ease, box-shadow 0.15s ease;
}
.cs-cta-btn::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(110deg, transparent 28%, rgba(255, 255, 255, 0.28) 50%, transparent 72%);
  transform: translateX(-115%);
  transition: transform 0.6s ease;
  pointer-events: none;
}
.cs-cta-btn:hover:not(:disabled)::after {
  transform: translateX(115%);
}
.cs-cta-btn:hover:not(:disabled) {
  filter: brightness(1.06);
  transform: translateY(-1.5px);
  box-shadow:
    0 15px 30px rgba(14, 132, 166, 0.40),
    0 4px 0 #075985,
    inset 0 1.5px 0 rgba(255, 255, 255, 0.5);
}
.cs-cta-btn:active:not(:disabled) {
  transform: translateY(1.5px);
  box-shadow:
    0 6px 14px rgba(14, 132, 166, 0.28),
    0 1px 0 #075985;
}
.cs-cta-btn:disabled {
  opacity: 0.52;
  cursor: not-allowed;
  filter: saturate(0.5);
}

.cs-enter-kbd {
  font: inherit;
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 7px;
  background: rgba(4, 34, 52, 0.24);
  border: 1px solid rgba(255, 255, 255, 0.38);
  color: #f0f9ff;
}
@media (pointer: coarse) {
  .cs-enter-kbd { display: none; }
}

.cs-foot-note {
  margin: -3px 0 0;
  font-size: 11.2px;
  font-weight: 600;
  color: #846648;
  text-align: center;
  line-height: 1.4;
}

.cs-btn-spin,
.cs-spinner {
  border-radius: 50%;
  animation: csSpin 0.8s linear infinite;
}
.cs-btn-spin {
  width: 16px;
  height: 16px;
  border: 2.2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
}
.cs-spinner {
  width: 34px;
  height: 34px;
  border: 3px solid rgba(2, 132, 199, 0.22);
  border-top-color: #0284c7;
}
@keyframes csSpin {
  to { transform: rotate(360deg); }
}

/* Trạng thái trống (chưa tạo nhân vật) */
.cs-empty-card {
  width: 100%;
  max-width: 430px;
  align-items: stretch;
  text-align: left;
  padding: 26px 24px 22px;
}
.cs-empty-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.cs-empty-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cs-welcome-eyebrow {
  font-size: 11.5px;
  font-weight: 800;
  color: #0e7490;
}
.cs-empty-card h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 900;
  color: #2f1d10;
  line-height: 1.2;
}
.cs-empty-desc {
  margin: 0;
  font-size: 13.2px;
  font-weight: 600;
  color: #6b4e35;
  line-height: 1.52;
}

/* ==================== RESPONSIVE ==================== */
@media (max-width: 880px) {
  .cs-main {
    grid-template-columns: 1fr;
    max-width: 450px;
    gap: 16px;
  }
  .cs-showcase {
    transform: none;
  }
  .cs-roster-col {
    max-width: none;
    justify-self: stretch;
  }
}

@media (max-width: 560px) {
  .cs-topbar {
    padding:
      calc(10px + env(safe-area-inset-top))
      calc(12px + env(safe-area-inset-right))
      6px
      calc(12px + env(safe-area-inset-left));
  }
  .cs-brand-sep,
  .cs-brand-sub,
  .cs-season-pill {
    display: none;
  }
  .cs-brand {
    padding: 6px 12px;
  }
  .cs-brand-name {
    font-size: 12.2px;
  }
  .cs-account-pill {
    height: 33px;
    max-width: 144px;
    padding: 0 10px;
    font-size: 11.5px;
  }
  .cs-logout-btn {
    height: 33px;
    padding: 0 10px;
    font-size: 11.5px;
  }
  .cs-main {
    padding:
      4px
      calc(12px + env(safe-area-inset-right))
      calc(22px + env(safe-area-inset-bottom))
      calc(12px + env(safe-area-inset-left));
    gap: 12px;
  }
  .cs-doll-holder {
    transform: scale(0.84);
    transform-origin: center bottom;
    margin-top: -24px;
    margin-bottom: -16px;
  }
  .cs-dir-btn {
    padding: 5px 10px;
    font-size: 11.2px;
  }
  .cs-passport {
    padding: 18px 16px 15px;
    border-radius: 22px;
    gap: 12px;
  }
  .cs-name-row h1 {
    font-size: 21px;
  }
  .cs-tile-val {
    font-size: 14.5px;
  }
}

@media (max-height: 500px) and (min-width: 600px) {
  .cs-topbar {
    padding:
      calc(6px + env(safe-area-inset-top))
      calc(16px + env(safe-area-inset-right))
      4px
      calc(16px + env(safe-area-inset-left));
  }
  .cs-main {
    grid-template-columns: minmax(0, 1fr) minmax(300px, 370px);
    max-width: 860px;
    gap: 16px;
    padding:
      2px
      calc(16px + env(safe-area-inset-right))
      calc(12px + env(safe-area-inset-bottom))
      calc(16px + env(safe-area-inset-left));
  }
  .cs-showcase {
    transform: none;
    gap: 8px;
  }
  .cs-doll-holder {
    transform: scale(0.74);
    transform-origin: center bottom;
    margin-top: -36px;
  }
  .cs-passport {
    padding: 14px 16px 12px;
    gap: 9px;
  }
  .cs-cta-btn {
    height: 42px;
    font-size: 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cs-petal,
  .cs-doll-holder {
    animation: none !important;
  }
  .cs-petal {
    display: none;
  }
}
`;
