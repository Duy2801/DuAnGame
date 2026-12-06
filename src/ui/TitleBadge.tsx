import { memo, useEffect, type CSSProperties } from 'react';
import {
  TITLE_BY_ID,
  getTitleStyle,
  type TitleDef,
  type TitleStyleId,
} from '../game/config/titles';

export type TitleBadgeSize = 'xs' | 'sm' | 'md' | 'lg';

interface TitleBadgeProps {
  /** Có thể truyền trực tiếp TitleDef hoặc titleId */
  title: TitleDef | string | null | undefined;
  size?: TitleBadgeSize;
  /** true = hiển thị ở trạng thái chưa mở khóa (có ổ khóa nhỏ nhưng vẫn hiện đặc trưng phong cách) */
  locked?: boolean;
  /** Hiển thị thêm thẻ tên phong cách ở kích thước lg */
  showStyleLabel?: boolean;
  className?: string;
  style?: CSSProperties;
}

const STYLE_TAG_ID = 'htb-title-badge-css';

function ensureTitleBadgeStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_TAG_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_TAG_ID;
  el.textContent = TITLE_BADGE_CSS;
  document.head.appendChild(el);
}

/** 12 Biểu tượng huy hiệu SVG vẽ tay độc bản tương ứng từng trường phái danh hiệu */
function TitleEmblemSvg({ styleId, size }: { styleId: TitleStyleId; size: number }) {
  switch (styleId) {
    case 'royal_crown':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M3 17.5L4.8 7.8l4.7 4.2L12 5.2l2.5 6.8 4.7-4.2L21 17.5H3Z"
            fill="url(#tbCrownG)"
            stroke="#fffbeb"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect x="4" y="18.2" width="16" height="2.4" rx="1.2" fill="#f59e0b" stroke="#fef08a" strokeWidth="0.8" />
          <circle cx="12" cy="13.8" r="1.5" fill="#f43f5e" />
          <circle cx="7.4" cy="14.7" r="1" fill="#38bdf8" />
          <circle cx="16.6" cy="14.7" r="1" fill="#38bdf8" />
          <defs>
            <linearGradient id="tbCrownG" x1="3" y1="5" x2="21" y2="19" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fef08a" />
              <stop offset="0.55" stopColor="#f59e0b" />
              <stop offset="1" stopColor="#b45309" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'champion_crest':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M7 5h10v5.5a5 5 0 0 1-10 0V5Z"
            fill="url(#tbCupG)"
            stroke="#fef3c7"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <path d="M7 6.8H4.2a2.5 2.5 0 0 0 2.5 4.2M17 6.8h2.8a2.5 2.5 0 0 1-2.5 4.2" stroke="#fde68a" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M12 15.5V19M8.5 19.5h7" stroke="#fbbf24" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M12 7.5l.8 1.8 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2.8-1.8Z" fill="#fffbeb" />
          <defs>
            <linearGradient id="tbCupG" x1="7" y1="5" x2="17" y2="16" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fde68a" />
              <stop offset="1" stopColor="#d97706" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'ocean_sovereign':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3.5v17M12 3.5l-2 2.8M12 3.5l2 2.8" stroke="#67e8f9" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6.5 6.5v3.6c0 2.8 2.4 4.4 5.5 4.4s5.5-1.6 5.5-4.4V6.5" stroke="#22d3ee" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M5.2 7.8l1.3-2 1.3 2M16.2 7.8l1.3-2 1.3 2" stroke="#e0f2fe" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4.5 19.2c2-1.5 4-1.5 6 0s4 1.5 6 0 2.5-1.2 3.2-.6" stroke="#38bdf8" strokeWidth="1.45" strokeLinecap="round" />
        </svg>
      );
    case 'dragon_inferno':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12.8 3c2.8 3.2 6.2 6.4 5.7 11.4a6.5 6.5 0 1 1-13 0c0-3 1.6-5.5 3.6-7.5-.1 1.7.7 2.6 1.4 2.9.4-2.4 1.1-4.8 2.3-6.8Z"
            fill="url(#tbFireG)"
            stroke="#fed7aa"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M12 11.5c1.5 1.5 2.7 3.2 2.4 5.2a2.6 2.6 0 1 1-5.1-.7c.3-1.8 1.3-3.1 2.7-4.5Z" fill="#fef08a" />
          <defs>
            <linearGradient id="tbFireG" x1="8" y1="3" x2="17" y2="21" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fde047" />
              <stop offset="0.45" stopColor="#fb923c" />
              <stop offset="1" stopColor="#dc2626" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'frost_aurora':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2.8v18.4M4 7.4l16 9.2M20 7.4L4 16.6" stroke="#67e8f9" strokeWidth="1.65" strokeLinecap="round" />
          <path d="M9.8 5l2.2 2 2.2-2M9.8 19l2.2-2 2.2 2M5.2 10.6l2.4-.8-.6-2.4M18.8 13.4l-2.4.8.6 2.4" stroke="#a7f3d0" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="12,8.8 14.8,10.4 14.8,13.6 12,15.2 9.2,13.6 9.2,10.4" fill="#cffafe" stroke="#22d3ee" strokeWidth="1.1" />
        </svg>
      );
    case 'cosmic_void':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="5.5" fill="url(#tbVoidG)" stroke="#e9d5ff" strokeWidth="1.3" />
          <ellipse cx="12" cy="12" rx="10" ry="3.4" transform="rotate(-24 12 12)" stroke="#c084fc" strokeWidth="1.45" />
          <path d="M12 7.8l1 2.9 2.9 1-2.9 1-1 2.9-1-2.9-2.9-1 2.9-1 1-2.9Z" fill="#fef08a" />
          <circle cx="19" cy="6.2" r="1.1" fill="#f472b6" />
          <defs>
            <radialGradient id="tbVoidG" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(10.5 10.5) rotate(45) scale(8)">
              <stop stopColor="#d8b4fe" />
              <stop offset="0.55" stopColor="#6b21a8" />
              <stop offset="1" stopColor="#1e1b4b" />
            </radialGradient>
          </defs>
        </svg>
      );
    case 'solar_eclipse':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" stroke="#f59e0b" strokeWidth="1.6" strokeDasharray="2 1.6" opacity="0.85" />
          <circle cx="12" cy="12" r="5.6" fill="#1e1b4b" stroke="#fde047" strokeWidth="1.4" />
          <path d="M13.8 7.2a5 5 0 1 0 3.3 8.1 4.2 4.2 0 1 1-3.3-8.1Z" fill="#fbbf24" />
        </svg>
      );
    case 'imperial_jade':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polygon points="12,3 20,12 12,21 4,12" fill="url(#tbJadeG)" stroke="#fde68a" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="12,6.8 16.5,12 12,17.2 7.5,12" fill="#064e3b" stroke="#6ee7b7" strokeWidth="1.1" />
          <circle cx="12" cy="12" r="1.8" fill="#fef08a" />
          <defs>
            <linearGradient id="tbJadeG" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
              <stop stopColor="#34d399" />
              <stop offset="1" stopColor="#047857" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'pearl_radiance':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 15.5C4 9.8 7.8 6 12 6s8 3.8 8 9.5l-2.8 3H6.8L4 15.5Z" fill="url(#tbShellG)" stroke="#fbcfe8" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M12 6v6M8 7.8l2 5M16 7.8l-2 5" stroke="#fdf2f8" strokeWidth="1" opacity="0.65" />
          <circle cx="12" cy="14.2" r="3.4" fill="url(#tbPearlG)" stroke="#fffbeb" strokeWidth="1.1" />
          <defs>
            <linearGradient id="tbShellG" x1="4" y1="6" x2="20" y2="19" gradientUnits="userSpaceOnUse">
              <stop stopColor="#f472b6" />
              <stop offset="1" stopColor="#9d174d" />
            </linearGradient>
            <radialGradient id="tbPearlG" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(11 13) scale(4.5)">
              <stop stopColor="#ffffff" />
              <stop offset="0.6" stopColor="#fef3c7" />
              <stop offset="1" stopColor="#f9a8d4" />
            </radialGradient>
          </defs>
        </svg>
      );
    case 'prism_mutation':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polygon points="12,2.8 20.2,12 12,21.2 3.8,12" fill="url(#tbPrismG)" stroke="#ffffff" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M12 2.8v18.4M3.8 12h16.4" stroke="#ffffff" strokeWidth="1" opacity="0.6" />
          <circle cx="12" cy="12" r="2.2" fill="#fffbeb" />
          <defs>
            <linearGradient id="tbPrismG" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
              <stop stopColor="#22d3ee" />
              <stop offset="0.38" stopColor="#c084fc" />
              <stop offset="0.72" stopColor="#f43f5e" />
              <stop offset="1" stopColor="#facc15" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'forge_ember':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 11h14l-2 4.2H7L5 11Z" fill="url(#tbAnvilG)" stroke="#fed7aa" strokeWidth="1.25" strokeLinejoin="round" />
          <path d="M9 15.2l-1.5 4.3h9L15 15.2" fill="#7c2d12" stroke="#fb923c" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M12 4l1.2 2.4 2.6.4-1.9 1.7.5 2.5-2.4-1.3-2.4 1.3.5-2.5-1.9-1.7 2.6-.4L12 4Z" fill="#fde047" />
          <defs>
            <linearGradient id="tbAnvilG" x1="5" y1="11" x2="19" y2="16" gradientUnits="userSpaceOnUse">
              <stop stopColor="#f97316" />
              <stop offset="1" stopColor="#9a3412" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'duel_lightning':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M13.5 2.8L5.2 13.2h5.6l-1.3 8 8.8-10.8h-5.6l.8-7.6Z"
            fill="url(#tbBoltG)"
            stroke="#e0f2fe"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <defs>
            <linearGradient id="tbBoltG" x1="6" y1="3" x2="18" y2="21" gradientUnits="userSpaceOnUse">
              <stop stopColor="#bae6fd" />
              <stop offset="0.5" stopColor="#38bdf8" />
              <stop offset="1" stopColor="#f43f5e" />
            </linearGradient>
          </defs>
        </svg>
      );
  }
}

