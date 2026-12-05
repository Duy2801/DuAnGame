import { useCallback, useEffect, useMemo, useState } from 'react';
import { lookOf, type AvatarLook, type HairStyle } from '../art/avatar';
import { CHIBI_MODEL_BY_ID, type PlayableChibiId } from '../art/chibiSprites';
import { ALL_FISH_SPECIES } from '../game/config/fishingZones';
import { ROD_BY_ID, fitsGender } from '../game/config/shops';
import { resolveProfileChibiId } from '../game/logic/player';
import { fmt } from '../game/utils';
import {
  MAX_CHAR_SLOTS,
  loadCharacters,
  selectCharacterInDb,
  useCharacters,
  type CharacterRecord,
} from '../services/characterApi';
import { ONLINE } from '../services/config';
import { useOnline } from '../services/online';
import { unlockAudio } from '../world/sfx';
import { AvatarView } from './AvatarView';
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
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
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
  const { list, activeId, loading, saving, source, error } = useCharacters();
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
      if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      const btn = target?.closest('button');
      if (btn && !btn.classList.contains('cs-cta-btn')) return;
      e.preventDefault();
      void handleEnter();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [permanentChar, entering, saving, loading, handleEnter]);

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

  return (
    <div className="cs-root">
      <style>{CHARACTER_SELECT_CSS}</style>
      <div className="cs-scrim" aria-hidden="true" />

      {/* ==================== MINIMAL TOP BAR ==================== */}
      <header className="cs-topbar">
        <div className="cs-brand">HỒ THANH BÌNH</div>

        <div className="cs-topbar-right">
          <div
            className={`cs-account-pill ${source === 'db' ? 'db' : 'local'}`}
            title={source === 'db' ? 'Đã đồng bộ máy chủ' : 'Lưu cục bộ trên trình duyệt'}
          >
            <i className="cs-dot" />
            <span>{ONLINE && username ? `@${username}` : source === 'db' ? 'Online' : 'Cục bộ'}</span>
          </div>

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

      {/* ==================== CLEAN 2-COLUMN LAYOUT (SINGLE CENTERED CTA WHEN EMPTY) ==================== */}
      <main className={`cs-main ${isEmptyState ? 'is-empty' : ''}`}>
        {isEmptyState ? (
          <section className="cs-stage-col">
            {loading && list.length === 0 ? (
              <div className="cs-empty-card">
                <div className="cs-spinner" />
                <p>Đang tải hồ sơ nhân vật…</p>
              </div>
            ) : (
              <div className="cs-empty-card">
                <div className="cs-empty-head">
                  <h2>
                    Chưa có nhân vật <span className="cs-count">(0/{MAX_CHAR_SLOTS})</span>
                  </h2>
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
                <p>Tạo nhân vật cố định đầu tiên để bắt đầu câu cá tại Hồ Thanh Bình.</p>
                <p className="cs-lock-note">
                  🔒 Mỗi tài khoản tạo 1 nhân vật cố định (sau khi tạo vẫn thay đổi trang phục tự do trong Tủ Đồ).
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
                  <span>Tạo Nhân Vật Cố Định</span>
                </button>
              </div>
            )}
          </section>
        ) : (
          <>
            {/* LEFT / CENTER: CLEAN CHARACTER STAGE */}
            <section className="cs-stage-col">
              <div className="cs-showcase">
                <div className="cs-doll-stage">
                  <div className="cs-pedestal-glow" aria-hidden="true" />
                  <div className="cs-doll-holder">
                    <HeroDoll
                      look={selectedLook}
                      chibiId={selectedChibiId ?? undefined}
                      held={permanentChar.rodId || 'rod_bamboo'}
                      wings={permanentChar.cosmetics?.wings ?? null}
                      pet={permanentChar.cosmetics?.pet ?? null}
                      scale={4.9}
                      dir={stageDir}
                      onDirChange={setStageDir}
                      showControls={false}
                    />
                  </div>
                  <div className="cs-pier-pedestal" aria-hidden="true">
                    <div className="cs-pier-inner" />
                  </div>
                </div>

                <div className="cs-dir-strip" role="group" aria-label="Xoay góc nhìn nhân vật">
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
                </div>

                <div className="cs-identity-pill">
                  <strong className="cs-id-name">{permanentChar.name}</strong>
                  <span className="cs-id-sep" aria-hidden="true">·</span>
                  <span className="cs-id-lv">Lv.{permanentChar.level}</span>
                  {selectedModel && (
                    <>
                      <span className="cs-id-sep" aria-hidden="true">·</span>
                      <span className="cs-id-model">{selectedModel.name}</span>
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* RIGHT: PERMANENT CHARACTER FROSTED GLASS CARD */}
            <aside className="cs-roster-col">
              <div className="cs-roster-card">
                <div className="cs-roster-head">
                  <h2>
                    Nhân vật của bạn <span className="cs-count">({Math.min(list.length, MAX_CHAR_SLOTS)}/{MAX_CHAR_SLOTS})</span>
                  </h2>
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

                <div className="cs-perm-card">
                  <div className="cs-perm-top">
                    <span className="cs-lock-badge">🔒 Nhân vật cố định</span>
                    {selectedModel && <span className="cs-model-chip">{selectedModel.name}</span>}
                  </div>
                  <div className="cs-slot-row">
                    <div className="cs-slot-avatar">
                      <AvatarView
                        chibiId={selectedChibiId ?? undefined}
                        look={selectedLook}
                        head
                        scale={2.5}
                        animate={false}
                      />
                    </div>
                    <div className="cs-slot-meta">
                      <strong>{permanentChar.name}</strong>
                      <span>
                        Lv.{permanentChar.level} · 🎣 {fmt(permanentChar.fishCount)} cá đã câu
                      </span>
                    </div>
                  </div>
                  <div className="cs-stat-chips" aria-label="Thông số nhân vật">
                    <span className="cs-stat-chip is-gold" title="Số Vàng hiện có">
                      🪙 {fmt(permanentChar.gold)}
                    </span>
                    <span className="cs-stat-chip is-species" title="Số loài cá đã khám phá trong Cẩm Nang">
                      🐟 {discoveredSpeciesCount}/{ALL_FISH_SPECIES.length}
                    </span>
                    {equippedRod && (
                      <span className="cs-stat-chip is-rod" title={`Cần câu đang trang bị: ${equippedRod.name}`}>
                        🎣 {equippedRod.name}
                      </span>
                    )}
                  </div>
                </div>

                <p className="cs-wardrobe-hint">
                  Nhân vật gốc của bạn luôn được giữ nguyên — thoải mái câu cá kiếm tiền mua &amp; phối hàng trăm trang phục trong Tủ Đồ!
                </p>

                <button
                  type="button"
                  className="cs-cta-btn"
                  disabled={entering || saving || loading}
                  onClick={() => void handleEnter()}
                >
                  {entering ? (
                    <>
                      <span className="cs-btn-spin" />
                      <span>Đang vào…</span>
                    </>
                  ) : (
                    <>
                      <span>Vào Chơi</span>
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
  background-position: center;
  background-repeat: no-repeat;
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  overflow-x: hidden;
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
}
.cs-scrim {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(6, 18, 32, 0.36) 0%, rgba(6, 18, 32, 0.08) 32%, rgba(6, 18, 32, 0.24) 76%, rgba(5, 14, 26, 0.56) 100%),
    linear-gradient(90deg, rgba(6, 18, 32, 0.1) 0%, rgba(6, 18, 32, 0.08) 54%, rgba(6, 18, 32, 0.44) 100%);
}

/* ---- Minimal Top Bar ---- */
.cs-topbar {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding:
    calc(14px + env(safe-area-inset-top))
    calc(clamp(14px, 3.5vw, 40px) + env(safe-area-inset-right))
    10px
    calc(clamp(14px, 3.5vw, 40px) + env(safe-area-inset-left));
}
.cs-brand {
  padding: 8px 16px;
  border-radius: 999px;
  background: rgba(10, 22, 38, 0.62);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.18);
  font-size: 13.5px;
  font-weight: 900;
  letter-spacing: 0.09em;
  color: #ffffff;
  white-space: nowrap;
  box-shadow: 0 8px 24px rgba(2, 10, 22, 0.22);
}
.cs-topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
}
.cs-account-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  max-width: 210px;
  padding: 0 13px;
  border-radius: 999px;
  background: rgba(10, 22, 38, 0.64);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-size: 12.5px;
  font-weight: 700;
  color: #f1f5f9;
  min-width: 0;
}
.cs-account-pill span {
  white-space: nowrap;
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
  background: #34d399;
  box-shadow: 0 0 8px #34d399;
}
.cs-account-pill.local .cs-dot {
  background: #38bdf8;
  box-shadow: 0 0 8px #38bdf8;
}
.cs-logout-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid rgba(251, 113, 133, 0.38);
  background: rgba(24, 12, 22, 0.64);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: #fecdd3;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.cs-logout-btn:hover:not(:disabled) {
  background: rgba(244, 63, 94, 0.34);
  color: #ffffff;
}

