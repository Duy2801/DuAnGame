import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { EMOTE_LIST, QUICK_CHAT_PHRASES } from '../game/config/enchants';
import { selectSocialAlertCount, useSocialStore } from '../services/socialApi';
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

const QUICK_CHAT_EMOJIS = ['👑', '🎣', '🔥', '✨', '⛵', '📸'];

/** Bánh xe Biểu Cảm, Chat Nhanh & Lửa Trại Ấm Cúng (T) — WEBFISHING inspired */
export function EmoteWheel() {
  const open = useEmoteWheel((s) => s.open);
  const close = useEmoteWheel((s) => s.close);
  const socialAlertCount = useSocialStore(selectSocialAlertCount);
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
    <div className="ew-anchor" role="dialog" aria-label="Biểu cảm, chat nhanh và lửa trại">
      <style>{EMOTE_WHEEL_CSS}</style>
      <div className="ew-card" ref={panelRef}>
        <header className="ew-head">
          <div className="ew-head-left">
            <span className="ew-title">😄 Biểu Cảm &amp; Giao Lưu</span>
            <kbd className="ew-kbd">T</kbd>
            {nearFire && (
              <span className="ew-warm-chip">
                🔥 Đang ấm lửa trại{fireCountdown ? ` · ${fireCountdown}` : ''}
              </span>
            )}
          </div>
          <button type="button" className="ew-close" onClick={close} aria-label="Đóng bảng biểu cảm">
            ✕
          </button>
        </header>

        {/* 8 Expressive Emote Buttons */}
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

        {/* 6 Quick Vietnamese Fishing Chat Chips */}
        <div className="ew-sec-lbl">💬 Chat Nhanh Cần Thủ</div>
        <div className="ew-chat-grid" role="group" aria-label="Chat nhanh cộng đồng">
          {QUICK_CHAT_PHRASES.map((phrase, idx) => {
            const ico = QUICK_CHAT_EMOJIS[idx] ?? '💬';
            return (
              <button
                key={phrase}
                type="button"
                className="ew-chat-chip"
                onClick={() => fireEmote(ico, phrase)}
                title={`Nói: "${phrase}"`}
              >
                <span className="ew-chat-ico" aria-hidden="true">
                  {ico}
                </span>
                <span className="ew-chat-txt">{phrase}</span>
              </button>
            );
          })}
        </div>

        {/* Cozy Campfire Deploy Action */}
        <button
          type="button"
          className={`ew-campfire-btn ${nearFire ? 'is-warm' : ''}`}
          onClick={deployCampfire}
          title="Nhóm Lửa Trại ngay bên cạnh trên mặt đất — tỏa ấm 3 phút (+15% tỉ lệ cá hiếm & cắn câu nhanh hơn)"
        >
          <span className="ew-cf-ico" aria-hidden="true">
            🔥
          </span>
          <span className="ew-cf-body">
            <b>
              {fireCountdown
                ? `Lửa Trại Đang Cháy (còn ${fireCountdown})`
                : 'Nhóm Lửa Trại (+15% Hiếm · 3p)'}
            </b>
            <small>Đặt bếp lửa ấm bên bờ · tăng tỉ lệ cá hiếm &amp; cắn câu nhanh hơn quanh lửa</small>
          </span>
          <span className="ew-cf-cta">{fireCountdown ? 'Thắp Mới' : 'Đặt Ngay'}</span>
        </button>

        {/* Webfishing-style Playable Kalimba Shortcut */}
        <button
          type="button"
          className="ew-campfire-btn is-kalimba"
          onClick={openKalimba}
          title="Mở Đàn Kalimba Ven Hồ [I] — gảy nhạc pentatonic & nhận buff +12% May Mắn Hoà Âm!"
        >
          <span className="ew-cf-ico" aria-hidden="true">
            🎸
          </span>
          <span className="ew-cf-body">
            <b>Đàn Kalimba Ven Hồ [I] · +12% Hoà Âm</b>
            <small>Gảy 8 phím nhạc gỗ tương tác · bạn bè đứng gần cũng nghe thấy giai điệu!</small>
          </span>
          <span className="ew-cf-cta">Chơi Đàn</span>
        </button>

        {/* Live Multiplayer Shortcuts: Room Chat, Online Roster & Friends Hub */}
        <div className="ew-social-row is-3">
          <button
            type="button"
            className="ew-social-btn"
            onClick={() => {
              sfx.click();
              close();
              bus.emit('open_chat', { focus: true });
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              <path d="M8 9h8M8 13h5" />
            </svg>
            <span>Chat</span>
            <kbd className="ew-kbd">Enter</kbd>
          </button>
          <button
            type="button"
            className="ew-social-btn"
            onClick={() => {
              sfx.open();
              close();
              bus.emit('open_online_list', true);
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span>Online</span>
            <kbd className="ew-kbd">U</kbd>
          </button>
          <button
            type="button"
            className="ew-social-btn is-friends"
            onClick={() => {
              sfx.open();
              close();
              bus.emit('panel', 'friends');
            }}
          >
            <span>🤝 Bạn Bè</span>
            {socialAlertCount > 0 ? (
              <em className="ew-alert-badge">{socialAlertCount > 9 ? '9+' : socialAlertCount}</em>
            ) : (
              <kbd className="ew-kbd">H</kbd>
            )}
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
  width: min(456px, 94vw);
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
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #fde68a;
  opacity: 0.85;
  padding: 1px 2px 0;
}

.ew-chat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.ew-chat-chip {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background: rgba(15, 23, 42, 0.78);
  color: #e2e8f0;
  font: inherit;
  font-size: 11.2px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
}
.ew-chat-chip:hover {
  background: rgba(24, 34, 62, 0.95);
  border-color: rgba(250, 204, 21, 0.56);
  color: #fef9c3;
  transform: translateY(-1px);
}
.ew-chat-ico {
  font-size: 13.5px;
  flex-shrink: 0;
  line-height: 1;
}
.ew-chat-txt {
  white-space: normal;
  line-height: 1.32;
  overflow-wrap: break-word;
}

.ew-campfire-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid rgba(251, 146, 60, 0.56);
  background: linear-gradient(135deg, rgba(234, 88, 12, 0.28) 0%, rgba(245, 158, 11, 0.22) 60%, rgba(124, 45, 18, 0.36) 100%);
  color: #fff7ed;
  font: inherit;
  text-align: left;
  cursor: pointer;
  box-shadow:
    0 10px 24px rgba(234, 88, 12, 0.22),
    inset 0 1px 0 rgba(254, 215, 170, 0.28);
  transition: transform 0.14s ease, filter 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}
.ew-campfire-btn:hover {
  transform: translateY(-1px);
  filter: brightness(1.08);
  border-color: rgba(253, 186, 116, 0.84);
  box-shadow:
    0 12px 28px rgba(249, 115, 22, 0.34),
    inset 0 1px 0 rgba(254, 240, 138, 0.38);
}
.ew-campfire-btn:active {
  transform: translateY(0) scale(0.99);
}
.ew-cf-ico {
  font-size: 22px;
  line-height: 1;
  filter: drop-shadow(0 0 10px rgba(251, 146, 60, 0.8));
  flex-shrink: 0;
}
.ew-cf-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ew-cf-body b {
  font-size: 12.2px;
  font-weight: 800;
  color: #fef3c7;
  font-variant-numeric: tabular-nums;
}
.ew-cf-body small {
  font-size: 10.5px;
  color: #fed7aa;
  opacity: 0.92;
  white-space: normal;
  line-height: 1.35;
}
.ew-cf-cta {
  flex-shrink: 0;
  padding: 5px 10px;
  border-radius: 999px;
  background: linear-gradient(135deg, #fb923c, #f59e0b);
  color: #1c1004;
  font-size: 10.8px;
  font-weight: 900;
  box-shadow: 0 3px 10px rgba(249, 115, 22, 0.42);
}
.ew-campfire-btn.is-kalimba {
  border-color: rgba(52, 211, 153, 0.54);
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.24) 0%, rgba(14, 165, 233, 0.18) 60%, rgba(6, 78, 59, 0.34) 100%);
  box-shadow:
    0 10px 24px rgba(16, 185, 129, 0.18),
    inset 0 1px 0 rgba(167, 243, 208, 0.24);
}
.ew-campfire-btn.is-kalimba .ew-cf-ico {
  filter: drop-shadow(0 0 10px rgba(52, 211, 153, 0.8));
}
.ew-campfire-btn.is-kalimba .ew-cf-body small {
  color: #a7f3d0;
}
.ew-campfire-btn.is-kalimba .ew-cf-cta {
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #022c22;
  box-shadow: 0 3px 10px rgba(16, 185, 129, 0.4);
}
.ew-social-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.ew-social-row.is-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.ew-social-btn.is-friends {
  border-color: rgba(52, 211, 153, 0.44);
  background: rgba(16, 185, 129, 0.16);
  color: #a7f3d0;
}
.ew-alert-badge {
  font-style: normal;
  font-size: 9.8px;
  font-weight: 900;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: #f43f5e;
  color: #ffffff;
  display: inline-grid;
  place-items: center;
}
.ew-social-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  border-radius: 12px;
  border: 1px solid rgba(56, 189, 248, 0.34);
  background: rgba(14, 165, 233, 0.14);
  color: #e0f2fe;
  font: inherit;
  font-size: 11.4px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
}
.ew-social-btn:hover {
  background: rgba(14, 165, 233, 0.26);
  border-color: rgba(125, 211, 252, 0.72);
  transform: translateY(-1px);
}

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
    width: 36px;
    height: 36px;
    font-size: 13px;
  }
  .ew-emote-btn {
    padding: 6px 3px 5px;
  }
  .ew-emote-ico {
    font-size: 19px;
  }
  .ew-chat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }
  .ew-chat-chip {
    padding: 7px 8px;
    font-size: 10.8px;
  }
  .ew-campfire-btn {
    padding: 8px 10px;
    gap: 8px;
  }
  .ew-social-btn {
    height: 38px;
  }
}
@media (max-height: 500px) {
  .ew-anchor {
    bottom: calc(64px + env(safe-area-inset-bottom));
    width: min(460px, calc(100vw - 24px));
  }
  .ew-card {
    max-height: calc(100dvh - 76px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    padding: 9px 11px 10px;
    gap: 7px;
  }
  .ew-chat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
`;
