import { memo, useEffect, useRef, useState } from 'react';
import {
  FRAME_H,
  FRAME_W,
  NPC_LOOKS,
  drawPetVector,
  drawWingsVector,
  type AvatarExpr,
  type AvatarLook,
  type AvatarPose,
  type Dir,
} from '../art/avatar';
import { drawRiggedChibi, type RigAction } from '../art/chibiRig';
import {
  CHIBI_BASE_HEAD_CROP,
  CHIBI_HEAD_CROP,
  getChibiBackImage,
  getChibiBaseImage,
  getChibiImage,
  isNpcLook,
  isNpcSprite,
  isPlayableChibiId,
  resolveChibiId,
  type ChibiSpriteId,
  type PlayableChibiId,
} from '../art/chibiSprites';
import { getPaperDollHeadCanvas, getPaperDollLayers, paperDollSignature } from '../art/paperDoll';

/** Kích thước chuẩn đầu vuông tương thích toàn bộ khung tròn HUD / Thẻ nhân vật */
const HEAD_SIZE = 17;

/** Look nền tối giản (chỉ dùng khi hiển thị `baseOnly` quay góc sau lưng để vẫn hiện tóc sau lưng khớp nhân vật) */
const EMPTY_BASE_LOOK: AvatarLook = {
  female: false,
  skin: '#fde6d4',
  eyes: '#8a481a',
  hair: { style: 'short', color: '#5d3826' },
  top: { style: 'tee', color: '#ffffff' },
  bottom: { style: 'shorts', color: '#e6d4bc' },
  shoes: { style: 'none', color: '#000000' },
  equippedCosmetics: { top: null, bottom: null, shoes: null },
};

export interface AvatarViewProps {
  look?: AvatarLook;
  chibiId?: ChibiSpriteId;
  tone?: number;
  scale?: number;
  dir?: Dir | 'left';
  walk?: boolean;
  /** Chạy nhanh (sprint) năng động với độ nghiêng đà & vệt gió */
  sprint?: boolean;
  spin?: boolean;
  head?: boolean;
  pose?: AvatarPose;
  expr?: AvatarExpr;
  /** Nếu truyền vào, vẽ cần câu gắn chặt trực tiếp tại khớp bàn tay (kèm dây, máy câu & phao) */
  rodId?: string | null;
  /** Bóng tiếp xúc chạm đất ngay dưới 2 đế giày (mặc định true ở chế độ toàn thân) */
  showShadow?: boolean;
  showWings?: boolean;
  showPet?: boolean;
  /** Hiển thị nhân vật gốc `base_<chibiId>.png` chưa mặc trang phục (hữu ích cho màn Tạo nhân vật) */
  baseOnly?: boolean;
  /** Bật chuyển động 2D đa khớp sống động (mặc định true với toàn thân, false với ảnh cắt đầu nhỏ) */
  animate?: boolean;
  className?: string;
}

/**
 * Hiển thị nhân vật 2D Chibi Anime minh họa studio với hệ thống Hybrid Studio Paper-Doll:
 * - Nhân vật người chơi (`PlayableChibiId` + `look`): ghép 10 lớp trang phục trực tiếp lên `base_<id>.png`
 *   (giữ nguyên danh tính khuôn mặt & mái tóc vĩnh viễn, gồm cả góc nhìn sau lưng thật khi `dir === 'up'`)
 * - Chân dung HUD (`head={true}`): cắt chuẩn từ Paper-Doll đã ghép nên thấy đúng mũ, kính, khuyên tai & cổ áo!
 * - NPC (`npc_fisher`, `npc_stylist`, `npc_boatman`, `NPC_LOOKS`): giữ nguyên sprite minh họa gốc sắc nét.
 */