/* ---- Clean 2-Column Content ---- */
.cs-main {
  position: relative;
  z-index: 4;
  flex: 1;
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding:
    8px
    calc(clamp(14px, 3.5vw, 40px) + env(safe-area-inset-right))
    calc(28px + env(safe-area-inset-bottom))
    calc(clamp(14px, 3.5vw, 40px) + env(safe-area-inset-left));
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 390px);
  gap: clamp(24px, 4vw, 56px);
  align-items: center;
  box-sizing: border-box;
}
.cs-main.is-empty {
  grid-template-columns: 1fr;
  justify-items: center;
}

/* ---- Left / Center Character Stage ---- */
.cs-stage-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
  width: 100%;
}
.cs-empty-card {
  width: 100%;
  max-width: 420px;
  padding: 28px 26px;
  border-radius: 24px;
  background: rgba(10, 22, 38, 0.78);
  backdrop-filter: blur(22px) saturate(150%);
  -webkit-backdrop-filter: blur(22px) saturate(150%);
  border: 1px solid rgba(255, 255, 255, 0.17);
  box-shadow: 0 24px 56px rgba(2, 10, 22, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.16);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 13px;
  box-sizing: border-box;
}
.cs-empty-head {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cs-empty-card h2 {
  margin: 0;
  font-size: 21px;
  font-weight: 800;
  color: #ffffff;
}
.cs-empty-card > p {
  margin: 0;
  font-size: 13.5px;
  color: #cbd5e1;
  line-height: 1.5;
}
.cs-spinner {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 3px solid rgba(56, 189, 248, 0.25);
  border-top-color: #38bdf8;
  animation: csSpin 0.8s linear infinite;
}
@keyframes csSpin {
  to { transform: rotate(360deg); }
}

.cs-showcase {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
}
.cs-doll-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  overflow: visible;
}
.cs-pedestal-glow {
  position: absolute;
  bottom: 4px;
  left: 50%;
  transform: translateX(-50%);
  width: 280px;
  height: 120px;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(251, 191, 36, 0.28) 0%, rgba(56, 189, 248, 0.18) 50%, transparent 74%);
  filter: blur(10px);
  pointer-events: none;
}
.cs-doll-holder {
  position: relative;
  z-index: 3;
  margin-bottom: -24px;
  filter: drop-shadow(0 8px 16px rgba(3, 12, 24, 0.34));
}
.cs-pier-pedestal {
  position: relative;
  z-index: 2;
  width: 244px;
  height: 46px;
  border-radius: 50%;
  background:
    radial-gradient(ellipse at 50% 38%, rgba(254, 215, 170, 0.52) 0%, rgba(180, 114, 58, 0.72) 56%, rgba(92, 54, 28, 0.86) 100%);
  border: 1.5px solid rgba(253, 230, 138, 0.65);
  box-shadow:
    0 14px 30px rgba(2, 10, 22, 0.48),
    0 4px 0 rgba(74, 42, 20, 0.82),
    inset 0 2px 10px rgba(255, 251, 235, 0.42);
  display: grid;
  place-items: center;
  pointer-events: none;
}
.cs-pier-inner {
  width: 76%;
  height: 60%;
  border-radius: 50%;
  border: 1px solid rgba(255, 247, 224, 0.36);
  background: radial-gradient(ellipse at center, rgba(255, 251, 235, 0.22), transparent 74%);
}

