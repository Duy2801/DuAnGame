import { useEffect, useMemo, useState } from 'react';
import { NPC_LOOKS } from '../art/avatar';
import { NPC_DEFS, STORY } from '../game/config/story';
import { rewardText } from '../game/logic/core';
import { acceptStory, completeStory, goalText, npcQuestState } from '../game/logic/story';
import { pick } from '../game/utils';
import { useGame } from '../store';
import { bus, type PanelId } from '../world/bus';
import { sfx } from '../world/sfx';
import { AvatarView } from './AvatarView';

export function DialogBox({ npcId, onClose }: { npcId: string; onClose: () => void }) {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const npc = NPC_DEFS[npcId] ?? NPC_DEFS.fisher;
  const state = npcQuestState(g, npcId);
  const step = STORY[g.story.step];
  const [page, setPage] = useState(0);
  const flavor = useMemo(() => pick(npc.lines), [npc]);

  let lines: string[];
  if (state === 'offer' && step) {
    lines = step.intro;
  } else if (state === 'progress' && step) {
    lines = [`Thế nào rồi cháu? ${goalText(g)} (${g.story.progress}/${step.goal.n}). Cứ thong thả thả câu nhé!`];
  } else if (state === 'done' && step) {
    lines = [step.done];
  } else {
    lines = [
      g.story.step >= STORY.length && npcId === 'fisher'
        ? '🏆 Huyền thoại Hồ Thanh Bình! Cá 6 thế giới · 22 vùng sinh thái đều biết tiếng tăm của cháu rồi đó!'
        : flavor,
    ];
  }

  const last = page >= lines.length - 1;
  const shop = npc.panel ? { panel: npc.panel as PanelId, label: npc.panelLabel ?? 'Mở cửa hàng' } : null;
  const npcLook = NPC_LOOKS[npc.tex];

  // Enter / Space để sang trang nhanh (hoặc nhận/trả nhiệm vụ ở trang cuối)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.key !== 'Enter' && e.code !== 'Space') return;
      e.preventDefault();
      e.stopPropagation();
      if (!last) {
        sfx.click();
        setPage((p) => Math.min(lines.length - 1, p + 1));
      } else if (state === 'offer') {
        sfx.open();
        act((st) => acceptStory(st));
        onClose();
      } else if (state === 'done') {
        sfx.coin();
        act((st) => completeStory(st));
        onClose();
      } else {
        sfx.click();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last, lines.length, state, act, onClose]);

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <style>{DIALOG_CINEMA_CSS}</style>
      <div className="dialog dialog-cinema" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-portrait">
          {npcLook ? <AvatarView look={npcLook} scale={3} /> : <span>{npc.emoji}</span>}
        </div>
        <div className="dialog-main">
          <div className="dialog-name">
            <span className="dialog-npc-title">{npc.name}</span>
            {state && step && <span className="dialog-quest">📜 {step.title}</span>}
            {lines.length > 1 && (
              <span className="dialog-page-ind" aria-label={`Trang ${page + 1} trên ${lines.length}`}>
                {page + 1}/{lines.length}
              </span>
            )}
          </div>

          <p
            className={`dialog-text ${!last ? 'tap-next' : ''}`}
            key={page}
            onClick={() => {
              if (!last) {
                sfx.click();
                setPage((p) => Math.min(lines.length - 1, p + 1));
              }
            }}
          >
            {lines[page]}
          </p>

          {state === 'offer' && step && last && (
            <p className="small dialog-reward">
              🎯 {goalText(g)} · 🎁 {rewardText(step.reward)}
            </p>
          )}

          <div className="dialog-actions">
            {!last ? (
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  sfx.click();
                  setPage(page + 1);
                }}
              >
                Tiếp ▶ <kbd className="dialog-kbd">Space</kbd>
              </button>
            ) : state === 'offer' ? (
              <button
                type="button"
                className="btn sm gold"
                onClick={() => {
                  sfx.open();
                  act((st) => acceptStory(st));
                  onClose();
                }}
              >
                ✋ Nhận nhiệm vụ
              </button>
            ) : state === 'done' ? (
              <button
                type="button"
                className="btn sm gold"
                onClick={() => {
                  sfx.coin();
                  act((st) => completeStory(st));
                  onClose();
                }}
              >
                🎁 Nhận thưởng
              </button>
            ) : null}

            {shop && (
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  sfx.open();
                  onClose();
                  bus.emit('panel', shop.panel);
                }}
              >
                {shop.label}
              </button>
            )}

            <button type="button" className="btn sm ghost" onClick={onClose}>
              Tạm biệt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const DIALOG_CINEMA_CSS = `
.dialog.dialog-cinema {
  position: relative;
  overflow: hidden;
  background: linear-gradient(180deg, rgba(10, 17, 34, 0.96), rgba(6, 11, 24, 0.98));
  border: 1px solid rgba(250, 204, 21, 0.30);
  border-radius: 22px;
  box-shadow:
    0 26px 80px rgba(0, 0, 0, 0.78),
    0 0 0 1px rgba(125, 211, 252, 0.12) inset,
    0 0 42px rgba(250, 204, 21, 0.12);
}
.dialog.dialog-cinema::before {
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
    rgba(56, 189, 248, 0.88) 76%,
    transparent 100%
  );
  box-shadow: 0 0 14px rgba(250, 204, 21, 0.42);
  pointer-events: none;
}
.dialog.dialog-cinema .dialog-portrait {
  border: 1.5px solid rgba(250, 204, 21, 0.42);
  background: radial-gradient(circle at 50% 60%, rgba(250, 204, 21, 0.16), rgba(10, 17, 34, 0.94));
}
.dialog.dialog-cinema .dialog-npc-title {
  background: linear-gradient(180deg, #ffffff 0%, #fef9c3 60%, #facc15 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.dialog-page-ind {
  margin-left: auto;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.12);
  border: 1px solid rgba(250, 204, 21, 0.28);
  color: #fde68a;
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.dialog-kbd {
  font: inherit;
  font-size: 9.5px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(2, 6, 23, 0.32);
  border: 1px solid rgba(255, 255, 255, 0.28);
  color: #e0f2fe;
}
@media (pointer: coarse) {
  .dialog-kbd { display: none; }
}
.dialog-backdrop {
  padding:
    calc(12px + env(safe-area-inset-top))
    calc(12px + env(safe-area-inset-right))
    calc(12px + env(safe-area-inset-bottom))
    calc(12px + env(safe-area-inset-left)) !important;
}
.dialog.dialog-cinema {
  max-height: calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
}
.dialog.dialog-cinema .dialog-main {
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}
.dialog.dialog-cinema .dialog-portrait canvas {
  width: auto !important;
  height: 100% !important;
  max-width: 100%;
  object-fit: contain;
}
.dialog-text.tap-next {
  cursor: pointer;
}
@media (max-width: 640px) {
  .dialog.dialog-cinema {
    border-radius: 18px;
    padding: 12px 13px;
  }
  .dialog.dialog-cinema .dialog-main {
    width: 100%;
  }
  .dialog.dialog-cinema .dialog-actions .btn {
    min-height: 38px;
    padding: 8px 14px;
    font-size: 13px;
  }
}
@media (max-height: 500px) {
  .dialog.dialog-cinema {
    flex-direction: row;
    align-items: center;
    padding: 10px 13px;
    gap: 10px;
  }
  .dialog.dialog-cinema .dialog-portrait {
    width: 58px;
    height: 64px;
    flex-shrink: 0;
  }
  .dialog.dialog-cinema .dialog-text {
    font-size: 13px;
    line-height: 1.4;
  }
}
`;
