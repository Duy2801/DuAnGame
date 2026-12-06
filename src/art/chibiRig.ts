import type { AvatarLook } from './avatar';
import {
  getChibiBackImage,
  isNpcLook,
  isPlayableChibiId,
  type ChibiSpriteId,
  type PlayableChibiId,
} from './chibiSprites';
import { BASE_DOLL_ANCHORS, getPaperDollLayers, paperDollSignature } from './paperDoll';
import { ROD_BY_ID } from '../game/config/shops';

export { paperDollSignature };

/**
 * Hệ thống xương & chuyển động 2D Chibi đa khớp (Live2D / Spine-style Multi-Part Articulated Puppet)
 * - Tách mượt 4 khớp giải phẫu: Chân trái / Chân phải bước luân phiên (1 chân luôn chạm đất!),
 *   Thân & tay có độ nhún/nghiêng theo đà, Đầu & mũ trễ pha (Overlapping Follow-Through),
 *   và Cần câu gắn TRỰC TIẾP vào khớp bàn tay (không bao giờ lơ lửng ngoài không trung!).
 * - Dùng chung cho cả UI (AvatarView, HeroDoll, CharacterCreate, CharacterSelect, Wardrobe)
 *   lẫn tạo spritesheet 26 khung hình 4 hướng mượt mà (gồm góc nhìn trước, ngang & sau lưng) cho Phaser 3!
 */

export type RigAction = 'idle' | 'walk' | 'sprint' | 'cast' | 'hold' | 'reel' | 'catch' | 'boat';
export type RigViewDir = 'front' | 'side' | 'back';

export interface RigMeta {
  /** Tỷ lệ Y đường gấu áo/váy nơi 2 chân tách bước (0..1) */
  hipY: number;
  /** Tỷ lệ Y khớp cổ giữa đầu & thân (0..1) */
  neckY: number;
  /** Tọa độ bàn tay trước (theo tỷ lệ 0..1 khi nhìn sang phải) để gắn cán cần câu chuẩn xác */
  handX: number;
  handY: number;
  /** Tông màu da bàn tay cầm cán cần */
  handSkin: string;
}

const DEFAULT_META: RigMeta = {
  hipY: 0.765,
  neckY: 0.562,
  handX: 0.71,
  handY: 0.705,
  handSkin: '#ffe4cf',
};

export const CHIBI_RIG_META: Record<ChibiSpriteId, RigMeta> = {
  f_lotus: { hipY: 0.79, neckY: 0.568, handX: 0.70, handY: 0.705, handSkin: '#ffe4cf' },
  f_angler: { hipY: 0.76, neckY: 0.56, handX: 0.71, handY: 0.705, handSkin: '#ffe4cf' },
  f_sailor: { hipY: 0.755, neckY: 0.56, handX: 0.705, handY: 0.695, handSkin: '#ffe6d4' },
  f_rainy: { hipY: 0.775, neckY: 0.555, handX: 0.725, handY: 0.70, handSkin: '#ffe4cf' },
  f_kimono: { hipY: 0.845, neckY: 0.555, handX: 0.705, handY: 0.695, handSkin: '#ffe8d8' },
  f_cozy: { hipY: 0.765, neckY: 0.565, handX: 0.71, handY: 0.70, handSkin: '#ffe8d8' },
  m_angler: { hipY: 0.76, neckY: 0.562, handX: 0.705, handY: 0.71, handSkin: '#f8d8bc' },
  m_sailor: { hipY: 0.76, neckY: 0.555, handX: 0.70, handY: 0.70, handSkin: '#ffe2c8' },
  m_rainy: { hipY: 0.775, neckY: 0.555, handX: 0.715, handY: 0.705, handSkin: '#ffe4cf' },
  m_aloha: { hipY: 0.77, neckY: 0.56, handX: 0.70, handY: 0.705, handSkin: '#f8d8bc' },
  m_captain: { hipY: 0.765, neckY: 0.56, handX: 0.705, handY: 0.71, handSkin: '#ffe4cf' },
  m_casual: { hipY: 0.76, neckY: 0.558, handX: 0.705, handY: 0.705, handSkin: '#ffe2c8' },
  npc_fisher: { hipY: 0.79, neckY: 0.545, handX: 0.72, handY: 0.69, handSkin: '#f5cfa8' },
  npc_stylist: { hipY: 0.805, neckY: 0.56, handX: 0.64, handY: 0.69, handSkin: '#ffe6d4' },
  npc_boatman: { hipY: 0.785, neckY: 0.555, handX: 0.70, handY: 0.705, handSkin: '#ebb688' },
};

export interface RodPalette {
  shaft: string;
  tip: string;
  grip: string;
  reel: string;
  bobber: string;
  glow?: string;
}

export function rodPaletteOf(rodId?: string | null): RodPalette {
  if (!rodId) {
    return { shaft: '#4d9a54', tip: '#a3e635', grip: '#b47840', reel: '#cbd5e1', bobber: '#ef4444' };
  }
  const def = ROD_BY_ID[rodId];
  const r = def?.rarity ?? 'N';
  if (r === 'MYTHIC') {
    return { shaft: '#a855f7', tip: '#fde047', grip: '#4c1d95', reel: '#f59e0b', bobber: '#f472b6', glow: '#e879f9' };
  }
  if (r === 'UR') {
    return { shaft: '#f59e0b', tip: '#fef08a', grip: '#7c2d12', reel: '#fde047', bobber: '#fb7185', glow: '#fbbf24' };
  }
  if (r === 'SSR') {
    return { shaft: '#0ea5e9', tip: '#7dd3fc', grip: '#1e3a8a', reel: '#e0f2fe', bobber: '#38bdf8', glow: '#38bdf8' };
  }
  if (r === 'SR') {
    return { shaft: '#8b5cf6', tip: '#c4b5fd', grip: '#4c1d95', reel: '#ddd6fe', bobber: '#a78bfa' };
  }
  if (r === 'R') {
    return { shaft: '#14b8a6', tip: '#99f6e4', grip: '#78350f', reel: '#f8fafc', bobber: '#fb923c' };
  }
  if (rodId.includes('wood') || rodId.includes('oak') || rodId.includes('lim')) {
    return { shaft: '#9a6234', tip: '#e6b87d', grip: '#5c3418', reel: '#d6d3d1', bobber: '#ef4444' };
  }
  return { shaft: '#529c52', tip: '#bef264', grip: '#a16228', reel: '#e2e8f0', bobber: '#ef4444' };
}