.cs-identity-pill {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 9px 20px;
  border-radius: 999px;
  background: rgba(10, 22, 38, 0.72);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 12px 28px rgba(2, 10, 22, 0.36);
}
.cs-id-name {
  font-size: 16px;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.01em;
}
.cs-id-sep {
  color: rgba(148, 163, 184, 0.6);
  font-weight: 800;
}
.cs-id-lv {
  font-size: 13.5px;
  font-weight: 800;
  color: #7dd3fc;
}
.cs-id-model {
  font-size: 12.5px;
  font-weight: 700;
  color: #fde68a;
}
.cs-dir-strip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(10, 22, 38, 0.66);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.16);
}
.cs-dir-btn {
  border: none;
  border-radius: 999px;
  padding: 4px 11px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.cs-dir-btn:hover:not(.on) {
  color: #f8fafc;
  background: rgba(255, 255, 255, 0.08);
}
.cs-dir-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  box-shadow: 0 3px 10px rgba(14, 165, 233, 0.34);
}

/* ---- Right Roster Panel ---- */
.cs-roster-col {
  width: 100%;
  max-width: 390px;
  justify-self: end;
}
.cs-roster-card {
  padding: 22px;
  border-radius: 24px;
  background: linear-gradient(165deg, rgba(10, 22, 38, 0.76) 0%, rgba(7, 16, 29, 0.88) 100%);
  backdrop-filter: blur(22px) saturate(155%);
  -webkit-backdrop-filter: blur(22px) saturate(155%);
  border: 1px solid rgba(255, 255, 255, 0.17);
  box-shadow:
    0 24px 60px rgba(2, 8, 20, 0.5),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.cs-roster-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cs-roster-head h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.01em;
}
.cs-count {
  font-size: 14px;
  font-weight: 700;
  color: #7dd3fc;
}
.cs-refresh-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #94a3b8;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.cs-refresh-btn:hover:not(:disabled) {
  background: rgba(56, 189, 248, 0.22);
  color: #ffffff;
}

