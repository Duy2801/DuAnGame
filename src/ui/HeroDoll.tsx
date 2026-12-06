import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  FRAME_H,
  FRAME_W,
  drawPetVector,
  drawWingsVector,
  type AvatarExpr,
  type AvatarLook,
  type AvatarPose,
  type Dir,
} from '../art/avatar';
import { isPlayableChibiId, resolveChibiId, type ChibiSpriteId } from '../art/chibiSprites';
import { paperDollSignature } from '../art/paperDoll';
import { weaponIconURL } from '../art/rodArt';
import { ROD_BY_ID } from '../game/config/shops';
import { kindOf } from '../game/logic/hotbar';
import { AvatarView } from './AvatarView';

export type DollView = Dir | 'left';

const TURN_ORDER: DollView[] = ['down', 'side', 'up', 'left'];

const RARITY_AURA_COLORS: Record<string, string> = {
  N: '',
  R: '#38bdf8',
  SR: '#a855f7',
  SSR: '#f59e0b',
  UR: '#ec4899',
  MYTHIC: '#22d3ee',
};

type AuraTier = 'none' | 'custom' | 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC';

function resolveAuraMeta(aura?: string | null): { color: string; tier: AuraTier; ringSecondary: string; moteCount: number } | null {
  if (!aura) return null;
  const trimmed = aura.trim();
  if (!trimmed) return null;
  const up = trimmed.toUpperCase();
  if (up in RARITY_AURA_COLORS) {
    const col = RARITY_AURA_COLORS[up];
    if (!col) return null;
    if (up === 'MYTHIC') return { color: '#22d3ee', tier: 'MYTHIC', ringSecondary: '#c084fc', moteCount: 8 };
    if (up === 'UR') return { color: '#ec4899', tier: 'UR', ringSecondary: '#fde047', moteCount: 6 };
    if (up === 'SSR') return { color: '#f59e0b', tier: 'SSR', ringSecondary: '#fef08a', moteCount: 4 };
    if (up === 'SR') return { color: '#a855f7', tier: 'SR', ringSecondary: '#e9d5ff', moteCount: 2 };
    return { color: col, tier: 'R', ringSecondary: '#bae6fd', moteCount: 0 };
  }
  // Cho phép truyền trực tiếp mã màu hex của bậc hiếm (ví dụ RARITY_COLOR[r] từ Wardrobe/CharacterView)
  const low = trimmed.toLowerCase();
  if (low === '#22d3ee' || low === '#06b6d4' || low === '#00f5d4') {
    return { color: trimmed, tier: 'MYTHIC', ringSecondary: '#c084fc', moteCount: 8 };
  }
  if (low === '#ec4899' || low === '#f43f5e' || low === '#e11d48' || low === '#f472b6') {
    return { color: trimmed, tier: 'UR', ringSecondary: '#fde047', moteCount: 6 };
  }
  if (low === '#f59e0b' || low === '#eab308' || low === '#fbbf24') {
    return { color: trimmed, tier: 'SSR', ringSecondary: '#fef08a', moteCount: 4 };
  }
  return { color: trimmed, tier: 'custom', ringSecondary: '#ffffff', moteCount: 0 };
}

const AURA_ORBIT_MOTES = Array.from({ length: 8 }, (_, i) => ({
  angle: i * 45,
  size: i % 2 === 0 ? 11 : 8,
  delay: i * 0.32,
}));

const SPARKLE_RAYS: { x: number; y: number; dx: number; dy: number; size: number; delay: number; col: string }[] = [
  { x: 50, y: 42, dx: -56, dy: -46, size: 15, delay: 0, col: '#fef08a' },
  { x: 50, y: 42, dx: 58, dy: -42, size: 14, delay: 40, col: '#67e8f9' },
  { x: 50, y: 50, dx: -64, dy: 8, size: 12, delay: 75, col: '#f9a8d4' },
  { x: 50, y: 50, dx: 64, dy: 12, size: 13, delay: 55, col: '#fef08a' },
  { x: 50, y: 36, dx: 0, dy: -62, size: 16, delay: 20, col: '#ffffff' },
  { x: 50, y: 60, dx: -44, dy: 44, size: 11, delay: 90, col: '#67e8f9' },
  { x: 50, y: 60, dx: 46, dy: 42, size: 11, delay: 110, col: '#f9a8d4' },
  { x: 50, y: 46, dx: -26, dy: -56, size: 10, delay: 65, col: '#fde047' },
  { x: 50, y: 46, dx: 30, dy: -54, size: 10, delay: 85, col: '#c4b5fd' },
];

