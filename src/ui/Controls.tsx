import { useEffect, useState } from 'react';
import { bus, controls } from '../world/bus';

const isCoarsePointer = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

function useTouchMode() {
  const [touch, setTouch] = useState(isCoarsePointer);

  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const mq = matchMedia('(pointer: coarse)');
    const sync = () => setTouch(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    const onFirstTouch = () => {
      if (window.innerWidth <= 1024 || window.innerHeight <= 600) {
        setTouch(true);
      }
    };
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => {
      mq.removeEventListener?.('change', sync);
      window.removeEventListener('touchstart', onFirstTouch);
    };
  }, []);

  return touch;
}

interface ContextualAction {
  icon: string;
  label: string;
  keyCap: string;
  variant: 'cast' | 'boat' | 'interact';
  title: string;
}

function resolveAction(prompt: string | null, fishZone: boolean): ContextualAction | null {
  if (prompt) {
    if (prompt.includes('Lên thuyền')) {
      return {
        icon: '⛵',
        label: 'Lên Thuyền',
        keyCap: 'V',
        variant: 'boat',
        title: `${prompt} (E / V)`,
      };
    }
    if (prompt.includes('Lên bờ') && !prompt.includes('Quăng cần')) {
      return {
        icon: '⚓',
        label: 'Lên Bờ',
        keyCap: 'E',
        variant: 'boat',
        title: `${prompt} (E / V)`,
      };
    }
    if (prompt.includes('Quăng cần')) {
      return {
        icon: '🎣',
        label: 'Thả Câu',
        keyCap: 'E',
        variant: 'cast',
        title: `${prompt} (E / Space)`,
      };
    }
    return {
      icon: '💬',
      label: 'Tương Tác',
      keyCap: 'E',
      variant: 'interact',
      title: `${prompt} (E)`,
    };
  }
  if (fishZone) {
    return {
      icon: '🎣',
      label: 'Thả Câu',
      keyCap: 'E',
      variant: 'cast',
      title: 'Thả câu tại mặt nước này (E / Space)',
    };
  }
  return null;
}

export function Controls() {
  const [prompt, setPrompt] = useState<string | null>(null);
  const [fishZone, setFishZone] = useState(false);
  const touch = useTouchMode();

  useEffect(() => {
    controls.joyX = 0;
    controls.joyY = 0;
    const offPrompt = bus.on('prompt', setPrompt);
    const offZone = bus.on('fishzone', setFishZone);
    return () => {
      offPrompt();
      offZone();
      controls.joyX = 0;
      controls.joyY = 0;
    };
  }, []);

  const triggerInteract = () => {
    controls.interact = true;
  };

  const action = resolveAction(prompt, fishZone);
  const isDuplicateFishPrompt = Boolean(fishZone && prompt && prompt.includes('Quăng cần'));
  const showInteractPill = Boolean(prompt && !isDuplicateFishPrompt);
  const isBoatDisembarkPrompt = Boolean(prompt && prompt.includes('Lên bờ'));
  // Trên desktop không hiển thị trùng nút Tương Tác góc phải khi thanh tương tác giữa màn hình đã hiển thị
  const showActionBtn = Boolean(touch || (action && (action.variant !== 'interact' || !showInteractPill)));

  return (
    <>
      <style>{CONTROLS_CSS}</style>

      {/* Floating contextual interact pill centered right above the compact Hotbar (hidden when fish-quick-pad already handles fishing) */}
      {showInteractPill && (
        <button
          type="button"
          className={`hud-interact-pill ${isBoatDisembarkPrompt ? 'is-boat-prompt' : ''}`}
          onPointerDown={triggerInteract}
          title="Nhấn E / Space hoặc chạm để thực hiện"
        >
          <span className="pill-key">{touch ? '✋' : 'E'}</span>
          <span className="pill-text">{prompt}</span>
        </button>
      )}

      {/* Clean single contextual action CTA at bottom-right (no redundant Wardrobe button) */}
      {showActionBtn && (
        <div className="fish-quick-pad">
          <button
            type="button"
            className={`fish-quick-btn ${action ? `${action.variant} active` : 'idle-touch'}`}
            onPointerDown={triggerInteract}
            title={action?.title ?? 'Tương tác gần nhất (E)'}
          >
            <span className="fq-ico">{action?.icon ?? '💬'}</span>
            <span className="fq-lbl">{action?.label ?? 'Tương Tác'}</span>
            {!touch && <kbd className="fq-key">{action?.keyCap ?? 'E'}</kbd>}
          </button>
        </div>
      )}
    </>
  );
}