export const AvatarView = memo(function AvatarView({
  look,
  chibiId,
  tone: _tone,
  scale = 4,
  dir = 'down',
  walk = false,
  sprint = false,
  spin = false,
  head = false,
  pose = 'idle',
  expr: _expr = 'normal',
  rodId = null,
  showShadow,
  showWings = false,
  showPet = false,
  baseOnly = false,
  animate,
  className,
}: AvatarViewProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [imgReady, setImgReady] = useState(0);

  const hasExplicitLook = Boolean(look);
  const safeLook = look ?? NPC_LOOKS.npc_fisher;
  const spriteId: ChibiSpriteId = chibiId ?? resolveChibiId(safeLook);

  const npcMode = !baseOnly && (isNpcSprite(spriteId) || (hasExplicitLook && isNpcLook(safeLook)));
  const playableId: PlayableChibiId | null = !npcMode && isPlayableChibiId(spriteId) ? spriteId : null;
  const usePaperDoll = Boolean(playableId && hasExplicitLook && !baseOnly);
  const useBaseOnly = Boolean(playableId && (!hasExplicitLook || baseOnly));

  const effectiveLook: AvatarLook | null = usePaperDoll
    ? safeLook
    : useBaseOnly
      ? EMPTY_BASE_LOOK
      : null;

  const lookSig = playableId && effectiveLook ? paperDollSignature(playableId, effectiveLook) : '';

  const activeRodId = !head && rodId ? rodId : null;
  const wingsId = showWings && !head && !baseOnly ? (safeLook.wings ?? null) : null;
  const petId = showPet && !head && !baseOnly ? (safeLook.pet ?? null) : null;

  const shouldAnimate = animate ?? (!head || walk || sprint || spin);
  const cw = head
    ? Math.round(HEAD_SIZE * scale)
    : activeRodId
      ? Math.round((FRAME_W + 24) * scale)
      : Math.round(FRAME_W * scale);
  const ch = head
    ? Math.round(HEAD_SIZE * scale)
    : activeRodId
      ? Math.round((FRAME_H + 4) * scale)
      : Math.round(FRAME_H * scale);

  useEffect(() => {
    const canvasEl = ref.current;
    if (!canvasEl) return;

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const rw = Math.max(1, Math.round(cw * dpr));
    const rh = Math.max(1, Math.round(ch * dpr));
    if (canvasEl.width !== rw) canvasEl.width = rw;
    if (canvasEl.height !== rh) canvasEl.height = rh;

    const out = canvasEl.getContext('2d');
    if (!out) return;

    let alive = true;
    const onReady = () => {
      if (alive) setImgReady((n) => n + 1);
    };

    let img: HTMLImageElement | null = null;
    let isBackView = false;

    if (playableId) {
      // Luôn dùng mannequin gốc `base_<id>.png` — góc nhìn sau lưng do Paper-Doll dựng đồng bộ 100%!
      img = getChibiBaseImage(playableId, onReady);
      isBackView = !spin && dir === 'up';
    } else {
      const frontImg = getChibiImage(spriteId, onReady);
      const backImg = !spin && dir === 'up' ? getChibiBackImage(spriteId, onReady) : null;
      isBackView = Boolean(!spin && dir === 'up' && backImg);
      img = isBackView && backImg ? backImg : frontImg;
    }

    // Giữ canvas trong suốt sạch sẽ trong vài mili-giây chờ tải PNG (không nháy hình cũ)
    if (!img) {
      out.clearRect(0, 0, rw, rh);
      return () => {
        alive = false;
      };
    }

    const natW = img.naturalWidth || 384;
    const natH = img.naturalHeight || 480;
    const renderScale = scale * dpr;
    const action: RigAction = sprint
      ? 'sprint'
      : walk || pose === 'walk'
        ? 'walk'
        : pose === 'cast'
          ? 'cast'
          : pose === 'reel'
            ? 'reel'
            : pose === 'catch'
              ? 'catch'
              : pose === 'hold'
                ? 'hold'
                : 'idle';

    // Lối tắt siêu nhẹ cho `head={true}` (1 canvas 144×180 ≈ 0.1MB thay vì 11 canvas 384×480 ≈ 7.73MB!)
    const useDollComposite = Boolean(playableId && effectiveLook && (usePaperDoll || (useBaseOnly && isBackView)));
    const headCanvas =
      head && useDollComposite && playableId && effectiveLook
        ? getPaperDollHeadCanvas(img, playableId, effectiveLook, isBackView)
        : null;
    const dollLayers =
      !head && useDollComposite && playableId && effectiveLook
        ? getPaperDollLayers(img, playableId, effectiveLook)
        : null;

    // Giữ kích thước nhân vật nhất quán theo khung chuẩn FRAME_W×FRAME_H dù canvas mở rộng cho cần câu
    const baseW = FRAME_W * renderScale;
    const baseH = FRAME_H * renderScale;
    const fit = Math.min((baseW * 0.99) / natW, (baseH * 0.88) / natH);
    const drawW = natW * fit;
    const drawH = natH * fit;

    const t0 = performance.now();
    let lastDraw = t0;
    let rafId = 0;

    const drawFrame = (now: number) => {
      const elapsed = shouldAnimate ? (now - t0) / 1000 : 0;
      const facingLeft = spin ? Math.floor(elapsed / 1.6) % 2 === 1 : dir === 'left';

      out.imageSmoothingEnabled = true;
      out.imageSmoothingQuality = shouldAnimate ? 'medium' : 'high';
      out.clearRect(0, 0, rw, rh);

      if (head) {
        const src: HTMLImageElement | HTMLCanvasElement =
          headCanvas ?? (dollLayers ? (isBackView ? dollLayers.backFull : dollLayers.frontFull) : img!);
        const srcW = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth || 384;
        const srcH = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight || 480;

        let [fx, fy, fw, fh] = playableId
          ? CHIBI_BASE_HEAD_CROP[playableId]
          : (CHIBI_HEAD_CROP[spriteId] ?? [0.18, 0.06, 0.64, 0.52]);

        // Mở nhẹ không gian phía trên khi nhân vật đang đội mũ để không cắt chóp mũ/vương miện
        if (usePaperDoll && safeLook.hat) {
          const lift = Math.min(fy, 0.032);
          fy -= lift;
          fh = Math.min(1 - fy, fh + lift);
        }

        const sx = fx * srcW;
        const sy = fy * srcH;
        const sw = fw * srcW;
        const sh = fh * srcH;

        // Cắt vuông chuẩn giữa khuôn mặt (cover fit giữ nguyên tỉ lệ, không méo hình)
        const dstAspect = rw / rh;
        const srcAspect = sw / sh;
        let cropX = sx;
        let cropY = sy;
        let cropW = sw;
        let cropH = sh;
        if (srcAspect > dstAspect) {
          cropW = sh * dstAspect;
          cropX = sx + (sw - cropW) / 2;
        } else {
          cropH = sw / dstAspect;
          cropY = sy + (sh - cropH) / 2;
        }

        const bob = shouldAnimate ? Math.sin(elapsed * 2.8) * rh * 0.012 : 0;

        out.save();
        if (facingLeft) {
          out.translate(rw, 0);
          out.scale(-1, 1);
        }
        out.filter = 'none';
        out.drawImage(src, cropX, cropY, cropW, cropH, 0, bob, rw, rh);
        out.restore();
        return;
      }

      // ---- Chế độ toàn thân (4-Part Articulated Hybrid Studio Paper-Doll Rig) ----
      const cx = activeRodId ? (facingLeft ? rw * 0.56 : rw * 0.44) : rw * 0.5;
      const groundY = rh * 0.94;

      // 1. Vẽ cánh vỗ mềm phía sau vai chibi
      if (wingsId) {
        const flap = shouldAnimate ? Math.sin(elapsed * 4.0) : 0.12;
        out.save();
        out.filter = 'none';
        out.translate(cx, groundY - drawH * 0.44);
        if (facingLeft) out.scale(-1, 1);
        drawWingsVector(out, wingsId, 0, 0, 0.56 * renderScale, flap);
        out.restore();
      }

      // 2. Vẽ nhân vật 2D Chibi đa khớp + trang phục Paper-Doll + bóng đất + cần câu gắn khớp tay!
      const rigViewDir = isBackView ? 'back' : dir === 'left' || dir === 'side' ? 'side' : 'front';
      drawRiggedChibi(out, img!, {
        spriteId,
        look: effectiveLook,
        usePaperDoll: Boolean(dollLayers),
        cx,
        groundY,
        drawW,
        drawH,
        facingLeft,
        action,
        timeSec: elapsed,
        rodId: activeRodId,
        toneFilter: 'none',
        showShadow: showShadow ?? true,
        showFx: true,
        isBackView,
        viewDir: rigViewDir,
      });

      // 3. Vẽ thú cưng nhún nhảy đáng yêu bên chân chibi
      if (petId) {
        out.save();
        out.filter = 'none';
        const petX = activeRodId
          ? facingLeft
            ? cx + drawW * 0.48
            : cx - drawW * 0.48
          : facingLeft
            ? cx - drawW * 0.46
            : cx + drawW * 0.46;
        drawPetVector(
          out,
          petId,
          petX,
          groundY - drawH * 0.06,
          0.42 * renderScale,
          shouldAnimate ? elapsed * 4.4 : 0.4,
        );
        out.restore();
      }
    };

    drawFrame(t0);
    if (!shouldAnimate) {
      return () => {
        alive = false;
      };
    }

    const frameInterval = action === 'idle' ? 34 : 22;
    const loop = (now: number) => {
      if (!alive) return;
      if (!document.hidden && now - lastDraw >= frameInterval) {
        lastDraw = now;
        drawFrame(now);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
    };
  }, [
    spriteId,
    playableId,
    usePaperDoll,
    useBaseOnly,
    lookSig,
    activeRodId,
    showShadow,
    wingsId,
    petId,
    scale,
    dir,
    walk,
    sprint,
    spin,
    head,
    pose,
    shouldAnimate,
    cw,
    ch,
    imgReady,
  ]);

  // Giải phóng ngay bề mặt canvas khi unmount để Safari/iOS thu hồi RAM tức thì
  useEffect(() => {
    return () => {
      const el = ref.current;
      if (el) {
        el.width = 0;
        el.height = 0;
      }
    };
  }, []);

  return (
    <canvas
      ref={ref}
      style={{ width: cw, height: ch, display: 'block' }}
      className={`avatar-canvas ${className ?? ''}`}
    />
  );
});