export interface DrawRigOpts {
  spriteId: ChibiSpriteId;
  /** Trang phục & phụ kiện cho hệ thống Paper-Doll đa lớp (chỉ dùng cho 12 nhân vật người chơi, giữ nguyên NPC) */
  look?: AvatarLook | null;
  /** Cưỡng bức bật/tắt chế độ Paper-Doll (mặc định tự bật khi có `look` không phải NPC & `spriteId` là PlayableChibiId) */
  usePaperDoll?: boolean;
  /** Tâm ngang (px trên canvas đích) */
  cx: number;
  /** Đường mặt đất chạm đế giày (px trên canvas đích) */
  groundY: number;
  /** Kích thước khung vẽ nhân vật (4:5 khớp ảnh 384×480) */
  drawW: number;
  drawH: number;
  facingLeft?: boolean;
  action: RigAction;
  /** Thời gian liên tục (giây) để nội suy động tác mượt mà */
  timeSec: number;
  /** Nếu truyền vào, vẽ cần câu gắn chặt ngay trên khớp bàn tay nhân vật */
  rodId?: string | null;
  /** Bộ lọc sắc thái ánh sáng */
  toneFilter?: string;
  /** Vẽ bóng tiếp xúc bám chặt mặt đất dưới 2 đế giày */
  showShadow?: boolean;
  /** Vẽ hiệu ứng biểu cảm anime nhẹ (lấp lánh / giọt mồ hôi nỗ lực / bụi bước chân) */
  showFx?: boolean;
  /** Bỏ qua phần thân dưới khi ngồi trong thuyền */
  inBoatClip?: boolean;
  /** Đang vẽ góc nhìn sau lưng (đi lên / quay lưng) để nhịp bước 2 giày cân đối đối xứng */
  isBackView?: boolean;
  /** Hướng nhìn để chọn đúng dáng bước chân: 'front' (đi xuống), 'side' (đi ngang trái/phải), 'back' (đi lên) */
  viewDir?: RigViewDir;
}

/**
 * Vẽ nhân vật 2D Chibi đa khớp sống động:
 * - Hỗ trợ chế độ Hybrid Studio Paper-Doll (`base_<id>.png` + 10 lớp trang phục & góc nhìn sau lưng thật)
 * - Chân trái & chân phải bước luân phiên rõ ràng (gồm cả ống quần & giày), 1 chân luôn bám mặt đất khi đi bộ
 * - Thân có nhịp nhún, nghiêng đà, hít thở mềm mại
 * - Đầu & mũ/kính/khuyên tai lắc nhẹ trễ pha tự nhiên (Overlapping Follow-Through)
 * - Cần câu gắn chuẩn vào khớp bàn tay, có dây câu đung đưa & uốn cong Bezier khi câu cá!
 */