.cs-err-banner {
  padding: 9px 12px;
  border-radius: 12px;
  background: rgba(244, 63, 94, 0.16);
  border: 1px solid rgba(251, 113, 133, 0.42);
  color: #fecdd3;
  font-size: 12px;
  font-weight: 600;
}

.cs-empty-roster {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 14px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.52);
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.cs-empty-title {
  font-size: 16px;
  font-weight: 800;
  color: #ffffff;
}
.cs-lock-note {
  margin: 0;
  padding: 9px 11px;
  border-radius: 11px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(251, 191, 36, 0.36);
  color: #fde68a;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.48;
}

.cs-perm-card {
  border-radius: 17px;
  padding: 14px;
  background: linear-gradient(145deg, rgba(245, 158, 11, 0.14), rgba(14, 165, 233, 0.14) 55%, rgba(15, 23, 42, 0.86));
  border: 1.5px solid rgba(251, 191, 36, 0.56);
  box-shadow:
    0 0 0 1px rgba(251, 191, 36, 0.22),
    0 12px 28px rgba(2, 10, 22, 0.34),
    inset 0 1px 0 rgba(254, 243, 199, 0.24);
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.cs-perm-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.cs-model-chip {
  font-size: 11px;
  font-weight: 700;
  color: #bae6fd;
  background: rgba(14, 165, 233, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.36);
  padding: 3px 9px;
  border-radius: 999px;
}
.cs-lock-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.28), rgba(217, 119, 6, 0.22));
  border: 1px solid rgba(253, 224, 71, 0.58);
  color: #fef08a;
  font-size: 11.2px;
  font-weight: 800;
  letter-spacing: 0.01em;
  box-shadow: 0 4px 14px rgba(245, 158, 11, 0.2);
}