export const TitleBadge = memo(function TitleBadge({
  title,
  size = 'sm',
  locked = false,
  showStyleLabel = false,
  className = '',
  style,
}: TitleBadgeProps) {
  useEffect(() => {
    ensureTitleBadgeStyles();
  }, []);

  const def = typeof title === 'string' ? TITLE_BY_ID[title] : title;
  if (!def) return null;
  const meta = getTitleStyle(def);
  const iconPx = size === 'lg' ? 20 : size === 'md' ? 16 : size === 'sm' ? 14 : 12;

  return (
    <span
      className={`htb-tb tb-${meta.id} sz-${size} ${locked ? 'is-locked' : ''} ${def.tier === 'mythic' ? 'is-mythic' : ''} ${className}`.trim()}
      style={
        {
          ['--tb-a' as string]: meta.accent,
          ['--tb-b' as string]: meta.secondary,
          ...style,
        } as CSSProperties
      }
      title={`${def.name} · ${meta.label} — ${def.desc}`}
    >
      <span className="htb-tb-sheen" aria-hidden="true" />
      <span className="htb-tb-ico">
        <TitleEmblemSvg styleId={meta.id} size={iconPx} />
      </span>
      <span className="htb-tb-txt">{def.name}</span>
      {showStyleLabel && <em className="htb-tb-style">{meta.label}</em>}
      {locked && (
        <span className="htb-tb-lock" aria-hidden="true">
          🔒
        </span>
      )}
    </span>
  );
});

