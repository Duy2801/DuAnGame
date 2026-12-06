import {
  COSMETIC_LOOK,
  EAR_COLOR,
  FACE_STYLE,
  NECK_COLOR,
  drawBackGear,
  drawGlasses,
  drawHat,
  type AvatarLook,
  type BottomStyle,
  type ShoeStyle,
  type TopStyle,
} from './avatar';
import type { PlayableChibiId } from './chibiSprites';
import { COSMETIC_BY_ID, type RodRarity } from '../game/config/shops';

/**
 * Hybrid Studio Paper-Doll & Layered Clothing Compositor
 * - Nền nhân vật cố định từ 12 sprite studio `public/assets/chars/base_<id>.png` (384×480)
 * - Hiệu chuẩn neo giải phẫu riêng từng nhân vật (BaseDollAnchors) giúp mũ, kính, khuyên tai,
 *   vòng cổ, áo/váy/áo khoác, quần/chân váy, giày/ủng và ba-lô vừa khít 100% không lệch nổi.
 * - Tách sẵn 5 lớp khớp (`behind`, `legL`, `legR`, `torso`, `head`) cho cả mặt trước và góc sau lưng
 *   thật (`isBackView`), cache LRU (64 mục) để hoạt ảnh 60fps & nướng spritesheet Phaser siêu mượt.
 */

export const DOLL_W = 384;
export const DOLL_H = 480;

const INK = '#4b2e26';

export type BackHairSilhouette =
  | 'long_wavy'
  | 'bob'
  | 'twintails'
  | 'medium_straight'
  | 'long_hime'
  | 'short_boy'
  | 'swept_boy'
  | 'short_round'
  | 'spiky_boy'
  | 'wolf_boy';

export interface BaseDollAnchors {
  centerX: number;
  crownY: number;
  hatLineY: number;
  headWidth: number;
  eyeY: number;
  eyeSpan: number;
  earY: number;
  earOffset: number;
  chinY: number;
  neckY: number;
  shoulderY: number;
  torsoTopY: number;
  torsoBotY: number;
  torsoHalfW: number;
  sleeveOuterX: number;
  sleeveBotY: number;
  armEndX: number;
  armEndY: number;
  shortsTopY: number;
  shortsBotY: number;
  shortsHalfW: number;
  hipY: number;
  kneeY: number;
  ankleY: number;
  footBotY: number;
  legLX: number;
  legRX: number;
  footHalfW: number;
  handX: number;
  handY: number;
  skin: string;
  hairColor: string;
  hairShadow: string;
  hairHighlight: string;
  backHair: BackHairSilhouette;
  /** Vùng tóc dài rơi xuống hai bên thân dưới (giữ nguyên thuộc lớp thân khi tách khớp chân) */
  longHairBotY?: number;
}

/** Neo giải phẫu đo chính xác theo pixel cho toàn bộ 12 mannequin gốc `base_*.png` (384×480) */
export const BASE_DOLL_ANCHORS: Record<PlayableChibiId, BaseDollAnchors> = {
  f_lotus: {
    centerX: 0.5,
    crownY: 0.082,
    hatLineY: 0.162,
    headWidth: 0.36,
    eyeY: 0.296,
    eyeSpan: 0.156,
    earY: 0.332,
    earOffset: 0.142,
    chinY: 0.392,
    neckY: 0.414,
    shoulderY: 0.432,
    torsoTopY: 0.422,
    torsoBotY: 0.628,
    torsoHalfW: 0.108,
    sleeveOuterX: 0.156,
    sleeveBotY: 0.518,
    armEndX: 0.214,
    armEndY: 0.625,
    shortsTopY: 0.618,
    shortsBotY: 0.698,
    shortsHalfW: 0.132,
    hipY: 0.69,
    kneeY: 0.79,
    ankleY: 0.896,
    footBotY: 0.953,
    legLX: 0.44,
    legRX: 0.556,
    footHalfW: 0.044,
    handX: 0.7,
    handY: 0.635,
    skin: '#fce8da',
    hairColor: '#a66850',
    hairShadow: '#764433',
    hairHighlight: '#cf957a',
    backHair: 'long_wavy',
    longHairBotY: 0.65,
  },
  f_angler: {
    centerX: 0.5,
    crownY: 0.082,
    hatLineY: 0.162,
    headWidth: 0.355,
    eyeY: 0.296,
    eyeSpan: 0.156,
    earY: 0.316,
    earOffset: 0.154,
    chinY: 0.39,
    neckY: 0.41,
    shoulderY: 0.426,
    torsoTopY: 0.416,
    torsoBotY: 0.62,
    torsoHalfW: 0.106,
    sleeveOuterX: 0.152,
    sleeveBotY: 0.514,
    armEndX: 0.212,
    armEndY: 0.624,
    shortsTopY: 0.61,
    shortsBotY: 0.694,
    shortsHalfW: 0.128,
    hipY: 0.686,
    kneeY: 0.79,
    ankleY: 0.896,
    footBotY: 0.953,
    legLX: 0.442,
    legRX: 0.554,
    footHalfW: 0.044,
    handX: 0.698,
    handY: 0.632,
    skin: '#ffe8d8',
    hairColor: '#e4b472',
    hairShadow: '#b88240',
    hairHighlight: '#f9dc9e',
    backHair: 'bob',
  },
  f_sailor: {
    centerX: 0.5,
    crownY: 0.082,
    hatLineY: 0.17,
    headWidth: 0.382,
    eyeY: 0.335,
    eyeSpan: 0.162,
    earY: 0.355,
    earOffset: 0.194,
    chinY: 0.435,
    neckY: 0.453,
    shoulderY: 0.468,
    torsoTopY: 0.46,
    torsoBotY: 0.654,
    torsoHalfW: 0.108,
    sleeveOuterX: 0.154,
    sleeveBotY: 0.558,
    armEndX: 0.205,
    armEndY: 0.66,
    shortsTopY: 0.644,
    shortsBotY: 0.72,
    shortsHalfW: 0.126,
    hipY: 0.712,
    kneeY: 0.805,
    ankleY: 0.898,
    footBotY: 0.953,
    legLX: 0.442,
    legRX: 0.555,
    footHalfW: 0.044,
    handX: 0.695,
    handY: 0.662,
    skin: '#ffede1',
    hairColor: '#ffc8cd',
    hairShadow: '#dc939e',
    hairHighlight: '#ffeaec',
    backHair: 'twintails',
    longHairBotY: 0.64,
  },
  f_rainy: {
    centerX: 0.492,
    crownY: 0.084,
    hatLineY: 0.174,
    headWidth: 0.4,
    eyeY: 0.346,
    eyeSpan: 0.17,
    earY: 0.368,
    earOffset: 0.19,
    chinY: 0.455,
    neckY: 0.472,
    shoulderY: 0.488,
    torsoTopY: 0.48,
    torsoBotY: 0.668,
    torsoHalfW: 0.105,
    sleeveOuterX: 0.154,
    sleeveBotY: 0.572,
    armEndX: 0.194,
    armEndY: 0.68,
    shortsTopY: 0.656,
    shortsBotY: 0.734,
    shortsHalfW: 0.126,
    hipY: 0.725,
    kneeY: 0.812,
    ankleY: 0.9,
    footBotY: 0.953,
    legLX: 0.436,
    legRX: 0.548,
    footHalfW: 0.044,
    handX: 0.682,
    handY: 0.678,
    skin: '#feebdd',
    hairColor: '#ef9f63',
    hairShadow: '#c46f38',
    hairHighlight: '#ffca99',
    backHair: 'medium_straight',
    longHairBotY: 0.6,
  },
  f_kimono: {
    centerX: 0.5,
    crownY: 0.082,
    hatLineY: 0.17,
    headWidth: 0.4,
    eyeY: 0.345,
    eyeSpan: 0.17,
    earY: 0.358,
    earOffset: 0.208,
    chinY: 0.448,
    neckY: 0.468,
    shoulderY: 0.482,
    torsoTopY: 0.474,
    torsoBotY: 0.668,
    torsoHalfW: 0.11,
    sleeveOuterX: 0.156,
    sleeveBotY: 0.57,
    armEndX: 0.204,
    armEndY: 0.674,
    shortsTopY: 0.656,
    shortsBotY: 0.74,
    shortsHalfW: 0.132,
    hipY: 0.73,
    kneeY: 0.816,
    ankleY: 0.9,
    footBotY: 0.953,
    legLX: 0.442,
    legRX: 0.556,
    footHalfW: 0.044,
    handX: 0.695,
    handY: 0.675,
    skin: '#feeadc',
    hairColor: '#2c3248',
    hairShadow: '#191d2d',
    hairHighlight: '#586182',
    backHair: 'long_hime',
    longHairBotY: 0.76,
  },
  f_cozy: {
    centerX: 0.5,
    crownY: 0.082,
    hatLineY: 0.166,
    headWidth: 0.372,
    eyeY: 0.322,
    eyeSpan: 0.16,
    earY: 0.345,
    earOffset: 0.146,
    chinY: 0.425,
    neckY: 0.446,
    shoulderY: 0.462,
    torsoTopY: 0.454,
    torsoBotY: 0.654,
    torsoHalfW: 0.11,
    sleeveOuterX: 0.156,
    sleeveBotY: 0.552,
    armEndX: 0.208,
    armEndY: 0.652,
    shortsTopY: 0.644,
    shortsBotY: 0.724,
    shortsHalfW: 0.13,
    hipY: 0.715,
    kneeY: 0.808,
    ankleY: 0.898,
    footBotY: 0.953,
    legLX: 0.438,
    legRX: 0.558,
    footHalfW: 0.045,
    handX: 0.695,
    handY: 0.654,
    skin: '#ffede0',
    hairColor: '#e8e7f0',
    hairShadow: '#bebcd0',
    hairHighlight: '#ffffff',
    backHair: 'long_wavy',
    longHairBotY: 0.72,
  },
  m_angler: {
    centerX: 0.5,
    crownY: 0.084,
    hatLineY: 0.174,
    headWidth: 0.4,
    eyeY: 0.335,
    eyeSpan: 0.175,
    earY: 0.355,
    earOffset: 0.194,
    chinY: 0.438,
    neckY: 0.456,
    shoulderY: 0.47,
    torsoTopY: 0.462,
    torsoBotY: 0.674,
    torsoHalfW: 0.118,
    sleeveOuterX: 0.17,
    sleeveBotY: 0.564,
    armEndX: 0.212,
    armEndY: 0.665,
    shortsTopY: 0.662,
    shortsBotY: 0.77,
    shortsHalfW: 0.138,
    hipY: 0.758,
    kneeY: 0.832,
    ankleY: 0.902,
    footBotY: 0.953,
    legLX: 0.418,
    legRX: 0.578,
    footHalfW: 0.049,
    handX: 0.702,
    handY: 0.665,
    skin: '#ffe8d7',
    hairColor: '#8a5241',
    hairShadow: '#5e3427',
    hairHighlight: '#ba7e66',
    backHair: 'short_boy',
  },
  m_sailor: {
    centerX: 0.5,
    crownY: 0.095,
    hatLineY: 0.18,
    headWidth: 0.382,
    eyeY: 0.335,
    eyeSpan: 0.17,
    earY: 0.352,
    earOffset: 0.186,
    chinY: 0.432,
    neckY: 0.45,
    shoulderY: 0.465,
    torsoTopY: 0.456,
    torsoBotY: 0.67,
    torsoHalfW: 0.115,
    sleeveOuterX: 0.168,
    sleeveBotY: 0.564,
    armEndX: 0.208,
    armEndY: 0.668,
    shortsTopY: 0.658,
    shortsBotY: 0.796,
    shortsHalfW: 0.138,
    hipY: 0.785,
    kneeY: 0.848,
    ankleY: 0.906,
    footBotY: 0.953,
    legLX: 0.43,
    legRX: 0.568,
    footHalfW: 0.047,
    handX: 0.7,
    handY: 0.668,
    skin: '#fee9d5',
    hairColor: '#f4c068',
    hairShadow: '#c78934',
    hairHighlight: '#ffe3a0',
    backHair: 'swept_boy',
  },
  m_rainy: {
    centerX: 0.5,
    crownY: 0.084,
    hatLineY: 0.182,
    headWidth: 0.43,
    eyeY: 0.365,
    eyeSpan: 0.194,
    earY: 0.388,
    earOffset: 0.214,
    chinY: 0.482,
    neckY: 0.498,
    shoulderY: 0.514,
    torsoTopY: 0.506,
    torsoBotY: 0.704,
    torsoHalfW: 0.118,
    sleeveOuterX: 0.166,
    sleeveBotY: 0.604,
    armEndX: 0.205,
    armEndY: 0.702,
    shortsTopY: 0.692,
    shortsBotY: 0.79,
    shortsHalfW: 0.132,
    hipY: 0.78,
    kneeY: 0.846,
    ankleY: 0.906,
    footBotY: 0.953,
    legLX: 0.44,
    legRX: 0.56,
    footHalfW: 0.046,
    handX: 0.695,
    handY: 0.7,
    skin: '#ffecdc',
    hairColor: '#31374c',
    hairShadow: '#1b1f2f',
    hairHighlight: '#5c6687',
    backHair: 'short_round',
  },
  m_aloha: {
    centerX: 0.496,
    crownY: 0.114,
    hatLineY: 0.196,
    headWidth: 0.38,
    eyeY: 0.345,
    eyeSpan: 0.162,
    earY: 0.365,
    earOffset: 0.166,
    chinY: 0.442,
    neckY: 0.458,
    shoulderY: 0.472,
    torsoTopY: 0.464,
    torsoBotY: 0.66,
    torsoHalfW: 0.108,
    sleeveOuterX: 0.156,
    sleeveBotY: 0.56,
    armEndX: 0.198,
    armEndY: 0.654,
    shortsTopY: 0.648,
    shortsBotY: 0.768,
    shortsHalfW: 0.128,
    hipY: 0.758,
    kneeY: 0.832,
    ankleY: 0.902,
    footBotY: 0.953,
    legLX: 0.428,
    legRX: 0.562,
    footHalfW: 0.045,
    handX: 0.688,
    handY: 0.655,
    skin: '#ffebdd',
    hairColor: '#f5c76e',
    hairShadow: '#c58932',
    hairHighlight: '#ffe6a4',
    backHair: 'spiky_boy',
  },
  m_captain: {
    centerX: 0.504,
    crownY: 0.108,
    hatLineY: 0.192,
    headWidth: 0.4,
    eyeY: 0.358,
    eyeSpan: 0.175,
    earY: 0.378,
    earOffset: 0.19,
    chinY: 0.458,
    neckY: 0.474,
    shoulderY: 0.488,
    torsoTopY: 0.48,
    torsoBotY: 0.67,
    torsoHalfW: 0.108,
    sleeveOuterX: 0.156,
    sleeveBotY: 0.574,
    armEndX: 0.162,
    armEndY: 0.688,
    shortsTopY: 0.658,
    shortsBotY: 0.772,
    shortsHalfW: 0.132,
    hipY: 0.762,
    kneeY: 0.834,
    ankleY: 0.902,
    footBotY: 0.953,
    legLX: 0.432,
    legRX: 0.576,
    footHalfW: 0.049,
    handX: 0.656,
    handY: 0.692,
    skin: '#fdeadb',
    hairColor: '#e6e6ec',
    hairShadow: '#b8b8c8',
    hairHighlight: '#ffffff',
    backHair: 'wolf_boy',
  },
  m_casual: {
    centerX: 0.504,
    crownY: 0.104,
    hatLineY: 0.195,
    headWidth: 0.41,
    eyeY: 0.365,
    eyeSpan: 0.18,
    earY: 0.388,
    earOffset: 0.196,
    chinY: 0.474,
    neckY: 0.492,
    shoulderY: 0.506,
    torsoTopY: 0.498,
    torsoBotY: 0.694,
    torsoHalfW: 0.114,
    sleeveOuterX: 0.16,
    sleeveBotY: 0.594,
    armEndX: 0.205,
    armEndY: 0.694,
    shortsTopY: 0.682,
    shortsBotY: 0.768,
    shortsHalfW: 0.126,
    hipY: 0.758,
    kneeY: 0.834,
    ankleY: 0.904,
    footBotY: 0.953,
    legLX: 0.44,
    legRX: 0.568,
    footHalfW: 0.047,
    handX: 0.698,
    handY: 0.694,
    skin: '#ffe6d4',
    hairColor: '#a8664b',
    hairShadow: '#77402b',
    hairHighlight: '#d19072',
    backHair: 'wolf_boy',
  },
};

// ---------------------------------------------------------------- Color & Studio Shading Helpers

function parseColor(col: string): [number, number, number] {
  const rgbMatch = col.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  const clean = col.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [180, 180, 180];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clamp255(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function shadeHex(col: string, delta: number): string {
  const [r, g, b] = parseColor(col);
  return `rgb(${clamp255(r + delta)},${clamp255(g + delta)},${clamp255(b + delta)})`;
}

function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseColor(a);
  const [r2, g2, b2] = parseColor(b);
  return `rgb(${clamp255(r1 + (r2 - r1) * t)},${clamp255(g1 + (g2 - g1) * t)},${clamp255(b1 + (b2 - b1) * t)})`;
}

function alphaHex(col: string, alpha: number): string {
  const [r, g, b] = parseColor(col);
  return `rgba(${r},${g},${b},${alpha})`;
}

function celGrad(ctx: CanvasRenderingContext2D, y0: number, y1: number, base: string, hi = 24, lo = -22): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, shadeHex(base, hi));
  g.addColorStop(0.58, base);
  g.addColorStop(1, mixHex(shadeHex(base, lo), '#3d2238', 0.1));
  return g;
}