const CONTROLS_CSS = `
.hud-interact-pill {
  position: absolute;
  left: 50%;
  bottom: calc(82px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 25;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - 28px);
  padding: 7px 15px 7px 10px;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.96) 0%, rgba(248, 239, 220, 0.94) 100%);
  border: 1.5px solid #d4a664;
  color: #3a2415;
  font-family: var(--font-ui);
  font-size: 12.8px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  box-shadow:
    0 6px 18px rgba(42, 26, 12, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.88);
  transition: transform 0.14s ease, border-color 0.15s ease, background 0.15s ease;
}
.hud-interact-pill .pill-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.hud-interact-pill:hover {
  background: #fffdf8;
  border-color: #c88b32;
  transform: translateX(-50%) translateY(-1px);
}
.hud-interact-pill .pill-key {
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  display: inline-grid;
  place-items: center;
  font-size: 11px;
  font-weight: 900;
  background: linear-gradient(180deg, #f8cf6c 0%, #d98a2b 100%);
  border: 1px solid #fffaf0;
  color: #3b2007;
  box-shadow: 0 2px 6px rgba(180, 114, 24, 0.28);
}

.fish-quick-btn.cast.active {
  background: linear-gradient(135deg, #179b73 0%, #0d7a64 100%);
  border: 1.5px solid #e6b865;
  color: #ffffff;
  box-shadow:
    0 8px 22px rgba(13, 122, 100, 0.34),
    0 0 0 1px rgba(255, 250, 239, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.32);
}
.fish-quick-btn.cast.active:hover {
  filter: brightness(1.06);
  border-color: #f6cf78;
}
.fish-quick-btn.boat.active {
  background: linear-gradient(135deg, #1882c2 0%, #0e68a0 100%);
  border: 1.5px solid #f0dfc0;
  color: #ffffff;
  box-shadow:
    0 8px 22px rgba(14, 104, 160, 0.34),
    inset 0 1px 0 rgba(255, 255, 255, 0.32);
}
.fish-quick-btn.interact.active {
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.96) 0%, rgba(248, 239, 220, 0.94) 100%);
  border: 1.5px solid #d4a664;
  color: #3a2415;
  box-shadow:
    0 6px 18px rgba(42, 26, 12, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.88);
}
.fish-quick-btn.interact.active:hover {
  background: #fffdf8;
  border-color: #c88b32;
}
.fish-quick-btn.interact.active .fq-key {
  background: linear-gradient(180deg, #f8cf6c 0%, #d98a2b 100%);
  border-color: #b8731a;
  color: #3b2007;
}
.fish-quick-btn.cast.active .fq-key,
.fish-quick-btn.boat.active .fq-key {
  background: rgba(255, 250, 239, 0.22);
  border-color: rgba(255, 250, 239, 0.50);
  color: #fffdf7;
}
.fish-quick-btn.idle-touch {
  opacity: 0.85;
}
@media (max-width: 680px) {
  .hud-interact-pill {
    left: 50%;
    right: auto;
    transform: translateX(-50%);
    bottom: calc(122px + env(safe-area-inset-bottom));
    max-width: calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right));
    font-size: 11.8px;
    padding: 6px 12px 6px 8px;
  }
  .hud-interact-pill.is-boat-prompt {
    bottom: calc(164px + env(safe-area-inset-bottom));
  }
  .hud-interact-pill:hover {
    transform: translateX(-50%) translateY(-1px);
  }
  .fish-quick-btn .fq-key {
    display: none;
  }
  body.chat-open .hud-interact-pill,
  body.chat-open .fish-quick-pad {
    opacity: 0 !important;
    pointer-events: none !important;
  }
}
@media (pointer: coarse) {
  .hud-interact-pill {
    left: 50%;
    right: auto;
    transform: translateX(-50%);
    bottom: calc(122px + env(safe-area-inset-bottom));
    max-width: calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right));
  }
  .hud-interact-pill.is-boat-prompt {
    bottom: calc(164px + env(safe-area-inset-bottom));
  }
  .hud-interact-pill:hover {
    transform: translateX(-50%) translateY(-1px);
  }
}
@media (max-height: 500px) {
  .hud-interact-pill {
    left: 50%;
    right: auto;
    transform: translateX(-50%);
    bottom: calc(66px + env(safe-area-inset-bottom));
    max-width: calc(100vw - 380px - env(safe-area-inset-left) - env(safe-area-inset-right));
    font-size: 11.5px;
    padding: 5px 11px 5px 8px;
  }
  .hud-interact-pill.is-boat-prompt {
    bottom: calc(106px + env(safe-area-inset-bottom));
    max-width: calc(100vw - 240px);
  }
  .hud-interact-pill:hover {
    transform: translateX(-50%) translateY(-1px);
  }
}
@media (max-height: 500px) and (max-width: 740px) {
  .hud-interact-pill {
    bottom: calc(106px + env(safe-area-inset-bottom));
    max-width: calc(100vw - 120px - env(safe-area-inset-left) - env(safe-area-inset-right));
  }
}
`;
