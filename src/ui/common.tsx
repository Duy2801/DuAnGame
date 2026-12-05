import { useEffect, type ReactNode } from 'react';
import { useGame } from '../store';

export function Modal({
  title,
  onClose,
  children,
  className = '',
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className={`sheet modal ${className}`.trim()} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng">
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function Bar({
  value,
  tone = 'green',
}: {
  value: number;
  tone?: 'green' | 'gold' | 'blue' | 'red';
}) {
  const pct = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0)) * 100;
  return (
    <div className={`bar ${tone}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  if (toasts.length === 0) return null;
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <span className="toast-dot" aria-hidden="true" />
          <span className="toast-text">{t.text}</span>
        </div>
      ))}
    </div>
  );
}

/** Lời NPC dạng bong bóng thoại đầu cửa hàng */
export function Quote({ text, who }: { text: string; who: string }) {
  return (
    <div className="npc-quote">
      <p>“{text}”</p>
      <b>— {who}</b>
    </div>
  );
}