function inkOf(color: string): string {
  return mixHex(color, INK, 0.72);
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawStar4(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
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

function drawFlower(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, petal: string, center: string) {
  ctx.save();
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRibbonBow(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = inkOf(color);
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  // Tails
  ctx.fillStyle = shadeHex(color, -14);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(s * size * 0.55, size * 0.75, s * size * 0.85, size * 1.45);
    ctx.lineTo(s * size * 0.32, size * 1.28);
    ctx.lineTo(0, size * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Loops
  ctx.fillStyle = celGrad(ctx, -size * 0.7, size * 0.7, color, 26, -24);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(s * size * 0.55, -size * 0.95, s * size * 1.35, -size * 0.55, s * size * 1.15, size * 0.15);
    ctx.bezierCurveTo(s * size * 1.0, size * 0.65, s * size * 0.35, size * 0.45, 0, size * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Center knot
  ctx.fillStyle = shadeHex(color, 18);
  ctx.beginPath();
  ctx.ellipse(0, 0.5, size * 0.28, size * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function rarityOfId(id?: string | null): RodRarity | null {
  if (!id) return null;
  return COSMETIC_BY_ID[id]?.rarity ?? null;
}

function drawRarityShimmer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rarity: RodRarity | null,
) {
  if (!rarity || rarity === 'N' || rarity === 'R') return;
  const col =
    rarity === 'MYTHIC'
      ? '#67e8f9'
      : rarity === 'UR'
        ? '#fde047'
        : rarity === 'SSR'
          ? '#fbbf24'
          : '#e9d5ff';
  const count = rarity === 'MYTHIC' ? 5 : rarity === 'UR' ? 4 : rarity === 'SSR' ? 3 : 2;
  ctx.save();
  // Ánh lụa chéo tinh tế cho trang phục cao cấp SSR / UR / MYTHIC
  if (rarity === 'SSR' || rarity === 'UR' || rarity === 'MYTHIC') {
    const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.42, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, rarity === 'MYTHIC' ? 'rgba(103,232,249,0.22)' : 'rgba(254,240,138,0.18)');
    sheen.addColorStop(0.58, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = rarity === 'SR' ? 0.58 : 0.9;
  const pts: [number, number, number][] = [
    [0.24, 0.28, 5.6],
    [0.74, 0.36, 4.9],
    [0.48, 0.66, 5.4],
    [0.28, 0.78, 4.3],
    [0.72, 0.74, 4.8],
  ];
  for (let i = 0; i < count; i++) {
    const [fx, fy, r] = pts[i];
    drawStar4(ctx, x + w * fx, y + h * fy, r, i % 2 === 0 ? '#ffffff' : col);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Resolution Helpers

function isLongDressTop(style: TopStyle, female: boolean): boolean {
  return (
    style === 'sundress_daisy' ||
    style === 'dress' ||
    style === 'gown' ||
    style === 'robe' ||
    style === 'kimono_summer' ||
    style === 'sakura_kimono' ||
    style === 'hanbok' ||
    style === 'aurora_empress' ||
    style === 'battledress' ||
    (style === 'galaxy_tuxedo' && female)
  );
}

function isLongCoatTop(style: TopStyle): boolean {
  return (
    style === 'aodai' ||
    style === 'admiral_coat' ||
    style === 'captain_coat' ||
    style === 'royal' ||
    style === 'raincoat' ||
    style === 'rainbow_rain' ||
    style === 'sunset_cloak' ||
    style === 'nebula_coat' ||
    style === 'master_jacket'
  );
}

function isLongSleeveTop(style: TopStyle): boolean {
  return (
    style === 'raincoat' ||
    style === 'rainbow_rain' ||
    style === 'cozy_knit' ||
    style === 'captain_coat' ||
    style === 'admiral_coat' ||
    style === 'kimono_summer' ||
    style === 'sakura_kimono' ||
    style === 'hanbok' ||
    style === 'hoodie' ||
    style === 'jacket' ||
    style === 'aodai' ||
    style === 'royal' ||
    style === 'robe' ||
    style === 'gown' ||
    style === 'cardigan' ||
    style === 'bomber' ||
    style === 'plaid_shirt' ||
    style === 'galaxy_tuxedo' ||
    style === 'aurora_empress' ||
    style === 'sunset_cloak' ||
    style === 'nebula_coat' ||
    style === 'master_jacket' ||
    style === 'leather' ||
    style === 'chain' ||
    style === 'plate' ||
    style === 'plate_dragon'
  );
}

function isTrouserBottom(style: BottomStyle, female = false): boolean {
  return (
    style === 'pants' ||
    style === 'ripped_jeans' ||
    style === 'waders' ||
    style === 'imperial_silk' ||
    (!female && (style === 'sunset_silk' || style === 'starfall_silk'))
  );
}

function isSkirtBottom(style: BottomStyle, female = false): boolean {
  return (
    style === 'skirt' ||
    style === 'denim_skirt' ||
    style === 'plaid_skirt' ||
    style === 'mermaid_skirt' ||
    style === 'nebula_skirt' ||
    (female && (style === 'sunset_silk' || style === 'starfall_silk'))
  );
}

function shouldRenderTop(look: AvatarLook): boolean {
  if (look.equippedCosmetics !== undefined) {
    return Boolean(look.equippedCosmetics.top) || Boolean(look.pauldrons);
  }
  return true;
}

function shouldRenderBottom(look: AvatarLook): boolean {
  if (look.bottom.style === 'none') return false;
  if (look.equippedCosmetics !== undefined) {
    if (look.equippedCosmetics.bottom) return true;
    // Áo dài / bộ trang phục tự kèm quần trong COSMETIC_LOOK
    const topId = look.equippedCosmetics.top;
    if (topId) {
      const raw = COSMETIC_LOOK[topId];
      const patch = raw && 'm' in raw && 'f' in raw ? (look.female ? raw.f : raw.m) : raw;
      if (patch?.bottom && patch.bottom.style !== 'none') return true;
    }
    return false;
  }
  return true;
}

function shouldRenderShoes(look: AvatarLook): boolean {
  if (look.shoes.style === 'none') return false;
  if (look.equippedCosmetics !== undefined) {
    return Boolean(look.equippedCosmetics.shoes);
  }
  return true;
}

// ---------------------------------------------------------------- 1. SHOES (per-foot, articulates cleanly!)

function drawSingleShoe(
  ctx: CanvasRenderingContext2D,
  style: ShoeStyle,
  color: string,
  shoeId: string | null | undefined,
  a: BaseDollAnchors,
  side: 'L' | 'R',
  isBack: boolean,
) {
  const fx = (side === 'L' ? a.legLX : a.legRX) * DOLL_W;
  const fw = a.footHalfW * DOLL_W;
  const botY = a.footBotY * DOLL_H + 1.5;
  const ankY = a.ankleY * DOLL_H;
  const dir = side === 'L' ? -1 : 1;
  const rarity = rarityOfId(shoeId);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;

  // Vẽ tất/vớ cao nhẹ nếu giày thấp cổ & không đi sandal/ủng/cá mập
  if (
    ![
      'rain_boots',
      'sandals',
      'shark_slides',
      'arctic_boots',
      'boots',
      'hermes_wings',
      'aurora_royal',
      'sunset_sandals',
      'starlight_boots',
    ].includes(style) &&
    shoeId !== 'shoes_glass'
  ) {
    const sockTop = ankY - 12;
    ctx.fillStyle = '#fcfbf8';
    roundRectPath(ctx, fx - fw * 0.84, sockTop, fw * 1.68, botY - sockTop - 10, 4);
    ctx.fill();
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.lineWidth = 2.8;
  }

  switch (style) {
    case 'rain_boots': {
      const topY = ankY - 26;
      const bw = fw * 1.18;
      ctx.fillStyle = celGrad(ctx, topY, botY, color, 28, -26);
      ctx.beginPath();
      ctx.moveTo(fx - bw * 0.86, topY);
      ctx.lineTo(fx + bw * 0.86, topY);
      ctx.lineTo(fx + bw * 0.98, botY - 10);
      ctx.quadraticCurveTo(fx + bw * 1.08, botY, fx, botY);
      ctx.quadraticCurveTo(fx - bw * 1.08, botY, fx - bw * 0.98, botY - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Đế chống trượt màu nâu sẫm
      ctx.fillStyle = '#5c3b28';
      roundRectPath(ctx, fx - bw * 1.02, botY - 7.5, bw * 2.04, 8, 4);
      ctx.fill();
      ctx.stroke();
      // Viền cổ ủng nổi
      ctx.fillStyle = shadeHex(color, 34);
      roundRectPath(ctx, fx - bw * 0.94, topY - 3, bw * 1.88, 9, 4.5);
      ctx.fill();
      ctx.stroke();
      // Vệt bóng cao su bóng mượt
      if (!isBack) {
        ctx.strokeStyle = 'rgba(255,255,255,0.68)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(fx - bw * 0.42, topY + 11);
        ctx.lineTo(fx - bw * 0.46, botY - 14);
        ctx.stroke();
      }
      break;
    }
    case 'sandals': {
      const bw = fw * 1.12;
      // Đế cói/da phẳng bên dưới bàn chân
      ctx.fillStyle = celGrad(ctx, botY - 9, botY, shadeHex(color, -26), 16, -24);
      roundRectPath(ctx, fx - bw, botY - 8.5, bw * 2, 9.5, 4.5);
      ctx.fill();
      ctx.stroke();
      // Quai da chữ X / ngang cổ chân
      ctx.fillStyle = celGrad(ctx, ankY - 2, botY - 8, color, 24, -20);
      roundRectPath(ctx, fx - bw * 0.92, botY - 19, bw * 1.84, 7.5, 3.5);
      ctx.fill();
      ctx.stroke();
      if (!isBack) {
        // Quai cổ chân & khóa đồng nhỏ
        roundRectPath(ctx, fx - bw * 0.85, ankY - 2, bw * 1.7, 5.5, 2.8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f4c430';
        ctx.beginPath();
        ctx.arc(fx + dir * bw * 0.55, ankY + 0.8, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Quai hậu sau gót
        roundRectPath(ctx, fx - bw * 0.82, ankY + 1, bw * 1.64, botY - ankY - 9, 4);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'shark_slides': {
      const bw = fw * 1.24;
      const topY = botY - 25;
      // Thân dép cá mập xanh biển tròn cưng
      ctx.fillStyle = celGrad(ctx, topY, botY, color, 26, -24);
      roundRectPath(ctx, fx - bw, topY, bw * 2, 25, 11);
      ctx.fill();
      ctx.stroke();
      // Vây lưng cá mập nhỏ bên hông ngoài
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(fx + dir * bw * 0.72, topY + 7);
      ctx.quadraticCurveTo(fx + dir * (bw + 8), topY - 4, fx + dir * (bw + 4), topY + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Đế dày màu xanh nhạt
      ctx.fillStyle = '#bae6fd';
      roundRectPath(ctx, fx - bw * 1.02, botY - 8, bw * 2.04, 8.5, 4);
      ctx.fill();
      ctx.stroke();
      if (!isBack) {
        // Miệng hồng & răng cưa trắng siêu dễ thương
        ctx.fillStyle = '#fb7185';
        roundRectPath(ctx, fx - bw * 0.65, botY - 15.5, bw * 1.3, 6.5, 3);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        for (let i = -2; i <= 2; i++) {
          const tx = fx + i * (bw * 0.24);
          ctx.beginPath();
          ctx.moveTo(tx - 2.4, botY - 15.5);
          ctx.lineTo(tx, botY - 11.5);
          ctx.lineTo(tx + 2.4, botY - 15.5);
          ctx.fill();
        }
        // Hai mắt cá mập đen long lanh
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(fx - bw * 0.42, topY + 6.5, 2.3, 0, Math.PI * 2);
        ctx.arc(fx + bw * 0.42, topY + 6.5, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(fx - bw * 0.45, topY + 5.7, 0.9, 0, Math.PI * 2);
        ctx.arc(fx + bw * 0.39, topY + 5.7, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'arctic_boots': {
      const topY = ankY - 26;
      const bw = fw * 1.2;
      ctx.fillStyle = celGrad(ctx, topY, botY, color, 26, -28);
      roundRectPath(ctx, fx - bw * 0.95, topY + 6, bw * 1.9, botY - topY - 6, 10);
      ctx.fill();
      ctx.stroke();
      // Đế tuyết dày trắng kem
      ctx.fillStyle = '#e2e8f0';
      roundRectPath(ctx, fx - bw * 1.02, botY - 8, bw * 2.04, 8.5, 4);
      ctx.fill();
      ctx.stroke();
      // Cổ lông cừu trắng bồng bềnh
      ctx.fillStyle = '#ffffff';
      for (const ox of [-0.62, -0.22, 0.22, 0.62]) {
        ctx.beginPath();
        ctx.arc(fx + ox * bw, topY + 6, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillRect(fx - bw * 0.72, topY + 1, bw * 1.44, 10);
      if (!isBack) {
        // Quả bông nhỏ
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(fx + dir * bw * 0.72, topY + 14, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'boots': {
      const topY = ankY - 24;
      const bw = fw * 1.15;
      ctx.fillStyle = celGrad(ctx, topY, botY, color, 26, -32);
      ctx.beginPath();
      ctx.moveTo(fx - bw * 0.88, topY);
      ctx.lineTo(fx + bw * 0.88, topY);
      ctx.lineTo(fx + bw * 1.0, botY - 9);
      ctx.quadraticCurveTo(fx + bw * 1.05, botY, fx, botY);
      ctx.quadraticCurveTo(fx - bw * 1.05, botY, fx - bw * 1.0, botY - 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Đế bốt dày chắc chắn
      ctx.fillStyle = shadeHex(color, -44);
      roundRectPath(ctx, fx - bw * 1.03, botY - 8, bw * 2.06, 8.5, 3.8);
      ctx.fill();
      ctx.stroke();
      // Cổ gập & dây buộc / đai khóa đồng
      ctx.fillStyle = shadeHex(color, 18);
      roundRectPath(ctx, fx - bw * 0.94, topY - 2, bw * 1.88, 7.5, 3.5);
      ctx.fill();
      ctx.stroke();
      if (!isBack) {
        ctx.strokeStyle = shadeHex(color, 55);
        ctx.lineWidth = 2;
        for (const dy of [10, 17, 24]) {
          ctx.beginPath();
          ctx.moveTo(fx - bw * 0.34, topY + dy);
          ctx.lineTo(fx + bw * 0.34, topY + dy);
          ctx.stroke();
        }
      }
      break;
    }
    case 'neon_sneaker':
    case 'sneakers':
    case 'canvas': {
      const isNeon = style === 'neon_sneaker';
      const isCanvas = style === 'canvas';
      const topY = ankY - 6;
      const bw = fw * 1.18;
      // Thân giày thể thao
      ctx.fillStyle = celGrad(ctx, topY, botY, color, 22, -26);
      roundRectPath(ctx, fx - bw, topY, bw * 2, botY - topY, 10);
      ctx.fill();
      ctx.stroke();
      // Đế cao su dày trắng (hoặc phát sáng neon!)
      if (isNeon) {
        ctx.save();
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#22d3ee';
        roundRectPath(ctx, fx - bw * 1.04, botY - 8.5, bw * 2.08, 9, 4.5);
        ctx.fill();
        ctx.restore();
        ctx.stroke();
        // Vệt neon hồng chạy thân giày
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(fx - bw * 0.72, topY + 12);
        ctx.lineTo(fx + bw * 0.72, topY + 8);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        roundRectPath(ctx, fx - bw * 1.03, botY - 8.5, bw * 2.06, 9, 4.5);
        ctx.fill();
        ctx.stroke();
        if (!isCanvas) {
          // Sọc thể thao xanh biển tươi
          ctx.fillStyle = '#38bdf8';
          roundRectPath(ctx, fx - bw * 0.85, topY + 9, bw * 1.7, 5, 2.5);
          ctx.fill();
        }
      }
      if (!isBack) {
        // Mũi giày & dây buộc
        ctx.fillStyle = isNeon ? '#334155' : '#f1f5f9';
        ctx.beginPath();
        ctx.ellipse(fx, botY - 10, bw * 0.68, 5, 0, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = isNeon ? '#67e8f9' : '#64748b';
        ctx.lineWidth = 2;
        for (const dy of [4, 9]) {
          ctx.beginPath();
          ctx.moveTo(fx - bw * 0.36, topY + dy);
          ctx.lineTo(fx + bw * 0.36, topY + dy);
          ctx.stroke();
        }
      }
      break;
    }
    case 'pearl_heels': {
      const topY = ankY - 2;
      const bw = fw * 1.06;
      // Giày búp bê / cao gót hồng ngọc trai thanh lịch
      ctx.fillStyle = celGrad(ctx, topY + 8, botY, color, 16, -24);
      roundRectPath(ctx, fx - bw, topY + 10, bw * 2, botY - topY - 10, 9);
      ctx.fill();
      ctx.stroke();
      // Đế hồng phấn
      ctx.fillStyle = '#f472b6';
      roundRectPath(ctx, fx - bw * 0.96, botY - 5.5, bw * 1.92, 6, 3);
      ctx.fill();
      ctx.stroke();
      // Quai cổ chân gắn hạt ngọc trai sáng bóng
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx - bw * 0.82, topY + 2);
      ctx.lineTo(fx + bw * 0.82, topY + 2);
      ctx.stroke();
      if (!isBack) {
        for (const ox of [-0.4, 0, 0.4]) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(fx + ox * bw, topY + 2, 3.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }
    case 'hermes_wings': {
      const topY = ankY - 18;
      const bw = fw * 1.15;
      // Đôi cánh trắng nhỏ mọc bên ngoài mắt cá chân!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(fx + dir * bw * 0.72, topY + 6);
      ctx.quadraticCurveTo(fx + dir * (bw + 16), topY - 12, fx + dir * (bw + 13), topY + 4);
      ctx.quadraticCurveTo(fx + dir * (bw + 10), topY + 11, fx + dir * bw * 0.72, topY + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hài vàng hoàng kim
      ctx.fillStyle = celGrad(ctx, topY, botY, '#f4c430', 40, -28);
      roundRectPath(ctx, fx - bw * 0.95, topY + 2, bw * 1.9, botY - topY - 2, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      roundRectPath(ctx, fx - bw * 1.0, botY - 7, bw * 2.0, 7.5, 3.5);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'aurora_royal': {
      const topY = ankY - 24;
      const bw = fw * 1.18;
      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 10;
      const g = ctx.createLinearGradient(fx, topY, fx, botY);
      g.addColorStop(0, '#f0fdfa');
      g.addColorStop(0.42, '#67e8f9');
      g.addColorStop(0.78, '#c084fc');
      g.addColorStop(1, '#312e81');
      ctx.fillStyle = g;
      roundRectPath(ctx, fx - bw * 0.95, topY, bw * 1.9, botY - topY, 10);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, fx - bw * 0.95, topY, bw * 1.9, botY - topY, 10);
      ctx.stroke();
      if (!isBack) drawStar4(ctx, fx, topY + 14, 5.5, '#ffffff');
      break;
    }
    case 'sunset_sandals': {
      // Sandal Gương Hoàng Hôn: đế vàng hồng ánh kim + dây ruy-băng vàng đan cổ chân + đá hổ phách phát sáng!
      const bw = fw * 1.15;
      const soleGrad = ctx.createLinearGradient(fx, botY - 10, fx, botY);
      soleGrad.addColorStop(0, '#fde047');
      soleGrad.addColorStop(0.55, '#fb923c');
      soleGrad.addColorStop(1, '#be123c');
      ctx.fillStyle = soleGrad;
      roundRectPath(ctx, fx - bw, botY - 8.5, bw * 2, 9.5, 4.5);
      ctx.fill();
      ctx.stroke();
      // Dây quai đan chéo vàng hồng ôm lên cổ chân
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(fx - bw * 0.85, botY - 14);
      ctx.lineTo(fx + bw * 0.78, ankY - 4);
      ctx.moveTo(fx + bw * 0.85, botY - 14);
      ctx.lineTo(fx - bw * 0.78, ankY - 4);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Vòng cổ chân vàng hồng + ngọc mặt trời
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      roundRectPath(ctx, fx - bw * 0.86, ankY - 8, bw * 1.72, 6, 3);
      ctx.fill();
      ctx.stroke();
      if (!isBack) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(fx, botY - 17, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawStar4(ctx, fx, botY - 17, 4.5, '#ffffff');
      }
      break;
    }
    case 'starlight_boots': {
      // Ủng Ánh Sao Tinh Vân: cổ cao chuyển sắc tím đêm -> chàm -> cực quang, đế phát sáng & sao vàng!
      const topY = ankY - 26;
      const bw = fw * 1.18;
      ctx.save();
      ctx.shadowColor = '#818cf8';
      ctx.shadowBlur = 8;
      const bg = ctx.createLinearGradient(fx, topY, fx, botY);
      bg.addColorStop(0, '#1e1b4b');
      bg.addColorStop(0.45, '#4c1d95');
      bg.addColorStop(0.82, '#1d4ed8');
      bg.addColorStop(1, '#0891b2');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(fx - bw * 0.88, topY);
      ctx.lineTo(fx + bw * 0.88, topY);
      ctx.lineTo(fx + bw * 1.0, botY - 9);
      ctx.quadraticCurveTo(fx + bw * 1.04, botY, fx, botY);
      ctx.quadraticCurveTo(fx - bw * 1.04, botY, fx - bw * 1.0, botY - 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.stroke();
      // Đế pha lê xanh sao băng phát sáng
      ctx.fillStyle = '#67e8f9';
      roundRectPath(ctx, fx - bw * 1.02, botY - 7.5, bw * 2.04, 8, 4);
      ctx.fill();
      ctx.stroke();
      // Viền cổ bốt ánh vàng trăng lưỡi liềm
      ctx.fillStyle = '#fde047';
      roundRectPath(ctx, fx - bw * 0.94, topY - 2, bw * 1.88, 6.5, 3);
      ctx.fill();
      ctx.stroke();
      drawStar4(ctx, fx, topY + 14, 5.2, '#ffffff');
      drawStar4(ctx, fx + dir * bw * 0.42, botY - 16, 3.6, '#67e8f9');
      break;
    }
    default: {
      // shoes (loafer / red / gold / glass)
      const isGlass = shoeId === 'shoes_glass';
      const topY = ankY - 3;
      const bw = fw * 1.12;
      if (isGlass) {
        ctx.save();
        ctx.shadowColor = '#7dd3fc';
        ctx.shadowBlur = 8;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
        roundRectPath(ctx, fx - bw, topY + 6, bw * 2, botY - topY - 6, 9);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        if (!isBack) drawStar4(ctx, fx - bw * 0.3, topY + 13, 4.5, '#ffffff');
      } else {
        ctx.fillStyle = celGrad(ctx, topY, botY, color, 26, -32);
        roundRectPath(ctx, fx - bw, topY + 4, bw * 2, botY - topY - 4, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = shadeHex(color, -40);
        roundRectPath(ctx, fx - bw * 1.02, botY - 6.5, bw * 2.04, 7, 3.5);
        ctx.fill();
        ctx.stroke();
        if (!isBack) {
          // Khóa vàng nhỏ hoặc quai ngang Mary-Jane
          ctx.fillStyle = '#f4c430';
          roundRectPath(ctx, fx - 5, topY + 9, 10, 4.5, 2);
          ctx.fill();
        }
      }
      break;
    }
  }

  if (!isBack && rarity && rarity !== 'N' && rarity !== 'R') {
    drawRarityShimmer(ctx, fx - fw, ankY - 12, fw * 2, botY - ankY + 12, rarity);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 2. BOTTOMS (trouser legs on legL/legR + pelvis/shorts/skirt on torso!)

function drawTrouserLeg(
  ctx: CanvasRenderingContext2D,
  style: BottomStyle,
  color: string,
  trim: string | undefined,
  bottomId: string | null | undefined,
  a: BaseDollAnchors,
  side: 'L' | 'R',
  isBack: boolean,
) {
  const lx = (side === 'L' ? a.legLX : a.legRX) * DOLL_W;
  // Kéo sâu lên trên khớp hông 22px với chóp bo tròn để khi gập gối (sy=0.80) hoặc xoay nhẹ KHÔNG BAO GIỜ hở hông!
  const topY = a.hipY * DOLL_H - 22;
  const botY = a.ankleY * DOLL_H + 8;
  const topHalfW = a.footHalfW * DOLL_W * 1.28;
  const botHalfW = a.footHalfW * DOLL_W * 1.18;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;

  if (style === 'sunset_silk') {
    const sg = ctx.createLinearGradient(lx, topY, lx, botY);
    sg.addColorStop(0, '#fb923c');
    sg.addColorStop(0.5, '#ea580c');
    sg.addColorStop(1, '#9d174d');
    ctx.fillStyle = sg;
  } else if (style === 'starfall_silk') {
    const ng = ctx.createLinearGradient(lx, topY, lx, botY);
    ng.addColorStop(0, '#1e1b4b');
    ng.addColorStop(0.55, '#312e81');
    ng.addColorStop(1, '#0e7490');
    ctx.fillStyle = ng;
  } else {
    ctx.fillStyle = celGrad(ctx, topY, botY, color, 20, -28);
  }
  ctx.beginPath();
  ctx.moveTo(lx - topHalfW * 0.9, topY + 8);
  ctx.quadraticCurveTo(lx, topY - 4, lx + topHalfW * 0.9, topY + 8);
  ctx.lineTo(lx + topHalfW, topY + 22);
  ctx.lineTo(lx + botHalfW, botY);
  ctx.quadraticCurveTo(lx, botY + 4, lx - botHalfW, botY);
  ctx.lineTo(lx - topHalfW, topY + 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (style === 'sunset_silk') {
    // Gấu quần lụa hoàng hôn viền sóng vàng ánh kim
    ctx.fillStyle = '#fde047';
    roundRectPath(ctx, lx - botHalfW + 1, botY - 9, botHalfW * 2 - 2, 6.5, 2.5);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    drawStar4(ctx, lx, (topY + botY) * 0.52, 4, '#fef08a');
  } else if (style === 'starfall_silk') {
    // Quần lụa tinh vân có sọc ánh sao bên hông & chòm sao lấp lánh
    const dir = side === 'L' ? -1 : 1;
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(lx + dir * topHalfW * 0.74, topY + 6);
    ctx.lineTo(lx + dir * botHalfW * 0.78, botY - 8);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    roundRectPath(ctx, lx - botHalfW + 1, botY - 8.5, botHalfW * 2 - 2, 6, 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawStar4(ctx, lx - dir * 3, topY + (botY - topY) * 0.44, 4.2, '#ffffff');
    drawStar4(ctx, lx + dir * 2, topY + (botY - topY) * 0.72, 3.2, '#e879f9');
  } else if (style === 'ripped_jeans' && !isBack) {
    // Vết rách gối cá tính lộ nhẹ da & sợi chỉ trắng
    const ky = a.kneeY * DOLL_H;
    ctx.fillStyle = a.skin;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, lx - botHalfW * 0.65, ky - 5, botHalfW * 1.3, 10, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx - botHalfW * 0.55, ky - 1);
    ctx.lineTo(lx + botHalfW * 0.55, ky - 1);
    ctx.moveTo(lx - botHalfW * 0.48, ky + 3);
    ctx.lineTo(lx + botHalfW * 0.48, ky + 3);
    ctx.stroke();
  } else if (style === 'waders' && !isBack) {
    // Miếng đệm đầu gối chống nước màu nâu kaki
    const ky = a.kneeY * DOLL_H;
    ctx.fillStyle = shadeHex(color, -18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRectPath(ctx, lx - botHalfW * 0.72, ky - 9, botHalfW * 1.44, 18, 6);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'imperial_silk') {
    // Viền gấm thêu mây vàng hoàng tộc ở gấu quần
    const gold = trim ?? '#f4c430';
    ctx.fillStyle = gold;
    roundRectPath(ctx, lx - botHalfW + 1, botY - 9, botHalfW * 2 - 2, 7, 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (bottomId === 'bottom_cargo') {
    // Túi hộp cargo bên hông ngoài ống quần
    const dir = side === 'L' ? -1 : 1;
    const py = topY + (botY - topY) * 0.34;
    ctx.fillStyle = shadeHex(color, -12);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    roundRectPath(ctx, lx + dir * botHalfW * 0.32 - 8, py, 16, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx + dir * botHalfW * 0.32 - 8, py + 6);
    ctx.lineTo(lx + dir * botHalfW * 0.32 + 8, py + 6);
    ctx.stroke();
  }

  // Gấu quần xắn nhẹ / đường may denim
  if (bottomId === 'bottom_jeans' || style === 'ripped_jeans') {
    ctx.strokeStyle = trim ?? '#98bce8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(lx - botHalfW + 3, botY - 5);
    ctx.lineTo(lx + botHalfW - 3, botY - 5);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBottomTorsoPart(
  ctx: CanvasRenderingContext2D,
  look: AvatarLook,
  a: BaseDollAnchors,
  isBack: boolean,
) {
  const { style, color, trim } = look.bottom;
  const bottomId = look.equippedCosmetics?.bottom ?? null;
  const cx = a.centerX * DOLL_W;
  const topY = a.shortsTopY * DOLL_H - 6;
  const shBotY = a.shortsBotY * DOLL_H + 5;
  const hw = a.shortsHalfW * DOLL_W + 6;
  const rarity = rarityOfId(bottomId);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.9;

  if (isSkirtBottom(style, look.female)) {
    const isLong =
      style === 'mermaid_skirt' ||
      style === 'nebula_skirt' ||
      style === 'starfall_silk' ||
      style === 'sunset_silk' ||
      bottomId === 'bottom_gown';
    const hemY = isLong ? a.ankleY * DOLL_H - 6 : a.shortsBotY * DOLL_H + 26;
    const flare = isLong ? hw * 1.48 : hw * 1.38;

    // 1. Thân váy chữ A / xòe nhiều tầng che kín 100% quần đùi nền
    if (style === 'nebula_skirt' || style === 'starfall_silk') {
      const g = ctx.createLinearGradient(cx, topY, cx, hemY);
      g.addColorStop(0, '#1e1b4b');
      g.addColorStop(0.4, '#4c1d95');
      g.addColorStop(0.75, '#1d4ed8');
      g.addColorStop(1, '#38bdf8');
      ctx.fillStyle = g;
    } else if (style === 'sunset_silk') {
      const g = ctx.createLinearGradient(cx, topY, cx, hemY);
      g.addColorStop(0, '#fde047');
      g.addColorStop(0.32, '#fb923c');
      g.addColorStop(0.7, '#fb7185');
      g.addColorStop(1, '#9d174d');
      ctx.fillStyle = g;
    } else if (style === 'mermaid_skirt') {
      const g = ctx.createLinearGradient(cx, topY, cx, hemY);
      g.addColorStop(0, '#0d9488');
      g.addColorStop(0.55, '#2dd4bf');
      g.addColorStop(0.85, '#f0abfc');
      g.addColorStop(1, '#fae8ff');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = celGrad(ctx, topY, hemY, color, 26, -28);
    }

    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.88, topY);
    ctx.lineTo(cx + hw * 0.88, topY);
    ctx.quadraticCurveTo(cx + flare * 0.92, (topY + hemY) * 0.56, cx + flare, hemY);
    // Đường viền gấu váy lượn sóng mềm
    const waves = 6;
    for (let i = waves; i >= 1; i--) {
      const x1 = cx - flare + ((2 * flare) * i) / waves;
      const x0 = cx - flare + ((2 * flare) * (i - 1)) / waves;
      const xm = (x0 + x1) * 0.5;
      ctx.quadraticCurveTo(xm, hemY + (isLong ? 7 : 5), x0, hemY);
    }
    ctx.quadraticCurveTo(cx - flare * 0.92, (topY + hemY) * 0.56, cx - hw * 0.88, topY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Chi tiết hoa văn đặc trưng từng loại váy
    ctx.save();
    ctx.clip();

    if (style === 'plaid_skirt') {
      // Kẻ caro học viện đỏ - vàng - xanh than sắc nét
      ctx.strokeStyle = 'rgba(30, 58, 138, 0.55)';
      ctx.lineWidth = 4;
      for (let x = cx - flare; x <= cx + flare; x += 18) {
        ctx.beginPath();
        ctx.moveTo(cx + (x - cx) * 0.72, topY);
        ctx.lineTo(x, hemY + 6);
        ctx.stroke();
      }
      for (let y = topY + 14; y < hemY; y += 18) {
        ctx.beginPath();
        ctx.moveTo(cx - flare, y);
        ctx.lineTo(cx + flare, y);
        ctx.stroke();
      }
      ctx.strokeStyle = trim ?? '#fef08a';
      ctx.lineWidth = 1.8;
      for (let x = cx - flare + 9; x <= cx + flare; x += 18) {
        ctx.beginPath();
        ctx.moveTo(cx + (x - cx) * 0.72, topY);
        ctx.lineTo(x, hemY + 6);
        ctx.stroke();
      }
      for (let y = topY + 23; y < hemY; y += 18) {
        ctx.beginPath();
        ctx.moveTo(cx - flare, y);
        ctx.lineTo(cx + flare, y);
        ctx.stroke();
      }
    } else if (style === 'denim_skirt') {
      // Đường chỉ jean vàng cam + túi chữ U
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, topY + 10);
      ctx.lineTo(cx, hemY - 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!isBack) {
        // Hàng cúc đồng dọc phía trước chân váy jean
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = '#eab308';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, topY + 18 + i * 16, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    } else if (style === 'mermaid_skirt') {
      // Họa tiết vảy tiên cá óng ánh & viền ren đuôi cá
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.8;
      for (let row = 0; row < 4; row++) {
        const y = topY + 20 + row * 18;
        for (let col = -3; col <= 3; col++) {
          ctx.beginPath();
          ctx.arc(cx + col * 18 + (row % 2) * 9, y, 9, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
    } else if (style === 'sunset_silk') {
      // Sóng lụa ánh nắng hoàng hôn & viền sóng vàng kim lấp lánh
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.45)';
      ctx.lineWidth = 2.4;
      for (const f of [-0.54, -0.22, 0.22, 0.54]) {
        ctx.beginPath();
        ctx.moveTo(cx + f * hw * 0.78, topY + 8);
        ctx.quadraticCurveTo(cx + f * flare * 0.9, (topY + hemY) * 0.55, cx + f * flare * 0.85, hemY - 6);
        ctx.stroke();
      }
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(cx - flare, hemY - 10);
      ctx.quadraticCurveTo(cx, hemY - 2, cx + flare, hemY - 10);
      ctx.stroke();
      for (const [fx, fy, sr] of [
        [-0.42, 0.36, 4.8],
        [0.36, 0.44, 5.2],
        [0.02, 0.72, 4.6],
      ]) {
        drawStar4(ctx, cx + fx * flare, topY + fy * (hemY - topY), sr, '#fffbeb');
      }
    } else if (style === 'nebula_skirt' || style === 'starfall_silk') {
      // Dải tinh vân uốn lượn, viền quỹ đạo vàng & ngàn sao chòm sao lấp lánh!
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - flare * 0.95, topY + (hemY - topY) * 0.58);
      ctx.quadraticCurveTo(cx, topY + (hemY - topY) * 0.34, cx + flare * 0.95, topY + (hemY - topY) * 0.68);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - flare, hemY - 10);
      ctx.quadraticCurveTo(cx, hemY - 2, cx + flare, hemY - 10);
      ctx.stroke();
      // Đường nối chòm sao mỏng
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - flare * 0.45, topY + 0.32 * (hemY - topY));
      ctx.lineTo(cx - flare * 0.14, topY + 0.52 * (hemY - topY));
      ctx.lineTo(cx + flare * 0.32, topY + 0.28 * (hemY - topY));
      ctx.lineTo(cx + flare * 0.48, topY + 0.62 * (hemY - topY));
      ctx.stroke();
      for (const [fx, fy, sr] of [
        [-0.45, 0.32, 4.8],
        [0.32, 0.28, 5.2],
        [-0.14, 0.52, 4.0],
        [0.48, 0.62, 4.6],
        [0.08, 0.78, 5.4],
        [-0.55, 0.76, 3.8],
      ]) {
        drawStar4(ctx, cx + fx * flare, topY + fy * (hemY - topY), sr, '#ffffff');
      }
    } else {
      // Nếp xếp ly anime & viền gấu nổi bật
      ctx.strokeStyle = alphaHex(shadeHex(color, -45), 0.52);
      ctx.lineWidth = 2.2;
      for (const f of [-0.62, -0.32, 0, 0.32, 0.62]) {
        ctx.beginPath();
        ctx.moveTo(cx + f * hw * 0.82, topY + 8);
        ctx.lineTo(cx + f * flare * 0.9, hemY + 2);
        ctx.stroke();
      }
      if (trim) {
        ctx.strokeStyle = trim;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - flare, hemY - 9);
        ctx.quadraticCurveTo(cx, hemY - 3, cx + flare, hemY - 9);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Cạp váy gọn gàng che khít đường nối eo
    ctx.fillStyle = shadeHex(color, -14);
    roundRectPath(ctx, cx - hw * 0.9, topY - 2, hw * 1.8, 12, 5);
    ctx.fill();
    ctx.stroke();

    if (style === 'mermaid_skirt' && !isBack) {
      // Chuỗi ngọc trai ở eo
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = '#fffdf8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx + i * 11, topY + 6 + Math.cos(i * 0.45) * 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    if (rarity) drawRarityShimmer(ctx, cx - flare * 0.8, topY, flare * 1.6, hemY - topY, rarity);
    ctx.restore();
    return;
  }

  // ---- Quần đùi / Quần dài phần hông (che kín 100% quần đùi nền màu be!) ----
  const legGap = 8;
  const isTrousers = isTrouserBottom(style, look.female);
  const pelvicBotY = isTrousers ? a.hipY * DOLL_H + 8 : shBotY + 3;

  ctx.fillStyle = celGrad(ctx, topY, pelvicBotY, color, 20, -26);
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.92, topY);
  ctx.lineTo(cx + hw * 0.92, topY);
  ctx.lineTo(cx + hw * 1.04, pelvicBotY);
  ctx.lineTo(cx + legGap, pelvicBotY + 2);
  ctx.lineTo(cx, pelvicBotY - 12);
  ctx.lineTo(cx - legGap, pelvicBotY + 2);
  ctx.lineTo(cx - hw * 1.04, pelvicBotY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cạp quần + dây rút / thắt lưng
  ctx.fillStyle = shadeHex(color, -16);
  roundRectPath(ctx, cx - hw * 0.94, topY - 2, hw * 1.88, 11, 4);
  ctx.fill();
  ctx.stroke();

  if (style === 'beach_shorts') {
    // Sọc viền nhiệt đới + hoa biển
    ctx.strokeStyle = trim ?? '#fef08a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 1.0, pelvicBotY - 6);
    ctx.lineTo(cx - legGap - 2, pelvicBotY - 5);
    ctx.moveTo(cx + legGap + 2, pelvicBotY - 5);
    ctx.lineTo(cx + hw * 1.0, pelvicBotY - 6);
    ctx.stroke();
    if (!isBack) {
      drawFlower(ctx, cx + hw * 0.56, topY + 22, 7.5, '#fef08a', '#fb7185');
      // Dây rút trắng
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 4, topY + 6);
      ctx.lineTo(cx - 9, topY + 19);
      ctx.moveTo(cx + 4, topY + 6);
      ctx.lineTo(cx + 9, topY + 19);
      ctx.stroke();
    }
  } else if (style === 'sport_shorts') {
    // Sọc thể thao hai bên sườn
    ctx.strokeStyle = trim ?? '#38bdf8';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.88, topY + 8);
    ctx.lineTo(cx - hw * 0.98, pelvicBotY - 2);
    ctx.moveTo(cx + hw * 0.88, topY + 8);
    ctx.lineTo(cx + hw * 0.98, pelvicBotY - 2);
    ctx.stroke();
  } else if (isBack) {
    // Hai túi sau gọn gàng cho quần jean/short/kaki
    ctx.strokeStyle = alphaHex(INK, 0.6);
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      roundRectPath(ctx, cx + s * hw * 0.45 - 12, topY + 15, 24, 18, 4);
      ctx.stroke();
    }
  } else {
    // Khóa quần / túi chéo phía trước
    ctx.strokeStyle = alphaHex(INK, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, topY + 9);
    ctx.lineTo(cx, pelvicBotY - 12);
    ctx.moveTo(cx - hw * 0.88, topY + 12);
    ctx.quadraticCurveTo(cx - hw * 0.62, topY + 24, cx - hw * 0.52, topY + 12);
    ctx.moveTo(cx + hw * 0.88, topY + 12);
    ctx.quadraticCurveTo(cx + hw * 0.62, topY + 24, cx + hw * 0.52, topY + 12);
    ctx.stroke();
  }

  // Quần yếm lội nước (`waders`): thêm yếm ngực + 2 quai vai gài khóa đồng!
  if (style === 'waders') {
    const chestY = a.shoulderY * DOLL_H + 14;
    const bodyHW = a.torsoHalfW * DOLL_W + 4;
    ctx.fillStyle = celGrad(ctx, chestY, topY + 6, color, 18, -22);
    roundRectPath(ctx, cx - bodyHW * 0.9, chestY, bodyHW * 1.8, topY - chestY + 8, 8);
    ctx.fill();
    ctx.stroke();
    // 2 dây đai vai
    ctx.strokeStyle = trim ?? '#d4a359';
    ctx.lineWidth = 5.5;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * bodyHW * 0.6, a.shoulderY * DOLL_H - 2);
      ctx.lineTo(cx + s * bodyHW * 0.64, chestY + 6);
      ctx.stroke();
      ctx.fillStyle = '#f4c430';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, cx + s * bodyHW * 0.64 - 4.5, chestY + 1, 9, 8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = trim ?? '#d4a359';
      ctx.lineWidth = 5.5;
    }
    if (!isBack) {
      // Túi chống thấm giữa ngực
      ctx.fillStyle = shadeHex(color, -14);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      roundRectPath(ctx, cx - 18, chestY + 14, 36, 20, 5);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------- 3. TOPS / COATS / DRESSES (che kín 100% áo phông trắng gốc!)

function drawSleeves(
  ctx: CanvasRenderingContext2D,
  a: BaseDollAnchors,
  color: string,
  trim: string | undefined,
  mode: 'short' | 'long' | 'wide_kimono' | 'puff',
) {
  const cx = a.centerX * DOLL_W;
  const shY = a.shoulderY * DOLL_H - 3;
  const bodyHW = a.torsoHalfW * DOLL_W + 4;
  const slvX = a.sleeveOuterX * DOLL_W + 4;
  const slvBot = a.sleeveBotY * DOLL_H + 3;
  const armEndX = a.armEndX * DOLL_W;
  const armEndY = a.armEndY * DOLL_H - 4;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.9;

  for (const s of [-1, 1]) {
    const sxIn = cx + s * (bodyHW - 4);
    const sxMid = cx + s * slvX;

    if (mode === 'wide_kimono') {
      // Tay áo kimono/yukata rộng thướt tha
      const endX = cx + s * (armEndX - 2);
      const endY = armEndY - 6;
      ctx.fillStyle = celGrad(ctx, shY, endY + 26, color, 22, -26);
      ctx.beginPath();
      ctx.moveTo(sxIn, shY);
      ctx.quadraticCurveTo(sxMid + s * 6, shY + 10, endX + s * 8, endY - 12);
      ctx.lineTo(endX + s * 2, endY + 26);
      ctx.quadraticCurveTo(sxMid - s * 4, endY + 24, sxIn, slvBot + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (trim) {
        ctx.strokeStyle = trim;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(endX + s * 6, endY - 10);
        ctx.lineTo(endX + s * 1, endY + 23);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.9;
      }
    } else if (mode === 'long') {
      // Tay áo dài ôm theo góc cánh tay A-pose đến sát cổ tay (chừa bàn tay cầm cần!)
      const wx = cx + s * (armEndX - 4);
      const wy = armEndY - 8;
      const dx = wx - sxIn;
      const dy = wy - (shY + 8);
      const len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * 12;
      const ny = (dx / len) * 12;
      const upSign = ny < 0 ? 1 : -1;
      const ux = nx * upSign;
      const uy = ny * upSign;

      ctx.fillStyle = celGrad(ctx, shY, wy + 12, color, 22, -26);
      ctx.beginPath();
      ctx.moveTo(sxIn, shY);
      ctx.quadraticCurveTo(sxMid + s * 4, shY + 12, wx + ux * 0.9, wy + uy * 0.9);
      ctx.lineTo(wx - ux * 1.15, wy - uy * 1.15);
      ctx.lineTo(sxIn, slvBot + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cổ tay áo bo viền
      if (trim) {
        ctx.strokeStyle = trim;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(wx + ux * 0.82, wy + uy * 0.82);
        ctx.lineTo(wx - ux * 1.05, wy - uy * 1.05);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.9;
      }
    } else if (mode === 'puff') {
      // Tay phồng công chúa / blouse dễ thương, ôm gọn không che tóc hai bên
      ctx.fillStyle = celGrad(ctx, shY, slvBot + 3, color, 24, -18);
      ctx.beginPath();
      ctx.moveTo(sxIn, shY);
      ctx.bezierCurveTo(
        sxMid + s * 6,
        shY - 1,
        sxMid + s * 8,
        slvBot + 1,
        sxMid - s * 6,
        slvBot + 3,
      );
      ctx.lineTo(sxIn, slvBot - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Tay áo ngắn vừa khít che hoàn toàn tay áo phông trắng gốc
      ctx.fillStyle = celGrad(ctx, shY, slvBot + 2, color, 24, -24);
      ctx.beginPath();
      ctx.moveTo(sxIn, shY);
      ctx.quadraticCurveTo(sxMid + s * 2, shY + 6, sxMid + s * 5, slvBot - 8);
      ctx.lineTo(sxMid - s * 11, slvBot + 4);
      ctx.lineTo(sxIn, slvBot - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (trim) {
        ctx.strokeStyle = trim;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sxMid + s * 3, slvBot - 9);
        ctx.lineTo(sxMid - s * 10, slvBot + 2);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.9;
      }
    }
  }
  ctx.restore();
}

function drawTopGarment(
  ctx: CanvasRenderingContext2D,
  look: AvatarLook,
  a: BaseDollAnchors,
  isBack: boolean,
) {
  const { style, color, trim } = look.top;
  const topId = look.equippedCosmetics?.top ?? null;
  const rarity = rarityOfId(topId);
  const cx = a.centerX * DOLL_W;
  const neckY = a.neckY * DOLL_H;
  const topY = a.torsoTopY * DOLL_H - 2;
  const botY = a.torsoBotY * DOLL_H + 5;
  const hw = a.torsoHalfW * DOLL_W + 6;
  const shHW = a.torsoHalfW * DOLL_W + 4;
  const innerCol = look.inner ?? '#ffffff';

  const isDress = isLongDressTop(style, look.female);
  const isCoat = isLongCoatTop(style);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.9;

  // 1. Tay áo (vẽ trước thân để đường vai mượt mà tự nhiên)
  if (
    style === 'kimono_summer' ||
    style === 'sakura_kimono' ||
    style === 'hanbok' ||
    style === 'robe' ||
    (style === 'sunset_cloak' && look.female)
  ) {
    drawSleeves(ctx, a, color, trim, 'wide_kimono');
  } else if (style === 'blouse' || style === 'dress' || style === 'sundress_daisy') {
    drawSleeves(ctx, a, style === 'sundress_daisy' ? innerCol : color, trim, 'puff');
  } else if (style === 'angler_vest' || style === 'apron') {
    drawSleeves(ctx, a, innerCol, undefined, 'short');
  } else if (isLongSleeveTop(style)) {
    drawSleeves(ctx, a, color, trim, 'long');
  } else {
    drawSleeves(ctx, a, color, trim, 'short');
  }

  // 2. Hình khối thân áo / váy liền / áo khoác dài
  const drawBodyPolygon = (
    yTop: number,
    yBot: number,
    topHalf: number,
    botHalf: number,
    fillStyle: string | CanvasGradient,
    scallopHem = false,
  ) => {
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    ctx.moveTo(cx - topHalf, yTop + 6);
    ctx.quadraticCurveTo(cx, yTop - 3, cx + topHalf, yTop + 6);
    ctx.lineTo(cx + botHalf, yBot);
    if (scallopHem) {
      const segs = 6;
      for (let i = segs; i >= 1; i--) {
        const x1 = cx - botHalf + ((2 * botHalf) * i) / segs;
        const x0 = cx - botHalf + ((2 * botHalf) * (i - 1)) / segs;
        ctx.quadraticCurveTo((x0 + x1) * 0.5, yBot + 6, x0, yBot);
      }
    } else {
      ctx.quadraticCurveTo(cx, yBot + 6, cx - botHalf, yBot);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  // ---- A. CÁC DÁNG VÁY LIỀN / KIMONO / HANBOK / ĐẦM DÀI ----
  if (isDress) {
    const skirtHem =
      style === 'sundress_daisy' || style === 'dress'
        ? a.shortsBotY * DOLL_H + 26
        : a.ankleY * DOLL_H - 4;
    const skirtFlare =
      style === 'gown' || style === 'hanbok' || style === 'aurora_empress'
        ? a.shortsHalfW * DOLL_W * 1.56
        : a.shortsHalfW * DOLL_W * 1.42;

    if (style === 'sundress_daisy') {
      // Áo phông trắng bên trong + váy yếm hoa cúc vàng bơ
      drawBodyPolygon(topY, botY, shHW, hw, celGrad(ctx, topY, botY, innerCol, 8, -14));
      const bibY = topY + 20;
      const g = celGrad(ctx, bibY, skirtHem, color, 24, -24);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.72, bibY);
      ctx.lineTo(cx + hw * 0.72, bibY);
      ctx.lineTo(cx + hw * 0.85, botY - 8);
      ctx.quadraticCurveTo(cx + skirtFlare * 0.94, (botY + skirtHem) * 0.5, cx + skirtFlare, skirtHem);
      ctx.quadraticCurveTo(cx, skirtHem + 9, cx - skirtFlare, skirtHem);
      ctx.quadraticCurveTo(cx - skirtFlare * 0.94, (botY + skirtHem) * 0.5, cx - hw * 0.85, botY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dây yếm qua vai (mặt sau bắt chéo chữ X cực cưng!)
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      if (isBack) {
        ctx.beginPath();
        ctx.moveTo(cx - shHW * 0.55, topY + 4);
        ctx.lineTo(cx + hw * 0.58, bibY + 12);
        ctx.moveTo(cx + shHW * 0.55, topY + 4);
        ctx.lineTo(cx - hw * 0.58, bibY + 12);
        ctx.stroke();
      } else {
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + s * shHW * 0.55, topY + 3);
          ctx.lineTo(cx + s * hw * 0.58, bibY + 4);
          ctx.stroke();
          ctx.fillStyle = trim ?? '#60a5fa';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(cx + s * hw * 0.58, bibY + 5, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = color;
          ctx.lineWidth = 7;
        }
        // Hoa cúc trắng nhụy vàng điểm dọc gấu váy & túi ngực
        drawFlower(ctx, cx, bibY + 24, 7.5, '#ffffff', '#facc15');
        drawFlower(ctx, cx - skirtFlare * 0.52, skirtHem - 14, 7, '#ffffff', '#facc15');
        drawFlower(ctx, cx + skirtFlare * 0.48, skirtHem - 13, 7, '#ffffff', '#facc15');
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.9;
    } else if (style === 'kimono_summer' || style === 'sakura_kimono') {
      const obiCol = trim ?? '#f472b6';
      const kimonoGrad = celGrad(ctx, topY, skirtHem, color, 24, -28);
      drawBodyPolygon(topY, skirtHem, shHW, skirtFlare * 0.9, kimonoGrad);

      // Cổ chữ V đắp chéo kiểu Nhật
      if (!isBack) {
        ctx.fillStyle = '#fffdf8';
        ctx.beginPath();
        ctx.moveTo(cx - 18, topY + 3);
        ctx.lineTo(cx, topY + 32);
        ctx.lineTo(cx + 18, topY + 3);
        ctx.lineTo(cx + 11, topY + 1);
        ctx.lineTo(cx, topY + 21);
        ctx.lineTo(cx - 11, topY + 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Hoa anh đào / sóng nước
        const petal = style === 'sakura_kimono' ? '#fff1f5' : '#fbcfe8';
        drawFlower(ctx, cx - skirtFlare * 0.36, skirtHem - 28, 9, petal, '#fde047');
        drawFlower(ctx, cx + skirtFlare * 0.34, skirtHem - 42, 8, petal, '#fde047');
        drawFlower(ctx, cx + hw * 0.36, topY + 40, 6.5, petal, '#fde047');
      }
      // Đai Obi ngang eo
      const obiY = botY - 22;
      ctx.fillStyle = celGrad(ctx, obiY, obiY + 22, obiCol, 22, -26);
      roundRectPath(ctx, cx - hw * 0.98, obiY, hw * 1.96, 22, 5);
      ctx.fill();
      ctx.stroke();
      // Dây obijime vàng giữa đai
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.96, obiY + 11);
      ctx.lineTo(cx + hw * 0.96, obiY + 11);
      ctx.stroke();
      // Mặt sau thắt nơ Obi bướm lớn siêu duyên dáng!
      if (isBack) {
        drawRibbonBow(ctx, cx, obiY + 10, 22, obiCol);
      }
    } else if (style === 'hanbok') {
      // Váy Chima phồng uyển chuyển (ngọc lam -> đào)
      const chimaTop = topY + 30;
      const g = ctx.createLinearGradient(cx, chimaTop, cx, skirtHem);
      g.addColorStop(0, innerCol);
      g.addColorStop(0.75, shadeHex(innerCol, 24));
      g.addColorStop(1, '#fef08a');
      drawBodyPolygon(chimaTop, skirtHem, hw * 0.95, skirtFlare, g, true);
      // Viền chỉ vàng dưới gấu chima
      ctx.strokeStyle = trim ?? '#f4c430';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - skirtFlare * 0.94, skirtHem - 12);
      ctx.quadraticCurveTo(cx, skirtHem - 5, cx + skirtFlare * 0.94, skirtHem - 12);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.9;
      // Áo Jeogori ngắn phía trên
      drawBodyPolygon(topY, chimaTop + 8, shHW, hw * 0.96, celGrad(ctx, topY, chimaTop + 8, color, 24, -22));
      if (!isBack) {
        // Cổ trắng Dongjeong & dây nơ lụa Goreum
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx - 15, topY + 4);
        ctx.lineTo(cx, topY + 23);
        ctx.lineTo(cx + 15, topY + 4);
        ctx.stroke();
        drawRibbonBow(ctx, cx + 8, chimaTop + 2, 11, trim ?? '#f4c430');
      }
    } else if (style === 'aurora_empress' || (style === 'galaxy_tuxedo' && look.female)) {
      const isAurora = style === 'aurora_empress';
      const g = ctx.createLinearGradient(cx, topY, cx, skirtHem);
      if (isAurora) {
        g.addColorStop(0, '#f0fdfa');
        g.addColorStop(0.32, '#a5f3fc');
        g.addColorStop(0.68, '#c084fc');
        g.addColorStop(1, '#38bdf8');
      } else {
        g.addColorStop(0, '#1e1b4b');
        g.addColorStop(0.5, '#312e81');
        g.addColorStop(0.82, '#6d28d9');
        g.addColorStop(1, '#38bdf8');
      }
      ctx.save();
      if (isAurora) {
        ctx.shadowColor = '#67e8f9';
        ctx.shadowBlur = 10;
      }
      drawBodyPolygon(topY, skirtHem, shHW, skirtFlare, g, true);
      ctx.restore();
      // Viền vàng/tinh tú ở cổ áo, eo và gấu váy
      ctx.strokeStyle = trim ?? '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.92, botY - 8);
      ctx.quadraticCurveTo(cx, botY + 2, cx + hw * 0.92, botY - 8);
      ctx.moveTo(cx - skirtFlare * 0.92, skirtHem - 12);
      ctx.quadraticCurveTo(cx, skirtHem - 2, cx + skirtFlare * 0.92, skirtHem - 12);
      ctx.stroke();
      if (!isBack) {
        // Viên ngọc trung tâm ngực
        ctx.fillStyle = isAurora ? '#22d3ee' : '#e879f9';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, topY + 14);
        ctx.lineTo(cx + 8, topY + 24);
        ctx.lineTo(cx, topY + 34);
        ctx.lineTo(cx - 8, topY + 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      drawRarityShimmer(ctx, cx - skirtFlare * 0.7, topY + 10, skirtFlare * 1.4, skirtHem - topY - 20, 'MYTHIC');
    } else {
      // dress / gown / robe / battledress
      const g = celGrad(ctx, topY, skirtHem, color, 28, -28);
      drawBodyPolygon(topY, skirtHem, shHW, skirtFlare, g, style === 'dress' || style === 'gown');
      // Thắt lưng ruy-băng & viền ren
      const sashCol = trim ?? '#ffffff';
      ctx.fillStyle = sashCol;
      roundRectPath(ctx, cx - hw * 0.92, botY - 14, hw * 1.84, 11, 4);
      ctx.fill();
      ctx.stroke();
      if (style === 'dress' || style === 'gown') {
        drawRibbonBow(ctx, cx, botY - 8, isBack ? 18 : 13, sashCol);
      } else if (style === 'robe' && !isBack) {
        // Viền dọc phép thuật giữa áo choàng pháp sư
        ctx.strokeStyle = sashCol;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(cx, topY + 8);
        ctx.lineTo(cx, skirtHem - 8);
        ctx.stroke();
        drawStar4(ctx, cx, topY + 34, 7, '#fde047');
      }
    }
  } else if (isCoat) {
    // ---- B. ÁO DÀI / ÁO MƯA / ÁO KHOÁC THUYỀN TRƯỞNG / ĐÔ ĐỐC / HOÀNG BÀO ----
    if (style === 'aodai') {
      // Áo dài truyền thống Việt Nam với hai tà bay thướt tha!
      const panelHem = a.ankleY * DOLL_H - 12;
      drawBodyPolygon(topY, botY, shHW, hw * 0.96, celGrad(ctx, topY, botY, color, 24, -22));
      // Tà áo dài xẻ hai bên rủ mềm xuống bắp chân
      ctx.fillStyle = celGrad(ctx, botY - 6, panelHem, color, 16, -26);
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.86, botY - 6);
      ctx.lineTo(cx + hw * 0.86, botY - 6);
      ctx.lineTo(cx + hw * 1.12, panelHem);
      ctx.quadraticCurveTo(cx, panelHem + 10, cx - hw * 1.12, panelHem);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cổ đứng truyền thống + viền vàng
      ctx.fillStyle = shadeHex(color, 12);
      roundRectPath(ctx, cx - 17, neckY - 3, 34, 13, 5);
      ctx.fill();
      ctx.stroke();
      if (trim && !isBack) {
        ctx.strokeStyle = trim;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx - 12, neckY + 9);
        ctx.quadraticCurveTo(cx + 6, topY + 20, cx + hw * 0.72, topY + 42);
        ctx.stroke();
        // Hoa sen / họa tiết vàng trên tà áo
        drawFlower(ctx, cx, botY + 34, 9.5, trim, '#fffdf8');
      }
    } else if (style === 'raincoat' || style === 'rainbow_rain') {
      const coatBot = a.shortsBotY * DOLL_H + 8;
      let fill: string | CanvasGradient;
      if (style === 'rainbow_rain') {
        const g = ctx.createLinearGradient(cx - hw, topY, cx + hw, coatBot);
        g.addColorStop(0, '#fda4af');
        g.addColorStop(0.28, '#fde047');
        g.addColorStop(0.55, '#6ee7b7');
        g.addColorStop(0.8, '#7dd3fc');
        g.addColorStop(1, '#d8b4fe');
        fill = g;
      } else {
        fill = celGrad(ctx, topY, coatBot, color, 28, -24);
      }
      drawBodyPolygon(topY, coatBot, shHW + 2, hw * 1.24, fill);
      if (isBack) {
        // Mũ áo mưa rủ mềm sau gáy!
        ctx.fillStyle = shadeHex(style === 'rainbow_rain' ? '#7dd3fc' : color, -10);
        ctx.beginPath();
        ctx.moveTo(cx - 28, topY + 4);
        ctx.quadraticCurveTo(cx, topY + 34, cx + 28, topY + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Hàng cúc bấm dọc giữa + 2 túi nắp chống nước siêu dễ thương
        ctx.strokeStyle = shadeHex(color, -45);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx, topY + 10);
        ctx.lineTo(cx, coatBot + 2);
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = trim ?? '#e08e1b';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx + 6, topY + 24 + i * 24, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Hai túi lớn
        for (const s of [-1, 1]) {
          ctx.fillStyle = shadeHex(style === 'rainbow_rain' ? '#fef08a' : color, -12);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.1;
          roundRectPath(ctx, cx + s * hw * 0.56 - 12, coatBot - 28, 24, 20, 6);
          ctx.fill();
          ctx.stroke();
        }
      }
    } else if (style === 'sunset_cloak') {
      // Áo Choàng Ảo Ảnh Hoàng Hôn: áo trong kem ấm + choàng vai vàng-san hô-hồng tím + khóa mặt trời vàng!
      const cloakBot = a.shortsBotY * DOLL_H + 14;
      const g = ctx.createLinearGradient(cx, topY, cx, cloakBot);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.28, '#fb923c');
      g.addColorStop(0.68, '#fb7185');
      g.addColorStop(1, '#9d174d');
      drawBodyPolygon(topY, cloakBot, shHW + 2, hw * 1.24, g, true);
      // Lớp áo choàng vai hoàng hôn rủ mềm viền vàng kim
      const mantleBot = topY + 46;
      const mg = ctx.createLinearGradient(cx, topY, cx, mantleBot);
      mg.addColorStop(0, '#fde047');
      mg.addColorStop(0.52, '#fb7185');
      mg.addColorStop(1, '#be123c');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(cx - shHW - 5, topY + 4);
      ctx.quadraticCurveTo(cx, topY - 2, cx + shHW + 5, topY + 4);
      ctx.lineTo(cx + hw * 1.18, mantleBot - 4);
      ctx.quadraticCurveTo(cx, mantleBot + 16, cx - hw * 1.18, mantleBot - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 1.12, mantleBot - 7);
      ctx.quadraticCurveTo(cx, mantleBot + 11, cx + hw * 1.12, mantleBot - 7);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.9;
      if (!isBack) {
        // Dây xích vàng & đĩa mặt trời phát sáng giữa ngực
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx - 22, topY + 12);
        ctx.quadraticCurveTo(cx, topY + 26, cx + 22, topY + 12);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, topY + 22, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawStar4(ctx, cx, topY + 22, 6.5, '#ffffff');
        // Thắt lưng vàng hồng ngang eo
        ctx.fillStyle = '#fde047';
        roundRectPath(ctx, cx - hw * 0.98, botY - 12, hw * 1.96, 8, 3);
        ctx.fill();
        ctx.stroke();
      } else {
        // Hoa văn mặt trời mọc thêu chỉ vàng ròng giữa lưng choàng
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, topY + 26, 11, 0, Math.PI * 2);
        ctx.stroke();
        drawStar4(ctx, cx, topY + 26, 9, '#fef08a');
      }
      drawRarityShimmer(ctx, cx - hw, topY + 8, hw * 2, cloakBot - topY, 'UR');
    } else if (style === 'nebula_coat') {
      // Áo Khoác Tinh Vân Sao Băng: nhung vũ trụ tím-lam chuyển sắc, chòm sao vàng & trâm Bắc Đẩu!
      const coatBot = a.shortsBotY * DOLL_H + 18;
      const ng = ctx.createLinearGradient(cx, topY, cx, coatBot);
      ng.addColorStop(0, '#1e1b4b');
      ng.addColorStop(0.45, '#4c1d95');
      ng.addColorStop(0.82, '#1d4ed8');
      ng.addColorStop(1, '#0891b2');
      drawBodyPolygon(topY, coatBot, shHW + 2, hw * 1.24, ng);
      // Chòm sao thêu tinh tế ngay trên vạt áo
      ctx.save();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.58, topY + 42);
      ctx.lineTo(cx - hw * 0.25, topY + 62);
      ctx.lineTo(cx + hw * 0.35, topY + 52);
      ctx.lineTo(cx + hw * 0.62, coatBot - 22);
      ctx.stroke();
      for (const [ox, oy, sr] of [
        [-0.58, 42, 4.2],
        [-0.25, 62, 3.6],
        [0.35, 52, 4.4],
        [0.62, coatBot - topY - 22, 4.0],
        [-0.44, coatBot - topY - 18, 3.4],
      ]) {
        drawStar4(ctx, cx + ox * hw, topY + oy, sr, '#ffffff');
      }
      ctx.restore();
      // Viền gấu ánh sao vàng-lam
      ctx.strokeStyle = trim ?? '#67e8f9';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 1.2, coatBot - 6);
      ctx.quadraticCurveTo(cx, coatBot + 2, cx + hw * 1.2, coatBot - 6);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.9;
      if (!isBack) {
        // Sơ mi ánh trăng bên trong + ve áo tinh tú + trâm sao Bắc Đẩu
        ctx.fillStyle = innerCol;
        ctx.beginPath();
        ctx.moveTo(cx - 15, topY + 3);
        ctx.lineTo(cx, topY + 34);
        ctx.lineTo(cx + 15, topY + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Khóa vai trăng lưỡi liềm vàng
        for (const s of [-1, 1]) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(cx + s * shHW * 0.72, topY + 8, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        drawStar4(ctx, cx, topY + 21, 9, '#67e8f9');
        drawStar4(ctx, cx, topY + 21, 5, '#ffffff');
      } else {
        // Bản đồ sao & trăng lưỡi liềm vàng thêu giữa lưng áo khoác!
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, topY + 38, 15, 0.25 * Math.PI, 1.75 * Math.PI);
        ctx.stroke();
        drawStar4(ctx, cx + 2, topY + 38, 10, '#67e8f9');
      }
      drawRarityShimmer(ctx, cx - hw, topY + 6, hw * 2, coatBot - topY, 'MYTHIC');
    } else if (style === 'master_jacket') {
      // Áo Khoác Đại Sư Cần Thủ: xanh cổ vịt hoàng gia, cầu vai tết vàng, cà vạt đỏ & bảng huân chương!
      const coatBot = a.shortsBotY * DOLL_H + 10;
      const gold = trim ?? '#f4c430';
      drawBodyPolygon(topY, coatBot, shHW + 2, hw * 1.18, celGrad(ctx, topY, coatBot, color, 22, -26));
      // Cầu vai vàng tết dây kim tuyến
      ctx.fillStyle = gold;
      for (const s of [-1, 1]) {
        roundRectPath(ctx, cx + s * shHW * 0.68 - 11, topY + 1, 22, 9.5, 4);
        ctx.fill();
        ctx.stroke();
      }
      if (!isBack) {
        // Cổ sơ mi kem & cà vạt đỏ ruby
        ctx.fillStyle = innerCol;
        ctx.beginPath();
        ctx.moveTo(cx - 15, topY + 3);
        ctx.lineTo(cx, topY + 30);
        ctx.lineTo(cx + 15, topY + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.moveTo(cx - 4.5, topY + 10);
        ctx.lineTo(cx + 4.5, topY + 10);
        ctx.lineTo(cx + 6, topY + 26);
        ctx.lineTo(cx, topY + 33);
        ctx.lineTo(cx - 6, topY + 26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Bảng huân chương đại sư bên ngực phải + 2 túi da nắp khóa đồng
        ctx.fillStyle = gold;
        roundRectPath(ctx, cx + hw * 0.28, topY + 22, 20, 9, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(cx + hw * 0.28 + 3, topY + 24.5, 5, 4);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(cx + hw * 0.28 + 11, topY + 24.5, 5, 4);
        for (const s of [-1, 1]) {
          ctx.fillStyle = shadeHex(color, -14);
          roundRectPath(ctx, cx + s * hw * 0.56 - 11, coatBot - 24, 22, 16, 4);
          ctx.fill();
          ctx.stroke();
        }
        // Thắt lưng da nâu khóa la bàn vàng
        ctx.fillStyle = '#451a03';
        roundRectPath(ctx, cx - hw * 0.98, botY - 12, hw * 1.96, 8.5, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = gold;
        roundRectPath(ctx, cx - 7, botY - 13.5, 14, 11.5, 3);
        ctx.fill();
        ctx.stroke();
      } else {
        // Huy hiệu cá vương miện vàng thêu lưng & đai lưng đồng bộ
        ctx.fillStyle = gold;
        roundRectPath(ctx, cx - hw * 0.72, botY - 10, hw * 1.44, 8, 3);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx - 2, topY + 34, 11, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawStar4(ctx, cx, topY + 22, 6, '#fef08a');
      }
      drawRarityShimmer(ctx, cx - hw, topY + 6, hw * 2, coatBot - topY, 'SSR');
    } else {
      // captain_coat / admiral_coat / royal
      const coatBot = style === 'admiral_coat' || style === 'royal' ? a.shortsBotY * DOLL_H + 22 : a.shortsBotY * DOLL_H + 8;
      const gold = trim ?? '#f4c430';
      drawBodyPolygon(topY, coatBot, shHW + 2, hw * 1.18, celGrad(ctx, topY, coatBot, color, 24, -30));
      // Cầu vai vàng ròng hai bên
      ctx.fillStyle = gold;
      for (const s of [-1, 1]) {
        roundRectPath(ctx, cx + s * shHW * 0.68 - 10, topY + 1, 20, 9, 4);
        ctx.fill();
        ctx.stroke();
      }
      if (!isBack) {
        // Áo sơ mi bên trong & cà vạt / huy hiệu
        ctx.fillStyle = innerCol;
        ctx.beginPath();
        ctx.moveTo(cx - 14, topY + 3);
        ctx.lineTo(cx, topY + 28);
        ctx.lineTo(cx + 14, topY + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Hai hàng cúc đồng hoàng gia
        for (let i = 0; i < 3; i++) {
          for (const s of [-1, 1]) {
            ctx.fillStyle = gold;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(cx + s * 13, topY + 34 + i * 20, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        // Thắt lưng viền vàng
        ctx.fillStyle = gold;
        roundRectPath(ctx, cx - hw * 0.98, botY - 12, hw * 1.96, 8.5, 3);
        ctx.fill();
        ctx.stroke();
      } else {
        // Xẻ tà sau & đai ngang lưng lịch lãm
        ctx.fillStyle = gold;
        roundRectPath(ctx, cx - hw * 0.72, botY - 10, hw * 1.44, 8, 3);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else {
    // ---- C. ÁO THƯỜNG / GHILE / HAWAII / LEN / THỦY THỦ / HOODIE / VEST / CARO / BOMBER ----
    const isOpenLayer =
      style === 'angler_vest' ||
      style === 'cardigan' ||
      style === 'plaid_shirt' ||
      style === 'jacket' ||
      style === 'galaxy_tuxedo';

    if (isOpenLayer) {
      // Lớp áo trong sạch sẽ
      drawBodyPolygon(topY, botY, shHW, hw, celGrad(ctx, topY, botY, innerCol, 10, -14));
      // Lớp áo khoác/ghile phủ ngoài hai bên thân
      if (isBack) {
        drawBodyPolygon(topY, botY + 2, shHW + 2, hw + 2, celGrad(ctx, topY, botY + 2, color, 22, -26));
      } else {
        const gap = style === 'angler_vest' ? 7 : style === 'cardigan' ? 11 : 9;
        for (const s of [-1, 1]) {
          ctx.fillStyle = celGrad(ctx, topY, botY + 2, color, 22, -26);
          ctx.beginPath();
          ctx.moveTo(cx + s * (shHW + 2), topY + 5);
          ctx.lineTo(cx + s * (gap + 4), topY + 4);
          ctx.lineTo(cx + s * gap, botY + 3);
          ctx.lineTo(cx + s * (hw + 2), botY + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      if (style === 'angler_vest' && !isBack) {
        // 4 túi hộp câu cá + thẻ đeo cần thủ đặc trưng!
        for (const s of [-1, 1]) {
          ctx.fillStyle = shadeHex(color, -14);
          roundRectPath(ctx, cx + s * hw * 0.56 - 11, topY + 24, 22, 17, 4);
          ctx.fill();
          ctx.stroke();
          roundRectPath(ctx, cx + s * hw * 0.58 - 12, botY - 26, 24, 20, 5);
          ctx.fill();
          ctx.stroke();
        }
        // Phù hiệu mồi vàng nhỏ trên ngực trái
        ctx.fillStyle = trim ?? '#dca43d';
        ctx.beginPath();
        ctx.arc(cx - hw * 0.56, topY + 32, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'plaid_shirt') {
        // Đường kẻ caro flannel đỏ-xanh đặc trưng
        ctx.save();
        ctx.strokeStyle = alphaHex(trim ?? '#1e3a5f', 0.55);
        ctx.lineWidth = 3;
        for (let y = topY + 18; y < botY; y += 18) {
          ctx.beginPath();
          ctx.moveTo(cx - hw, y);
          ctx.lineTo(cx + hw, y);
          ctx.stroke();
        }
        ctx.restore();
      } else if (style === 'galaxy_tuxedo' && !isBack) {
        // Nơ cổ ngân hà + ve áo ánh sao
        drawRibbonBow(ctx, cx, topY + 14, 9, trim ?? '#38bdf8');
        drawRarityShimmer(ctx, cx - hw, topY, hw * 2, botY - topY, 'UR');
      } else if (topId === 'top_suit' && !isBack) {
        // Cà vạt đỏ lịch lãm
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(cx - 4, topY + 12);
        ctx.lineTo(cx + 4, topY + 12);
        ctx.lineTo(cx + 6, botY - 18);
        ctx.lineTo(cx, botY - 9);
        ctx.lineTo(cx - 6, botY - 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (style === 'sailor') {
      // Áo thủy thủ cổ xanh + nơ san hô nổi tiếng!
      drawBodyPolygon(topY, botY, shHW, hw, celGrad(ctx, topY, botY, color, 8, -14));
      const navy = trim ?? '#1f449c';
      if (isBack) {
        // Lá cổ vuông thủy thủ rộng phía sau lưng có 2 đường sọc trắng!
        ctx.fillStyle = celGrad(ctx, topY, topY + 46, navy, 18, -24);
        roundRectPath(ctx, cx - shHW * 0.92, topY + 2, shHW * 1.84, 44, 5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        roundRectPath(ctx, cx - shHW * 0.82, topY + 7, shHW * 1.64, 34, 3);
        ctx.stroke();
      } else {
        // Cổ chữ V hải quân + nơ đỏ rực rỡ
        ctx.fillStyle = celGrad(ctx, topY, topY + 38, navy, 18, -24);
        ctx.beginPath();
        ctx.moveTo(cx - shHW * 0.86, topY + 4);
        ctx.lineTo(cx, topY + 38);
        ctx.lineTo(cx + shHW * 0.86, topY + 4);
        ctx.lineTo(cx + 15, topY + 2);
        ctx.lineTo(cx, topY + 24);
        ctx.lineTo(cx - 15, topY + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - shHW * 0.72, topY + 7);
        ctx.lineTo(cx, topY + 32);
        ctx.lineTo(cx + shHW * 0.72, topY + 7);
        ctx.stroke();
        drawRibbonBow(ctx, cx, topY + 28, 13, '#ef4444');
      }
    } else if (style === 'hawaii') {
      // Sơ mi Hawaii nhiệt đới hoa dâm bụt rực rỡ!
      drawBodyPolygon(topY, botY + 2, shHW, hw + 2, celGrad(ctx, topY, botY + 2, color, 24, -24));
      // Hoa dâm bụt & lá cọ
      const fl = trim ?? '#fb7185';
      drawFlower(ctx, cx - hw * 0.45, topY + 30, 9.5, fl, '#fef08a');
      drawFlower(ctx, cx + hw * 0.44, botY - 24, 10, '#fef08a', fl);
      drawFlower(ctx, cx - hw * 0.25, botY - 16, 7.5, '#ffffff', fl);
      if (!isBack) {
        // Cổ mở phóng khoáng & hàng cúc gỗ dừa
        ctx.fillStyle = shadeHex(color, 18);
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx, topY + 14);
          ctx.lineTo(cx + s * 18, topY + 2);
          ctx.lineTo(cx + s * 14, topY + 22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(cx, topY + 26 + i * 20, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (style === 'cozy_knit') {
      // Áo len cổ lọ dệt thừng mùa đông ấm áp
      drawBodyPolygon(topY, botY + 3, shHW + 2, hw + 3, celGrad(ctx, topY, botY + 3, color, 16, -24));
      // Cổ lọ gập dày ôm ấm cổ
      ctx.fillStyle = celGrad(ctx, neckY - 6, topY + 14, shadeHex(color, 6), 14, -18);
      roundRectPath(ctx, cx - 22, neckY - 5, 44, 18, 8);
      ctx.fill();
      ctx.stroke();
      // Họa tiết dệt len & đường viền đỏ mận
      ctx.strokeStyle = trim ?? '#c24964';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx - hw + 2, botY - 12);
      ctx.lineTo(cx + hw - 2, botY - 12);
      ctx.stroke();
      ctx.strokeStyle = alphaHex(shadeHex(color, -38), 0.55);
      ctx.lineWidth = 2;
      for (const s of [-0.48, 0, 0.48]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * hw, topY + 18);
        ctx.lineTo(cx + s * hw, botY - 18);
        ctx.stroke();
      }
    } else if (style === 'hoodie') {
      drawBodyPolygon(topY, botY + 4, shHW + 2, hw + 4, celGrad(ctx, topY, botY + 4, color, 24, -26));
      // Bo gấu áo dưới
      ctx.fillStyle = shadeHex(color, -18);
      roundRectPath(ctx, cx - hw - 2, botY - 7, (hw + 2) * 2, 11, 5);
      ctx.fill();
      ctx.stroke();
      if (isBack) {
        // Mũ hoodie mềm rủ sau vai!
        ctx.fillStyle = celGrad(ctx, topY, topY + 36, shadeHex(color, -8), 18, -22);
        ctx.beginPath();
        ctx.moveTo(cx - 28, topY + 4);
        ctx.quadraticCurveTo(cx, topY + 40, cx + 28, topY + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Dây rút trắng & túi kangaroo trước bụng
        ctx.strokeStyle = trim ?? '#faf7f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 8, topY + 8);
        ctx.lineTo(cx - 10, topY + 34);
        ctx.moveTo(cx + 8, topY + 8);
        ctx.lineTo(cx + 10, topY + 34);
        ctx.stroke();
        ctx.fillStyle = shadeHex(color, -12);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        roundRectPath(ctx, cx - hw * 0.62, botY - 34, hw * 1.24, 24, 9);
        ctx.fill();
        ctx.stroke();
      }
    } else if (style === 'bomber') {
      drawBodyPolygon(topY, botY + 2, shHW + 2, hw + 2, celGrad(ctx, topY, botY + 2, color, 22, -26));
      // Bo cổ & bo gấu sọc varsity
      ctx.fillStyle = trim ?? '#f8fafc';
      roundRectPath(ctx, cx - hw, botY - 8, hw * 2, 10, 4);
      ctx.fill();
      ctx.stroke();
      if (!isBack) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx, topY + 8);
        ctx.lineTo(cx, botY + 1);
        ctx.stroke();
        // Huy hiệu chữ cá tính trên ngực trái
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx - hw * 0.48, topY + 28, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (style === 'apron') {
      // Áo trong + tạp dề đầu bếp / cafe đáng yêu
      drawBodyPolygon(topY, botY, shHW, hw, celGrad(ctx, topY, botY, '#fef3c7', 12, -16));
      const apCol = trim ?? '#dd5550';
      if (isBack) {
        drawRibbonBow(ctx, cx, botY - 12, 16, apCol);
      } else {
        ctx.fillStyle = celGrad(ctx, topY + 14, botY + 14, color, 10, -16);
        roundRectPath(ctx, cx - hw * 0.74, topY + 16, hw * 1.48, botY - topY + 2, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = apCol;
        roundRectPath(ctx, cx - hw * 0.48, botY - 22, hw * 0.96, 18, 5);
        ctx.fill();
        ctx.stroke();
      }
    } else if (style === 'blouse') {
      drawBodyPolygon(topY, botY, shHW, hw, celGrad(ctx, topY, botY, color, 24, -20));
      if (!isBack) {
        // Cổ lá sen trắng ren dịu dàng + nơ nhỏ
        ctx.fillStyle = '#ffffff';
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(cx + s * 13, topY + 11, 12, 7.5, s * 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        drawRibbonBow(ctx, cx, topY + 17, 9, '#ec4899');
      }
    } else {
      // tee / street / idol / tunic / leather / chain / plate
      drawBodyPolygon(topY, botY, shHW, hw, celGrad(ctx, topY, botY, color, 22, -24));
      // Viền cổ tròn sắc nét
      ctx.strokeStyle = trim ?? shadeHex(color, -26);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(cx, topY + 2, 16, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      if (!isBack) {
        // Biểu tượng nhỏ giữa ngực (chú cá / ngôi sao / giáp)
        ctx.fillStyle = trim ?? '#0f9b8e';
        ctx.beginPath();
        ctx.ellipse(cx, topY + 34, 11, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 9, topY + 34);
        ctx.lineTo(cx + 16, topY + 28);
        ctx.lineTo(cx + 16, topY + 40);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Ánh sáng lấp lánh nhẹ cho áo phẩm cấp hiếm SR/SSR/UR/MYTHIC
  if (rarity && rarity !== 'N' && rarity !== 'R') {
    drawRarityShimmer(ctx, cx - hw, topY + 6, hw * 2, botY - topY, rarity);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 4. NECK, EAR, FACE, HAT, BACK ACCESSORIES

function drawDollNecklace(ctx: CanvasRenderingContext2D, neckId: string, a: BaseDollAnchors) {
  const pair = NECK_COLOR[neckId];
  if (!pair) return;
  const [chain, gem] = pair;
  const cx = a.centerX * DOLL_W;
  const ny = a.neckY * DOLL_H + 5;
  const span = a.torsoHalfW * DOLL_W * 0.52;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (neckId === 'neck_pearl_strand') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - span, ny - 2);
    ctx.quadraticCurveTo(cx, ny + 18, cx + span, ny - 2);
    ctx.stroke();
    for (let i = -3; i <= 3; i++) {
      const t = i / 3;
      const px = cx + t * span * 0.94;
      const py = ny + (1 - t * t) * 10 + 1;
      const r = i === 0 ? 5.2 : 4.2;
      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - 1.4, py - 1.4, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (neckId === 'neck_ocean_heart' || neckId === 'neck_sun_crystal') {
    ctx.shadowColor = neckId === 'neck_sun_crystal' ? '#fb923c' : '#38bdf8';
    ctx.shadowBlur = 10;
  }

  // Dây chuyền mảnh ôm cổ
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(cx - span, ny - 2);
  ctx.quadraticCurveTo(cx, ny + 16, cx + span, ny - 2);
  ctx.stroke();
  ctx.strokeStyle = chain;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Mặt dây chuyền
  const py = ny + 12;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  if (neckId === 'neck_sun_crystal') {
    // 8 tia nắng vàng tỏa quanh viên pha lê mặt trời
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 6, py + 4 + Math.sin(ang) * 6);
      ctx.lineTo(cx + Math.cos(ang) * 12, py + 4 + Math.sin(ang) * 12);
      ctx.stroke();
    }
    const sg = ctx.createRadialGradient(cx - 2, py + 2, 1, cx, py + 4, 8);
    sg.addColorStop(0, '#fef9c3');
    sg.addColorStop(0.5, '#fb923c');
    sg.addColorStop(1, '#e11d48');
    ctx.fillStyle = sg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, py + 4, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawStar4(ctx, cx - 2, py + 2, 4, '#ffffff');
  } else if (neckId === 'neck_shell') {
    ctx.fillStyle = gem;
    ctx.beginPath();
    ctx.moveTo(cx, py - 5);
    ctx.quadraticCurveTo(cx + 10, py + 2, cx + 7, py + 9);
    ctx.quadraticCurveTo(cx, py + 12, cx - 7, py + 9);
    ctx.quadraticCurveTo(cx - 10, py + 2, cx, py - 5);
    ctx.fill();
    ctx.stroke();
  } else if (neckId === 'neck_ocean_heart') {
    ctx.fillStyle = celGrad(ctx, py - 4, py + 14, '#0284c7', 75, -35);
    ctx.beginPath();
    ctx.moveTo(cx, py + 1);
    ctx.bezierCurveTo(cx + 8, py - 6, cx + 13, py + 4, cx, py + 14);
    ctx.bezierCurveTo(cx - 13, py + 4, cx - 8, py - 6, cx, py + 1);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    drawStar4(ctx, cx - 3, py + 4, 4, '#ffffff');
  } else {
    // Mặt kim cương / ruby / ngọc bích / vàng
    ctx.fillStyle = celGrad(ctx, py - 6, py + 12, gem, 50, -32);
    ctx.beginPath();
    ctx.moveTo(cx, py - 5);
    ctx.lineTo(cx + 7.5, py + 3.5);
    ctx.lineTo(cx, py + 12);
    ctx.lineTo(cx - 7.5, py + 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 2, py + 1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDollEarrings(ctx: CanvasRenderingContext2D, earId: string, a: BaseDollAnchors) {
  const ec = EAR_COLOR[earId];
  if (!ec) return;
  const cx = a.centerX * DOLL_W;
  const ey = a.earY * DOLL_H + 6;
  const dx = a.earOffset * DOLL_W;

  ctx.save();
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const ex = cx + s * dx;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex, ey - 4);
    ctx.lineTo(ex, ey + 5);
    ctx.stroke();

    if (earId === 'ear_coral_drop') {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ex, ey + 2);
      ctx.lineTo(ex, ey + 13);
      ctx.moveTo(ex, ey + 6);
      ctx.lineTo(ex - 4, ey + 10);
      ctx.moveTo(ex, ey + 7);
      ctx.lineTo(ex + 4, ey + 11);
      ctx.stroke();
      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, ey + 14.5, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (earId === 'ear_astral_drop') {
      // Khuyên Trăng Sao Tinh Vân: trăng lưỡi liềm vàng treo giọt sao xanh tím phát sáng!
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ex, ey + 4.5, 4.4, Math.PI * 0.35, Math.PI * 1.65);
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ex, ey + 9);
      ctx.lineTo(ex, ey + 15);
      ctx.stroke();
      drawStar4(ctx, ex, ey + 16.5, 6.8, '#67e8f9');
      drawStar4(ctx, ex, ey + 16.5, 3.4, '#ffffff');
    } else if (earId === 'ear_star') {
      drawStar4(ctx, ex, ey + 9, 7.2, '#7fe8ff');
      drawStar4(ctx, ex, ey + 9, 3.6, '#ffffff');
    } else if (earId === 'ear_diamond') {
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ex, ey + 2);
      ctx.lineTo(ex + 5.5, ey + 9);
      ctx.lineTo(ex, ey + 16);
      ctx.lineTo(ex - 5.5, ey + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = ec;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ex, ey + 8.5, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.5, ey + 7, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDollFaceAccessory(ctx: CanvasRenderingContext2D, faceId: string, a: BaseDollAnchors) {
  if (!FACE_STYLE[faceId]) return;
  const cx = a.centerX * DOLL_W;
  const ey = a.eyeY * DOLL_H;
  const span = a.eyeSpan * DOLL_W;

  // Kính trái tim & kính ngôi sao vẽ riêng hình thật siêu nét!
  if (faceId === 'face_heart' || faceId === 'face_star') {
    const [frame, lens] = FACE_STYLE[faceId];
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const halfSpan = span * 0.52;
    const r = span * 0.34;
    // Cầu kính
    ctx.strokeStyle = frame;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - halfSpan + r * 0.72, ey - 2);
    ctx.quadraticCurveTo(cx, ey - 8, cx + halfSpan - r * 0.72, ey - 2);
    ctx.stroke();

    for (const s of [-1, 1]) {
      const lx = cx + s * halfSpan;
      ctx.beginPath();
      if (faceId === 'face_heart') {
        ctx.moveTo(lx, ey - r * 0.42);
        ctx.bezierCurveTo(lx + r * 0.65, ey - r * 1.15, lx + r * 1.25, ey - r * 0.15, lx, ey + r * 0.96);
        ctx.bezierCurveTo(lx - r * 1.25, ey - r * 0.15, lx - r * 0.65, ey - r * 1.15, lx, ey - r * 0.42);
      } else {
        for (let i = 0; i < 10; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI) / 5;
          const rad = i % 2 === 0 ? r * 1.08 : r * 0.48;
          const px = lx + Math.cos(ang) * rad;
          const py = ey + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      }
      ctx.closePath();
      ctx.fillStyle = alphaHex(lens, 0.48);
      ctx.fill();
      ctx.strokeStyle = frame;
      ctx.lineWidth = 3.6;
      ctx.stroke();
      drawStar4(ctx, lx - r * 0.35, ey - r * 0.32, 4.5, '#ffffff');
    }
    ctx.restore();
    return;
  }

  // Các loại kính & mặt nạ còn lại ánh xạ chính xác từ vector 30×46 của avatar.ts (mắt tại x=12.15/17.85, y=15.95)
  const sc = span / 5.7;
  ctx.save();
  ctx.translate(cx, ey);
  ctx.scale(sc, sc);
  ctx.translate(-15, -15.95);
  drawGlasses(faceId, false, ctx);
  ctx.restore();
}

const HAT_TUNE: Record<string, { dy?: number; sx?: number; sy?: number }> = {
  hat_sunhat_ribbon: { dy: 2, sx: 1.05, sy: 1.03 },
  hat_straw: { dy: 3, sx: 1.04, sy: 1.02 },
  hat_bucket_angler: { dy: 4, sx: 1.04, sy: 1.02 },
  hat_nonla: { dy: 2, sx: 1.1, sy: 1.08 },
  hat_beanie: { dy: 5, sx: 1.05, sy: 1.03 },
  hat_cat_ears: { dy: 5, sx: 1.05, sy: 1.03 },
  hat_bunny_ears: { dy: 7, sx: 1.04, sy: 1.0 },
  hat_cap: { dy: 7, sx: 1.05, sy: 1.03 },
  hat_captain: { dy: 4, sx: 1.05, sy: 1.03 },
  hat_beret_paris: { dy: 4, sx: 1.06, sy: 1.04 },
  hat_cowboy: { dy: 3, sx: 1.08, sy: 1.04 },
  hat_pirate: { dy: 2, sx: 1.06, sy: 1.04 },
  hat_wizard: { dy: 4, sx: 1.04, sy: 0.98 },
  hat_tophat: { dy: 2, sx: 0.96, sy: 0.96 },
  hat_bow: { dy: -2, sx: 1.05, sy: 1.05 },
  hat_lotus_band: { dy: 3, sx: 1.02, sy: 1.02 },
  hat_crown: { dy: 1, sx: 0.98, sy: 0.98 },
  hat_coral_tiara: { dy: 3, sx: 1.04, sy: 1.04 },
  hat_aurora_halo: { dy: 4, sx: 1.02, sy: 1.0 },
  hat_sunset_halo: { dy: 3, sx: 1.03, sy: 1.0 },
  hat_starfall_tiara: { dy: 2, sx: 1.04, sy: 1.03 },
  hat_master_beret: { dy: 4, sx: 1.06, sy: 1.04 },
  hat_jade_dragon_crown: { dy: 2, sx: 1.02, sy: 1.02 },
  hat_crimson_moon_veil: { dy: 2, sx: 1.04, sy: 1.02 },
  hat_astral_fedora: { dy: 2, sx: 1.04, sy: 1.02 },
};

function drawDollHat(ctx: CanvasRenderingContext2D, hatId: string, a: BaseDollAnchors, isBack: boolean) {
  const cx = a.centerX * DOLL_W;
  const hatY = a.hatLineY * DOLL_H;
  const headW = a.headWidth * DOLL_W;

  // Mũ hiệp sĩ dạng mở mặt (open-face anime knight helmet) để vẫn khoe trọn đôi mắt long lanh của nhân vật!
  if (hatId === 'hat_knight') {
    const r = headW * 0.56;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    // Chùm lông đỏ uy phong
    ctx.fillStyle = celGrad(ctx, hatY - r * 1.15, hatY - r * 0.3, '#e11d48', 30, -28);
    ctx.beginPath();
    ctx.moveTo(cx - 8, hatY - r * 0.52);
    ctx.quadraticCurveTo(cx - 18, hatY - r * 1.12, cx + 8, hatY - r * 1.12);
    ctx.quadraticCurveTo(cx + 36, hatY - r * 0.95, cx + 22, hatY - r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Vòm mũ thép sáng bóng ôm đỉnh đầu
    ctx.fillStyle = celGrad(ctx, hatY - r * 0.65, hatY + 12, '#cbd5e1', 42, -38);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.92, hatY + 10);
    ctx.bezierCurveTo(cx - r * 0.96, hatY - r * 0.85, cx + r * 0.96, hatY - r * 0.85, cx + r * 0.92, hatY + 10);
    ctx.quadraticCurveTo(cx, hatY - 4, cx - r * 0.92, hatY + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Viền vàng + mũi chắn trán
    ctx.strokeStyle = '#f4c430';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.88, hatY + 6);
    ctx.quadraticCurveTo(cx, hatY - 8, cx + r * 0.88, hatY + 6);
    ctx.stroke();
    if (!isBack) {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#f4c430';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, hatY - 22);
      ctx.lineTo(cx + 8, hatY - 12);
      ctx.lineTo(cx, hatY - 2);
      ctx.lineTo(cx - 8, hatY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const tune = HAT_TUNE[hatId] ?? {};
  const sc = (headW / 13.6) * (tune.sx ?? 1);
  const sy = (headW / 13.6) * (tune.sy ?? 1);

  ctx.save();
  ctx.translate(cx, hatY + (tune.dy ?? 0));
  ctx.scale(sc, sy);
  ctx.translate(-15, -9.8);
  drawHat(hatId, isBack ? 'up' : 'down', ctx);
  ctx.restore();

  const rarity = rarityOfId(hatId);
  if (!isBack && (rarity === 'SSR' || rarity === 'UR' || rarity === 'MYTHIC')) {
    drawRarityShimmer(ctx, cx - headW * 0.45, a.crownY * DOLL_H - 18, headW * 0.9, 54, rarity);
  }
}

function drawDollBackGear(
  ctx: CanvasRenderingContext2D,
  backId: string,
  a: BaseDollAnchors,
  onBack: boolean,
) {
  const cx = a.centerX * DOLL_W;
  const torsoMidY = ((a.torsoTopY + a.torsoBotY) * 0.5) * DOLL_H + (onBack ? 6 : 10);
  const sc = (a.torsoHalfW * 2 * DOLL_W) / (onBack ? 7.2 : 6.6);

  ctx.save();
  ctx.translate(cx, torsoMidY);
  ctx.scale(sc, sc);
  ctx.translate(-15, -28.4);
  drawBackGear(backId, onBack ? 'up' : 'down', 0, onBack, 0, ctx);
  ctx.restore();
}

function drawDollBackStrapsFront(ctx: CanvasRenderingContext2D, backId: string, a: BaseDollAnchors) {
  const strapMap: Record<string, string> = {
    back_creel: '#8d552c',
    back_tackle_pack: '#4f5f3c',
    back_rod_tube: '#334155',
    back_lifebuoy: '#f8fafc',
    back_shark_pack: '#38bdf8',
    back_cat_plush: '#fb923c',
    back_panda_pack: '#1e293b',
    back_treasure_chest: '#92400e',
    back_trophy_quiver: '#7c2d12',
  };
  const col = strapMap[backId];
  if (!col) return;

  const cx = a.centerX * DOLL_W;
  const shY = a.shoulderY * DOLL_H + 1;
  const botY = a.torsoBotY * DOLL_H;
  const hw = a.torsoHalfW * DOLL_W;

  ctx.save();
  ctx.lineCap = 'round';
  if (backId === 'back_creel' || backId === 'back_rod_tube' || backId === 'back_trophy_quiver') {
    // Quai đeo chéo qua ngực
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.62, shY);
    ctx.quadraticCurveTo(cx, (shY + botY) * 0.52, cx + hw * 0.92, botY - 8);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 4.8;
    ctx.stroke();
    ctx.fillStyle = '#f4c430';
    ctx.beginPath();
    ctx.arc(cx + hw * 0.34, (shY + botY) * 0.56, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Hai quai đeo vai ba-lô gọn gàng
    for (const s of [-1, 1]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(cx + s * hw * 0.58, shY);
      ctx.quadraticCurveTo(cx + s * hw * 0.72, (shY + botY) * 0.45, cx + s * hw * 0.88, botY - 26);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 4.2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 5. TRUE BACK VIEW HAIR (tailored per character!)

function drawBackViewHairHead(ctx: CanvasRenderingContext2D, a: BaseDollAnchors) {
  const cx = a.centerX * DOLL_W;
  const crownY = a.crownY * DOLL_H;
  const chinY = a.chinY * DOLL_H;
  const earY = a.earY * DOLL_H;
  const halfW = a.headWidth * DOLL_W * 0.54;
  const headMidY = (crownY + chinY) * 0.52;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;

  const hGrad = ctx.createLinearGradient(cx, crownY, cx, chinY + 18);
  hGrad.addColorStop(0, a.hairHighlight);
  hGrad.addColorStop(0.28, a.hairColor);
  hGrad.addColorStop(0.78, a.hairColor);
  hGrad.addColorStop(1, a.hairShadow);

  const isLongBackHair =
    a.backHair === 'long_wavy' || a.backHair === 'long_hime' || a.backHair === 'medium_straight';

  // Vẽ khối tóc sau phủ trọn hoàn toàn khuôn mặt (0 để lộ mắt/mũi/miệng!)
  const traceHeadPath = () => {
    ctx.beginPath();
    ctx.moveTo(cx, crownY - 2);
    ctx.bezierCurveTo(
      cx + halfW * 0.85,
      crownY - 2,
      cx + halfW * 1.12,
      headMidY - 26,
      cx + halfW * 1.05,
      earY + 8,
    );
    if (a.backHair === 'bob') {
      ctx.quadraticCurveTo(cx + halfW * 1.08, chinY + 12, cx + halfW * 0.52, chinY + 9);
      ctx.quadraticCurveTo(cx, chinY + 13, cx - halfW * 0.52, chinY + 9);
      ctx.quadraticCurveTo(cx - halfW * 1.08, chinY + 12, cx - halfW * 1.05, earY + 8);
    } else if (a.backHair === 'short_boy' || a.backHair === 'swept_boy' || a.backHair === 'short_round') {
      ctx.quadraticCurveTo(cx + halfW * 0.9, chinY + 1, cx + halfW * 0.44, chinY + 3);
      ctx.lineTo(cx + halfW * 0.24, chinY + 11);
      ctx.lineTo(cx, chinY + 2);
      ctx.lineTo(cx - halfW * 0.24, chinY + 11);
      ctx.lineTo(cx - halfW * 0.44, chinY + 3);
      ctx.quadraticCurveTo(cx - halfW * 0.9, chinY + 1, cx - halfW * 1.05, earY + 8);
    } else if (a.backHair === 'spiky_boy' || a.backHair === 'wolf_boy') {
      // Tóc gáy tỉa layer nhọn đặc trưng wolf-cut / spiky
      ctx.lineTo(cx + halfW * 1.08, chinY + 2);
      ctx.lineTo(cx + halfW * 0.72, chinY - 2);
      ctx.lineTo(cx + halfW * 0.54, chinY + 13);
      ctx.lineTo(cx + halfW * 0.24, chinY + 2);
      ctx.lineTo(cx, chinY + 15);
      ctx.lineTo(cx - halfW * 0.24, chinY + 2);
      ctx.lineTo(cx - halfW * 0.54, chinY + 13);
      ctx.lineTo(cx - halfW * 0.72, chinY - 2);
      ctx.lineTo(cx - halfW * 1.08, chinY + 2);
      ctx.lineTo(cx - halfW * 1.05, earY + 8);
    } else {
      // Tóc dài / twintails / hime: phủ kín mặt gọn gàng tới gáy (đuôi tóc dài nối liền xuống thân sau!)
      ctx.quadraticCurveTo(cx + halfW * 1.0, chinY + 8, cx, chinY + 10);
      ctx.quadraticCurveTo(cx - halfW * 1.0, chinY + 8, cx - halfW * 1.05, earY + 8);
    }
    ctx.bezierCurveTo(
      cx - halfW * 1.12,
      headMidY - 26,
      cx - halfW * 0.85,
      crownY - 2,
      cx,
      crownY - 2,
    );
    ctx.closePath();
  };

  ctx.fillStyle = hGrad;
  traceHeadPath();
  ctx.fill();

  // Vòng sáng bóng tóc anime (Angel-ring hair highlight) & đường chia lọn tóc tinh tế
  ctx.save();
  traceHeadPath();
  ctx.clip();
  // Đổ bóng mềm phần gáy dưới (nhẹ hơn với tóc dài để nối liền mượt vào đuôi tóc sau)
  const napeG = ctx.createLinearGradient(cx, earY, cx, chinY + 22);
  napeG.addColorStop(0, 'rgba(55,28,22,0)');
  napeG.addColorStop(1, isLongBackHair ? 'rgba(55,28,22,0.08)' : 'rgba(55,28,22,0.22)');
  ctx.fillStyle = napeG;
  ctx.fillRect(cx - halfW * 1.3, earY, halfW * 2.6, chinY - earY + 30);

  // Dải bóng sáng hình vòng cung ngang đỉnh đầu
  const shineY = crownY + (chinY - crownY) * 0.34;
  ctx.strokeStyle = alphaHex(a.hairHighlight, 0.72);
  ctx.lineWidth = 8;
  for (const [a0, a1] of [
    [1.15, 1.36],
    [1.43, 1.57],
    [1.64, 1.85],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, shineY + 16, halfW * 0.78, 28, 0, Math.PI * a0, Math.PI * a1);
    ctx.stroke();
  }

  // Đường chải lọn tóc nhẹ
  ctx.strokeStyle = alphaHex(a.hairShadow, 0.42);
  ctx.lineWidth = 2.2;
  for (const f of [-0.55, -0.25, 0.25, 0.55]) {
    ctx.beginPath();
    ctx.moveTo(cx + f * halfW * 0.4, crownY + 14);
    ctx.quadraticCurveTo(cx + f * halfW * 0.92, headMidY, cx + f * halfW * 0.76, chinY + 10);
    ctx.stroke();
  }

  // Đường ngôi giữa + 2 nút chun cột tóc cho `twintails` (`f_sailor`)
  if (a.backHair === 'twintails') {
    ctx.strokeStyle = alphaHex(a.hairShadow, 0.75);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, crownY + 8);
    ctx.lineTo(cx, chinY + 8);
    ctx.stroke();
  }
  ctx.restore();

  // Viền ngoài gọn gàng (tóc dài chỉ viền đỉnh & hai bên để nối liền mượt vào đuôi tóc sau!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  if (!isLongBackHair) {
    traceHeadPath();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 1.02, chinY + 4);
    ctx.bezierCurveTo(cx - halfW * 1.12, headMidY - 26, cx - halfW * 0.85, crownY - 2, cx, crownY - 2);
    ctx.bezierCurveTo(cx + halfW * 0.85, crownY - 2, cx + halfW * 1.12, headMidY - 26, cx + halfW * 1.02, chinY + 4);
    ctx.stroke();
  }

  // Dây buộc 2 bên cho twintails
  if (a.backHair === 'twintails') {
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#f472b6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx + s * halfW * 0.98, crownY + 56, 7, 11, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawBackViewHairCascade(ctx: CanvasRenderingContext2D, a: BaseDollAnchors) {
  if (a.backHair !== 'long_wavy' && a.backHair !== 'long_hime' && a.backHair !== 'medium_straight') {
    return;
  }
  const cx = a.centerX * DOLL_W;
  const topY = a.chinY * DOLL_H - 6;
  const botY =
    a.backHair === 'long_hime'
      ? a.shortsBotY * DOLL_H - 2
      : a.backHair === 'long_wavy'
        ? a.torsoBotY * DOLL_H + 8
        : a.sleeveBotY * DOLL_H + 14;
  const topHW = a.headWidth * DOLL_W * 0.48;
  const botHW =
    a.backHair === 'long_wavy'
      ? a.torsoHalfW * DOLL_W * 1.48
      : a.backHair === 'long_hime'
        ? a.torsoHalfW * DOLL_W * 1.38
        : a.torsoHalfW * DOLL_W * 1.24;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  const g = ctx.createLinearGradient(cx, topY, cx, botY);
  g.addColorStop(0, a.hairColor);
  g.addColorStop(0.7, a.hairColor);
  g.addColorStop(1, a.hairShadow);
  ctx.fillStyle = g;

  ctx.beginPath();
  ctx.moveTo(cx - topHW, topY);
  ctx.lineTo(cx + topHW, topY);
  if (a.backHair === 'long_wavy') {
    ctx.bezierCurveTo(cx + botHW * 1.05, (topY + botY) * 0.45, cx + botHW * 1.15, botY - 24, cx + botHW, botY - 6);
    ctx.quadraticCurveTo(cx + botHW * 0.55, botY + 14, cx + botHW * 0.25, botY - 2);
    ctx.quadraticCurveTo(cx, botY + 16, cx - botHW * 0.25, botY - 2);
    ctx.quadraticCurveTo(cx - botHW * 0.55, botY + 14, cx - botHW, botY - 6);
    ctx.bezierCurveTo(cx - botHW * 1.15, botY - 24, cx - botHW * 1.05, (topY + botY) * 0.45, cx - topHW, topY);
  } else {
    ctx.lineTo(cx + botHW, botY);
    ctx.quadraticCurveTo(cx, botY + 8, cx - botHW, botY);
    ctx.lineTo(cx - topHW, topY);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lọn bóng sáng dọc đuôi tóc sau
  ctx.strokeStyle = alphaHex(a.hairShadow, 0.38);
  ctx.lineWidth = 2.2;
  for (const f of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(cx + f * topHW * 0.7, topY + 10);
    ctx.quadraticCurveTo(cx + f * botHW * 0.85, (topY + botY) * 0.55, cx + f * botHW * 0.72, botY - 8);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 6. LAYERED CANVAS COMPOSITOR + LRU CACHE

export interface PaperDollLayers {
  chibiId: PlayableChibiId;
  anchors: BaseDollAnchors;
  /** Lớp đứng sau thân (áo choàng, ba-lô lấp ló mặt trước) */
  frontBehind: HTMLCanvasElement;
  frontLegL: HTMLCanvasElement;
  frontLegR: HTMLCanvasElement;
  frontTorso: HTMLCanvasElement;
  frontHead: HTMLCanvasElement;
  /** Ảnh ghép hoàn chỉnh mặt trước (dùng cho chân dung HUD `head=true` và xem nhanh) */
  frontFull: HTMLCanvasElement;
  /** Các lớp góc nhìn sau lưng thật (`dir === 'up'`) */
  backLegL: HTMLCanvasElement;
  backLegR: HTMLCanvasElement;
  backTorso: HTMLCanvasElement;
  backHead: HTMLCanvasElement;
  backFull: HTMLCanvasElement;
}

function makeCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = DOLL_W;
  cv.height = DOLL_H;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return [cv, ctx];
}

function drawCapeBehind(
  ctx: CanvasRenderingContext2D,
  capeColor: string,
  a: BaseDollAnchors,
  isBack: boolean,
  topStyle?: TopStyle,
) {
  const cx = a.centerX * DOLL_W;
  const topY = a.shoulderY * DOLL_H + 4;
  const botY = a.ankleY * DOLL_H - 12;
  const topHW = a.torsoHalfW * DOLL_W + 10;
  const botHW = a.shortsHalfW * DOLL_W * (isBack ? 1.58 : 1.72);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  if (topStyle === 'sunset_cloak') {
    const sg = ctx.createLinearGradient(cx, topY, cx, botY);
    sg.addColorStop(0, '#fde047');
    sg.addColorStop(0.35, '#fb923c');
    sg.addColorStop(0.72, '#fb7185');
    sg.addColorStop(1, '#881337');
    ctx.fillStyle = sg;
  } else if (topStyle === 'nebula_coat') {
    const ng = ctx.createLinearGradient(cx, topY, cx, botY);
    ng.addColorStop(0, '#1e1b4b');
    ng.addColorStop(0.5, '#4c1d95');
    ng.addColorStop(0.85, '#1d4ed8');
    ng.addColorStop(1, '#0891b2');
    ctx.fillStyle = ng;
  } else {
    ctx.fillStyle = celGrad(ctx, topY, botY, capeColor, 20, -34);
  }
  ctx.beginPath();
  ctx.moveTo(cx - topHW, topY);
  ctx.lineTo(cx + topHW, topY);
  ctx.quadraticCurveTo(cx + botHW * 0.96, (topY + botY) * 0.55, cx + botHW, botY);
  ctx.quadraticCurveTo(cx, botY + 12, cx - botHW, botY);
  ctx.quadraticCurveTo(cx - botHW * 0.96, (topY + botY) * 0.55, cx - topHW, topY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (topStyle === 'sunset_cloak' || topStyle === 'nebula_coat') {
    ctx.strokeStyle = topStyle === 'sunset_cloak' ? '#fde047' : '#67e8f9';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - botHW * 0.94, botY - 8);
    ctx.quadraticCurveTo(cx, botY + 4, cx + botHW * 0.94, botY - 8);
    ctx.stroke();
    if (isBack && topStyle === 'sunset_cloak') {
      // Hoa văn mặt trời mọc thêu chỉ vàng ròng nổi bật trên lưng áo choàng Hoàng Hôn
      const ey = topY + (botY - topY) * 0.48;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, ey, 14, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 16, ey + Math.sin(ang) * 16);
        ctx.lineTo(cx + Math.cos(ang) * 23, ey + Math.sin(ang) * 23);
        ctx.stroke();
      }
      drawStar4(ctx, cx, ey, 10, '#fffbeb');
      drawStar4(ctx, cx - botHW * 0.48, botY - 24, 4.5, '#fef08a');
      drawStar4(ctx, cx + botHW * 0.48, botY - 24, 4.5, '#fef08a');
    } else if (topStyle === 'nebula_coat') {
      if (isBack) {
        // Trăng lưỡi liềm vàng & chòm sao Bắc Đẩu thêu nổi trên lưng áo choàng Tinh Vân
        const my = topY + (botY - topY) * 0.46;
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - botHW * 0.48, my - 10);
        ctx.lineTo(cx, my);
        ctx.lineTo(cx + botHW * 0.46, my - 6);
        ctx.lineTo(cx + botHW * 0.34, botY - 28);
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx - 2, my, 15, 0.25 * Math.PI, 1.75 * Math.PI);
        ctx.stroke();
        drawStar4(ctx, cx + 4, my, 9.5, '#67e8f9');
        drawStar4(ctx, cx + 4, my, 4.5, '#ffffff');
      }
      drawStar4(ctx, cx - botHW * 0.46, (topY + botY) * 0.62, 5, '#ffffff');
      drawStar4(ctx, cx + botHW * 0.44, (topY + botY) * 0.52, 4.5, '#fef08a');
      drawStar4(ctx, cx, botY - 24, 5.5, '#67e8f9');
    }
  }
  ctx.restore();
}

/** Tạo chữ ký định danh duy nhất cho tổ hợp nhân vật + 8 lớp trang phục tĩnh (không tính cánh/pet động) */
export function paperDollSignature(chibiId: PlayableChibiId, look: AvatarLook): string {
  const eq = look.equippedCosmetics;
  return [
    chibiId,
    look.female ? 'f' : 'm',
    eq ? `eq:${eq.top ?? ''},${eq.bottom ?? ''},${eq.shoes ?? ''}` : 'raw',
    `${look.top.style}:${look.top.color}:${look.top.trim ?? ''}:${look.inner ?? ''}`,
    `${look.bottom.style}:${look.bottom.color}:${look.bottom.trim ?? ''}`,
    `${look.shoes.style}:${look.shoes.color}`,
    look.cape ?? '',
    look.hat ?? '',
    look.face ?? '',
    look.neck ?? '',
    look.ear ?? '',
    look.back ?? '',
    look.pauldrons ?? '',
  ].join('|');
}

const IS_COMPACT_DOLL_CACHE =
  typeof window !== 'undefined' &&
  (window.innerWidth <= 900 ||
    (typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)));

// Giới hạn nghiêm ngặt số bộ 11 canvas 384×480 trong RAM (6 trên mobile ≈ 46MB, 12 trên desktop ≈ 92MB — giảm >80% so với 64 ≈ 495MB!)
const LAYER_CACHE_MAX = IS_COMPACT_DOLL_CACHE ? 6 : 12;
const HEAD_CACHE_MAX = IS_COMPACT_DOLL_CACHE ? 28 : 48;
const HEAD_CANVAS_W = 144;
const HEAD_CANVAS_H = 180;
const layerCache = new Map<string, PaperDollLayers>();
const headCanvasCache = new Map<string, HTMLCanvasElement>();

function releaseLayers(l: PaperDollLayers | undefined) {
  if (!l) return;
  const list = [
    l.frontBehind,
    l.frontLegL,
    l.frontLegR,
    l.frontTorso,
    l.frontHead,
    l.frontFull,
    l.backLegL,
    l.backLegR,
    l.backTorso,
    l.backHead,
    l.backFull,
  ];
  for (const cv of list) {
    cv.width = 0;
    cv.height = 0;
  }
}

function putCache(key: string, val: PaperDollLayers) {
  const prev = layerCache.get(key);
  if (prev && prev !== val) {
    layerCache.delete(key);
    releaseLayers(prev);
  }
  layerCache.set(key, val);
  while (layerCache.size > LAYER_CACHE_MAX) {
    const oldest = layerCache.keys().next().value;
    if (oldest !== undefined) {
      const evicted = layerCache.get(oldest);
      layerCache.delete(oldest);
      releaseLayers(evicted);
    } else break;
  }
}

function putHeadCache(key: string, cv: HTMLCanvasElement) {
  const prev = headCanvasCache.get(key);
  if (prev && prev !== cv) {
    headCanvasCache.delete(key);
    prev.width = 0;
    prev.height = 0;
  }
  headCanvasCache.set(key, cv);
  while (headCanvasCache.size > HEAD_CACHE_MAX) {
    const oldest = headCanvasCache.keys().next().value;
    if (oldest !== undefined) {
      const evicted = headCanvasCache.get(oldest);
      headCanvasCache.delete(oldest);
      if (evicted) {
        evicted.width = 0;
        evicted.height = 0;
      }
    } else break;
  }
}

export function clearPaperDollCache() {
  for (const v of layerCache.values()) releaseLayers(v);
  layerCache.clear();
  for (const cv of headCanvasCache.values()) {
    cv.width = 0;
    cv.height = 0;
  }
  headCanvasCache.clear();
}

/**
 * Ảnh chân dung nhẹ (1 canvas 144×180 ≈ 0.10MB thay vì giữ 11 canvas 384×480 ≈ 7.73MB!)
 * Dùng cho AvatarView `head={true}` trên BXH, Bạn Bè, Album, HUD — giảm >98% RAM khi cuộn danh sách dài!
 */
export function getPaperDollHeadCanvas(
  baseImg: HTMLImageElement,
  chibiId: PlayableChibiId,
  look: AvatarLook,
  isBackView = false,
): HTMLCanvasElement {
  const sig = `${paperDollSignature(chibiId, look)}|${isBackView ? 'b' : 'f'}`;
  const hit = headCanvasCache.get(sig);
  if (hit) {
    headCanvasCache.delete(sig);
    headCanvasCache.set(sig, hit);
    return hit;
  }

  const baseSig = paperDollSignature(chibiId, look);
  const existingFull = layerCache.get(baseSig);
  const transient = existingFull ? null : buildPaperDollLayersUncached(baseImg, chibiId, look);
  const srcLayers = existingFull ?? transient!;
  const srcCanvas = isBackView ? srcLayers.backFull : srcLayers.frontFull;

  const out = document.createElement('canvas');
  out.width = HEAD_CANVAS_W;
  out.height = HEAD_CANVAS_H;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(srcCanvas, 0, 0, HEAD_CANVAS_W, HEAD_CANVAS_H);

  // Giải phóng ngay 11 canvas tạm để 50 dòng BXH không phình bộ nhớ!
  if (transient) releaseLayers(transient);

  putHeadCache(sig, out);
  return out;
}

/**
 * Xây & cache toàn bộ lớp Paper-Doll (mặt trước + mặt sau thật) cho `chibiId` + `look`.
 * Tốc độ ~2–4ms lần đầu đổi đồ, và ~0.01ms (O(1) cache hit) cho mọi khung hình hoạt ảnh sau đó!
 */
export function getPaperDollLayers(
  baseImg: HTMLImageElement,
  chibiId: PlayableChibiId,
  look: AvatarLook,
): PaperDollLayers {
  const sig = paperDollSignature(chibiId, look);
  const hit = layerCache.get(sig);
  if (hit) {
    // Refresh LRU order
    layerCache.delete(sig);
    layerCache.set(sig, hit);
    return hit;
  }
  const built = buildPaperDollLayersUncached(baseImg, chibiId, look);
  putCache(sig, built);
  return built;
}

function buildPaperDollLayersUncached(
  baseImg: HTMLImageElement,
  chibiId: PlayableChibiId,
  look: AvatarLook,
): PaperDollLayers {

  const a = BASE_DOLL_ANCHORS[chibiId];
  const cxPx = Math.round(a.centerX * DOLL_W);
  const hipPx = Math.round(a.hipY * DOLL_H);
  const chinPx = Math.round(a.chinY * DOLL_H);
  const neckPx = Math.round(a.neckY * DOLL_H);
  const collarTopPx = Math.round(a.torsoTopY * DOLL_H);
  const shortsBotPx = Math.round(a.shortsBotY * DOLL_H);
  const legTopPx = Math.max(Math.round(a.shortsTopY * DOLL_H), hipPx - 14);
  const baseLegClipTop = Math.max(legTopPx, shortsBotPx - 1);
  const legSplitLeftEdge = Math.round((a.legLX - a.footHalfW * 1.45) * DOLL_W);
  const legSplitRightEdge = Math.round((a.legRX + a.footHalfW * 1.45) * DOLL_W);

  // Vẽ cầu nối đùi trùng tông da vươn sâu lên sau gấu váy/quần đùi (20px trên hipY) -> 0 bao giờ hở khớp hông khi bước!
  const drawThighHipBridge = (ctx: CanvasRenderingContext2D, side: 'L' | 'R') => {
    const lx = (side === 'L' ? a.legLX : a.legRX) * DOLL_W;
    const hw = a.footHalfW * DOLL_W * 0.94;
    const topY = hipPx - 20;
    const botY = shortsBotPx + 8;
    ctx.save();
    const sg = ctx.createLinearGradient(lx, topY, lx, botY);
    sg.addColorStop(0, shadeHex(a.skin, -12));
    sg.addColorStop(0.55, a.skin);
    sg.addColorStop(1, a.skin);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(lx - hw * 0.92, topY + 6);
    ctx.quadraticCurveTo(lx, topY - 4, lx + hw * 0.92, topY + 6);
    ctx.lineTo(lx + hw, botY);
    ctx.lineTo(lx - hw, botY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(lx - hw * 0.92, topY + 6);
    ctx.lineTo(lx - hw, botY - 2);
    ctx.moveTo(lx + hw * 0.92, topY + 6);
    ctx.lineTo(lx + hw, botY - 2);
    ctx.stroke();
    ctx.restore();
  };

  const hasTop = shouldRenderTop(look);
  const hasBottom = shouldRenderBottom(look);
  const hasShoes = shouldRenderShoes(look);
  const hasTrousers = hasBottom && isTrouserBottom(look.bottom.style, look.female);

  // ==================== 1. FRONT BEHIND (Cape + Back Gear Peek) ====================
  const [frontBehind, fBehindCtx] = makeCanvas();
  if (look.cape) drawCapeBehind(fBehindCtx, look.cape, a, false, look.top.style);
  if (look.back) drawDollBackGear(fBehindCtx, look.back, a, false);

  // ==================== 2. FRONT LEGS (Left & Right separately + Hip Overlap + Trousers + Shoes) ====================
  const [frontLegL, fLegLCtx] = makeCanvas();
  if (!hasTrousers) drawThighHipBridge(fLegLCtx, 'L');
  fLegLCtx.save();
  fLegLCtx.beginPath();
  fLegLCtx.rect(legSplitLeftEdge, baseLegClipTop, cxPx - legSplitLeftEdge + 2, DOLL_H - baseLegClipTop);
  fLegLCtx.clip();
  fLegLCtx.drawImage(baseImg, 0, 0, DOLL_W, DOLL_H);
  fLegLCtx.restore();
  if (hasTrousers) {
    drawTrouserLeg(fLegLCtx, look.bottom.style, look.bottom.color, look.bottom.trim, look.equippedCosmetics?.bottom, a, 'L', false);
  }
  if (hasShoes) {
    drawSingleShoe(fLegLCtx, look.shoes.style, look.shoes.color, look.equippedCosmetics?.shoes, a, 'L', false);
  }

  const [frontLegR, fLegRCtx] = makeCanvas();
  if (!hasTrousers) drawThighHipBridge(fLegRCtx, 'R');
  fLegRCtx.save();
  fLegRCtx.beginPath();
  fLegRCtx.rect(cxPx - 2, baseLegClipTop, legSplitRightEdge - cxPx + 2, DOLL_H - baseLegClipTop);
  fLegRCtx.clip();
  fLegRCtx.drawImage(baseImg, 0, 0, DOLL_W, DOLL_H);
  fLegRCtx.restore();
  if (hasTrousers) {
    drawTrouserLeg(fLegRCtx, look.bottom.style, look.bottom.color, look.bottom.trim, look.equippedCosmetics?.bottom, a, 'R', false);
  }
  if (hasShoes) {
    drawSingleShoe(fLegRCtx, look.shoes.style, look.shoes.color, look.equippedCosmetics?.shoes, a, 'R', false);
  }

  // ==================== 3. FRONT TORSO (Base Torso + Arms + Lower Long Hair + Bottom + Top + Neck + Straps) ====================
  const [frontTorso, fTorsoCtx] = makeCanvas();
  // Cắt thân + cổ + tay + phần tóc dài ngoài vùng chân (giúp tóc dài f_kimono/f_cozy/f_lotus không bị cắt ngang hay dính vào chân!)
  fTorsoCtx.save();
  const torsoClipTop = Math.max(0, chinPx - 2);
  const torsoClipBot = Math.min(DOLL_H, Math.max(hipPx + 10, shortsBotPx + 5));
  fTorsoCtx.beginPath();
  fTorsoCtx.rect(0, torsoClipTop, DOLL_W, torsoClipBot - torsoClipTop);
  if (a.longHairBotY && a.longHairBotY * DOLL_H > torsoClipBot) {
    const hairBotPx = Math.ceil(a.longHairBotY * DOLL_H) + 6;
    fTorsoCtx.rect(0, torsoClipBot, legSplitLeftEdge + 4, hairBotPx - torsoClipBot);
    fTorsoCtx.rect(legSplitRightEdge - 4, torsoClipBot, DOLL_W - (legSplitRightEdge - 4), hairBotPx - torsoClipBot);
  }
  fTorsoCtx.clip();
  fTorsoCtx.drawImage(baseImg, 0, 0, DOLL_W, DOLL_H);
  fTorsoCtx.restore();

  // Lớp quần/váy nằm dưới áo (hoặc yếm lội nước đè ngoài áo phông, nhưng NẰM DƯỚI áo khoác/ghile cần thủ!)
  const topCoversWaders =
    hasTop &&
    [
      'angler_vest',
      'raincoat',
      'rainbow_rain',
      'captain_coat',
      'admiral_coat',
      'hoodie',
      'jacket',
      'cardigan',
      'bomber',
      'plaid_shirt',
      'royal',
      'robe',
      'sunset_cloak',
      'nebula_coat',
      'master_jacket',
    ].includes(look.top.style);
  const wadersOnTop = hasBottom && look.bottom.style === 'waders' && !topCoversWaders;
  if (hasBottom && !wadersOnTop) {
    drawBottomTorsoPart(fTorsoCtx, look, a, false);
  }
  if (hasTop) {
    drawTopGarment(fTorsoCtx, look, a, false);
  }
  if (wadersOnTop) {
    drawBottomTorsoPart(fTorsoCtx, look, a, false);
  }
  if (look.back) {
    drawDollBackStrapsFront(fTorsoCtx, look.back, a);
  }
  if (look.neck) {
    drawDollNecklace(fTorsoCtx, look.neck, a);
  }

  // ==================== 4. FRONT HEAD (Base Head + Hair + Earrings + Glasses + Hat) ====================
  const [frontHead, fHeadCtx] = makeCanvas();
  // Vùng cổ trung tâm cắt sát dưới cằm để KHÔNG đè cổ áo/vòng cổ của frontTorso; hai bên giữ mượt tóc dài!
  const centerNeckCut = Math.min(chinPx + 6, collarTopPx - 3);
  const hairSideCut = Math.max(neckPx + 4, chinPx + 8);
  fHeadCtx.save();
  fHeadCtx.beginPath();
  fHeadCtx.rect(0, 0, DOLL_W, centerNeckCut);
  fHeadCtx.rect(0, centerNeckCut, cxPx - 28, hairSideCut - centerNeckCut);
  fHeadCtx.rect(cxPx + 28, centerNeckCut, DOLL_W - (cxPx + 28), hairSideCut - centerNeckCut);
  fHeadCtx.clip();
  fHeadCtx.drawImage(baseImg, 0, 0, DOLL_W, DOLL_H);
  fHeadCtx.restore();

  if (look.ear) drawDollEarrings(fHeadCtx, look.ear, a);
  if (look.face) drawDollFaceAccessory(fHeadCtx, look.face, a);
  if (look.hat) drawDollHat(fHeadCtx, look.hat, a, false);

  // ==================== 5. FRONT FULL COMPOSITE (for HUD headshots & thumbnails) ====================
  const [frontFull, fFullCtx] = makeCanvas();
  fFullCtx.drawImage(frontBehind, 0, 0);
  fFullCtx.drawImage(frontLegL, 0, 0);
  fFullCtx.drawImage(frontLegR, 0, 0);
  fFullCtx.drawImage(frontTorso, 0, 0);
  fFullCtx.drawImage(frontHead, 0, 0);

  // ==================== 6. TRUE BACK VIEW (dir === 'up') ====================
  const [backLegL, bLegLCtx] = makeCanvas();
  if (!hasTrousers) drawThighHipBridge(bLegLCtx, 'L');
  bLegLCtx.save();
  bLegLCtx.beginPath();
  bLegLCtx.rect(legSplitLeftEdge, baseLegClipTop, cxPx - legSplitLeftEdge + 2, DOLL_H - baseLegClipTop);
  bLegLCtx.clip();
  bLegLCtx.drawImage(baseImg, 0, 0, DOLL_W, DOLL_H);
  bLegLCtx.restore();
  if (hasTrousers) {
    drawTrouserLeg(bLegLCtx, look.bottom.style, look.bottom.color, look.bottom.trim, look.equippedCosmetics?.bottom, a, 'L', true);
  }
  if (hasShoes) {
    drawSingleShoe(bLegLCtx, look.shoes.style, look.shoes.color, look.equippedCosmetics?.shoes, a, 'L', true);
  }

  const [backLegR, bLegRCtx] = makeCanvas();
  if (!hasTrousers) drawThighHipBridge(bLegRCtx, 'R');
  bLegRCtx.save();
  bLegRCtx.beginPath();
  bLegRCtx.rect(cxPx - 2, baseLegClipTop, legSplitRightEdge - cxPx + 2, DOLL_H - baseLegClipTop);
  bLegRCtx.clip();
  bLegRCtx.drawImage(baseImg, 0, 0, DOLL_W, DOLL_H);
  bLegRCtx.restore();
  if (hasTrousers) {
    drawTrouserLeg(bLegRCtx, look.bottom.style, look.bottom.color, look.bottom.trim, look.equippedCosmetics?.bottom, a, 'R', true);
  }
  if (hasShoes) {
    drawSingleShoe(bLegRCtx, look.shoes.style, look.shoes.color, look.equippedCosmetics?.shoes, a, 'R', true);
  }

  const [backTorso, bTorsoCtx] = makeCanvas();
  bTorsoCtx.save();
  bTorsoCtx.beginPath();
  bTorsoCtx.rect(0, torsoClipTop, DOLL_W, torsoClipBot - torsoClipTop);
  if (a.longHairBotY && a.longHairBotY * DOLL_H > torsoClipBot) {
    const hairBotPx = Math.ceil(a.longHairBotY * DOLL_H) + 6;
    bTorsoCtx.rect(0, torsoClipBot, legSplitLeftEdge + 4, hairBotPx - torsoClipBot);
    bTorsoCtx.rect(legSplitRightEdge - 4, torsoClipBot, DOLL_W - (legSplitRightEdge - 4), hairBotPx - torsoClipBot);
  }
  bTorsoCtx.clip();
  bTorsoCtx.drawImage(baseImg, 0, 0, DOLL_W, DOLL_H);
  bTorsoCtx.restore();

  if (hasBottom && !wadersOnTop) {
    drawBottomTorsoPart(bTorsoCtx, look, a, true);
  }
  if (hasTop) {
    drawTopGarment(bTorsoCtx, look, a, true);
  }
  if (wadersOnTop) {
    drawBottomTorsoPart(bTorsoCtx, look, a, true);
  }
  // Áo choàng mặt sau rủ phủ vai gọn gàng
  if (look.cape) {
    drawCapeBehind(bTorsoCtx, look.cape, a, true, look.top.style);
  }
  // Đuôi tóc dài đổ mềm sau lưng
  drawBackViewHairCascade(bTorsoCtx, a);
  // Ba-lô / giỏ cá đeo nổi bật chính giữa lưng!
  if (look.back) {
    drawDollBackGear(bTorsoCtx, look.back, a, true);
  }

  const [backHead, bHeadCtx] = makeCanvas();
  bHeadCtx.save();
  bHeadCtx.beginPath();
  bHeadCtx.rect(0, 0, DOLL_W, centerNeckCut);
  bHeadCtx.rect(0, centerNeckCut, cxPx - 28, hairSideCut - centerNeckCut);
  bHeadCtx.rect(cxPx + 28, centerNeckCut, DOLL_W - (cxPx + 28), hairSideCut - centerNeckCut);
  bHeadCtx.clip();
  bHeadCtx.drawImage(baseImg, 0, 0, DOLL_W, DOLL_H);
  bHeadCtx.restore();
  // Phủ mảng tóc sau lưng chuẩn từng kiểu tóc & tông màu gốc của mỗi nhân vật
  drawBackViewHairHead(bHeadCtx, a);
  if (look.hat) {
    drawDollHat(bHeadCtx, look.hat, a, true);
  }

  const [backFull, bFullCtx] = makeCanvas();
  bFullCtx.drawImage(backLegL, 0, 0);
  bFullCtx.drawImage(backLegR, 0, 0);
  bFullCtx.drawImage(backTorso, 0, 0);
  bFullCtx.drawImage(backHead, 0, 0);

  return {
    chibiId,
    anchors: a,
    frontBehind,
    frontLegL,
    frontLegR,
    frontTorso,
    frontHead,
    frontFull,
    backLegL,
    backLegR,
    backTorso,
    backHead,
    backFull,
  };
}