.cs-slot-row {
  display: flex;
  align-items: center;
  gap: 13px;
}
.cs-slot-avatar {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 35%, rgba(251, 191, 36, 0.26), rgba(8, 18, 32, 0.92));
  border: 2px solid rgba(253, 224, 71, 0.65);
}
.cs-slot-avatar canvas {
  width: 100% !important;
  height: 100% !important;
  display: block;
}
.cs-slot-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.cs-slot-meta strong {
  font-size: 16px;
  font-weight: 800;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cs-slot-meta span {
  font-size: 12.5px;
  font-weight: 700;
  color: #7dd3fc;
}
.cs-stat-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 9px;
  border-top: 1px solid rgba(255, 255, 255, 0.10);
}
.cs-stat-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.70);
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 11.5px;
  font-weight: 700;
  color: #e2e8f0;
  font-variant-numeric: tabular-nums;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cs-stat-chip.is-gold {
  color: #fde68a;
  border-color: rgba(251, 191, 36, 0.34);
  background: rgba(245, 158, 11, 0.12);
}
.cs-stat-chip.is-species {
  color: #7dd3fc;
  border-color: rgba(56, 189, 248, 0.34);
  background: rgba(14, 165, 233, 0.12);
}
.cs-stat-chip.is-rod {
  color: #99f6e4;
  border-color: rgba(45, 212, 191, 0.32);
  background: rgba(20, 184, 166, 0.12);
}
.cs-enter-kbd {
  font: inherit;
  font-size: 10.5px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 6px;
  background: rgba(2, 6, 23, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.30);
  color: #e0f2fe;
  letter-spacing: 0.02em;
}
@media (pointer: coarse) {
  .cs-enter-kbd { display: none; }
}

.cs-wardrobe-hint {
  margin: -4px 0 0;
  font-size: 11.8px;
  font-weight: 600;
  color: #94a3b8;
  line-height: 1.45;
  text-align: center;
}

/* Primary CTA */
.cs-cta-btn {
  width: 100%;
  height: 48px;
  border-radius: 14px;
  border: 1px solid rgba(125, 211, 252, 0.5);
  background: linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%);
  color: #ffffff;
  font: inherit;
  font-size: 15px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  box-shadow: 0 12px 28px rgba(14, 165, 233, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.32);
  transition: transform 0.14s ease, filter 0.15s ease;
}
.cs-cta-btn:hover:not(:disabled) {
  filter: brightness(1.07);
  transform: translateY(-1px);
}
.cs-cta-btn:active:not(:disabled) {
  transform: translateY(1px);
}
.cs-cta-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  filter: saturate(0.5);
}
.cs-btn-spin {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2.2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  animation: csSpin 0.75s linear infinite;
}

@media (max-width: 860px) {
  .cs-main {
    grid-template-columns: 1fr;
    max-width: 440px;
    gap: 18px;
  }
  .cs-roster-col {
    max-width: none;
    justify-self: stretch;
  }
}
@media (max-width: 520px) {
  .cs-topbar {
    padding:
      calc(10px + env(safe-area-inset-top))
      calc(12px + env(safe-area-inset-right))
      6px
      calc(12px + env(safe-area-inset-left));
  }
  .cs-brand {
    padding: 6px 12px;
    font-size: 12px;
  }
  .cs-account-pill {
    height: 34px;
    max-width: 148px;
    padding: 0 10px;
    font-size: 11.5px;
  }
  .cs-logout-btn {
    height: 36px;
    padding: 0 10px;
    font-size: 11.5px;
  }
  .cs-main {
    padding:
      4px
      calc(12px + env(safe-area-inset-right))
      calc(22px + env(safe-area-inset-bottom))
      calc(12px + env(safe-area-inset-left));
    gap: 14px;
  }
  .cs-stage-doll {
    transform: scale(0.84);
    transform-origin: center bottom;
    margin-top: -22px;
  }
  .cs-identity-pill {
    max-width: 100%;
    flex-wrap: wrap;
    justify-content: center;
    padding: 7px 14px;
    gap: 6px;
  }
  .cs-dir-btn {
    min-height: 34px;
    padding: 6px 12px;
  }
  .cs-refresh-btn {
    width: 36px;
    height: 36px;
  }
  .cs-roster-card {
    padding: 16px 14px;
    border-radius: 20px;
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
    grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
    max-width: 820px;
    gap: 16px;
    padding:
      2px
      calc(16px + env(safe-area-inset-right))
      calc(12px + env(safe-area-inset-bottom))
      calc(16px + env(safe-area-inset-left));
  }
  .cs-stage-doll {
    transform: scale(0.76);
    transform-origin: center bottom;
    margin-top: -36px;
  }
  .cs-roster-card {
    padding: 13px 14px;
    gap: 10px;
  }
  .cs-cta-btn {
    height: 42px;
    font-size: 14px;
  }
}
`;