const TITLE_BADGE_CSS = `
.htb-tb {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  flex-shrink: 1;
  overflow: hidden;
  vertical-align: middle;
  font-family: var(--font-display, var(--font-ui, system-ui, sans-serif));
  font-weight: 900;
  letter-spacing: 0.015em;
  line-height: 1.15;
  white-space: nowrap;
  user-select: none;
  box-sizing: border-box;
}

.htb-tb.sz-xs { padding: 2px 7px 2px 5px; font-size: 10.5px; gap: 4px; }
.htb-tb.sz-sm { padding: 4px 10px 4px 7px; font-size: 12px; gap: 5px; }
.htb-tb.sz-md { padding: 5px 13px 5px 9px; font-size: 13px; gap: 6px; }
.htb-tb.sz-lg { padding: 8px 16px 8px 11px; font-size: 15.5px; gap: 8px; }

.htb-tb-ico {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.55));
}

.htb-tb-txt {
  position: relative;
  z-index: 2;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.htb-tb-style {
  position: relative;
  z-index: 2;
  font-style: normal;
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: rgba(255, 255, 255, 0.88);
}

.htb-tb-lock {
  position: relative;
  z-index: 2;
  font-size: 0.85em;
  opacity: 0.9;
}

.htb-tb-sheen {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0;
}

.htb-tb.is-locked {
  filter: saturate(0.42) brightness(0.76);
  opacity: 0.82;
}

/* ============ 1. HOÀNG GIA ĐỘC TÔN (Khung vát kim cương vàng ròng + ánh kim quét) ============ */
.htb-tb.tb-royal_crown {
  border-radius: 4px;
  clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%);
  padding-left: 11px;
  padding-right: 12px;
  background: linear-gradient(135deg, #451a03 0%, #92400e 42%, #78350f 65%, #451a03 100%);
  box-shadow: inset 0 0 0 1.5px rgba(253, 224, 71, 0.88), 0 0 18px rgba(245, 158, 11, 0.42);
  color: #fef9c3;
  text-shadow: 0 1px 6px rgba(245, 158, 11, 0.65);
}
.htb-tb.tb-royal_crown.sz-xs {
  clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 50%, calc(100% - 5px) 100%, 5px 100%, 0 50%);
  padding: 2px 8px 2px 7px;
}
.htb-tb.tb-royal_crown:not(.is-locked) .htb-tb-sheen {
  opacity: 0.65;
  background: linear-gradient(110deg, transparent 22%, rgba(254, 249, 195, 0.55) 48%, transparent 72%);
  background-size: 240% 100%;
  animation: htbTbSweep 3.2s linear infinite;
}

/* ============ 2. NGUYỆT QUẾ VINH QUANG (Khung vòm huy chương vàng đồng) ============ */
.htb-tb.tb-champion_crest {
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(41, 28, 10, 0.95), rgba(113, 63, 18, 0.88), rgba(30, 41, 59, 0.95));
  border: 1.5px solid rgba(251, 191, 36, 0.72);
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.4), 0 4px 12px rgba(217, 119, 6, 0.25);
  color: #fef3c7;
}

/* ============ 3. THỦY THẦN BIỂN SÂU (Khung sóng lam ngọc bích + vệt nước phát quang) ============ */
.htb-tb.tb-ocean_sovereign {
  border-radius: 14px 4px 14px 4px;
  background: linear-gradient(125deg, #06283d 0%, #0e5a78 48%, #07324d 100%);
  border: 1.5px solid rgba(34, 211, 238, 0.78);
  box-shadow: inset 0 -2px 0 rgba(56, 189, 248, 0.52), 0 0 16px rgba(6, 182, 212, 0.34);
  color: #cffafe;
  text-shadow: 0 1px 8px rgba(34, 211, 238, 0.55);
}
.htb-tb.tb-ocean_sovereign:not(.is-locked) .htb-tb-sheen {
  opacity: 0.45;
  background: linear-gradient(100deg, transparent 18%, rgba(165, 243, 252, 0.45) 50%, transparent 80%);
  background-size: 220% 100%;
  animation: htbTbSweep 4s ease-in-out infinite;
}

/* ============ 4. LONG VIÊM PHƯỢNG HỎA (Khung lưỡi lửa vát chéo đỏ cam rực) ============ */
.htb-tb.tb-dragon_inferno {
  border-radius: 5px 14px 5px 14px;
  background: linear-gradient(130deg, #450a0a 0%, #b91c1c 45%, #c2410c 82%, #431407 100%);
  border: 1.5px solid rgba(251, 146, 60, 0.88);
  box-shadow: inset 0 1px 0 rgba(254, 215, 170, 0.55), 0 0 18px rgba(239, 68, 68, 0.42);
  color: #ffedd5;
  text-shadow: 0 1px 8px rgba(249, 115, 22, 0.72);
}
.htb-tb.tb-dragon_inferno:not(.is-locked) .htb-tb-sheen {
  opacity: 0.5;
  background: linear-gradient(115deg, transparent 25%, rgba(254, 240, 138, 0.48) 50%, transparent 75%);
  background-size: 240% 100%;
  animation: htbTbSweep 2.6s linear infinite;
}

/* ============ 5. HÀN BĂNG CỰC QUANG (Khung lục giác băng tinh xanh cực quang) ============ */
.htb-tb.tb-frost_aurora {
  border-radius: 3px;
  clip-path: polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 7px 100%, 0 calc(100% - 7px), 0 7px);
  padding-left: 10px;
  padding-right: 11px;
  background: linear-gradient(135deg, #042f2e 0%, #0e7490 48%, #065f46 100%);
  box-shadow: inset 0 0 0 1.5px rgba(103, 232, 249, 0.85), 0 0 16px rgba(45, 212, 191, 0.36);
  color: #ecfeff;
  text-shadow: 0 1px 7px rgba(103, 232, 249, 0.65);
}
.htb-tb.tb-frost_aurora.sz-xs {
  clip-path: polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px);
  padding: 2px 8px 2px 7px;
}

/* ============ 6. TINH VÂN HỐ ĐEN (Khung thiên hà tím sâu viền tinh tú) ============ */
.htb-tb.tb-cosmic_void {
  border-radius: 999px;
  background: linear-gradient(125deg, #1e103d 0%, #581c87 48%, #831843 85%, #1e1b4b 100%);
  border: 1.5px solid rgba(192, 132, 252, 0.86);
  box-shadow: inset 0 0 12px rgba(244, 114, 182, 0.35), 0 0 18px rgba(168, 85, 247, 0.45);
  color: #f5d0fe;
  text-shadow: 0 1px 8px rgba(216, 180, 254, 0.65);
}
.htb-tb.tb-cosmic_void:not(.is-locked) .htb-tb-sheen {
  opacity: 0.55;
  background: linear-gradient(105deg, transparent 20%, rgba(244, 114, 182, 0.45) 46%, rgba(192, 132, 252, 0.45) 56%, transparent 80%);
  background-size: 250% 100%;
  animation: htbTbSweep 3.8s linear infinite;
}

/* ============ 7. NHẬT THỰC NGUYỆT ẢNH (Khung vàng-đen-tím huyền bí) ============ */
.htb-tb.tb-solar_eclipse {
  border-radius: 16px 16px 4px 4px;
  background: linear-gradient(135deg, #17132e 0%, #4c1d95 45%, #92400e 100%);
  border: 1.5px solid rgba(251, 191, 36, 0.8);
  box-shadow: inset 0 1px 0 rgba(253, 224, 71, 0.45), 0 0 15px rgba(245, 158, 11, 0.34);
  color: #fef3c7;
  text-shadow: 0 1px 7px rgba(245, 158, 11, 0.55);
}

/* ============ 8. HOÀNG TRIỀU NGỌC BÍCH (Khung cổ phong ngọc lục bảo viền chỉ vàng) ============ */
.htb-tb.tb-imperial_jade {
  border-radius: 6px;
  background: linear-gradient(135deg, #052e16 0%, #047857 52%, #064e3b 100%);
  border: 1.5px solid rgba(250, 204, 21, 0.78);
  box-shadow: inset 0 0 0 1px rgba(52, 211, 153, 0.45), 0 0 14px rgba(16, 185, 129, 0.32);
  color: #ecfdf5;
  text-shadow: 0 1px 6px rgba(52, 211, 153, 0.5);
}

/* ============ 9. NGỌC TRAI XÀ CỪ (Khung tròn mềm ánh xà cừ hồng đào – vàng kem) ============ */
.htb-tb.tb-pearl_radiance {
  border-radius: 999px;
  background: linear-gradient(130deg, #500724 0%, #9d174d 45%, #b45309 100%);
  border: 1.5px solid rgba(251, 207, 232, 0.85);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5), 0 0 15px rgba(244, 114, 182, 0.35);
  color: #fff1f2;
  text-shadow: 0 1px 6px rgba(249, 168, 212, 0.6);
}

/* ============ 10. DỊ BIẾN QUANG PHỔ (Khung tinh thể đa sắc chuyển màu liên tục!) ============ */
.htb-tb.tb-prism_mutation {
  border-radius: 10px;
  background: linear-gradient(120deg, #0c4a6e, #6b21a8, #be123c, #b45309, #0c4a6e);
  background-size: 260% 100%;
  border: 1.5px solid rgba(255, 255, 255, 0.72);
  box-shadow: 0 0 18px rgba(232, 121, 249, 0.42);
  color: #ffffff;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.6);
}
.htb-tb.tb-prism_mutation:not(.is-locked) {
  animation: htbTbPrism 5s linear infinite;
}

/* ============ 11. LÒ RÈN THẦN KHÍ (Khung đe thép sắc cạnh viền lửa rèn) ============ */
.htb-tb.tb-forge_ember {
  border-radius: 4px;
  background: linear-gradient(135deg, #1c1917 0%, #44403c 45%, #7c2d12 100%);
  border: 1.5px solid rgba(251, 146, 60, 0.82);
  box-shadow: inset 0 -2px 0 rgba(234, 88, 12, 0.65), 0 0 14px rgba(234, 88, 12, 0.32);
  color: #fef3c7;
  text-shadow: 0 1px 5px rgba(234, 88, 12, 0.6);
}

/* ============ 12. LÔI ĐÌNH CHIẾN THẦN (Khung vát lưỡi kiếm sấm sét xanh-đỏ) ============ */
.htb-tb.tb-duel_lightning {
  border-radius: 3px;
  clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
  padding-left: 10px;
  padding-right: 11px;
  background: linear-gradient(125deg, #0f172a 0%, #1d4ed8 50%, #9f1239 100%);
  box-shadow: inset 0 0 0 1.5px rgba(125, 211, 252, 0.85), 0 0 16px rgba(59, 130, 246, 0.42);
  color: #e0f2fe;
  text-shadow: 0 1px 7px rgba(56, 189, 248, 0.72);
}
.htb-tb.tb-duel_lightning.sz-xs {
  clip-path: polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%);
  padding: 2px 8px 2px 7px;
}

@media (max-width: 540px) {
  .htb-tb.sz-lg { padding: 6px 11px 6px 9px; font-size: 13px; gap: 5px; }
  .htb-tb.sz-md { padding: 4px 10px 4px 8px; font-size: 12px; gap: 5px; }
  .htb-tb.sz-sm { padding: 3px 8px 3px 6px; font-size: 11.2px; gap: 4px; }
  .htb-tb.sz-xs { padding: 1.5px 6px 1.5px 5px; font-size: 9.8px; gap: 3px; }
  .htb-tb-style { font-size: 8.8px; padding: 1.5px 5px; flex-shrink: 0; }
}

@keyframes htbTbSweep {
  0% { background-position: 160% 0; }
  100% { background-position: -80% 0; }
}

@keyframes htbTbPrism {
  0% { background-position: 0% 50%; }
  100% { background-position: 260% 50%; }
}

@media (prefers-reduced-motion: reduce) {
  .htb-tb, .htb-tb-sheen { animation: none !important; }
}
`;