const HERO_DOLL_KEYFRAMES = `
@keyframes hdAuraPulse {
  0%, 100% { transform: translate(-50%, -50%) scale(0.95); opacity: 0.56; }
  50% { transform: translate(-50%, -50%) scale(1.06); opacity: 0.88; }
}
@keyframes hdAuraSpin {
  0% { transform: translate(-50%, -50%) rotate(0deg); }
  100% { transform: translate(-50%, -50%) rotate(360deg); }
}
@keyframes hdAuraSpinRev {
  0% { transform: translate(-50%, -50%) rotate(360deg); }
  100% { transform: translate(-50%, -50%) rotate(0deg); }
}
@keyframes hdMoteTwinkle {
  0%, 100% { transform: scale(0.72); opacity: 0.55; }
  50% { transform: scale(1.25); opacity: 1; }
}
@keyframes hdRingPop {
  0% { transform: translate(-50%, -50%) scale(0.45); opacity: 0.92; }
  100% { transform: translate(-50%, -50%) scale(1.38); opacity: 0; }
}
@keyframes hdSparkleFly {
  0% { transform: translate(-50%, -50%) scale(0.2) rotate(0deg); opacity: 0; }
  22% { opacity: 1; }
  100% { transform: translate(calc(-50% + var(--hd-dx)), calc(-50% + var(--hd-dy))) scale(1.1) rotate(95deg); opacity: 0; }
}
`;

let heroDollStyleInjected = false;
function ensureHeroDollStyles() {
  if (heroDollStyleInjected || typeof document === 'undefined') return;
  heroDollStyleInjected = true;
  if (document.getElementById('htb-herodoll-kf')) return;
  const el = document.createElement('style');
  el.id = 'htb-herodoll-kf';
  el.textContent = HERO_DOLL_KEYFRAMES;
  document.head.appendChild(el);
}

