import { useEffect, useRef, useState } from 'react';
import { KALIMBA_NOTES, KALIMBA_SONGS } from '../game/config/fishingFeatures';
import { applyKalimbaHarmonyBuff } from '../game/logic/fishingFeatures';
import { broadcastKalimbaNote } from '../services/online';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { sfx } from '../world/sfx';

/** 🎸 Đàn Kalimba Ven Hồ tương tác thật (Webfishing-style playable lakeside instrument!) */
export function KalimbaOverlay() {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [playingSong, setPlayingSong] = useState<string | null>(null);
  const [notesPlayed, setNotesPlayed] = useState(0);
  const notesPlayedRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const buffGrantedRef = useRef(false);

  const clearSongTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setPlayingSong(null);
  };

  useEffect(() => {
    const off = bus.on('kalimba_toggle', (val) => {
      setOpen((prev) => (typeof val === 'boolean' ? val : !prev));
    });
    const closeQuiet = () => {
      clearSongTimers();
      setOpen(false);
    };
    const offPanel = bus.on('panel', closeQuiet);
    const offFish = bus.on('fishing', closeQuiet);
    const offPhoto = bus.on('photomode', (ev) => {
      if (ev.active) closeQuiet();
    });
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isInput || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyI') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.code === 'Escape' && open) {
        e.preventDefault();
        clearSongTimers();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      off();
      offPanel();
      offFish();
      offPhoto();
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => () => clearSongTimers(), []);

  const pluck = (idx: number) => {
    const note = KALIMBA_NOTES[idx];
    if (!note) return;
    sfx.playKalimbaNote(note.freq);
    setActiveIdx(idx);
    window.setTimeout(() => setActiveIdx((cur) => (cur === idx ? null : cur)), 210);
    bus.emit('kalimba_note', { noteIdx: idx, label: note.solfege, color: note.color });
    broadcastKalimbaNote((worldInfo.px || 0) * 16, (worldInfo.py || 0) * 16, idx, note.solfege, note.color, note.freq);
    notesPlayedRef.current += 1;
    const next = notesPlayedRef.current;
    setNotesPlayed(next);
    if (next >= 6 && !buffGrantedRef.current) {
      buffGrantedRef.current = true;
      window.setTimeout(() => {
        useGame.getState().apply((st, now) => applyKalimbaHarmonyBuff(st, now));
        useGame.getState().toast('🎶 Giai Điệu Ven Hồ vang vọng! Nhận buff 🍀 Hoà Âm (+12% May Mắn câu cá trong 10 phút)!', 'ok');
      }, 0);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onDigit = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const d = parseInt(e.key, 10);
      if (!isNaN(d) && d >= 1 && d <= 8) {
        e.preventDefault();
        pluck(d - 1);
      }
    };
    window.addEventListener('keydown', onDigit);
    return () => window.removeEventListener('keydown', onDigit);
  }, [open]);

  const playSong = (songId: string) => {
    clearSongTimers();
    const song = KALIMBA_SONGS.find((s) => s.id === songId);
    if (!song) return;
    setPlayingSong(songId);
    song.notes.forEach((nIdx, step) => {
      const id = window.setTimeout(() => {
        pluck(nIdx);
        if (step === song.notes.length - 1) setPlayingSong(null);
      }, step * 310);
      timersRef.current.push(id);
    });
  };

  if (!open) return null;

  return (
    <div className="klm-anchor" role="dialog" aria-label="Đàn Kalimba Ven Hồ">
      <style>{KALIMBA_CSS}</style>
      <div className="klm-card">
        <div className="klm-head">
          <div className="klm-title-wrap">
            <span>🎸</span>
            <b>Đàn Kalimba Ven Hồ</b>
            <kbd>1–8</kbd>
            <small>{notesPlayed >= 6 ? '✨ Đã bật Hoà Âm +12% May Mắn' : `Gảy ${Math.max(0, 6 - notesPlayed)} nốt để nhận buff Hoà Âm`}</small>
          </div>
          <button
            type="button"
            className="klm-close"
            onClick={() => {
              clearSongTimers();
              setOpen(false);
            }}
            aria-label="Đóng đàn"
          >
            ✕
          </button>
        </div>

        <div className="klm-tines">
          {KALIMBA_NOTES.map((n, idx) => (
            <button
              key={n.key}
              type="button"
              className={`klm-tine ${activeIdx === idx ? 'active' : ''}`}
              style={{
                ['--tc' as string]: n.color,
                ['--th' as string]: `${92 - Math.abs(idx - 3.5) * 7}px`,
              }}
              onPointerDown={(e) => {
                e.preventDefault();
                pluck(idx);
              }}
            >
              <span className="klm-key">{n.key}</span>
              <b>{n.solfege}</b>
              <small>{n.label}</small>
            </button>
          ))}
        </div>

        <div className="klm-songs">
          <span>🎵 Bản nhạc nhanh:</span>
          {KALIMBA_SONGS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`klm-song-btn ${playingSong === s.id ? 'on' : ''}`}
              onClick={() => playSong(s.id)}
            >
              {s.emoji} {s.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const KALIMBA_CSS = `
.klm-anchor {
  position: fixed;
  left: 50%;
  bottom: calc(92px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 44;
  width: min(540px, 95vw);
}
.klm-card {
  padding: 13px 15px 14px;
  border-radius: 20px;
  background: linear-gradient(175deg, rgba(32, 22, 16, 0.96), rgba(12, 17, 34, 0.98));
  border: 1.5px solid rgba(250, 204, 21, 0.45);
  box-shadow: 0 22px 64px rgba(0, 0, 0, 0.78), 0 0 32px rgba(250, 204, 21, 0.14);
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: #fef3c7;
}
.klm-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.klm-title-wrap {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.klm-title-wrap b { font-size: 14px; color: #fef08a; }
.klm-title-wrap kbd {
  font-size: 10px; font-weight: 800; padding: 1px 6px; border-radius: 6px;
  background: rgba(250, 204, 21, 0.16); border: 1px solid rgba(250, 204, 21, 0.45); color: #fde047;
}
.klm-title-wrap small { font-size: 11px; color: #a7f3d0; }
.klm-close {
  width: 26px; height: 26px; border-radius: 50%; cursor: pointer;
  border: 1px solid rgba(250, 204, 21, 0.4); background: rgba(15, 23, 42, 0.85); color: #fef3c7;
}
.klm-tines {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 6px;
  align-items: start;
  padding: 6px 4px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(69, 39, 20, 0.72), rgba(36, 19, 10, 0.88));
  border: 1px solid rgba(217, 119, 6, 0.45);
}
.klm-tine {
  height: var(--th, 84px);
  touch-action: none;
  -webkit-touch-callout: none;
  user-select: none;
  display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 3px;
  padding: 6px 2px 8px; border-radius: 6px 6px 14px 14px; cursor: pointer;
  background: linear-gradient(180deg, #e2e8f0, #94a3b8);
  border: 1px solid rgba(255, 255, 255, 0.6); color: #0f172a;
  box-shadow: 0 5px 12px rgba(0, 0, 0, 0.45);
  transition: transform 0.08s ease, box-shadow 0.12s ease, background 0.1s ease;
}
.klm-tine.active, .klm-tine:active {
  transform: translateY(3px) scale(0.97);
  background: var(--tc);
  color: #020617;
  box-shadow: 0 0 18px var(--tc);
}
.klm-key { font-size: 9px; font-weight: 900; opacity: 0.7; }
.klm-tine b { font-size: 11.5px; font-weight: 900; }
.klm-tine small { font-size: 9px; font-weight: 700; opacity: 0.75; }
.klm-songs {
  display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11.5px; color: #cbd5e1;
}
.klm-song-btn {
  padding: 4px 10px; border-radius: 99px; cursor: pointer; font-size: 11px; font-weight: 800;
  background: rgba(15, 23, 42, 0.82); border: 1px solid rgba(148, 163, 184, 0.3); color: #e2e8f0;
}
.klm-song-btn.on, .klm-song-btn:hover {
  background: rgba(250, 204, 21, 0.22); border-color: #facc15; color: #fef08a;
}
@media (pointer: coarse) {
  .klm-title-wrap kbd,
  .klm-key {
    display: none;
  }
}
@media (max-width: 640px) {
  .klm-anchor {
    bottom: calc(64px + env(safe-area-inset-bottom));
    width: calc(100vw - 14px);
    max-width: 420px;
  }
  .klm-card {
    padding: 10px 9px 11px;
    gap: 8px;
    border-radius: 17px;
    max-height: calc(100dvh - 80px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    overflow-y: auto;
  }
  .klm-close {
    width: 36px;
    height: 36px;
    font-size: 13px;
  }
  .klm-tines {
    gap: 3px;
    padding: 5px 3px;
  }
  .klm-tine {
    height: calc(var(--th, 84px) * 0.88);
    padding: 5px 1px 7px;
  }
  .klm-tine b { font-size: 10.5px; }
  .klm-song-btn {
    padding: 6px 11px;
    font-size: 11.2px;
  }
}
@media (max-height: 500px) {
  .klm-anchor {
    bottom: calc(8px + env(safe-area-inset-bottom));
    width: min(460px, calc(100vw - 24px));
  }
  .klm-card {
    padding: 8px 10px 9px;
    gap: 6px;
    max-height: calc(100dvh - 16px);
  }
  .klm-tine {
    height: calc(var(--th, 84px) * 0.66);
    padding: 4px 1px 5px;
  }
}
`;