export function drawRiggedChibi(ctx: CanvasRenderingContext2D, img: HTMLImageElement, opts: DrawRigOpts) {
  const {
    spriteId,
    look,
    usePaperDoll,
    cx,
    groundY,
    drawW,
    drawH,
    facingLeft = false,
    action,
    timeSec,
    rodId,
    toneFilter = 'none',
    showShadow = true,
    showFx = true,
    isBackView = false,
    viewDir,
  } = opts;

  const resolvedViewDir: RigViewDir = viewDir ?? (isBackView ? 'back' : 'front');
  const backMode = resolvedViewDir === 'back' || isBackView;

  const paperDollActive =
    (usePaperDoll ?? Boolean(look && isPlayableChibiId(spriteId) && !isNpcLook(look))) &&
    Boolean(look && isPlayableChibiId(spriteId));
  const playableAnchors = isPlayableChibiId(spriteId) ? BASE_DOLL_ANCHORS[spriteId] : null;
  const dollLayers =
    paperDollActive && look && isPlayableChibiId(spriteId)
      ? getPaperDollLayers(img, spriteId, look)
      : null;

  const baseMeta = CHIBI_RIG_META[spriteId] ?? DEFAULT_META;
  const meta: RigMeta = dollLayers
    ? {
        hipY: dollLayers.anchors.hipY,
        neckY: dollLayers.anchors.neckY,
        handX: dollLayers.anchors.handX,
        handY: dollLayers.anchors.handY,
        handSkin: dollLayers.anchors.skin,
      }
    : usePaperDoll === false && playableAnchors
      ? {
          hipY: playableAnchors.hipY,
          neckY: playableAnchors.neckY,
          handX: playableAnchors.handX,
          handY: playableAnchors.handY,
          handSkin: playableAnchors.skin,
        }
      : baseMeta;

  const pivCenterX = dollLayers?.anchors.centerX ?? 0.5;
  const pivLegLX = dollLayers?.anchors.legLX ?? 0.41;
  const pivLegRX = dollLayers?.anchors.legRX ?? 0.59;

  const sw = img.naturalWidth || 384;
  const sh = img.naturalHeight || 480;

  // Hệ tọa độ cục bộ: gốc (0, 0) tại (cx, groundY), ảnh nằm trong [-drawW/2 .. drawW/2], [-drawH*0.955 .. +drawH*0.045]
  const footRatio = 0.955;
  const topY = -drawH * footRatio;
  const leftX = -drawW * 0.5;

  // ---- Tính toán thông số chuyển động theo từng hành động ----
  const walkFreq = action === 'sprint' ? 11.4 : 7.8;
  const phase = timeSec * walkFreq;

  // Chân trái (L) & chân phải (R) — sử dụng thu ngắn dọc theo khớp hông (sy) để gập gối tự nhiên, KHÔNG cắt kéo!
  let legLRot = 0;
  let legLTx = 0;
  let legLTy = 0;
  let legLSy = 1;
  let legRRot = 0;
  let legRTx = 0;
  let legRTy = 0;
  let legRSy = 1;
  let frontLegFirst = false;

  // Thân (Torso)
  let bodyTx = 0;
  let bodyTy = 0;
  let bodyRot = 0;
  let bodySx = 1;
  let bodySy = 1;

  // Đầu (Head - trễ pha follow-through)
  let headTx = 0;
  let headTy = 0;
  let headRot = 0;

  // Cần câu gắn tay (Rod)
  let rodAngle = -0.52; // góc hướng ra trước-lên trên (rad)
  let rodBend = 0.08; // độ uốn cong đầu cần
  let rodLineMode: 'dangle' | 'cast' | 'taut' | 'celebrate' = 'dangle';
  let castProgress = 0; // 0..1 khi đang quăng cần

  // Độ rộng bóng chạm đất
  let shadowScale = 1;

  if (action === 'walk' || action === 'sprint') {
    const isSprint = action === 'sprint';
    const sL = Math.sin(phase);
    const sR = Math.sin(phase + Math.PI);
    // Đường cong nhấc chân có trọng lực (nhấc gọn theo pha cos, đặt chân chắc trên mặt đất)
    const liftL = Math.pow(Math.max(0, Math.cos(phase)), 0.85);
    const liftR = Math.pow(Math.max(0, Math.cos(phase + Math.PI)), 0.85);
    // Nhịp nhún 2 lần/chu kỳ đạt đỉnh khi 1 chân đi qua trụ đứng, hạ êm khi tiếp đất
    const stepBounce = 0.5 + 0.5 * Math.cos(phase * 2);
    const headWave = Math.sin(phase - (isSprint ? 0.48 : 0.4));

    if (resolvedViewDir === 'back') {
      // ĐI LÊN / QUAY LƯNG (Back Walk): bước nhấc gót cân đối, đầu gối gập tự nhiên qua thu ngắn sy, 0 cắt kéo!
      legLTx = 0;
      legRTx = 0;
      legLSy = 1 - liftL * (isSprint ? 0.22 : 0.17);
      legRSy = 1 - liftR * (isSprint ? 0.22 : 0.17);
      legLTy = -liftL * drawH * (isSprint ? 0.022 : 0.014);
      legRTy = -liftR * drawH * (isSprint ? 0.022 : 0.014);
      legLRot = liftL * (isSprint ? 0.045 : 0.032) - sL * (isSprint ? 0.015 : 0.01);
      legRRot = -liftR * (isSprint ? 0.045 : 0.032) - sR * (isSprint ? 0.015 : 0.01);

      bodyTy = -stepBounce * drawH * (isSprint ? 0.024 : 0.015);
      bodyTx = Math.sin(phase) * drawW * (isSprint ? 0.01 : 0.007);
      bodyRot = Math.sin(phase) * (isSprint ? 0.036 : 0.024);
      bodySx = 1 + (0.5 - stepBounce) * (isSprint ? 0.026 : 0.016);
      bodySy = 1 + (stepBounce - 0.5) * (isSprint ? 0.03 : 0.018);

      headTy = -stepBounce * drawH * (isSprint ? 0.01 : 0.006);
      headRot = headWave * (isSprint ? 0.048 : 0.034);
      headTx = headWave * drawW * (isSprint ? 0.008 : 0.005);

      rodAngle = -0.46 + Math.sin(phase - 0.2) * (isSprint ? 0.14 : 0.09);
      rodBend = (isSprint ? 0.13 : 0.08) + stepBounce * 0.04;
      rodLineMode = 'dangle';
      shadowScale = 1.02 - stepBounce * (isSprint ? 0.08 : 0.045);
    } else if (resolvedViewDir === 'side') {
      // ĐI NGANG TRÁI/PHẢI (Side Walk): sải chân chibi gọn gàng bám chặt khớp hông, giảm biên độ xoay hướng vào trong để 2 giày KHÔNG đè chập lên nhau!
      const maxRot = isSprint ? 0.135 : 0.105;
      const maxTx = drawW * (isSprint ? 0.015 : 0.011);
      // Chân L ở bên trái -> sL > 0 là khép vào trong; chân R ở bên phải -> sR < 0 là khép vào trong
      const inL = sL > 0 ? 0.48 : 0.92;
      const inR = sR < 0 ? 0.48 : 0.92;
      legLRot = -sL * maxRot * inL;
      legRRot = -sR * maxRot * inR;
      legLTx = sL * maxTx * (sL > 0 ? 0.35 : 0.85);
      legRTx = sR * maxTx * (sR < 0 ? 0.35 : 0.85);
      legLSy = 1 - liftL * (isSprint ? 0.19 : 0.145);
      legRSy = 1 - liftR * (isSprint ? 0.19 : 0.145);
      legLTy = -liftL * drawH * (isSprint ? 0.018 : 0.012);
      legRTy = -liftR * drawH * (isSprint ? 0.018 : 0.012);
      // Vẽ chân đưa ra sau trước, chân bước tới trước nằm đè lên trên cho chiều sâu tự nhiên!
      frontLegFirst = sL > sR;

      bodyTy = -stepBounce * drawH * (isSprint ? 0.026 : 0.017);
      bodyTx = (isSprint ? drawW * 0.014 : drawW * 0.005) + Math.sin(phase) * drawW * (isSprint ? 0.01 : 0.007);
      bodyRot = (isSprint ? 0.075 : 0.028) + Math.sin(phase) * (isSprint ? 0.032 : 0.022);
      bodySx = 1 + (0.5 - stepBounce) * (isSprint ? 0.03 : 0.018);
      bodySy = 1 + (stepBounce - 0.5) * (isSprint ? 0.034 : 0.02);

      headTy = -stepBounce * drawH * (isSprint ? 0.011 : 0.007);
      headRot = (isSprint ? -0.02 : 0) + headWave * (isSprint ? 0.052 : 0.038);
      headTx = headWave * drawW * (isSprint ? 0.009 : 0.006);

      rodAngle = (isSprint ? -0.66 : -0.44) + Math.sin(phase - 0.2) * (isSprint ? 0.18 : 0.12);
      rodBend = (isSprint ? 0.15 : 0.09) + stepBounce * 0.05;
      rodLineMode = 'dangle';
      shadowScale = 1.02 - stepBounce * (isSprint ? 0.09 : 0.05);
    } else {
      // ĐI XUỐNG / CHÍNH DIỆN (Front Walk): bước lon ton dễ thương kiểu Blue Archive SD / Animal Crossing — 0 cắt kéo!
      legLTx = 0;
      legRTx = 0;
      legLSy = 1 - liftL * (isSprint ? 0.2 : 0.16);
      legRSy = 1 - liftR * (isSprint ? 0.2 : 0.16);
      legLTy = -liftL * drawH * (isSprint ? 0.024 : 0.016);
      legRTy = -liftR * drawH * (isSprint ? 0.024 : 0.016);
      // Góc mũi chân rất nhẹ (~2.5°–3.8°) khi nhấc bước, tuyệt đối không chéo hay xoạc chân!
      legLRot = liftL * (isSprint ? 0.048 : 0.032) + sL * (isSprint ? 0.018 : 0.012);
      legRRot = -liftR * (isSprint ? 0.048 : 0.032) + sR * (isSprint ? 0.018 : 0.012);

      bodyTy = -stepBounce * drawH * (isSprint ? 0.024 : 0.015);
      bodyTx = Math.sin(phase) * drawW * (isSprint ? 0.01 : 0.007);
      bodyRot = Math.sin(phase) * (isSprint ? 0.036 : 0.024);
      bodySx = 1 + (0.5 - stepBounce) * (isSprint ? 0.026 : 0.016);
      bodySy = 1 + (stepBounce - 0.5) * (isSprint ? 0.03 : 0.018);

      headTy = -stepBounce * drawH * (isSprint ? 0.009 : 0.006);
      headRot = headWave * (isSprint ? 0.048 : 0.034);
      headTx = headWave * drawW * (isSprint ? 0.008 : 0.005);

      rodAngle = (isSprint ? -0.62 : -0.44) + Math.sin(phase - 0.2) * (isSprint ? 0.16 : 0.1);
      rodBend = (isSprint ? 0.14 : 0.09) + stepBounce * 0.05;
      rodLineMode = 'dangle';
      shadowScale = 1.02 - stepBounce * (isSprint ? 0.08 : 0.045);
    }
  } else if (action === 'cast') {
    // Chu kỳ vung cần câu mượt 3 pha (2.2s/vòng): kéo lấy đà S-curve -> quăng vút sắc nét -> giữ cần nhún đàn hồi
    const cyc = (timeSec % 2.2) / 2.2;
    castProgress = cyc;
    if (cyc < 0.34) {
      // Pha 1: Kéo cần lấy đà ra sau vai (smoothstep S-curve), thân nghiêng nhẹ + nén lực
      const u = cyc / 0.34;
      const k = u * u * (3 - 2 * u);
      bodyRot = -0.155 * k;
      bodyTx = -drawW * 0.024 * k;
      bodyTy = drawH * 0.012 * k;
      bodySx = 1 + 0.022 * k;
      bodySy = 1 - 0.024 * k;
      headRot = -0.085 * k;
      headTy = drawH * 0.006 * k;
      legRTx = drawW * 0.022 * k;
      legRRot = -0.09 * k;
      legLTx = -drawW * 0.016 * k;
      rodAngle = -0.45 - 1.48 * k;
      rodBend = -0.26 * k;
      rodLineMode = 'cast';
    } else if (cyc < 0.54) {
      // Pha 2: Quật cần mạnh về trước với độ vươn & trễ đầu sắc nét!
      const p = (cyc - 0.34) / 0.2;
      const ease = 1 - Math.pow(1 - p, 3.2);
      const whip = Math.sin(p * Math.PI);
      bodyRot = -0.155 + 0.3 * ease;
      bodyTx = drawW * (-0.024 + 0.054 * ease);
      bodyTy = -whip * drawH * 0.028;
      bodySx = 1 - whip * 0.03;
      bodySy = 1 + whip * 0.036;
      headRot = -0.085 + 0.165 * Math.pow(p, 0.8);
      headTx = drawW * 0.01 * whip;
      legRTx = drawW * (0.022 + 0.008 * ease);
      legRRot = -0.11 * ease;
      legLTx = -drawW * 0.018;
      rodAngle = -1.93 + 1.68 * ease;
      rodBend = -0.26 + 0.72 * whip;
      rodLineMode = 'cast';
    } else {
      // Pha 3: Ổn định dáng cầm cần chờ cá cắn, đầu cần nhún đàn hồi damped-spring
      const p = (cyc - 0.54) / 0.46;
      const settle = Math.exp(-p * 4.4);
      const spring = Math.cos(p * 13) * settle;
      bodyRot = 0.145 * settle + 0.022;
      bodyTx = drawW * 0.03 * settle;
      bodySx = 1 + 0.015 * spring;
      bodySy = 1 - 0.015 * spring;
      headRot = 0.08 * settle + Math.sin(timeSec * 2.8) * 0.02;
      legRTx = drawW * 0.02;
      legLTx = -drawW * 0.015;
      rodAngle = -0.25 - 0.12 * (1 - settle) + Math.sin(p * 12) * 0.09 * settle;
      rodBend = 0.24 + Math.sin(p * 15) * 0.22 * settle;
      rodLineMode = 'taut';
    }
  } else if (action === 'reel') {
    // Tư thế giật & kéo cá đầy năng lượng: hai chân trụ vững bám khớp hông, thân ngả sau kéo nhịp nhàng, cần uốn cong rõ rệt!
    const tug = Math.sin(timeSec * 8.2);
    const strongPull = Math.sin(timeSec * 3.1) * 0.5 + 0.5;
    legRTx = drawW * 0.024;
    legRRot = -0.1;
    legLTx = -drawW * 0.022;
    legLRot = 0.085;

    bodyRot = -0.11 - strongPull * 0.05 + tug * 0.042;
    bodyTx = -drawW * (0.022 + strongPull * 0.012);
    bodyTy = drawH * 0.014 - Math.abs(tug) * drawH * 0.008;
    bodySx = 1.02;
    bodySy = 0.98;

    headRot = -0.05 + tug * 0.045;
    headTy = drawH * 0.008;

    rodAngle = -0.68 - strongPull * 0.22 + tug * 0.12;
    rodBend = 0.58 + strongPull * 0.34 + tug * 0.14;
    rodLineMode = 'taut';
    shadowScale = 1.05;
  } else if (action === 'catch') {
    // Ăn mừng câu được cá lớn: bật nhảy co-giãn đầy sức sống + gập gối dễ thương + vung cao cần câu!
    const raw = Math.sin(timeSec * 7.2);
    const jump = Math.pow(Math.abs(raw), 0.78);
    const landSquash = Math.max(0, 1 - jump * 3.2);
    bodyTy = -jump * drawH * 0.082 + landSquash * drawH * 0.014;
    bodyRot = Math.sin(timeSec * 7.2) * 0.064;
    bodySx = 1 - jump * 0.045 + landSquash * 0.055;
    bodySy = 1 + jump * 0.058 - landSquash * 0.05;
    legLTy = -jump * drawH * 0.068;
    legRTy = -jump * drawH * 0.068;
    legLSy = 1 - jump * 0.12;
    legRSy = 1 - jump * 0.12;
    legLRot = jump * 0.14;
    legRRot = -jump * 0.14;
    headTy = -jump * drawH * 0.024 + landSquash * drawH * 0.008;
    headRot = Math.sin(timeSec * 7.2 - 0.36) * 0.09;
    rodAngle = -1.2 + Math.sin(timeSec * 7.2) * 0.16;
    rodBend = 0.16;
    rodLineMode = 'celebrate';
    shadowScale = 1.05 - jump * 0.28;
  } else if (action === 'hold') {
    // Đang thả cần chờ cá: hít thở êm dịu, đầu cần hơi cong chờ tín hiệu
    const br = Math.sin(timeSec * 2.4);
    bodySx = 1 - br * 0.012;
    bodySy = 1 + br * 0.018;
    bodyRot = 0.025 + br * 0.012;
    headRot = Math.sin(timeSec * 1.5) * 0.024;
    rodAngle = -0.34 + br * 0.04;
    rodBend = 0.22 + Math.sin(timeSec * 3.2) * 0.05;
    rodLineMode = 'taut';
  } else if (action === 'boat') {
    const wave = Math.sin(timeSec * 2.8);
    bodyTy = wave * drawH * 0.012;
    bodyRot = wave * 0.032;
    headRot = Math.sin(timeSec * 2.8 - 0.5) * 0.035;
    rodAngle = -0.42 + wave * 0.05;
    rodBend = 0.12;
  } else {
    // IDLE: Đứng vững hoàn toàn trên mặt đất/bệ, nhịp thở 2 sóng tự nhiên, lắc đầu nhẹ & co giãn vải mềm!
    const br = Math.sin(timeSec * 2.5) + 0.18 * Math.sin(timeSec * 5.0);
    const sway = Math.sin(timeSec * 1.35);
    bodySx = 1 - br * 0.015;
    bodySy = 1 + br * 0.023;
    bodyTy = -Math.max(0, br) * drawH * 0.0045;
    bodyRot = sway * 0.012;
    headRot = Math.sin(timeSec * 1.35 - 0.32) * 0.034;
    headTy = -br * drawH * 0.006;
    headTx = sway * drawW * 0.004;
    rodAngle = -0.48 + br * 0.04;
    rodBend = 0.08 + br * 0.025;
    rodLineMode = 'dangle';
  }

  ctx.save();
  ctx.translate(cx, groundY);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 0. Bóng tiếp xúc bám chặt mặt đất ngay dưới 2 đế giày (KHÔNG bao giờ trôi theo chân)
  if (showShadow && !opts.inBoatClip) {
    ctx.save();
    const sRx = drawW * 0.29 * shadowScale;
    const sRy = drawH * 0.042 * shadowScale;
    const grad = ctx.createRadialGradient(0, 0, sRx * 0.1, 0, 0, sRx);
    grad.addColorStop(0, 'rgba(10, 22, 38, 0.34)');
    grad.addColorStop(0.65, 'rgba(10, 22, 38, 0.14)');
    grad.addColorStop(1, 'rgba(10, 22, 38, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, drawH * 0.004, sRx, sRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Lật ngang mượt theo hướng nhìn
  if (facingLeft) ctx.scale(-1, 1);

  // Bụi bước chân đáng yêu & vệt gió lướt khi đi bộ / chạy nhanh (sprint)
  if (showFx && (action === 'walk' || action === 'sprint')) {
    const isSprint = action === 'sprint';
    const puffP = (timeSec * walkFreq / Math.PI) % 1;
    const px = -drawW * ((isSprint ? 0.16 : 0.12) + puffP * (isSprint ? 0.28 : 0.2));
    const py = -drawH * (0.02 + puffP * (isSprint ? 0.075 : 0.055));
    const pr = drawW * ((isSprint ? 0.038 : 0.032) + puffP * 0.036);
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - puffP) * (isSprint ? 0.58 : 0.45));
    ctx.fillStyle = isSprint ? '#fef3c7' : '#e0f2fe';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.arc(px - pr * 0.85, py + pr * 0.25, pr * 0.65, 0, Math.PI * 2);
    ctx.fill();
    if (isSprint && !backMode) {
      // 3 vệt gió anime sắc nét lướt phía sau khi chạy nhanh
      ctx.globalAlpha = Math.max(0.28, (1 - puffP * 0.65) * 0.85);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = Math.max(1.5, drawW * 0.017);
      ctx.lineCap = 'round';
      for (const [ry, len, ox] of [
        [-drawH * 0.25, drawW * 0.26, 0.26],
        [-drawH * 0.44, drawW * 0.21, 0.3],
        [-drawH * 0.62, drawW * 0.14, 0.34],
      ]) {
        const sx = -drawW * (ox + puffP * 0.14);
        ctx.beginPath();
        ctx.moveTo(sx, ry);
        ctx.lineTo(sx - len, ry);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  const prevFilter = ctx.filter;
  if (toneFilter && toneFilter !== 'none') ctx.filter = toneFilter;

  // Helper vẽ một lớp canvas Paper-Doll 384×480 đã tách sẵn quanh khớp giải phẫu
  const drawLayer = (
    layer: HTMLCanvasElement,
    pivXNorm: number,
    pivYNorm: number,
    tx: number,
    ty: number,
    rot: number,
    sx = 1,
    sy = 1,
    clipBotNorm?: number,
  ) => {
    const px = leftX + pivXNorm * drawW;
    const py = topY + pivYNorm * drawH;
    const dx = leftX - px;
    const dy = topY - py;

    ctx.save();
    ctx.translate(px + tx, py + ty);
    if (rot) ctx.rotate(rot);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    if (clipBotNorm !== undefined) {
      ctx.beginPath();
      ctx.rect(dx, dy, drawW, drawH * clipBotNorm);
      ctx.clip();
    }
    ctx.drawImage(layer, 0, 0, layer.width, layer.height, dx, dy, drawW, drawH);
    ctx.restore();
  };

  // Tính vị trí khớp cổ thực tế sau khi thân đã nhún & nghiêng
  const waistX = leftX + pivCenterX * drawW;
  const waistY = topY + meta.hipY * drawH;
  const neckLocalY = (meta.neckY - meta.hipY) * drawH * bodySy;
  const neckShiftX = bodyTx - Math.sin(bodyRot) * neckLocalY;
  const neckShiftY = bodyTy + (Math.cos(bodyRot) - 1) * neckLocalY + (meta.neckY - meta.hipY) * drawH * (bodySy - 1);

  const boatClipBot = opts.inBoatClip ? 0.855 : undefined;

  if (dollLayers) {
    // ---- CHẾ ĐỘ HYBRID STUDIO PAPER-DOLL ĐA LỚP ----
    if (backMode) {
      drawLayer(dollLayers.backLegL, pivLegLX, meta.hipY, legLTx, legLTy, legLRot, 1, legLSy, boatClipBot);
      drawLayer(dollLayers.backLegR, pivLegRX, meta.hipY, legRTx, legRTy, legRRot, 1, legRSy, boatClipBot);
      drawLayer(
        dollLayers.backTorso,
        pivCenterX,
        meta.hipY,
        bodyTx,
        bodyTy,
        bodyRot,
        bodySx,
        bodySy,
        boatClipBot,
      );
      drawLayer(
        dollLayers.backHead,
        pivCenterX,
        meta.neckY,
        neckShiftX + headTx,
        neckShiftY + headTy,
        bodyRot * 0.45 + headRot,
        1 + (bodySx - 1) * 0.45,
        1 + (bodySy - 1) * 0.45,
      );
    } else {
      // Lớp áo choàng & ba-lô lấp ló phía sau thân
      drawLayer(
        dollLayers.frontBehind,
        pivCenterX,
        meta.hipY,
        bodyTx,
        bodyTy,
        bodyRot,
        bodySx,
        bodySy,
        boatClipBot,
      );
      if (frontLegFirst) {
        drawLayer(dollLayers.frontLegR, pivLegRX, meta.hipY, legRTx, legRTy, legRRot, 1, legRSy, boatClipBot);
        drawLayer(dollLayers.frontLegL, pivLegLX, meta.hipY, legLTx, legLTy, legLRot, 1, legLSy, boatClipBot);
      } else {
        drawLayer(dollLayers.frontLegL, pivLegLX, meta.hipY, legLTx, legLTy, legLRot, 1, legLSy, boatClipBot);
        drawLayer(dollLayers.frontLegR, pivLegRX, meta.hipY, legRTx, legRTy, legRRot, 1, legRSy, boatClipBot);
      }
      drawLayer(
        dollLayers.frontTorso,
        pivCenterX,
        meta.hipY,
        bodyTx,
        bodyTy,
        bodyRot,
        bodySx,
        bodySy,
        boatClipBot,
      );
      drawLayer(
        dollLayers.frontHead,
        pivCenterX,
        meta.neckY,
        neckShiftX + headTx,
        neckShiftY + headTy,
        bodyRot * 0.45 + headRot,
        1 + (bodySx - 1) * 0.45,
        1 + (bodySy - 1) * 0.45,
      );
    }
  } else {
    // ---- CHẾ ĐỘ SPRITE TĨNH (NPC / Cư dân / Mannequin gốc không đồ) ----
    // Helper cắt vẽ từng phần giải phẫu không hở khớp
    const drawSlice = (
      sx0: number,
      sy0: number,
      sx1: number,
      sy1: number,
      pivXNorm: number,
      pivYNorm: number,
      tx: number,
      ty: number,
      rot: number,
      sx = 1,
      sy = 1,
    ) => {
      const px = leftX + pivXNorm * drawW;
      const py = topY + pivYNorm * drawH;
      const dx = leftX + sx0 * drawW - px;
      const dy = topY + sy0 * drawH - py;
      const dw = (sx1 - sx0) * drawW;
      const dh = (sy1 - sy0) * drawH;

      ctx.save();
      ctx.translate(px + tx, py + ty);
      if (rot) ctx.rotate(rot);
      if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
      ctx.drawImage(
        img,
        sx0 * sw,
        sy0 * sh,
        (sx1 - sx0) * sw,
        (sy1 - sy0) * sh,
        dx,
        dy,
        dw,
        dh,
      );
      ctx.restore();
    };

    // ---- LAYER 1 & 2: Hai chân bước độc lập (cắt gọn phần bắp chân/giày dưới 0.855 khi ngồi trong lòng thuyền) ----
    const legTop = Math.max(0.62, meta.hipY - 0.035);
    const legBot = opts.inBoatClip ? 0.855 : 1.0;
    if (frontLegFirst) {
      drawSlice(0.495, legTop, 0.92, legBot, pivLegRX, meta.hipY, legRTx, legRTy, legRRot, 1, legRSy);
      drawSlice(0.08, legTop, 0.505, legBot, pivLegLX, meta.hipY, legLTx, legLTy, legLRot, 1, legLSy);
    } else {
      drawSlice(0.08, legTop, 0.505, legBot, pivLegLX, meta.hipY, legLTx, legLTy, legLRot, 1, legLSy);
      drawSlice(0.495, legTop, 0.92, legBot, pivLegRX, meta.hipY, legRTx, legRTy, legRRot, 1, legRSy);
    }

    // ---- LAYER 3: Thân trên + Tay áo (trùm khít lên phần trên khớp hông => 0 vết cắt!) ----
    const torsoTop = Math.max(0.38, meta.neckY - 0.02);
    const torsoBot = opts.inBoatClip ? 0.855 : Math.min(0.92, meta.hipY + 0.032);
    drawSlice(0.0, torsoTop, 1.0, torsoBot, pivCenterX, meta.hipY, bodyTx, bodyTy, bodyRot, bodySx, bodySy);

    // ---- LAYER 4: Đầu + Tóc + Mũ (xoay quanh khớp cổ với pha trễ tự nhiên) ----
    const headBot = Math.min(0.66, meta.neckY + 0.028);
    drawSlice(
      0.0,
      0.0,
      1.0,
      headBot,
      pivCenterX,
      meta.neckY,
      neckShiftX + headTx,
      neckShiftY + headTy,
      bodyRot * 0.45 + headRot,
      1 + (bodySx - 1) * 0.45,
      1 + (bodySy - 1) * 0.45,
    );
  }

  ctx.filter = prevFilter;

  // ---- LAYER 5: Cần câu gắn TRỰC TIẾP tại khớp bàn tay trước + Bàn tay nắm cán cần ----
  if (rodId) {
    // Tính tọa độ chính xác của khớp bàn tay trước sau biến đổi thân
    const hdx = (meta.handX - pivCenterX) * drawW * bodySx;
    const hdy = (meta.handY - meta.hipY) * drawH * bodySy;
    const cosR = Math.cos(bodyRot);
    const sinR = Math.sin(bodyRot);
    const handX = waistX + bodyTx + hdx * cosR - hdy * sinR;
    const handY = waistY + bodyTy + hdx * sinR + hdy * cosR;

    drawAnchoredFishingRod(ctx, {
      handX,
      handY,
      scale: drawW / 120,
      rodId,
      rodAngle: rodAngle + bodyRot * 0.55,
      rodBend,
      lineMode: rodLineMode,
      timeSec,
      castProgress,
      handSkin: meta.handSkin,
    });
  }

  // ---- LAYER 6: Hiệu ứng biểu cảm anime tinh tế (sao vui vẻ / tia nỗ lực kéo cá) ----
  if (showFx) {
    if (action === 'reel') {
      // Giọt mồ hôi / tia năng lượng nỗ lực kéo cá khủng bên cạnh đầu
      const pulse = Math.sin(timeSec * 12) * 0.5 + 0.5;
      const ex = drawW * 0.34;
      const ey = topY + drawH * 0.24 - pulse * drawH * 0.025;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = '#bae6fd';
      ctx.lineWidth = Math.max(1.2, drawW * 0.012);
      ctx.beginPath();
      ctx.moveTo(ex, ey - drawW * 0.045);
      ctx.quadraticCurveTo(ex + drawW * 0.038, ey + drawW * 0.01, ex, ey + drawW * 0.042);
      ctx.quadraticCurveTo(ex - drawW * 0.038, ey + drawW * 0.01, ex, ey - drawW * 0.045);
      ctx.fill();
      ctx.stroke();

      // 3 gạch tia hành động anime màu vàng nắng
      ctx.strokeStyle = '#fbbf24';
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const a = -0.6 + i * 0.42;
        const r0 = drawW * (0.055 + pulse * 0.02);
        const r1 = drawW * (0.105 + pulse * 0.025);
        ctx.beginPath();
        ctx.moveTo(ex + drawW * 0.05 + Math.cos(a) * r0, ey - drawW * 0.03 + Math.sin(a) * r0);
        ctx.lineTo(ex + drawW * 0.05 + Math.cos(a) * r1, ey - drawW * 0.03 + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    } else if (action === 'catch') {
      // Sao vàng 4 cánh lấp lánh chúc mừng
      const stars: [number, number, number, string][] = [
        [-0.36, 0.18, 0.062, '#fde047'],
        [0.38, 0.14, 0.055, '#7dd3fc'],
        [0.42, 0.38, 0.046, '#f9a8d4'],
      ];
      for (let i = 0; i < stars.length; i++) {
        const [sxN, syN, srN, col] = stars[i];
        const tw = 0.65 + 0.45 * Math.sin(timeSec * 8 + i * 2.1);
        drawFourPointStar(ctx, sxN * drawW, topY + syN * drawH, srN * drawW * tw, col);
      }
    }
  }

  ctx.restore();
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill();
  ctx.restore();
}

function drawAnchoredFishingRod(
  ctx: CanvasRenderingContext2D,
  p: {
    handX: number;
    handY: number;
    scale: number;
    rodId: string;
    rodAngle: number;
    rodBend: number;
    lineMode: 'dangle' | 'cast' | 'taut' | 'celebrate';
    timeSec: number;
    castProgress: number;
    handSkin: string;
  },
) {
  const { handX, handY, scale, rodId, rodAngle, rodBend, lineMode, timeSec, castProgress, handSkin } = p;
  const pal = rodPaletteOf(rodId);
  const len = 58 * scale;

  ctx.save();
  ctx.translate(handX, handY);

  // Vệt gió lướt khi quật cần (Cast Whip Swoosh!)
  if (lineMode === 'cast' && castProgress >= 0.34 && castProgress <= 0.56) {
    const a = Math.sin(((castProgress - 0.34) / 0.22) * Math.PI);
    ctx.save();
    ctx.strokeStyle = `rgba(224, 242, 254, ${0.72 * a})`;
    ctx.lineWidth = Math.max(2, 3.2 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, len * 0.92, -1.75, -0.35);
    ctx.stroke();
    ctx.restore();
  }

  // Tính 3 điểm Bezier của thân cần (tính từ gốc nắm tay ra đầu ngọn cần)
  const dirX = Math.cos(rodAngle);
  const dirY = Math.sin(rodAngle);
  // Pháp tuyến hướng xuống dưới theo trọng lực/lực kéo cá
  const perpX = -dirY;
  const perpY = dirX;
  const bendPx = rodBend * 28 * scale;

  const buttX = -dirX * 11 * scale;
  const buttY = -dirY * 11 * scale;
  const midX = dirX * (len * 0.54) + perpX * (bendPx * 0.28);
  const midY = dirY * (len * 0.54) + perpY * (bendPx * 0.28);
  const tipX = dirX * len + perpX * bendPx;
  const tipY = dirY * len + perpY * bendPx;

  // Ánh sáng nhẹ cho cần hiếm SSR/UR/MYTHIC
  if (pal.glow) {
    ctx.save();
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 8 * scale;
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 4.2 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(midX, midY, tipX, tipY);
    ctx.stroke();
    ctx.restore();
  }

  // Viền nâu ấm ngoài thân cần (đồng bộ lineart Chibi!)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a2b20';
  ctx.lineWidth = 4.6 * scale;
  ctx.beginPath();
  ctx.moveTo(buttX, buttY);
  ctx.lineTo(0, 0);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();

  // Cán bần gỗ ấm (nằm ngay trong tay cầm)
  ctx.strokeStyle = pal.grip;
  ctx.lineWidth = 3.2 * scale;
  ctx.beginPath();
  ctx.moveTo(buttX, buttY);
  ctx.lineTo(dirX * 6 * scale, dirY * 6 * scale);
  ctx.stroke();

  // Thân cần chuyển sắc từ gốc ra ngọn
  const grad = ctx.createLinearGradient(0, 0, tipX, tipY);
  grad.addColorStop(0, pal.shaft);
  grad.addColorStop(1, pal.tip);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.6 * scale;
  ctx.beginPath();
  ctx.moveTo(dirX * 4 * scale, dirY * 4 * scale);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();

  // Khoen dẫn dây nhỏ dọc thân cần
  ctx.fillStyle = '#fde68a';
  for (const t of [0.35, 0.65, 0.94]) {
    const u = 1 - t;
    const gx = 2 * u * t * midX + t * t * tipX;
    const gy = 2 * u * t * midY + t * t * tipY;
    ctx.beginPath();
    ctx.arc(gx, gy, 1.15 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Máy câu nhỏ (Spinning Reel) gắn ngay dưới tay cầm
  const rx = dirX * 9 * scale + perpX * 4.2 * scale;
  const ry = dirY * 9 * scale + perpY * 4.2 * scale;
  ctx.fillStyle = pal.reel;
  ctx.strokeStyle = '#4a2b20';
  ctx.lineWidth = 1.15 * scale;
  ctx.beginPath();
  ctx.arc(rx, ry, 3.0 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(rx, ry, 1.1 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Dây câu & Phao câu sống động nối trực tiếp từ ngọn cần!
  if (lineMode === 'taut') {
    const tugX = Math.sin(timeSec * 12) * 2.5 * scale;
    const endX = tipX + 20 * scale + tugX;
    const endY = tipY + 34 * scale + Math.cos(timeSec * 8) * 2 * scale;

    ctx.strokeStyle = 'rgba(240, 249, 255, 0.92)';
    ctx.lineWidth = Math.max(1.1, 1.25 * scale);
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + endX) * 0.5 + 3 * scale, (tipY + endY) * 0.5 + 4 * scale, endX, endY);
    ctx.stroke();

    // Vòng sóng nước bắn tung tóe quanh phao
    const rip = (timeSec * 2.2) % 1;
    ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - rip) * 0.85})`;
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.ellipse(endX, endY + 2 * scale, (4 + rip * 10) * scale, (1.8 + rip * 4.2) * scale, 0, 0, Math.PI * 2);
    ctx.stroke();

    drawMiniBobber(ctx, endX, endY, scale, pal.bobber);
  } else if (lineMode === 'dangle' || lineMode === 'celebrate') {
    const sway = Math.sin(timeSec * 3.4) * 5 * scale;
    const endX = tipX + sway;
    const endY = tipY + 22 * scale;
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.85)';
    ctx.lineWidth = Math.max(1, 1.1 * scale);
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(tipX + sway * 0.4, tipY + 12 * scale, endX, endY);
    ctx.stroke();
    drawMiniBobber(ctx, endX, endY, scale * 0.92, pal.bobber);
  }

  // Bàn tay Chibi dễ thương nắm chặt lấy cán cần ngay tại gốc (0, 0) => tuyệt đối không bao giờ hở!
  ctx.fillStyle = handSkin;
  ctx.strokeStyle = '#5c3424';
  ctx.lineWidth = 1.35 * scale;
  ctx.beginPath();
  ctx.ellipse(0.6 * scale, 0.2 * scale, 3.6 * scale, 3.2 * scale, rodAngle * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawMiniBobber(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, topCol: string) {
  const r = 3.1 * scale;
  ctx.save();
  ctx.translate(x, y);
  // Nửa trên đỏ/màu phao
  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.fill();
  // Nửa dưới trắng kem
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI);
  ctx.fill();
  // Viền nâu ấm
  ctx.strokeStyle = '#4a2b20';
  ctx.lineWidth = 1.05 * scale;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  // Chấm sáng bóng
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.35, -r * 0.35, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- Bộ nướng Spritesheet 26 khung 4 hướng cho Phaser 3!

// Khung 96×120 xếp lưới 2D 6×5 (576×600px ≈ 1.38MB thay vì dải ngang 4992×240px vượt ngưỡng 4096px GPU mobile!)
export const SHEET_FRAME_W = 96;
export const SHEET_FRAME_H = 120;
export const SHEET_COLS = 6;
export const SHEET_FRAME_NAMES = [
  'idle_0',
  'idle_1',
  'walk_0',
  'walk_1',
  'walk_2',
  'walk_3',
  'walk_4',
  'walk_5',
  'cast_back',
  'cast_fwd',
  'reel_0',
  'reel_1',
  'idle_up_0',
  'idle_up_1',
  'walk_up_0',
  'walk_up_1',
  'walk_up_2',
  'walk_up_3',
  'walk_up_4',
  'walk_up_5',
  'walk_side_0',
  'walk_side_1',
  'walk_side_2',
  'walk_side_3',
  'walk_side_4',
  'walk_side_5',
  // 26..29: 4 khung ngồi trong lòng thuyền (lấp gọn 4 ô trống cuối lưới 6×5 — 0 tốn thêm VRAM!)
  'boat_0',
  'boat_1',
  'boat_up_0',
  'boat_up_1',
] as const;

export type ChibiSheetFrame = (typeof SHEET_FRAME_NAMES)[number];

export const SHEET_ROWS = Math.ceil(SHEET_FRAME_NAMES.length / SHEET_COLS);

export function sheetFrameRect(i: number): { x: number; y: number; w: number; h: number } {
  return {
    x: (i % SHEET_COLS) * SHEET_FRAME_W,
    y: Math.floor(i / SHEET_COLS) * SHEET_FRAME_H,
    w: SHEET_FRAME_W,
    h: SHEET_FRAME_H,
  };
}

const SHEET_FRAME_SPECS: {
  action: RigAction;
  timeSec: number;
  isBack: boolean;
  viewDir: RigViewDir;
  inBoatClip?: boolean;
}[] = [
  // 0..1: idle mặt trước
  { action: 'idle', timeSec: 0.0, isBack: false, viewDir: 'front' },
  { action: 'idle', timeSec: Math.PI / 2.6, isBack: false, viewDir: 'front' },
  // 2..7: 6 khung bước đi xuống mặt trước (walk_0..5: bước lon ton gập gối tự nhiên!)
  ...Array.from({ length: 6 }, (_, i) => ({
    action: 'walk' as RigAction,
    timeSec: ((i / 6) * Math.PI * 2) / 7.8,
    isBack: false,
    viewDir: 'front' as RigViewDir,
  })),
  // 8..9: quăng cần
  { action: 'cast', timeSec: 0.3 * 2.2, isBack: false, viewDir: 'side' },
  { action: 'cast', timeSec: 0.5 * 2.2, isBack: false, viewDir: 'side' },
  // 10..11: giật cá
  { action: 'reel', timeSec: 0.0, isBack: false, viewDir: 'side' },
  { action: 'reel', timeSec: Math.PI / 8.2, isBack: false, viewDir: 'side' },
  // 12..13: đứng quay lưng (idle_up_0..1)
  { action: 'idle', timeSec: 0.0, isBack: true, viewDir: 'back' },
  { action: 'idle', timeSec: Math.PI / 2.6, isBack: true, viewDir: 'back' },
  // 14..19: đi lên quay lưng (walk_up_0..5)
  ...Array.from({ length: 6 }, (_, i) => ({
    action: 'walk' as RigAction,
    timeSec: ((i / 6) * Math.PI * 2) / 7.8,
    isBack: true,
    viewDir: 'back' as RigViewDir,
  })),
  // 20..25: đi ngang trái/phải (walk_side_0..5)
  ...Array.from({ length: 6 }, (_, i) => ({
    action: 'walk' as RigAction,
    timeSec: ((i / 6) * Math.PI * 2) / 7.8,
    isBack: false,
    viewDir: 'side' as RigViewDir,
  })),
  // 26..27: ngồi trong lòng thuyền nhìn trước/ngang (gọn chân trong khoang, nhún êm theo sóng!)
  { action: 'boat', timeSec: 0.0, isBack: false, viewDir: 'front', inBoatClip: true },
  { action: 'boat', timeSec: Math.PI / 2.8, isBack: false, viewDir: 'front', inBoatClip: true },
  // 28..29: ngồi trong lòng thuyền quay lưng lên Bắc
  { action: 'boat', timeSec: 0.0, isBack: true, viewDir: 'back', inBoatClip: true },
  { action: 'boat', timeSec: Math.PI / 2.8, isBack: true, viewDir: 'back', inBoatClip: true },
];

/**
 * Nướng spritesheet 26 khung hình (4992×240 px) cho nhân vật người chơi bằng hệ thống Hybrid Studio Paper-Doll:
 * - Giữ nguyên vĩnh viễn danh tính khuôn mặt/mái tóc từ `base_<chibiId>.png`
 * - Mặc trọn bộ 10 lớp trang phục trong `look` xuyên suốt cả 4 hướng (`walk_0..5` trước, `walk_up_0..5` sau, `walk_side_0..5` ngang!)
 * - Dùng trực tiếp trong `WorldScene.ts` cho cả người chơi chính lẫn người chơi online!
 */
export function bakePlayerSpritesheet(
  baseImg: HTMLImageElement,
  chibiId: PlayableChibiId,
  look: AvatarLook,
): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = SHEET_FRAME_W * SHEET_COLS;
  cv.height = SHEET_FRAME_H * SHEET_ROWS;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const drawW = SHEET_FRAME_W * 0.86;
  const drawH = drawW * (480 / 384);

  SHEET_FRAME_SPECS.forEach((sp, i) => {
    const r = sheetFrameRect(i);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    drawRiggedChibi(ctx, baseImg, {
      spriteId: chibiId,
      look,
      usePaperDoll: true,
      cx: r.x + r.w * 0.5,
      groundY: r.y + r.h * 0.945,
      drawW,
      drawH,
      facingLeft: false,
      action: sp.action,
      timeSec: sp.timeSec,
      rodId: null, // Cần câu vẽ sống bằng Bezier thật trong WorldScene để uốn cong theo phao!
      showShadow: false,
      showFx: false,
      isBackView: sp.isBack,
      viewDir: sp.viewDir,
      inBoatClip: sp.inBoatClip,
    });
    ctx.restore();
  });

  return cv;
}

/**
 * Tạo spritesheet 26 khung hình dạng lưới 2D (576×600px — an toàn dưới 1024px cho mọi GPU) cho Phaser 3:
 * - Nếu truyền `look` hợp lệ (không phải NPC) cùng `PlayableChibiId` và `img` là `base_<id>.png` -> tự động dùng Paper-Doll!
 * - Với NPC / cư dân tĩnh (`npc_fisher`, `npc_stylist`, `npc_boatman`, `folk_*`) -> giữ nguyên ảnh minh họa sắc nét!
 */
export function bakeChibiPhaserSheet(
  img: HTMLImageElement,
  spriteId: ChibiSpriteId,
  backImg?: HTMLImageElement | null,
  look?: AvatarLook | null,
): HTMLCanvasElement {
  if (look && isPlayableChibiId(spriteId) && !isNpcLook(look)) {
    return bakePlayerSpritesheet(img, spriteId, look);
  }

  const cv = document.createElement('canvas');
  cv.width = SHEET_FRAME_W * SHEET_COLS;
  cv.height = SHEET_FRAME_H * SHEET_ROWS;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const drawW = SHEET_FRAME_W * 0.86;
  const drawH = drawW * (480 / 384);

  const fallbackCachedBack = backImg === undefined ? getChibiBackImage(spriteId) : null;
  const upSource =
    (backImg && backImg.naturalWidth > 0 ? backImg : null) ??
    (fallbackCachedBack && fallbackCachedBack.naturalWidth > 0 ? fallbackCachedBack : null) ??
    img;

  SHEET_FRAME_SPECS.forEach((sp, i) => {
    const r = sheetFrameRect(i);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    drawRiggedChibi(ctx, sp.isBack ? upSource : img, {
      spriteId,
      usePaperDoll: false,
      cx: r.x + r.w * 0.5,
      groundY: r.y + r.h * 0.945,
      drawW,
      drawH,
      facingLeft: false,
      action: sp.action,
      timeSec: sp.timeSec,
      rodId: null, // Cần câu vẽ sống bằng Bezier thật trong WorldScene để uốn cong theo phao!
      showShadow: false, // Bóng đất do WorldScene quản lý riêng
      showFx: false,
      isBackView: sp.isBack,
      viewDir: sp.viewDir,
      inBoatClip: sp.inBoatClip,
    });
    ctx.restore();
  });

  return cv;
}