/** Canvas vẽ cánh vector vỗ êm mượt HiDPI phía sau vai nhân vật 2D Chibi */
const WingsCanvas = memo(function WingsCanvas({ wingsId, view, scale }: { wingsId: string; view: DollView; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = Math.round(FRAME_W * scale * 1.48);
  const h = Math.round(FRAME_H * scale * 0.68);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    el.width = Math.max(1, Math.round(w * dpr));
    el.height = Math.max(1, Math.round(h * dpr));
    const ctx = el.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const t0 = performance.now();
    let lastDraw = t0;

    const draw = (now: number) => {
      const elapsed = (now - t0) / 1000;
      const flap = Math.sin(elapsed * 3.6);
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.save();
      ctx.translate(el.width / 2, el.height * 0.54);
      if (view === 'left') ctx.scale(-1, 1);
      drawWingsVector(ctx, wingsId, 0, 0, scale * dpr * 0.88, flap);
      ctx.restore();
    };
    draw(t0);
    const loop = (now: number) => {
      if (!document.hidden && now - lastDraw >= 34) {
        lastDraw = now;
        draw(now);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [wingsId, view, scale, w, h]);

  return (
    <canvas
      ref={ref}
      style={{
        position: 'absolute',
        left: '50%',
        top: '57%',
        transform: 'translate(-50%, -50%)',
        width: w,
        height: h,
        zIndex: 1,
        opacity: 0.98,
        pointerEvents: 'none',
      }}
    />
  );
});

/** Canvas vẽ thú cưng vector nhún nhảy sinh động bên chân cần thủ */
const PetCanvas = memo(function PetCanvas({
  petId,
  scale,
  onLeft,
}: {
  petId: string;
  scale: number;
  onLeft: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sz = Math.round(scale * 13.5);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    el.width = Math.max(1, Math.round(sz * dpr));
    el.height = Math.max(1, Math.round(sz * dpr));
    const ctx = el.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const t0 = performance.now();
    let lastDraw = t0;

    const draw = (now: number) => {
      const elapsed = (now - t0) / 1000;
      ctx.clearRect(0, 0, el.width, el.height);
      drawPetVector(ctx, petId, el.width / 2, el.height * 0.62, (sz * dpr) / 20, elapsed * 4.2);
    };
    draw(t0);
    const loop = (now: number) => {
      if (!document.hidden && now - lastDraw >= 34) {
        lastDraw = now;
        draw(now);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [petId, sz]);

  return (
    <canvas
      ref={ref}
      style={{
        position: 'absolute',
        ...(onLeft ? { left: -Math.round(sz * 0.42) } : { right: -Math.round(sz * 0.42) }),
        bottom: 0,
        width: sz,
        height: sz,
        zIndex: 4,
        pointerEvents: 'none',
      }}
    />
  );
});

export interface HeroDollProps {
  look: AvatarLook;
  chibiId?: ChibiSpriteId;
  tone?: number;
  held?: string | null;
  pet?: string | null;
  wings?: string | null;
  scale?: number;
  dir?: DollView;
  onDirChange?: (d: DollView) => void;
  walk?: boolean;
  /** Bật dáng chạy nhanh (sprint) năng động */
  sprint?: boolean;
  pose?: AvatarPose;
  expr?: AvatarExpr;
  /** Chế độ thu phóng sân khấu: 'full' (toàn thân) | 'closeup' (cận cảnh đầu & vai để soi mũ/kính/trang sức) */
  zoom?: 'full' | 'closeup';
  /** Tăng / đổi giá trị để kích hoạt hiệu ứng lấp lánh thay đồ (cũng tự động kích hoạt khi đổi trang phục!) */
  sparkleKey?: number | string;
  /** Hào quang phẩm cấp phía sau nhân vật (truyền mã màu hex hoặc 'SR' | 'SSR' | 'UR' | 'MYTHIC') */
  rarityAura?: string | null;
  /** Hiển thị mannequin gốc chưa mặc đồ */
  baseOnly?: boolean;
  showControls?: boolean;
  showPoseToggle?: boolean;
}

const GLASS_TURN_BTN: CSSProperties = {
  position: 'relative',
  zIndex: 6,
  width: 34,
  height: 34,
  borderRadius: '50%',
  border: '1px solid rgba(255, 255, 255, 0.22)',
  background: 'rgba(15, 23, 42, 0.42)',
  backdropFilter: 'blur(8px)',
  WebkitBackdropFilter: 'blur(8px)',
  color: '#f8fafc',
  fontSize: 12,
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
  flexShrink: 0,
  transition: 'background 0.16s ease, transform 0.16s ease',
};

/**
 * Sân khấu trưng bày nhân vật 2D Chibi đa khớp Hybrid Studio Paper-Doll:
 * - Xoay trọn 4 hướng thật (`down` → `side` → `up` [sau lưng thật!] → `left`)
 * - Hỗ trợ chế độ `zoom="closeup"` soi cận cảnh mũ/kính/khuyên tai/vòng cổ mượt mà
 * - Tự động bung hiệu ứng sao lấp lánh thay đồ (`sparkleKey` hoặc khi đổi trang phục) + hào quang phẩm cấp `rarityAura`
 * - Cánh vector vỗ mềm (zIndex 1) + Thú cưng nhún nhảy bên chân (zIndex 4) + Cần câu gắn trực tiếp khớp tay!
 */
export const HeroDoll = memo(function HeroDoll({
  look,
  chibiId,
  tone: _tone,
  held,
  pet,
  wings,
  scale = 4.6,
  dir: controlledDir,
  onDirChange,
  walk: controlledWalk,
  sprint: controlledSprint,
  pose: controlledPose,
  expr = 'normal',
  zoom = 'full',
  sparkleKey,
  rarityAura = null,
  baseOnly = false,
  showControls = true,
  showPoseToggle = false,
}: HeroDollProps) {
  ensureHeroDollStyles();
  const [innerDir, setInnerDir] = useState<DollView>('down');
  const [innerMode, setInnerMode] = useState<'idle' | 'walk' | 'sprint' | 'cast' | 'reel'>('idle');
  const [burstId, setBurstId] = useState(0);

  const view: DollView = controlledDir ?? innerDir;
  const walk = controlledWalk ?? innerMode === 'walk';
  const sprint = controlledSprint ?? innerMode === 'sprint';
  const pose: AvatarPose = controlledPose ?? (innerMode === 'sprint' ? 'walk' : innerMode);

  const resolvedId = chibiId ?? resolveChibiId(look);
  const outfitSig = useMemo(() => {
    const baseSig = isPlayableChibiId(resolvedId) ? paperDollSignature(resolvedId, look) : resolvedId;
    return `${baseSig}|${wings ?? look.wings ?? ''}|${pet ?? look.pet ?? ''}|${baseOnly ? 'base' : 'full'}`;
  }, [resolvedId, look, wings, pet, baseOnly]);

  const prevSigRef = useRef<string>(outfitSig);
  const prevSparkleRef = useRef<number | string | undefined>(sparkleKey);

  useEffect(() => {
    const outfitChanged = prevSigRef.current !== outfitSig;
    const keyChanged = sparkleKey !== undefined && prevSparkleRef.current !== sparkleKey;
    prevSigRef.current = outfitSig;
    prevSparkleRef.current = sparkleKey;

    if (outfitChanged || keyChanged) {
      setBurstId((n) => n + 1);
      const timer = window.setTimeout(() => {
        setBurstId((cur) => (cur > 0 ? 0 : cur));
      }, 760);
      return () => window.clearTimeout(timer);
    }
  }, [outfitSig, sparkleKey]);

  const stepTurn = (delta: 1 | -1) => {
    const idx = TURN_ORDER.indexOf(view);
    const cur = idx >= 0 ? idx : 0;
    const next = TURN_ORDER[(cur + delta + TURN_ORDER.length) % TURN_ORDER.length];
    if (onDirChange) onDirChange(next);
    else setInnerDir(next);
  };

  const stageW = Math.round(FRAME_W * scale);
  const stageH = Math.round(FRAME_H * scale);

  const k = kindOf(held ?? null);
  const isRod = !!held && (k === 'rod' || !!ROD_BY_ID[held]);
  const heldRodId = isRod && held && !baseOnly ? held : null;
  const isWeapon = !!held && !isRod && !baseOnly && k === 'weapon';

  const activeWings = baseOnly ? null : (wings ?? look.wings ?? null);
  const activePet = baseOnly ? null : (pet ?? look.pet ?? null);
  const isLeft = view === 'left';
  const isCloseup = zoom === 'closeup';
  const auraMeta = resolveAuraMeta(rarityAura);
  const auraColor = auraMeta?.color ?? null;

  // Bù dịch ngang đúng 6% chiều rộng canvas khi cầm cần để đôi giày luôn nằm chính giữa sân khấu/bệ đỡ
  const avatarCanvasW = heldRodId ? Math.round((FRAME_W + 24) * scale) : stageW;
  const avatarCanvasH = heldRodId ? Math.round((FRAME_H + 4) * scale) : stageH;
  const rodCenterOffsetX = heldRodId
    ? isLeft
      ? -Math.round(avatarCanvasW * 0.06)
      : Math.round(avatarCanvasW * 0.06)
    : 0;
  // Bù phần đệm 6% dưới groundY của canvas để đế giày chạm sát cạnh dưới HeroDoll (0px khoảng hở)
  const footFlushBottom = -Math.round(avatarCanvasH * 0.06);

  return (
    <div
      className="doll"
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        padding: 0,
        margin: 0,
        border: 'none',
        background: 'transparent',
      }}
    >
      <div
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          padding: 0,
          overflow: isCloseup ? 'hidden' : 'visible',
          borderRadius: isCloseup ? 16 : undefined,
        }}
      >
        {showControls && (
          <button
            type="button"
            className="doll-turn l"
            style={GLASS_TURN_BTN}
            onClick={() => stepTurn(-1)}
            aria-label="Xoay trái"
            title="Xoay hướng (Trước / Phải / Sau / Trái)"
          >
            ◀
          </button>
        )}

        <div
          className="doll-stage"
          style={{
            position: 'relative',
            width: stageW,
            height: stageH,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            overflow: 'visible',
            animation: 'none',
            transformOrigin: '50% 24%',
            transform: isCloseup ? 'scale(1.68) translateY(8%)' : 'scale(1) translateY(0)',
            transition: 'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Hào quang phẩm cấp + vòng tinh tú xoay & hạt sáng bay quanh cho đồ SSR / UR / MYTHIC */}
          {auraMeta && (
            <>
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '52%',
                  width: Math.round(stageW * 1.38),
                  height: Math.round(stageW * 1.38),
                  borderRadius: '50%',
                  background:
                    auraMeta.tier === 'MYTHIC'
                      ? `radial-gradient(circle, ${auraMeta.color}4e 0%, ${auraMeta.ringSecondary}28 40%, transparent 72%)`
                      : `radial-gradient(circle, ${auraMeta.color}48 0%, ${auraMeta.color}1e 42%, transparent 72%)`,
                  zIndex: 0,
                  pointerEvents: 'none',
                  willChange: 'transform, opacity',
                  animation: 'hdAuraPulse 2.8s ease-in-out infinite',
                }}
              />
              {(auraMeta.tier === 'SSR' || auraMeta.tier === 'UR' || auraMeta.tier === 'MYTHIC') && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '52%',
                    width: Math.round(stageW * 1.18),
                    height: Math.round(stageW * 1.18),
                    borderRadius: '50%',
                    border: `1.5px dashed ${auraMeta.color}88`,
                    boxShadow: `0 0 18px ${auraMeta.color}44, inset 0 0 14px ${auraMeta.ringSecondary}33`,
                    zIndex: 0,
                    pointerEvents: 'none',
                    animation: 'hdAuraSpin 16s linear infinite',
                  }}
                />
              )}
              {(auraMeta.tier === 'UR' || auraMeta.tier === 'MYTHIC') && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '52%',
                    width: Math.round(stageW * 0.96),
                    height: Math.round(stageW * 0.96),
                    borderRadius: '50%',
                    border: `1px solid ${auraMeta.ringSecondary}77`,
                    zIndex: 0,
                    pointerEvents: 'none',
                    animation: 'hdAuraSpinRev 12s linear infinite',
                  }}
                />
              )}
              {auraMeta.moteCount > 0 && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '52%',
                    width: Math.round(stageW * 1.2),
                    height: Math.round(stageW * 1.2),
                    zIndex: 0,
                    pointerEvents: 'none',
                    animation: 'hdAuraSpin 14s linear infinite',
                  }}
                >
                  {AURA_ORBIT_MOTES.slice(0, auraMeta.moteCount).map((m, i) => {
                    const rad = (((i * 360) / auraMeta.moteCount) * Math.PI) / 180;
                    const rx = 50 + Math.cos(rad) * 48;
                    const ry = 50 + Math.sin(rad) * 48;
                    const moteCol = i % 2 === 0 ? auraMeta.ringSecondary : auraMeta.color;
                    return (
                      <svg
                        key={i}
                        width={m.size}
                        height={m.size}
                        viewBox="0 0 24 24"
                        style={{
                          position: 'absolute',
                          left: `${rx}%`,
                          top: `${ry}%`,
                          marginLeft: -m.size / 2,
                          marginTop: -m.size / 2,
                          filter: `drop-shadow(0 0 5px ${moteCol})`,
                          animation: `hdMoteTwinkle 2.1s ease-in-out ${m.delay}s infinite`,
                        }}
                      >
                        <path
                          d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z"
                          fill={moteCol}
                        />
                      </svg>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Cánh vector vỗ mềm mại phía sau vai */}
          {activeWings && <WingsCanvas wingsId={activeWings} view={view} scale={scale} />}

          {/* Vũ khí hệ cũ (chỉ dùng nếu không phải cần câu) */}
          {isWeapon && held && (
            <img
              className="doll-held"
              src={weaponIconURL(held)}
              alt=""
              draggable={false}
              style={{
                width: Math.round(scale * 14),
                height: Math.round(scale * 14),
                right: isLeft ? undefined : -Math.round(scale * 3.2),
                left: isLeft ? -Math.round(scale * 3.2) : undefined,
                top: Math.round(stageH * 0.52),
                transform: isLeft ? 'scaleX(-1)' : undefined,
              }}
            />
          )}

          {/* Nhân vật 2D Chibi đa khớp Hybrid Studio Paper-Doll + cần câu gắn trực tiếp khớp tay */}
          <div
            style={{
              position: 'relative',
              zIndex: 3,
              lineHeight: 0,
              flexShrink: 0,
              pointerEvents: 'none',
              marginBottom: footFlushBottom,
              transform: rodCenterOffsetX ? `translateX(${rodCenterOffsetX}px)` : undefined,
            }}
          >
            <AvatarView
              look={look}
              chibiId={chibiId}
              scale={scale}
              dir={view}
              walk={walk}
              sprint={sprint}
              pose={pose}
              expr={expr}
              rodId={heldRodId}
              baseOnly={baseOnly}
              showShadow
            />
          </div>

          {/* Thú cưng vector nhún nhảy bên chân (ẩn khi soi cận cảnh đầu) */}
          {activePet && !isCloseup && (
            <PetCanvas petId={activePet} scale={scale} onLeft={!!heldRodId && !isLeft} />
          )}

          {/* Hiệu ứng sao lấp lánh bung nở mỗi khi đổi trang phục! */}
          {burstId > 0 && (
            <div
              key={burstId}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 5,
                pointerEvents: 'none',
                overflow: 'visible',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '48%',
                  width: Math.round(stageW * 0.92),
                  height: Math.round(stageW * 0.92),
                  borderRadius: '50%',
                  border: `2px solid ${auraColor ?? '#fde047'}`,
                  boxShadow: `0 0 18px ${auraColor ?? '#38bdf8'}`,
                  animation: 'hdRingPop 0.62s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                }}
              />
              {SPARKLE_RAYS.map((sp, i) => (
                <svg
                  key={i}
                  width={sp.size}
                  height={sp.size}
                  viewBox="0 0 24 24"
                  style={
                    {
                      position: 'absolute',
                      left: `${sp.x}%`,
                      top: `${sp.y}%`,
                      '--hd-dx': `${sp.dx}px`,
                      '--hd-dy': `${sp.dy}px`,
                      animation: `hdSparkleFly 0.68s cubic-bezier(0.16, 1, 0.3, 1) ${sp.delay}ms forwards`,
                      filter: `drop-shadow(0 0 4px ${sp.col})`,
                    } as CSSProperties
                  }
                >
                  <path
                    d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z"
                    fill={sp.col}
                  />
                </svg>
              ))}
            </div>
          )}
        </div>

        {showControls && (
          <button
            type="button"
            className="doll-turn r"
            style={GLASS_TURN_BTN}
            onClick={() => stepTurn(1)}
            aria-label="Xoay phải"
            title="Xoay hướng (Trước / Phải / Sau / Trái)"
          >
            ▶
          </button>
        )}
      </div>

      {showPoseToggle && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            maxWidth: '100%',
            gap: 4,
            marginTop: 8,
            background: 'rgba(15, 23, 42, 0.42)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            padding: '4px 5px',
            borderRadius: 16,
            border: '1px solid rgba(255, 255, 255, 0.16)',
          }}
        >
          {(
            [
              ['idle', 'Đứng'],
              ['walk', 'Đi bộ'],
              ['sprint', 'Chạy'],
              ['cast', 'Quăng cần'],
              ['reel', 'Giật cá'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setInnerMode(id)}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '4px 10px',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.16s ease',
                background: innerMode === id ? 'linear-gradient(135deg, #fbbf24, #f59e0b)' : 'transparent',
                color: innerMode === id ? '#1e1308' : '#e2e8f0',
                boxShadow: innerMode === id ? '0 2px 8px rgba(245, 158, 11, 0.35)' : 'none',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
});
