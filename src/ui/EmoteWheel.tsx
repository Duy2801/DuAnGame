import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { EMOTE_LIST } from '../game/config/enchants';
import { bus, worldInfo } from '../world/bus';
import { sfx } from '../world/sfx';

function fmtMmSs(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface EmoteWheelStore {
  open: boolean;
  setOpen: (v: boolean) => void;
  toggle: () => void;
  close: () => void;
}

/** Shared lightweight store so Hud button, T hotkey, and EmoteWheel stay in sync */
export const useEmoteWheel = create<EmoteWheelStore>((set) => ({
  open: false,
  setOpen: (v) => set({ open: v }),
  toggle: () => set((s) => ({ open: !s.open })),
  close: () => set({ open: false }),
}));

/** Bảng Biểu Cảm & Tiện Ích Ven Hồ tinh gọn (T) — không trùng lặp Chat / Online / Bạn Bè trên HUD */
export function EmoteWheel() {
  const open = useEmoteWheel((s) => s.open);
  const close = useEmoteWheel((s) => s.close);
  const panelRef = useRef<HTMLDivElement>(null);
  const [fireState, setFireState] = useState<{ near: boolean; leftMs: number }>({
    near: false,
    leftMs: 0,
  });

  // Đọc trạng thái Lửa Trại & đếm ngược theo giây khi mở bảng
  useEffect(() => {
    if (!open) return;
    const syncFire = () => {
      const now = Date.now();
      const until = worldInfo.campfireUntil ?? 0;
      setFireState({
        near: Boolean(worldInfo.nearCampfire),
        leftMs: until > now ? until - now : 0,
      });
    };
    syncFire();
    const id = window.setInterval(syncFire, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  // Tự đóng khi click ra ngoài, nhấn Esc, mở panel/câu cá, hoặc vào Photo Mode
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-emote-toggle="true"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        close();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    const offPanel = bus.on('panel', () => close());
    const offFish = bus.on('fishing', () => close());
    const offDialog = bus.on('dialog', () => close());
    const offChat = bus.on('open_chat', () => close());
    const offRoster = bus.on('open_online_list', () => close());
    const offInspect = bus.on('inspect_player', () => close());
    const offFriends = bus.on('friends_tab', () => close());
    const offPhoto = bus.on('photomode', (ev) => {
      if (ev.active) close();
    });

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
      offPanel();
      offFish();
      offDialog();
      offChat();
      offRoster();
      offInspect();
      offFriends();
      offPhoto();
    };
  }, [open, close]);

  if (!open) return null;

  const fireEmote = (emoji: string, text?: string) => {
    sfx.click();
    bus.emit('emote', { emoji, text });
    close();
  };

  const deployCampfire = () => {
    sfx.open();
    bus.emit('campfire_deploy', undefined);
    close();
  };

  const openKalimba = () => {
    sfx.open();
    close();
    bus.emit('kalimba_toggle', true);
  };

  const nearFire = fireState.near;
  const fireLeftMs = fireState.leftMs;
  const fireCountdown = fireLeftMs > 0 ? fmtMmSs(fireLeftMs) : '';

  return (
    <div className="ew-anchor" role="dialog" aria-label="Biểu cảm và tiện ích ven hồ">
      <style>{EMOTE_WHEEL_CSS}</style>
      <div className="ew-card" ref={panelRef}>
        <header className="ew-head">
          <div className="ew-head-left">
            <span className="ew-title">😄 Biểu Cảm</span>
            <kbd className="ew-kbd">T</kbd>
            {nearFire && (
              <span className="ew-warm-chip">
                🔥 Ấm lửa{fireCountdown ? ` · ${fireCountdown}` : ''}
              </span>
            )}
          </div>
          <button type="button" className="ew-close" onClick={close} aria-label="Đóng bảng biểu cảm">
            ✕
          </button>
        </header>

        {/* 8 Biểu Cảm Nhân Vật (4×2 gọn gàng) */}
        <div className="ew-emote-grid" role="group" aria-label="8 biểu cảm nhanh">
          {EMOTE_LIST.map((em) => (
            <button
              key={em.id}
              type="button"
              className="ew-emote-btn"
              onClick={() => fireEmote(em.emoji, em.label)}
              title={`Thả biểu cảm: ${em.emoji} ${em.label}`}
            >
              <span className="ew-emote-ico" aria-hidden="true">
                {em.emoji}
              </span>
              <span className="ew-emote-lbl">{em.label}</span>
            </button>
          ))}
        </div>

        {/* 2 Tiện Ích Ven Hồ độc quyền (chỉ có tại đây: Lửa Trại & Đàn Kalimba) */}
        <div className="ew-sec-lbl">🏕️ Tiện Ích Ven Hồ</div>
        <div className="ew-tools-grid">
          <button
            type="button"
            className={`ew-tool-card is-fire ${nearFire ? 'is-warm' : ''}`}
            onClick={deployCampfire}
            title="Nhóm Lửa Trại ngay bên bờ — tỏa ấm 3 phút (+15% cá hiếm & cắn câu nhanh hơn)"
          >
            <div className="ew-tool-top">
              <span className="ew-tool-ico" aria-hidden="true">🔥</span>
              <span className="ew-tool-pill">{fireCountdown ? fireCountdown : 'Đặt Ngay'}</span>
            </div>
            <b>Lửa Trại</b>
            <small>{fireCountdown ? 'Đang cháy · Thắp mới' : '+15% Cá Hiếm · 3p'}</small>
          </button>

          <button
            type="button"
            className="ew-tool-card is-kalimba"
            onClick={openKalimba}
            title="Mở Đàn Kalimba Ven Hồ [I] — gảy 8 phím nhạc gỗ & nhận buff +12% May Mắn Hoà Âm"
          >
            <div className="ew-tool-top">
              <span className="ew-tool-ico" aria-hidden="true">🎸</span>
              <span className="ew-tool-pill">Chơi Đàn</span>
            </div>
            <b>
              Đàn Kalimba <kbd className="ew-kbd">I</kbd>
            </b>
            <small>+12% Hoà Âm · 8 phím</small>
          </button>
        </div>
      </div>
    </div>
  );
}

const EMOTE_WHEEL_CSS = `
.ew-anchor {
  position: fixed;
  left: 50%;
  bottom: calc(84px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 34;
  width: min(392px, 94vw);
  pointer-events: none;
}

.ew-card {
  position: relative;
  overflow-x: hidden;
  overflow-y: auto;
  max-height: calc(100dvh - 104px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px 14px;
  border-radius: 22px;
  background: linear-gradient(180deg, rgba(10, 17, 34, 0.96), rgba(6, 11, 24, 0.98));
  backdrop-filter: blur(24px) saturate(160%);
  -webkit-backdrop-filter: blur(24px) saturate(160%);
  border: 1px solid rgba(250, 204, 21, 0.30);
  box-shadow:
    0 26px 72px rgba(0, 0, 0, 0.78),
    0 0 0 1px rgba(125, 211, 252, 0.10) inset,
    0 0 34px rgba(250, 204, 21, 0.12);
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  animation: ewPopIn 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}

.ew-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(250, 204, 21, 0.92) 24%,
    rgba(254, 240, 138, 0.98) 48%,
    rgba(56, 189, 248, 0.86) 76%,
    transparent 100%
  );
  box-shadow: 0 0 14px rgba(250, 204, 21, 0.42);
  pointer-events: none;
}

@keyframes ewPopIn {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.ew-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(250, 204, 21, 0.16);
}
.ew-head-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}
.ew-title {
  font-size: 13.5px;
  font-weight: 800;
  letter-spacing: -0.01em;
  background: linear-gradient(180deg, #ffffff 0%, #fef9c3 62%, #facc15 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.ew-kbd {
  font: inherit;
  font-size: 9.5px;
  font-weight: 800;
  color: #fef08a;
  background: rgba(250, 204, 21, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.34);
  border-radius: 5px;
  padding: 1px 5px;
  line-height: 1.3;
}
.ew-warm-chip {
  font-size: 10px;
  font-weight: 800;
  color: #fed7aa;
  background: rgba(249, 115, 22, 0.22);
  border: 1px solid rgba(251, 146, 60, 0.50);
  border-radius: 999px;
  padding: 1.5px 8px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.ew-close {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 1px solid rgba(250, 204, 21, 0.36);
  background: radial-gradient(circle at 32% 28%, rgba(28, 42, 74, 0.94), rgba(8, 14, 28, 0.98));
  color: #fef3c7;
  font-size: 11px;
  font-weight: 800;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease, transform 0.16s ease;
}
.ew-close:hover {
  background: radial-gradient(circle at 32% 28%, rgba(250, 204, 21, 0.34), rgba(15, 23, 42, 0.95));
  border-color: rgba(253, 224, 71, 0.88);
  color: #fffbeb;
  transform: scale(1.08) rotate(90deg);
}

.ew-emote-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}
.ew-emote-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 7px 4px 6px;
  border-radius: 13px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background: rgba(17, 26, 48, 0.72);
  color: #e2e8f0;
  font: inherit;
  cursor: pointer;
  transition: transform 0.14s ease, background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.ew-emote-btn:hover {
  transform: translateY(-2px);
  background: linear-gradient(155deg, rgba(250, 204, 21, 0.18), rgba(14, 165, 233, 0.16));
  border-color: rgba(250, 204, 21, 0.52);
  color: #ffffff;
  box-shadow: 0 8px 18px rgba(250, 204, 21, 0.16), inset 0 1px 0 rgba(254, 240, 138, 0.24);
}
.ew-emote-btn:active {
  transform: scale(0.95);
}
.ew-emote-ico {
  font-size: 21px;
  line-height: 1.1;
}
.ew-emote-lbl {
  font-size: 10px;
  font-weight: 700;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.ew-emote-btn:hover .ew-emote-lbl {
  color: #fef9c3;
}

.ew-sec-lbl {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #fde68a;
  opacity: 0.85;
  padding: 2px 2px 0;
}

.ew-tools-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.ew-tool-card {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 10px;
  border-radius: 14px;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform 0.14s ease, filter 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}
.ew-tool-card:hover {
  transform: translateY(-1.5px);
  filter: brightness(1.08);
}
.ew-tool-card:active {
  transform: scale(0.98);
}
.ew-tool-card.is-fire {
  border: 1px solid rgba(251, 146, 60, 0.54);
  background: linear-gradient(145deg, rgba(234, 88, 12, 0.28) 0%, rgba(124, 45, 18, 0.34) 100%);
  color: #fff7ed;
  box-shadow: 0 8px 20px rgba(234, 88, 12, 0.2), inset 0 1px 0 rgba(254, 215, 170, 0.24);
}
.ew-tool-card.is-fire.is-warm {
  border-color: rgba(253, 186, 116, 0.82);
}
.ew-tool-card.is-kalimba {
  border: 1px solid rgba(52, 211, 153, 0.52);
  background: linear-gradient(145deg, rgba(16, 185, 129, 0.24) 0%, rgba(6, 78, 59, 0.34) 100%);
  color: #ecfdf5;
  box-shadow: 0 8px 20px rgba(16, 185, 129, 0.18), inset 0 1px 0 rgba(167, 243, 208, 0.22);
}
.ew-tool-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 1px;
}
.ew-tool-ico {
  font-size: 19px;
  line-height: 1;
}
.ew-tool-card.is-fire .ew-tool-ico {
  filter: drop-shadow(0 0 8px rgba(251, 146, 60, 0.75));
}
.ew-tool-card.is-kalimba .ew-tool-ico {
  filter: drop-shadow(0 0 8px rgba(52, 211, 153, 0.75));
}
.ew-tool-pill {
  padding: 2.5px 8px;
  border-radius: 999px;
  font-size: 9.8px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ew-tool-card.is-fire .ew-tool-pill {
  background: linear-gradient(135deg, #fb923c, #f59e0b);
  color: #1c1004;
}
.ew-tool-card.is-kalimba .ew-tool-pill {
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #022c22;
}
.ew-tool-card b {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.2px;
  font-weight: 800;
  color: #ffffff;
}
.ew-tool-card small {
  font-size: 10.2px;
  font-weight: 600;
  opacity: 0.9;
  line-height: 1.3;
}
.ew-tool-card.is-fire small { color: #fed7aa; }
.ew-tool-card.is-kalimba small { color: #a7f3d0; }

@media (pointer: coarse) {
  .ew-kbd {
    display: none;
  }
}
@media (max-width: 520px) {
  .ew-anchor {
    bottom: calc(64px + env(safe-area-inset-bottom));
    width: calc(100vw - 16px);
  }
  .ew-card {
    padding: 11px 11px 12px;
    gap: 8px;
    border-radius: 18px;
    max-height: calc(100dvh - 80px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  }
  .ew-close {
    width: 34px;
    height: 34px;
    font-size: 12.5px;
  }
  .ew-emote-btn {
    padding: 6px 3px 5px;
  }
  .ew-emote-ico {
    font-size: 19px;
  }
  .ew-tool-card {
    padding: 8px 9px;
  }
}
@media (max-height: 500px) {
  .ew-anchor {
    bottom: calc(64px + env(safe-area-inset-bottom));
    width: min(392px, calc(100vw - 24px));
  }
  .ew-card {
    max-height: calc(100dvh - 76px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    padding: 9px 11px 10px;
    gap: 7px;
  }
  .ew-close {
    width: 34px;
    height: 34px;
    font-size: 13px;
  }
}
`;
